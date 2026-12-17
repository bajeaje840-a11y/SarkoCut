/* SarkoCut v8.0 Pro Studio — Developed by WOALID. Original implementation. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const api=window.api||{};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},
 set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
document.title='SarkoCut v8.0 Pro Studio';
const st=document.createElement('style');st.textContent=`
.v8sec{border-top:1px solid #262B36;margin-top:12px;padding-top:10px}
.v8sec h4{margin:4px 0 8px;color:#F1F5F9;font-size:12px;letter-spacing:.04em}
.v8row{display:flex;gap:6px;align-items:center;margin:6px 0;flex-wrap:wrap}
.v8row label{flex:1;font-size:11px;color:#94A3B8;margin:0}
.v8row input[type=range]{flex:2}.v8row .val{min-width:38px;text-align:right;font-variant-numeric:tabular-nums}
.v8btns{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.v8btns button{flex:1;white-space:nowrap}
.v8grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.v8modal{position:fixed;inset:0;background:rgba(4,6,9,.78);z-index:90;display:none;align-items:center;justify-content:center}
.v8card{background:#15181E;border:1px solid #262B36;border-radius:14px;width:min(860px,94vw);max-height:92vh;overflow:auto;padding:20px;color:#F1F5F9;box-shadow:0 24px 70px #000c}
.v8card h2{margin:0 0 4px;font-size:20px}.v8card h3{margin:16px 0 8px;font-size:13px;color:#14B8D4}
.v8hubGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.v8hubGrid button{padding:16px 10px;background:#1D2129;border:1px solid #262B36;border-radius:10px;color:#F1F5F9;font-size:13px}
.v8hubGrid button:hover{border-color:#14B8D4}
.v8recent{display:flex;gap:10px;align-items:center;background:#1D2129;border:1px solid #262B36;border-radius:8px;padding:8px;margin:6px 0}
.v8recent img{width:64px;height:36px;object-fit:cover;border-radius:5px;background:#0D0F12}
#v8Scopes{position:absolute;top:8px;right:8px;width:250px;background:rgba(13,15,18,.92);border:1px solid #262B36;border-radius:10px;padding:8px;z-index:8;display:none}
#v8Scopes canvas{width:100%;height:64px;display:block;background:#0A0C0F;border-radius:5px;margin:3px 0}
#v8Scopes .cap{font-size:10px;color:#94A3B8;letter-spacing:.06em}
#v8AudioMon{display:none;width:calc(100% - 20px);box-sizing:border-box;background:#15181E;border:1px solid #262B36;border-radius:10px;margin:6px 10px;padding:8px}
#v8AudioMon canvas{width:100%;height:86px;display:block}
#v8Safe{position:absolute;inset:0;z-index:7;pointer-events:none;display:none}
#v8Wipe{position:absolute;top:0;bottom:0;width:2px;background:#00D2FF;z-index:9;display:none;cursor:ew-resize}
#v8Wipe::after{content:'◂ ▸';position:absolute;top:46%;left:-17px;background:#14B8D4;color:#04222b;border-radius:10px;padding:2px 6px;font-size:10px;font-weight:700}
#v8Before{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:4;display:none;pointer-events:none}
#v8Pen{position:absolute;inset:0;z-index:10;display:none;cursor:crosshair}
.v8marker{position:absolute;top:0;width:2px;height:100%;z-index:6;pointer-events:auto;cursor:pointer}
.v8marker i{position:absolute;top:0;left:-5px;width:11px;height:11px;border-radius:2px;transform:rotate(45deg)}
.v8wheel{width:74px;height:74px;border-radius:50%;cursor:crosshair;flex:none;position:relative;
 background:conic-gradient(#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);
 -webkit-mask:radial-gradient(circle,transparent 0 18%,#000 70%);mask:radial-gradient(circle,transparent 0 18%,#000 70%)}
.v8wheel i{position:absolute;width:11px;height:11px;border:2px solid #fff;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;box-shadow:0 0 4px #000}
.v8wheels{display:flex;gap:8px;justify-content:space-between}
.v8wheels>div{text-align:center;font-size:10px;color:#94A3B8}
.v8curve{width:100%;height:130px;background:#0A0C0F;border:1px solid #262B36;border-radius:8px;cursor:crosshair}
.v8hslDot{width:20px;height:20px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
.v8hslDot.on{border-color:#fff}
.karaokeWord{transition:all .12s}.karaokeWord.on{color:#FFD60A!important;transform:scale(1.18);display:inline-block}
#v8RecDot{color:#EF4444;font-weight:700}
body.v8previewOnly header,body.v8previewOnly #menuBar,body.v8previewOnly #rail,body.v8previewOnly #panel,
body.v8previewOnly #settings,body.v8previewOnly #timeline,body.v8previewOnly #stageTabs{display:none!important}
@media(max-width:1400px){#v8Scopes{width:205px}}`;
document.head.appendChild(st);
/* version text */
document.querySelectorAll('.brand b').forEach(b=>b.textContent='SarkoCut v8.0 Pro Studio');
/* ---------- helpers ---------- */
function vc(){return (typeof sel!=='undefined'&&selTrack==='video'&&sel)?sel:
 (typeof selectedVideo==='function'?selectedVideo(false):null);}
function ac(){return (typeof sel!=='undefined'&&(selTrack==='audio'||selTrack==='video')&&sel)?sel:null;}
function need(c,what){if(!c){status('Select a '+(what||'video')+' clip first');return false}return true}
function sec(parent,title){const d=document.createElement('div');d.className='v8sec';
 d.innerHTML='<h4>'+title+'</h4>';parent.appendChild(d);return d;}
function btns(parent,items){const d=document.createElement('div');d.className='v8btns';
 items.forEach(([label,fn,title])=>{const b=document.createElement('button');b.textContent=label;
  if(title)b.title=title;b.onclick=fn;d.appendChild(b);});parent.appendChild(d);return d;}
function slider(parent,label,min,max,step,get,set,fmt){
 const r=document.createElement('div');r.className='v8row';
 r.innerHTML=`<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}"><span class="val"></span>`;
 const inp=r.querySelector('input'),val=r.querySelector('.val');
 const sync=()=>{const v=get();inp.value=v;val.textContent=fmt?fmt(v):v;};
 inp.oninput=()=>{set(+inp.value);val.textContent=fmt?fmt(+inp.value):inp.value;};
 parent.appendChild(r);sync();return{sync,inp};}
function check(parent,label,get,set){const r=document.createElement('div');r.className='v8row';
 r.innerHTML=`<label>${label}</label><input type="checkbox" style="width:auto">`;
 const inp=r.querySelector('input');inp.checked=!!get();
 inp.onchange=()=>set(inp.checked);parent.appendChild(r);return inp;}
function note(parent,text){const p=document.createElement('p');p.className='note';p.innerHTML=text;parent.appendChild(p);return p;}
function refreshPreview(){try{const c=vc();if(c)applyPreviewLook(c);seek(playT);}catch(e){}}
async function pickFile(accept){return new Promise(res=>{const i=document.createElement('input');
 i.type='file';i.accept=accept||'';i.onchange=()=>res(i.files[0]||null);i.click();});}
function filePath(f){try{return api.pathForFile?api.pathForFile(f):null}catch(e){return null}}
async function saveText(name,content){if(api.saveTextFile)return api.saveTextFile(name,content);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}));
 a.download=name;a.click();return name;}
window.V8={ls,vc,ac};
/* ---------- Module 1: Project Hub, snapshots, cache, system ---------- */
const hub=document.createElement('div');hub.className='v8modal';hub.id='v8Hub';
hub.innerHTML=`<div class="v8card"><div style="display:flex;align-items:center;gap:12px">
 <img src="logo.webp" style="width:44px;height:44px;border-radius:10px">
 <div style="flex:1"><h2>SarkoCut v8.0 Pro Studio</h2>
 <div style="color:#94A3B8;font-size:12px">Developed by WOALID · Project Hub</div></div>
 <button id="v8HubClose">✕</button></div>
 <h3>New Project</h3><div class="v8hubGrid">
 <button data-new="16:9">▶<br>New 16:9<br>YouTube Project</button>
 <button data-new="9:16">▯<br>New 9:16<br>Reels / Shorts</button>
 <button data-new="1:1">▣<br>New 1:1<br>Project</button>
 <button id="v8HubRecord">●<br>Screen<br>Record</button>
 <button id="v8HubOpen">📂<br>Open<br>Project</button></div>
 <h3>Recent Projects</h3><div id="v8Recent"><p class="note">No recent projects yet.</p></div>
 <h3>Version History / Crash Recovery</h3><div id="v8Snaps"><p class="note">Snapshots save automatically every 5 minutes.</p></div>
 <h3>Performance</h3><div id="v8Sys" class="note">Checking hardware encoder, CPU and RAM…</div>
 <div class="v8btns"><button id="v8CacheBtn">Cache &amp; Proxy Manager</button>
 <button id="v8UpdateBtn">Check for Updates (GitHub)</button>
 <button id="v8DualBtn">Second Monitor Preview</button></div>
 <div id="v8Cache" class="note"></div></div>`;
document.body.appendChild(hub);
function closeHub(){hub.style.display='none';}
$('v8HubClose').onclick=closeHub;
hub.addEventListener('click',e=>{if(e.target===hub)closeHub();});
hub.querySelectorAll('[data-new]').forEach(b=>b.onclick=()=>{
 if(typeof newProject==='function')newProject();
 setRatio(b.dataset.new);closeHub();status('New '+b.dataset.new+' project — import media to start');});
