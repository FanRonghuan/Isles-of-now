import {createTimer} from './timer.mjs';
import {makeWorld} from './isles.mjs';
import {createGallery} from './gallery.mjs';
import {createSoundscape,soundscapes} from './audio.mjs';

const text={
 moon:{title:'月光谢幕',latin:'A Moonlit Reverence',chapter:'ONE LAST TURN',story:'银白天鹅在湖心领舞。喙尖与外圈的珍珠一起转过一圈，月光在水上留下细细的轨迹。曲终时，它收拢翅膀，低头谢幕。',idle:'月光停在起点',steps:['天鹅轻展羽翼','月光掠过花纹','珍珠沿湖绕行','天鹅准备谢幕'],end:'月光谢幕'},
 coffee:{title:'咖啡漩涡',latin:'The Coffee Swirl',chapter:'A CUP OF TIME',story:'咖啡豆沿着奶沫打旋，慢慢融进焦糖色的漩涡里。快到时间时，杯心浮出一朵三叠郁金香。',idle:'咖啡刚沏好',steps:['咖啡豆出发','绕过奶沫','咖啡豆渐融','杯心浮出拉花'],end:'郁金香拉花盛开'},
 snow:{title:'雪夜邮差',latin:'The Aurora Post',chapter:'LETTERS UNDER THE AURORA',story:'一封信、一盏灯。红雪橇绕过结冰的湖，身后留下一道暖金轨迹。绕回右岸的邮筒，一封雪夜来信刚好送达。',idle:'雪橇待发',steps:['带灯出发','绕过冰湖','极光映雪','邮筒就在前面'],end:'来信已送达'},
 surf:{title:'追浪一圈',latin:'The Summer Break',chapter:'FOLLOW THE BREAK',story:'一道低低的浪脊横在冲浪板下，随外圈刻度转过一周。白沫向前碎开，浪过之后，沙岸还是原来的颜色。',idle:'浪头将起',steps:['起浪','迎着浪尖','冲出白沫','沿岸归航'],end:'浪归岸边'},
 wheat:{title:'秋日麦田',latin:'The Autumn Harvest',chapter:'A SEASON IN ONE TURN',story:'红色收割车沿麦田走完一圈。金色麦穗从车头前倒下，身后留下一圈渐渐成形的土地纹路。',idle:'麦穗正熟',steps:['开进麦田','麦浪渐疏','垄纹显露','收完最后一垄'],end:'收割完成'},
 meadow:{title:'四时草甸',latin:'The Turning Meadow',chapter:'SEASONS IN MINIATURE',story:'风沿着外圈走完一周。草尖先伏下，野花轻轻跟着摇；秋草染金后，一场雪落进草甸。',idle:'春芽初醒',steps:['春芽初醒','夏草正盛','秋草染金','冬雪渐落'],end:'冬雪落定'},
 coast:{title:'暮潮灯塔',latin:'The Dusk Lighthouse',chapter:'A BEAM TO FOLLOW',story:'灯塔的光掠过潮水。一束光转完一圈，就是一整段时间。',idle:'潮水渐起',steps:['初亮','越过浅礁','扫过暗海','光束归港'],end:'光回到起点'},
 pond:{title:'锦鲤浅塘',latin:'The Quiet Koi Pond',chapter:'TIME IN RIPPLES',story:'三条锦鲤排成一枚指针，沿着池塘游完一圈。每条鱼的尾鳍，都拖着自己的细小水纹。',idle:'鱼群就位',steps:['离开起点','游过浅水','逐圈回游','接近起点'],end:'鱼群回到起点'},
};
const $=id=>document.getElementById(id);
const stage=$('stage'), canvas=$('field'), status=$('phase'), number=$('seconds'), reset=$('reset'), action=$('action'), show=$('show'), graphic=$('graphic');
const buttons=[...document.querySelectorAll('[data-pick]')];
const duration=$('duration');
const soundToggle=$('soundToggle');
let withSound=true,audioState='idle',lastAudioRequest='';
try{withSound=localStorage.getItem('isles-soundscape')!=='off';}catch{}
const sound=createSoundscape({onState:(state,key)=>{
 audioState=state;
 soundToggle.dataset.audioState=state;
 if(key)soundToggle.dataset.audioTheme=key;else delete soundToggle.dataset.audioTheme;
 labelSound(key);
}});
function labelSound(key){
 soundToggle.setAttribute('aria-pressed',String(withSound));
 soundToggle.title=!withSound?'声音已关闭，点击开启':audioState==='unavailable'?'声音暂不可用，计时不受影响':
  key?soundscapes[key]+'（点击静音）':'环境声与钢琴：开始计时后播放';
}
labelSound();
soundToggle.addEventListener('click',()=>{
 withSound=!withSound;
 try{localStorage.setItem('isles-soundscape',withSound?'on':'off');}catch{}
 if(withSound&&timer.read(performance.now()).state==='running')sound.unlock();
 labelSound(island);lastAudioRequest='';
});

