const {app,BrowserWindow,ipcMain,safeStorage}=require('electron');
const aiapi=require('../src/aiapi');let aiStore=null;
const getStore=()=>{if(!aiStore){const can=safeStorage.isEncryptionAvailable();
 aiStore=new aiapi.ProfileStore(path.join(app.getPath('userData'),'ai-api-profiles.json'),
  can?k=>safeStorage.encryptString(k).toString('base64'):null,
  can?b=>safeStorage.decryptString(Buffer.from(b,'base64')):null);}return aiStore;};
ipcMain.handle('ai-profiles-list',()=>getStore().list());
ipcMain.handle('ai-profiles-save',(e,p)=>getStore().save(p||{}));
ipcMain.handle('ai-profiles-delete',(e,id)=>getStore().remove(id));
ipcMain.handle('ai-profiles-active',(e,k,id)=>getStore().setActive(k,id));
ipcMain.handle('ai-test',async(e,p)=>aiapi.testConnection(p));
ipcMain.handle('ai-models',async(e,k,id)=>aiapi.fetchModels(getStore().resolve(k,id)));
ipcMain.handle('ai-tts',async(e,id,r)=>aiapi.generateTTS(getStore().resolve('voice',id),r,path.join(app.getPath('userData'),'ai-generated')));
ipcMain.handle('ai-video-start',async(e,id,r)=>aiapi.startVideo(getStore().resolve('video',id),r));
ipcMain.handle('ai-video-poll',async(e,id,j)=>aiapi.pollVideo(getStore().resolve('video',id),j,path.join(app.getPath('userData'),'ai-generated')));
ipcMain.handle('ai-video-cancel',(e,j)=>aiapi.cancelVideo(j));const path=require('path');const fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata81'));
const vid=path.join(__dirname,'demo-scene.mp4'),img=path.join(__dirname,'demo-scene.jpg');
const outDir=path.join(__dirname,'..','..','your_files');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,
  webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{if(l>=2)errors.push(l+':'+m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));await sleep(1600);
 const run=js=>win.webContents.executeJavaScript(js);
 await run(`localStorage.clear();sessionStorage.clear();location.reload()`);await sleep(1800);
 const V=JSON.stringify(vid);
 await run(`
  project.tracks.video.push({path:${V},thumb:'file://${img}',name:'sample_cinematic.mp4',duration:12,in:0,out:12,speed:1,volume:1,hasAudio:true,w:1920,h:1080,transition:'none',scale:100,opacity:100});
  project.tracks.audio.push({path:${V},name:'cinematic_bgm.wav',duration:20,in:0,out:20,speed:1,volume:.7,start:0});
  project.tracks.text.push({text:'Hello SarkoCut',name:'Hello SarkoCut',start:0,duration:10,size:64,color:'#fff',x:50,y:84});
  media.push({path:${V},name:'sample_cinematic.mp4',duration:12,w:1920,h:1080,isAudio:false,isImage:false});
  sel=project.tracks.video[0];selTrack='video';renderBin();render();seek(1);renderSettings();
  document.getElementById('v8Hub').style.display='none';`);
 await sleep(1000);
 const shot=async name=>fs.writeFileSync(path.join(outDir,name),(await win.webContents.capturePage()).toPNG());
 /* save demo profiles (no real key) via IPC so selectors populate */
 await run(`(async()=>{await window.api.aiProfilesSave({kind:'voice',name:'Cartesia AI (Primary)',
   provider:'cartesia',baseUrl:'https://api.cartesia.ai/tts/bytes',model:'sonic-multilingual',
   headers:{'X-Cartesia-Version':'2024-06-10'},apiKey:'demo-key-not-real',makeActive:true});
  await window.api.aiProfilesSave({kind:'video',name:'Google AI Studio / Veo 2.0',
   provider:'google',baseUrl:'https://generativelanguage.googleapis.com',model:'veo-2.0-generate-001',
   params:{aspect_ratio:'16:9',fps:24},apiKey:'demo-key-not-real',makeActive:true});
  await window.refreshAiProfiles();})()`);
 await sleep(600);
 await run(`showPanel('audio');document.getElementById('page-audio').scrollTop=0;
  document.getElementById('aiVoiceText').value='আজকে আমরা SarkoCut v8.0 Pro Studio-এর নতুন AI ভয়েস ফিচার নিয়ে কাজ করছি।';
  document.getElementById('aiVoiceText').dispatchEvent(new Event('input'));`);
 await sleep(500);
 await run(`openAiApiManager('voice')`);await sleep(700);await shot('sarkocut-v81-voice-1920.png');
 await run(`document.getElementById('aiApiModal').style.display='none';showPanel('aivideo');
  document.getElementById('aiVidPrompt').value="A cinematic drone shot flying over Cox's Bazar sea beach during golden hour, smooth camera sweep, high dynamic range, 4K resolution";`);
 await sleep(500);
 await run(`openAiApiManager('video')`);await sleep(700);await shot('sarkocut-v81-video-1920.png');
 const info=await run(`(()=>({modal:document.getElementById('aiApiModal').style.display,
   tabVideo:document.getElementById('aiTabVideo').classList.contains('on'),
   profile:document.getElementById('aiProfileSel').selectedOptions[0]?.textContent,
   model:document.getElementById('aiModel').value,
   json:document.getElementById('aiJson').value,
   keyState:document.getElementById('aiKeyState').textContent,
   voiceLangs:document.getElementById('aiVoiceLang').options.length,
   firstLang:document.getElementById('aiVoiceLang').options[0].textContent,
   count:document.getElementById('aiVoiceCount').textContent,
   railAiVideo:!!document.querySelector('[data-panel="aivideo"]'),
   queue:!!document.getElementById('aiQueue'),
   bodyScrollW:document.body.scrollWidth,win:innerWidth}))()`);
 await run(`document.getElementById('aiApiModal').style.display='none';openGuide();setGuideLang('bn');`);
 await sleep(700);await shot('sarkocut-v81-guide-bn.png');
 const guide=await run(`!!document.getElementById('g-v81')`);
 await run(`closeGuide();showPanel('aivideo');`);
 win.setContentSize(1366,768);await sleep(900);
 await run(`openAiApiManager('voice')`);await sleep(600);await shot('sarkocut-v81-1366.png');
 const info2=await run(`({bodyScrollW:document.body.scrollWidth,win:innerWidth,
   modalW:document.querySelector('.aiCard').getBoundingClientRect().width})`);
 console.log(JSON.stringify({info,guide,info2,errors},null,1));
 app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
