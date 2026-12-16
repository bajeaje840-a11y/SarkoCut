/* SarkoCut v8.1 — AI API Connections Manager, Voice BYOK, AI Video Studio.
   Developed by WOALID. Original green/teal logo unchanged. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const api=window.api||{};
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PRESETS={voice:{cartesia:{label:'Cartesia AI',baseUrl:'https://api.cartesia.ai/tts/bytes',model:'sonic-multilingual',headers:{'X-Cartesia-Version':'2024-06-10'}},
 elevenlabs:{label:'ElevenLabs',baseUrl:'https://api.elevenlabs.io/v1/text-to-speech',model:'eleven_multilingual_v2',headers:{}},
 openai:{label:'OpenAI',baseUrl:'https://api.openai.com/v1/audio/speech',model:'gpt-4o-mini-tts',headers:{}},
 custom:{label:'Custom API',baseUrl:'',model:'',headers:{}}},
 video:{google:{label:'Google AI Studio / Gemini Veo',baseUrl:'https://generativelanguage.googleapis.com',model:'veo-2.0-generate-001',headers:{}},
 kling:{label:'Kling AI',baseUrl:'https://api.klingai.com/v1/videos/text2video',model:'kling-v1-6',headers:{}},
 runway:{label:'Runway Gen-3',baseUrl:'https://api.dev.runwayml.com/v1/text_to_video',model:'gen3a_turbo',headers:{'X-Runway-Version':'2024-11-06'}},
 luma:{label:'Luma Dream Machine',baseUrl:'https://api.lumalabs.ai/dream-machine/v1/generations',model:'ray-2',headers:{}},
 custom:{label:'Custom API',baseUrl:'',model:'',headers:{}}}};
const LANGS=[['bn-BD','Bengali / বাংলা (bn-BD)'],['hi','Hindi (hi)'],['ur','Urdu (ur)'],['ja','Japanese (ja)'],
 ['ko','Korean (ko)'],['ar','Arabic (ar)'],['zh','Mandarin (zh)'],['ta','Tamil (ta)'],['te','Telugu (te)'],
 ['mr','Marathi (mr)'],['id','Indonesian (id)'],['ms','Malay (ms)'],['th','Thai (th)'],['vi','Vietnamese (vi)'],
 ['tr','Turkish (tr)'],['fa','Persian (fa)'],['ne','Nepali (ne)'],['si','Sinhala (si)'],
 ['bn-IN','Bengali / বাংলা (bn-IN)'],['en-US','English (en-US)'],['en-GB','English (en-GB)'],['en-IN','English (en-IN)']];
const VOICES={cartesia:[['','Sonic-Multilingual (Male 1 - Deep Bengali)'],['','Sonic-Multilingual (Female 1 - Warm)']],
 elevenlabs:[['21m00Tcm4TlvDq8ikWAM','Rachel (ElevenLabs)'],['EXAVITQu4vr4xnSDxMaL','Bella (ElevenLabs)'],['ErXwobaYiN019PkySvjV','Antoni (ElevenLabs)']],
 openai:[['alloy','Alloy'],['ash','Ash'],['ballad','Ballad'],['coral','Coral'],['echo','Echo'],['fable','Fable'],['nova','Nova'],['onyx','Onyx'],['sage','Sage'],['shimmer','Shimmer']],
 custom:[['default','Default voice']]};
const st=document.createElement('style');st.textContent=`
.aiModal{position:fixed;inset:0;background:rgba(4,6,9,.8);z-index:120;display:none;align-items:center;justify-content:center}
.aiCard{background:#15181E;border:1px solid #262B36;border-radius:14px;width:min(620px,94vw);max-height:94vh;overflow:auto;padding:18px;color:#F1F5F9;box-shadow:0 24px 70px #000c}
.aiCard h2{margin:0;font-size:16px;letter-spacing:.03em}
.aiTabs{display:flex;gap:6px;background:#0D0F12;border:1px solid #262B36;border-radius:9px;padding:4px;margin:14px 0}
.aiTabs button{flex:1;background:none;border:none;color:#94A3B8;padding:8px;border-radius:6px;font-size:12.5px;cursor:pointer}
.aiTabs button.on{background:#14B8D4;color:#04222b;font-weight:700}
.aiCard label{display:block;font-size:11.5px;color:#94A3B8;margin:11px 0 4px}
.aiCard input,.aiCard select,.aiCard textarea{width:100%;box-sizing:border-box;background:#1D2129;border:1px solid #2E3442;color:#F1F5F9;border-radius:7px;padding:8px 10px;font-size:12.5px}
.aiKeyRow{display:flex;gap:6px}.aiKeyRow input{flex:1}.aiKeyRow button{flex:none}
.aiFoot{display:flex;gap:8px;align-items:center;margin-top:16px;flex-wrap:wrap}
.aiBadge{font-size:11.5px;padding:5px 10px;border-radius:20px;background:#1D2129;color:#94A3B8}
.aiBadge.ok{background:#0c2b1d;color:#4ADE80}.aiBadge.bad{background:#2b0f14;color:#FCA5A5}
.aiPrimary{background:#14B8D4!important;color:#04222b!important;font-weight:700;border:none;padding:9px 16px;border-radius:8px;cursor:pointer}
.aiSec{margin-top:14px;border-top:1px solid #262B36;padding-top:10px}
.aiSec h4{margin:2px 0 8px;font-size:12.5px;color:#F1F5F9}
.aiSec label{display:block;font-size:11px;color:#94A3B8;margin:9px 0 3px}
.aiSec input,.aiSec select,.aiSec textarea{width:100%;box-sizing:border-box;background:#1D2129;border:1px solid #2E3442;color:#F1F5F9;border-radius:7px;padding:7px 9px;font-size:12.5px}
.aiSeg{display:flex;gap:5px;flex-wrap:wrap}.aiSeg button{flex:1;background:#1D2129;border:1px solid #2E3442;color:#CBD5E1;padding:7px 4px;border-radius:7px;font-size:12px;cursor:pointer}
.aiSeg button.on{background:#14B8D4;color:#04222b;font-weight:700;border-color:#14B8D4}
.aiSlider{display:flex;gap:8px;align-items:center}.aiSlider input{flex:1}.aiSlider span{min-width:52px;text-align:right;font-size:11.5px;color:#CBD5E1;font-variant-numeric:tabular-nums}
.aiJob{background:#1D2129;border:1px solid #262B36;border-radius:8px;padding:8px;margin:6px 0;font-size:11.5px}
.aiBar{height:5px;background:#0D0F12;border-radius:3px;margin-top:6px;overflow:hidden}.aiBar i{display:block;height:100%;background:#14B8D4;transition:width .5s}
.aiCount{text-align:right;font-size:10.5px;color:#64748B}`;
document.head.appendChild(st);

/* ---------- state ---------- */
let store={profiles:[],active:{voice:null,video:null}};
async function loadProfiles(){if(api.aiProfilesList){try{store=await api.aiProfilesList();}catch(e){}}
 refreshProfileSelectors();return store;}
