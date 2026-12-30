/* مداد — برمجة تشات جي بي تي | SPDX-License-Identifier: GPL-3.0-only */
'use strict';
(() => {
 const TARGET=16000, CHUNK=80000, INPUT_BLOCK=65536;
 const cancelled=()=>new DOMException('أُلغيت العملية','AbortError');
 function check(signal){if(signal?.aborted)throw cancelled()}
 // Weighted-area resampling preserves phase across all decoder packets, including non-integer rates.
 // Downmix and emit bounded blocks; no allocation proportional to complete recording length.
 class Resampler {
  constructor(chunkSize=CHUNK){
   this.chunkSize=chunkSize;this.buffer=new Float32Array(chunkSize);this.used=0;
   this.remaining=1;this.sum=0;this.count=0;
  }
  emit(value,ready){
   this.buffer[this.used++]=Number.isFinite(value)?value:0;this.count++;
   if(this.used===this.chunkSize){ready.push(this.buffer);this.buffer=new Float32Array(this.chunkSize);this.used=0}
  }
  push(planes,rate){
   if(!Number.isFinite(rate)||rate<=0||!planes.length)throw Error('بيانات صوتية غير صالحة');
   const length=planes[0].length;if(planes.some(p=>p.length!==length))throw Error('قنوات صوتية غير متطابقة');
   const ready=[],width=TARGET/rate,channels=planes.length;
   if(rate===TARGET&&Math.abs(this.remaining-1)<1e-10){for(let i=0;i<length;i++){let v=0;for(let c=0;c<channels;c++)v+=planes[c][i];this.emit(v/channels,ready)}return ready}
   for(let i=0;i<length;i++){
    let v=0;for(let c=0;c<channels;c++)v+=planes[c][i];v/=channels;
    let left=width;
    while(left>1e-10){const part=Math.min(left,this.remaining);this.sum+=v*part;this.remaining-=part;left-=part;
     if(this.remaining<1e-10){this.emit(this.sum,ready);this.sum=0;this.remaining=1}
    }
   }
   return ready;
  }
  flush(){
   const ready=[];
   if(this.remaining<1-1e-10){this.emit(this.sum/(1-this.remaining),ready);this.remaining=1;this.sum=0}
   if(this.used){ready.push(this.buffer.slice(0,this.used));this.used=0}
   return ready;
  }
 }
 async function prepareIncremental(file,signal,library){
  check(signal);
  const kit=library||await import('./vendor/mediabunny/mediabunny.min.mjs');
  check(signal);
  // Only self-contained, file-based formats. Explicitly exclude remote playlists.
  const formats=[kit.MP4,kit.QTFF,kit.MP3,kit.WAVE,kit.OGG,kit.FLAC,kit.ADTS,kit.MATROSKA,kit.WEBM,kit.MPEG_TS].filter(Boolean);
  const input=new kit.Input({formats,source:new kit.BlobSource(file,{maxCacheSize:8*1024*1024})});
  const stop=()=>{try{input.dispose()}catch{}};
  signal?.addEventListener('abort',stop,{once:true});
  try{
   const track=await input.getPrimaryAudioTrack();check(signal);
   if(!track||!await track.canDecode())throw Error('ترميز الصوت غير متاح للقارئ التدريجي');
   let duration=0;
   try{const d=await input.getDurationFromMetadata([track]);if(Number.isFinite(d)&&d>0)duration=d}catch{}
   check(signal);
   return {sink:new kit.AudioSampleSink(track),duration,close:()=>{signal?.removeEventListener('abort',stop);stop()}};
  }catch(err){signal?.removeEventListener('abort',stop);stop();throw err}
 }
 async function processFile(file,{signal,onMode=()=>{},onChunk,library,preferred='auto'}={}){
  if(!file||!file.size)throw Error('الملف الصوتي فارغ');
  if(typeof onChunk!=='function')throw Error('لا يوجد مستقبل للصوت');
  const resampler=new Resampler();let sent=0,decoded=0,total=0,reader=null,ctx=null;
  const send=async x=>{check(signal);const frames=x.length;if(!frames)return;await onChunk(x,{seconds:(sent+frames)/TARGET,total});sent+=frames;check(signal)};
  const push=async(planes,rate)=>{for(const x of resampler.push(planes,rate))await send(x)};
  try{
   if(preferred!=='native'){
    try{reader=await prepareIncremental(file,signal,library)}catch(err){check(signal);onMode('fallback',0,err)}
   }
   if(reader){
    total=reader.duration;onMode('incremental',total);
    for await(const sample of reader.sink.samples()){
     try{
      check(signal);const rate=sample.sampleRate,n=sample.numberOfFrames,channels=sample.numberOfChannels;
      for(let offset=0;offset<n;offset+=INPUT_BLOCK){
       check(signal);const count=Math.min(INPUT_BLOCK,n-offset),planes=[];
       for(let c=0;c<channels;c++){const p=new Float32Array(count);sample.copyTo(p,{format:'f32-planar',planeIndex:c,frameOffset:offset,frameCount:count});planes.push(p)}
       await push(planes,rate);decoded+=count;
      }
     }finally{sample.close()}
    }
   }else{
    // Compatibility path for codecs without a supported WebCodecs decoder, still feed the ASR in bounded blocks.
    // Native Web Audio may require the complete decoded recording in memory; prefer the incremental path.
    check(signal);onMode('native',0);
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)throw Error('لا يتوفر قارئ صوت متوافق في هذا المتصفح');
    try{ctx=new AC({sampleRate:TARGET})}catch{ctx=new AC()}
    const audio=await ctx.decodeAudioData(await file.arrayBuffer());check(signal);
    total=audio.duration;onMode('native',total);
    for(let offset=0;offset<audio.length;offset+=INPUT_BLOCK){
     check(signal);const end=Math.min(audio.length,offset+INPUT_BLOCK),planes=[];
     for(let c=0;c<audio.numberOfChannels;c++)planes.push(audio.getChannelData(c).subarray(offset,end));
     await push(planes,audio.sampleRate);decoded+=end-offset;
    }
   }
   if(!decoded)throw Error('لم يتم العثور على عينات صوتية قابلة للقراءة');
   for(const x of resampler.flush())await send(x);
   return {seconds:sent/TARGET,mode:reader?'incremental':'native'};
  }finally{reader?.close();if(ctx)try{await ctx.close()}catch{}}
 }
 globalThis.MidadFileAudio=Object.freeze({Resampler,processFile,TARGET,CHUNK});
})();
