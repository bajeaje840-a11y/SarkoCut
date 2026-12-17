const {app,BrowserWindow}=require('electron');const path=require('path'),fs=require('fs');
app.setPath('userData',path.join(__dirname,'.userdata-redesign'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1920,height:1080,show:true,webPreferences:{preload:path.join(__dirname,'..','src','preload.js'),contextIsolation:true}});
 const errors=[];win.webContents.on('console-message',(e,l,m)=>{if(l>=2)errors.push(m)});
 await win.loadFile(path.join(__dirname,'..','src','index.html'));await sleep(2000);
 const info=await win.webContents.executeJavaScript(`(()=>{const h=document.getElementById('v8Hub');if(h)h.style.display='none';
  return [...document.querySelectorAll('#rail .railBtn')].map(b=>({panel:b.dataset.panel,label:b.textContent.trim(),svg:!!b.querySelector('.ic svg'),on:b.classList.contains('on'),h:b.getBoundingClientRect().height}))})()`);
 await sleep(500);
 const out=path.join(__dirname,'..','..','your_files');
 fs.writeFileSync(path.join(out,'sarkocut-rail-icons-1920.png'),(await win.webContents.capturePage()).toPNG());
 // crop rail closeup
 const img=await win.webContents.capturePage({x:0,y:70,width:360,height:820});
 fs.writeFileSync(path.join(out,'sarkocut-rail-icons-closeup.png'),img.toPNG());
 // click each panel works
 const clicks=await win.webContents.executeJavaScript(`(()=>{const r={};document.querySelectorAll('#rail .railBtn').forEach(b=>{b.click();r[b.dataset.panel]=b.classList.contains('on')});showPanel('media');return r})()`);
 console.log(JSON.stringify({info,clicks,errors},null,1));app.quit();
}).catch(e=>{console.error(e);app.exit(1)});
