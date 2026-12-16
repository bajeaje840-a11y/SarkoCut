'use strict';
/* SarkoCut AI API engine (BYOK) — Developed by WOALID.
   Real HTTP request shapes per provider; keys never leave this machine except
   to the endpoint the user configured. No key is ever written to exports. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');

const PRESETS={
 voice:{
  cartesia:{label:'Cartesia AI',baseUrl:'https://api.cartesia.ai/tts/bytes',model:'sonic-multilingual',
   headers:{'X-Cartesia-Version':'2024-06-10'},auth:'bearer'},
  elevenlabs:{label:'ElevenLabs',baseUrl:'https://api.elevenlabs.io/v1/text-to-speech',model:'eleven_multilingual_v2',
   headers:{},auth:'xi-api-key'},
  openai:{label:'OpenAI',baseUrl:'https://api.openai.com/v1/audio/speech',model:'gpt-4o-mini-tts',
   headers:{},auth:'bearer'},
  custom:{label:'Custom API',baseUrl:'',model:'',headers:{},auth:'bearer'}},
 video:{
  google:{label:'Google AI Studio / Gemini Veo',baseUrl:'https://generativelanguage.googleapis.com',
   model:'veo-2.0-generate-001',headers:{},auth:'goog-api-key'},
  kling:{label:'Kling AI',baseUrl:'https://api.klingai.com/v1/videos/text2video',model:'kling-v1-6',
   headers:{},auth:'bearer'},
  runway:{label:'Runway Gen-3',baseUrl:'https://api.dev.runwayml.com/v1/text_to_video',model:'gen3a_turbo',
   headers:{'X-Runway-Version':'2024-11-06'},auth:'bearer'},
  luma:{label:'Luma Dream Machine',baseUrl:'https://api.lumalabs.ai/dream-machine/v1/generations',model:'ray-2',
   headers:{},auth:'bearer'},
  custom:{label:'Custom API',baseUrl:'',model:'',headers:{},auth:'bearer'}}
};
const LANGS=[['bn-BD','Bengali / বাংলা (bn-BD)'],['hi','Hindi (hi)'],['ur','Urdu (ur)'],
 ['ja','Japanese (ja)'],['ko','Korean (ko)'],['ar','Arabic (ar)'],['zh','Mandarin (zh)'],
 ['ta','Tamil (ta)'],['te','Telugu (te)'],['mr','Marathi (mr)'],['id','Indonesian (id)'],
 ['ms','Malay (ms)'],['th','Thai (th)'],['vi','Vietnamese (vi)'],['tr','Turkish (tr)'],
 ['fa','Persian (fa)'],['ne','Nepali (ne)'],['si','Sinhala (si)'],['bn-IN','Bengali / বাংলা (bn-IN)'],
 ['en-US','English (en-US)'],['en-GB','English (en-GB)'],['en-IN','English (en-IN)']];
const VOICES={
 cartesia:[['','Sonic-Multilingual (Male 1 - Deep Bengali)'],['','Sonic-Multilingual (Female 1 - Warm)']],
 elevenlabs:[['21m00Tcm4TlvDq8ikWAM','Rachel (ElevenLabs)'],['EXAVITQu4vr4xnSDxMaL','Bella (ElevenLabs)'],
  ['ErXwobaYiN019PkySvjV','Antoni (ElevenLabs)']],
 openai:[['alloy','Alloy'],['ash','Ash'],['ballad','Ballad'],['coral','Coral'],['echo','Echo'],
  ['fable','Fable'],['nova','Nova'],['onyx','Onyx'],['sage','Sage'],['shimmer','Shimmer']],
 custom:[['default','Default voice']]};

/* ---------- profile store with encryption ---------- */
function obfuscate(s){const k='SarkoCut-WOALID-local';let o='';for(let i=0;i<s.length;i++)
 o+=String.fromCharCode(s.charCodeAt(i)^k.charCodeAt(i%k.length));return Buffer.from(o,'binary').toString('base64');}