const shell=$('timerShell'), galleryNode=$('isleGallery'), capture=$('reelCapture'), back=$('returnGallery');
const entry=new URL(location.href);
if(['rim','bloom'].includes(entry.searchParams.get('preview'))){
 entry.searchParams.delete('preview');
 history.replaceState(history.state,'',entry);
}
const initial=entry.searchParams.get('isle'), keys=buttons.map(b=>b.dataset.pick);
let inGallery=!Object.hasOwn(text,initial)&&location.hash!=='#timer';
if(inGallery){
 galleryNode.hidden=false;shell.hidden=true;capture.append(canvas);
}
const times=new Set(Array.from(duration.options,option=>Number(option.value)));
let length=10, timer=createTimer(length*1000);
function setDuration(value){
 if(!times.has(value))return;
 length=value;
 timer=createTimer(length*1000);
 oldState='';oldSeconds=-1;
}
duration.addEventListener('change',()=>setDuration(Number(duration.value)));
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let island='meadow', world=null,x=0,y=0,oldState='',oldSeconds=-1,age=0,last=0;
function fallback(){
 world=null;graphic.hidden=false;$('hint').hidden=true;stage.dataset.renderer='css';
}
try{world=makeWorld(canvas,inGallery?capture:stage);stage.dataset.renderer='three';}
catch(error){console.warn('Three.js unavailable, using CSS backup',error);fallback();}
const gallery=createGallery({
 root:galleryNode,reel:$('isleReel'),reduce,
 windPreview:entry.searchParams.get('preview')==='wind',
 items:keys.map(key=>({key,name:text[key].title})),onSelect:enter
});
let thumbIndex=0,thumbRequest=0;
function makeThumb(now){
 thumbRequest=0;
 if(!world||!inGallery||thumbIndex>=keys.length)return;
 const key=keys[thumbIndex++];
 world.select(key,now-700);
 world.draw(0,.92,now,0,0,false,'idle');
 try{gallery.setImage(key,canvas.toDataURL('image/png'));}catch{}
 if(thumbIndex<keys.length)thumbRequest=requestAnimationFrame(makeThumb);
}
function enter(key,from){
 if(!inGallery)return;
 inGallery=false;shell.hidden=false;
 stage.prepend(canvas);world?.setStage(stage);
 galleryNode.hidden=true;gallery.stop();
 pick(key,performance.now()-(from?500:0));back.hidden=false;
 if(from&&!reduce.matches){
  const rect=stage.getBoundingClientRect(),ratio=Math.max(1,1.105/(rect.width/rect.height));
  const dx=from.x-(rect.left+rect.width/2),dy=from.y-(rect.top+rect.height/2);
  const scale=Math.max(.54,Math.min(1.28,from.size*ratio/(1.105*rect.height)));
  if(world)canvas.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},{transform:'none'}],
   {duration:430,easing:'cubic-bezier(.22,.74,.28,1)'});
  for(const el of shell.querySelectorAll('.top,.intro,.console,.tag,.stage-hint')){
   el.animate([{opacity:0},{opacity:1}],{delay:115,duration:345,fill:'backwards',easing:'ease-out'});
  }
 }
 $('go').focus({preventScroll:true});
}
back.addEventListener('click',()=>{
 if(inGallery)return;
 inGallery=true;galleryNode.hidden=false;shell.hidden=true;
 // Return to the entrance URL so a refresh also opens the original gallery.
 const home=new URL(location.href);
 home.searchParams.delete('isle');
 if(home.hash==='#timer')home.hash='';
 if(home.href!==location.href)history.replaceState(history.state,'',home);
 capture.append(canvas);world?.setStage(capture);
 gallery.open(island,true);
 if(!thumbRequest&&thumbIndex<keys.length)thumbRequest=requestAnimationFrame(makeThumb);
});
function pick(key,now=performance.now()){
 if(!Object.hasOwn(text,key))return;
 island=key;
 document.body.dataset.isle=key;
 const a=text[key];
 $('hint').textContent=key==='pond'?'轻点水面，荡开涟漪':'移动指针，轻轻转动岛屿';
 $('sceneTitle').textContent=a.title;$('latin').textContent=a.latin;$('chapter').textContent=a.chapter;$('story').textContent=a.story;
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.pick===key));
 world?.select(key,now);
}
for(const b of buttons)b.addEventListener('click',()=>pick(b.dataset.pick));
$('go').addEventListener('click',()=>{
 const now=performance.now();timer.toggle(now);
 if(withSound&&timer.read(now).state==='running'){sound.unlock();lastAudioRequest='';}
});
reset.addEventListener('click',()=>{timer.reset();$('go').focus();});
show.addEventListener('change',()=>{number.hidden=!show.checked;});
stage.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch')return;
 const b=stage.getBoundingClientRect();
 x=(e.clientX-b.left)/b.width-.5;y=(e.clientY-b.top)/b.height-.5;
 if(!inGallery&&island==='pond'&&!reduce.matches&&e.buttons===0)world?.ripple(e.clientX,e.clientY,false,performance.now());
});
stage.addEventListener('pointerleave',()=>{x=y=0;world?.clearRipple();});
let touchDown=null;
stage.addEventListener('pointerdown',e=>{
 if(inGallery||island!=='pond'||reduce.matches||e.target!==canvas||!e.isPrimary||e.button!==0)return;
 if(e.pointerType==='touch'){touchDown=[e.pointerId,e.clientX,e.clientY];return;}
 world?.ripple(e.clientX,e.clientY,true,performance.now());
});
stage.addEventListener('pointerup',e=>{
 const start=touchDown;touchDown=null;
 if(start&&start[0]===e.pointerId&&!inGallery&&island==='pond'&&!reduce.matches&&Math.hypot(e.clientX-start[1],e.clientY-start[2])<12)
  world?.ripple(e.clientX,e.clientY,true,performance.now());
});
stage.addEventListener('pointercancel',()=>{touchDown=null;});
canvas.addEventListener('webglcontextlost',fallback);
function paint(now){
 const {state,progress,remaining}=timer.read(now);
 const playing=state==='running'&&!inGallery, signature=playing+':'+withSound+':'+island;
 if(signature!==lastAudioRequest){
   lastAudioRequest=signature;
   sound.apply({key:island,playing,enabled:withSound,elapsed:length*1000-remaining,remaining});
 }
 if(state!==oldState){
   oldState=state;stage.dataset.state=state;
   action.textContent={idle:'开始 '+(length<60?length+' 秒':length/60+' 分钟'),running:'暂停',paused:'继续',done:'再来一次'}[state];
   $('glyph').setAttribute('d',state==='running'?'M5.5 4.4h2.4v9.2H5.5zm4.6 0h2.4v9.2h-2.4z':'M6 4 14 9 6 14z');
   reset.disabled=state==='idle';
   duration.disabled=state==='running'||state==='paused';
 }
 const a=text[island];
 const s=state==='idle'?a.idle+' · 等待开始':state==='paused'?'已暂停 · '+a.steps[Math.min(3,Math.floor(progress*4))]:state==='done'?a.end+' · 时间到':a.steps[Math.min(3,Math.floor(progress*4))];
 if(status.textContent!==s)status.textContent=s;
 const seconds=Math.ceil(remaining/1000);
 if(seconds!==oldSeconds){oldSeconds=seconds;number.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
 age+=last?Math.min(now-last,70)*.001:0;last=now;
 if(!inGallery){
  if(world)world.draw(progress,age,now,x,y,reduce.matches,state);
  else graphic.style.setProperty('--p',String(progress));
 }
 requestAnimationFrame(paint);
}
if(inGallery){gallery.open();thumbRequest=requestAnimationFrame(makeThumb);}
else {pick(Object.hasOwn(text,initial)?initial:island);back.hidden=false;}
requestAnimationFrame(paint);