function profilesOf(kind){return store.profiles.filter(p=>p.kind===kind);}
function activeProfile(kind){return store.profiles.find(p=>p.id===store.active[kind])||profilesOf(kind)[0]||null;}
function profileOptions(kind,selId){const list=profilesOf(kind);
 if(!list.length)return '<option value="">No profile saved — open AI API Keys</option>';
 return list.map(p=>`<option value="${p.id}" ${p.id===selId?'selected':''}>${esc(p.name)}${p.id===store.active[kind]?' (Active)':''}${p.hasKey?'':' — no key'}</option>`).join('');}

/* ---------- modal ---------- */
const modal=document.createElement('div');modal.className='aiModal';modal.id='aiApiModal';
modal.innerHTML=`<div class="aiCard" role="dialog" aria-label="AI API Connections Manager">
 <div style="display:flex;align-items:center;gap:10px"><span style="font-size:18px">🔑</span>
 <h2 style="flex:1">AI API CONNECTIONS MANAGER</h2><button id="aiClose">✕</button></div>
 <div class="aiTabs"><button id="aiTabVoice">🎙 Voice / TTS APIs</button>
 <button id="aiTabVideo">🎬 Video Gen APIs</button></div>
 <label>Selected Profile</label>
 <div style="display:flex;gap:6px"><select id="aiProfileSel" style="flex:1"></select>
 <button id="aiNew" title="New profile">＋ New</button>
 <button id="aiDup" title="Duplicate profile">⧉</button>
 <button id="aiDel" title="Delete profile">🗑</button></div>
 <label>Profile Name</label><input id="aiName" placeholder="e.g. Cartesia AI (Primary)">
 <label>Provider</label><select id="aiProvider"></select>
 <label>API Key <span id="aiKeyState" style="color:#64748B"></span></label>
 <div class="aiKeyRow"><input id="aiKey" type="password" placeholder="Paste your API key (BYOK) — stored encrypted on this PC only" autocomplete="off">
 <button id="aiEye" title="Show / hide key">👁</button><button id="aiPaste">📋 Paste</button></div>
 <label>Base URL</label><input id="aiBase" placeholder="https://…">
 <label>Model ID</label>
 <div style="display:flex;gap:6px"><input id="aiModel" style="flex:1" placeholder="model id">
 <button id="aiFetchModels" title="Fetch models / voices from provider">⟳ Fetch</button></div>
 <div id="aiModelList"></div>
 <label id="aiJsonLabel">Custom Headers (JSON)</label>
 <textarea id="aiJson" rows="2" spellcheck="false"></textarea>
 <div id="aiJsonErr" style="color:#FCA5A5;font-size:11.5px;min-height:14px"></div>
 <div class="aiFoot"><button id="aiTest">⚡ Test Connection</button>
 <span class="aiBadge" id="aiStatus">Not tested</span><span style="flex:1"></span>
 <button id="aiCancel">Cancel</button><button class="aiPrimary" id="aiSave">Save Profile</button></div>
 <p class="note" style="margin-top:10px">Keys are encrypted with Windows secure storage (safeStorage) on this PC only,
 never included in project files or exports. SarkoCut sends requests only to the endpoint above.</p></div>`;
