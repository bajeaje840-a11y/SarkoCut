const { app, BrowserWindow, ipcMain, dialog, screen, shell } = require('electron');
const path = require('path'), fs = require('fs');
const { exportProject, detectHwEncoder, cancelActiveExport } = require('./exporter');
app.setName('SarkoCut v6.5 Pro');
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
let win;
app.whenReady().then(() => {
  try { const prev = JSON.parse(fs.readFileSync(sessionFile(), 'utf8'));
    crashedLastSession = prev && prev.clean === false; } catch (e) {}
  markSession(false);
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({ width: Math.min(1500, wa.width), height: Math.min(920, wa.height),
    minWidth: 900, minHeight: 600, title: 'SarkoCut v6.5 Pro', backgroundColor: '#0b0e13', autoHideMenuBar: true,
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
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('export', async (e, project, preset) => {
  const ext = preset && preset.audioOnly ? 'mp3' : preset && preset.format === 'mov' ? 'mov' : 'mp4';
  const safe = String((preset && preset.name) || 'sarko-export').replace(/[^\w\- ]+/g,'').trim() || 'sarko-export';
  if (preset && preset.dir) {
    const out = path.join(preset.dir, safe + '.' + ext);
    return exportProject(project, out, preset, ffmpegPath(), pct => win.webContents.send('export-progress', pct));
  }
  const r = await dialog.showSaveDialog(win, { defaultPath: safe + '.' + ext,
    filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled) return null;
  return exportProject(project, r.filePath, preset, ffmpegPath(), pct => win.webContents.send('export-progress', pct));
});
ipcMain.handle('import-subtitle', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'],
    filters: [{ name: 'Subtitle', extensions: ['srt','vtt','txt'] }] });
  return r.canceled ? null : fs.readFileSync(r.filePaths[0], 'utf8');
});
ipcMain.handle('save-asset', async (e, dataUrl, name) => {
  const dir = path.join(app.getPath('userData'), 'assets');
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(name || 'asset').replace(/[^\w.-]+/g, '_');
  const out = path.join(dir, Date.now() + '-' + safe);
  const b64 = String(dataUrl).split(',')[1] || '';
  fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  return out;
});

ipcMain.handle('cancel-export', () => cancelActiveExport());
ipcMain.handle('show-in-folder', (e, file) => { if (file) shell.showItemInFolder(file); return !!file; });
ipcMain.handle('open-path', async (e, file) => file ? shell.openPath(file) : 'no file');