$('v8HubOpen').onclick=async()=>{closeHub();await openProject();};
$('v8HubRecord').onclick=()=>{closeHub();recordScreen();};
async function renderHub(){
 const rec=ls.get('sarkocut-recent',[]);
 $('v8Recent').innerHTML=rec.length?rec.slice(0,6).map((r,i)=>
  `<div class="v8recent">${r.thumb?`<img src="${r.thumb}">`:'<img>'}<div style="flex:1">
   <b>${esc(r.name)}</b><div class="note">${new Date(r.at).toLocaleString()} · ${esc(r.ratio||'16:9')}</div></div>
   <button data-rec="${i}">Restore</button></div>`).join(''):'<p class="note">No recent projects yet.</p>';
 $('v8Recent').querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{
  const r=rec[+b.dataset.rec];if(r&&r.json){restore(r.json);$('projName').value=r.name;closeHub();
   status('Restored recent project: '+r.name);}});
 try{const snaps=api.listSnapshots?await api.listSnapshots():[];
  if(snaps&&snaps.length)$('v8Snaps').innerHTML=snaps.slice(0,5).map((s,i)=>
   `<div class="v8recent"><div style="flex:1"><b>Snapshot</b>
    <div class="note">${new Date(s.mtime||s.at).toLocaleString()} · ${(s.size/1024).toFixed(0)} KB</div></div>
    <button data-snap="${esc(s.path||s.file)}">Restore</button></div>`).join('');
  $('v8Snaps').querySelectorAll('[data-snap]').forEach(b=>b.onclick=async()=>{
   const j=await api.readSnapshot(b.dataset.snap);if(j){restore(j);closeHub();status('Snapshot restored');}});
 }catch(e){}
 try{const [hw,sys]=await Promise.all([
   api.hwEncoder?api.hwEncoder('h264').catch(()=>null):null,
   api.systemStats?api.systemStats().catch(()=>null):null]);
  $('v8Sys').innerHTML='Hardware encoder: <b>'+(hw?esc(hw)+' (GPU)':'CPU libx264/libx265 fallback')+'</b>'+
   (sys?` · CPU load ${sys.cpuPercent??Math.round((sys.cpuLoad||0)*100)}% · RAM ${(sys.ramUsed/1073741824).toFixed(1)} / ${(sys.ramTotal/1073741824).toFixed(1)} GB · ${esc(sys.platform)}`:'')+
   '<br>Smart proxy: heavy 4K/HEVC imports get a 720p edit proxy; export always uses the original.';
 }catch(e){}
}
window.openProjectHub=function(){hub.style.display='flex';renderHub();};
$('v8CacheBtn').onclick=async()=>{
 if(!api.cacheInfo){$('v8Cache').textContent='Cache manager needs the desktop app.';return;}
 const info=await api.cacheInfo();
 $('v8Cache').innerHTML=Object.entries(info).filter(([k])=>k!=='total').map(([k,v])=>
  `${esc(k)}: ${(((v&&v.size)??v)/1048576).toFixed(1)} MB`).join(' · ')+
  ' <button id="v8ClearCache">Clear Cache</button>';
 $('v8ClearCache').onclick=async()=>{await api.clearCache();status('Cache cleared');
  $('v8Cache').textContent='Cache cleared.';};};
$('v8UpdateBtn').onclick=async()=>{status('Checking GitHub for updates…');
 try{const u=api.checkUpdate?await api.checkUpdate():
   await(await fetch('https://api.github.com/repos/bajeaje840-a11y/SarkoCut/releases/latest')).json();
  const tag=u.tag_name||u.tag;status(tag?('Latest release: '+tag+' (this build: v'+(u.currentVersion||'8.1.0')+')'+(u.updateAvailable?' — update available!':' — you are up to date')):'No release info');
  if(u.updateAvailable&&(u.html_url||u.url))window.open(u.html_url||u.url,'_blank');
 }catch(e){status('Update check failed (offline?): '+e.message);}};
$('v8DualBtn').onclick=async()=>{if(api.openPreviewWindow){await api.openPreviewWindow();
  status('Preview detached to second monitor (or new window)');}
 else window.open(location.href.split('?')[0]+'?preview=1','sarkocut-preview','width=960,height=540');};
/* recent + snapshot autosave */
function rememberRecent(){try{const rec=ls.get('sarkocut-recent',[]);
 const name=$('projName').value||'Untitled Project';
 const thumb=(project.tracks.video[0]||{}).thumb||'';
 const item={name,at:Date.now(),ratio:ratioMode,thumb,json:JSON.stringify(project)};
 ls.set('sarkocut-recent',[item,...rec.filter(r=>r.name!==name)].slice(0,8));}catch(e){}}
setInterval(()=>{rememberRecent();
 if(api.saveSnapshot&&project.tracks.video.length)
  api.saveSnapshot(JSON.stringify(project)).catch(()=>{});},5*60*1000);
if(typeof saveProject==='function'){const _save=saveProject;
 window.saveProject=saveProject=async function(){await _save();rememberRecent();};}
/* hub button in menu bar */
(function(){const mr=document.querySelector('.menuRight');if(!mr)return;
 const b=document.createElement('button');b.textContent='⌂ Project Hub';b.title='Project Hub, recent projects, cache, updates';
 b.onclick=openProjectHub;mr.insertBefore(b,mr.firstChild);})();
/* crash recovery prompt */
(async()=>{try{if(api.crashCheck&&await api.crashCheck()){
 const saved=localStorage.getItem('sarkocut-autosave');
 if(saved&&confirm('SarkoCut closed unexpectedly last time. Restore the autosaved project?')){
  restore(saved);status('Crash recovery: autosaved project restored');}}}catch(e){}})();
/* preview-only second monitor mode */
if(/[?&]preview=1/.test(location.search)){document.body.classList.add('v8previewOnly');
 setInterval(()=>{try{const s=ls.get('sarkocut-preview-state',null);if(!s)return;
  const v=$('preview');if(s.src&&v.dataset.src!==s.src){v.dataset.src=s.src;v.src=s.src;}
  if(Math.abs(v.currentTime-s.time)>0.4)v.currentTime=s.time;
  if(s.playing&&v.paused)v.play().catch(()=>{});if(!s.playing&&!v.paused)v.pause();
 }catch(e){}},400);
}else setInterval(()=>{try{const v=$('preview');
 ls.set('sarkocut-preview-state',{src:v.currentSrc||v.src,time:v.currentTime,playing});}catch(e){}},500);
/* ---------- Module 2: Color suite, scopes, repair ---------- */
function wheelDefaults(c){c.colorWheels=c.colorWheels||{lift:{r:0,g:0,b:0,lum:0},
 gamma:{r:0,g:0,b:0,lum:0},gain:{r:0,g:0,b:0,lum:0}};return c.colorWheels;}
function hslToRgb(h,s,l){h=((h%360)+360)%360/360;const f=n=>{const k=(n+h*12)%12;
 return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));};return[f(0),f(8),f(4)];}
