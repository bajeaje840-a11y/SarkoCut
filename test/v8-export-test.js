// SarkoCut v8 exporter test: colour wheels/curves/HSL/LUT, repair (vidstab 2-pass,
// denoise, deflicker), optical flow, motion blur, pen mask, matte, karaoke + text
// styles, audio EQ/deesser/pan/comp/volKf/duck, loudnorm, adjustment layer, J/L,
// targetMB, w/h/fps override, GIF + PNG sequence. Run: node test/v8-export-test.js
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { buildArgs, exportProject, availableFilters } = require('../src/exporter');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sarkocut-v8-'));
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const probe = f => JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries',
  'format=duration,size:stream=codec_name,codec_type,width,height', '-of', 'json', f]));

(async () => {
  const filters = availableFilters('ffmpeg');
  for (const f of ['deesser', 'huesaturation', 'colorbalance', 'curves', 'lut3d', 'vidstabdetect',
    'vidstabtransform', 'hqdn3d', 'deflicker', 'minterpolate', 'tblend', 'geq',
    'sidechaincompress', 'loudnorm', 'palettegen'])
    assert(filters && filters.has(f), `ffmpeg filter missing: ${f} (have ${filters && filters.size})`);
  console.log('filters present: deesser huesaturation vidstab lut3d sidechaincompress loudnorm …');

  // --- sample media via lavfi (stereo sine voice + test pattern, music tone) ---
  const sample = path.join(tmp, 'sample.mp4');
  run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=4',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4',
    '-filter_complex', '[1:a]pan=stereo|c0=c0|c1=c0[a]', '-map', '0:v', '-map', '[a]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', sample]);
  const music = path.join(tmp, 'music.wav');
  run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=4',
    '-af', 'pan=stereo|c0=c0|c1=c0', music]);

  // --- generated identity-ish warm .cube LUT in a path with a space (escaping) ---
  const lutDir = path.join(tmp, 'lut dir'); fs.mkdirSync(lutDir);
  const lutPath = path.join(lutDir, 'warm.cube');
  let cube = 'TITLE "warm"\nLUT_3D_SIZE 4\n';
  for (let b = 0; b < 4; b++) for (let g = 0; g < 4; g++) for (let r = 0; r < 4; r++)
    cube += `${Math.min(1, r / 3 * 1.1).toFixed(4)} ${(g / 3).toFixed(4)} ${(b / 3 * 0.9).toFixed(4)}\n`;
  fs.writeFileSync(lutPath, cube);

  const project = {
    bg: '#101820', loudnorm: -16,
    tracks: {
      video: [
        { path: sample, duration: 4, in: 0, out: 2.5, speed: 1, hasAudio: true, volume: 0.9,
          colorWheels: { lift: { r: 0.1, g: 0, b: -0.1, lum: 0.2 },
                         gamma: { r: 0, g: 0.15, b: 0, lum: -0.1 },
                         gain: { r: -0.1, g: 0, b: 0.1, lum: 0.1 } },
          curves: { master: [[0, 0], [0.5, 0.6], [1, 1]], red: [[0, 0.05], [1, 0.95]],
                    green: [[0, 0], [1, 1]], blue: [[0, 0], [0.5, 0.45], [1, 1]] },
          hsl: { color: 'red', h: 15, s: 0.3, l: 0.1 },
          lutPath,
          repair: { stabilize: true, denoise: 'hqdn3d', deflicker: true },
          opticalFlow: true, motionBlur: true,
          penMask: { points: [[0.15, 0.15], [0.85, 0.15], [0.85, 0.85], [0.15, 0.85]],
                     feather: 0.03, invert: false },
          eq: { bands: [{ f: 100, g: 3 }, { f: 3000, g: -2 }, { f: 8000, g: 2 }] },
          deesser: true, pan: -0.4,
          comp: { threshold: -18, ratio: 4, attack: 10, release: 200, makeup: 1.5 },
          volKf: [{ t: 0, v: 0.5 }, { t: 1, v: 1 }, { t: 2.5, v: 0.7 }] },
        { path: sample, duration: 4, in: 2.5, out: 4, speed: 1, hasAudio: true, volume: 0.8,
          matte: 'luma', audioIn: -0.4, audioOut: 0.3, // J/L split edit
          repair: { denoise: 'nlmeans' } },
      ],
      audio: [{ path: music, duration: 4, in: 0, out: 4, start: 0, volume: 0.5, duck: true,
                pan: 0.3, eq: { bands: [{ f: 60, g: 4 }] } }],
      overlay: [{ kind: 'adjustment', start: 0.5, duration: 2,
                  brightness: 0.05, contrast: 1.15, saturation: 1.25, hue: 12 }],
      text: [
        { text: 'Hello SarkoCut world', start: 0.2, duration: 2.2, size: 72, color: '#ffffff',
          position: 'bottom',
          karaoke: { highlight: '#ffff00', words: [
            { w: 'Hello', start: 0, end: 0.7 }, { w: 'SarkoCut', start: 0.7, end: 1.4 },
            { w: 'world', start: 1.4, end: 2.1 }] } },
        { text: 'NEON', start: 2.6, duration: 0.7, size: 90, color: '#00ffff',
          position: 'center', textStyle: 'neon' },
        { text: 'ARC TEXT', start: 3.3, duration: 0.6, size: 80, color: '#ffd400',
          position: 'top', textStyle: 'arc' },
        { text: '3D', start: 3.3, duration: 0.6, size: 90, color: '#ffffff',
          position: 'center', textStyle: '3d' },
      ],
    },
  };

  // --- graph assertions (exact filter wiring) ---
  const built = buildArgs(project, path.join(tmp, 'out.mp4'),
    { preset: '1080p', format: 'mp4', w: 320, h: 180, fps: 30, targetMB: 1, ffmpegPath: 'ffmpeg' });
  const graph = built.args[built.args.indexOf('-filter_complex') + 1];
  for (const needle of ['colorbalance=rs=0.1', 'curves=master=', 'huesaturation=', 'colors=r',
    'lut3d=file=', 'hqdn3d', 'deflicker', 'nlmeans', 'deshake', // buildArgs alone: stabilize fallback
    'minterpolate=fps=60', 'tblend=all_mode=average', 'geq=', 'mod(', 'hypot(',
    'equalizer=f=100', 'deesser=i=0.5', 'acompressor=threshold=', 'pan=stereo|c0=',
    "volume='if(lt(t,", 'sidechaincompress=', 'loudnorm=I=-16',
    "eq=brightness=0.05:contrast=1.15:saturation=1.25:enable='between(t,0.5,2.5)'",
    "hue=h=12:enable='between(t,0.5,2.5)'", 'adelay=', 'amix=inputs=2'])
    assert(graph.includes(needle), `filter graph missing: ${needle}`);
  assert(built.targetBps > 100000, 'targetMB bitrate computed');
  console.log('graph wiring OK; targetBps =', built.targetBps);

  // backward compat: legacy project gets none of the v8 filters
  const legacy = buildArgs({ tracks: { video: [{ path: sample, duration: 4, in: 0, out: 2, hasAudio: true }],
    audio: [], overlay: [], text: [{ text: 'old', start: 0, duration: 1, size: 64 }] } },
    path.join(tmp, 'legacy.mp4'), '720p');
  const lg = legacy.args[legacy.args.indexOf('-filter_complex') + 1];
  for (const absent of ['loudnorm', 'sidechaincompress', 'geq', 'minterpolate', 'huesaturation'])
    assert(!lg.includes(absent), `legacy graph unexpectedly has ${absent}`);
  console.log('backward-compat graph OK');

  // 2-pass wiring: with transforms from pass 1, graph uses vidstabtransform (not deshake)
  const stab = buildArgs(project, path.join(tmp, 's.mp4'),
    { w: 320, h: 180, _stabTransforms: { 0: '/tmp/transforms-0.trf' } });
  const sg = stab.args[stab.args.indexOf('-filter_complex') + 1];
  assert(sg.includes("vidstabtransform=input='/tmp/transforms-0.trf'"), 'vidstabtransform wired');
  // absent-filter fallbacks: no deesser/huesaturation/vidstab/deshake in this build
  const bare = buildArgs(project, path.join(tmp, 'b.mp4'), { w: 320, h: 180, _filters: [] });
  const bg2 = bare.args[bare.args.indexOf('-filter_complex') + 1];
  assert(!bg2.includes('deesser=') && bg2.includes('equalizer=f=7000'), 'deesser fallback');
  assert(!bg2.includes('huesaturation') && bg2.includes('hue=h=15'), 'hsl fallback');
  assert(!bg2.includes('deshake') && !bg2.includes('vidstab'), 'stabilize skipped when absent');
  assert(!bg2.includes('loudnorm') && !bg2.includes('sidechaincompress'), 'loudnorm/duck skipped when absent');
  console.log('vidstab wiring + absent-filter fallbacks OK');

  // --- full export (exportProject runs vidstab pass 1 -> vidstabtransform) ---
  const outMp4 = path.join(tmp, 'out.mp4');
  const r1 = await exportProject(project, outMp4,
    { preset: '1080p', format: 'mp4', w: 320, h: 180, fps: 30, targetMB: 1, hwAccel: false }, 'ffmpeg');
  assert(fs.existsSync(outMp4) && r1.size > 10000, 'mp4 output exists');
  assert(r1.size < 1.6 * 1024 * 1024, `targetMB roughly honoured, size=${r1.size}`);
  const p1 = probe(outMp4);
  const v1 = p1.streams.find(s => s.codec_type === 'video');
  const a1 = p1.streams.find(s => s.codec_type === 'audio');
  assert.strictEqual(v1.width, 320); assert.strictEqual(v1.height, 180);
  assert(a1 && a1.codec_name === 'aac', 'aac audio present');
  assert(Math.abs(parseFloat(p1.format.duration) - 4) < 0.6, `duration ~4s, got ${p1.format.duration}`);
  console.log(`MP4 OK size=${r1.size} ${v1.width}x${v1.height} dur=${p1.format.duration}`);

  // --- GIF + PNG sequence (short project, same exporter paths) ---
  const short = { tracks: { video: [{ path: sample, duration: 4, in: 0, out: 1.2, hasAudio: true,
      colorWheels: { gain: { r: 0.2, g: 0, b: 0, lum: 0 } } }],
    audio: [], overlay: [], text: [] } };
  const outGif = path.join(tmp, 'out.gif');
  const r2 = await exportProject(short, outGif,
    { format: 'gif', w: 320, h: 180, fps: 12, hwAccel: false }, 'ffmpeg');
  assert(fs.existsSync(outGif) && r2.size > 1000, 'gif exists');
  const p2 = probe(outGif);
  assert.strictEqual(p2.streams[0].codec_name, 'gif');
  assert.strictEqual(p2.streams[0].width, 320);
  console.log(`GIF OK size=${r2.size} dur=${p2.format.duration}`);

  const pattern = path.join(tmp, 'frames', 'frame-%04d.png');
  fs.mkdirSync(path.dirname(pattern));
  const r3 = await exportProject(short, pattern,
    { format: 'pngseq', w: 320, h: 180, fps: 10, hwAccel: false }, 'ffmpeg');
  const frames = fs.readdirSync(path.dirname(pattern)).filter(f => /^frame-\d+\.png$/.test(f));
  assert(frames.length >= 10, `png sequence frames >=10, got ${frames.length}`);
  assert(r3.size > 0, 'pngseq total size reported');
  const p3 = probe(path.join(path.dirname(pattern), frames.sort()[0]));
  assert.strictEqual(p3.streams[0].codec_name, 'png');
  assert.strictEqual(p3.streams[0].width, 320);
  console.log(`PNGSEQ OK frames=${frames.length} totalSize=${r3.size}`);

  // --- MOV (h264) smoke ---
  const outMov = path.join(tmp, 'out.mov');
  const r4 = await exportProject(short, outMov,
    { format: 'mov', w: 320, h: 180, fps: 30, hwAccel: false }, 'ffmpeg');
  assert(fs.existsSync(outMov) && r4.size > 1000, 'mov exists');
  console.log(`MOV OK size=${r4.size}`);

  console.log('V8 EXPORT TEST PASS  tmp=' + tmp);
})().catch(e => { console.error('V8 EXPORT TEST FAIL', e); process.exit(1); });
