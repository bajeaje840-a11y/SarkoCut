const { app, BrowserWindow, ipcMain, dialog, screen, shell, session, desktopCapturer, safeStorage } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), https = require('https');
const { spawn, execFile } = require('child_process');
const { exportProject, detectHwEncoder, cancelActiveExport } = require('./exporter');
const APP_NAME = 'SarkoCut v8.0 Pro Studio';
const APP_VERSION = '8.1.0';
app.setName(APP_NAME);
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
function whisperDir() {
  const cands = [path.join(process.resourcesPath || '', 'whisper'),
    path.join(__dirname, '..', 'resources', 'whisper')];
  return cands.find(d => fs.existsSync(path.join(d, 'ggml-tiny.bin'))) || cands[0];
}
let crashedLastSession = false;
function sessionFile() { return path.join(app.getPath('userData'), 'session.json'); }
function markSession(clean) {
  try { fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(sessionFile(), JSON.stringify({ clean, at: Date.now() })); } catch (e) {}
}
function ffmpegPath() {
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const bundled = path.join(process.resourcesPath || '', exe);
  if (fs.existsSync(bundled)) return bundled;
  const local = path.join(__dirname, '..', 'resources', exe);
  return fs.existsSync(local) ? local : exe;
}
let win, previewWin = null;
let cachedExportDir = '';
function installDisplayMediaHandler() {
  try {
    if (!session.defaultSession.setDisplayMediaRequestHandler) return;
    // Screen capture for getDisplayMedia(): prefer the OS system picker where
    // supported (Electron ignores useSystemPicker where it is not); otherwise
    // hand back the primary screen source from desktopCapturer.
    session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
        const source = sources.find(s => String(s.id).startsWith('screen:')) || sources[0];
        if (!source) return callback({});
        const reply = { video: source };
        // Loopback system audio is a Windows-only capability in Electron.
        if (request && request.audioRequested && process.platform === 'win32') reply.audio = 'loopback';
        callback(reply);
      } catch (e) { callback({}); }
    }, { useSystemPicker: true });
  } catch (e) { /* older Electron: getDisplayMedia keeps its default behaviour */ }
}
app.whenReady().then(() => {
  installDisplayMediaHandler();
  try { const prev = JSON.parse(fs.readFileSync(sessionFile(), 'utf8'));
    crashedLastSession = prev && prev.clean === false; } catch (e) {}
  markSession(false);
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({ width: Math.min(1500, wa.width), height: Math.min(920, wa.height),
    minWidth: 900, minHeight: 600, title: APP_NAME, backgroundColor: '#0b0e13', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  win.maximize();
  win.loadFile(path.join(__dirname, 'index.html'));
  win.setMenuBarVisibility(false);
});
app.on('before-quit', () => markSession(true));
app.on('window-all-closed', () => app.quit());
ipcMain.handle('crash-check', () => crashedLastSession);
ipcMain.handle('hw-encoder', async (e, codec) => {
  try { return await detectHwEncoder(ffmpegPath(), codec); } catch (err) { return null; }
});
ipcMain.handle('transcribe', async (e, project, lang) => {
  const { spawn } = require('child_process');
  const clips = [...((project.tracks||{}).video||[]), ...((project.tracks||{}).audio||[])]
    .filter(c => c.path && c.hasAudio !== false);
  if (!clips.length) throw new Error('Add a video or audio clip to the timeline first');
  const dir = whisperDir();
  const exe = path.join(dir, process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli');
  const model = path.join(dir, 'ggml-tiny.bin');
  if (!fs.existsSync(model)) throw new Error('Offline caption model is missing from this build. Use Import Subtitle (.srt).');
  const tmp = path.join(app.getPath('userData'), 'captions');
  fs.mkdirSync(tmp, { recursive: true });
  const wav = path.join(tmp, 'audio.wav'), outBase = path.join(tmp, 'captions');
  // concatenate clip audio (trimmed) into one 16kHz mono wav
  const inputs = [], parts = [];
  clips.forEach((c, i) => { inputs.push('-i', c.path);
    parts.push(`[${i}:a]atrim=start=${c.in||0}:end=${c.out ?? c.duration ?? 0},asetpts=PTS-STARTPTS,aresample=16000[a${i}]`); });
  const fc = parts.join(';') + ';' + clips.map((c,i)=>`[a${i}]`).join('') +
    `concat=n=${clips.length}:v=0:a=1[out]`;
  await new Promise((res, rej) => {
    const p = spawn(ffmpegPath(), ['-y', ...inputs, '-filter_complex', fc, '-map', '[out]',
      '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);
    let err=''; p.stderr.on('data', d => err += d);
    p.on('error', rej); p.on('close', code => code === 0 ? res() :
      rej(new Error('Could not extract audio for captions: ' + err.slice(-300))));
  });
  const langCode = ({ 'en-US':'en', 'bn-BD':'bn', 'hi-IN':'hi', 'es-ES':'es' })[lang] || 'auto';
  await new Promise((res, rej) => {
    const p = spawn(exe, ['-m', model, '-f', wav, '-l', langCode, '-osrt', '-of', outBase, '-t', '4'],
      { cwd: dir });
    let err=''; p.stderr.on('data', d => { err += d;
      const m = String(d).match(/(\d+)%/); if (m) win.webContents.send('caption-progress', +m[1]); });
    p.on('error', err2 => rej(new Error('Offline transcription engine could not start: ' + err2.message)));
    p.on('close', code => code === 0 && fs.existsSync(outBase + '.srt') ? res() :
      rej(new Error('Transcription failed: ' + err.slice(-300))));
  });
  return fs.readFileSync(outBase + '.srt', 'utf8');
});
ipcMain.handle('import-media', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Media', extensions: ['mp4','mov','mkv','webm','avi','mp3','wav','m4a','aac','ogg','jpg','jpeg','png','webp','gif','bmp'] }] });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('save-project', async (e, json) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: 'project.sarkocut' });
  if (!r.canceled) fs.writeFileSync(r.filePath, json);
  return r.canceled ? null : r.filePath;
});
ipcMain.handle('open-project', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Sarko Project', extensions: ['sarkocut','json'] }] });
  return r.canceled ? null : fs.readFileSync(r.filePaths[0], 'utf8');
});
ipcMain.handle('make-proxy', async (e, file) => {
  const crypto=require('crypto'); const {spawn}=require('child_process');
  const dir=path.join(app.getPath('userData'),'proxies'); fs.mkdirSync(dir,{recursive:true});
  let stat; try{stat=fs.statSync(file);}catch(err){throw new Error('File not found: '+file);}
  const key=crypto.createHash('sha1').update('v2|'+file+'|'+stat.size+'|'+stat.mtimeMs).digest('hex');
  const out=path.join(dir,'proxy-'+key+'.mp4');
  const probeDur=()=>new Promise(res=>{const p=spawn(ffmpegPath(),['-i',out]);let s='';p.stderr.on('data',d=>s+=d);p.on('close',()=>{const mm=s.match(/Duration: (\d+):(\d+):([\d.]+)/);res(mm?(+mm[1])*3600+(+mm[2])*60+(+mm[3]):0);});p.on('error',()=>res(0));});
  if(fs.existsSync(out)&&fs.statSync(out).size>1000) return {proxy:out,duration:await probeDur(),cached:true};
  const tmp=out+'.part.mp4';
  await new Promise((res,rej)=>{
    const args=['-y','-i',file,'-map','0:v:0','-map','0:a?','-vf',"scale=1280:1280:force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30,format=yuv420p",'-c:v','libx264','-preset','veryfast','-crf','26','-profile:v','high','-c:a','aac','-b:a','128k','-movflags','+faststart',tmp];
    const p=spawn(ffmpegPath(),args);let err='';
    p.stderr.on('data',d=>{err+=d;const mm=String(d).match(/time=(\d+):(\d+):([\d.]+)/);if(mm)win.webContents.send('proxy-progress',{file,seconds:(+mm[1])*3600+(+mm[2])*60+(+mm[3])});});
    p.on('error',rej);p.on('close',code=>{if(code===0&&fs.existsSync(tmp)){fs.renameSync(tmp,out);res();}else rej(new Error('Preview creation failed: '+err.slice(-500)));});
  });
  return {proxy:out,duration:await probeDur(),cached:false};
});
ipcMain.handle('choose-folder', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory','createDirectory'] });
  if (r.canceled) return null; cachedExportDir = r.filePaths[0]; return cachedExportDir;
});
// Export Studio: output folder is chosen ONCE via Browse (choose-folder) and cached
// by the renderer in exportConfig.outputPath. Final Export NEVER re-opens a file
// dialog: with no cached folder it renders straight into Videos/SarkoCut Exports.
function verifyExportTarget(dir, preset, project) {
  fs.mkdirSync(dir, { recursive: true });
  fs.accessSync(dir, fs.constants.W_OK);
  const probe = path.join(dir, '.sarkocut-write-test');
  fs.writeFileSync(probe, 'ok'); fs.unlinkSync(probe);
  try { // disk space vs rough estimate (bitrate ladder x duration, min 50MB headroom)
    const st = fs.statfsSync(dir);
    const free = Number(st.bavail) * Number(st.bsize);
    const dur = Math.max(1, ...((project && project.tracks && project.tracks.video) || [])
      .map(c => ((c.out ?? c.duration ?? 0) - (c.in || 0)) / (c.speed || 1)), 1);
    const mbps = preset && preset.audioOnly ? 0.32
      : preset && preset.preset === '4k' ? 55 : preset && preset.preset === '720p' ? 7 : 15;
    const est = dur * mbps * 1024 * 1024 / 8;
    if (free < est + 50 * 1024 * 1024)
      throw new Error('Not enough disk space in ' + dir + ' (free ' +
        (free/1073741824).toFixed(2) + ' GB, export needs about ' + (est/1073741824).toFixed(2) + ' GB)');
  } catch (e) { if (/Not enough disk/.test(e.message)) throw e; }
}
ipcMain.handle('export', async (e, project, preset) => {
  preset = preset || {};
  const ext = preset.audioOnly ? 'mp3'
    : preset.format === 'gif' ? 'gif' : preset.format === 'mov' ? 'mov' : preset.format === 'pngseq' ? 'png' : 'mp4';
  const safe = String(preset.name || 'sarko-export').replace(/[^\w\- ]+/g,'').trim() || 'sarko-export';
  const dir = preset.dir || cachedExportDir ||
    path.join(app.getPath('videos'), 'SarkoCut Exports');
  verifyExportTarget(dir, preset, project);
  cachedExportDir = dir;
  const out = path.join(dir, preset.format === 'pngseq' && !preset.audioOnly ? safe + '-%04d.png' : safe + '.' + ext);
  const r = await exportProject(project, out, preset, ffmpegPath(),
    info => win.webContents.send('export-progress', info));
  if (!r || !(r.size > 0)) throw new Error('Export produced an empty file: ' + out);
  return r;
});
ipcMain.handle('open-external', async (e, url) => {
  const ok = ['https://www.youtube.com/upload', 'https://www.facebook.com/'];
  if (!ok.some(u => String(url).startsWith(u))) throw new Error('Blocked external URL');
  await shell.openExternal(url); return true;
});
ipcMain.handle('import-subtitle', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'],
    filters: [{ name: 'Subtitle', extensions: ['srt','vtt','txt'] }] });
  return r.canceled ? null : fs.readFileSync(r.filePaths[0], 'utf8');
});
ipcMain.handle('save-asset', async (e, data, name) => {
  // saveBinaryAsset / saveAsset: accepts a data: URL, a base64 string, or raw
  // bytes (Uint8Array / ArrayBuffer / number[]) from the renderer.
  const dir = path.join(app.getPath('userData'), 'assets');
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(name || 'asset').replace(/[^\w.-]+/g, '_');
  const out = path.join(dir, Date.now() + '-' + safe);
  let buf;
  if (typeof data === 'string') buf = Buffer.from(data.includes(',') ? data.split(',').slice(1).join(',') : data, 'base64');
  else if (data instanceof ArrayBuffer) buf = Buffer.from(data);
  else if (ArrayBuffer.isView(data)) buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  else if (Array.isArray(data)) buf = Buffer.from(data);
  else throw new Error('saveBinaryAsset: unsupported data (expected data URL, base64, or bytes)');
  fs.writeFileSync(out, buf);
  return out;
});