function deobfuscate(s){const k='SarkoCut-WOALID-local';const raw=Buffer.from(s,'base64').toString('binary');
 let o='';for(let i=0;i<raw.length;i++)o+=String.fromCharCode(raw.charCodeAt(i)^k.charCodeAt(i%k.length));return o;}
class ProfileStore{
 constructor(file,encrypt,decrypt){this.file=file;this.encrypt=encrypt;this.decrypt=decrypt;this.data=null;}
 load(){if(this.data)return this.data;
  try{this.data=JSON.parse(fs.readFileSync(this.file,'utf8'));}catch(e){this.data=null;}
  if(!this.data||!Array.isArray(this.data.profiles))this.data={profiles:[],active:{voice:null,video:null}};
  return this.data;}
 persist(){fs.mkdirSync(path.dirname(this.file),{recursive:true});
  fs.writeFileSync(this.file,JSON.stringify(this.data,null,1));}
 encKey(key){if(!key)return{keyEnc:'',keyKind:'none'};
  if(this.encrypt){try{return{keyEnc:this.encrypt(key),keyKind:'safeStorage'};}catch(e){}}
  return{keyEnc:obfuscate(key),keyKind:'obfuscated'};}
 decKey(p){if(!p||!p.keyEnc)return'';
  if(p.keyKind==='safeStorage'&&this.decrypt){try{return this.decrypt(p.keyEnc);}catch(e){return'';}}
  try{return deobfuscate(p.keyEnc);}catch(e){return'';}}
 list(){const d=this.load();
  return{active:d.active,profiles:d.profiles.map(p=>({id:p.id,kind:p.kind,name:p.name,provider:p.provider,
   baseUrl:p.baseUrl,model:p.model,headers:p.headers||{},params:p.params||{},
   hasKey:!!p.keyEnc,keyKind:p.keyKind||'none',updatedAt:p.updatedAt}))};}
 get(id){return this.load().profiles.find(p=>p.id===id)||null;}
 save(p){const d=this.load();const now=Date.now();
  let rec=p.id?d.profiles.find(x=>x.id===p.id):null;
  if(!rec){rec={id:'ai-'+crypto.randomBytes(6).toString('hex'),createdAt:now};d.profiles.push(rec);}
  Object.assign(rec,{kind:p.kind,name:String(p.name||'Profile').slice(0,80),provider:p.provider,
   baseUrl:String(p.baseUrl||'').trim(),model:String(p.model||'').trim(),
   headers:p.headers||{},params:p.params||{},updatedAt:now});
  if(p.apiKey!==undefined&&p.apiKey!==null&&p.apiKey!=='')Object.assign(rec,this.encKey(String(p.apiKey)));
  if(p.clearKey)Object.assign(rec,{keyEnc:'',keyKind:'none'});
  if(p.makeActive||!d.active[p.kind])d.active[p.kind]=rec.id;
  this.persist();return this.list();}
 remove(id){const d=this.load();const rec=this.get(id);
  d.profiles=d.profiles.filter(p=>p.id!==id);
  if(rec&&d.active[rec.kind]===id){const next=d.profiles.find(p=>p.kind===rec.kind);
   d.active[rec.kind]=next?next.id:null;}
  this.persist();return this.list();}
 setActive(kind,id){const d=this.load();d.active[kind]=id;this.persist();return this.list();}
 resolve(kind,id){const d=this.load();
  const rec=(id&&this.get(id))||this.get(d.active[kind])||d.profiles.find(p=>p.kind===kind);
  if(!rec)throw new Error('No '+(kind==='voice'?'Voice / TTS':'Video Gen')+
   ' API profile saved yet. Open AI API Keys and add your provider key (BYOK).');
  return{...rec,apiKey:this.decKey(rec)};}
}