document.body.appendChild(modal);
let kind='voice',editingId=null;
function setBadge(text,cls){const b=$('aiStatus');b.textContent=text;b.className='aiBadge '+(cls||'');}
function parseJsonField(){const raw=$('aiJson').value.trim();if(!raw)return{ok:true,value:{}};
 try{const v=JSON.parse(raw);if(typeof v!=='object'||Array.isArray(v))throw new Error('must be a JSON object');
  return{ok:true,value:v};}catch(e){return{ok:false,error:e.message};}}
function fillProviderOptions(){ $('aiProvider').innerHTML=Object.entries(PRESETS[kind])
 .map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('');}
function fillProfile(p){editingId=p?p.id:null;
 $('aiName').value=p?p.name:'';$('aiProvider').value=p?p.provider:Object.keys(PRESETS[kind])[0];
 const preset=PRESETS[kind][$('aiProvider').value];
 $('aiBase').value=p?p.baseUrl:preset.baseUrl;$('aiModel').value=p?p.model:preset.model;
 $('aiKey').value='';$('aiKey').type='password';
 $('aiKeyState').textContent=p&&p.hasKey?'(saved key on this PC — leave blank to keep it)':'(no key saved yet)';
 const jsonObj=p?(kind==='voice'?(p.headers||{}):(p.params||{})):preset.headers;
 $('aiJson').value=Object.keys(jsonObj||{}).length?JSON.stringify(jsonObj):'';
 $('aiJsonLabel').textContent=kind==='voice'?'Custom Headers (JSON)':'Custom JSON / Parameters';
 $('aiJsonErr').textContent='';$('aiModelList').innerHTML='';setBadge('Not tested','');}
function refreshModal(){fillProviderOptions();
 const list=profilesOf(kind);const sel=$('aiProfileSel');
 sel.innerHTML=list.length?list.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join(''):
  '<option value="">— new profile —</option>';
 const cur=activeProfile(kind);
 if(cur){sel.value=cur.id;fillProfile(cur);}else fillProfile(null);
 $('aiTabVoice').classList.toggle('on',kind==='voice');
 $('aiTabVideo').classList.toggle('on',kind==='video');}
window.openAiApiManager=async function(k){kind=k||'voice';await loadProfiles();
 modal.style.display='flex';refreshModal();};
function closeModal(){modal.style.display='none';}
$('aiClose').onclick=closeModal;$('aiCancel').onclick=closeModal;
modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
$('aiTabVoice').onclick=()=>{kind='voice';refreshModal();};
$('aiTabVideo').onclick=()=>{kind='video';refreshModal();};
$('aiProfileSel').onchange=e=>{const p=store.profiles.find(x=>x.id===e.target.value);fillProfile(p||null);};
$('aiProvider').onchange=e=>{const preset=PRESETS[kind][e.target.value];if(!preset)return;
 $('aiBase').value=preset.baseUrl;$('aiModel').value=preset.model;
 if(kind==='voice')$('aiJson').value=Object.keys(preset.headers).length?JSON.stringify(preset.headers):'';
 if(!$('aiName').value)$('aiName').value=preset.label;};
$('aiNew').onclick=()=>{fillProfile(null);$('aiProfileSel').value='';$('aiName').focus();};
$('aiDup').onclick=async()=>{const p=store.profiles.find(x=>x.id===editingId);
 if(!p){status('Select a saved profile to duplicate');return;}
 if(!api.aiProfilesSave){status('Desktop app needed to save profiles');return;}
 store=await api.aiProfilesSave({kind,name:p.name+' (copy)',provider:p.provider,baseUrl:p.baseUrl,
  model:p.model,headers:p.headers,params:p.params});
 refreshModal();refreshProfileSelectors();status('Profile duplicated (key not copied — paste it again)');};
$('aiDel').onclick=async()=>{if(!editingId){status('Nothing saved to delete');return;}
 if(!confirm('Delete this API profile and its saved key from this PC?'))return;
 store=await api.aiProfilesDelete(editingId);refreshModal();refreshProfileSelectors();
 status('API profile deleted');};
$('aiEye').onclick=()=>{const i=$('aiKey');i.type=i.type==='password'?'text':'password';};
$('aiPaste').onclick=async()=>{try{$('aiKey').value=await navigator.clipboard.readText();
 status('API key pasted');}catch(e){$('aiKey').focus();
 status('Clipboard blocked — press Ctrl+V in the API Key field');}};