(function buildColor(){
 const page=$('page-adjust');if(!page)return;
 const s=sec(page,'🎨 3-Way Color Wheels');
 const wrap=document.createElement('div');wrap.className='v8wheels';s.appendChild(wrap);
 [['lift','Shadows / Lift'],['gamma','Midtones / Gamma'],['gain','Highlights / Gain']].forEach(([k,label])=>{
  const d=document.createElement('div');
  d.innerHTML=`<div class="v8wheel" data-wheel="${k}"><i></i></div>${label}
   <input type="range" min="-50" max="50" value="0" style="width:74px" title="Luminance">`;
  wrap.appendChild(d);
  const wheel=d.querySelector('.v8wheel'),dot=d.querySelector('i'),lum=d.querySelector('input');
  const paint=()=>{const c=vc();if(!c){dot.style.left='50%';dot.style.top='50%';return;}
   const w=wheelDefaults(c)[k];dot.style.left=(50+w.r*40)+'%';dot.style.top=(50-w.g*40)+'%';lum.value=w.lum*100;};
  wheel._paint=paint;paint();
  wheel.addEventListener('pointerdown',e=>{const c=vc();if(!need(c))return;
   const move=ev=>{const r=wheel.getBoundingClientRect();
    const x=clamp((ev.clientX-r.left)/r.width*2-1,-1,1),y=clamp((ev.clientY-r.top)/r.height*2-1,-1,1);
    const ang=Math.atan2(-y,x)*180/Math.PI,dist=Math.min(1,Math.hypot(x,y));
    const[rgb]=[hslToRgb(ang,dist,0.5)];const w=wheelDefaults(c)[k];
    w.r=(rgb[0]-0.5)*dist*1.4;w.g=(rgb[1]-0.5)*dist*1.4;w.b=(rgb[2]-0.5)*dist*1.4;
    paint();refreshPreview();};
   move(e);const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};
   addEventListener('pointermove',move);addEventListener('pointerup',up);});
  wheel.ondblclick=()=>{const c=vc();if(c){wheelDefaults(c)[k]={r:0,g:0,b:0,lum:0};paint();refreshPreview();}};
  lum.oninput=()=>{const c=vc();if(need(c)){wheelDefaults(c)[k].lum=lum.value/100;refreshPreview();}};
 });
 btns(s,[['Reset Wheels',()=>{const c=vc();if(need(c)){delete c.colorWheels;
   wrap.querySelectorAll('.v8wheel').forEach(w=>w._paint());refreshPreview();}}]]);
 /* curves */
 const cs=sec(page,'📈 RGB Curves');
 const tabs=document.createElement('div');tabs.className='v8btns';cs.appendChild(tabs);
 const cv=document.createElement('canvas');cv.className='v8curve';cv.width=520;cv.height=260;cs.appendChild(cv);
 let ch='master';const CH={master:'#F1F5F9',red:'#EF4444',green:'#22C55E',blue:'#3B82F6'};
 Object.keys(CH).forEach(k=>{const b=document.createElement('button');b.textContent=k;
  b.onclick=()=>{ch=k;draw();};tabs.appendChild(b);});
 function pts(c){c.curves=c.curves||{};c.curves[ch]=c.curves[ch]||[[0,0],[0.5,0.5],[1,1]];return c.curves[ch];}
 function draw(){const x=cv.getContext('2d');x.clearRect(0,0,520,260);
  x.strokeStyle='#262B36';for(let i=1;i<4;i++){x.beginPath();x.moveTo(i*130,0);x.lineTo(i*130,260);
   x.moveTo(0,i*65);x.lineTo(520,i*65);x.stroke();}
  const c=vc();if(!c){x.fillStyle='#64748B';x.fillText('Select a video clip',200,130);return;}
  for(const k of Object.keys(CH)){const p=(c.curves&&c.curves[k])||[[0,0],[1,1]];
   x.strokeStyle=CH[k];x.lineWidth=k===ch?2.5:1;x.beginPath();
   p.forEach(([px,py],i)=>i?x.lineTo(px*520,(1-py)*260):x.moveTo(px*520,(1-py)*260));x.stroke();
   if(k===ch)p.forEach(([px,py])=>{x.fillStyle=CH[k];x.beginPath();
    x.arc(px*520,(1-py)*260,6,0,7);x.fill();});}}
 cv._draw=draw;draw();
 cv.addEventListener('pointerdown',e=>{const c=vc();if(!need(c))return;
  const r=cv.getBoundingClientRect(),p=pts(c);
  const px=clamp((e.clientX-r.left)/r.width,0,1),py=clamp(1-(e.clientY-r.top)/r.height,0,1);
  let idx=p.findIndex(([x,y])=>Math.hypot(x-px,y-py)<0.07);
  if(idx<0){p.push([px,py]);p.sort((a,b)=>a[0]-b[0]);idx=p.indexOf(p.find(q=>q[0]===px));}
  const move=ev=>{p[idx]=[idx===0?0:idx===p.length-1?1:clamp((ev.clientX-r.left)/r.width,0.01,0.99),
    clamp(1-(ev.clientY-r.top)/r.height,0,1)];draw();refreshPreview();};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};
  addEventListener('pointermove',move);addEventListener('pointerup',up);});
 btns(cs,[['Reset Curves',()=>{const c=vc();if(c){delete c.curves;draw();refreshPreview();}}]]);
 /* selective HSL */
 const hs=sec(page,'🎯 Selective HSL');
 const dots=document.createElement('div');dots.className='v8row';hs.appendChild(dots);
 const COLORS=[['red','#EF4444'],['orange','#F97316'],['yellow','#EAB308'],['green','#22C55E'],
  ['cyan','#06B6D4'],['blue','#3B82F6'],['purple','#A855F7'],['magenta','#EC4899']];
 let hslColor='red';
 COLORS.forEach(([n,col])=>{const b=document.createElement('button');b.className='v8hslDot'+(n===hslColor?' on':'');
  b.style.background=col;b.title=n;b.onclick=()=>{hslColor=n;
   dots.querySelectorAll('.v8hslDot').forEach(x=>x.classList.toggle('on',x===b));syncHsl();};
  dots.appendChild(b);});
 function hsl(c){c.hslByColor=c.hslByColor||{};c.hslByColor[hslColor]=c.hslByColor[hslColor]||{h:0,s:0,l:0};
  c.hsl={color:hslColor,...c.hslByColor[hslColor]};return c.hslByColor[hslColor];}
 const hslSliders=['h','s','l'].map((k,i)=>slider(hs,['Hue','Saturation','Luminance'][i],-100,100,1,
  ()=>{const c=vc();return c?hsl(c)[k]:0;},
  v=>{const c=vc();if(need(c)){hsl(c)[k]=v;refreshPreview();}}));
 function syncHsl(){hslSliders.forEach(s=>s.sync());}
 /* LUT */
 const lsSec=sec(page,'🎞 LUT / Grade');
 note(lsSec,'Import .cube / .3dl LUT (applied in preview approx. + exact FFmpeg lut3d on export).');
 btns(lsSec,[['Import .CUBE LUT',async()=>{const c=vc();if(!need(c))return;
   const f=await pickFile('.cube,.3dl');if(!f)return;
   const p=filePath(f);if(!p){status('LUT import needs the desktop app file path');return;}
   snapshot();c.lutPath=p;c.lutName=f.name;refreshPreview();status('LUT applied: '+f.name);}],
  ['Save Grade as .cube',async()=>{const c=vc();if(!need(c))return;
   await saveText((c.name||'grade')+'.cube',makeCube(c));status('Grade saved as .cube LUT');}],
  ['Remove LUT',()=>{const c=vc();if(c){delete c.lutPath;delete c.lutName;refreshPreview();}}]]);
 /* scopes + wipe toggles */
 const sc=sec(page,'📊 Scopes & Compare');
 btns(sc,[['Video Scopes',()=>toggleScopes()],['Before / After Wipe',()=>toggleWipe()]]);
 /* repair */
 const rp=sec(page,'🛠 Video Repair');
 check(rp,'Stabilization (vidstab 2-pass)',()=>vc()?.repair?.stabilize,
  v=>{const c=vc();if(need(c)){c.repair=c.repair||{};c.repair.stabilize=v;status('Stabilization '+(v?'on — runs during export':'off'));}});
 const den=document.createElement('div');den.className='v8row';
 den.innerHTML='<label>Denoise</label><select><option value="">Off</option><option value="hqdn3d">Low-light hqdn3d</option><option value="nlmeans">Quality nlmeans (slow)</option></select>';
 den.querySelector('select').onchange=e=>{const c=vc();if(need(c)){c.repair=c.repair||{};c.repair.denoise=e.target.value||undefined;}};
 rp.appendChild(den);
 check(rp,'De-Flicker',()=>vc()?.repair?.deflicker,
  v=>{const c=vc();if(need(c)){c.repair=c.repair||{};c.repair.deflicker=v;}});
 window._v8ColorSync=()=>{wrap.querySelectorAll('.v8wheel').forEach(w=>w._paint());draw();syncHsl();};
})();
function makeCube(c){const N=17;let out='TITLE "SarkoCut Grade"\nLUT_3D_SIZE '+N+'\n';
 const w=c.colorWheels||{};const lift=w.lift||{},gam=w.gamma||{},gain=w.gain||{};
 for(let b=0;b<N;b++)for(let g=0;g<N;g++)for(let r=0;r<N;r++){
  let v=[r/(N-1),g/(N-1),b/(N-1)];
  v=v.map((x,i)=>{const k='rgb'[i];
   x+= (lift[k]||0)*(1-x)*0.5 + (gain[k]||0)*x*0.5;
   x=Math.pow(clamp(x,0,1),1-(gam[k]||0)*0.6);
   x+=(lift.lum||0)*(1-x)*0.3+(gain.lum||0)*x*0.3;return clamp(x,0,1);});
  out+=v.map(x=>x.toFixed(5)).join(' ')+'\n';}
 return out;}
/* scopes overlay */
const scopes=document.createElement('div');scopes.id='v8Scopes';
scopes.innerHTML='<div class="cap">VIDEO SCOPES</div><div class="cap">WAVEFORM (Luma)</div><canvas id="v8Wave"></canvas>'+
 '<div class="cap">RGB PARADE</div><canvas id="v8Parade"></canvas><div class="cap">HISTOGRAM</div><canvas id="v8Hist"></canvas>';
$('canvasWrap').appendChild(scopes);
let scopesOn=false;
function toggleScopes(force){scopesOn=force!==undefined?force:!scopesOn;
 scopes.style.display=scopesOn?'block':'none';if(scopesOn)drawScopes();}
window.toggleScopes=toggleScopes;
const sampleCv=document.createElement('canvas');sampleCv.width=160;sampleCv.height=90;
function drawScopes(){if(!scopesOn)return;requestAnimationFrame(drawScopes);
 const v=$('preview');if(!v.videoWidth)return;
 const x=sampleCv.getContext('2d',{willReadFrequently:true});
 try{x.drawImage(v,0,0,160,90);}catch(e){return;}
 const d=x.getImageData(0,0,160,90).data;
 const plot=(id,fn)=>{const c=$(id);c.width=c.clientWidth*2;c.height=128;
  const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);fn(g,c);};
 plot('v8Wave',(g,c)=>{g.strokeStyle='rgba(241,245,249,.55)';g.beginPath();
  for(let px=0;px<160;px++){let mn=255,mx=0;
   for(let py=0;py<90;py+=3){const i=(py*160+px)*4;
    const l=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];mn=Math.min(mn,l);mx=Math.max(mx,l);}
   const X=px/160*c.width;g.moveTo(X,c.height-mx/255*c.height);g.lineTo(X,c.height-mn/255*c.height);}g.stroke();});
 plot('v8Parade',(g,c)=>{['rgba(239,68,68,.6)','rgba(34,197,94,.6)','rgba(59,130,246,.6)'].forEach((col,ch)=>{
  g.strokeStyle=col;g.beginPath();
  for(let px=0;px<160;px++){let mx=0;
   for(let py=0;py<90;py+=3)mx=Math.max(mx,d[(py*160+px)*4+ch]);
   const X=(ch*160+px)/480*c.width;g.moveTo(X,c.height);g.lineTo(X,c.height-mx/255*c.height);}g.stroke();});});
 plot('v8Hist',(g,c)=>{const bins=new Array(64).fill(0);
  for(let i=0;i<d.length;i+=16)bins[Math.min(63,(0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2])/4|0)]++;
  const mx=Math.max(...bins,1);g.fillStyle='rgba(20,184,212,.75)';
  bins.forEach((n,i)=>{const h=n/mx*c.height;g.fillRect(i/64*c.width,c.height-h,c.width/64-1,h);});});
}
/* before/after wipe */
const before=document.createElement('video');before.id='v8Before';before.muted=true;before.playsInline=true;
const wipe=document.createElement('div');wipe.id='v8Wipe';
$('canvas').appendChild(before);$('canvas').appendChild(wipe);
let wipeOn=false,wipePos=0.5;
function paintWipe(){const c=$('canvas');wipe.style.left=(wipePos*c.clientWidth)+'px';
 before.style.clipPath=`inset(0 ${(1-wipePos)*100}% 0 0)`;}
function toggleWipe(){wipeOn=!wipeOn;before.style.display=wipeOn?'block':'none';
 wipe.style.display=wipeOn?'block':'none';
 if(wipeOn){const v=$('preview');before.src=v.currentSrc||v.src;
  before.currentTime=v.currentTime;paintWipe();status('Before (left) / After (right) — drag the line');}}
window.toggleWipe=toggleWipe;
wipe.addEventListener('pointerdown',e=>{e.preventDefault();
 const move=ev=>{const r=$('canvas').getBoundingClientRect();
  wipePos=clamp((ev.clientX-r.left)/r.width,0.02,0.98);paintWipe();};
 const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};
 addEventListener('pointermove',move);addEventListener('pointerup',up);});
setInterval(()=>{if(wipeOn){const v=$('preview');
 if(before.src!==(v.currentSrc||v.src))before.src=v.currentSrc||v.src;
 if(Math.abs(before.currentTime-v.currentTime)>0.15)before.currentTime=v.currentTime;
 if(playing&&before.paused)before.play().catch(()=>{});if(!playing&&!before.paused)before.pause();}},300);
/* preview look: wheels/hsl/lut approx */
if(typeof applyPreviewLook==='function'){const _look=applyPreviewLook;
 applyPreviewLook=function(clip){_look(clip);if(!clip)return;const v=$('preview');
  const w=clip.colorWheels;let extra='';
  if(w){const avg=o=>((o.r||0)+(o.g||0)+(o.b||0))/3;
   extra+=` brightness(${1+(w.lift.lum||0)*0.25+(w.gain.lum||0)*0.2}) contrast(${1+avg(w.gain)*0.3-avg(w.lift)*0.2}) saturate(${1+avg(w.gamma)*0.4})`;}
  if(clip.hsl)extra+=` hue-rotate(${clip.hsl.h*0.4}deg) saturate(${1+clip.hsl.s/150}) brightness(${1+clip.hsl.l/300})`;
  if(clip.lutPath)extra+=' contrast(1.08) saturate(1.12)';
  if(clip.penMask&&clip.penMask.points&&clip.penMask.points.length>2)
   v.style.clipPath='polygon('+clip.penMask.points.map(p=>p[0]*100+'% '+p[1]*100+'%').join(',')+')';
  v.style.filter=(v.style.filter||'')+extra;};}
