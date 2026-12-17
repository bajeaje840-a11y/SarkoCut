/* SarkoCut Export Studio — Developed by WOALID.
   Final Export flow: output folder is picked once (Browse) and cached in
   exportConfig.outputPath (localStorage). Final Export starts FFmpeg
   immediately and never re-opens a file dialog. */
(function () {
  'use strict';
  var $id = function (i) { return document.getElementById(i); };
  var modal = $id('exportModal'); if (!modal) return;
  modal.style.zIndex = '80';
  var bridge = window.api || {};
  var exportConfig = { outputPath: '' };
  try { exportConfig.outputPath = localStorage.getItem('sarkocut-export-dir') || ''; } catch (e) {}
  window.exportConfig = exportConfig;

  /* ---------- styles ---------- */
  var st = document.createElement('style');
  st.textContent = [
    '#exportModal .exCard{background:linear-gradient(160deg,#151a22,#10141b);border:1px solid #26303f;border-radius:16px;padding:22px;width:460px;max-height:92vh;overflow:auto;box-shadow:0 24px 70px #000c}',
    '#exportModal h3{font-size:19px}',
    '#exportModal .exSub{color:#8fa3b8;font-size:12px;margin:-6px 0 14px}',
    '#exVideoSettings{position:relative;transition:filter .25s,opacity .25s;border-radius:12px;padding:4px 8px}',
    '#exVideoSettings.audioBlur{filter:blur(2.5px);opacity:.45;pointer-events:none}',
    '#exVideoSettings.audioBlur:after{content:"";position:absolute;inset:0;background:rgba(20,120,220,.16);border:1px solid rgba(60,160,255,.35);border-radius:12px}',
    '#exFinalBtn{background:linear-gradient(90deg,#0ea5c6,#10b981);color:#fff;font-weight:700;font-size:15px;padding:12px;border-radius:10px;border:0;width:100%;cursor:pointer}',
    '#exFinalBtn:disabled{opacity:.55;cursor:wait}',
    '#exportStudioModal{display:none;position:fixed;inset:0;background:rgba(4,8,14,.82);z-index:90;align-items:center;justify-content:center}',
    '.esCard{position:relative;background:linear-gradient(165deg,#18202c,#0f141d);border:1px solid #2a3648;border-radius:20px;padding:26px 30px;width:560px;max-width:94vw;max-height:94vh;overflow:auto;text-align:center;box-shadow:0 30px 90px #000d}',
    '.esCard h3{margin:0 0 4px;font-size:21px;color:#f1f5f9}',
    '.esCard .esBrand{color:#7dd3fc;font-size:12px;margin-bottom:14px}',
    '#esFire{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:20px}',
    '.esRingWrap{position:relative;width:210px;height:210px;margin:6px auto}',
    '.esRingWrap svg{transform:rotate(-90deg)}',
    '#esPct{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:44px;font-weight:800;color:#34d399}',
    '#esPct small{font-size:14px;color:#a7f3d0;font-weight:600}',
    '#esStats{color:#cbd5e1;font-size:13px;line-height:1.7;min-height:44px}',
    '#esMeta{display:none;text-align:left;background:#131a25;border:1px solid #26303f;border-radius:12px;padding:14px 18px;margin:14px 0;font-size:13px;color:#e2e8f0;line-height:1.9;word-break:break-all}',
    '#esMeta b{color:#94a3b8;font-weight:600;display:inline-block;min-width:132px}',
    '.esBtns{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:14px}',
    '.esBtns button{padding:10px 16px;border-radius:10px;border:1px solid #334155;background:#1c2635;color:#e2e8f0;cursor:pointer;font-size:13px}',
    '.esBtns button:hover{border-color:#14b8d4;color:#fff}',
    '#esClose{background:linear-gradient(90deg,#0ea5c6,#10b981);color:#fff;border:0;font-weight:700}'
  ].join('\n');
  document.head.appendChild(st);

  /* ---------- reshape export modal ---------- */
  var box = modal.firstElementChild;
  box.className = 'exCard'; box.removeAttribute('style');
  var h3 = box.querySelector('h3');
  if (h3) {
    h3.textContent = '🎬 SarkoCut Export Studio';
    var sub = document.createElement('div'); sub.className = 'exSub';
    sub.textContent = 'Developed by WOALID • No watermark • Original files at full quality';
    h3.after(sub);
  }
  // Wrap video-only settings so Audio Only can blur/disable them.
  var wrap = document.createElement('div'); wrap.id = 'exVideoSettings';
  ['exRes', 'exCodec', 'exFormat', 'exFps', 'exBitrate'].forEach(function (id) {
    var el = $id(id); if (!el) return;
    var node = el.closest('.row') || el;
    var label = node.previousElementSibling;
    if (label && label.tagName === 'LABEL' && !label.contains(el)) wrap.appendChild(label);
    wrap.appendChild(node);
  });
  var audioLabel = $id('exAudioOnly') ? $id('exAudioOnly').closest('label') : null;
  if (audioLabel) box.insertBefore(wrap, audioLabel); else box.appendChild(wrap);
  if (audioLabel) {
    audioLabel.innerHTML = '<input type="checkbox" id="exAudioOnly" style="width:auto"> 🎵 Audio Only (Export as MP3, 320 kbps)';
    var hint = document.createElement('div'); hint.className = 'note'; hint.id = 'exAudioHint';
    hint.textContent = 'When checked, video settings blur out and only a pure MP3 is rendered.';
    audioLabel.after(hint);
  }
  // Cached output path into the field.
  var dirInput = $id('exDir');
  if (dirInput && exportConfig.outputPath) dirInput.value = exportConfig.outputPath;
  if (dirInput) dirInput.placeholder = 'Browse once — folder is remembered (default: Videos/SarkoCut Exports)';
  // Final Export button replaces the plain Export button.
  var oldBtn = box.querySelector('button.primary');
  var finalBtn = document.createElement('button');
  finalBtn.id = 'exFinalBtn'; finalBtn.textContent = '🚀 Final Export';
  finalBtn.onclick = function () { window.confirmExport(); };
  if (oldBtn) oldBtn.replaceWith(finalBtn); else box.appendChild(finalBtn);

  function applyAudioOnly() {
    var on = !!($id('exAudioOnly') && $id('exAudioOnly').checked);
    wrap.classList.toggle('audioBlur', on);
    wrap.querySelectorAll('select,input').forEach(function (el) { el.disabled = on; });
    if (finalBtn) finalBtn.textContent = on ? '🎵 Final Export — MP3' : '🚀 Final Export';
  }
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'exAudioOnly') applyAudioOnly();
  });
  applyAudioOnly();
  var fpsSel=$id('exFps');
  if(fpsSel&&!fpsSel.querySelector('option[value="15"]')){var o15=document.createElement('option');o15.value='15';o15.textContent='15';fpsSel.insertBefore(o15,fpsSel.firstChild);}

  /* Browse: pick once, cache immediately. Never called by Final Export. */
  window.chooseExportDir = async function () {
    if (!bridge.chooseFolder) { if (window.status) status('Folder picker needs the desktop app'); return; }
    var d = await bridge.chooseFolder();
    if (d) {
      exportConfig.outputPath = d;
      try { localStorage.setItem('sarkocut-export-dir', d); } catch (e) {}
      if ($id('exDir')) $id('exDir').value = d;
      if (window.status) status('📁 Output folder saved: ' + d);
    }
  };

  /* Delivery presets apply to the visible fields instantly (non-blocking). */
  var DELIVERY = {
    youtube4k: { preset: '4k', fps: 60, format: 'mp4' },
    reels: { preset: 'vertical', fps: 60, format: 'mp4' },
    whatsapp25: { preset: '720p', fps: 30, format: 'mp4', targetMB: 25 },
    whatsapp50: { preset: '1080p', fps: 30, format: 'mp4', targetMB: 50 },
    gif: { preset: '720p', fps: 15, format: 'gif' },
    pngseq: { preset: '1080p', fps: 30, format: 'pngseq' }
  };
  document.addEventListener('change', function (e) {
    if (!e.target || e.target.id !== 'v8Preset') return;
    var p = DELIVERY[e.target.value]; if (!p) return;
    if ($id('exRes')) $id('exRes').value = p.preset;
    if ($id('exFps')) $id('exFps').value = String(p.fps);
    if ($id('exFormat')) $id('exFormat').value = p.format;
    if (window.status) status('Delivery preset applied: ' + e.target.selectedOptions[0].textContent);
  });

  /* Lower buttons: async, guarded, never freeze the UI. */
  function guard(id) {
    var b = $id(id); if (!b || !b.onclick || b.dataset.guarded) return;
    var fn = b.onclick; b.dataset.guarded = '1';
    b.onclick = function (ev) {
      if (b.disabled) return; b.disabled = true;
      Promise.resolve().then(function(){return fn.call(b,ev);}).catch(function (e) {
        if (window.status) status('❌ ' + (e && e.message || e));
      }).finally(function () { b.disabled = false; });
    };
  }
  ['v8SaveProfile','v8QueueAdd','v8Chapters','v8Collect','v8Update2'].forEach(guard);
  /* ---------- progress + fireworks success modal ---------- */
  var sm = document.createElement('div'); sm.id = 'exportStudioModal';
  sm.innerHTML =
    '<div class="esCard"><canvas id="esFire"></canvas>' +
    '<h3 id="esTitle">🎬 SarkoCut Export Studio — Rendering…</h3>' +
    '<div class="esBrand">Developed by WOALID</div>' +
    '<div class="esRingWrap"><svg width="210" height="210" viewBox="0 0 210 210">' +
    '<circle cx="105" cy="105" r="92" fill="none" stroke="#26303f" stroke-width="14"/>' +
    '<circle id="esRing" cx="105" cy="105" r="92" fill="none" stroke="url(#esGrad)" stroke-width="14" stroke-linecap="round" stroke-dasharray="578.05" stroke-dashoffset="578.05"/>' +
    '<defs><linearGradient id="esGrad" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#34d399"/></linearGradient></defs></svg>' +
    '<div id="esPct">0%<small>Rendering…</small></div></div>' +
    '<div id="esStats">Starting FFmpeg…</div>' +
    '<div id="esMeta"></div>' +
    '<div class="esBtns">' +
    '<button id="esCancel">✖ Cancel Export</button>' +
    '<button id="esFolder" style="display:none">📁 Show in Folder</button>' +
    '<button id="esPlay" style="display:none">▶️ Play / Preview</button>' +
    '<button id="esShare" style="display:none">🔗 Direct Link / Upload</button>' +
    '<button id="esClose" style="display:none">⚡ Close / New Export</button>' +
    '</div></div>';
  document.body.appendChild(sm);
  var C = 578.05, t0 = 0, timer = null, outFile = null, lastPct = 0, fireStop = null;

  function fmtTime(s) {
    s = Math.max(0, Math.round(s || 0));
    return String(Math.floor(s / 3600)).padStart(2, '0') + ':' +
      String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function escHtml(x){return String(x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function fmtSize(b) {
    if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    return (b / 1024).toFixed(0) + ' KB';
  }
  function setPct(p, label) {
    p = Math.max(0, Math.min(100, Math.round(p))); lastPct = p;
    $id('esRing').style.strokeDashoffset = String(C * (1 - p / 100));
    $id('esPct').innerHTML = p + '%<small>' + (label || (p >= 100 ? 'Export Complete' : 'Rendering…')) + '</small>';
    var fill = $id('fill'); if (fill) fill.style.width = p + '%';
  }
  function fireworks() {
    var cv = $id('esFire'), card = sm.firstElementChild;
    cv.width = card.clientWidth; cv.height = card.clientHeight;
    var ctx = cv.getContext('2d'), parts = [], raf = null, until = Date.now() + 4200;
    var colors = ['#fbbf24', '#22d3ee', '#34d399', '#f472b6', '#fde68a', '#38bdf8'];
    function burst() {
      var x = cv.width * (0.15 + Math.random() * 0.7), y = cv.height * (0.12 + Math.random() * 0.4);
      var col = colors[Math.floor(Math.random() * colors.length)];
      for (var i = 0; i < 70; i++) {
        var a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 4.2;
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col: col });
      }
    }
    burst(); burst();
    var iv = setInterval(burst, 650);
    (function tick() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts = parts.filter(function (p) { return p.life > 0; });
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.vx *= 0.985; p.life -= 0.012;
        ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.1, 0, 7); ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (Date.now() < until || parts.length) raf = requestAnimationFrame(tick);
      else { clearInterval(iv); ctx.clearRect(0, 0, cv.width, cv.height); }
    })();
    fireStop = function () { clearInterval(iv); if (raf) cancelAnimationFrame(raf); ctx.clearRect(0, 0, cv.width, cv.height); };
  }
  function showStudio() {
    sm.style.display = 'flex'; outFile = null; setPct(0);
    $id('esTitle').textContent = '🎬 SarkoCut Export Studio — Rendering…';
    $id('esMeta').style.display = 'none';
    ['esFolder', 'esPlay', 'esShare', 'esClose'].forEach(function (i) { $id(i).style.display = 'none'; });
    $id('esCancel').style.display = '';
    $id('esStats').textContent = 'Starting FFmpeg…';
    t0 = Date.now(); clearInterval(timer);
    timer = setInterval(function () {
      if (lastPct < 100) {
        var el = (Date.now() - t0) / 1000;
        var eta = lastPct > 0 ? el * (100 - lastPct) / lastPct : null;
        if(lastPct===0)$id('esStats').textContent='Rendering… Elapsed '+fmtTime(el);
      }
    }, 500);
  }
  function doneStudio(r, opts) {
    clearInterval(timer); outFile = r.outFile; setPct(100);
    $id('esTitle').textContent = '🎬 SarkoCut Export Studio — Render Complete! ✅';
    var encName = { h264_nvenc: 'MP4 / H.264 (NVIDIA NVENC Hardware Accelerated)',
      h264_qsv: 'MP4 / H.264 (Intel QuickSync Hardware Accelerated)',
      h264_amf: 'MP4 / H.264 (AMD AMF Hardware Accelerated)',
      libx265: 'MP4 / HEVC (H.265 CPU)', libx264: 'MP4 / H.264 (CPU libx264)' }[r.encoder] ||
      ((r.format || 'mp4').toUpperCase() + ' / ' + (r.encoder || 'CPU'));
    var resLine = r.audioOnly ? 'Audio only • MP3 320 kbps • 48 kHz'
      : (r.w >= 3840 ? '4K UHD' : r.w >= 1920 || r.h >= 1920 ? 'Full HD' : 'HD') +
        ' (' + r.w + '×' + r.h + ') @ ' + (r.fps || opts.fps || 30) + ' FPS • High Quality Upscaler Active (Lanczos)';
    $id('esStats').innerHTML = '✅ <b>100% Export Complete</b> — rendered in ' + fmtTime(r.renderSec || (Date.now() - t0) / 1000);
    $id('esMeta').innerHTML =
      '<div><b>File Name:</b> ' + escHtml(String(r.outFile).split(/[\\/]/).pop()) + '</div>' +
      '<div><b>File Size:</b> <span style="font-weight:700">' + fmtSize(r.size) + '</span> (actual valid size)</div>' +
      '<div><b>Resolution &amp; FPS:</b> ' + resLine + '</div>' +
      '<div><b>Format &amp; Codec:</b> ' + (r.audioOnly ? 'MP3 / libmp3lame 320 kbps' : encName) + '</div>' +
      '<div><b>Duration:</b> ' + fmtTime(r.duration) + ' • Render Time: ' + fmtTime(r.renderSec || 0) + '</div>' +
      '<div><b>Output Location:</b> ' + escHtml(r.outFile) + '</div>';
    $id('esMeta').style.display = 'block';
    $id('esCancel').style.display = 'none';
    ['esFolder', 'esPlay', 'esShare', 'esClose'].forEach(function (i) { $id(i).style.display = ''; });
    fireworks();
  }
  function failStudio(msg) {
    clearInterval(timer);
    $id('esTitle').textContent = '🎬 SarkoCut Export Studio — Export Failed';
    $id('esStats').textContent = '❌ ' + msg;
    $id('esCancel').style.display = 'none'; $id('esClose').style.display = '';
  }
  $id('esCancel').onclick = async function () {
    $id('esStats').textContent = 'Cancelling…';
    try { if (bridge.cancelExport) await bridge.cancelExport(); } catch (e) {}
  };
  $id('esClose').onclick = function () {
    sm.style.display = 'none'; if (fireStop) fireStop();
    if (window.openExport) openExport();
  };
  $id('esFolder').onclick = function () { if (outFile && bridge.showInFolder) bridge.showInFolder(outFile); };
  $id('esPlay').onclick = function () { if (outFile && bridge.openPath) bridge.openPath(outFile); };
  $id('esShare').onclick = async function () {
    if (!outFile) return;
    try { await navigator.clipboard.writeText(outFile); } catch (e) {}
    if (window.status) status('🔗 File path copied — opening YouTube upload…');
    if (bridge.openExternal) bridge.openExternal('https://www.youtube.com/upload');
    else if (bridge.showInFolder) bridge.showInFolder(outFile);
  };
  if (bridge.onProgress) bridge.onProgress(function (info) {
    if (sm.style.display !== 'flex') return;
    if (typeof info === 'number') { setPct(info); return; }
    setPct(info.pct || 0);
    var bits = [];
    if (info.frame != null) bits.push('Frame ' + info.frame.toLocaleString());
    bits.push('Elapsed ' + fmtTime(info.elapsed));
    if (info.eta != null) bits.push('ETA ' + fmtTime(info.eta));
    if (info.speed) bits.push('Speed ' + info.speed.toFixed(2) + 'x');
    if (info.renderedSec != null && info.duration)
      bits.push(fmtTime(info.renderedSec) + ' / ' + fmtTime(info.duration));
    $id('esStats').textContent = bits.join(' • ');
  });

  /* ---------- Final Export: immediate FFmpeg, no dialog loop ---------- */
  var exporting = false;
  window.confirmExport = async function () {
    if (exporting) return;
    var name = (($id('exName') || {}).value || 'sarko-export').trim() || 'sarko-export';
    var dir = (($id('exDir') || {}).value || '') || exportConfig.outputPath || '';
    var delivery = {};
    try { delivery = window._v8ExportOpts ? window._v8ExportOpts() : {}; } catch (e) {}
    var post = delivery.post; delete delivery.post;
    var opts = Object.assign({
      preset: $id('exRes').value, codec: $id('exCodec').value, format: $id('exFormat').value,
      fps: +$id('exFps').value, bitrate: +$id('exBitrate').value,
      audioOnly: !!($id('exAudioOnly') && $id('exAudioOnly').checked),
      name: name, dir: dir || undefined, quality: 'high'
    }, delivery);
    if (opts.audioOnly) { opts.format = 'mp3'; delete opts.targetMB; }
    if (window.closeExport) closeExport();
    if (window.playing && window.setPlaying) setPlaying(false);
    exporting = true; if (finalBtn) finalBtn.disabled = true;
    showStudio();
    if (window.status) status('🎬 Exporting to ' + (dir || 'Videos/SarkoCut Exports') + ' …');
    try {
      var r = await bridge.exportVideo(window.project, opts);
      if (r && r.size > 0) {
        doneStudio(r, opts);
        if (window.status) status('✅ Export done: ' + r.outFile + ' (' + fmtSize(r.size) + ') — no watermark');
        if (post === 'folder' && bridge.showInFolder) bridge.showInFolder(r.outFile);
        else if (post === 'play' && bridge.openPath) bridge.openPath(r.outFile);
        else if ((post === 'sleep' || post === 'shutdown') && bridge.postExportAction &&
          confirm('Export finished. ' + post + ' the PC now?')) bridge.postExportAction(post);
      } else {
        sm.style.display = 'none'; clearInterval(timer);
        if (window.status) status('Export cancelled');
      }
    } catch (e) {
      if (/cancel/i.test(e.message || '')) {
        sm.style.display = 'none'; clearInterval(timer);
        if (window.status) status('Export cancelled');
      } else { failStudio(e.message || String(e)); if (window.status) status('❌ ' + e.message); }
    } finally {
      exporting = false; if (finalBtn) finalBtn.disabled = false;
    }
  };
  window.__exportStudio = { show: showStudio, setPct: setPct, done: doneStudio, config: exportConfig };
})();
