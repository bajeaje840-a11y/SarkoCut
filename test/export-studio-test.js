// Export Studio tests: 1080p, 720p->1080 upscale, 4K short, MP3 audio-only.
// Verifies nonzero sizes + real dimensions via ffprobe-style ffmpeg probe.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { exportProject, buildArgs } = require('../src/exporter');
const dir = '/tmp/sarkocut-export-test';
fs.mkdirSync(dir, { recursive: true });
// 720p source with audio, 3s
const src = path.join(dir, 'src720.mp4');
if (!fs.existsSync(src)) execFileSync('ffmpeg', ['-y','-f','lavfi','-i','testsrc2=size=1280x720:rate=30:duration=3',
  '-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',src]);
const project = { bg:'#000000', tracks:{ video:[{path:src,in:0,out:3,duration:3,w:1280,h:720,hasAudio:true}], audio:[], overlay:[], text:[] } };
function probe(file){
  try { return execFileSync('ffmpeg',['-i',file],{encoding:'utf8'}); }
  catch(e){ return String(e.stderr||''); }
}
(async () => {
  const cases = [
    ['1080p', { preset:'1080p', fps:30, name:'t1080' }],
    ['720to1080-upscale', { preset:'1080p', fps:60, name:'tup' }],
    ['4k60-short', { preset:'4k', fps:60, name:'t4k' }],
    ['mp3', { preset:'1080p', audioOnly:true, name:'tmp3' }],
  ];
  // args sanity: lanczos + ladder + mp3 flags
  const a4k = buildArgs(project, '/tmp/x.mp4', { preset:'4k', fps:60 }).args.join(' ');
  console.log('4K args has lanczos:', /lanczos/.test(a4k), '| 55M:', a4k.includes('55M'), '| maxrate 70M:', a4k.includes('70M'), '| crf 18:', a4k.includes('-crf 18'));
  const amp3 = buildArgs(project, '/tmp/x.mp3', { audioOnly:true }).args.join(' ');
  console.log('MP3 args:', /-vn/.test(amp3), /libmp3lame/.test(amp3), /320k/.test(amp3));
  for (const [label, opts] of cases) {
    const ext = opts.audioOnly ? 'mp3' : 'mp4';
    const out = path.join(dir, label + '.' + ext);
    let last = null;
    const r = await exportProject(project, out, opts, 'ffmpeg', info => { last = info; });
    const info = probe(out);
    const dim = (info.match(/Video:.*?(\d{3,4}x\d{3,4})/) || [])[1] || 'none';
    const aud = (info.match(/Audio: (\w+).*?(\d+) kb\/s/) || []).slice(1).join(' ');
    console.log(label, '| size', r.size, '| dim', dim, '| audio', aud, '| enc', r.encoder,
      '| dur', r.duration, '| progress', last && last.pct, 'frame', last && last.frame, 'speed', last && last.speed);
    if (!(r.size > 10000)) throw new Error(label + ' too small/0KB');
    if (label === 'mp3' && dim !== 'none') throw new Error('MP3 has video stream');
    if (label === '4k60-short' && dim !== '3840x2160') throw new Error('4K dim wrong ' + dim);
    if (label.includes('1080') && dim !== '1920x1080') throw new Error('1080 dim wrong ' + dim);
  }
  console.log('ALL EXPORT STUDIO TESTS PASS');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
