// SarkoCut v6 UI audit harness (Electron, headless via xvfb)
const { app, BrowserWindow } = require('electron');
const path = require('path'); const fs = require('fs');
app.setPath('userData', '/home/hatch/workspace/sarko-video-editor/test/.userdata');
const sample = path.join(__dirname, 'audit1.mp4');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: false,
    webPreferences: { preload: path.join(__dirname, '..', 'src', 'preload.js'), contextIsolation: true } });
  const errors = [];
  win.webContents.on('console-message', (e, level, msg) => { if (level >= 3) errors.push(msg); });
  await win.loadFile(path.join(__dirname, '..', 'src', 'index.html'));
  await new Promise(r => setTimeout(r, 1200));
  const run = js => win.webContents.executeJavaScript(js);
  const out = {};
  out.banglish = await run(`(()=>{const t=document.body.innerText;
    return ['korun','ekhane','soran','hobe','nai.'].filter(w=>t.toLowerCase().includes(w));})()`);
  out.rail = await run(`document.querySelectorAll('.railBtn').length`);
  // inject clip like import does
  await run(`project.tracks.video.push({path:${JSON.stringify(sample)},name:'audit1.mp4',duration:6,in:0,out:6,speed:1,volume:1,hasAudio:true,w:1280,h:720});
    project.tracks.text.push({text:'Hello SarkoCut',start:0.5,duration:3,size:64,color:'#fff',bg:'#000',x:50,y:85});
    render(); seek(0);`);
  await new Promise(r => setTimeout(r, 800));
  await run(`seek(2.0)`);
  await new Promise(r => setTimeout(r, 600));
  out.seek = await run(`({playT, vt: document.getElementById('preview').currentTime,
    overlay: document.getElementById('tcOverlay')?.textContent || '',
    transport: document.getElementById('timeLabel')?.textContent || document.body.innerText.match(/00:00:\\d\\d[:.]\\d\\d/)?.[0] || ''})`);
  // frame step forward (.) and back (,)
  await run(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'.',bubbles:true}))`);
  await new Promise(r => setTimeout(r, 400));
  out.frameStep = await run(`playT`);
  // playback 1.2s
  await run(`seek(1.0); setPlaying(true);`);
  await new Promise(r => setTimeout(r, 1400));
  out.playback = await run(`({playT, vt: document.getElementById('preview').currentTime, paused: document.getElementById('preview').paused})`);
  await run(`setPlaying(false)`);
  // filter + transform preview
  out.look = await run(`(()=>{const c=project.tracks.video[0]; c.filter='vivid'; c.temp=50;
    c.scale=120; c.posX=10; c.posY=5; c.rotation=5; c.opacity=80; applyPreviewLook(c);
    const v=document.getElementById('preview');
    return {filter:v.style.filter, transform:v.style.transform, opacity:v.style.opacity};})()`);
  // split at playhead
  await run(`seek(3.0); sel=project.tracks.video[0]; selTrack='video'; splitClip();`);
  await new Promise(r => setTimeout(r, 300));
  out.afterSplit = await run(`project.tracks.video.length`);
  out.captionsBtn = await run(`typeof autoCaptions`);
  out.crashApi = await run(`!!(window.api && window.api.crashCheck && window.api.transcribe)`);
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(__dirname, '..', '..', 'your_files', 'sarkocut-v6-audit.png'), img.toPNG());
  console.log('UI_AUDIT', JSON.stringify(out), 'CONSOLE_ERRORS', JSON.stringify(errors.slice(0,5)));
  app.quit();
}).catch(e => { console.error('UI_AUDIT_FAIL', e); app.exit(1); });
