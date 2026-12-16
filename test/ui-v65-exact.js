const {app,BrowserWindow}=require('electron');const path=require('path');const fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata65x'));
const vid=path.join(__dirname,'demo-scene.mp4');
const img=path.join(__dirname,'demo-scene.jpg');
const logo=path.join(__dirname,'..','src','logo.webp');
const outDir=path.join(__dirname,'..','..','your_files');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,
   webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{errors.push(l+':'+m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));
 await sleep(1400);
 let step=0;const run=async js=>{step++;try{return await win.webContents.executeJavaScript(js)}catch(e){console.log('STEPFAIL',step,JSON.stringify(errors));throw e}};
 await run(`localStorage.clear();location.reload()`);
 await sleep(1400);
 const V=JSON.stringify(vid),I=JSON.stringify(img),L=JSON.stringify(logo);
 await run(`
  const mk=(name,tr)=>({path:${V},thumb:'file://${img}',name,duration:12.5,in:0,out:12.5,speed:1,volume:1,
    hasAudio:true,w:3840,h:2160,transition:tr,transitionDur:0.7,scale:100,opacity:100,
    chroma:true,chromaColor:'#00c853',chromaSim:35,chromaShadow:20,mask:'none',maskFeather:15,retouch:true});
  project.tracks.video.push(mk('sample_cinematic.mp4','none'));
  project.tracks.video.push(mk('b-roll_city.mp4','dissolve'));
  project.tracks.video.push(mk('sample_cinematic.mp4','slide'));
  project.tracks.video.push(mk('b-roll_city.mp4','dissolve'));
  project.tracks.audio.push({path:${V},name:'cinematic_bgm.wav',duration:50,in:0,out:50,speed:1,volume:0.8,start:0,fadeIn:2,fadeOut:2});
  project.tracks.text.push({text:'Hello SarkoCut',name:'Hello SarkoCut',start:4,duration:15,size:64,color:'#fff',bg:null,x:50,y:84});
  project.tracks.overlay.push({kind:'image',path:${L},name:'Badge_Follow.png',start:25,duration:13,x:88,y:14,scale:14});
  media.push({path:${V},name:'sample_cinematic.mp4',duration:4.02,w:3840,h:2160,fps:60,isAudio:false,isImage:false});
  media.push({path:${V},name:'b-roll_city.mp4',duration:4.02,w:3840,h:2160,fps:60,isAudio:false,isImage:false});
  media.push({path:${V},name:'cinematic_bgm.wav',duration:4.02,isAudio:true,isImage:false});
  media.push({path:${L},name:'SarkoCut Pro Logo.png',duration:5,isAudio:false,isImage:true});
  setZoom(28);sel=project.tracks.video[0];sel.curvePts=[{x:0,y:.4},{x:.35,y:.5},{x:.6,y:2.6},{x:1,y:3.4}];selTrack='video';inspTab('video');
  renderBin();render();seek(1);
  document.querySelectorAll('#bin .mediaCard .thumb video').forEach(v=>{v.poster='file://${img}';v.src='';});
 `);
 await sleep(1600);
 await run(`seek(1);render();positionPlayhead();
   document.querySelectorAll('#bin .mediaCard .thumb video').forEach(v=>{v.poster='file://${img}';});
   const f=document.getElementById('dbFill');if(f)f.style.width='62%';`);
 await sleep(700);
 const info=await run(`(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;
   const b=e.getBoundingClientRect();return[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};
  return{win:[innerWidth,innerHeight],bodyScrollW:document.body.scrollWidth,
   menuBar:r('#menuBar'),header:r('header'),rail:r('#rail'),panel:r('#panel'),
   stage:r('#stage'),settings:r('#settings'),timeline:r('#timeline'),tlTools:r('#tlTools'),
   tlabel:r('.tlabel'),demoInBin:document.getElementById('page-media').textContent.includes('Load Demo'),
   demoInFile:document.getElementById('mFile').textContent.includes('Load Demo'),
   zoomBtns:[...document.querySelectorAll('.zoomBtn')].filter(b=>b.offsetParent).length,
   badges:[...document.querySelectorAll('.transBadge')].map(b=>b.textContent),
   accs:[...document.querySelectorAll('.accHead')].map(b=>b.textContent.trim()),
   curve:!!document.getElementById('curveCanvas'),
   transform:(()=>{const t=document.getElementById('transformBox');
     return t?[t.style.display,t.querySelectorAll('.th').length]:null})(),
   playTag:document.getElementById('playheadTag')?.textContent,
   meta:[...document.querySelectorAll('#bin .mMeta')].map(e=>e.textContent),
   foot:document.querySelector('.panelFoot').textContent}})()`);
 fs.writeFileSync(path.join(outDir,'sarkocut-v65-exact-1920.png'),
   (await win.webContents.capturePage()).toPNG());
 win.setContentSize(1366,768);await sleep(900);
 await run(`render();seek(1)`);
 await sleep(500);
 const small=await run(`(()=>({win:[innerWidth,innerHeight],bodyScrollW:document.body.scrollWidth,
   exportRight:Math.round(document.querySelector('.exportBtn').getBoundingClientRect().right),
   guideRight:Math.round(document.getElementById('guideBtn').getBoundingClientRect().right)}))()`);
 fs.writeFileSync(path.join(outDir,'sarkocut-v65-exact-1366.png'),
   (await win.webContents.capturePage()).toPNG());
 console.log('EXACT',JSON.stringify({info,small},null,1),'ERRORS',JSON.stringify(errors.slice(0,8)));
 app.quit();
}).catch(e=>{console.error('FAIL',e);app.exit(1)});