function collectProfile(){const j=parseJsonField();
 if(!j.ok){$('aiJsonErr').textContent='JSON error: '+j.error;return null;}
 $('aiJsonErr').textContent='';
 const base=$('aiBase').value.trim();
 if(base){try{new URL(base);}catch(e){setBadge('Base URL is not a valid URL','bad');return null;}}
 return{id:editingId||undefined,kind,name:$('aiName').value.trim()||PRESETS[kind][$('aiProvider').value].label,
  provider:$('aiProvider').value,baseUrl:base,model:$('aiModel').value.trim(),
  headers:kind==='voice'?j.value:(activeProfile(kind)?.headers||{}),
  params:kind==='video'?j.value:{},
  apiKey:$('aiKey').value.trim()||undefined,makeActive:true};}
$('aiSave').onclick=async()=>{const p=collectProfile();if(!p)return;
 if(!api.aiProfilesSave){setBadge('Desktop app needed to save keys securely','bad');return;}
 try{store=await api.aiProfilesSave(p);refreshModal();refreshProfileSelectors();
  setBadge('Saved ✓ (encrypted on this PC)','ok');status('AI API profile saved: '+p.name);}
 catch(e){setBadge('Save failed: '+e.message,'bad');}};
$('aiTest').onclick=async()=>{const p=collectProfile();if(!p)return;
 if(!api.aiTest){setBadge('Desktop app needed for connection test','bad');return;}
 setBadge('Testing…','');
 try{const r=await api.aiTest(p);setBadge(r.message,r.ok?'ok':'bad');}
 catch(e){setBadge('Test failed: '+e.message,'bad');}};
$('aiFetchModels').onclick=async()=>{if(!editingId){setBadge('Save the profile first, then fetch models','bad');return;}
 if(!api.aiModels)return;setBadge('Fetching…','');
 try{const items=await api.aiModels(kind,editingId);
  $('aiModelList').innerHTML=items.length?'<label>Available ('+items.length+') — click to use</label>'+
   '<div style="display:flex;flex-wrap:wrap;gap:4px;max-height:110px;overflow:auto">'+
   items.map(m=>`<button data-model="${esc(m.id)}" style="font-size:11px">${esc(m.name||m.id)}</button>`).join('')+'</div>':
   '<p class="note">Provider returned no models/voices.</p>';
  $('aiModelList').querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{$('aiModel').value=b.dataset.model;});
  setBadge('Fetched '+items.length+' models/voices','ok');}
 catch(e){setBadge(e.message,'bad');}};

/* ---------- top bar + Tools menu buttons ---------- */
(function(){const hr=document.querySelector('.headRight');
 if(hr){const b=document.createElement('button');b.textContent='🔑 AI API Keys';b.id='aiApiKeysBtn';
  b.title='AI API Connections Manager (Voice / Video BYOK)';
  b.onclick=()=>openAiApiManager('voice');hr.insertBefore(b,hr.firstChild);}
 const tools=$('mTools');
 if(tools){const b=document.createElement('button');b.textContent='AI API Settings';
  b.onclick=()=>openAiApiManager('voice');tools.appendChild(b);
  const b2=document.createElement('button');b2.textContent='AI Video Studio';
  b2.onclick=()=>showPanel('aivideo');tools.appendChild(b2);}})();

/* ---------- Voice BYOK panel (top of Audio page) ---------- */
const audioPage=$('page-audio');
const voiceSec=document.createElement('div');voiceSec.className='aiSec';voiceSec.id='aiVoiceSec';
voiceSec.innerHTML=`<h4>🎙 AI TEXT-TO-SPEECH (BYOK)</h4>
 <label>Provider Profile</label>
 <div style="display:flex;gap:6px"><select id="aiVoiceProfile" style="flex:1"></select>
 <button id="aiVoiceKeys" title="Open AI API Connections Manager">🔑</button></div>
 <label>Language</label><select id="aiVoiceLang">${LANGS.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select>
 <label>Voice</label><select id="aiVoiceSel"></select>
 <div style="display:flex;gap:6px;margin-top:6px"><button id="aiVoicePreview" style="flex:1">▶ Play preview</button>
 <button id="aiVoiceFetch" style="flex:1">⟳ Fetch / Custom Voice ID</button></div>
 <input id="aiVoiceCustom" placeholder="Custom Voice ID (optional — overrides dropdown)" style="margin-top:6px">
 <label>Speed</label><div class="aiSlider"><input type="range" id="aiSpeed" min="0.5" max="2" step="0.05" value="1"><span id="aiSpeedVal">1.0x</span></div>
 <label>Pitch</label><div class="aiSlider"><input type="range" id="aiPitch" min="-12" max="12" step="0.5" value="0"><span id="aiPitchVal">0.0</span></div>
 <label>Emotion / Energy</label><select id="aiEmotion">
  <option>Neutral/Warm</option><option>Happy</option><option>Sad</option><option>Excited</option>
  <option>Calm</option><option>Serious</option><option>Whisper</option></select>
 <label>Stability</label><div class="aiSlider"><input type="range" id="aiStability" min="0" max="1" step="0.05" value="0.6"><span id="aiStabilityVal">0.60</span></div>
 <label>Text</label><textarea id="aiVoiceText" rows="4" maxlength="1000"
  placeholder="আপনার লেখা এখানে লিখুন… / Type narration text…"></textarea>
 <div class="aiCount" id="aiVoiceCount">0/1000</div>
 <label>Accent</label><select id="aiAccent"><option value="">Default</option>
  <option>Bangladeshi</option><option>West Bengal</option><option>Indian English</option>
  <option>American</option><option>British</option></select>
 <button class="aiPrimary" id="aiGenerateVoice" style="width:100%;margin-top:10px">⚡ Generate Voiceover → Timeline</button>
 <p class="note">Uses your own provider key (BYOK). No key yet? Tap 🔑 and add Cartesia / ElevenLabs / OpenAI / Custom.
 Offline fallback: the system-voice TTS below still works without a key.</p>`;
