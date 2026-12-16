const {app,BrowserWindow}=require('electron');const path=require('path');const fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata65'));
const sample=path.join(__dirname,'audit1.mp4');
const outDir=path.join(__dirname,'..','..','your_files');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,
   webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{if(l>=3)errors.push(m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));
 await sleep(1500);
 const run=js=>win.webContents.executeJavaScript(js);
 const out={};
 await run(`localStorage.removeItem('sarkocut-layout-v62');localStorage.removeItem('sarkocut-autosave');location.reload()`);
 await sleep(1500);
 await run(`project.tracks.video.push({path:${JSON.stringify(sample)},name:'sample_cinematic.mp4',duration:6,in:0,out:6,speed:1,volume:1,hasAudio:true,w:1280,h:720,transition:'none'});
  project.tracks.video.push({path:${JSON.stringify(sample)},name:'b-roll_city.mp4',duration:6,in:0,out:6,speed:1,volume:1,hasAudio:true,w:1280,h:720,transition:'dissolve',transitionDur:0.7});
  project.tracks.audio.push({path:${JSON.stringify(sample)},name:'cinematic_bgm.wav',duration:10,in:0,out:10,speed:1,volume:0.8,start:0,fadeIn:1,fadeOut:1});
  project.tracks.text.push({text:'Hello SarkoCut',start:0.5,duration:4,size:64,color:'#fff',bg:null,x:50,y:82});
  media.push({path:${JSON.stringify(sample)},name:'sample_cinematic.mp4',duration:6,w:3840,h:2160,isAudio:false,isImage:false});
  media.push({path:${JSON.stringify(sample)},name:'b-roll_city.mp4',duration:6,w:3840,h:2160,isAudio:false,isImage:false});
  media.push({path:${JSON.stringify(sample)},name:'cinematic_bgm.wav',duration:10,isAudio:true,isImage:false});
  renderBin();sel=project.tracks.video[0];selTrack='video';inspTab('video');render();seek(1);`);
 await sleep(1000);
 out.chrome=await run(`(()=>({
   title:document.title,
   menus:[...document.querySelectorAll('#menuBar .menu>button')].map(b=>b.textContent.trim()),
   brand:document.querySelector('.brand b').textContent,
   pills:[...document.querySelectorAll('#workspacePills button')].map(b=>b.textContent),
   search:!!document.getElementById('globalSearch'),
   guideInMenu:!!document.querySelector('#menuBar #guideBtn'),
   preset:document.getElementById('preset').selectedOptions[0].textContent,
   rail:[...document.querySelectorAll('.railBtn')].map(b=>b.textContent.trim().replace(/\\s+/g,' ')),
   assetTabs:[...document.querySelectorAll('.libTabs button')].map(b=>b.textContent),
   foot:document.querySelector('.panelFoot').textContent,
   ratio:document.getElementById('ratioOverlay').textContent,
   fit:document.getElementById('fitPct').textContent,
   meter:!!document.getElementById('dbBar'),
   speedSel:document.getElementById('transportSpeed')?.value,
   accordions:[...document.querySelectorAll('.accHead')].map(b=>b.textContent.trim()),
   curvePresets:[...document.querySelectorAll('.curvePresets button')].map(b=>b.textContent),
   badges:[...document.querySelectorAll('.transBadge')].map(b=>b.textContent),
   volLines:document.querySelectorAll('.volLine').length,
   video1:[...document.querySelectorAll('.tName')].map(e=>e.textContent+':'+e.scrollWidth+'/'+e.clientWidth),
   bodyScrollW:document.body.scrollWidth,winW:innerWidth}))()`);
 fs.writeFileSync(path.join(outDir,'sarkocut-v65-1920.png'),(await win.webContents.capturePage()).toPNG());
 out.interactions=await run(`(async()=>{
   const r={};
   document.querySelector('[data-ws="Color"]').click();
   r.colorPanel=document.querySelector('.panelPage.on').id;
   document.querySelector('[data-ws="Captions"]').click();
   r.captionsPanel=document.querySelector('.panelPage.on').id;
   document.querySelector('[data-ws="Editing"]').click();
   const gs=document.getElementById('globalSearch');
   gs.value='b-roll';gs.dispatchEvent(new Event('input',{bubbles:true}));
   r.searchVisible=[...document.querySelectorAll('#bin .mediaCard')].filter(c=>c.style.display!=='none').length;
   gs.value='';gs.dispatchEvent(new Event('input',{bubbles:true}));
   const stockBtn=[...document.querySelectorAll('.libTabs button')].find(b=>b.textContent==='Stock Assets');
   stockBtn.click();
   r.stockDisplay=document.getElementById('stockGrid').style.display;
   r.stockNote=document.getElementById('libNote').textContent;
   [...document.querySelectorAll('.libTabs button')].find(b=>b.textContent==='Local').click();
   curvePreset('flash');r.flash=sel.speedCurve;
   sel.retouch=true;applyPreviewLook(sel);
   r.retouchFilter=document.getElementById('preview').style.filter;
   openGuide();r.guide=document.getElementById('guideModal').style.display;
   r.guideVersion=document.getElementById('guideBody').textContent.includes('6.5.0');
   closeGuide();
   return r;})()`);
 await sleep(400);
 win.setContentSize(1366,768);await sleep(900);
 await run(`render();seek(1)`);await sleep(500);
 out.at1366=await run(`(()=>({win:[innerWidth,innerHeight],bodyScrollW:document.body.scrollWidth,
   guideRight:document.getElementById('guideBtn').getBoundingClientRect().right,
   exportRight:document.querySelector('.exportBtn').getBoundingClientRect().right,
   video1:[...document.querySelectorAll('.tName')].map(e=>e.textContent+':'+e.scrollWidth+'/'+e.clientWidth)}))()`);
 fs.writeFileSync(path.join(outDir,'sarkocut-v65-1366.png'),(await win.webContents.capturePage()).toPNG());
 console.log('UI_V65',JSON.stringify(out,null,1),'ERRORS',JSON.stringify(errors.slice(0,8)));
 app.quit();
}).catch(e=>{console.error('FAIL',e);app.exit(1)});