/* ---------- HTTP ---------- */
function authHeaders(profile){const h={...(profile.headers||{})};const key=profile.apiKey||'';
 const preset=(PRESETS[profile.kind]||{})[profile.provider]||{};
 const mode=preset.auth||'bearer';
 if(key){if(mode==='xi-api-key')h['xi-api-key']=key;
  else if(mode==='goog-api-key')h['x-goog-api-key']=key;
  else h['Authorization']='Bearer '+key;}
 return h;}
async function http(url,opts={},timeoutMs=60000){
 const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),timeoutMs);
 try{const r=await fetch(url,{...opts,signal:ctl.signal});
  const buf=Buffer.from(await r.arrayBuffer());
  return{status:r.status,ok:r.ok,headers:Object.fromEntries(r.headers.entries()),body:buf,
   text:()=>buf.toString('utf8'),json:()=>{try{return JSON.parse(buf.toString('utf8'))}catch(e){return null}}};
 }catch(e){if(e.name==='AbortError')throw new Error('Request timed out after '+(timeoutMs/1000)+'s: '+url);
  throw new Error('Network error reaching '+url+' — '+e.message);}
 finally{clearTimeout(t);}}
function diag(r){const j=r.json();const msg=(j&&(j.error&&(j.error.message||j.error)||j.message||j.detail))||
 r.text().slice(0,300);return 'HTTP '+r.status+(msg?': '+String(msg).slice(0,300):'');}
function joinUrl(base,pathPart){return String(base||'').replace(/\/+$/,'')+'/'+String(pathPart).replace(/^\/+/,'');}

/* ---------- test connection / models ---------- */
async function testConnection(profile){
 if(!profile.baseUrl)throw new Error('Base URL is empty. Choose a provider preset or paste your endpoint.');
 let u;try{u=new URL(profile.baseUrl);}catch(e){throw new Error('Base URL is not a valid URL: '+profile.baseUrl);}
 if(!profile.apiKey)return{ok:false,status:'no-key',
  message:'No API key saved for this profile yet — paste your key, then test again.'};
 const h=authHeaders(profile);let url=profile.baseUrl,method='GET';
 const origin=u.origin;
 if(profile.provider==='cartesia')url=origin+'/voices';
 else if(profile.provider==='elevenlabs')url=origin+'/v1/user';
 else if(profile.provider==='openai')url=origin+'/v1/models';
 else if(profile.provider==='google')url=joinUrl(profile.baseUrl,'v1beta/models');
 else if(profile.provider==='luma')url=origin+'/dream-machine/v1/generations?limit=1';
 else if(profile.provider==='runway')url=origin+'/v1/organization';
 else if(profile.provider==='kling'){method='GET';url=profile.baseUrl;}
 const r=await http(url,{method,headers:h},30000);
 if(r.ok)return{ok:true,status:r.status,message:'Connected • '+
   (profile.kind==='video'?'Token Verified ✓':'Valid Token')+' (HTTP '+r.status+')'};
 if(r.status===401||r.status===403)return{ok:false,status:r.status,
  message:'Endpoint reached but key rejected — '+diag(r)};
 if(r.status===404||r.status===405)return{ok:false,status:r.status,
  message:'Endpoint reached (HTTP '+r.status+') but this path does not answer a test request. '+
   'Check the Base URL; generation may still work.'};
 return{ok:false,status:r.status,message:'Connection test failed — '+diag(r)};}
async function fetchModels(profile){
 const h=authHeaders(profile);let url=null;
 const origin=(()=>{try{return new URL(profile.baseUrl).origin}catch(e){return''}})();
 if(profile.provider==='openai')url=(origin||'https://api.openai.com')+'/v1/models';
 else if(profile.provider==='google')url=joinUrl(profile.baseUrl,'v1beta/models');
 else if(profile.provider==='cartesia')url=(origin||'https://api.cartesia.ai')+'/voices';
 else if(profile.provider==='elevenlabs')url=(origin||'https://api.elevenlabs.io')+'/v1/voices';
 if(!url)throw new Error('Model/voice listing is not supported for this provider — type the Model ID manually.');
 const r=await http(url,{headers:h},30000);
 if(!r.ok)throw new Error('Fetch failed — '+diag(r));
 const j=r.json()||{};
 const items=j.data||j.models||j.voices||(Array.isArray(j)?j:[]);
 return items.slice(0,100).map(m=>({id:String(m.id||m.name||m.voice_id||''),
  name:String(m.name||m.displayName||m.id||m.voice_id||'')})).filter(m=>m.id);}