if(audioPage){const h=audioPage.querySelector('h3');
 if(h&&h.nextSibling)audioPage.insertBefore(voiceSec,h.nextSibling);else audioPage.prepend(voiceSec);}
function fillVoices(){const p=activeProfile('voice');
 const list=VOICES[p?p.provider:'custom']||VOICES.custom;
 $('aiVoiceSel').innerHTML=list.map(([v,n])=>`<option value="${esc(v)}">${esc(n)}</option>`).join('');}
$('aiVoiceKeys').onclick=()=>openAiApiManager('voice');
$('aiVoiceProfile').onchange=async e=>{if(api.aiProfilesActive&&e.target.value)
 store=await api.aiProfilesActive('voice',e.target.value);refreshProfileSelectors();};
$('aiVoiceText').oninput=e=>{$('aiVoiceCount').textContent=e.target.value.length+'/1000';};
[['aiSpeed','aiSpeedVal',v=>(+v).toFixed(2).replace(/0$/,'')+'x'],
 ['aiPitch','aiPitchVal',v=>(+v).toFixed(1)],
 ['aiStability','aiStabilityVal',v=>(+v).toFixed(2)]].forEach(([i,o,f])=>{
 $(i).oninput=e=>{$(o).textContent=f(e.target.value);};});
$('aiVoicePreview').onclick=()=>{const text=$('aiVoiceText').value.trim()||'আসসালামু আলাইকুম, SarkoCut-এ স্বাগতম।';
 try{const u=new SpeechSynthesisUtterance(text);u.lang=$('aiVoiceLang').value;
  u.rate=+$('aiSpeed').value;u.pitch=1+(+$('aiPitch').value)/24;
  const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith(u.lang.slice(0,2)));
  if(v)u.voice=v;speechSynthesis.cancel();speechSynthesis.speak(u);
  status('▶ Preview voice (system voice — generated file uses your AI provider)');}
 catch(e){status('Preview unavailable: '+e.message);}};
$('aiVoiceFetch').onclick=async()=>{const p=activeProfile('voice');
 if(!p){status('Save a Voice API profile first (🔑)');openAiApiManager('voice');return;}
 if(!api.aiModels){status('Desktop app needed');return;}
 status('Fetching voices from '+(PRESETS.voice[p.provider]?.label||p.provider)+'…');
 try{const items=await api.aiModels('voice',p.id);
  if(items.length){$('aiVoiceSel').innerHTML=items.map(m=>
   `<option value="${esc(m.id)}">${esc(m.name||m.id)}</option>`).join('');
   status('✅ '+items.length+' voices loaded');}
  else status('Provider returned no voices — paste a Custom Voice ID below');}
 catch(e){status('❌ '+e.message+' — you can paste a Custom Voice ID instead');}};
$('aiGenerateVoice').onclick=async()=>{const text=$('aiVoiceText').value.trim();
 if(!text){status('Write the narration text first');return;}
 const p=activeProfile('voice');
 if(!p||!p.hasKey){status('Add your Voice API key first (BYOK) — opening AI API Keys');
  openAiApiManager('voice');return;}
 if(!api.aiTts){status('AI voice generation needs the desktop app');return;}
 const btn=$('aiGenerateVoice');btn.disabled=true;btn.textContent='⏳ Generating voiceover…';
 try{const lang=$('aiVoiceLang').value;
  const r=await api.aiTts(p.id,{text,lang,
   langLabel:LANGS.find(l=>l[0]===lang)?.[1]||lang,
   voiceId:$('aiVoiceCustom').value.trim()||$('aiVoiceSel').value,
   speed:+$('aiSpeed').value,pitch:+$('aiPitch').value,
   emotion:$('aiEmotion').value,stability:+$('aiStability').value,
   accent:$('aiAccent').value});
  const item=await addMediaFile(r.path);addToTimeline(media.indexOf(item));
  status('✅ AI voiceover added to timeline at playhead ('+Math.round(r.bytes/1024)+' KB)');}
 catch(e){status('❌ Voice generation failed: '+e.message);}
 finally{btn.disabled=false;btn.textContent='⚡ Generate Voiceover → Timeline';}};

