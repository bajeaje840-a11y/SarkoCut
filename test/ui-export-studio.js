const {app,BrowserWindow,ipcMain}=require('electron');
const path=require('path'),fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata-export'));
const vid=path.join(__dirname,'demo-scene.mp4'),img=path.join(__dirname,'demo-scene.jpg');
const outDir=path.join(__dirname,'..','..','your_files');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let exportCalls=[];
ipcMain.handle('export',async(e,project,opts)=>{exportCalls.push(opts);await sleep(2600);
 return{outFile:'D:\\Projects\\SarkoCut_Exports\\VLOG_2026_Edited_4K_Master.mp4',size:1524717056,
  format:'mp4',encoder:'h264_nvenc',w:3840,h:2160,fps:60,duration:272,renderSec:74};});
ipcMain.handle('choose-folder',async()=>'/tmp/sarkocut-export-test');
ipcMain.handle('cancel-export',async()=>1);
ipcMain.handle('show-in-folder',async()=>true);
ipcMain.handle('open-path',async()=>'');
ipcMain.handle('open-external',async()=>true);
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,
  webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{if(l>=2)errors.push(l+':'+m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));await sleep(1800);
 const run=js=>win.webContents.executeJavaScript(js);
 const V=JSON.stringify(vid);
 await run(`project.tracks.video.push({path:${V},thumb:'file://${img}',name:'vlog.mp4',duration:12,in:0,out:12,speed:1,volume:1,hasAudio:true,w:1920,h:1080,transition:'none',scale:100,opacity:100});
  media.push({path:${V},name:'vlog.mp4',duration:12,w:1920,h:1080,isAudio:false,isImage:false});
  sel=project.tracks.video[0];selTrack='video';renderBin();render();seek(1);document.getElementById('v8Hub').style.display='none';`);
 await sleep(700);
 const shot=async name=>fs.writeFileSync(path.join(outDir,name),(await win.webContents.capturePage()).toPNG());
 await run(`openExport();document.getElementById('exName').value='VLOG_2026_Edited_4K_Master';
  document.getElementById('v8Preset').value='youtube4k';
  document.getElementById('v8Preset').dispatchEvent(new Event('change',{bubbles:true}));`);
 await sleep(500);await shot('sarkocut-export-studio-setup.png');
 await run(`document.getElementById('exAudioOnly').checked=true;
  document.getElementById('exAudioOnly').dispatchEvent(new Event('change',{bubbles:true}));`);
 await sleep(500);await shot('sarkocut-export-studio-audio-only.png');
 const audioCheck=await run(`({blur:document.getElementById('exVideoSettings').classList.contains('audioBlur'),
  resDisabled:document.getElementById('exRes').disabled,btn:document.getElementById('exFinalBtn').textContent})`);
 await run(`document.getElementById('exAudioOnly').checked=false;
  document.getElementById('exAudioOnly').dispatchEvent(new Event('change',{bubbles:true}));
  chooseExportDir();`);
 await sleep(2600);
 await run(`setTimeout(()=>confirmExport(),0);'started'`);await sleep(300);
 await run(`window.__exportStudio.setPct(62);document.getElementById('esStats').textContent='Frame 9,840 • Elapsed 00:00:46 • ETA 00:00:28 • Speed 1.80x • 00:02:49 / 00:04:32';`);
 await sleep(900);await shot('sarkocut-export-studio-progress.png');
 await sleep(2200);await shot('sarkocut-export-studio-success.png');
 const info=await run(`({title:document.getElementById('esTitle').textContent,
  pct:document.getElementById('esPct').textContent,meta:document.getElementById('esMeta').textContent,
  dir:document.getElementById('exDir').value,cached:window.exportConfig.outputPath})`);
 console.log(JSON.stringify({audioCheck,info,exportCalls,errors},null,1));
 app.quit();
}).catch(e=>{console.error(e);process.exit(1)});