ipcMain.handle('cancel-export', () => cancelActiveExport());
ipcMain.handle('show-in-folder', (e, file) => { if (file) shell.showItemInFolder(String(file).replace(/%0?4d/, '0001')); return !!file; });
ipcMain.handle('open-path', async (e, file) => file ? shell.openPath(file) : 'no file');

// ---------------------------------------------------------------------------
// SarkoCut v8.0 Pro Studio (8.0.0) — additional IPC. Existing channels above
// are unchanged; everything below is additive.
// ---------------------------------------------------------------------------
function userDir(name) {
  const dir = path.join(app.getPath('userData'), name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function dirStats(dir) {
  let size = 0, files = 0;
  const walk = d => {
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const ent of entries) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.isFile()) { try { size += fs.statSync(p).size; files++; } catch (e) {} }
    }
  };
  walk(dir);
  return { path: dir, size, bytes: size, files, count: files };
}
function cpuTimes() {
  return os.cpus().reduce((acc, c) => {
    for (const k of Object.keys(c.times)) acc[k] = (acc[k] || 0) + c.times[k];
    acc.total += Object.values(c.times).reduce((a, b) => a + b, 0);
    return acc;
  }, { total: 0, idle: 0 });
}
ipcMain.handle('system-stats', async () => {
  const a = cpuTimes();
  await new Promise(r => setTimeout(r, 120));
  const b = cpuTimes();
  const totalDelta = b.total - a.total, idleDelta = b.idle - a.idle;
  const cpuLoad = totalDelta > 0 ? Math.max(0, Math.min(1, 1 - idleDelta / totalDelta)) : 0;
  const ramTotal = os.totalmem(), ramFree = os.freemem();
  return {
    appName: APP_NAME, version: APP_VERSION,
    platform: process.platform, arch: process.arch, osRelease: os.release(),
    cpuLoad, cpuPercent: Math.round(cpuLoad * 100),
    cpuCount: os.cpus().length, cpuModel: (os.cpus()[0] || {}).model || '',
    ramTotal, ramFree, ramUsed: ramTotal - ramFree,
    memory: { total: ramTotal, free: ramFree, used: ramTotal - ramFree },
    loadavg: os.loadavg(), uptime: os.uptime(),
  };
});
const CACHE_DIRS = ['proxies', 'captions', 'assets'];
function cacheInfo() {
  const info = {};
  let total = 0;
  for (const name of CACHE_DIRS) {
    info[name] = dirStats(path.join(app.getPath('userData'), name));
    total += info[name].size;
  }
  info.total = total; info.totalSize = total;
  return info;
}
ipcMain.handle('cache-info', () => cacheInfo());
ipcMain.handle('clear-cache', (e, which) => {
  const wanted = which == null ? CACHE_DIRS
    : (Array.isArray(which) ? which : [which]).filter(n => CACHE_DIRS.includes(n));
  if (!wanted.length) throw new Error('clearCache: unknown cache (use proxies, captions, or assets)');
  const root = path.resolve(app.getPath('userData'));
  let cleared = 0;
  for (const name of wanted) {
    const dir = path.resolve(root, name);
    if (!dir.startsWith(root + path.sep)) throw new Error('clearCache: refused unsafe path');
    cleared += dirStats(dir).size;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }
  return { ok: true, cleared, clearedBytes: cleared, caches: wanted, ...cacheInfo() };
});
ipcMain.handle('save-snapshot', (e, json) => {
  const dir = userDir('snapshots');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const out = path.join(dir, `snapshot-${stamp}.json`);
  fs.writeFileSync(out, typeof json === 'string' ? json : JSON.stringify(json));
  return out;
});
ipcMain.handle('list-snapshots', () => {
  const dir = userDir('snapshots');
  return fs.readdirSync(dir)
    .filter(n => /\.(json|sarkocut)$/i.test(n))
    .map(name => {
      const p = path.join(dir, name);
      let st = { size: 0, mtimeMs: 0 };
      try { st = fs.statSync(p); } catch (err) {}
      return { name, path: p, size: st.size, mtime: st.mtimeMs, modified: st.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
});
ipcMain.handle('read-snapshot', (e, file) => {
  const dir = userDir('snapshots');
  const p = path.join(dir, path.basename(String(file || '')));
  if (!fs.existsSync(p)) throw new Error('Snapshot not found: ' + path.basename(String(file || '')));
  return fs.readFileSync(p, 'utf8');
});
function recentFile() { return path.join(app.getPath('userData'), 'recent-projects.json'); }
function readRecent() {
  try { const v = JSON.parse(fs.readFileSync(recentFile(), 'utf8')); return Array.isArray(v) ? v : []; }
  catch (e) { return []; }
}
ipcMain.handle('list-recent-projects', () => readRecent());
ipcMain.handle('add-recent-project', (e, entry) => {
  const item = typeof entry === 'string' ? { path: entry } : { ...(entry || {}) };
  if (!item.path) throw new Error('addRecentProject: a project path is required');
  item.name = item.name || path.basename(String(item.path));
  item.openedAt = Date.now(); item.at = item.openedAt;
  const list = [item, ...readRecent().filter(r => r && r.path !== item.path)].slice(0, 20);
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(recentFile(), JSON.stringify(list, null, 2));
  return list;
});
function run(cmd, args, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, opts);
    let out = '', err = '';
    if (p.stdout) p.stdout.on('data', d => out += d);
    if (p.stderr) p.stderr.on('data', d => err += d);
    p.on('error', rej);
    p.on('close', code => code === 0 ? res({ out, err })
      : rej(Object.assign(new Error(`${cmd} failed (${code}): ${(err || out).slice(-400)}`), { code, stderr: err })));
  });
}
const psQuote = s => "'" + String(s).replace(/'/g, "''") + "'";
ipcMain.handle('tts', async (e, text, lang, voiceName) => {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Text-to-speech: enter some text first');
  if (clean.length > 5000) throw new Error('Text-to-speech: text is too long (5000 characters max)');
  const dir = userDir('assets');
  const out = path.join(dir, `tts-${Date.now()}.wav`);
  const culture = String(lang || 'en-US');
  if (process.platform === 'win32') {
    const txtFile = path.join(dir, `tts-${Date.now()}.txt`);
    fs.writeFileSync(txtFile, clean, 'utf8');
    const script = [
      'Add-Type -AssemblyName System.Speech',
      '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
      '$voices = $s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo }',
      `$wantName = ${psQuote(voiceName || '')}`,
      `$wantCulture = ${psQuote(culture)}`,
      '$pick = $null',
      'if ($wantName) { $pick = $voices | Where-Object { $_.Name -eq $wantName } | Select-Object -First 1 }',
      'if (-not $pick -and $wantName) { $pick = $voices | Where-Object { $_.Name -like "*$wantName*" } | Select-Object -First 1 }',
      'if (-not $pick) { $pick = $voices | Where-Object { $_.Culture.Name -eq $wantCulture } | Select-Object -First 1 }',
      'if (-not $pick) { $prefix = $wantCulture.Split("-")[0]; $pick = $voices | Where-Object { $_.Culture.Name -like "$prefix*" } | Select-Object -First 1 }',
      'if ($pick) { $s.SelectVoice($pick.Name) }',
      `$s.SetOutputToWaveFile(${psQuote(out)})`,
      `$s.Speak([IO.File]::ReadAllText(${psQuote(txtFile)}, [Text.Encoding]::UTF8))`,
      '$s.Dispose()',
    ].join('\n');
    try {
      await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')]);
    } finally { try { fs.unlinkSync(txtFile); } catch (err) {} }
  } else if (process.platform === 'darwin') {
    const aiff = out.replace(/\.wav$/, '.aiff');
    const args = [];
    if (voiceName && /^[\w .'-]+$/.test(String(voiceName))) args.push('-v', String(voiceName));
    args.push('-o', aiff, clean);
    await run('say', args);
    try { await run(ffmpegPath(), ['-y', '-i', aiff, '-c:a', 'pcm_s16le', out]); }
    finally { try { fs.unlinkSync(aiff); } catch (err) {} }
  } else {
    const voice = voiceName && /^[\w-]+$/.test(String(voiceName)) ? String(voiceName)
      : culture.split('-')[0].toLowerCase();
    try {
      await run('espeak-ng', ['-v', voice, '-w', out, clean]);
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        throw new Error('Text-to-speech is not available on this Linux system: espeak-ng is not installed. ' +
          'Install it (e.g. sudo apt install espeak-ng) or use Windows/macOS, where speech is built in.');
      }
      throw err;
    }
  }
  if (!fs.existsSync(out) || fs.statSync(out).size <= 44) {
    throw new Error('Text-to-speech produced no audio. Check that a voice for ' + culture + ' is installed.');
  }
  return out;
});
ipcMain.handle('scene-detect', async (e, file, threshold) => {
  if (!file || !fs.existsSync(file)) throw new Error('Scene detection: file not found: ' + file);
  const t = Math.max(0.05, Math.min(0.95, Number(threshold) || 0.4));
  const { err } = await new Promise((res, rej) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-i', file,
      '-vf', `select='gt(scene,${t})',metadata=print`, '-an', '-f', 'null', '-']);
    let stderr = '';
    p.stderr.on('data', d => stderr += d);
    p.on('error', rej);
    p.on('close', code => code === 0 ? res({ err: stderr })
      : rej(new Error('Scene detection failed: ' + stderr.slice(-400))));
  });
  const stamps = [];
  for (const m of err.matchAll(/pts_time:([\d.]+)/g)) {
    const v = Math.round(parseFloat(m[1]) * 1000) / 1000;
    if (Number.isFinite(v) && v > 0 && !stamps.includes(v)) stamps.push(v);
  }
  return stamps.sort((a, b) => a - b);
});
const MEDIA_EXT = /\.(mp4|mov|mkv|webm|avi|mp3|wav|m4a|aac|ogg|flac|jpg|jpeg|png|webp|gif|bmp|srt|vtt)$/i;
function collectMediaPaths(node, found, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  for (const v of Object.values(node)) {
    if (typeof v === 'string' && MEDIA_EXT.test(v) && (path.isAbsolute(v) || /^[a-zA-Z]:[\\/]/.test(v))) found.add(v);
    else if (v && typeof v === 'object') collectMediaPaths(v, found, seen);
  }
}
ipcMain.handle('collect-archive', async (e, projectJson, dir) => {
  let project = projectJson, raw = null;
  if (typeof projectJson === 'string') {
    raw = projectJson;
    try { project = JSON.parse(projectJson); } catch (err) { project = null; }
  }
  let target = dir || null;
  if (!target) {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'],
      title: 'Choose a folder for the project archive' });
    if (r.canceled) return null;
    target = r.filePaths[0];
  }
  const mediaDir = path.join(target, 'media');
  fs.mkdirSync(mediaDir, { recursive: true });
  const found = new Set();
  if (project) collectMediaPaths(project, found);
  const copied = [], missing = [], remap = new Map(), usedNames = new Set();
  for (const src of found) {
    if (!fs.existsSync(src)) { missing.push(src); continue; }
    let name = path.basename(src), n = 1;
    while (usedNames.has(name.toLowerCase())) {
      const ext = path.extname(name);
      name = `${path.basename(src, ext)}-${++n}${ext}`;
    }
    usedNames.add(name.toLowerCase());
    const dest = path.join(mediaDir, name);
    fs.copyFileSync(src, dest);
    remap.set(src, path.join('media', name));
    copied.push({ from: src, to: dest, name });
  }
  let projectText;
  if (project) {
    const rewrite = node => {
      if (typeof node === 'string') return remap.get(node) || node;
      if (Array.isArray(node)) return node.map(rewrite);
      if (node && typeof node === 'object') {
        const o = {}; for (const [k, v] of Object.entries(node)) o[k] = rewrite(v); return o;
      }
      return node;
    };
    projectText = JSON.stringify(rewrite(project), null, 2);
  } else projectText = raw || '{}';
  const projectFile = path.join(target, 'project.sarkocut');
  fs.writeFileSync(projectFile, projectText);
  fs.writeFileSync(path.join(target, 'archive-manifest.json'), JSON.stringify({
    app: APP_NAME, version: APP_VERSION, createdAt: new Date().toISOString(),
    copied, missing,
  }, null, 2));
  return { dir: target, folder: target, mediaDir, projectFile, copied, missing, count: copied.length };
});
ipcMain.handle('check-update', () => new Promise((res, rej) => {
  const req = https.get({
    hostname: 'api.github.com',
    path: '/repos/bajeaje840-a11y/SarkoCut/releases/latest',
    headers: { 'User-Agent': `SarkoCut/${APP_VERSION}`, Accept: 'application/vnd.github+json' },
    timeout: 10000,
  }, resp => {
    let body = '';
    resp.on('data', d => body += d);
    resp.on('end', () => {
      if (resp.statusCode !== 200) {
        let detail = '';
        try { detail = JSON.parse(body).message || ''; } catch (err) {}
        const hint = (resp.statusCode === 403 || resp.statusCode === 429)
          ? ' GitHub may be rate-limiting update checks from this network; try again later.' : '';
        return rej(new Error(`Update check failed (GitHub returned ${resp.statusCode}${detail ? ': ' + detail : ''}).${hint}`));
      }
      let data;
      try { data = JSON.parse(body); } catch (err) { return rej(new Error('Update check failed: unreadable response from GitHub.')); }
      const tag = data.tag_name || '';
      const latest = tag.replace(/^v/i, '');
      const cmp = (a, b) => {
        const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
        for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
        return 0;
      };
      res({
        tag, tagName: tag, latestVersion: latest, currentVersion: APP_VERSION,
        updateAvailable: !!latest && cmp(latest, APP_VERSION) > 0,
        url: data.html_url || '', htmlUrl: data.html_url || '',
        name: data.name || tag, publishedAt: data.published_at || null,
      });
    });
  });
  req.on('timeout', () => req.destroy(new Error('Update check timed out. Check your internet connection.')));
  req.on('error', err => rej(new Error('Update check failed: ' + err.message)));
}));
ipcMain.handle('post-export-action', (e, action) => {
  // Only ever invoked after the user confirms in the UI.
  const act = String(action || 'none').toLowerCase();
  if (act === 'none' || act === '') return { ok: true, action: 'none' };
  if (!['sleep', 'shutdown'].includes(act)) throw new Error('postExportAction: unknown action "' + act + '" (use sleep, shutdown, or none)');
  const cmds = {
    win32: { sleep: ['rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']],
             shutdown: ['shutdown.exe', ['/s', '/t', '5']] },
    darwin: { sleep: ['pmset', ['sleepnow']],
              shutdown: ['osascript', ['-e', 'tell application "System Events" to shut down']] },
    linux: { sleep: ['systemctl', ['suspend']],
             shutdown: ['systemctl', ['poweroff']] },
  };
  const cmd = (cmds[process.platform] || cmds.linux)[act];
  setTimeout(() => {
    try { spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore' }).unref(); } catch (err) {}
  }, 800);
  return { ok: true, action: act, platform: process.platform };
});
ipcMain.handle('open-preview-window', () => {
  if (previewWin && !previewWin.isDestroyed()) { previewWin.focus(); return { ok: true, reused: true }; }
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const other = displays.find(d => d.id !== primary.id) || null;
  const area = (other || primary).workArea;
  previewWin = new BrowserWindow({
    x: area.x, y: area.y, width: area.width, height: area.height,
    title: APP_NAME + ' — Preview', backgroundColor: '#0b0e13', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true },
  });
  previewWin.setMenuBarVisibility(false);
  if (other) previewWin.maximize();
  previewWin.loadFile(path.join(__dirname, 'index.html'), { query: { preview: '1' } });
  previewWin.on('closed', () => { previewWin = null; });
  return { ok: true, reused: false, externalDisplay: !!other, displayId: (other || primary).id };
});