/* ---------- AI Video Studio panel ---------- */
const rail=$('rail');
if(rail){const b=document.createElement('button');b.className='railBtn';b.dataset.panel='aivideo';
 b.innerHTML='<span class="ic">🎬</span>AI Video';b.onclick=()=>showPanel('aivideo');rail.appendChild(b);}
const panel=$('panel');
const videoPage=document.createElement('div');videoPage.className='panelPage';videoPage.id='page-aivideo';
videoPage.innerHTML=`<h3>🎬 AI VIDEO STUDIO</h3>
 <div class="aiSeg" id="aiVidMode"><button data-mode="text" class="on">Text to Video</button>
 <button data-mode="image">Image to Video</button></div>
 <div class="aiSec" style="border:none;margin-top:6px;padding-top:0">
 <label>Provider</label>
 <div style="display:flex;gap:6px"><select id="aiVidProfile" style="flex:1"></select>
 <button id="aiVidKeys" title="Open AI API Connections Manager">🔑</button></div>
 <div id="aiVidImageRow" style="display:none"><label>Source Image</label>
 <select id="aiVidImage"></select>
 <button id="aiVidFrame" style="width:100%;margin-top:5px">Use Current Preview Frame</button></div>
 <label>Text prompt <button id="aiEnhance" style="float:right;font-size:11px">Enhance Prompt ✨</button></label>
 <textarea id="aiVidPrompt" rows="4" placeholder="A cinematic drone shot flying over Cox's Bazar sea beach during golden hour, smooth camera sweep, high dynamic range, 4K resolution"></textarea>
 <label>Negative Prompt</label>
 <input id="aiVidNegative" value="blurry, low quality, glitch, shaky camera">
 <label>Aspect Ratio</label><div class="aiSeg" id="aiVidAspect">
  ${['16:9','9:16','1:1','4:5','21:9'].map((a,i)=>`<button data-v="${a}" class="${i===0?'on':''}">${a}</button>`).join('')}</div>
 <label>Duration</label><div class="aiSeg" id="aiVidDur">
  ${[4,5,8,10].map(d=>`<button data-v="${d}" class="${d===5?'on':''}">${d}s</button>`).join('')}</div>
 <label>Resolution</label><div class="aiSeg" id="aiVidRes">
  ${['720p','1080p','4K'].map((r,i)=>`<button data-v="${r}" class="${i===1?'on':''}">${r}</button>`).join('')}</div>
 <label>Motion Strength</label>
 <div class="aiSlider"><input type="range" id="aiMotion" min="0" max="100" value="70"><span id="aiMotionVal">70%</span></div>
 <label>Camera Motion</label><select id="aiCamera">
  <option>Smooth Forward Pan</option><option>Static</option><option>Pan Left</option><option>Pan Right</option>
  <option>Tilt Up</option><option>Tilt Down</option><option>Zoom In</option><option>Zoom Out</option>
  <option>Orbit</option><option>Handheld</option><option>Drone Flyover</option></select>
 <label>Generation Queue (Async)</label><div id="aiQueue"><p class="note">No jobs yet. Editing stays smooth while clips render in the background.</p></div>
 <button class="aiPrimary" id="aiGenerateVideo" style="width:100%;margin-top:10px">🚀 Generate AI Video</button>
 <p class="note">Uses your own provider key (BYOK): Google Veo, Kling, Runway, Luma or Custom.
 Provider APIs differ — if a job fails, the exact provider error is shown in the queue.</p></div>`;
if(panel)panel.appendChild(videoPage);
let vidMode='text',frameImage=null;
function segValue(id){const b=$(id).querySelector('button.on');return b?b.dataset.v:null;}
['aiVidAspect','aiVidDur','aiVidRes'].forEach(id=>{
 $(id).querySelectorAll('button').forEach(b=>b.onclick=()=>{
  $(id).querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));});});
$('aiVidMode').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 vidMode=b.dataset.mode;
 $('aiVidMode').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
 $('aiVidImageRow').style.display=vidMode==='image'?'block':'none';
 if(vidMode==='image')refreshImageList();});
function refreshImageList(){const imgs=media.map((m,i)=>[m,i]).filter(([m])=>m.isImage);
 $('aiVidImage').innerHTML=(imgs.length?imgs.map(([m,i])=>
  `<option value="${i}">${esc(m.name)}</option>`).join(''):'<option value="">No image in Media Bin — import one or use current frame</option>')+
  (frameImage?'<option value="frame" selected>Current preview frame ✓</option>':'');}
