const {app,BrowserWindow}=require('electron');const path=require('path');const fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata80'));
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
  project.tracks.video.push({path:${V},thumb:'file://${img}',name:'sample_cinematic.mp4',duration:12,in:0,out:12,speed:1,volume:1,hasAudio:true,w:1920,h:1080,transition:'none',scale:100,opacity:100,
   colorWheels:{lift:{r:.1,g:0,b:-.1,lum:.05},gamma:{r:0,g:.08,b:0,lum:0},gain:{r:.15,g:.05,b:-.1,lum:.05}},
   curves:{master:[[0,0],[.5,.58],[1,1]],red:[[0,0],[.5,.62],[1,1]]},
   hsl:{color:'orange',h:10,s:20,l:5},repair:{denoise:'hqdn3d'},opticalFlow:true,
   keyframes:[{t:0,scale:100,opacity:100,posX:0,posY:0},{t:4,scale:115,opacity:100,posX:0,posY:0,easing:'easeInOut'}]});
  project.tracks.video.push({path:${V},thumb:'file://${img}',name:'b-roll.mp4',duration:8,in:0,out:8,speed:.5,volume:1,hasAudio:true,w:1920,h:1080,transition:'dissolve',transitionDur:.7,scale:100,opacity:100});
  project.tracks.audio.push({path:${V},name:'cinematic_bgm.wav',duration:20,in:0,out:20,speed:1,volume:.7,start:0,pan:-.2,duck:true,volKf:[{t:0,v:.7},{t:5,v:.3}]});
  project.tracks.text.push({text:'Hello SarkoCut',name:'Hello SarkoCut',start:0,duration:10,size:64,color:'#fff',x:50,y:84,
   karaoke:{words:[{w:'Hello',start:0,end:1},{w:'SarkoCut',start:1,end:2}],highlight:'#FFD60A'}});
  project.markers=[{t:0,color:'#EF4444',label:'Intro'},{t:6,color:'#22C55E',label:'Main'}];
  project.ducking=true;project.loudnorm=-14;
  media.push({path:${V},name:'sample_cinematic.mp4',duration:12,w:1920,h:1080,isAudio:false,isImage:false});
  sel=project.tracks.video[0];selTrack='video';renderBin();render();seek(1);renderSettings();
  document.querySelectorAll('#bin .mediaCard .thumb video').forEach(v=>{v.poster='file://${img}';v.src='';});
  document.getElementById('v8Hub').style.display='none';`);
 await sleep(1200);
 const shot=async name=>fs.writeFileSync(path.join(outDir,name),(await win.webContents.capturePage()).toPNG());
 await run(`openProjectHub()`);await sleep(900);await shot('sarkocut-v80-hub.png');
 await run(`document.getElementById('v8Hub').style.display='none';
  [...document.querySelectorAll('#workspacePills button')].find(b=>b.dataset.ws==='Color').click();`);
 await run(`document.getElementById('page-adjust').scrollTop=900;`);await sleep(1100);await shot('sarkocut-v80-color-1920.png');
 await run(`[...document.querySelectorAll('#workspacePills button')].find(b=>b.dataset.ws==='Audio').click();`);
 await run(`document.getElementById('page-audio').scrollTop=1400;`);await sleep(800);await shot('sarkocut-v80-audio-1920.png');
 await run(`openGuide();setGuideLang('bn');`);await sleep(700);await shot('sarkocut-v80-guide-bn.png');
 const info=await run(`(()=>({title:document.title,
   brand:document.querySelector('.brand b').textContent,
   hub:!!document.getElementById('v8Hub'),scopes:document.getElementById('v8Scopes').style.display,
   wheels:document.querySelectorAll('.v8wheel').length,
   hslDots:document.querySelectorAll('.v8hslDot').length,
   markers:document.querySelectorAll('.v8marker').length,
   guideV8:!!document.getElementById('g-v8'),
   guideBn:document.getElementById('guideBody').textContent.includes('v8.0 Pro Studio'),
   exportPresets:!!document.getElementById('v8Preset'),
   tts:!!document.getElementById('v8TtsText'),
   bodyScrollW:document.body.scrollWidth,win:innerWidth}))()`);
 await run(`closeGuide();[...document.querySelectorAll('#workspacePills button')].find(b=>b.dataset.ws==='Editing').click();`);
 win.setContentSize(1366,768);await sleep(1000);await shot('sarkocut-v80-1366.png');
 const info2=await run(`({bodyScrollW:document.body.scrollWidth,win:innerWidth})`);
 console.log(JSON.stringify({info,info2,errors},null,1));
 app.quit();
}).catch(e=>{console.error(e);app.exit(1)});