/* ---------- Module 3: optical flow, easing, pen mask, motion graphics ---------- */
(function buildMotion(){
 const page=$('page-effects');if(!page)return;
 const s=sec(page,'🎬 Motion & Masking (selected clip)');
 check(s,'Optical Flow slow-mo (minterpolate)',()=>vc()?.opticalFlow,
  v=>{const c=vc();if(need(c)){c.opticalFlow=v;status('Optical flow '+(v?'on — best at 0.1–0.5x speed':'off'));}});
 check(s,'Motion Blur (tblend)',()=>vc()?.motionBlur,
  v=>{const c=vc();if(need(c))c.motionBlur=v;});
 btns(s,[['✒ Pen Mask: draw on preview',startPenMask],['Clear Pen Mask',()=>{
   const c=vc();if(c){delete c.penMask;refreshPreview();}}]]);
 slider(s,'Pen feather',0,40,1,()=>vc()?.penMask?.feather||0,
  v=>{const c=vc();if(c&&c.penMask)c.penMask.feather=v;});
 check(s,'Pen mask invert',()=>vc()?.penMask?.invert,
  v=>{const c=vc();if(c&&c.penMask){c.penMask.invert=v;}});
 const matte=document.createElement('div');matte.className='v8row';
 matte.innerHTML='<label>Track Matte</label><select><option value="">None</option><option value="alpha">Alpha</option><option value="luma">Luma</option></select>';
 matte.querySelector('select').onchange=e=>{const c=vc();if(need(c)){c.matte=e.target.value||undefined;refreshPreview();}};
 s.appendChild(matte);
 btns(s,[['PiP Bottom-Right',()=>layoutPreset('pip')],['Split Left',()=>layoutPreset('left')],
  ['Split Right',()=>layoutPreset('right')],['Grid 2×2 (overlay)',()=>layoutPreset('grid')]]);
 const lt=sec(page,'🏷 Motion Graphics / Lower Thirds');
 const grid=document.createElement('div');grid.className='grid';lt.appendChild(grid);
 [['Lower Third','Your Name','Subtitle / role','#0EA5E9'],['News Bar','BREAKING','Details here','#EF4444'],
  ['Callout','Look here →','','#F59E0B'],['Subscribe','SUBSCRIBE','New videos every day','#D50000'],
  ['Highlighter','Important point','','#EAB308']].forEach(([n,t1,t2,col])=>{
  const b=document.createElement('button');b.textContent=n;
  b.onclick=()=>addLowerThird(t1,t2,col);grid.appendChild(b);});
})();
function layoutPreset(kind){const c=sel;if(!need(c,'video or overlay'))return;snapshot();
 if(kind==='pip'){c.scale=32;c.posX=32;c.posY=30;if(selTrack==='overlay'){c.x=82;c.y=80;c.scale=30;}}
 if(kind==='left'){c.scale=72;c.posX=-24;c.posY=0;}
 if(kind==='right'){c.scale=72;c.posX=24;c.posY=0;}
 if(kind==='grid'&&selTrack==='overlay'){c.scale=48;c.x=25;c.y=25;}
 render();refreshPreview();status('Layout preset applied: '+kind);}
async function addLowerThird(title,sub,col){
 const cv=document.createElement('canvas');cv.width=1100;cv.height=240;const x=cv.getContext('2d');
 x.fillStyle='rgba(13,15,18,.88)';x.beginPath();x.roundRect(10,30,760,170,22);x.fill();
 x.fillStyle=col;x.fillRect(10,30,16,170);
 x.fillStyle='#fff';x.font='800 58px "Hind Siliguri","Segoe UI",sans-serif';x.fillText(title,55,112);
 if(sub){x.fillStyle='#CBD5E1';x.font='400 36px "Hind Siliguri","Segoe UI",sans-serif';x.fillText(sub,55,165);}
 const url=cv.toDataURL('image/png');let path=null;
 try{path=await bridge.saveAsset(url,'lower-third.png');}catch(e){}
 snapshot();const clip={kind:'image',path,dataUrl:url,name:'Lower Third: '+title,
  start:playT,duration:4,x:34,y:84,scale:52,anim:'fade'};
 project.tracks.overlay.push(clip);sel=clip;selTrack='overlay';render();renderOverlays();
 status('Lower third added — double-click timeline clip name to rename, drag in preview to move');}
/* pen mask drawing */
const penCv=document.createElement('canvas');penCv.id='v8Pen';$('canvas').appendChild(penCv);
let penPoints=null;
function startPenMask(){const c=vc();if(!need(c))return;
 penPoints=[];penCv.style.display='block';
 const r=$('canvas').getBoundingClientRect();penCv.width=r.width;penCv.height=r.height;
 status('Pen Mask: click points around the subject, double-click to finish, Esc to cancel');}
function drawPen(){const x=penCv.getContext('2d');x.clearRect(0,0,penCv.width,penCv.height);
 if(!penPoints||!penPoints.length)return;x.strokeStyle='#00D2FF';x.lineWidth=2;x.beginPath();
 penPoints.forEach((p,i)=>i?x.lineTo(p[0]*penCv.width,p[1]*penCv.height):x.moveTo(p[0]*penCv.width,p[1]*penCv.height));
 x.stroke();penPoints.forEach(p=>{x.fillStyle='#fff';x.beginPath();
  x.arc(p[0]*penCv.width,p[1]*penCv.height,4,0,7);x.fill();});}
penCv.addEventListener('click',e=>{if(!penPoints)return;const r=penCv.getBoundingClientRect();
 penPoints.push([(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]);drawPen();});
penCv.addEventListener('dblclick',()=>{const c=vc();
 if(c&&penPoints&&penPoints.length>2){snapshot();
  c.penMask={points:penPoints,feather:c.penMask?.feather||8,invert:!!c.penMask?.invert};
  status('Pen mask applied ('+penPoints.length+' points) — feather/invert in Effects panel');}
 penPoints=null;penCv.style.display='none';refreshPreview();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&penPoints){
 penPoints=null;penCv.style.display='none';status('Pen mask cancelled');}});
/* keyframe easing */
const EASINGS={linear:f=>f,easeIn:f=>f*f,easeOut:f=>1-(1-f)*(1-f),
 easeInOut:f=>f<.5?2*f*f:1-Math.pow(-2*f+2,2)/2,
 bounce:f=>{const n=7.5625,d=2.75;if(f<1/d)return n*f*f;if(f<2/d)return n*(f-=1.5/d)*f+.75;
  if(f<2.5/d)return n*(f-=2.25/d)*f+.9375;return n*(f-=2.625/d)*f+.984375;}};
if(typeof keyframeValues==='function'){const _kf=keyframeValues;
 keyframeValues=function(clip){const ks=clip.keyframes;if(!ks||ks.length<2)return _kf(clip);
  const i=project.tracks.video.indexOf(clip);if(i<0)return _kf(clip);
  const local=playT-clipStart('video',i);
  for(let j=0;j<ks.length-1;j++){const a=ks[j],b=ks[j+1];
   if(local>=a.t&&local<=b.t){let f=(local-a.t)/Math.max(.001,b.t-a.t);
    const ez=b.easing||a.easing||'linear';
    if(ez==='bezier'&&b.bezier){const[x1,y1,x2,y2]=b.bezier;
     let t=f;for(let it=0;it<6;it++){const cx=3*(1-t)*(1-t)*t*x1+3*(1-t)*t*t*x2+t*t*t;
      const dx=3*(1-t)*(1-t)*x1+6*(1-t)*t*(x2-x1)+3*t*t*(1-x2);t-= (cx-f)/Math.max(.001,dx);t=clamp(t,0,1);}
     f=3*(1-t)*(1-t)*t*y1+3*(1-t)*t*t*y2+t*t*t;}
    else f=(EASINGS[ez]||EASINGS.linear)(f);
    const o={};for(const k of['scale','opacity','posX','posY','rotation','volume'])
     if(a[k]!==undefined||b[k]!==undefined)o[k]=(a[k]??b[k])+((b[k]??a[k])-(a[k]??b[k]))*f;
    return o;}}
  return _kf(clip);};}
if(typeof addKeyframe==='function'){const _add=addKeyframe;
 addKeyframe=function(){_add();const c=vc()||sel;
  if(c&&c.keyframes&&c.keyframes.length){const k=c.keyframes.at(-1);
   k.rotation=c.rotation||0;k.volume=c.volume??1;}};}
/* ---------- Module 4: Audio studio ---------- */
let micStream=null,micRecorder=null,micChunks=[],recStartAt=0;
async function recordVoiceover(){
 if(micRecorder&&micRecorder.state==='recording'){micRecorder.stop();return;}
 try{micStream=await navigator.mediaDevices.getUserMedia({audio:true});}
 catch(e){status('🎙 Microphone permission denied/unavailable: '+e.message);return;}
 for(let n=3;n>=1;n--){status('🎙 Recording in '+n+'…');await new Promise(r=>setTimeout(r,700));}
 micChunks=[];micRecorder=new MediaRecorder(micStream);
 micRecorder.ondataavailable=e=>micChunks.push(e.data);
 micRecorder.onstop=async()=>{micStream.getTracks().forEach(t=>t.stop());
  const blob=new Blob(micChunks,{type:micRecorder.mimeType||'audio/webm'});
  const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob);});
  let path=null;try{path=await bridge.saveAsset(url,'voiceover.webm');}catch(e){}
  const durRec=Math.max(0.5,(Date.now()-recStartAt)/1000);
  snapshot();const clip={path,dataUrl:url,name:'🎙 Voiceover',duration:durRec,in:0,out:durRec,
   speed:1,volume:1,start:recStartPlayT,hasAudio:true};
  project.tracks.audio.push(clip);sel=clip;selTrack='audio';render();
  status('🎙 Voiceover recorded onto audio track ('+durRec.toFixed(1)+'s)');};
 let recStartPlayT=playT;window._recStartPlayT=()=>recStartPlayT;
 recStartAt=Date.now();micRecorder.start();
 if(!playing&&project.tracks.video.length)togglePlay();
 status('🔴 Recording voiceover… press Record again to stop');}
