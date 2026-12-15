import test from 'node:test';
import assert from 'node:assert/strict';
import {createTimer} from '../timer.mjs';
import {createSoundscape,soundscapes} from '../audio.mjs';

test('pause, resume and reset keep an independent timer',()=>{
 const t=createTimer(10000);t.toggle(100);t.toggle(3500);
 assert.equal(t.read(7000).remaining,6600);
 t.toggle(7000);assert.equal(t.read(13600).state,'done');
 t.reset();assert.deepEqual(t.read(14000),{state:'idle',progress:0,remaining:10000});
});

function rig(fetchBuffer){
 const nodes=[],states=[],requests=[];let now=100;
 const audio=createSoundscape({clock:()=>now,onState:(...state)=>states.push(state),
  fetchBuffer:url=>{requests.push(url.pathname.split('/').at(-1));return fetchBuffer?.(url)??Promise.resolve(new ArrayBuffer(2));},
  context:()=>({
   state:'running',currentTime:1,destination:{},decodeAudioData:async()=>({duration:40}),
   createGain:()=>({connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelAndHoldAtTime(){}}}),
   createBufferSource:()=>{const x={connect(){},disconnect(){},start:(...args)=>{x.started=args;},stop:t=>{x.stopped=t;}};nodes.push(x);return x;}
  })
 });
 return {audio,nodes,states,requests,advance:v=>{now+=v;}};
}
test('all themes use individual lazy tracks; gain fades, resumes at actual time and stops even if the tab sleeps',async()=>{
 const {audio,nodes,states,requests}=rig();audio.unlock();
 for(const key of Object.keys(soundscapes)){
  await audio.apply({key,playing:true,enabled:true,elapsed:2100,remaining:7900});
  assert.deepEqual(states.at(-1),['playing',key]);
  assert.equal(nodes.at(-1).started[1],2.1);
  assert.equal(nodes.at(-1).loop,true);
  assert.ok(nodes.at(-1).stopped>8.9);
 }
 assert.equal(new Set(requests).size,8);
 await audio.apply({key:'snow',playing:true,enabled:false});
 assert.deepEqual(states.at(-1),['muted']);
 assert.ok(nodes.at(-1).stopped<1.2);
 await audio.apply({key:'snow',playing:true,enabled:true,remaining:4000});
 assert.equal(requests.length,8);
});
test('an obsolete async load never starts after pause',async()=>{
 let resolve;
 const {audio,nodes,states}=rig(()=>new Promise(r=>{resolve=r;}));audio.unlock();
 const pending=audio.apply({key:'pond',playing:true,enabled:true,remaining:6000});
 await Promise.resolve();await audio.apply({key:'pond',playing:false,enabled:true});
 resolve(new ArrayBuffer(2));await pending;
 assert.equal(nodes.length,0);assert.deepEqual(states.at(-1),['idle']);
});