/* ---------- TTS ---------- */
function ttsRequest(profile,req){
 const lang=req.lang||'bn-BD',voice=req.voiceId||'',text=req.text;
 const speed=req.speed||1,pitch=req.pitch||0,stability=req.stability??0.6;
 if(profile.provider==='cartesia'){
  const body={model_id:profile.model||'sonic-multilingual',transcript:text,language:lang.split('-')[0],
   voice:{mode:'id',id:voice||undefined},
   output_format:{container:'wav',encoding:'pcm_s16le',sample_rate:44100},
   generation_config:{speed:Math.round((speed-1)*100)/100+1}};
  if(!voice)delete body.voice;
  return{url:profile.baseUrl,body,ext:'wav'};}
 if(profile.provider==='elevenlabs'){
  const vid=voice||'21m00Tcm4TlvDq8ikWAM';
  const base=profile.baseUrl.includes('text-to-speech')?profile.baseUrl:
   'https://api.elevenlabs.io/v1/text-to-speech';
  return{url:joinUrl(base,encodeURIComponent(vid)),
   body:{text,model_id:profile.model||'eleven_multilingual_v2',
    voice_settings:{stability,similarity_boost:0.75,speed}},ext:'mp3'};}
 if(profile.provider==='openai'){
  return{url:profile.baseUrl,body:{model:profile.model||'gpt-4o-mini-tts',input:text,
   voice:voice||'alloy',speed,response_format:'mp3',
   instructions:'Speak in '+(req.langLabel||lang)+' with a '+(req.emotion||'neutral, warm')+
    ' tone.'+(req.accent?' Accent: '+req.accent+'.':'')},ext:'mp3'};}
 /* custom generic: OpenAI-compatible speech shape */
 return{url:profile.baseUrl,body:{model:profile.model||undefined,input:text,text,
  voice:voice||undefined,language:lang,speed,pitch,stability,emotion:req.emotion||undefined,
  ...(profile.params||{})},ext:'mp3'};}
async function generateTTS(profile,req,outDir){
 if(!req.text||!req.text.trim())throw new Error('Write the narration text first.');
 if(!profile.apiKey)throw new Error('No API key saved for "'+profile.name+'". Open AI API Keys (BYOK) and paste your key.');
 const{url,body,ext}=ttsRequest(profile,req);
 const r=await http(url,{method:'POST',
  headers:{'Content-Type':'application/json',Accept:'audio/*',...authHeaders(profile)},
  body:JSON.stringify(body)},120000);
 if(!r.ok)throw new Error('TTS generation failed — '+diag(r));
 const ct=(r.headers['content-type']||'').toLowerCase();
 let audio=r.body,realExt=ext;
 if(ct.includes('json')){const j=r.json()||{};
  const b64=j.audio||j.audio_base64||j.data||(j.result&&j.result.audio);
  const link=j.url||j.audio_url||(j.result&&j.result.url);
  if(b64)audio=Buffer.from(String(b64).replace(/^data:[^,]+,/,'') ,'base64');
  else if(link){const d=await http(link,{headers:authHeaders(profile)},120000);
   if(!d.ok)throw new Error('TTS audio download failed — '+diag(d));audio=d.body;}
  else throw new Error('TTS API returned JSON without audio data: '+r.text().slice(0,240));}
 if(ct.includes('wav'))realExt='wav';else if(ct.includes('mpeg')||ct.includes('mp3'))realExt='mp3';
 if(!audio||audio.length<1000)throw new Error('TTS API returned empty/too-small audio ('+(audio?audio.length:0)+' bytes).');
 fs.mkdirSync(outDir,{recursive:true});
 const file=path.join(outDir,'ai-voiceover-'+Date.now()+'.'+realExt);
 fs.writeFileSync(file,audio);
 return{path:file,bytes:audio.length,provider:profile.provider,model:profile.model};}

