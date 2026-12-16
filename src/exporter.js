// SarkoCut — FFmpeg export engine (original implementation)
// Builds a filter_complex graph from a timeline project and renders MP4, no watermark.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PRESETS = {
  '4k':    { w: 3840, h: 2160, crf: 16, label: '4K UHD' },
  '1080p': { w: 1920, h: 1080, crf: 18, label: '1080p Full HD' },
  '720p':  { w: 1280, h: 720,  crf: 22, label: '720p HD' },
  'vertical': { w: 1080, h: 1920, crf: 20, label: '9:16 Vertical 1080p' },
  'square':   { w: 1080, h: 1080, crf: 20, label: '1:1 Square' },
  'portrait45': { w: 1080, h: 1350, crf: 20, label: '4:5 Portrait' },
  '480p': { w: 854, h: 480, crf: 24, label: '480p SD' },
};
const FILTERS = {
  none: '', vivid: 'eq=saturation=1.45:contrast=1.12',
  warm: 'colorbalance=rs=.12:gs=.04:bs=-.12,eq=saturation=1.15',
  cool: 'colorbalance=rs=-.1:bs=.14,eq=saturation=1.05',
  mono: 'hue=s=0,eq=contrast=1.15', vintage: 'curves=vintage,eq=saturation=.8',
  cinematic: 'eq=contrast=1.18:saturation=.85,curves=preset=medium_contrast',
  bright: 'eq=brightness=.08:saturation=1.2',
  sepia: 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
  fade: 'eq=contrast=.85:saturation=.75:brightness=.06',
  drama: 'eq=contrast=1.35:saturation=1.1:brightness=-.04',
  pastel: 'eq=saturation=.65:brightness=.08:contrast=.92',
  neon: 'eq=saturation=1.9:contrast=1.2,hue=h=12',
  golden: 'colorbalance=rs=.18:gs=.06:bs=-.18,eq=saturation=1.25:brightness=.03',
};
const XFADE = { fade:'fade', dissolve:'dissolve', wipe:'wipeleft', wipeR:'wiperight',
  slide:'slideleft', slideR:'slideright', slideU:'slideup', slideD:'slidedown',
  circle:'circleopen', circleClose:'circleclose', zoom:'zoomin', pixel:'pixelize',
  radial:'radial', smoothL:'smoothleft', smoothR:'smoothright', glitch:'pixelize', blur:'dissolve' };
