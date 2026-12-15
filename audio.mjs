export const soundscapes = Object.freeze({
 meadow:'草叶轻拂 · 柔和钢琴',
 coast:'远处潮声 · 几个低音琴键',
 pond:'浅水细响 · 清透钢琴',
 wheat:'麦穗沙沙 · 温暖钢琴',
 surf:'轻浪拍岸 · 轻盈钢琴',
 snow:'雪夜实录 · 稀疏钢琴',
 coffee:'咖啡馆底声 · 温暖钢琴',
 moon:'轻柔八音盒 · 稀疏钢琴'
});

export function createSoundscape({onState=()=>{},context=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),fetchBuffer=url=>fetch(url).then(r=>{
 if(!r.ok)throw Error('Soundscape request failed: '+r.status);
 return r.arrayBuffer();
}), clock=()=>performance.now()}={}){
 let ctx,voice,revision=0,unlocking;
 const buffers=new Map(),maxGain=.64;
 function unlock(){
  try{
   ctx??=context();
   if(ctx.state==='running')return;
   if(!unlocking)unlocking=Promise.resolve(ctx.resume()).catch(()=>{}).finally(()=>{unlocking=null;});
  }catch{}
 }
 function load(key){
  if(!buffers.has(key)){
   buffers.set(key,fetchBuffer(new URL('./audio/'+key+'.mp3',import.meta.url))
    .then(bytes=>ctx.decodeAudioData(bytes))
    .catch(err=>{buffers.delete(key);throw err;}));
  }
  return buffers.get(key);
 }
 function retire(duration=.17){
  if(!voice)return;
  const {gain,source}=voice,now=ctx.currentTime;
  voice=null;
  if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now);
  else{const value=gain.gain.value;gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(value,now);}
  gain.gain.linearRampToValueAtTime(0,now+duration);
  try{source.stop(now+duration+.012);}catch{}
 }
 async function apply({key,playing,enabled,elapsed=0,remaining=0}){
  const request=++revision,called=clock();
  if(!playing||!enabled){retire();onState(enabled?'idle':'muted');return;}
  if(!ctx||!Object.hasOwn(soundscapes,key)){retire();onState('unavailable');return;}
  onState('loading',key);
  try{
   await unlocking;
   if(request!==revision)return;
   if(ctx.state!=='running'){retire();onState('unavailable');return;}
   const buffer=await load(key);
   if(request!==revision)return;
   const drift=Math.max(0,clock()-called),left=(remaining-drift)/1000;
   if(left<=.035){retire();onState('idle');return;}
   retire(.34);
   const gain=ctx.createGain(),source=ctx.createBufferSource();
   source.buffer=buffer;source.loop=true;
   source.connect(gain);gain.connect(ctx.destination);
   const begin=ctx.currentTime+.013,end=begin+left;
   const intro=Math.min(.52,left*.25),outro=Math.min(.32,left*.24);
   gain.gain.setValueAtTime(0,begin);
   gain.gain.linearRampToValueAtTime(maxGain,begin+intro);
   gain.gain.setValueAtTime(maxGain,end-outro);
   gain.gain.linearRampToValueAtTime(0,end);
   source.onended=()=>{
    source.disconnect();gain.disconnect();
    if(voice?.source===source){voice=null;onState('idle');}
   };
   voice={gain,source};
   source.start(begin,((elapsed+drift)/1000)%buffer.duration);
   source.stop(end+.01);
   onState('playing',key);
  }catch{
   if(request===revision){retire();onState('unavailable');}
  }
 }
 return {unlock,apply};
}
