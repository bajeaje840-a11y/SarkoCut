const {app,BrowserWindow,ipcMain,safeStorage}=require('electron');
const path=require('path'),fs=require('fs');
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
ipcMain.handle('ai-video-cancel',(e,j)=>aiapi.cancelVideo(j));
app.setPath('userData',path.join(__dirname,'.userdata-redesign'));
const vid=path.join(__dirname,'demo-scene.mp4'),img=path.join(__dirname,'demo-scene.jpg');
const outDir=path.join(__dirname,'..','..','your_files');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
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
  const h=document.getElementById('v8Hub'); if(h)h.style.display='none';`);
 await sleep(800);
 const shot=async n=>fs.writeFileSync(path.join(outDir,n),(await win.webContents.capturePage()).toPNG());
 const auditJS=`(()=>{
   const vis=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'};
   const out={win:[innerWidth,innerHeight],bodyScrollW:document.body.scrollWidth,docScrollW:document.documentElement.scrollWidth,
     buttons:[...document.querySelectorAll('button')].length,
     visibleButtons:[...document.querySelectorAll('button')].filter(vis).length,
     ids:[...document.querySelectorAll('[id]')].map(e=>e.id).filter(Boolean),
     rail:[...document.querySelectorAll('[data-panel]')].map(e=>e.dataset.panel),
     overflowX:[],clippedText:[],zeroSize:[]};
   document.querySelectorAll('button,select,input,.railBtn').forEach(el=>{if(!vis(el))return;const r=el.getBoundingClientRect();
     if(r.right>innerWidth+2||r.left<-2)out.overflowX.push((el.id||el.textContent.trim().slice(0,30))+'@'+Math.round(r.left)+'-'+Math.round(r.right));
     if(el.scrollWidth>el.clientWidth+4&&getComputedStyle(el).overflowX==='hidden'&&el.tagName==='BUTTON')out.clippedText.push(el.textContent.trim().slice(0,40));});
   return out})()`;
 const results={};
 results.main1920=await run(auditJS); await shot('sarkocut-audit-1-main-1920.png');
 // every rail panel
 const panels=results.main1920.rail;
 results.panels={};
 for(const p of panels){
   await run(`showPanel(${JSON.stringify(p)})`); await sleep(350);
   results.panels[p]=await run(auditJS);
 }
 await run(`showPanel('media')`);await sleep(400);await shot('sarkocut-audit-2-media.png');
 await run(`showPanel('audio')`);await sleep(400);await shot('sarkocut-audit-3-audio.png');
 await run(`showPanel('captions')`);await sleep(400);await shot('sarkocut-audit-4-captions.png');
 await run(`showPanel('effects')`);await sleep(400);await shot('sarkocut-audit-5-effects.png');
 // inspector tabs if present
 results.inspTabs=await run(`[...document.querySelectorAll('#inspTabs button,#settings button')].slice(0,20).map(b=>b.textContent.trim())`);
 // export modal
 await run(`showPanel('media');openExport()`);await sleep(600);
 results.export=await run(auditJS); await shot('sarkocut-audit-6-export.png');
 results.exportFields=await run(`['exName','exDir','exRes','exCodec','exFormat','exFps','exBitrate','exAudioOnly','preset'].map(id=>id+':'+!!document.getElementById(id))`);
 await run(`document.getElementById('exAudioOnly').click()`);await sleep(400);
 await shot('sarkocut-audit-7-export-mp3.png');
 await run(`closeExport()`);
 // guide
 await run(`openGuide()`);await sleep(600);results.guide=await run(auditJS);await shot('sarkocut-audit-8-guide.png');
 await run(`closeGuide()`);
 // AI manager
 try{await run(`openAiApiManager('voice')`);await sleep(700);results.ai=await run(auditJS);await shot('sarkocut-audit-9-aiapi.png');
 await run(`document.getElementById('aiApiModal').style.display='none'`);}catch(e){results.aiError=String(e)}
 // menus
 results.menus=await run(`['mFile','mEdit','mProject','mTools','mHelp'].map(id=>id+':'+!!document.getElementById(id))`);
 // 1366
 win.setContentSize(1366,768);await sleep(900);
 await run(`showPanel('media')`);await sleep(400);
 results.main1366=await run(auditJS);await shot('sarkocut-audit-10-main-1366.png');
 await run(`openExport()`);await sleep(600);results.export1366=await run(auditJS);await shot('sarkocut-audit-11-export-1366.png');
 await run(`closeExport();showPanel('audio')`);await sleep(400);await shot('sarkocut-audit-12-audio-1366.png');
 // summarize ids count duplicates
 const ids=results.main1920.ids; results.idCount=ids.length;
 results.dupIds=[...new Set(ids.filter((v,i)=>ids.indexOf(v)!==i))];
 delete results.main1920.ids;
 for(const k in results.panels)delete results.panels[k].ids;
 if(results.export)delete results.export.ids; if(results.guide)delete results.guide.ids;
 if(results.ai)delete results.ai.ids; if(results.main1366)delete results.main1366.ids; if(results.export1366)delete results.export1366.ids;
 console.log(JSON.stringify({results,errors},null,1));
 app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
