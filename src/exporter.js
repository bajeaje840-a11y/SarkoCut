// SarkoCut — FFmpeg export engine (original implementation)
// Builds a filter_complex graph from a timeline project and renders MP4/MOV/GIF/PNG-seq, no watermark.
// v8 fields (all optional, backward compatible) — see helpers below:
//  clip: colorWheels{lift,gamma,gain:{r,g,b,lum}-1..1} curves{master,red,green,blue:[[x,y]..]}
//        hsl{color,h,s,l} lutPath(.cube/.3dl) repair{stabilize,denoise,deflicker}
//        opticalFlow motionBlur penMask{points:[[x,y]0..1],feather,invert} matte:'alpha'|'luma'
//        eq{bands:[{f,g}]} deesser pan(-1..1) comp{threshold,ratio,attack,release,makeup}
//        volKf[{t,v}] duck audioIn/audioOut (J/L source offsets, seconds)
//  text: karaoke{words:[{w,start,end}] (relative to text start),highlight} textStyle:'neon'|'3d'|'arc'
//  project: loudnorm (-14/-16/-23 LUFS or {I,TP,LRA}); tracks.overlay kind:'adjustment'
//        {start,duration,brightness,contrast,saturation,hue} (same units as clip fields)
//  opts: format:'mp4'|'mov'|'gif'|'pngseq' targetMB w h fps (preset key or object as before)
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PRESETS = {
  '4k':    { w: 3840, h: 2160, crf: 18, label: '4K UHD' },
  '1080p': { w: 1920, h: 1080, crf: 18, label: '1080p Full HD' },
  '720p':  { w: 1280, h: 720,  crf: 20, label: '720p HD' },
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
const COLOR_NAMES = { white:'ffffff', black:'000000', red:'ff0000', green:'00ff00', blue:'0000ff',
  yellow:'ffff00', cyan:'00ffff', magenta:'ff00ff', orange:'ff8800', pink:'ff66aa', purple:'aa44ff' };
const hexColor = v => { let h = String(v || 'ffffff').trim().toLowerCase();
  if (COLOR_NAMES[h]) h = COLOR_NAMES[h];
  h = h.replace('#','').replace(/^0x/i,'');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map(c => c + c).join('');
  return '0x' + (/^[0-9a-f]{6}$/i.test(h) ? h : 'ffffff'); };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, num(v)));
const fmt = v => { const s = Number(v).toFixed(4).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
// Escape a filesystem path for use inside a quoted filter option (lut3d/vidstab/drawtext).
// Windows drive colon must be escaped; backslashes become forward slashes (ffmpeg accepts both).
const escPath = s => String(s).replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'")
  .replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\[/g, '\\[').replace(/\]/g, '\\]');

