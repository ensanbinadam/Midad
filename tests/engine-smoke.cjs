// Real pinned WASM + recognition model. Node.js >=22; no microphone or network.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),vm=require('node:vm');
const dir=path.join(__dirname,'../vendor/tinyasr'),manifest=require('../vendor/tinyasr/manifest.json');
const buffer=f=>fs.readFileSync(path.join(dir,f));
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
async function main(){
 const messages=[];
 const context=vm.createContext({console,performance,WebAssembly,TextEncoder,TextDecoder,Uint8Array,Float32Array,Int32Array,ArrayBuffer,SharedArrayBuffer,Atomics,Date,Math,JSON,Promise,setTimeout,clearTimeout,postMessage:m=>messages.push(m),onmessage:null,self:{crossOriginIsolated:false}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../vendor/tinyasr-worker.js'),'utf8'),context);
 const send=async data=>{messages.length=0;await context.onmessage({data});const e=messages.find(m=>m.type==='error');if(e)throw Error(e.text);return messages.slice()};
 const wasm=ab(buffer(process.argv.includes('--relaxed')?'web/tinyasr-relaxed.wasm':'web/tinyasr.wasm')),vad=ab(zlib.gunzipSync(buffer('models/silero_vad.onnx.gz'))),para=ab(zlib.gunzipSync(buffer('models/tinypar.tpar.gz')));
 let r=await send({type:'init',wasm,vad,para,threads:1});assert.equal(r[0].type,'ready');
 let model=ab(zlib.gunzipSync(Buffer.concat(manifest.model.parts.map(buffer))));
 r=await send({type:'model',file:'ar.tzf',buf:model});assert.equal(r[0].type,'loaded');console.log('PASS: real WASM and pinned Arabic model load');
 const langs=['ar','ar-EG','ar-Levantine','ar-Gulf','ar-IQ','ar-MA','ar-DZ','ar-TN','ar-LY','ar-SD','ar-YE','ar-MR'];
 for(const lang of langs){await send({type:'start',file:'ar.tzf',lang,beam:1});await send({type:'audio',x:new Float32Array(3200)});r=await send({type:'stop'});assert.ok(r.some(x=>x.type==='stopped'),lang);console.log('PASS: live session '+lang)}
 for(const beam of [1,4]){r=await send({type:'file',file:'ar.tzf',lang:'ar',beam,x:new Float32Array(16000)});assert.ok(r.some(x=>x.type==='filedone'));console.log('PASS: real file processing beam='+beam)}
 // The updated file protocol keeps a single recognizer state across chunks.
 r=await send({type:'fileBegin',file:'ar.tzf',lang:'ar',beam:1});assert.equal(r[0].type,'fileReady');
 const total=process.argv.includes('--long')?5571*16000:60*16000;let sent=0;
 while(sent<total){const n=Math.min(80000,total-sent);r=await send({type:'fileChunk',x:new Float32Array(n)});sent+=n;assert.equal(r.find(x=>x.type==='fileChunkDone').samples,sent)}
 r=await send({type:'fileEnd'});assert.ok(r.some(x=>x.type==='filedone'));console.log('PASS: continuous file protocol through real TinyASR, '+total/16000+' seconds of synthetic silence');

}
main().catch(e=>{console.error(e);process.exitCode=1});
