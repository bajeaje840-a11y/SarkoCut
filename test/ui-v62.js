const {app,BrowserWindow}=require('electron');const path=require('path');const fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata62'));
const sample=path.join(__dirname,'audit1.mp4');
const outDir=path.join(__dirname,'..','..','your_files');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1366,height:768,show:true,
   webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{if(l>=3)errors.push(m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));
 await sleep(1600);
 const run=js=>win.webContents.executeJavaScript(js);
 const out={};
 await run(`localStorage.removeItem('sarkocut-layout-v62');localStorage.removeItem('sarkocut-autosave');location.reload()`);
 await sleep(1600);
 await run(`project.tracks.video.push({path:${JSON.stringify(sample)},name:'audit1.mp4',duration:6,in:0,out:6,speed:1,volume:1,hasAudio:true,w:1280,h:720});
  project.tracks.audio.push({path:${JSON.stringify(sample)},name:'song.mp3',duration:6,in:0,out:6,speed:1,volume:1,start:0});
  project.tracks.text.push({text:'Hello SarkoCut',start:0.5,duration:3,size:64,color:'#fff',bg:'#000',x:50,y:85});
  media.push({path:${JSON.stringify(sample)},name:'audit1.mp4',duration:6,w:1280,h:720,isAudio:false,isImage:false});
  media.push({path:${JSON.stringify(sample)},name:'song.mp3',duration:6,isAudio:true,isImage:false});
  renderBin();sel=project.tracks.video[0];selTrack='video';render();seek(1);`);
 await sleep(900);
 const measure=`(()=>{const names=[...document.querySelectorAll('.tName')].map(el=>({
    text:el.textContent,scrollW:el.scrollWidth,clientW:el.clientWidth,
    labelW:el.closest('.tlabel').getBoundingClientRect().width}));
   const gb=document.getElementById('guideBtn').getBoundingClientRect();
   const s=document.getElementById('settings');
   let maxRight=0;document.querySelectorAll('#settingsBody *').forEach(el=>{
     const r=el.getBoundingClientRect();if(r.width)maxRight=Math.max(maxRight,r.right)});
   return{win:[innerWidth,innerHeight],names,
     guideBtn:{left:gb.left,right:gb.right,text:document.getElementById('guideBtn').textContent},
     bodyScrollW:document.body.scrollWidth,settingsRight:s.getBoundingClientRect().right,
     contentMaxRight:maxRight,zoomPct:document.getElementById('zoomPct')?.textContent,
     panelW:document.getElementById('panel').getBoundingClientRect().width,
     inspW:s.getBoundingClientRect().width,
     tlH:document.getElementById('timeline').getBoundingClientRect().height};})()`;
 out.at1366=await run(measure);
 // media context menu: Del badge fully inside menu
 out.mediaCtx=await run(`(()=>{const card=document.querySelector('#bin .mediaCard');
   card.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:320,clientY:280}));
   const m=document.getElementById('mediaCtx'),mr=m.getBoundingClientRect();
   const del=[...m.querySelectorAll('button')].find(b=>b.textContent.includes('Delete from Project'));
   const badge=del.querySelector('.key'),br=badge.getBoundingClientRect();
   return{display:m.style.display,menuW:mr.width,minW:getComputedStyle(m).minWidth,
     badge:badge.textContent,badgeRight:br.right,menuRight:mr.right,
     badgeInside:br.right<=mr.right-4&&br.left>=mr.left,
     items:[...m.querySelectorAll('button')].map(b=>b.textContent.trim())};})()`);
 await sleep(400);
 fs.writeFileSync(path.join(outDir,'sarkocut-v62-1366.png'),(await win.webContents.capturePage()).toPNG());
 await run(`document.getElementById('mediaCtx').style.display='none'`);
 // splitter drag + collapse toggles
 out.splitter=await run(`(async()=>{
   const before=document.getElementById('panel').getBoundingClientRect().width;
   const sp=document.getElementById('splitL'),r=sp.getBoundingClientRect();
   const opts=(x,y)=>({bubbles:true,clientX:x,clientY:y,button:0,pointerId:7});
   sp.dispatchEvent(new PointerEvent('pointerdown',opts(r.left+3,r.top+80)));
   sp.dispatchEvent(new PointerEvent('pointermove',opts(r.left+63,r.top+80)));
   sp.dispatchEvent(new PointerEvent('pointerup',opts(r.left+63,r.top+80)));
   await new Promise(r2=>setTimeout(r2,350));
   const after=document.getElementById('panel').getBoundingClientRect().width;
   togglePanel();await new Promise(r2=>setTimeout(r2,300));
   const collapsed=document.getElementById('panel').getBoundingClientRect().width;
   togglePanel();toggleInspector();await new Promise(r2=>setTimeout(r2,300));
   const inspCollapsed=document.getElementById('settings').getBoundingClientRect().width;
   toggleInspector();toggleTimelinePanel();await new Promise(r2=>setTimeout(r2,300));
   const tlCollapsed=document.getElementById('timeline').getBoundingClientRect().height;
   toggleTimelinePanel();await new Promise(r2=>setTimeout(r2,300));
   localStorage.removeItem('sarkocut-layout-v62');
   return{before,after,collapsed,inspCollapsed,tlCollapsed};})()`);
 // 1920x1080
 win.setContentSize(1920,1080);await sleep(900);
 await run(`render();seek(1)`);await sleep(500);
 out.at1920=await run(measure);
 fs.writeFileSync(path.join(outDir,'sarkocut-v62-1920.png'),(await win.webContents.capturePage()).toPNG());
 // guide EN
 out.guideEn=await run(`(()=>{openGuide();const b=document.getElementById('guideBody');
   return{display:document.getElementById('guideModal').style.display,
     title:document.getElementById('guideTitle').textContent,
     hasSmart:b.textContent.includes('More info'),has4k:b.textContent.includes('Lanczos'),
     rows:document.querySelectorAll('#shortcutRows tr').length,
     foot:document.querySelector('.guideFoot').textContent.trim()};})()`);
 await sleep(500);
 fs.writeFileSync(path.join(outDir,'sarkocut-v62-guide-en.png'),(await win.webContents.capturePage()).toPNG());
 // guide BN + search
 out.guideBn=await run(`(()=>{setGuideLang('bn');const b=document.getElementById('guideBody');
   const font=getComputedStyle(b).fontFamily;
   document.getElementById('guideSearch').value='Ctrl+B';filterShortcuts('Ctrl+B');
   const visible=[...document.querySelectorAll('#shortcutRows tr')].filter(tr=>tr.style.display!=='none').length;
   filterShortcuts('');document.getElementById('guideSearch').value='';
   b.scrollTop=0;
   return{title:document.getElementById('guideTitle').textContent,font,
     hasBn:b.textContent.includes('ইনস্টলেশন নির্দেশিকা')&&b.textContent.includes('কীবোর্ড শর্টকাট'),
     searchVisible:visible,
     loaded:document.fonts.check('16px "Hind Siliguri"')};})()`);
 await sleep(600);
 fs.writeFileSync(path.join(outDir,'sarkocut-v62-guide-bn.png'),(await win.webContents.capturePage()).toPNG());
 await run(`closeGuide();setGuideLang('en')`);
 console.log('UI_V62',JSON.stringify(out,null,1),'ERRORS',JSON.stringify(errors.slice(0,8)));
 app.quit();
}).catch(e=>{console.error('FAIL',e);app.exit(1)});