// --- ffmpeg filter availability (deesser/huesaturation/vidstab may be absent in some builds) ---
const filterCache = new Map();
function availableFilters(ffmpegPath) {
  const key = ffmpegPath || 'ffmpeg';
  if (filterCache.has(key)) return filterCache.get(key);
  let set = null;
  try {
    const r = spawnSync(key, ['-hide_banner', '-filters'], { encoding: 'utf8', timeout: 10000 });
    if (r.stdout) { set = new Set();
      for (const line of r.stdout.split('\n')) { const m = line.match(/^ [A-Z. ]{2} (\S+) /); if (m) set.add(m[1]); } }
  } catch (e) { set = null; }
  filterCache.set(key, set);
  return set;
}
// has(name): true unless we probed and the filter is definitely absent.
function filterChecker(opts) {
  let set = opts._filters ? new Set(opts._filters)
    : (opts.ffmpegPath ? availableFilters(opts.ffmpegPath) : null);
  return name => !set || set.has(name);
}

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
function audioFx(c, has) {
  has = has || (() => true);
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
  fx += audioFxV8(c, has);
  return fx;
}
// v8 per-clip audio: eq bands, deesser, compressor, pan, volume keyframes.
// (duck is handled at mix time in buildArgs — it needs the main/voice bus as sidechain.)
function volKfExpr(kf) {
  const pts = (Array.isArray(kf) ? kf : [])
    .map(p => ({ t: Math.max(0, num(p.t ?? p.time)), v: clamp(p.v ?? p.value ?? 1, 0, 4) }))
    .sort((a, b) => a.t - b.t);
  if (!pts.length) return null;
  let expr = fmt(pts[pts.length - 1].v);
  for (let i = pts.length - 2; i >= 0; i--) {
    const a = pts[i], b = pts[i + 1], dt = Math.max(0.001, b.t - a.t);
    expr = `if(lt(t,${fmt(b.t)}),${fmt(a.v)}+(${fmt(b.v - a.v)})*(t-${fmt(a.t)})/${fmt(dt)},${expr})`;
  }
  if (pts[0].t > 0) expr = `if(lt(t,${fmt(pts[0].t)}),${fmt(pts[0].v)},${expr})`;
  return expr;
}
function audioFxV8(c, has) {
  let fx = '';
  const bands = c.eq && Array.isArray(c.eq.bands) ? c.eq.bands : (Array.isArray(c.eq) ? c.eq : []);
  for (const b of bands) {
    const f = clamp(b.f ?? b.freq ?? 1000, 20, 20000), g = clamp(b.g ?? b.gain ?? 0, -24, 24);
    if (g) fx += `,equalizer=f=${fmt(f)}:width_type=o:width=${fmt(clamp(b.width ?? 1, 0.1, 4))}:g=${fmt(g)}`;
  }
  if (c.deesser) {
    const d = typeof c.deesser === 'object' ? c.deesser : { i: typeof c.deesser === 'number' ? c.deesser : 0.5 };
    if (has('deesser')) fx += `,deesser=i=${fmt(clamp(d.i ?? d.intensity ?? 0.5, 0, 1))}:m=${fmt(clamp(d.m ?? d.max ?? 0.5, 0, 1))}:f=${fmt(clamp(d.f ?? d.freq ?? 0.5, 0, 1))}`;
    else fx += ',equalizer=f=7000:width_type=o:width=1:g=-4'; // fallback: static HF cut
  }
  if (c.comp) {
    const k = typeof c.comp === 'object' ? c.comp : {};
    let th = k.thresholdDb !== undefined ? Math.pow(10, num(k.thresholdDb) / 20)
      : (num(k.threshold, 0.125) < 0 ? Math.pow(10, num(k.threshold) / 20) : num(k.threshold, 0.125));
    const makeup = k.makeupDb !== undefined ? Math.pow(10, num(k.makeupDb) / 20) : num(k.makeup, 1);
    fx += `,acompressor=threshold=${fmt(clamp(th, 0.000976563, 1))}:ratio=${fmt(clamp(k.ratio ?? 4, 1, 20))}` +
      `:attack=${fmt(clamp(k.attack ?? 20, 0.01, 2000))}:release=${fmt(clamp(k.release ?? 250, 0.01, 9000))}` +
      `:makeup=${fmt(clamp(makeup, 1, 64))}`;
  }
  if (c.pan) {
    const pan = clamp(c.pan, -1, 1), ang = (pan + 1) * Math.PI / 4;
    const L = Math.cos(ang) * Math.SQRT2, R = Math.sin(ang) * Math.SQRT2; // constant-power, unity at centre
    fx += `,aformat=channel_layouts=stereo,pan=stereo|c0=${fmt(L)}*c0|c1=${fmt(R)}*c1`;
  }
  const vk = volKfExpr(c.volKf);
  if (vk) fx += `,volume='${vk}':eval=frame`;
  return fx;
}
// --- v8 video colour / repair / mask chains (each returns ',filter...' or '') ---
function colorWheelsChain(c) {
  const w = c.colorWheels; if (!w || typeof w !== 'object') return '';
  // colorbalance suffixes: s=shadows(lift) m=midtones(gamma) h=highlights(gain); keys rs/gs/bs…
  const parts = [];
  const add = (o, suf) => { if (o) for (const ch of ['r','g','b'])
    if (o[ch]) parts.push(`${ch}${suf}=${fmt(clamp(o[ch], -1, 1))}`); };
  add(w.lift, 's'); add(w.gamma, 'm'); add(w.gain, 'h');
  let fx = parts.length ? `,colorbalance=${parts.join(':')}` : '';
  const lum = o => clamp(o && o.lum, -1, 1);
  const eq = [];
  if (lum(w.lift)) eq.push(`brightness=${fmt(lum(w.lift) * 0.15)}`);
  if (lum(w.gamma)) eq.push(`gamma=${fmt(clamp(1 + lum(w.gamma) * 0.6, 0.1, 10))}`);
  if (lum(w.gain)) eq.push(`contrast=${fmt(1 + lum(w.gain) * 0.4)}`);
  if (eq.length) fx += ',eq=' + eq.join(':');
  return fx;
}
function curvesChain(c) {
  const cv = c.curves; if (!cv || typeof cv !== 'object') return '';
  const pts = arr => {
    if (!Array.isArray(arr) || arr.length < 2) return null;
    let lastX = -0.001;
    const out = arr.map(p => Array.isArray(p) ? [num(p[0]), num(p[1])] : [num(p.x), num(p.y)])
      .sort((a, b) => a[0] - b[0])
      .map(([x, y]) => { x = clamp(Math.max(x, lastX + 0.001), 0, 1); lastX = x;
        return `${fmt(x)}/${fmt(clamp(y, 0, 1))}`; });
    return out.join(' ');
  };
  const parts = [];
  for (const [key, opt] of [['master','master'],['red','red'],['green','green'],['blue','blue']]) {
    const s = pts(cv[key]); if (s) parts.push(`${opt}='${s}'`);
  }
  return parts.length ? ',curves=' + parts.join(':') : '';
}
function hslChain(c, has) {
  const h = c.hsl; if (!h || typeof h !== 'object') return '';
  const norm = v => { v = num(v); return clamp(Math.abs(v) > 1 ? v / 100 : v, -1, 1); };
  const hue = clamp(h.h ?? h.hue, -180, 180), sat = norm(h.s ?? h.saturation), lit = norm(h.l ?? h.lightness);
  if (!hue && !sat && !lit) return '';
  const colors = { red:'r', yellow:'y', green:'g', cyan:'c', blue:'b', magenta:'m', all:'a' };
  const col = colors[String(h.color || 'all').toLowerCase()] ||
    (/^[rygcbma]$/.test(String(h.color || '')) ? h.color : 'a');
  if (has('huesaturation'))
    return `,huesaturation=hue=${fmt(hue)}:saturation=${fmt(sat)}:intensity=${fmt(lit)}:colors=${col}`;
  let fx = `,hue=h=${fmt(hue)}:s=${fmt(clamp(1 + sat, 0, 10))}`; // fallback: global hue/sat
  if (lit) fx += `,eq=brightness=${fmt(lit * 0.25)}`;
  return fx;
}
function lutChain(c) {
  if (!c.lutPath || !/\.(cube|3dl)$/i.test(String(c.lutPath))) return '';
  return `,lut3d=file='${escPath(c.lutPath)}':interp=tetrahedral`;
}
function repairChain(c, opts, idx, has) {
  const r = c.repair; if (!r || typeof r !== 'object') return '';
  let fx = '';
  if (r.stabilize) {
    const trf = opts._stabTransforms && opts._stabTransforms[idx];
    if (trf && has('vidstabtransform'))
      fx += `,vidstabtransform=input='${escPath(trf)}':smoothing=15:optzoom=1:crop=black`;
    else if (has('deshake')) fx += ',deshake=edge=mirror'; // single-pass fallback (no 2-pass data / no vidstab)
  }
  const den = r.denoise === true ? 'hqdn3d' : r.denoise;
  if (den === 'nlmeans' && has('nlmeans')) fx += ',nlmeans=s=3:p=5:r=9';
  else if (den) fx += ',hqdn3d=4:3:6:4.5';
  if (r.deflicker && has('deflicker')) {
    const d = typeof r.deflicker === 'object' ? r.deflicker : {};
    fx += `,deflicker=size=${Math.round(clamp(d.size ?? 5, 2, 129))}:mode=${/^(am|gm|hm|qm|cm|pm|median)$/.test(d.mode || '') ? d.mode : 'am'}`;
  }
  return fx;
}
// Pen mask: alpha from geq point-in-polygon (ray casting); feather via signed distance to edges.
function penMaskChain(c, p) {
  const m = c.penMask;
  if (!m || !Array.isArray(m.points) || m.points.length < 3) return '';
  const pts = m.points.map(pt => [clamp(pt[0], 0, 1) * p.w, clamp(pt[1], 0, 1) * p.h]);
  const cross = [], dist = [];
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    const dy = (y2 - y1) || 0.001;
    cross.push(`(eq(gt(${fmt(y1)},Y)+gt(${fmt(y2)},Y),1)*lt(X,${fmt(x1)}+(${fmt(x2 - x1)})*(Y-${fmt(y1)})/${fmt(dy)}))`);
    const dx = x2 - x1, ddy = y2 - y1, len2 = Math.max(1, dx * dx + ddy * ddy);
    const t = `clip(((X-${fmt(x1)})*${fmt(dx)}+(Y-${fmt(y1)})*${fmt(ddy)})/${fmt(len2)},0,1)`;
    dist.push(`hypot(X-(${fmt(x1)}+(${t})*${fmt(dx)}),Y-(${fmt(y1)}+(${t})*${fmt(ddy)}))`);
  }
  const inside = `mod(${cross.join('+')},2)`;
  let featherPx = num(m.feather);
  if (featherPx > 0 && featherPx <= 1) featherPx *= Math.min(p.w, p.h); // <=1: fraction of short side; >1: pixels
  const minDist = dist.reduce((acc, d) => acc ? `min(${acc},${d})` : d, ''); // min() is binary
  let mask = featherPx > 0
    ? `clip(0.5+(2*(${inside})-1)*${minDist}/${fmt(2 * featherPx)},0,1)`
    : `(${inside})`;
  if (m.invert) mask = `(1-${mask})`;
  return `,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*${mask}',format=yuva420p`;
}
function matteChain(c) {
  if (c.matte === 'alpha') return ',format=yuva420p';
  if (c.matte === 'luma')
    return `,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='0.299*r(X,Y)+0.587*g(X,Y)+0.114*b(X,Y)',format=yuva420p`;
  return '';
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
  const has = filterChecker(opts);
  const format = ['mp4','mov','gif','pngseq'].includes(opts.format) ? opts.format
    : (/\.gif$/i.test(outFile) ? 'gif' : /\.mov$/i.test(outFile) ? 'mov'
      : (/%\d*d/.test(outFile) && /\.png$/i.test(outFile)) ? 'pngseq' : 'mp4');
  const base = PRESETS[opts.preset] || PRESETS['1080p'];
  const p = { ...base };
  if (opts.w > 0) p.w = Math.round(opts.w);
  if (opts.h > 0) p.h = Math.round(opts.h);
  if (format !== 'pngseq') { p.w -= p.w % 2; p.h -= p.h % 2; } // encoders need even dims
  const fps = num(opts.fps) > 0 ? num(opts.fps) : 30;
  const bg = /^#[0-9a-f]{6}$/i.test(project.bg || '') ? project.bg.slice(1) : '000000';
  const vClips = (project.tracks.video || []).filter(c => c.path);
  if (!vClips.length) throw new Error('No video clip on the timeline');
  const aClips = (project.tracks.audio || []).filter(c => c.path);
  const oClips = (project.tracks.overlay || []).filter(c => c.path && c.kind !== 'adjustment');
  const adjClips = (project.tracks.overlay || []).filter(c => c.kind === 'adjustment');
  const inputs = [], inputOpts = [], fc = [];
  vClips.forEach(c => { inputs.push(c.path); inputOpts.push([]); });
  aClips.forEach(c => { inputs.push(c.path); inputOpts.push([]); });
  oClips.forEach(c => { inputs.push(c.path); inputOpts.push(['-loop','1','-t',String((c.duration||3)+1)]); });

  const vLabels = [], aLabels = [], aInfo = []; // aInfo: {label, clip, silent} for J/L placement
  vClips.forEach((c, i) => {
    const start = c.in || 0, end = c.out ?? c.duration, sp = c.speed || 1, d = clipDur(c);
    let chain;
    if (c.freeze) {
      chain = `[${i}:v]trim=start=${start}:end=${start+0.05},setpts=PTS-STARTPTS,` +
        `scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1,fps=${fps},` +
        `tpad=stop_mode=clone:stop_duration=${d.toFixed(3)},trim=end=${d.toFixed(3)},format=yuv420p`;
    } else {
      chain = `[${i}:v]trim=start=${start}:end=${end},setpts=(PTS-STARTPTS)/${sp}` +
        (c.reverse ? ',reverse' : '') +
        `,scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1,fps=${fps}` +
        ((c.w && c.h && (c.w < p.w || c.h < p.h)) ? ',unsharp=5:5:0.65:5:5:0.25' : '') + ',format=yuv420p';
    }
    if (c.flipH) chain += ',hflip';
    if (c.flipV) chain += ',vflip';
    if (c.rotation) chain += `,rotate=${num(c.rotation)}*PI/180:ow=rotw(${num(c.rotation)}*PI/180):oh=roth(${num(c.rotation)}*PI/180),scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_inp+full_chroma_int,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
    chain += repairChain(c, opts, i, has); // stabilize/denoise/deflicker at full frame size, before colour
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
    chain += colorWheelsChain(c) + curvesChain(c) + hslChain(c, has) + lutChain(c);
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
    if (c.opticalFlow && has('minterpolate'))
      chain += `,minterpolate=fps=${Math.max(60, fps)}:mi_mode=mci,fps=${fps}`; // interpolate up, then conform
    if (c.motionBlur && has('tblend'))
      chain += `,tblend=all_mode=average,tpad=stop_mode=clone:stop_duration=${(1 / fps).toFixed(4)},trim=end=${d.toFixed(3)},setpts=PTS-STARTPTS,fps=${fps}`;
    chain += matteChain(c) + penMaskChain(c, p);
    const hasAlpha = !!c.chroma || !!matteChain(c) || !!penMaskChain(c, p);
    if (hasAlpha) {
      // Composite alpha over project bg so masks/mattes/chroma are visible in yuv420p output.
      chain += `[vraw${i}]`; fc.push(chain);
      fc.push(`color=c=${bg}:s=${p.w}x${p.h}:r=${fps},trim=end=${d.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[vbg${i}]`);
      fc.push(`[vbg${i}][vraw${i}]overlay=format=auto,format=yuv420p[v${i}]`);
    } else {
      chain += `[v${i}]`; fc.push(chain);
    }
    vLabels.push(`v${i}`);
    // J/L split edit: audioIn/audioOut shift the audio source in/out points (seconds);
    // placement on the timeline (below) aligns audioIn<0 before the cut, audioOut>0 past it.
    const aStart = Math.max(0, start + num(c.audioIn));
    const aEnd = Math.max(aStart + 0.05, end + num(c.audioOut));
    const dA = Math.max(0.1, (aEnd - aStart) / sp);
    if (c.hasAudio !== false && !c.muted) {
      let a = `[${i}:a]atrim=start=${aStart.toFixed(3)}:end=${aEnd.toFixed(3)},asetpts=PTS-STARTPTS` +
        (c.reverse ? ',areverse' : '') +
        `,${atempoChain(sp)}${audioFx(c, has)},volume=${num(c.volume,1)}`;
      if (c.fadeIn) a += `,afade=t=in:st=0:d=${num(c.fadeIn)}`;
      if (c.fadeOut) a += `,afade=t=out:st=${Math.max(0,dA-num(c.fadeOut)).toFixed(3)}:d=${num(c.fadeOut)}`;
      a += `,aresample=48000[a${i}]`; fc.push(a); aLabels.push(`a${i}`);
      aInfo.push({ label: `a${i}`, clip: i, silent: false });
    } else {
      fc.push(`anullsrc=r=48000:cl=stereo,atrim=end=${d.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`);
      aLabels.push(`a${i}`);
      aInfo.push({ label: `a${i}`, clip: i, silent: true });
    }
  });

  // join video: xfade for transitions else concat
  let vOut = vLabels[0], acc = clipDur(vClips[0]);
  const vStarts = [0];
  for (let i = 1; i < vLabels.length; i++) {
    const tr = vClips[i].transition;
    if (tr && tr !== 'none' && XFADE[tr]) {
      const d = Math.min(num(vClips[i].transitionDur, 0.7) || 0.7, clipDur(vClips[i]) / 2, acc / 2);
      vStarts[i] = Math.max(0, acc - d);
      fc.push(`[${vOut}][${vLabels[i]}]xfade=transition=${XFADE[tr]}:duration=${d.toFixed(3)}:offset=${Math.max(0, acc - d).toFixed(3)}[vx${i}]`);
      vOut = `vx${i}`; acc += clipDur(vClips[i]) - d;
    } else {
      vStarts[i] = acc;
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
  // adjustment layers: full-frame colour, enabled only during start..start+duration.
  // Units match clip fields: brightness 0=neutral, contrast/saturation 1=neutral, hue degrees.
  adjClips.forEach((c, j) => {
    const st = num(c.start), en = st + (num(c.duration, 3) || 3);
    const enab = `:enable='between(t,${fmt(st)},${fmt(en)})'`;
    const eq = [];
    if (c.brightness) eq.push(`brightness=${fmt(clamp(c.brightness, -1, 1))}`);
    if (c.contrast && c.contrast !== 1) eq.push(`contrast=${fmt(clamp(c.contrast, -2, 2))}`);
    if (c.saturation && c.saturation !== 1) eq.push(`saturation=${fmt(clamp(c.saturation, 0, 3))}`);
    if (eq.length) { fc.push(`[${vOut}]eq=${eq.join(':')}${enab}[vadj${j}]`); vOut = `vadj${j}`; }
    if (c.hue) { fc.push(`[${vOut}]hue=h=${fmt(num(c.hue))}${enab}[vadh${j}]`); vOut = `vadh${j}`; }
  });
  // text overlays
  const font = fontFile();
  let vtSeq = 0;
  (project.tracks.text || []).forEach((t, i) => {
    const st = num(t.start), en = st + (num(t.duration,3) || 3);
    const size = Math.max(8, Math.round((num(t.size,64) || 64) * p.h / 1080));
    const xPct = num(t.x, 50) / 100, yPct = num(t.y, t.position === 'top' ? 10 : t.position === 'center' ? 50 : 88) / 100;
    let x = `(w-text_w)*${xPct.toFixed(3)}`, y = `(h-text_h)*${yPct.toFixed(3)}`;
    let alpha = '';
    if (t.anim === 'fade') alpha = `:alpha='if(lt(t,${st+0.5}),(t-${st})/0.5,if(gt(t,${en-0.5}),(${en}-t)/0.5,1))'`;
    if (t.anim === 'slideUp') y = `(h-text_h)*${yPct.toFixed(3)}+if(lt(t,${st+0.5}),(1-(t-${st})/0.5)*60,0)`;
    if (t.anim === 'pop') alpha = `:alpha='if(lt(t,${st+0.25}),(t-${st})/0.25,1)'`;
    const box = t.bg ? `:box=1:boxcolor=${hexColor(t.bg)}@0.65:boxborderw=14` : '';
    const style = t.textStyle;
    // one drawtext layer; extra = ':fontcolor=..:borderw=..' etc.
    const layer = (text, lx, ly, extra, enable) => {
      const lbl = `vt${i}_${vtSeq++}`;
      fc.push(`[${vOut}]drawtext=${font ? `fontfile='${escPath(font)}':` : ''}text='${esc(text)}':fontsize=${size}` +
        `${extra}:x='${lx}':y='${ly}'${alpha}:enable='${enable}'[${lbl}]`);
      vOut = lbl;
    };
    const baseExtra = `:fontcolor=${hexColor(t.color || 'ffffff')}:borderw=${t.stroke===false?0:3}:bordercolor=black${box}`;
    const whole = `between(t,${fmt(st)},${fmt(en)})`;
    const charW = size * 0.58, spaceW = size * 0.32; // estimated advance for word/char placement
    const karaoke = t.karaoke && Array.isArray(t.karaoke.words) && t.karaoke.words.length ? t.karaoke : null;
    if (karaoke) {
      // words timed relative to text start; base line per-word + timed highlight copy on top
      const words = karaoke.words.map(w => ({ w: String(w.w ?? w.word ?? ''),
        start: num(w.start), end: num(w.end, num(w.start) + 0.4) })).filter(w => w.w);
      const widths = words.map(w => w.w.length * charW);
      const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);
      const baseX = `(w-${Math.round(totalW)})*${xPct.toFixed(3)}`;
      const hi = hexColor(karaoke.highlight || '#ffff00');
      let off = 0;
      const placed = words.map((w, k) => { const o = off; off += widths[k] + spaceW; return { ...w, x: `(${baseX}+${Math.round(o)})` }; });
      for (const w of placed) layer(w.w, w.x, y, baseExtra, whole);
      for (const w of placed) {
        const ws = st + Math.max(0, w.start), we = Math.min(en, st + Math.max(w.end, w.start + 0.05));
        const glow = style === 'neon' ? `:borderw=${Math.max(2, Math.round(size/6))}:bordercolor=${hi}@0.6` : ':borderw=3:bordercolor=black';
        layer(w.w, w.x, y, `:fontcolor=${hi}${glow}`, `between(t,${fmt(ws)},${fmt(we)})`);
      }
    } else if (style === 'arc' && t.text) {
      // per-char drawtext along a shallow arc (drawtext cannot rotate glyphs)
      const chars = [...String(t.text)];
      const totalW = chars.length * charW, baseX = `(w-${Math.round(totalW)})*${xPct.toFixed(3)}`;
      chars.forEach((ch, k) => {
        if (ch === ' ') return;
        const rel = chars.length > 1 ? (2 * (k - (chars.length - 1) / 2) / (chars.length - 1)) : 0;
        const lift = Math.round(size * 0.9 * (1 - rel * rel));
        layer(ch, `(${baseX}+${Math.round(k * charW)})`, `(${y}-${lift})`, baseExtra, whole);
      });
    } else if (style === 'neon') {
      const neon = hexColor(t.neonColor || (t.color && t.color !== '#ffffff' && t.color !== 'white' ? t.color : '#00ffff'));
      layer(t.text, x, y, `:fontcolor=${neon}:borderw=${Math.max(3, Math.round(size/4))}:bordercolor=${neon}@0.30`, whole);
      layer(t.text, x, y, `:fontcolor=${neon}:borderw=${Math.max(2, Math.round(size/8))}:bordercolor=${neon}@0.55`, whole);
      layer(t.text, x, y, `:fontcolor=0xffffff:borderw=1:bordercolor=${neon}${box}`, whole);
    } else if (style === '3d') {
      const depth = Math.max(2, Math.round(size / 10)), dark = hexColor(t.shadowColor || '#222222');
      for (let k = depth; k >= 1; k--)
        layer(t.text, `(${x}+${k * 2})`, `(${y}+${k * 2})`, `:fontcolor=${dark}:borderw=0`, whole);
      layer(t.text, x, y, baseExtra, whole);
    } else {
      layer(t.text, x, y, baseExtra, whole);
    }
  });
  // audio join. With any J/L offset, place each clip's audio on the timeline with adelay+amix
  // so it can start before / end after its picture; otherwise plain concat (legacy behaviour).
  let aOut = null;
  const jlMode = vClips.some(c => num(c.audioIn) || num(c.audioOut));
  if (jlMode) {
    const placed = [];
    for (const info of aInfo) {
      if (info.silent) { fc.push(`[${info.label}]anullsink`); continue; }
      const c = vClips[info.clip];
      const at = Math.max(0, vStarts[info.clip] + num(c.audioIn) / (c.speed || 1));
      const delay = Math.round(at * 1000);
      fc.push(`[${info.label}]adelay=${delay}|${delay}[apl${info.clip}]`);
      placed.push(`apl${info.clip}`);
    }
    if (placed.length === 1) aOut = placed[0];
    else if (placed.length > 1) {
      fc.push(placed.map(l => `[${l}]`).join('') +
        `amix=inputs=${placed.length}:duration=longest:dropout_transition=0:normalize=0[amain]`);
      aOut = 'amain';
    }
  } else if (aLabels.length === 1) aOut = aLabels[0];
  else if (aLabels.length > 1) {
    fc.push(aLabels.map(l => `[${l}]`).join('') + `concat=n=${aLabels.length}:v=0:a=1[amain]`);
    aOut = 'amain';
  }
  aClips.forEach((c, j) => {
    const idx = vClips.length + j;
    const aStart = Math.max(0, (c.in || 0) + num(c.audioIn));
    const aEnd = Math.max(aStart + 0.05, (c.out ?? c.duration) + num(c.audioOut));
    const delay = Math.round(Math.max(0, num(c.start) + num(c.audioIn) / (c.speed || 1)) * 1000);
    const d = Math.max(0.1, (aEnd - aStart) / (c.speed || 1));
    let a = `[${idx}:a]atrim=start=${aStart.toFixed(3)}:end=${aEnd.toFixed(3)},asetpts=PTS-STARTPTS,${atempoChain(c.speed||1)}${audioFx(c, has)},volume=${num(c.volume,0.8)}`;
    if (c.fadeIn) a += `,afade=t=in:st=0:d=${num(c.fadeIn)}`;
    if (c.fadeOut) a += `,afade=t=out:st=${Math.max(0,d-num(c.fadeOut)).toFixed(3)}:d=${num(c.fadeOut)}`;
    a += `,adelay=${delay}|${delay},aresample=48000[ax${j}]`; fc.push(a);
    if (c.duck && aOut && has('sidechaincompress')) {
      // duck this (music) clip under the main/voice bus: split bus, use copy as sidechain key
      const dk = typeof c.duck === 'object' ? c.duck : {};
      fc.push(`[${aOut}]asplit=2[amkeep${j}][ascraw${j}]`);
      fc.push(`[ascraw${j}]apad=whole_dur=${totalDur.toFixed(3)},atrim=end=${totalDur.toFixed(3)},asetpts=PTS-STARTPTS[asc${j}]`);
      fc.push(`[ax${j}][asc${j}]sidechaincompress=threshold=${fmt(clamp(dk.threshold ?? 0.04, 0.000976563, 1))}` +
        `:ratio=${fmt(clamp(dk.ratio ?? 8, 1, 20))}:attack=${fmt(clamp(dk.attack ?? 20, 0.01, 2000))}` +
        `:release=${fmt(clamp(dk.release ?? 300, 0.01, 9000))}:level_sc=${fmt(clamp(dk.levelSc ?? 1, 0.015625, 64))}[aduck${j}]`);
      fc.push(`[amkeep${j}][aduck${j}]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0[amx${j}]`);
      aOut = `amx${j}`;
    } else if (aOut) { fc.push(`[${aOut}][ax${j}]amix=inputs=2:duration=longest:dropout_transition=0[amx${j}]`); aOut = `amx${j}`; }
    else aOut = `ax${j}`;
  });
  // loudness normalisation on the final mix (project.loudnorm: -14/-16/-23, true=-16, or {I,TP,LRA})
  const audioOutWanted = !opts.audioOnly ? (format === 'mp4' || format === 'mov') : true;
  if (aOut && project.loudnorm && audioOutWanted && has('loudnorm')) {
    const ln = typeof project.loudnorm === 'object' ? project.loudnorm
      : { I: project.loudnorm === true ? -16 : num(project.loudnorm, -16) };
    fc.push(`[${aOut}]loudnorm=I=${fmt(clamp(ln.I ?? -16, -70, -5))}:TP=${fmt(clamp(ln.TP ?? -1.5, -9, 0))}` +
      `:LRA=${fmt(clamp(ln.LRA ?? 11, 1, 50))},aresample=48000[afinal]`);
    aOut = 'afinal';
  }
  if (aOut && !audioOutWanted && !opts.audioOnly) { fc.push(`[${aOut}]anullsink`); aOut = null; }

  if (opts.audioOnly) fc.push(`[${vOut}]nullsink`);
  // GIF: two-branch palette for quality; fps defaults to 15 unless opts.fps was given
  if (!opts.audioOnly && format === 'gif') {
    const gifFps = num(opts.fps) > 0 ? num(opts.fps) : 15;
    fc.push(`[${vOut}]fps=${gifFps},split[gsa][gsb]`);
    fc.push('[gsa]palettegen=stats_mode=diff[gpal]');
    fc.push('[gsb][gpal]paletteuse=dither=bayer:bayer_scale=5[vgif]');
    vOut = 'vgif';
  }
  const args = ['-y'];
  inputs.forEach((f, i) => { args.push(...inputOpts[i], '-i', f); });
  args.push('-filter_complex', fc.join(';'));
  if (opts.audioOnly) {
    if (aOut) args.push('-map', `[${aOut}]`);
    args.push('-vn', '-c:a', 'libmp3lame', '-b:a', '320k', '-ar', '48000', '-metadata', 'title=' + (opts.name || 'SarkoCut Export'), '-metadata', 'artist=WOALID', '-metadata', 'comment=Exported with SarkoCut - Developed by WOALID', '-id3v2_version', '3', '-t', totalDur.toFixed(3), outFile);
    return { args, duration: totalDur, format, outFile, w: p.w, h: p.h, fps, audioOnly: true };
  }
  if (format === 'gif') {
    args.push('-map', `[${vOut}]`, '-an', '-loop', '0', '-t', totalDur.toFixed(3), outFile);
    return { args, duration: totalDur, format, outFile, w: p.w, h: p.h, fps: num(opts.fps)>0?num(opts.fps):15, encoder: 'gif-palette' };
  }
  if (format === 'pngseq') {
    const pattern = /%\d*d/.test(outFile) ? outFile
      : outFile.replace(/(\.png)?$/i, '-%04d.png');
    args.push('-map', `[${vOut}]`, '-an', '-c:v', 'png', '-r', String(fps),
      '-t', totalDur.toFixed(3), pattern);
    return { args, duration: totalDur, format, outFile: pattern, w: p.w, h: p.h, fps, encoder: 'png' };
  }
  // mp4 / mov
  const prores = format === 'mov' && opts.codec === 'prores';
  args.push('-map', `[${vOut}]`);
  if (aOut) args.push('-map', `[${aOut}]`, '-c:a', prores ? 'pcm_s16le' : 'aac', '-b:a', '192k');
  if (prores) {
    args.push('-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le',
      '-r', String(fps), '-t', totalDur.toFixed(3), outFile);
    return { args, duration: totalDur, format, outFile };
  }
  const enc = opts.encoder || (opts.codec === 'hevc' ? 'libx265' : 'libx264');
  args.push('-c:v', enc);
  if (enc.startsWith('libx')) args.push('-preset', p.w>=3840 ? 'slow' : 'medium', '-profile:v', 'high');
  else if (enc.includes('nvenc')) args.push('-preset', 'p5', '-tune', 'hq', '-rc', 'vbr');
  else if (enc.includes('qsv')) args.push('-preset', 'medium');
  else if (enc.includes('amf')) args.push('-quality', 'balanced');
  // targetMB (MiB) -> video bitrate, reserving 192k for audio when present
  const targetBps = num(opts.targetMB) > 0
    ? Math.max(100000, Math.floor(num(opts.targetMB) * 1024 * 1024 * 8 / Math.max(0.1, totalDur)) - (aOut ? 192000 : 0))
    : 0;
  // Export Studio rate control: lanczos upscale (in filter graph) + fps-aware bitrate ladder.
  const ladder = p.w >= 3840 ? (fps >= 50 ? { b: 55, max: 70, buf: 110 } : { b: 45, max: 60, buf: 90 })
    : p.w >= 1920 || p.h >= 1920 ? (fps >= 50 ? { b: 15, max: 20, buf: 30 } : { b: 12, max: 16, buf: 24 })
    : p.w >= 1280 ? { b: 7, max: 10, buf: 14 } : { b: 4, max: 6, buf: 8 };
  if (targetBps) args.push('-b:v', String(targetBps), '-maxrate', String(targetBps), '-bufsize', String(targetBps * 2));
  else if (opts.bitrate > 0) args.push('-b:v', opts.bitrate + 'M', '-maxrate', Math.round(opts.bitrate*1.27) + 'M', '-bufsize', (opts.bitrate*2) + 'M');
  else if (enc.startsWith('libx')) {
    args.push('-crf', String(opts.crf > 0 ? opts.crf : p.crf), '-b:v', ladder.b + 'M',
      '-maxrate', ladder.max + 'M', '-bufsize', ladder.buf + 'M');
  } else if (enc.includes('nvenc')) {
    args.push('-cq', '20', '-b:v', ladder.b + 'M', '-maxrate', ladder.max + 'M', '-bufsize', ladder.buf + 'M');
  } else if (enc.includes('qsv')) {
    args.push('-global_quality', '20', '-b:v', ladder.b + 'M', '-maxrate', ladder.max + 'M', '-bufsize', ladder.buf + 'M');
  } else if (enc.includes('amf')) {
    args.push('-rc', 'cqp', '-qp_i', '20', '-qp_p', '20', '-b:v', ladder.b + 'M', '-maxrate', ladder.max + 'M', '-bufsize', ladder.buf + 'M');
  } else args.push('-b:v', ladder.b + 'M', '-maxrate', ladder.max + 'M', '-bufsize', ladder.buf + 'M');
  args.push('-pix_fmt', 'yuv420p', '-r', String(fps), '-t', totalDur.toFixed(3),
    '-movflags', '+faststart', outFile);
  return { args, duration: totalDur, format, outFile, targetBps: targetBps || undefined, w: p.w, h: p.h, fps, encoder: enc };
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
    let err = ''; const t0 = Date.now();
    proc.stderr.on('data', d => {
      err += d; if (err.length > 200000) err = err.slice(-100000);
      const txt = String(d);
      const m = txt.match(/time=(\d+):(\d+):([\d.]+)/);
      if (m && onProgress) {
        const sec = (+m[1])*3600+(+m[2])*60+(+m[3]);
        const pct = Math.min(99, Math.round(sec / Math.max(0.1, built.duration) * 100));
        const fm = txt.match(/frame=\s*(\d+)/), sm = txt.match(/speed=\s*([\d.]+)x/);
        const elapsed = (Date.now()-t0)/1000;
        onProgress({ pct, frame: fm ? +fm[1] : null, speed: sm ? +sm[1] : null,
          renderedSec: sec, duration: built.duration, elapsed,
          eta: pct > 0 ? Math.max(0, elapsed*(100-pct)/pct) : null });
      }
    });
    proc.on('error', e => { activeProcs.delete(proc); reject(exportCancelled ? new Error('Export cancelled') : e); });
    proc.on('close', code => { activeProcs.delete(proc);
      if (exportCancelled) return reject(new Error('Export cancelled'));
      const effOut = built.outFile || outFile;
      let size = 0, exists = false;
      if (built.format === 'pngseq') { // count frames matching the %04d pattern
        const dir = path.dirname(effOut), base = path.basename(effOut);
        const rx = new RegExp('^' + base.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/%\d*d/, '\\d+') + '$');
        try { for (const f of fs.readdirSync(dir)) if (rx.test(f)) { exists = true; size += fs.statSync(path.join(dir, f)).size; } } catch (e) {}
      } else if (fs.existsSync(effOut)) { exists = true; size = fs.statSync(effOut).size; }
      return code === 0 && exists && size > 0
        ? resolve({ outFile: effOut, size, format: built.format, encoder: built.encoder || (presetKey&&presetKey.encoder)||'cpu', w: built.w, h: built.h, fps: built.fps, duration: built.duration, audioOnly: !!built.audioOnly, renderSec: (Date.now()-t0)/1000 })
        : reject(new Error('FFmpeg export failed: ' + err.slice(-800))); });
  });
}
// vidstab pass 1 for one clip: detect transforms at the same frame size the main
// graph will apply vidstabtransform at. Resolves true on success.
function vidstabDetect(ffmpegPath, clip, w, h, fps, bg, trfPath) {
  return new Promise(res => {
    const start = clip.in || 0, end = clip.out ?? clip.duration, sp = clip.speed || 1;
    const vf = `trim=start=${start}:end=${end},setpts=(PTS-STARTPTS)/${sp}` +
      (clip.reverse ? ',reverse' : '') +
      `,scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1,fps=${fps}` +
      `,vidstabdetect=result='${escPath(trfPath)}':shakiness=5:accuracy=15`;
    const proc = spawn(ffmpegPath || 'ffmpeg', ['-y', '-i', clip.path, '-vf', vf, '-an', '-f', 'null', '-']);
    activeProcs.add(proc);
    proc.stderr.on('data', () => {});
    proc.on('error', () => { activeProcs.delete(proc); res(false); });
    proc.on('close', code => { activeProcs.delete(proc);
      res(code === 0 && fs.existsSync(trfPath) && fs.statSync(trfPath).size > 0); });
  });
}
async function exportProject(project, outFile, presetKey, ffmpegPath, onProgress) {
  const opts = (presetKey && typeof presetKey === 'object') ? { ...presetKey } : { preset: presetKey };
  opts.ffmpegPath = ffmpegPath;
  const filters = availableFilters(ffmpegPath);
  if (filters) opts._filters = [...filters];
  const has = filterChecker(opts);
  const fmtOut = opts.format || (/\.gif$/i.test(outFile) ? 'gif' : /\.mov$/i.test(outFile) ? 'mov' : 'mp4');
  if (!opts.audioOnly && fmtOut !== 'gif' && fmtOut !== 'pngseq' && opts.codec !== 'prores'
      && opts.hwAccel !== false && !opts.encoder) {
    try { const hw = await detectHwEncoder(ffmpegPath, opts.codec); if (hw) opts.encoder = hw; } catch (e) {}
  }
  // 2-pass stabilization: run vidstabdetect per stabilize clip into a temp dir.
  // If vidstab is absent or detection fails, buildArgs falls back to deshake.
  let tmpDir = null;
  const vClips = ((project.tracks && project.tracks.video) || []).filter(c => c.path);
  const stabIdx = vClips.map((c, i) => (c.repair && c.repair.stabilize ? i : -1)).filter(i => i >= 0);
  if (stabIdx.length && has('vidstabdetect') && has('vidstabtransform')) {
    const base = PRESETS[opts.preset] || PRESETS['1080p'];
    let w = opts.w > 0 ? Math.round(opts.w) : base.w, h = opts.h > 0 ? Math.round(opts.h) : base.h;
    if (fmtOut !== 'pngseq') { w -= w % 2; h -= h % 2; }
    const fps = num(opts.fps) > 0 ? num(opts.fps) : 30;
    const bg = /^#[0-9a-f]{6}$/i.test(project.bg || '') ? project.bg.slice(1) : '000000';
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sarkocut-vidstab-'));
    opts._stabTransforms = {};
    for (const i of stabIdx) {
      const trf = path.join(tmpDir, `transforms-${i}.trf`);
      if (await vidstabDetect(ffmpegPath, vClips[i], w, h, fps, bg, trf)) opts._stabTransforms[i] = trf;
      // else: leave unset -> deshake fallback in repairChain
    }
    if (!Object.keys(opts._stabTransforms).length) delete opts._stabTransforms;
  }
  try { return await runExport(project, outFile, opts, ffmpegPath, onProgress); }
  catch (e) {
    if (opts.encoder && !exportCancelled) { // hardware path failed mid-render: CPU fallback
      delete opts.encoder;
      return runExport(project, outFile, opts, ffmpegPath, onProgress);
    }
    throw e;
  } finally {
    if (tmpDir) { try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {} }
  }
}
module.exports = { PRESETS, FILTERS, XFADE, buildArgs, exportProject, clipDur, detectHwEncoder, cancelActiveExport, availableFilters };