$('aiVidFrame').onclick=()=>{const v=$('preview');
 if(!v||!v.videoWidth){status('Play a video first, then capture its frame');return;}
 const cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;
 cv.getContext('2d').drawImage(v,0,0);
 frameImage=cv.toDataURL('image/png');refreshImageList();
 status('📸 Current frame set as Image-to-Video source');};
$('aiVidKeys').onclick=()=>openAiApiManager('video');
$('aiVidProfile').onchange=async e=>{if(api.aiProfilesActive&&e.target.value)
 store=await api.aiProfilesActive('video',e.target.value);refreshProfileSelectors();};
$('aiMotion').oninput=e=>{$('aiMotionVal').textContent=e.target.value+'%';};
$('aiEnhance').onclick=()=>{const t=$('aiVidPrompt');const base=t.value.trim();
 if(!base){status('Write a short prompt first, then Enhance');return;}
 const adds=['cinematic lighting','smooth camera movement','high detail','natural colors',
  'sharp focus','professional color grading'];
 const missing=adds.filter(a=>!base.toLowerCase().includes(a.split(' ')[0]));
 t.value=base.replace(/[.\s]+$/,'')+(missing.length?', '+missing.slice(0,4).join(', '):'')+'.';
 status('✨ Prompt enhanced locally (no API call)');};
const queue=[];
function renderQueue(){const q=$('aiQueue');
 if(!queue.length){q.innerHTML='<p class="note">No jobs yet.</p>';return;}
 q.innerHTML=queue.map((j,i)=>`<div class="aiJob"><b>${esc(j.name)}</b> · ${esc(j.provider||'')}
  <div>${j.status==='completed'?'✓ Completed':j.status==='failed'?'❌ '+esc(j.error||'Failed'):
   j.status==='cancelled'?'Cancelled':'Rendering '+j.progress+'% (Est. '+Math.max(2,Math.round((100-j.progress)*0.6))+'s)'}</div>
  ${j.status==='rendering'?`<div class="aiBar"><i style="width:${j.progress}%"></i></div>
   <button data-cancel="${i}" style="margin-top:6px">✕ Cancel</button>`:''}
  ${j.status==='completed'&&j.path?`<button data-add="${i}" style="margin-top:6px">+ Add to Timeline</button>`:''}
  </div>`).join('');
 q.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{const j=queue[+b.dataset.cancel];
  j.status='cancelled';clearInterval(j.timer);
  if(api.aiVideoCancel)try{await api.aiVideoCancel(j.id);}catch(e){}
  renderQueue();status('Generation cancelled (provider may still finish server-side)');});
 q.querySelectorAll('[data-add]').forEach(b=>b.onclick=async()=>{const j=queue[+b.dataset.add];
  const item=await addMediaFile(j.path);addToTimeline(media.indexOf(item));
  status('✅ AI video added to timeline');});}
async function imagePayload(){if(vidMode!=='image')return{};
 const sel=$('aiVidImage').value;
 if(sel==='frame'&&frameImage)return{imageBase64:frameImage.split(',')[1],imageMime:'image/png'};
 const m=media[+sel];
 if(m&&m.path){try{const buf=await(await fetch(fileURL(m.path))).arrayBuffer();
   let bin='';const bytes=new Uint8Array(buf);
   for(let i=0;i<bytes.length;i+=32768)bin+=String.fromCharCode(...bytes.subarray(i,i+32768));
   return{imageBase64:btoa(bin),imageMime:/\.png$/i.test(m.path)?'image/png':'image/jpeg'};}
  catch(e){status('Could not read source image: '+e.message);}}
 return{};}
$('aiGenerateVideo').onclick=async()=>{const prompt=$('aiVidPrompt').value.trim();
 if(!prompt){status('Write a text prompt first');return;}
 const p=activeProfile('video');
 if(!p||!p.hasKey){status('Add your Video Gen API key first (BYOK) — opening AI API Keys');
  openAiApiManager('video');return;}
 if(!api.aiVideoStart){status('AI video generation needs the desktop app');return;}
 const btn=$('aiGenerateVideo');btn.disabled=true;btn.textContent='⏳ Starting generation…';
 try{const img=await imagePayload();
  const job=await api.aiVideoStart(p.id,{prompt,negative:$('aiVidNegative').value.trim(),
   aspect:segValue('aiVidAspect'),duration:+segValue('aiVidDur'),
   resolution:segValue('aiVidRes'),motion:+$('aiMotion').value/100,
   camera:$('aiCamera').value,...img});
  const entry={...job,name:'Clip_'+String(queue.length+1).padStart(2,'0')+'_'+
   prompt.split(/\s+/).slice(0,2).join('_').replace(/[^\w]/g,''),profileId:p.id};
  queue.unshift(entry);renderQueue();
  status('🚀 AI video generation started — keep editing, it renders in the background');
  entry.timer=setInterval(async()=>{try{const r=await api.aiVideoPoll(p.id,entry.id);
    Object.assign(entry,r);renderQueue();
    if(r.status!=='rendering'){clearInterval(entry.timer);
     status(r.status==='completed'?'✅ AI video ready — + Add to Timeline in the queue':
      '❌ AI video failed: '+(r.error||r.status));}}
   catch(e){clearInterval(entry.timer);entry.status='failed';entry.error=e.message;renderQueue();}},5000);}
 catch(e){status('❌ Video generation failed: '+e.message);}
 finally{btn.disabled=false;btn.textContent='🚀 Generate AI Video';}};

