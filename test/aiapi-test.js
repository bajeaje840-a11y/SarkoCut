'use strict';
/* v8.1 AI API mock-server test: request shapes, auth headers, profile store
   encryption/obfuscation, TTS download, video async poll. No real keys. */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const ai=require('../src/aiapi');
const seen=[];
const wav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(4000,7)]);
const mp4=Buffer.concat([Buffer.from([0,0,0,24]),Buffer.from('ftypisom'),Buffer.alloc(6000,3)]);
let pollCount=0;
const server=http.createServer((req,res)=>{
 let body='';req.on('data',c=>body+=c);req.on('end',()=>{
  seen.push({method:req.method,url:req.url,headers:req.headers,body});
  const json=o=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(o));};
  if(req.url==='/voices')return json([{id:'voice-1',name:'Mock Voice'}]);
  if(req.url==='/tts/bytes'){res.writeHead(200,{'Content-Type':'audio/wav'});return res.end(wav);}
  if(req.url.startsWith('/v1/text-to-speech/')){res.writeHead(200,{'Content-Type':'audio/mpeg'});return res.end(wav);}
  if(req.url==='/v1/audio/speech'){res.writeHead(200,{'Content-Type':'audio/mpeg'});return res.end(wav);}
  if(req.url==='/v1/models')return json({data:[{id:'mock-model-1'}]});
  if(req.url.includes(':predictLongRunning'))return json({name:'operations/mock-op-1'});
  if(req.url==='/v1beta/operations/mock-op-1'){pollCount++;
   if(pollCount<2)return json({done:false});
   return json({done:true,response:{generateVideoResponse:{generatedSamples:[
    {video:{uri:'http://127.0.0.1:'+server.address().port+'/files/vid.mp4'}}]}}});}
  if(req.url==='/files/vid.mp4'){res.writeHead(200,{'Content-Type':'video/mp4'});return res.end(mp4);}
  if(req.url==='/custom/gen')return json({id:'job-42',status:'processing'});
  if(req.url==='/custom/gen/job-42')return json({status:'completed',
   url:'http://127.0.0.1:'+server.address().port+'/files/vid.mp4'});
  res.writeHead(404,{'Content-Type':'application/json'});res.end('{"error":{"message":"not found"}}');
 });});
function assert(c,m){if(!c)throw new Error('ASSERT: '+m);console.log('ok -',m);}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sarkocut-ai-'));
 /* profile store: obfuscation fallback, key never in list output */
 const store=new ai.ProfileStore(path.join(tmp,'profiles.json'),null,null);
 let list=store.save({kind:'voice',name:'Cartesia AI (Primary)',provider:'cartesia',
  baseUrl:base+'/tts/bytes',model:'sonic-multilingual',
  headers:{'X-Cartesia-Version':'2024-06-10'},apiKey:'sk-test-secret-123',makeActive:true});
 assert(!JSON.stringify(list).includes('sk-test-secret'),'key absent from profile list');
 assert(!fs.readFileSync(path.join(tmp,'profiles.json'),'utf8').includes('sk-test-secret'),
  'key not stored in plain text');
 const prof=store.resolve('voice');assert(prof.apiKey==='sk-test-secret-123','key round-trips');
 /* test connection (cartesia preset path overridden by base for mock: use custom) */
 const t=await ai.testConnection({...prof,provider:'custom',baseUrl:base+'/voices'});
 assert(t.ok,'test connection ok: '+t.message);
 const noKey=await ai.testConnection({...prof,apiKey:''});
 assert(!noKey.ok&&noKey.status==='no-key','no-key diagnostic');
 /* TTS shapes */
 for(const[provider,url,check]of[
  ['cartesia',base+'/tts/bytes',b=>b.model_id==='sonic-multilingual'&&b.language==='bn'&&b.transcript.includes('বাংলা')],
  ['elevenlabs',base+'/v1/text-to-speech',b=>b.model_id==='eleven_multilingual_v2'&&b.voice_settings.stability===0.6],
  ['openai',base+'/v1/audio/speech',b=>b.voice==='alloy'&&b.input.includes('বাংলা')&&/Bengali/.test(b.instructions)],
  ['custom',base+'/tts/bytes',b=>b.language==='bn-BD']]){
  const r=await ai.generateTTS({kind:'voice',provider,baseUrl:url,model:
    provider==='cartesia'?'sonic-multilingual':provider==='elevenlabs'?'eleven_multilingual_v2':'gpt-4o-mini-tts',
    headers:provider==='cartesia'?{'X-Cartesia-Version':'2024-06-10'}:{},apiKey:'sk-test'},
   {text:'বাংলা ভয়েসওভার টেস্ট',lang:'bn-BD',langLabel:'Bengali / বাংলা (bn-BD)',speed:1,stability:0.6},tmp);
  assert(fs.existsSync(r.path)&&r.bytes>1000,provider+' TTS file saved');
  const req=seen.at(-1);assert(check(JSON.parse(req.body)),provider+' request shape');
  if(provider==='elevenlabs')assert(req.headers['xi-api-key']==='sk-test','elevenlabs xi-api-key header');
  else assert(req.headers.authorization==='Bearer sk-test',provider+' bearer header');
  if(provider==='cartesia')assert(req.headers['x-cartesia-version']==='2024-06-10','cartesia version header');}
 /* models fetch */
 const models=await ai.fetchModels({kind:'voice',provider:'openai',baseUrl:base,apiKey:'sk-test',headers:{}});
 assert(models[0].id==='mock-model-1','fetch models');
 /* Google Veo long-running */
 const gprof={kind:'video',provider:'google',baseUrl:base,model:'veo-2.0-generate-001',
  headers:{},params:{},apiKey:'goog-key'};
 const job=await ai.startVideo(gprof,{prompt:'Cox Bazar drone',aspect:'16:9',duration:5});
 assert(job.status==='rendering','veo job rendering');
 const gbody=JSON.parse(seen.at(-1).body);
 assert(gbody.instances[0].prompt==='Cox Bazar drone'&&gbody.parameters.aspectRatio==='16:9','veo request shape');
 assert(seen.at(-1).headers['x-goog-api-key']==='goog-key','google api key header');
 let r=await ai.pollVideo(gprof,job.id,tmp);assert(r.status==='rendering','veo poll 1 rendering');
 r=await ai.pollVideo(gprof,job.id,tmp);
 assert(r.status==='completed'&&fs.existsSync(r.path),'veo completed + downloaded');
 /* custom async */
 const cprof={kind:'video',provider:'custom',baseUrl:base+'/custom/gen',model:'m1',
  headers:{},params:{},apiKey:'k'};
 const cj=await ai.startVideo(cprof,{prompt:'test',aspect:'9:16',duration:8,resolution:'1080p'});
 const cr=await ai.pollVideo(cprof,cj.id,tmp);
 assert(cr.status==='completed'&&fs.existsSync(cr.path),'custom video poll + download');
 /* error diagnostic */
 try{await ai.generateTTS({kind:'voice',provider:'custom',baseUrl:base+'/nope',model:'',
   headers:{},apiKey:'k'},{text:'x'},tmp);throw new Error('should fail');}
 catch(e){assert(/HTTP 404/.test(e.message),'provider error diagnostic: '+e.message);}
 console.log('ALL AIAPI TESTS PASS ('+seen.length+' mock requests)');
 server.close();process.exit(0);
})().catch(e=>{console.error(e);server.close();process.exit(1);});