const esc = s => String(s).replace(/\\/g,'\\\\').replace(/:/g,'\\:').replace(/'/g,"\\'").replace(/%/g,'\\%');
const clipDur = c => Math.max(0.1, ((c.out ?? c.duration) - (c.in || 0)) / (c.speed || 1));
const num = (v, d=0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const hexColor = v => { let h = String(v || 'ffffff').replace('#','').replace(/^0x/i,'');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map(c => c + c).join('');
  return '0x' + (/^[0-9a-f]{6}$/i.test(h) ? h : 'ffffff'); };

function fontFile() {
  const candidates = process.platform === 'win32'
    ? ['C:/Windows/Fonts/nirmala.ttf','C:/Windows/Fonts/arialbd.ttf','C:/Windows/Fonts/arial.ttf']
    : ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'];
  return candidates.find(f => fs.existsSync(f)) || null;
}
// atempo only accepts 0.5..100 in modern ffmpeg, but chain to be safe for old builds
function atempoChain(sp) {
  const parts = []; let s = sp;
  while (s > 2) { parts.push('atempo=2'); s /= 2; }
  while (s < 0.5) { parts.push('atempo=0.5'); s /= 0.5; }
  parts.push('atempo=' + s.toFixed(4));
  return parts.join(',');
}
function audioFx(c) {
  let fx = '';
  if (c.denoise) fx += ',afftdn=nf=-25';
  if (c.vocalIso) fx += ',afftdn=nf=-30,highpass=f=120,lowpass=f=7500,equalizer=f=3000:width_type=o:width=2:g=5,acompressor=threshold=0.4:ratio=4';
  const voice = { clear:',equalizer=f=3000:width_type=o:width=2:g=4,highpass=f=80',
    deep:',equalizer=f=120:width_type=o:width=2:g=5,lowpass=f=6000',
    bright:',equalizer=f=6000:width_type=o:width=2:g=5',
    podcast:',highpass=f=90,equalizer=f=2500:width_type=o:width=2:g=3,acompressor' };
  if (voice[c.voice]) fx += voice[c.voice];
  if (c.pitch) { const r = Math.pow(2, num(c.pitch) / 12);
    fx += `,asetrate=48000*${r.toFixed(4)},aresample=48000,${atempoChain(1/r)}`; }
  return fx;
}
function effectChain(c, p, d) {
  switch (c.effect) {
    case 'zoomIn':  return `,crop=w='iw/(1+0.35*min(t/${d.toFixed(3)},1))':h='ih/(1+0.35*min(t/${d.toFixed(3)},1))':x='(iw-ow)/2':y='(ih-oh)/2',scale=${p.w}:${p.h}`;
    case 'zoomOut': return `,crop=w='iw/(1.35-0.35*min(t/${d.toFixed(3)},1))':h='ih/(1.35-0.35*min(t/${d.toFixed(3)},1))':x='(iw-ow)/2':y='(ih-oh)/2',scale=${p.w}:${p.h}`;
    case 'shake':   return `,scale=${Math.round(p.w*1.06)}:${Math.round(p.h*1.06)},crop=${p.w}:${p.h}:x='(iw-ow)/2+sin(t*40)*12':y='(ih-oh)/2+cos(t*34)*10'`;
    case 'blur':    return ',boxblur=8:2';
    case 'sharpen': return ',unsharp=5:5:1.2:5:5:0.4';
    case 'vignette':return ',vignette=PI/4.2';
    case 'grain':   return ',noise=alls=18:allf=t+u';
    case 'glitch':  return ',rgbashift=rh=6:bh=-6,noise=alls=10:allf=t';
    case 'mirror':  return ',hflip';
    case 'flipV':   return ',vflip';
    default: return '';
  }
}

function buildArgs(project, outFile, presetKey = '1080p') {
  const opts = (presetKey && typeof presetKey === 'object') ? presetKey : { preset: presetKey };
  const p = PRESETS[opts.preset] || PRESETS['1080p'];
  const bg = /^#[0-9a-f]{6}$/i.test(project.bg || '') ? project.bg.slice(1) : '000000';
  const vClips = (project.tracks.video || []).filter(c => c.path);
  if (!vClips.length) throw new Error('No video clip on the timeline');
  const aClips = (project.tracks.audio || []).filter(c => c.path);
  const oClips = (project.tracks.overlay || []).filter(c => c.path);
  const inputs = [], inputOpts = [], fc = [];
  vClips.forEach(c => { inputs.push(c.path); inputOpts.push([]); });
  aClips.forEach(c => { inputs.push(c.path); inputOpts.push([]); });
  oClips.forEach(c => { inputs.push(c.path); inputOpts.push(['-loop','1','-t',String((c.duration||3)+1)]); });

  const vLabels = [], aLabels = [];
  vClips.forEach((c, i) => {
    const start = c.in || 0, end = c.out ?? c.duration, sp = c.speed || 1, d = clipDur(c);
    let chain;
    if (c.freeze) {
      chain = `[${i}:v]trim=start=${start}:end=${start+0.05},setpts=PTS-STARTPTS,` +
        `scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1,fps=${opts.fps||30},` +
        `tpad=stop_mode=clone:stop_duration=${d.toFixed(3)},trim=end=${d.toFixed(3)},format=yuv420p`;
    } else {
      chain = `[${i}:v]trim=start=${start}:end=${end},setpts=(PTS-STARTPTS)/${sp}` +
        (c.reverse ? ',reverse' : '') +
        `,scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1,fps=${opts.fps||30}` +
        ((c.w && c.h && (c.w < p.w || c.h < p.h)) ? ',unsharp=5:5:0.65:5:5:0.25' : '') + ',format=yuv420p';
    }
    if (c.flipH) chain += ',hflip';
    if (c.flipV) chain += ',vflip';
    if (c.rotation) chain += `,rotate=${num(c.rotation)}*PI/180:ow=rotw(${num(c.rotation)}*PI/180):oh=roth(${num(c.rotation)}*PI/180),scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
    const f = FILTERS[c.filter || 'none']; if (f) chain += ',' + f;
    const adj = [];
    if (c.brightness) adj.push(`brightness=${num(c.brightness)}`);
    if (c.contrast && c.contrast !== 1) adj.push(`contrast=${num(c.contrast,1)}`);
    if (c.saturation && c.saturation !== 1) adj.push(`saturation=${num(c.saturation,1)}`);
    if (adj.length) chain += ',eq=' + adj.join(':');
    if (c.hue) chain += `,hue=h=${num(c.hue)}`;
    if (c.sharpness) chain += `,unsharp=5:5:${(num(c.sharpness)*1.5).toFixed(2)}:5:5:0`;
    if (c.crop) { const cr = Math.min(45, num(c.crop)) / 100;
      chain += `,crop=w='iw*${(1-2*cr).toFixed(3)}':h='ih*${(1-2*cr).toFixed(3)}',scale=${p.w}:${p.h}`; }
    if (c.temp) chain += `,colorbalance=rs=${(num(c.temp)/400).toFixed(3)}:bs=${(-num(c.temp)/400).toFixed(3)}`;
    if (c.tint) chain += `,hue=h=${(num(c.tint)/3).toFixed(1)}`;
    if (c.vibrance) chain += `,eq=saturation=${(1+num(c.vibrance)/120).toFixed(3)}`;
    if (c.shadows) chain += `,eq=brightness=${(num(c.shadows)/500).toFixed(3)}`;
    if (c.highlights) chain += `,eq=contrast=${(1+num(c.highlights)/400).toFixed(3)}`;
    if (c.hslHue) chain += `,hue=h=${num(c.hslHue)}`;
    if (c.hslSat) chain += `,hue=s=${(1+num(c.hslSat)/100).toFixed(3)}`;
    if (c.hslLight) chain += `,eq=brightness=${(num(c.hslLight)/400).toFixed(3)}`;
    if (c.enhance) chain += ',eq=contrast=1.12:saturation=1.15,unsharp=5:5:0.8:5:5:0';
    if (c.retouch) chain += ',eq=brightness=0.015:contrast=1.06:saturation=1.14,unsharp=3:3:0.5:3:3:0';
    if (c.mask && c.mask!=='none' && !c.maskInvert) {
      if (c.mask==='circle') chain += `,crop=w='min(iw,ih)':h='min(iw,ih)',scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
      else if (c.mask==='rectangle') chain += `,crop=w='iw*0.8':h='ih*0.8',scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
      else if (c.mask==='linear') chain += `,crop=w='iw':h='ih*0.7':x=0:y=0,scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
    }
    if (c.scale && c.scale!==100) { const sc=Math.max(10,Math.min(300,num(c.scale,100)))/100;
      chain += `,scale=${Math.round(p.w*sc)}:${Math.round(p.h*sc)},crop=${p.w}:${p.h}:x='max(0,min(iw-ow,(iw-ow)/2+${Math.round(num(c.posX)/100*p.w)}))':y='max(0,min(ih-oh,(ih-oh)/2+${Math.round(num(c.posY)/100*p.h)}))',pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`; }
    if (c.opacity!==undefined && c.opacity<100) chain += `,format=rgba,colorchannelmixer=aa=${(num(c.opacity,100)/100).toFixed(2)},format=yuv420p`;
    if (c.chroma) chain += `,chromakey=${hexColor(c.chromaColor||'#00ff00')}:${(0.05+num(c.chromaSim,35)/200).toFixed(3)}:${(0.02+num(c.chromaShadow,20)/400).toFixed(3)},format=yuva420p`;
    chain += effectChain(c, p, d);
    chain += `[v${i}]`; fc.push(chain); vLabels.push(`v${i}`);
    if (c.hasAudio !== false && !c.muted) {
      let a = `[${i}:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS` +
        (c.reverse ? ',areverse' : '') +
        `,${atempoChain(sp)}${audioFx(c)},volume=${num(c.volume,1)}`;
      if (c.fadeIn) a += `,afade=t=in:st=0:d=${num(c.fadeIn)}`;
      if (c.fadeOut) a += `,afade=t=out:st=${Math.max(0,d-num(c.fadeOut)).toFixed(3)}:d=${num(c.fadeOut)}`;
      a += `,aresample=48000[a${i}]`; fc.push(a); aLabels.push(`a${i}`);
    } else {
      fc.push(`anullsrc=r=48000:cl=stereo,atrim=end=${d.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`);
      aLabels.push(`a${i}`);
    }
  });

  // join video: xfade for transitions else concat
  let vOut = vLabels[0], acc = clipDur(vClips[0]);
  for (let i = 1; i < vLabels.length; i++) {
    const tr = vClips[i].transition;
    if (tr && tr !== 'none' && XFADE[tr]) {
      const d = Math.min(num(vClips[i].transitionDur, 0.7) || 0.7, clipDur(vClips[i]) / 2, acc / 2);
      fc.push(`[${vOut}][${vLabels[i]}]xfade=transition=${XFADE[tr]}:duration=${d.toFixed(3)}:offset=${Math.max(0, acc - d).toFixed(3)}[vx${i}]`);
      vOut = `vx${i}`; acc += clipDur(vClips[i]) - d;
    } else {
      fc.push(`[${vOut}][${vLabels[i]}]concat=n=2:v=1:a=0[vx${i}]`);
      vOut = `vx${i}`; acc += clipDur(vClips[i]);
    }
  }
  const totalDur = acc;
  // overlay images / stickers
  oClips.forEach((c, j) => {
    const idx = vClips.length + aClips.length + j;
    const w = Math.max(20, Math.round(p.w * (num(c.scale, 30) / 100)));
    const st = num(c.start), en = st + (num(c.duration, 3) || 3);
    const fade = c.anim === 'fade' ? `,fade=t=in:st=${st}:d=0.4:alpha=1,fade=t=out:st=${Math.max(st,en-0.4)}:d=0.4:alpha=1` : '';
    fc.push(`[${idx}:v]scale=${w}:-1,format=rgba${fade}[ov${j}]`);
    const x = `(W-w)*${(num(c.x,50)/100).toFixed(3)}`, y = `(H-h)*${(num(c.y,50)/100).toFixed(3)}`;
    fc.push(`[${vOut}][ov${j}]overlay=x='${x}':y='${y}':enable='between(t,${st},${en})'[vo${j}]`);
    vOut = `vo${j}`;
  });
  // text overlays
  const font = fontFile();
  (project.tracks.text || []).forEach((t, i) => {
    const st = num(t.start), en = st + (num(t.duration,3) || 3);
    const size = Math.round((num(t.size,64) || 64) * p.h / 1080);
    const xPct = num(t.x, 50) / 100, yPct = num(t.y, t.position === 'top' ? 10 : t.position === 'center' ? 50 : 88) / 100;
    let x = `(w-text_w)*${xPct.toFixed(3)}`, y = `(h-text_h)*${yPct.toFixed(3)}`;
    let alpha = '';
    if (t.anim === 'fade') alpha = `:alpha='if(lt(t,${st+0.5}),(t-${st})/0.5,if(gt(t,${en-0.5}),(${en}-t)/0.5,1))'`;
    if (t.anim === 'slideUp') y = `(h-text_h)*${yPct.toFixed(3)}+if(lt(t,${st+0.5}),(1-(t-${st})/0.5)*60,0)`;
    if (t.anim === 'pop') alpha = `:alpha='if(lt(t,${st+0.25}),(t-${st})/0.25,1)'`;
    const box = t.bg ? `:box=1:boxcolor=${hexColor(t.bg)}@0.65:boxborderw=14` : '';
    fc.push(`[${vOut}]drawtext=${font ? `fontfile='${esc(font)}':` : ''}text='${esc(t.text)}':fontsize=${size}` +
      `:fontcolor=${hexColor(t.color || 'ffffff')}:borderw=${t.stroke===false?0:3}:bordercolor=black` +
      `${box}:x='${x}':y='${y}'${alpha}:enable='between(t,${st},${en})'[vt${i}]`);
    vOut = `vt${i}`;
  });
  // audio join
  let aOut = null;
  if (aLabels.length === 1) aOut = aLabels[0];
  else if (aLabels.length > 1) {
    fc.push(aLabels.map(l => `[${l}]`).join('') + `concat=n=${aLabels.length}:v=0:a=1[amain]`);
    aOut = 'amain';
  }
  aClips.forEach((c, j) => {
    const idx = vClips.length + j, delay = Math.round(num(c.start) * 1000), d = clipDur(c);
    let a = `[${idx}:a]atrim=start=${c.in || 0}:end=${c.out ?? c.duration},asetpts=PTS-STARTPTS,${atempoChain(c.speed||1)},volume=${num(c.volume,0.8)}`;
    if (c.fadeIn) a += `,afade=t=in:st=0:d=${num(c.fadeIn)}`;
    if (c.fadeOut) a += `,afade=t=out:st=${Math.max(0,d-num(c.fadeOut)).toFixed(3)}:d=${num(c.fadeOut)}`;
    a += `,adelay=${delay}|${delay},aresample=48000[ax${j}]`; fc.push(a);
    if (aOut) { fc.push(`[${aOut}][ax${j}]amix=inputs=2:duration=longest:dropout_transition=0[amx${j}]`); aOut = `amx${j}`; }
    else aOut = `ax${j}`;
  });

  if (opts.audioOnly) fc.push(`[${vOut}]nullsink`);
  const args = ['-y'];
  inputs.forEach((f, i) => { args.push(...inputOpts[i], '-i', f); });
  args.push('-filter_complex', fc.join(';'));
  if (opts.audioOnly) {
    if (aOut) args.push('-map', `[${aOut}]`);
    args.push('-vn', '-c:a', 'libmp3lame', '-b:a', '192k', '-t', totalDur.toFixed(3), outFile);
    return { args, duration: totalDur };
  }
  args.push('-map', `[${vOut}]`);
  if (aOut) args.push('-map', `[${aOut}]`, '-c:a', 'aac', '-b:a', '192k');
  const enc = opts.encoder || (opts.codec === 'hevc' ? 'libx265' : 'libx264');
  args.push('-c:v', enc);
  if (enc.startsWith('libx')) args.push('-preset', p.w>=3840 ? 'slow' : 'medium', '-profile:v', 'high');
  else if (enc.includes('nvenc')) args.push('-preset', 'p5', '-rc', 'vbr');
  else if (enc.includes('qsv')) args.push('-preset', 'medium');
  else if (enc.includes('amf')) args.push('-quality', 'balanced');
  if (opts.bitrate > 0) args.push('-b:v', opts.bitrate + 'M', '-maxrate', opts.bitrate + 'M', '-bufsize', (opts.bitrate*2) + 'M');
  else if (enc.startsWith('libx')) {
    args.push('-crf', String(p.crf));
    if (p.w >= 3840) args.push('-maxrate', '50M', '-bufsize', '100M');
    else if (p.w >= 1920) args.push('-maxrate', '25M', '-bufsize', '50M');
  }
  else args.push('-b:v', (p.w>=3840?45:p.w>=1920?20:p.w>=1280?10:5)+'M', '-maxrate', (p.w>=3840?50:p.w>=1920?25:12)+'M', '-bufsize', (p.w>=3840?100:50)+'M');
  args.push('-pix_fmt', 'yuv420p', '-r', String(opts.fps || 30), '-t', totalDur.toFixed(3),
    '-movflags', '+faststart', outFile);
  return { args, duration: totalDur };
}

let hwCache = null;
const activeProcs = new Set();
let exportCancelled = false;
function cancelActiveExport(){ exportCancelled = true; let n=0; for(const pr of activeProcs){ try{pr.kill('SIGTERM'); n++;}catch(e){} } return n; }
function probeEncoder(ffmpegPath, enc) {
  return new Promise(res => {
    const proc = spawn(ffmpegPath || 'ffmpeg',
      ['-hide_banner','-f','lavfi','-i','color=black:s=320x240:r=30','-frames:v','5','-c:v',enc,'-f','null','-']);
    const to = setTimeout(() => { try{proc.kill();}catch(e){} res(false); }, 8000);
    proc.on('error', () => { clearTimeout(to); res(false); });
    proc.on('close', code => { clearTimeout(to); res(code === 0); });
  });
}
async function detectHwEncoder(ffmpegPath, codec) {
  const key = codec || 'h264';
  if (hwCache && hwCache.key === key) return hwCache.enc;
  const cands = key === 'hevc'
    ? ['hevc_nvenc','hevc_qsv','hevc_amf']
    : ['h264_nvenc','h264_qsv','h264_amf'];
  let enc = null;
  for (const c of cands) { if (await probeEncoder(ffmpegPath, c)) { enc = c; break; } }
  hwCache = { key, enc };
  return enc;
}
function runExport(project, outFile, presetKey, ffmpegPath, onProgress) {
  return new Promise((resolve, reject) => {
    let built; try { built = buildArgs(project, outFile, presetKey); } catch (e) { return reject(e); }
    exportCancelled = false;
    const proc = spawn(ffmpegPath || 'ffmpeg', built.args);
    activeProcs.add(proc);
    let err = '';
    proc.stderr.on('data', d => {
      err += d;
      const m = String(d).match(/time=(\d+):(\d+):([\d.]+)/);
      if (m && onProgress) onProgress(Math.min(99, Math.round(((+m[1])*3600+(+m[2])*60+(+m[3])) / built.duration * 100)));
    });
    proc.on('error', e => { activeProcs.delete(proc); reject(exportCancelled ? new Error('Export cancelled') : e); });
    proc.on('close', code => { activeProcs.delete(proc);
      if (exportCancelled) return reject(new Error('Export cancelled'));
      return code === 0 && fs.existsSync(outFile)
        ? resolve({ outFile, size: fs.statSync(outFile).size, encoder: (presetKey&&presetKey.encoder)||'cpu' })
        : reject(new Error('FFmpeg export failed: ' + err.slice(-800))); });
  });
}
async function exportProject(project, outFile, presetKey, ffmpegPath, onProgress) {
  const opts = (presetKey && typeof presetKey === 'object') ? { ...presetKey } : { preset: presetKey };
  if (!opts.audioOnly && opts.hwAccel !== false && !opts.encoder) {
    try { const hw = await detectHwEncoder(ffmpegPath, opts.codec); if (hw) opts.encoder = hw; } catch (e) {}
  }
  try { return await runExport(project, outFile, opts, ffmpegPath, onProgress); }
  catch (e) {
    if (opts.encoder) { // hardware path failed mid-render: CPU fallback
      delete opts.encoder;
      return runExport(project, outFile, opts, ffmpegPath, onProgress);
    }
    throw e;
  }
}
module.exports = { PRESETS, FILTERS, XFADE, buildArgs, exportProject, clipDur, detectHwEncoder, cancelActiveExport };