/* ---------- sync selectors ---------- */
function refreshProfileSelectors(){
 const vp=$('aiVoiceProfile'),dp=$('aiVidProfile');
 if(vp)vp.innerHTML=profileOptions('voice',store.active.voice);
 if(dp)dp.innerHTML=profileOptions('video',store.active.video);
 fillVoices();}
window.refreshAiProfiles=loadProfiles;
loadProfiles();

/* ---------- guide v8.1 additions ---------- */
if(typeof window.openGuide==='function'){const _guide=window.openGuide;
 const append=function(){const body=$('guideBody');if(!body||body.querySelector('#g-v81'))return;
  const bn=body.className.includes('bn');const d=document.createElement('div');d.id='g-v81';
  d.innerHTML=bn?`<h3>৭. AI API Keys (BYOK) — v8.1</h3><ul>
   <li><b>AI API Keys</b> বোতাম (উপরে) বা Tools → AI API Settings: Voice/TTS ও Video Gen — দুই ট্যাবে প্রোফাইল তৈরি, কপি, মুছুন। Cartesia, ElevenLabs, OpenAI, Google Veo, Kling, Runway, Luma বা Custom API প্রিসেট; Base URL ও Model ID নিজের মতো বদলানো যায়।</li>
   <li>API Key শুধু এই PC-তে Windows secure storage-এ এনক্রিপ্ট করে রাখা হয় — প্রজেক্ট ফাইল বা এক্সপোর্টে কখনো যায় না। <b>Test Connection</b> দিয়ে যাচাই করুন; Custom Headers/Parameters JSON ভুল হলে সেভ হবে না।</li>
   <li><b>AI Text-to-Speech:</b> Audio প্যানেলে বাংলা (bn-BD) সহ এশিয়ান ভাষা সবার উপরে, Voice/Custom Voice ID, Speed/Pitch/Emotion/Stability — Generate করলে ভয়েসওভার সরাসরি টাইমলাইনে বসে।</li>
   <li><b>AI Video Studio:</b> বাম রেলে 🎬 AI Video — Text/Image to Video, Enhance Prompt, Aspect/Duration/Resolution, ব্যাকগ্রাউন্ড Generation Queue, শেষ হলে + Add to Timeline।</li>
   <li>প্রতিটি প্রোভাইডারের API আলাদা; এরর হলে প্রোভাইডারের আসল বার্তা দেখানো হয়। কী না থাকলে অফলাইন সিস্টেম TTS আগের মতোই চলবে।</li></ul>`
  :`<h3>7. AI API Keys (BYOK) — v8.1</h3><ul>
   <li><b>AI API Keys</b> button (top bar) or Tools → AI API Settings opens the AI API Connections Manager: Voice/TTS and Video Gen tabs, profile create/duplicate/delete, presets for Cartesia, ElevenLabs, OpenAI, Google Veo, Kling, Runway, Luma and Custom API, with fully editable Base URL and Model ID.</li>
   <li>Keys are encrypted with Windows secure storage on this PC only — never in project files or exports. Use <b>Test Connection</b> to verify; invalid Custom Headers/Parameters JSON blocks saving.</li>
   <li><b>AI Text-to-Speech (BYOK)</b> in the Audio panel: Asian languages first (Bengali bn-BD on top), voice + Custom Voice ID, Speed/Pitch/Emotion/Stability, character counter — Generate drops the voiceover on the timeline at the playhead.</li>
   <li><b>AI Video Studio</b> (🎬 AI Video in the left rail): Text/Image to Video, Enhance Prompt, aspect/duration/resolution/motion/camera controls, async Generation Queue, then + Add to Timeline.</li>
   <li>Provider APIs differ; failures show the provider's real error. Without a key, the offline system-voice TTS still works.</li></ul>`;
  const about=body.querySelector('#g-about');
  if(about)body.insertBefore(d,about);else body.appendChild(d);};
 window.openGuide=function(section){_guide(section);append();};
 if(typeof window.setGuideLang==='function'){const _lang=window.setGuideLang;
  window.setGuideLang=function(l){_lang(l);append();};}}
document.title='SarkoCut v8.0 Pro Studio';
document.querySelectorAll('.brand b').forEach(b=>b.textContent='SarkoCut v8.0 Pro Studio');
window.V81={openAiApiManager,loadProfiles};
})();
