const {app,BrowserWindow}=require('electron');const path=require('path');const fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata61'));
const sample=path.join(__dirname,'audit1.mp4');
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{if(l>=3)errors.push(m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));
 await new Promise(r=>setTimeout(r,1500));
 const run=js=>win.webContents.executeJavaScript(js);
 const out={};
 out.zoomPct=await run(`document.getElementById('zoomPct')?.textContent`);
 await run(`project.tracks.video.push({path:${JSON.stringify(sample)},name:'audit1.mp4',duration:6,in:0,out:6,speed:1,volume:1,hasAudio:true,w:1280,h:720});
  project.tracks.video.push({path:${JSON.stringify(sample)},name:'audit2.mp4',duration:6,in:0,out:6,speed:1,volume:1,hasAudio:true,w:1280,h:720,transition:'fade'});
  project.tracks.text.push({text:'Hello SarkoCut',start:0.5,duration:3,size:64,color:'#fff',bg:'#000',x:50,y:85});
  media.push({path:${JSON.stringify(sample)},name:'audit1.mp4',duration:6,w:1280,h:720,isAudio:false,isImage:false});
  media.push({path:${JSON.stringify(sample)},name:'song.mp3',duration:6,isAudio:true,isImage:false});
  renderBin();sel=project.tracks.video[0];selTrack='video';render();seek(1);`);
 await new Promise(r=>setTimeout(r,900));
 out.clipping=await run(`(()=>{const s=document.getElementById('settings'),t=document.getElementById('tlTools');
   const sr=s.getBoundingClientRect();
   let maxRight=0;document.querySelectorAll('#settingsBody *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width)maxRight=Math.max(maxRight,r.right)});
   return {settingsRight:sr.right,contentMaxRight:maxRight,settingsScrollW:s.scrollWidth,settingsClientW:s.clientWidth,
     tlScrollW:t.scrollWidth,tlClientW:t.clientWidth,winW:innerWidth};})()`);
 out.transform=await run(`(()=>{updateTransformBox();const b=document.getElementById('transformBox'),c=document.getElementById('canvas');
   return {display:b.style.display,left:b.style.left,top:b.style.top,w:b.style.width,h:b.style.height,cw:c.clientWidth,ch:c.clientHeight};})()`);
 out.trackIcons=await run(`[...document.querySelectorAll('.tIcons button')].map(b=>b.title+'|'+b.textContent)`);
 out.stickers=await run(`document.querySelectorAll('#stickerGrid .tile').length`);
 out.brandBtn=await run(`[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Add Custom Badge'))`);
 out.audioSubs=await run(`[...document.querySelectorAll('#page-audio h4,.audioSub')].map(e=>e.textContent)`);
 // marquee: dispatch pointer events on empty lane area covering clips
 out.marquee=await run(`(async()=>{
   const scroll=document.getElementById('tlScroll'),inner=document.getElementById('tlInner');
   const clips=[...document.querySelectorAll('.clip')];
   const r0=clips[0].getBoundingClientRect(),r1=clips[clips.length-1].getBoundingClientRect();
   const lane=document.querySelector('.lane[data-lane="audio"]');const lr=lane.getBoundingClientRect();
   const x0=r0.left-4,y0=r0.top-4,x1=r1.right+4,y1=lr.top+10;
   const opts=(x,y)=>({bubbles:true,clientX:x,clientY:y,button:0,pointerId:1});
   lane.dispatchEvent(new PointerEvent('pointerdown',opts(x0,y1)));
   scroll.dispatchEvent(new PointerEvent('pointermove',opts(x1,y0)));
   scroll.dispatchEvent(new PointerEvent('pointerup',opts(x1,y0)));
   await new Promise(r=>setTimeout(r,200));
   return {multi:document.querySelectorAll('.clip.multiSel').length,status:document.getElementById('status').textContent};
 })()`);
 // media context menu
 out.mediaCtx=await run(`(()=>{const card=document.querySelector('#bin .mediaCard');
   card.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:300,clientY:300}));
   const m=document.getElementById('mediaCtx');
   return {display:m.style.display,items:[...m.querySelectorAll('button')].map(b=>b.textContent.trim())};})()`);
 // lock state visual
 out.lock=await run(`(()=>{toggleTrackState('video','locked');
   const tr=document.querySelector('.lane[data-lane="video"]').closest('.track');
   return {cls:tr.className,icons:[...tr.querySelectorAll('.tIcons button')].map(b=>b.title)};})()`);
 await run(`toggleTrackState('video','locked')`);
 // export modal ring
 out.expModal=await run(`(()=>{window.__expTest.show();window.__expTest.setPct(42);const mm=document.getElementById('exportProgressModal');console.log('MODALRECT',JSON.stringify(mm.getBoundingClientRect()),getComputedStyle(mm).display,getComputedStyle(mm).zIndex);
   const m=document.getElementById('exportProgressModal');
   return {display:m.style.display,pct:document.getElementById('expPct').textContent,
     ring:document.getElementById('expRing').style.strokeDashoffset,rect:(()=>{const r=m.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})(),cs:getComputedStyle(m).display};})()`);
 await new Promise(r=>setTimeout(r,700));
 let img=await win.webContents.capturePage();
 fs.writeFileSync(path.join(__dirname,'..','..','your_files','sarkocut-v61-export.png'),img.toPNG());
 await run(`document.getElementById('exportProgressModal').style.display='none';seek(1);render();`);
 await new Promise(r=>setTimeout(r,500));
 img=await win.webContents.capturePage();
 fs.writeFileSync(path.join(__dirname,'..','..','your_files','sarkocut-v61-ui.png'),img.toPNG());
 console.log('UI_V61',JSON.stringify(out,null,1),'ERRORS',JSON.stringify(errors.slice(0,8)));
 app.quit();
}).catch(e=>{console.error('FAIL',e);app.exit(1)});