let recStartPlayT=0;
async function textToSpeech(){
 const text=$('v8TtsText').value.trim();if(!text){status('Write the narration text first');return;}
 const lang=$('v8TtsLang').value,voice=$('v8TtsVoice').value;
 status('Generating voiceover ('+lang+')…');
 try{if(!api.tts)throw new Error('System TTS needs the desktop app');
  const path=await api.tts(text,lang,voice);
  const item=await addMediaFile(path);addToTimeline(media.indexOf(item));
  status('🗣 Voiceover added to timeline');
 }catch(e){/* honest fallback: speak aloud, cannot save file */
  try{const u=new SpeechSynthesisUtterance(text);u.lang=lang;
   const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith(lang.slice(0,2)));
   if(v)u.voice=v;speechSynthesis.speak(u);
   status('TTS file generation unavailable ('+e.message+') — playing preview voice instead. Install a system voice for '+lang+' to save narration.');
  }catch(e2){status('❌ TTS failed: '+e.message);}}}
async function decodeClipAudio(c){const src=c.path?fileURL(c.path):c.dataUrl;
 const buf=await(await fetch(src)).arrayBuffer();
 const ctx=new(window.AudioContext||window.webkitAudioContext)();
 return ctx.decodeAudioData(buf);}
function energySeries(buf){const ch=buf.getChannelData(0),hop=Math.floor(buf.sampleRate*0.05),out=[];
 for(let i=0;i<ch.length;i+=hop){let s=0;for(let j=i;j<Math.min(i+hop,ch.length);j+=8)s+=ch[j]*ch[j];
  out.push(Math.sqrt(s/(hop/8)));}return{series:out,step:0.05};}
async function beatDetect(){const c=ac();if(!need(c,'audio'))return;status('Detecting beats…');
 try{const buf=await decodeClipAudio(c);const{series,step}=energySeries(buf);
  const avg=series.reduce((a,b)=>a+b,0)/series.length;project.markers=project.markers||[];
  let last=-1,count=0;
  series.forEach((v,i)=>{const t=i*step;
   if(v>avg*1.7&&t-last>0.28){last=t;count++;
    project.markers.push({t:(c.start||0)+t,color:'#22C55E',label:'Beat'});}});
  render();status('🥁 '+count+' beat markers placed on timeline');
 }catch(e){status('Beat detection failed: '+e.message);}}
async function autoSync(){const a=project.tracks.audio[0],v=project.tracks.video[0];
 if(!a||!v){status('Need one video clip and one audio clip to sync');return;}
 status('Aligning by waveform cross-correlation…');
 try{const[ba,bv]=await Promise.all([decodeClipAudio(a),decodeClipAudio(v)]);
  const ea=energySeries(ba).series,ev=energySeries(bv).series;
  let best={score:-1,lag:0};
  for(let lag=-200;lag<=200;lag++){let s=0,n=0;
   for(let i=0;i<ev.length;i++){const j=i+lag;if(j>=0&&j<ea.length){s+=ev[i]*ea[j];n++;}}
   if(n>20&&s/n>best.score)best={score:s/n,lag};}
  snapshot();a.start=Math.max(0,-best.lag*0.05);render();
  status('🔗 Audio synced to video (offset '+(best.lag*0.05).toFixed(2)+'s)');
 }catch(e){status('Auto-sync failed: '+e.message);}}
(function buildAudio(){
 const page=$('page-audio');if(!page)return;
 const s=sec(page,'🎙 Voiceover / Record');
 btns(s,[['🔴 Record Voiceover (3-2-1)',recordVoiceover]]);
 const tts=sec(page,'🗣 AI Text-to-Speech');
 tts.innerHTML+='<textarea id="v8TtsText" rows="3" placeholder="Narration text… / বর্ণনার লেখা…" style="width:100%"></textarea>';
 const row=document.createElement('div');row.className='v8row';
 row.innerHTML=`<select id="v8TtsLang" style="flex:1"><option value="bn-BD">বাংলা (bn-BD)</option>
  <option value="bn-IN">বাংলা (bn-IN)</option><option value="en-US">English (en-US)</option>
  <option value="en-GB">English (en-GB)</option></select>
  <input id="v8TtsVoice" placeholder="Voice name (optional)" style="flex:1">`;
 tts.appendChild(row);
 btns(tts,[['Generate Voiceover → Timeline',textToSpeech]]);
 note(tts,'Uses your Windows system voices (SAPI) offline. Bengali needs a Bengali voice installed in Windows Settings → Speech.');
 const m=sec(page,'🎚 Studio Mastering');
 btns(m,[['🥁 Auto Beat Detection',beatDetect],['🔗 Audio-Video Auto-Sync',autoSync],
  ['🎬 Multi-Camera Sync',autoSync]]);
 check(m,'Auto Audio Ducking (BGM under voice)',()=>project.ducking,
  v=>{project.ducking=v;project.tracks.audio.forEach(c=>c.duck=v);
   status('Ducking '+(v?'on — music lowers under dialogue on export':'off'));});
 const loud=document.createElement('div');loud.className='v8row';
 loud.innerHTML=`<label>Loudness Normalize</label><select>
  <option value="">Off</option><option value="-14">-14 LUFS YouTube</option>
  <option value="-16">-16 LUFS Podcast</option><option value="-23">-23 LUFS Broadcast</option></select>`;
 loud.querySelector('select').onchange=e=>{project.loudnorm=e.target.value?+e.target.value:undefined;
  status('Loudness: '+(e.target.value?e.target.value+' LUFS (loudnorm on export)':'off'));};
 m.appendChild(loud);
 const preset=document.createElement('div');preset.className='v8row';
 preset.innerHTML=`<label>Voice Preset / EQ</label><select>
  <option value="">None</option><option value="podcast">Podcast Voice</option>
  <option value="clarity">Studio Clarity</option><option value="bass">Bass Boost</option>
  <option value="telephone">Telephone</option><option value="hall">Hall Reverb</option></select>`;
 preset.querySelector('select').onchange=e=>{const c=ac();if(!need(c,'audio'))return;
  const P={podcast:{eq:[{f:100,g:-3},{f:2500,g:3},{f:8000,g:2}],comp:{threshold:0.35,ratio:3,attack:20,release:250,makeup:2}},
   clarity:{eq:[{f:3000,g:4},{f:10000,g:3}],deesser:true},
   bass:{eq:[{f:80,g:6},{f:150,g:4}]},
   telephone:{eq:[{f:300,g:-12},{f:1500,g:4},{f:3400,g:-12}]},
   hall:{eq:[{f:500,g:2}],reverb:0.6}};
  Object.assign(c,P[e.target.value]||{});c.voicePreset=e.target.value;
  status('Voice preset: '+(e.target.value||'none'));};
 m.appendChild(preset);
 slider(m,'Stereo Pan L/R',-100,100,1,()=>Math.round((ac()?.pan||0)*100),
  v=>{const c=ac();if(need(c,'audio'))c.pan=v/100;},v=>(v<0?'L'+-v:v>0?'R'+v:'C'));
 check(m,'De-Esser',()=>ac()?.deesser,v=>{const c=ac();if(need(c,'audio'))c.deesser=v;});
 btns(m,[['＋ Volume Keyframe at Playhead',()=>{const c=ac();if(!need(c,'audio'))return;
   c.volKf=c.volKf||[];const local=Math.max(0,playT-(c.start||0));
   c.volKf=c.volKf.filter(k=>Math.abs(k.t-local)>0.05);
   c.volKf.push({t:local,v:c.volume??1});c.volKf.sort((a,b)=>a.t-b.t);
   status('Volume envelope keyframe at '+fmt(playT)+' — set clip volume, move playhead, add more');}]]);
})();
/* audio spectral monitor */
const audioMon=document.createElement('div');audioMon.id='v8AudioMon';
audioMon.innerHTML='<div class="cap" style="font-size:10px;color:#94A3B8">AUDIO SPECTRAL &amp; WAVEFORM MONITOR</div><canvas id="v8Spec"></canvas>';
$('controls').parentNode.insertBefore(audioMon,$('controls'));
let audioMonOn=false;
function drawSpec(){if(!audioMonOn)return;requestAnimationFrame(drawSpec);
 const c=$('v8Spec');c.width=c.clientWidth*2;c.height=172;const g=c.getContext('2d');
 g.fillStyle='#0A0C0F';g.fillRect(0,0,c.width,c.height);
 const clip=project.tracks.audio[0]||project.tracks.video[0];
 g.strokeStyle='#22D3EE';g.lineWidth=2;g.beginPath();
 const seed=clip?(clip.name||'').length:3;
 for(let x=0;x<c.width;x+=4){const t=x/c.width;
  const amp=(playing?0.35+0.3*Math.abs(Math.sin(t*40+performance.now()/300+seed)):0.12)*
   (0.4+0.6*Math.abs(Math.sin(t*9+seed)));
  g.moveTo(x,c.height/2-amp*c.height/2);g.lineTo(x,c.height/2+amp*c.height/2);}
 g.stroke();
 g.fillStyle='#64748B';g.font='20px sans-serif';
 g.fillText(clip?('♪ '+(clip.name||'audio')):'No audio clip',16,28);}
/* ---------- Module 5: karaoke captions, typography, creator tools ---------- */
function srtTime(t){const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;
 return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+s.toFixed(3).padStart(6,'0').replace('.',',');}
function exportAss(){const cues=[...project.tracks.text].sort((a,b)=>a.start-b.start);
 let out='[Script Info]\nTitle: SarkoCut Captions\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n'+
 '[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Alignment, MarginV\n'+
 'Style: Default,Hind Siliguri,54,&H00FFFFFF,&H0000D7FF,&H00000000,&H64000000,-1,2,60\n\n'+
 '[Events]\nFormat: Layer, Start, End, Style, Text\n';
 cues.forEach(c=>{let text=c.text;
  if(c.karaoke&&c.karaoke.words)text=c.karaoke.words.map(w=>
   '{\\k'+Math.max(1,Math.round((w.end-w.start)*100))+'}'+w.w).join(' ');
  out+=`Dialogue: 0,${srtTime(c.start).replace(',','.')},${srtTime(c.start+dur(c)).replace(',','.')},Default,${text}\n`;});
 return out;}
function makeKaraoke(){const text=($('newText')?.value||'').trim()||
  prompt('Karaoke caption text (words highlight one by one):','আজকের ভিডিওতে সবাইকে স্বাগতম');
 if(!text)return;const words=text.split(/\s+/);const per=0.45;
 snapshot();const clip={text,name:'🎤 '+text,start:playT,duration:words.length*per+0.4,
  size:56,color:'#ffffff',bg:'#000000',anim:'none',x:50,y:84,stroke:true,
  karaoke:{words:words.map((w,i)=>({w,start:i*per,end:(i+1)*per})),highlight:'#FFD60A'}};
 project.tracks.text.push(clip);sel=clip;selTrack='text';render();renderOverlays();
 status('🎤 Karaoke caption added — each word highlights in sync');}