/* ---------- Video generation ---------- */
function videoRequest(profile,req){
 const p={...(profile.params||{})};
 if(profile.provider==='google'){
  const model=profile.model||'veo-2.0-generate-001';
  const instance={prompt:req.prompt};
  if(req.imageBase64)instance.image={bytesBase64Encoded:req.imageBase64,mimeType:req.imageMime||'image/png'};
  return{url:joinUrl(profile.baseUrl,'v1beta/models/'+model+':predictLongRunning'),
   body:{instances:[instance],parameters:{aspectRatio:req.aspect||'16:9',
    durationSeconds:req.duration||5,negativePrompt:req.negative||undefined,
    personGeneration:'allow_all',...p}},kind:'google'};}
 if(profile.provider==='kling'){
  return{url:profile.baseUrl,body:{model_name:profile.model||'kling-v1-6',prompt:req.prompt,
   negative_prompt:req.negative||'',aspect_ratio:req.aspect||'16:9',
   duration:String(req.duration||5),mode:req.resolution==='4K'?'pro':'std',
   cfg_scale:0.5,...p},kind:'kling'};}
 if(profile.provider==='runway'){
  return{url:profile.baseUrl,body:{model:profile.model||'gen3a_turbo',promptText:req.prompt,
   ratio:req.aspect==='9:16'?'720:1280':req.aspect==='1:1'?'960:960':'1280:720',
   duration:req.duration>=10?10:5,...p},kind:'runway'};}
 if(profile.provider==='luma'){
  return{url:profile.baseUrl,body:{model:profile.model||'ray-2',prompt:req.prompt,
   aspect_ratio:req.aspect||'16:9',duration:(req.duration||5)+'s',
   resolution:req.resolution==='4K'?'4k':req.resolution==='720p'?'720p':'1080p',...p},kind:'luma'};}
 return{url:profile.baseUrl,body:{model:profile.model||undefined,prompt:req.prompt,
  negative_prompt:req.negative||undefined,aspect_ratio:req.aspect,duration:req.duration,
  resolution:req.resolution,motion_strength:req.motion,camera_motion:req.camera,
  image:req.imageBase64?('data:'+(req.imageMime||'image/png')+';base64,'+req.imageBase64):undefined,
  ...p},kind:'custom'};}
const jobs=new Map();
async function startVideo(profile,req){
 if(!req.prompt||!req.prompt.trim())throw new Error('Write a text prompt first.');
 if(!profile.apiKey)throw new Error('No API key saved for "'+profile.name+'". Open AI API Keys (BYOK) and paste your key.');
 const{url,body,kind}=videoRequest(profile,req);
 const r=await http(url,{method:'POST',
  headers:{'Content-Type':'application/json',...authHeaders(profile)},
  body:JSON.stringify(body)},120000);
 if(!r.ok)throw new Error('Video generation request failed — '+diag(r));
 const j=r.json()||{};
 const remoteId=j.name||j.id||(j.data&&(j.data.task_id||j.data.id))||j.task_id||j.operation||null;
 const directUrl=extractVideoUrl(j);
 const id='job-'+crypto.randomBytes(6).toString('hex');
 const job={id,kind,profileId:profile.id,provider:profile.provider,remoteId,
  status:directUrl?'completed':'rendering',progress:directUrl?100:5,
  url:directUrl||null,startedAt:Date.now(),prompt:req.prompt,error:null,cancelled:false};
 jobs.set(id,job);
 return publicJob(job);}