/* ---------- v8.1 AI API Connections (BYOK) ---------- */
const aiapi = require('./aiapi');
let aiStore = null;
function getAiStore() {
  if (!aiStore) {
    const canEncrypt = safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable();
    aiStore = new aiapi.ProfileStore(
      path.join(app.getPath('userData'), 'ai-api-profiles.json'),
      canEncrypt ? (k => safeStorage.encryptString(k).toString('base64')) : null,
      canEncrypt ? (b => safeStorage.decryptString(Buffer.from(b, 'base64'))) : null);
  }
  return aiStore;
}
function aiOutDir() { return path.join(app.getPath('userData'), 'ai-generated'); }
ipcMain.handle('ai-profiles-list', () => getAiStore().list());
ipcMain.handle('ai-profiles-save', (e, profile) => getAiStore().save(profile || {}));
ipcMain.handle('ai-profiles-delete', (e, id) => getAiStore().remove(id));
ipcMain.handle('ai-profiles-active', (e, kind, id) => getAiStore().setActive(kind, id));
ipcMain.handle('ai-test', async (e, profile) => {
  const store = getAiStore();
  const rec = profile && profile.id ? store.resolve(profile.kind, profile.id) : null;
  const merged = { ...(rec || {}), ...(profile || {}) };
  if (!merged.apiKey && rec) merged.apiKey = rec.apiKey;
  return aiapi.testConnection(merged);
});
ipcMain.handle('ai-models', async (e, kind, id) =>
  aiapi.fetchModels(getAiStore().resolve(kind, id)));
ipcMain.handle('ai-tts', async (e, profileId, req) =>
  aiapi.generateTTS(getAiStore().resolve('voice', profileId), req || {}, aiOutDir()));
ipcMain.handle('ai-video-start', async (e, profileId, req) =>
  aiapi.startVideo(getAiStore().resolve('video', profileId), req || {}));
ipcMain.handle('ai-video-poll', async (e, profileId, jobId) =>
  aiapi.pollVideo(getAiStore().resolve('video', profileId), jobId, aiOutDir()));
ipcMain.handle('ai-video-cancel', (e, jobId) => aiapi.cancelVideo(jobId));

ipcMain.handle('save-text-file', async (e, name, content) => {
  const safe = String(name || 'sarkocut.txt').replace(/[^\w.\- ]+/g, '_');
  const ext = (path.extname(safe) || '.txt').slice(1);
  const r = await dialog.showSaveDialog(win, { defaultPath: safe,
    filters: [{ name: ext.toUpperCase(), extensions: [ext] }, { name: 'All files', extensions: ['*'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, String(content == null ? '' : content), 'utf8');
  return r.filePath;
});