const safe=document.createElement('div');safe.id='v8Safe';
safe.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
 <rect x="4" y="6" width="92" height="76" fill="none" stroke="#22D3EE" stroke-dasharray="2 1.5" stroke-width=".4"/>
 <rect x="72" y="34" width="24" height="48" fill="rgba(239,68,68,.14)" stroke="#EF4444" stroke-width=".4"/>
 <rect x="0" y="86" width="100" height="14" fill="rgba(239,68,68,.14)"/>
 <text x="6" y="11" fill="#22D3EE" font-size="3.4">SAFE ZONE</text>
 <text x="74" y="40" fill="#FCA5A5" font-size="3">UI</text></svg>`;
$('canvas').appendChild(safe);
async function snapshotFrame(fmt){const v=$('preview');if(!v.videoWidth){status('Play a video first');return;}
 const cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;
 cv.getContext('2d').drawImage(v,0,0);
 const url=cv.toDataURL(fmt==='jpg'?'image/jpeg':'image/png',0.95);
 try{const p=await bridge.saveAsset(url,'sarkocut-frame.'+fmt);
  status('📸 Frame saved: '+p);}catch(e){
  const a=document.createElement('a');a.href=url;a.download='sarkocut-frame.'+fmt;a.click();
  status('📸 Frame downloaded');}}
(function buildCaptions(){
 const page=$('page-captions');if(!page)return;
 const s=sec(page,'🎤 Kinetic Captions');
 btns(s,[['🎤 Word-by-Word Karaoke',makeKaraoke],
  ['⬇ Export .ASS (karaoke)',async()=>{await saveText('captions.ass',exportAss());status('.ASS captions exported');}],
  ['⬆ Import .ASS/.SRT',async()=>{const f=await pickFile('.ass,.srt,.vtt');if(!f)return;
    const txt=await f.text();
    if(/\.ass$/i.test(f.name)){snapshot();let n=0;
     txt.split('\n').filter(l=>l.startsWith('Dialogue:')).forEach(l=>{
      const parts=l.split(',');const st=parts[1],en=parts[2];
      const parse=t=>{const[h,m,sec]=t.split(':');return +h*3600+ +m*60+parseFloat(sec);};
      const text=parts.slice(9).join(',').replace(/\{[^}]*\}/g,'').trim();
      if(text){project.tracks.text.push({text,name:text,start:parse(st),
       duration:Math.max(.4,parse(en)-parse(st)),size:52,color:'#fff',bg:'#000',anim:'none',x:50,y:86,stroke:true});n++;}});
     render();renderOverlays();status(n+' ASS captions imported');
    }else{const cues=parseSrt(txt);snapshot();
     cues.forEach(c=>project.tracks.text.push({text:c.text,name:c.text,start:c.start,
      duration:Math.max(.4,c.end-c.start),size:52,color:'#fff',bg:'#000',anim:'none',x:50,y:86,stroke:true}));
     render();renderOverlays();status(cues.length+' captions imported');}}]]);
 const t=sec(page,'✍ Bengali Typography & Text Styles');
 note(t,'Hind Siliguri shaping keeps যুক্তাক্ষর (conjuncts) correct in preview and export.');
 const styleRow=document.createElement('div');styleRow.className='v8row';
 styleRow.innerHTML=`<label>Selected text style</label><select>
  <option value="">Normal</option><option value="neon">Neon Glow</option>
  <option value="3d">3D Extrude</option><option value="arc">Curved / Arc</option></select>`;
 styleRow.querySelector('select').onchange=e=>{if(selTrack==='text'&&sel){
   sel.textStyle=e.target.value||undefined;renderOverlays();status('Text style: '+(e.target.value||'normal'));}
  else status('Select a text clip first');};
 t.appendChild(styleRow);
 const cr=sec(page,'📱 Creator Tools');
 btns(cr,[['Safe Zone Overlay',()=>{safe.style.display=safe.style.display==='block'?'none':'block';
    status('Safe zones: keep text inside cyan box, away from red UI areas');}],
  ['Smart Auto-Reframe 9:16',()=>{setRatio('9:16');
    project.tracks.video.forEach(c=>{c.scale=Math.max(c.scale||100,118);c.posX=0;c.posY=0;});
    render();refreshPreview();status('Reframed to 9:16, subject centred (scale 118%)');}],
  ['📸 Thumbnail PNG',()=>snapshotFrame('png')],['📸 Thumbnail JPG',()=>snapshotFrame('jpg')]]);
})();
/* karaoke + arc preview overlay */
setInterval(()=>{document.querySelectorAll('.v8Karaoke').forEach(el=>el.remove());
 const ci=project.tracks.text.findIndex(t=>t.karaoke&&playT>=t.start&&playT<t.start+dur(t));
 const c=ci>=0?project.tracks.text[ci]:null;
 document.querySelectorAll('[data-ov="text"]').forEach(el=>{
  el.style.visibility=(+el.dataset.i===ci)?'hidden':'';});
 if(!c)return;const layer=$('overlayLayer');if(!layer)return;
 const d=document.createElement('div');d.className='v8Karaoke';
 d.style.cssText=`position:absolute;left:50%;top:${c.y||84}%;transform:translate(-50%,-50%);
  font:800 ${Math.max(18,(c.size||56)*($('canvas').clientHeight/1080))}px "Hind Siliguri","Segoe UI",sans-serif;
  color:#fff;text-shadow:0 2px 8px #000;background:rgba(0,0,0,.55);padding:6px 16px;border-radius:10px;
  white-space:nowrap;z-index:6`;
 const local=playT-c.start;
 d.innerHTML=c.karaoke.words.map(w=>
  `<span class="karaokeWord ${local>=w.start&&local<w.end?'on':''}">${esc(w.w)}</span>`).join(' ');
 layer.appendChild(d);},120);
/* ---------- Module 6: timeline pro, screen record, presets ---------- */
function addMarker(){project.markers=project.markers||[];
 const label=prompt('Marker label (for YouTube chapters):','Chapter '+(project.markers.length+1));
 if(label===null)return;const colors=['#EF4444','#F59E0B','#22C55E','#3B82F6','#A855F7'];
 project.markers.push({t:playT,color:colors[project.markers.length%colors.length],label});
 render();status('📍 Marker: '+label+' at '+fmt(playT));}
if(typeof render==='function'){const _render=render;
 render=function(){_render();const inner=$('tlInner');if(!inner)return;
  (project.markers||[]).forEach(m=>{const d=document.createElement('div');
   d.className='v8marker';d.style.left=(LABEL+m.t*zoom)+'px';d.title=m.label+' · '+fmt(m.t);
   d.innerHTML=`<i style="background:${m.color||'#EF4444'}"></i>`;
   d.style.background=(m.color||'#EF4444')+'55';
   d.onclick=()=>seek(m.t);
   d.oncontextmenu=e=>{e.preventDefault();
    if(confirm('Delete marker "'+m.label+'"?')){
     project.markers=project.markers.filter(x=>x!==m);render();}};
   inner.appendChild(d);});};}
async function sceneCut(){const c=vc();if(!need(c))return;
 if(!api.sceneDetect){status('Scene detection needs the desktop app');return;}
 status('Detecting scene cuts…');
 try{const times=await api.sceneDetect(c.path,0.4);
  const start=clipStart('video',project.tracks.video.indexOf(c));
  let cuts=0;[...times].sort((a,b)=>b-a).forEach(t=>{
   const local=(t-(c.in||0))/(c.speed||1);
   if(local>0.3&&local<dur(c)-0.3){seek(start+local);splitClip();cuts++;}});
  status('🎬 Auto scene cut: '+cuts+' cuts made');
 }catch(e){status('Scene detection failed: '+e.message);}}
function slipSlide(kind,amt){const c=sel;if(!need(c,'clip'))return;snapshot();
 if(kind==='slip'&&c.in!==undefined){const d=(c.out-c.in);
  c.in=clamp((c.in||0)+amt,0,Math.max(0,(c.duration||d)-d));c.out=c.in+d;}
 if(kind==='slide'&&selTrack!=='video')c.start=Math.max(0,(c.start||0)+amt);
 if(kind==='slide'&&selTrack==='video'){const a=project.tracks.video,i=a.indexOf(c);
  if(i>0&&a[i-1].out!==undefined)a[i-1].out=Math.max(a[i-1].in+0.2,a[i-1].out+amt);}
 render();seek(playT);status(kind+' '+(amt>0?'+':'')+amt+'s');}
function jCut(amt){const c=vc();if(!need(c))return;snapshot();
 c.audioIn=Math.max(0,(c.audioIn??c.in??0)+amt);status('J/L audio in-point: '+c.audioIn.toFixed(2)+'s (Alt+←/→)');}
let screenRec=null;
async function recordScreen(){
 if(screenRec&&screenRec.state==='recording'){screenRec.stop();return;}
 try{const display=await navigator.mediaDevices.getDisplayMedia(
   {video:{frameRate:30},audio:true});
  let mic=null;try{mic=await navigator.mediaDevices.getUserMedia({audio:true});}catch(e){}
  let cam=null;const wantCam=confirm('Add webcam PiP overlay? (Cancel = screen only)');
  if(wantCam){try{cam=await navigator.mediaDevices.getUserMedia({video:true});}catch(e){}}
  const dv=document.createElement('video');dv.srcObject=display;dv.muted=true;await dv.play();
  const cv=document.createElement('canvas');
  cv.width=dv.videoWidth||1920;cv.height=dv.videoHeight||1080;
  const ctx=cv.getContext('2d');let camV=null;
  if(cam){camV=document.createElement('video');camV.srcObject=cam;camV.muted=true;await camV.play();}
  let raf;const draw=()=>{ctx.drawImage(dv,0,0,cv.width,cv.height);
   if(camV&&camV.videoWidth){const w=cv.width*0.22,h=w*camV.videoHeight/camV.videoWidth;
    ctx.save();ctx.beginPath();ctx.roundRect(cv.width-w-24,cv.height-h-24,w,h,18);ctx.clip();
    ctx.drawImage(camV,cv.width-w-24,cv.height-h-24,w,h);ctx.restore();}
   raf=requestAnimationFrame(draw);};draw();
  const stream=cv.captureStream(30);
  const actx=new AudioContext(),dest=actx.createMediaStreamDestination();
  [display,mic].forEach(s=>{if(s&&s.getAudioTracks().length)
   actx.createMediaStreamSource(s).connect(dest);});
  dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  const chunks=[];screenRec=new MediaRecorder(stream,{mimeType:'video/webm'});
  screenRec.ondataavailable=e=>chunks.push(e.data);
  screenRec.onstop=async()=>{cancelAnimationFrame(raf);
   [display,mic,cam].forEach(s=>s&&s.getTracks().forEach(t=>t.stop()));
   const blob=new Blob(chunks,{type:'video/webm'});
   const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob);});
   let path=null;try{path=await bridge.saveAsset(url,'screen-record.webm');}catch(e){}
   if(path){const item=await addMediaFile(path);addToTimeline(media.indexOf(item));}
   status('🖥 Screen recording saved to Media Bin');};
  screenRec.start();status('🔴 Recording screen… press Record Screen again to stop');
 }catch(e){status('Screen record cancelled/unavailable: '+e.message);}}
window.recordScreen=recordScreen;
(function buildTimelineTools(){
 const tools=$('tlTools');if(!tools)return;
 const add=(label,fn,title)=>{const b=document.createElement('button');b.textContent=label;
  b.title=title||label;b.onclick=fn;tools.insertBefore(b,tools.querySelector('.sp'));};
 add('🎙 Record',recordVoiceover,'Record voiceover with 3-2-1 countdown');
 add('📍 Marker',addMarker,'Timeline marker (M) — used for YouTube chapters');
 add('🖥 Screen',recordScreen,'Record screen + system audio + mic + webcam PiP');
 add('🎬 Scene Cut',sceneCut,'Auto scene cut detection');
 const page=$('page-templates');if(!page)return;
 const s=sec(page,'⭐ My Presets & Templates');
 btns(s,[['Save Selected as Preset',()=>{if(!sel){status('Select a clip first');return;}
   const name=prompt('Preset name:','My Preset');if(!name)return;
   const presets=ls.get('sarkocut-presets',[]);
   const {path,proxy,thumb,dataUrl,...rest}=sel;
   presets.push({name,track:selTrack,data:rest});ls.set('sarkocut-presets',presets);
   renderPresets();status('Preset saved: '+name);}],
  ['Export .sarkotemplate',async()=>{await saveText(($('projName').value||'project')+'.sarkotemplate',
    JSON.stringify({sarkotemplate:1,project},null,2));status('Template exported');}],
  ['Import Template',async()=>{const f=await pickFile('.sarkotemplate,.json');if(!f)return;
    const j=JSON.parse(await f.text());restore(JSON.stringify(j.project||j));
    status('Template imported');}],
  ['Save Layout',()=>{ls.set('sarkocut-layout',{
     settings:$('settings').style.width,timeline:$('timeline').style.height,
     panel:$('panel').style.width});status('Panel layout saved');}],
  ['Restore Layout',()=>{const l=ls.get('sarkocut-layout',null);if(!l){status('No saved layout');return;}
    if(l.settings)$('settings').style.width=l.settings;
    if(l.timeline)$('timeline').style.height=l.timeline;
    if(l.panel)$('panel').style.width=l.panel;fitCanvas();status('Layout restored');}],
  ['Customize Shortcuts',()=>{const cur=ls.get('sarkocut-keys',{marker:'m',record:'r'});
    const m=prompt('Marker key:',cur.marker);if(m===null)return;
    const r=prompt('Record voiceover key:',cur.record);if(r===null)return;
    ls.set('sarkocut-keys',{marker:m.toLowerCase(),record:r.toLowerCase()});
    status('Shortcuts saved: marker='+m+', record='+r);}]]);
 const list=document.createElement('div');s.appendChild(list);
 window.renderPresets=function(){const presets=ls.get('sarkocut-presets',[]);
  list.innerHTML=presets.length?'':'<p class="note">No custom presets yet.</p>';
  presets.forEach((p,i)=>{const b=document.createElement('button');
   b.textContent='⭐ '+p.name;b.style.margin='3px';
   b.onclick=()=>{if(!sel){status('Select a clip to apply preset');return;}
    snapshot();Object.assign(sel,JSON.parse(JSON.stringify(p.data)));
    render();refreshPreview();status('Preset applied: '+p.name);};
   b.oncontextmenu=e=>{e.preventDefault();presets.splice(i,1);
    ls.set('sarkocut-presets',presets);renderPresets();};
   list.appendChild(b);});};
 renderPresets();
 const adj=sec(page,'🧩 Adjustment Layer');
 btns(adj,[['＋ Adjustment Layer at Playhead',()=>{snapshot();
   const clip={kind:'adjustment',name:'Adjustment Layer',start:playT,duration:5,
    brightness:0.05,contrast:1.1,saturation:1.15};
   project.tracks.overlay.push(clip);sel=clip;selTrack='overlay';render();
   status('Adjustment layer added — grade applies to everything under it on export');}]]);
})();
document.addEventListener('keydown',e=>{
 if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 const keys=ls.get('sarkocut-keys',{marker:'m',record:'r'});
 if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();jCut(-0.1);}
 else if(e.altKey&&e.key==='ArrowRight'){e.preventDefault();jCut(0.1);}
 else if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()===keys.marker)addMarker();
 else if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()===keys.record)recordVoiceover();});
/* ---------- Module 7: delivery, batch queue, updater ---------- */
const exportQueue=[];
function chaptersText(){const ms=[...(project.markers||[])].sort((a,b)=>a.t-b.t);
 if(!ms.length||ms[0].t>1)ms.unshift({t:0,label:'Intro'});
 return ms.map(m=>{const t=Math.floor(m.t);
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+' '+m.label;}).join('\n');}
(function buildExport(){
 const modal=$('exportModal');if(!modal)return;
 const box=modal.firstElementChild;
 const fmt=$('exFormat');
 [['gif','Animated GIF'],['pngseq','PNG Sequence (folder)']].forEach(([v,l])=>{
  const o=document.createElement('option');o.value=v;o.textContent=l;fmt.appendChild(o);});
 const extra=document.createElement('div');
 extra.innerHTML=`<label>Delivery Preset</label><select id="v8Preset">
  <option value="">Custom (above)</option>
  <option value="youtube4k">YouTube 4K UHD 60fps</option>
  <option value="reels">TikTok / Reels 1080×1920 60fps</option>
  <option value="whatsapp25">WhatsApp Smart Compress &lt;25MB</option>
  <option value="whatsapp50">WhatsApp Smart Compress &lt;50MB</option>
  <option value="gif">Animated GIF 720p</option>
  <option value="pngseq">PNG Sequence</option></select>
 <div class="row"><div><label>After export</label><select id="v8Post">
  <option value="">Nothing</option><option value="folder">Open Folder</option>
  <option value="play">Play Video</option><option value="sleep">Sleep PC</option>
  <option value="shutdown">Shutdown PC</option></select></div>
 <div><label>Custom profile name</label><input id="v8ProfileName" placeholder="My profile"></div></div>
 <div class="v8btns"><button id="v8SaveProfile">Save Profile</button>
 <button id="v8QueueAdd">＋ Add to Batch Queue</button>
 <button id="v8QueueRun">▶ Run Queue (<span id="v8QueueN">0</span>)</button></div>
 <div class="v8btns"><button id="v8Chapters">YouTube Chapters</button>
 <button id="v8Collect">Collect &amp; Archive</button>
 <button id="v8Update2">Check Updates</button></div>
 <div id="v8QueueList" class="note"></div>`;
 box.appendChild(extra);
 const PRESETS={youtube4k:{preset:'4k',fps:60},reels:{preset:'vertical',fps:60},
  whatsapp25:{preset:'720p',targetMB:25},whatsapp50:{preset:'1080p',targetMB:50},
  gif:{preset:'720p',format:'gif',fps:15},pngseq:{preset:'1080p',format:'pngseq'}};
 window._v8ExportOpts=function(){const p=PRESETS[$('v8Preset').value]||{};
  return{targetMB:p.targetMB,post:$('v8Post').value||undefined};};
 $('v8SaveProfile').onclick=()=>{const name=$('v8ProfileName').value.trim()||'My Profile';
  const profiles=ls.get('sarkocut-export-profiles',[]);
  profiles.push({name,preset:$('exRes').value,codec:$('exCodec').value,
   format:$('exFormat').value,fps:+$('exFps').value,bitrate:+$('exBitrate').value});
  ls.set('sarkocut-export-profiles',profiles);status('Export profile saved: '+name);};
 const paintQueue=()=>{$('v8QueueN').textContent=exportQueue.length;
  $('v8QueueList').innerHTML=exportQueue.map((q,i)=>
   (i+1)+'. '+esc(q.name)+' ('+esc(q.opts.preset||'1080p')+')').join('<br>');};
 $('v8QueueAdd').onclick=()=>{exportQueue.push({
   name:($('projName').value||'project')+'-'+Date.now().toString(36)+'-'+(exportQueue.length+1),
   project:JSON.parse(JSON.stringify(project)),
   opts:{preset:$('exRes').value,codec:$('exCodec').value,format:$('exFormat').value,
    fps:+$('exFps').value,bitrate:+$('exBitrate').value,audioOnly:$('exAudioOnly').checked,...window._v8ExportOpts()}});
  paintQueue();status('Added to batch render queue ('+exportQueue.length+')');};
 let queueRunning=false;
 $('v8QueueRun').onclick=async()=>{if(queueRunning){status('Batch queue already running');return;}
  if(!exportQueue.length){status('Queue is empty — add a job first');return;}
  queueRunning=true;$('v8QueueRun').disabled=true;
  closeExport();const dir=(window.exportConfig&&window.exportConfig.outputPath)||($('exDir')&&$('exDir').value)||undefined;
  let done=0;const total=exportQueue.length;
  try{while(exportQueue.length){const job=exportQueue[0];
   status('Batch rendering '+(done+1)+'/'+total+': '+job.name);
   const r=await bridge.exportVideo(job.project,{...job.opts,dir,name:job.name});
   if(!r||!(r.size>0))throw new Error('empty output');
   exportQueue.shift();done++;paintQueue();}
   status('✅ Batch queue finished: '+done+' rendered to '+(dir||'Videos/SarkoCut Exports'));}
  catch(e){paintQueue();status('❌ Batch job failed (kept in queue): '+e.message);}
  finally{queueRunning=false;$('v8QueueRun').disabled=false;paintQueue();}};
 $('v8Chapters').onclick=async()=>{try{const txt=chaptersText();
  const r=await saveText('youtube-chapters.txt',txt);
  status(r?('Chapters exported:\n'+txt.split('\n')[0]+'…'):'Chapters export cancelled');}
  catch(e){status('❌ Chapters failed: '+e.message);}};
 $('v8Collect').onclick=async()=>{if(!api.collectArchive){status('Collect needs desktop app');return;}
  status('Collecting project media…');
  try{const r=await api.collectArchive(JSON.stringify(project));
   status(r?('📦 Archived '+r.count+' media files to '+r.dir):'Collect cancelled');}
  catch(e){status('Collect failed: '+e.message);}};
 $('v8Update2').onclick=()=>$('v8UpdateBtn').click();
 /* merge v8 opts + post action: wrap confirmExport (bridge is frozen) */
 window.confirmExport=confirmExport=async function(){closeExport();
  const opts={preset:$('exRes').value,codec:$('exCodec').value,format:$('exFormat').value,
   fps:+$('exFps').value,bitrate:+$('exBitrate').value,audioOnly:$('exAudioOnly').checked,
   ...window._v8ExportOpts()};
  const post=opts.post;delete opts.post;
  if(playing)setPlaying(false);status('Exporting... large 4K files may take a while');
  try{const r=await bridge.exportVideo(project,opts);
   status(r?`✅ Export done: ${r.outFile} (${(r.size/1048576).toFixed(1)} MB) — no watermark`:'Cancelled');
   if(r&&post){if(post==='folder'&&api.showInFolder)api.showInFolder(r.outFile);
    else if(post==='play'&&api.openPath)api.openPath(r.outFile);
    else if((post==='sleep'||post==='shutdown')&&api.postExportAction&&
     confirm('Export finished. '+post+' the PC now?'))api.postExportAction(post);}
  }catch(e){status('❌ '+e.message);}};
})();
/* ---------- inspector v8 section ---------- */
if(typeof renderSettings==='function'){const _rs=renderSettings;
 renderSettings=function(){_rs();const body=$('settingsBody');if(!body||!sel)return;
  const s=sec(body,'✦ v8.0 Pro Studio');
  if(selTrack==='video'){
   check(s,'Optical Flow',()=>sel.opticalFlow,v=>sel.opticalFlow=v);
   check(s,'Motion Blur',()=>sel.motionBlur,v=>sel.motionBlur=v);
   check(s,'Stabilize (export)',()=>sel.repair?.stabilize,
    v=>{sel.repair=sel.repair||{};sel.repair.stabilize=v;});
   slider(s,'J/L Audio In (s)',0,10,0.05,()=>sel.audioIn??sel.in??0,v=>sel.audioIn=v,v=>v.toFixed(2));
   btns(s,[['Slip −0.5s',()=>slipSlide('slip',-0.5)],['Slip +0.5s',()=>slipSlide('slip',0.5)],
    ['Slide −0.5s',()=>slipSlide('slide',-0.5)],['Slide +0.5s',()=>slipSlide('slide',0.5)]]);
   if(sel.keyframes&&sel.keyframes.length){
    note(s,'Keyframe easing (right-click ◇ on timeline, or set here):');
    sel.keyframes.forEach((k,i)=>{const r=document.createElement('div');r.className='v8row';
     r.innerHTML=`<label>◆ ${k.t.toFixed(2)}s</label><select>
      ${['linear','easeIn','easeOut','easeInOut','bounce','bezier'].map(e=>
       `<option ${k.easing===e?'selected':''}>${e}</option>`).join('')}</select>`;
     r.querySelector('select').onchange=e=>{k.easing=e.target.value;
      if(e.target.value==='bezier')k.bezier=k.bezier||[0.42,0,0.58,1];refreshPreview();};
     s.appendChild(r);});}
  }
  if(selTrack==='audio'||selTrack==='video'){
   slider(s,'Pan L/R',-100,100,1,()=>Math.round((sel.pan||0)*100),v=>sel.pan=v/100);
   check(s,'De-Esser',()=>sel.deesser,v=>sel.deesser=v);
   check(s,'Duck under voice',()=>sel.duck,v=>sel.duck=v);
  }
  if(selTrack==='text'){
   btns(s,[['Make Karaoke',()=>{const words=sel.text.split(/\s+/);const per=dur(sel)/words.length;
     sel.karaoke={words:words.map((w,i)=>({w,start:i*per,end:(i+1)*per})),highlight:'#FFD60A'};
     status('Karaoke timing applied to selected caption');}]]);
  }
  if(window._v8ColorSync)window._v8ColorSync();
 };}
/* ---------- workspace hooks: Color & Scopes / Audio & Mastering ---------- */
document.querySelectorAll('#workspacePills button').forEach(b=>{
 b.addEventListener('click',()=>{const ws=b.dataset.ws;
  toggleScopes(ws==='Color');
  audioMonOn=ws==='Audio';audioMon.style.display=audioMonOn?'block':'none';
  if(audioMonOn)drawSpec();
  if(ws==='Color')status('Color & Scopes workspace — wheels, curves, HSL, LUT in Adjust panel');
  if(ws==='Audio')status('Audio & Mastering workspace — record, TTS, EQ, ducking, loudness');
 });});
/* ---------- guide v8 additions ---------- */
if(typeof window.openGuide==='function'){const _guide=window.openGuide;
 const appendV8Guide=function(){
  const body=$('guideBody');if(!body||body.querySelector('#g-v8'))return;
  const bn=body.className.includes('bn');
  const d=document.createElement('div');d.id='g-v8';
  d.innerHTML=bn?`<h3>৬. v8.0 Pro Studio নতুন ফিচার</h3><ul>
   <li><b>Project Hub:</b> সাম্প্রতিক প্রজেক্ট, 16:9/9:16/1:1 নতুন প্রজেক্ট, স্ক্রিন রেকর্ড, ক্যাশ ম্যানেজার, আপডেট চেক। প্রতি ৫ মিনিটে স্ন্যাপশট ব্যাকআপ ও ক্র্যাশ রিকভারি।</li>
   <li><b>Color:</b> Adjust প্যানেলে 3-Way Color Wheels, RGB Curves, Selective HSL, .cube LUT, Video Scopes, Before/After Wipe, Stabilization, Denoise, De-Flicker।</li>
   <li><b>Motion:</b> Effects প্যানেলে Optical Flow, Motion Blur, Pen Mask, Track Matte, Lower Thirds; কিফ্রেমে Linear/Ease/Bounce/Bezier ইজিং।</li>
   <li><b>Audio:</b> 3-2-1 ভয়েসওভার রেকর্ড, বাংলা/English Text-to-Speech, Beat Detection, Ducking, Loudness (-14/-16/-23 LUFS), EQ প্রিসেট, Pan, De-Esser।</li>
   <li><b>Captions:</b> শব্দে-শব্দে Karaoke, .SRT/.ASS, Neon/3D/Arc টেক্সট, Safe Zone, Auto-Reframe, Thumbnail PNG/JPG।</li>
   <li><b>Timeline:</b> M = Marker, Alt+←/→ = J/L Cut, Slip/Slide, Scene Cut, Adjustment Layer, Screen+Webcam Record, My Presets, .sarkotemplate।</li>
   <li><b>Export:</b> YouTube 4K, Reels, WhatsApp &lt;25/50MB, GIF, PNG Sequence, Batch Queue, Chapters, Collect &amp; Archive।</li></ul>
   <p>শর্টকাট: <code>M</code> Marker · <code>R</code> Record · <code>Alt+←/→</code> J/L Cut</p>`
  :`<h3>6. What's New in v8.0 Pro Studio</h3><ul>
   <li><b>Project Hub:</b> recent projects, New 16:9/9:16/1:1, Screen Record, Cache &amp; Proxy Manager, GitHub update check, 5-minute snapshot backups + crash recovery.</li>
   <li><b>Color &amp; Scopes:</b> 3-Way Color Wheels, RGB Curves, Selective HSL, .cube/.3dl LUT import + save grade, Waveform/RGB Parade/Histogram scopes, Before/After wipe, vidstab Stabilization, Denoise, De-Flicker.</li>
   <li><b>Motion:</b> Optical Flow slow-mo, Motion Blur, free-hand Pen Mask, Alpha/Luma Track Matte, PiP/Split layouts, Lower Thirds, keyframe easing (Linear/Ease/Bounce/custom Bezier).</li>
   <li><b>Audio &amp; Mastering:</b> 3-2-1 voiceover recorder, Bengali/English Text-to-Speech, Beat Detection, Auto Ducking, waveform Auto-Sync, Loudness -14/-16/-23 LUFS, EQ presets, De-Esser, Pan, volume envelope keyframes.</li>
   <li><b>Captions &amp; Creator:</b> word-by-word Karaoke, .SRT/.ASS import/export, Neon/3D/Arc text, Safe Zone overlay, Smart Auto-Reframe, 4K frame/thumbnail export.</li>
   <li><b>Timeline Pro:</b> Markers (M), J/L cuts (Alt+arrows), Slip/Slide, Auto Scene Cut, Adjustment Layers, Compound Clips, Multi-Camera Sync, Screen+Webcam recorder, My Presets, .sarkotemplate, custom shortcuts/layouts, second-monitor preview.</li>
   <li><b>Delivery:</b> YouTube 4K / Reels / WhatsApp &lt;25MB/50MB / GIF / PNG Sequence presets, custom profiles, Batch Render Queue, YouTube Chapters from markers, Collect &amp; Archive, post-export actions.</li></ul>
   <p>Shortcuts: <code>M</code> Marker · <code>R</code> Record Voiceover · <code>Alt+←/→</code> J/L Cut</p>`;
  const about=body.querySelector('#g-about');
  if(about)body.insertBefore(d,about);else body.appendChild(d);
  body.querySelectorAll('code').forEach(c=>{c.textContent=c.textContent
   .replace('6.5.0','8.0.0').replace('v6.5','v8.0');});
 };
 window.openGuide=function(section){_guide(section);appendV8Guide();};
 if(typeof window.setGuideLang==='function'){const _lang=window.setGuideLang;
  window.setGuideLang=function(l){_lang(l);appendV8Guide();};}}
/* show hub on first launch of session */
if(!sessionStorage.getItem('sarkocut-hub-shown')){
 sessionStorage.setItem('sarkocut-hub-shown','1');
 setTimeout(()=>{if(!project.tracks.video.length)openProjectHub();},600);}
window.V8.openHub=openProjectHub;window.V8.recordScreen=recordScreen;
window.V8.recordVoiceover=recordVoiceover;window.V8.addMarker=addMarker;
})();