function extractVideoUrl(j){
 if(!j||typeof j!=='object')return null;
 const cands=[j.url,j.video_url,j.output_url,j.result&&j.result.url,
  j.data&&j.data.url,j.data&&j.data.video_url,
  j.assets&&j.assets.video,j.output&&j.output[0],
  j.response&&j.response.generateVideoResponse&&j.response.generateVideoResponse.generatedSamples&&
   j.response.generateVideoResponse.generatedSamples[0]&&
   j.response.generateVideoResponse.generatedSamples[0].video&&
   j.response.generateVideoResponse.generatedSamples[0].video.uri,
  j.data&&j.data.task_result&&j.data.task_result.videos&&j.data.task_result.videos[0]&&
   j.data.task_result.videos[0].url];
 return cands.find(c=>typeof c==='string'&&/^https?:\/\//.test(c))||null;}
function publicJob(job){return{id:job.id,status:job.status,progress:job.progress,url:job.url,
 provider:job.provider,prompt:job.prompt,error:job.error,startedAt:job.startedAt};}
function pollUrl(profile,job){
 if(job.kind==='google')return joinUrl(profile.baseUrl,'v1beta/'+job.remoteId);
 if(job.kind==='kling')return 'https://api.klingai.com/v1/videos/text2video/'+job.remoteId;
 if(job.kind==='runway')return 'https://api.dev.runwayml.com/v1/tasks/'+job.remoteId;
 if(job.kind==='luma')return 'https://api.lumalabs.ai/dream-machine/v1/generations/'+job.remoteId;
 /* custom: GET baseUrl/<id> unless params.pollUrl template given */
 const tpl=profile.params&&profile.params.pollUrl;
 return tpl?String(tpl).replace('{id}',encodeURIComponent(job.remoteId||'')):
  joinUrl(profile.baseUrl,encodeURIComponent(job.remoteId||''));}
async function pollVideo(profile,jobId,outDir){
 const job=jobs.get(jobId);if(!job)throw new Error('Unknown generation job.');
 if(job.status==='completed'||job.status==='failed'||job.cancelled)return publicJob(job);
 if(!job.remoteId&&!job.url){job.status='failed';
  job.error='Provider accepted the request but returned no job id or video URL to poll.';return publicJob(job);}
 const r=await http(pollUrl(profile,job),{headers:authHeaders(profile)},60000);
 if(!r.ok){job.error='Poll failed — '+diag(r);
  if(r.status===401||r.status===403)job.status='failed';return publicJob(job);}
 const j=r.json()||{};const url=extractVideoUrl(j);
 const st=String(j.status||j.state||(j.data&&j.data.task_status)||'').toLowerCase();
 const done=j.done===true||['completed','complete','succeeded','success','succeed','finished'].includes(st);
 const failed=['failed','error','cancelled','canceled'].includes(st)||!!j.error;
 if(failed){job.status='failed';
  job.error='Generation failed: '+String((j.error&&(j.error.message||j.error))||st||'provider error').slice(0,300);
  return publicJob(job);}
 if(url&&(done||job.kind==='custom')){job.url=url;job.status='completed';job.progress=100;}
 else{const elapsed=(Date.now()-job.startedAt)/1000;
  job.progress=Math.min(95,Math.max(job.progress,Math.round(5+elapsed*1.2)));}
 if(job.status==='completed'&&job.url&&!job.path){
  const d=await http(job.url,{headers:job.kind==='google'?authHeaders(profile):{}},300000);
  if(!d.ok)throw new Error('Generated video download failed — '+diag(d));
  fs.mkdirSync(outDir,{recursive:true});
  job.path=path.join(outDir,'ai-video-'+Date.now()+'.mp4');
  fs.writeFileSync(job.path,d.body);job.bytes=d.body.length;}
 return{...publicJob(job),path:job.path||null};}
function cancelVideo(jobId){const job=jobs.get(jobId);
 if(job){job.cancelled=true;if(job.status==='rendering')job.status='cancelled';}
 return job?publicJob(job):null;}

module.exports={PRESETS,LANGS,VOICES,ProfileStore,testConnection,fetchModels,
 generateTTS,ttsRequest,startVideo,pollVideo,cancelVideo,videoRequest,extractVideoUrl,
 obfuscate,deobfuscate,authHeaders};
