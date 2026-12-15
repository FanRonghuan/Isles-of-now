const clamp=(a,min=0,max=1)=>Math.max(min,Math.min(max,a));
const mod=(a,n)=>((a%n)+n)%n;
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const AUTO_AFTER=4200;

export function createGallery({root,reel,reduce,items,onSelect,windPreview=false,bloomPreview=false,rimPreview=false}){
 const n=items.length;
 const wind=windPreview?createReelWind(reel,reduce):null;
 const bloom=bloomPreview?createReelBloom(reel,reduce):null;
 const panels=items.map(({key,name})=>{
  const card=document.createElement('button');card.type='button';
  card.className='reel-isle';card.dataset.isleChoice=key;card.setAttribute('aria-label',name);
  const art=document.createElement('span');art.className='reel-art';art.setAttribute('aria-hidden','true');
  const tile=document.createElement('span');tile.className='reel-placeholder icon '+key;
  const img=document.createElement('img');img.alt='';img.draggable=false;img.hidden=true;
  art.append(tile,img);card.append(art);reel.append(card);
  return {card,img,tile,key};
 });
 const rimGlow=rimPreview?createReelRim(reel,panels,reduce):null;
 let active=false,raf=0,last=0,offset=0,target=0,velocity=0,step=180,diam=190;
 let w=0,h=0,row=.57,drag=null,wheel=null,selection=null,blockClick=0;
 let swept=false,lastWind=0,windDirection=1,pointerX=null;
 let hover=false,focused=-1,autoAt=0,manual=false,current=-1;
 const slot=(i,pos=offset)=>mod(i-pos+n/2,n)-n/2;
 const nearest=(i,pos)=>pos+slot(i,pos);
 const chosenSize=()=>Math.max(diam*1.1,Math.min(w*.92,h*.9,760));
 function measure(){
  if(!active)return;
  w=reel.clientWidth;h=reel.clientHeight;
  row=parseFloat(getComputedStyle(root).getPropertyValue('--reel-row'))/100||.57;
  step=w<640?clamp(w*.42,110,210):clamp(w*.165,139,320);
  diam=Math.min(step*1.22,h*.50);
  reel.style.setProperty('--disc',diam+'px');
  wind?.resize(w,h);bloom?.resize(w,h);
 }
 function layout(i){
  const q=slot(i),d=Math.abs(q),c=1-ease(0,1.78,d),rim=ease(0,.45,n/2-d);
  const x=Math.sign(q)*step*(.895*d+.105*(1-Math.exp(-d*1.7)));
  const y=reduce.matches?0:(1-c)*Math.min(20,diam*.065)+Math.min(d,3)*1.5;
  const k=reduce.matches?mix(.88,1.14,c):mix(.78,1.19,c);
  const turn=reduce.matches?0:clamp(q*2.8,-8,8);
  return {x,y,k,turn,alpha:mix(.49,1,c)*rim,z:4+Math.round(50*c),c};
 }
 function compose(i,{x,y,k,turn,alpha,z}){
  const {card}=panels[i];
  card.style.transform='translate(-50%,-50%) translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) rotate('+turn.toFixed(2)+'deg) scale('+k.toFixed(4)+')';
  card.style.opacity=alpha.toFixed(3);card.style.zIndex=z;
  card.style.pointerEvents=alpha<.055?'none':'';
 }
 function windAtCenter(now,direction,settled=false){
  if(!wind||reduce.matches||document.hidden||w<=0)return;
  const i=mod(Math.round(offset),n),q=layout(i);
  wind.add({x:w/2+q.x,y:h*row+q.y+diam*q.k*.035,size:diam*q.k,direction,key:items[i].key,now,settled});
 }
 function markCenter(i){
  if(current===i)return;
  if(current>=0)panels[current].card.removeAttribute('aria-current');
  current=i;
  panels[current].card.setAttribute('aria-current','true');
 }
 function settle(dt){
  if(reduce.matches){offset=target;velocity=0;return;}
  // Analytical critically-damped spring: carries release velocity without overshooting.
  const k=wheel?23:13,d=offset-target,b=velocity+k*d,f=Math.exp(-k*dt);
  offset=target+(d+b*dt)*f;
  velocity=(velocity-k*b*dt)*f;
  if(Math.abs(target-offset)<.00045&&Math.abs(velocity)<.008){offset=target;velocity=0;}
 }
 function resolveWheel(now){
  if(!wheel||now-wheel.t<125)return;
  let end=Math.round(wheel.pos);
  if(end===wheel.start&&Math.abs(wheel.sum)>.13)end+=Math.sign(wheel.sum);
  target=end;wheel=null;
 }
 function frame(now){
  if(!active)return;
  const dt=last?Math.min(.055,(now-last)*.001):0;last=now;
  if(selection){
   const elapsed=now-selection.start;
   const align=ease(0,430,elapsed),zoom=ease(174,655,elapsed),fade=ease(115,458,elapsed);
   const size=chosenSize();
   for(let i=0;i<n;i++){
    const q=selection.from[i];
    if(i===selection.i){
     compose(i,{x:q.x*(1-align),y:mix(q.y,(.5-row)*h,align),k:mix(mix(q.k,Math.max(1.19,q.k),align),size/diam,zoom),turn:q.turn*(1-align),alpha:mix(q.alpha,1,align),z:100});
    }else{
     const direction=Math.sign(q.x-selection.from[selection.i].x)||1;
     compose(i,{...q,x:q.x+direction*step*.86*fade,k:q.k*(1-.15*fade),alpha:q.alpha*(1-fade)});
    }
   }
   if(elapsed>=660){onSelect(items[selection.i].key,{x:w/2,y:h*.5,size});return;}
  }else{
   resolveWheel(now);
   if(!reduce.matches&&!manual&&!drag&&!wheel&&!hover&&focused<0&&now>=autoAt){
    target=Math.round(target)+1;autoAt=now+AUTO_AFTER;
   }
   if(!drag?.moved)settle(dt);
   if(!drag&&!wheel&&Math.abs(offset)>8*n){
    const lap=Math.trunc(offset/n)*n;offset-=lap;target-=lap;
   }
   markCenter(mod(Math.round(offset),n));
   if(rimGlow){
    const poses=panels.map((_,i)=>layout(i));
    for(let i=0;i<n;i++)compose(i,poses[i]);
    rimGlow.draw(poses,w,h*row,diam,dt);
   }else for(let i=0;i<n;i++)compose(i,layout(i));
   if(swept&&!drag&&!wheel&&Math.abs(target-offset)<.021&&Math.abs(velocity)<.22){
    swept=false;windAtCenter(now,windDirection,true);
   }
  }
  wind?.draw(now);bloom?.draw(now);
  raf=requestAnimationFrame(frame);
 }
 function choose(i){
  if(!active||selection||performance.now()<blockClick)return;
  if(reduce.matches){onSelect(items[i].key);return;}
  selection={i,start:performance.now(),from:panels.map((_,j)=>layout(j))};
  drag=null;wheel=null;swept=false;wind?.clear();bloom?.clear();rimGlow?.clear();root.classList.remove('is-dragging');
  root.classList.add('is-selecting');
 }
 panels.forEach(({card},i)=>{
  card.addEventListener('click',()=>choose(i));
  card.addEventListener('blur',()=>{if(focused===i)focused=-1;});
  card.addEventListener('focus',()=>{
   if(!active||selection||!card.matches(':focus-visible'))return;
   manual=true;focused=i;wheel=null;target=nearest(i,offset);
  });
 });
 reel.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover=true;if(e.pointerType!=='touch')rimGlow?.follow(e);});
 reel.addEventListener('pointerleave',e=>{
  bloom?.lift();rimGlow?.lift();
  if(e.pointerType==='mouse'){hover=false;pointerX=null;if(!manual)autoAt=performance.now()+2200;}
 });
 reel.addEventListener('wheel',e=>{
  if(e.ctrlKey||!active||selection||drag)return;
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(!delta)return;
  e.preventDefault();manual=true;
  const now=performance.now();
  if(!wheel)wheel={start:Math.round(offset),pos:offset,sum:0,t:now};
  const advance=clamp(delta*(e.deltaMode===1?31:e.deltaMode===2?w:1)/step,-1.28,1.28);
  wheel.pos+=advance;wheel.sum+=advance;wheel.t=now;
  if(wind&&Math.abs(advance)>.03){
   swept=true;windDirection=-Math.sign(advance);
   if(now-lastWind>160){windAtCenter(now,windDirection);lastWind=now;}
  }
  target=wheel.pos;
 },{passive:false});
 reel.addEventListener('pointerdown',e=>{
  if(!active||selection||!e.isPrimary||e.button!==0||drag)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,offset,moved:false,prev:e.clientX,t:e.timeStamp,v:0};
  wheel=null;target=offset;velocity=0;
 });
 reel.addEventListener('pointermove',e=>{
  if(selection||!active)return;
  if(!drag){
   if(e.pointerType!=='touch'){
    bloom?.follow(e,h*row,diam,items[mod(Math.round(offset),n)].key);
    rimGlow?.follow(e);
   }
   if(wind&&e.pointerType==='mouse'){
    const now=performance.now(),previous=pointerX;
    pointerX=e.clientX;
    const bounds=reel.getBoundingClientRect();
    if(Math.abs(e.clientY-bounds.top-h*row)<diam*.34&&Math.abs(e.clientX-bounds.left-w/2)<step*.91&&now-lastWind>850){
     windAtCenter(now,Math.sign(e.clientX-(previous??w/2+bounds.left))||1,true);
     lastWind=now;
    }
   }
   return;
  }
  if(e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved){
   if(e.pointerType==='touch'&&Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)*1.20){
    drag=null;target=Math.round(offset);return;
   }
   if(Math.abs(dx)<6)return;
   drag.moved=true;manual=true;
   reel.setPointerCapture(e.pointerId);root.classList.add('is-dragging');
  }
  offset=target=drag.offset-dx/step;
  rimGlow?.follow(e);
  bloom?.follow(e,h*row,diam,items[mod(Math.round(offset),n)].key);
  const span=e.timeStamp-drag.t;
  if(span>0)drag.v=mix(drag.v,clamp((drag.prev-e.clientX)/step/(span/1000),-11,11),.63);
  if(wind){
   const now=performance.now();
   if(e.clientX!==drag.prev)windDirection=Math.sign(e.clientX-drag.prev);
   swept=true;
   if(now-lastWind>135){windAtCenter(now,windDirection);lastWind=now;}
  }
  drag.prev=e.clientX;drag.t=e.timeStamp;
 });
 function endDrag(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.moved){
   if(e.pointerType==='touch'){bloom?.lift();rimGlow?.lift();}
   const gap=Math.max(0,e.timeStamp-drag.t);
   const v=e.type!=='pointerup'||gap>115?0:drag.v*Math.exp(-gap/90);
   target=Math.round(offset+clamp(v*.22,-2.05,2.05));
   velocity=reduce.matches?0:v*.8;
   blockClick=performance.now()+200;
  }else target=Math.round(offset);
  drag=null;root.classList.remove('is-dragging');
  if(!manual)autoAt=performance.now()+AUTO_AFTER;
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,endDrag);
 root.addEventListener('keydown',e=>{
  if(!active||selection||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
  e.preventDefault();manual=true;wheel=null;
  target=Math.round(target)+(e.key==='ArrowLeft'?-1:1);
  if(focused>=0)panels[mod(target,n)].card.focus({preventScroll:true});
 });
 new ResizeObserver(measure).observe(reel);
 return {
  open(key,focus=false){
   active=true;selection=null;drag=null;wheel=null;swept=false;pointerX=null;lastWind=-Infinity;wind?.clear();bloom?.clear();rimGlow?.clear();last=0;hover=false;focused=-1;velocity=0;manual=Boolean(key);autoAt=performance.now()+2500;
   root.classList.remove('is-selecting','is-dragging');measure();
   if(key){const i=items.findIndex(o=>o.key===key);if(i>=0){offset=target=i;if(focus)panels[i].card.focus({preventScroll:true});}}
   else target=Math.round(offset);
   if(raf)cancelAnimationFrame(raf);frame(performance.now());
  },
  stop(){active=false;selection=null;drag=null;wheel=null;swept=false;wind?.clear();bloom?.clear();rimGlow?.clear();root.classList.remove('is-dragging');cancelAnimationFrame(raf);raf=0;},
  setImage(key,src){
   const p=panels.find(x=>x.key===key);if(!p)return;
   p.img.addEventListener('load',()=>{p.img.hidden=false;p.tile.hidden=true;},{once:true});
   p.img.src=src;
  }
 };
}

// An SVG rides with each transformed disc, so the light is on the object rather than the screen.
function createReelRim(reel,panels,reduce){
 const ns='http://www.w3.org/2000/svg',tau=Math.PI*2,centerY=55.7,rx=43.0,ry=30.0;
 const palette={meadow:'#bce19a',coast:'#ffe3a1',pond:'#92f5db',wheat:'#ffe3a2',
  surf:'#89e9f5',snow:'#c9e5ff',coffee:'#ffc184',moon:'#e5dbff'};
 const segment=(a,r)=>[50+rx*r*Math.cos(a),centerY+ry*r*Math.sin(a)].map(x=>x.toFixed(2)).join(' ');
 const parts=panels.map(({card,key})=>{
   const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');
   svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.classList.add('reel-rim');
   const art=card.querySelector('.reel-art');art.append(svg);
   svg.style.setProperty('--rim-light',palette[key]??'#fff2c7');
   const lines=[0,1,2,3,4].map(i=>{
    const path=document.createElementNS(ns,'path');path.setAttribute('class',i===0?'rim-halo':'rim-arc');
    svg.append(path);return path;
   });
   const ticks=Array.from({length:5},()=>{
    const path=document.createElementNS(ns,'path');path.setAttribute('class','rim-tick');svg.append(path);return path;
   });
   return {svg,lines,ticks,alpha:0,theta:0,dir:1,aim:0};
 });
 let point=null,active=-1;
 function follow(e){
  if(reduce.matches)return;
  const bounds=reel.getBoundingClientRect();
  point={x:e.clientX-bounds.left,y:e.clientY-bounds.top};
 }
 function lift(){point=null;}
 function clear(){
  point=null;active=-1;
  for(const p of parts){p.alpha=0;p.svg.removeAttribute('data-lit');p.svg.style.opacity='0';}
 }
 function draw(poses,w,row,diam,dt){
  if(reduce.matches){if(active>=0||parts.some(p=>p.alpha))clear();return;}
  let hit=-1,theta=0,z=-Infinity;
  if(point){
   for(let i=0;i<poses.length;i++){
    const q=poses[i];if(q.alpha<.12||q.z<z)continue;
    const x=point.x-w*.5-q.x,y=point.y-row-q.y,r=-q.turn*Math.PI/180;
    const c=Math.cos(r),s=Math.sin(r),d=diam*q.k;
    const u=(x*c-y*s)*100/d/rx,v=((x*s+y*c)*100/d+50-centerY)/ry;
    if(u*u+v*v>1.13)continue;
    if(q.z===z&&hit>=0&&Math.abs(q.x)>Math.abs(poses[hit].x))continue;
    hit=i;z=q.z;theta=u*u+v*v<.019?(active===i?parts[i].aim:Math.PI*.5):Math.atan2(v,u);
   }
  }
  for(let i=0;i<parts.length;i++){
   const p=parts[i],on=i===hit;
   if(!on&&p.alpha===0)continue;
   if(on){
    p.aim=theta;
    if(p.alpha<.018)p.theta=theta;
    const delta=mod(theta-p.theta+Math.PI,tau)-Math.PI;
    if(Math.abs(delta)>.095)p.dir=Math.sign(delta);
    p.theta+=delta*(1-Math.exp(-19*dt));
   }
   p.alpha+=(Number(on)-p.alpha)*(1-Math.exp(-(on?17:11)*dt));
   if(!on&&p.alpha<.016){p.alpha=0;p.svg.removeAttribute('data-lit');p.svg.style.opacity='0';continue;}
   p.svg.dataset.lit=on?'true':'fading';p.svg.style.opacity=p.alpha.toFixed(3);
   const a=p.theta,dir=p.dir,start=a-dir*.63,end=a+dir*.23;
   const arc=(from,to)=>'M'+segment(from,1)+' A'+rx+' '+ry+' 0 0 '+(to>from?1:0)+' '+segment(to,1);
   p.lines[0].setAttribute('d',arc(start,end));
   for(let k=1;k<p.lines.length;k++){
    const from=mix(start,end,(k-1)/4),to=mix(start,end,k/4);
    p.lines[k].setAttribute('d',arc(from,to));p.lines[k].style.opacity=[0,.53,.82,1,.84][k];
   }
   const unit=tau/48,center=Math.round((a-dir*.07)/unit);
   for(let j=0;j<5;j++){
    const tick=(center+j-2)*unit;
    p.ticks[j].setAttribute('d','M'+segment(tick,1.025)+' L'+segment(tick,j===2?1.092:1.069));
    p.ticks[j].style.opacity=[.36,.75,1,.75,.36][j];
   }
  }
  active=hit;
 }
 return {follow,lift,clear,draw};
}

// Optional and inert: composited above the reel, never handles input.
function createReelWind(reel,reduce){
 if(reduce.matches)return null;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return null;
 canvas.className='reel-wind';
 canvas.setAttribute('aria-hidden','true');
 canvas.dataset.active='false';
 reel.append(canvas);
 const hues={meadow:'203,234,185',coast:'162,216,254',pond:'156,249,225',wheat:'250,218,154',surf:'176,242,245',snow:'212,234,255',coffee:'255,213,157',moon:'219,212,255'};
 let w=0,h=0,bursts=[],painted=false;
 const ink=(rgb,a)=>'rgba('+rgb+','+clamp(a)+')';
 function clear(){
  bursts=[];
  if(painted)ctx.clearRect(0,0,w,h);
  if(canvas.dataset.active!=='false')canvas.dataset.active='false';
  painted=false;
 }
 function resize(width,height){
  if(width===w&&height===h)return;
  clear();w=width;h=height;
  const dpr=Math.min(1.5,devicePixelRatio||1);
  canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);
 }
 function add(b){
  if(reduce.matches||document.hidden)return;
  if(!b.settled)bursts=bursts.filter(old=>old.settled||Math.abs(b.x-old.x)>b.size*.33||b.now-old.now>260);
  if(bursts.length>=4)bursts.shift();
  bursts.push({...b,life:b.settled?820:530,hue:hues[b.key]||'221,227,211'});
  canvas.dataset.active='true';
 }
 function draw(now){
  if(reduce.matches||document.hidden){clear();return;}
  if(!bursts.length){if(painted)clear();return;}
  ctx.clearRect(0,0,w,h);painted=true;
  ctx.lineCap='round';
  bursts=bursts.filter(b=>now-b.now<b.life);
  for(const b of bursts){
   const q=clamp((now-b.now)/b.life),out=1-(1-q)**2;
   const a=Math.min(1,q*10)*(1-q)**1.28;
   const rx=b.size*.419,ry=b.size*.253;
   const x=b.x+b.direction*out*b.size*(b.settled?.065:.18);
   const y=b.y-out*b.size*.035;
   const start=(b.direction>0?2.57:.57)+b.direction*out*(b.settled?1.74:1.08);
   const length=(b.settled?1.10:.72)*(1-.37*q),end=start+b.direction*length;
   for(let j=0;j<16;j++){
    const from=start+(end-start)*j/16,to=start+(end-start)*(j+1.23)/16;
    const taper=Math.sin((j+.7)/16.7*Math.PI)**1.13;
    ctx.strokeStyle=ink(b.hue,a*taper*(b.settled?.90:.57));
    ctx.lineWidth=(b.settled?1.45:1.06)*(.62+.38*taper);
    ctx.beginPath();ctx.ellipse(x,y,rx+8*q,ry+6*q,0,from,to,b.direction<0);ctx.stroke();
   }
   for(let j=0;j<(b.settled?9:5);j++){
    const ang=start+b.direction*(.19+j*.122);
    const apart=(3+(j%3)*5)+out*(9+(j%4)*7);
    const dx=x+Math.cos(ang)*(rx+apart)+b.direction*out*(j%3)*5;
    const dy=y+Math.sin(ang)*(ry+apart*.74)-(j%3)*2;
    const s=j%4===0?1.75:.85+(j%3)*.35;
    ctx.fillStyle=ink(b.hue,a*(j%3===0?.88:.52));
    ctx.beginPath();ctx.ellipse(dx,dy,s*(1.20+.5*out),s*.67,b.direction*.24,0,Math.PI*2);ctx.fill();
   }
  }
  if(!bursts.length)clear();
 }
 return {add,draw,resize,clear};
}

// A cursor sows real flower silhouettes, not tiny dots or a cursor skin.
function createReelBloom(reel,reduce){
 if(reduce.matches)return null;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return null;
 canvas.className='reel-wind reel-bloom';canvas.setAttribute('aria-hidden','true');
 canvas.dataset.active='false';reel.append(canvas);
 const palettes={
  meadow:[['#fff3de','#ffd1c6','#d58c88'],['#fffbe9','#eadab0','#b7955a'],['#f1ebff','#cbbae9','#8570ad']],
  coast:[['#e0f2fc','#a4d5eb','#5787ae'],['#fff5dc','#e7c8aa','#bd8d79'],['#f9e9fe','#bea9e9','#8170b2']],
  pond:[['#ffeff2','#f5b4cc','#b46991'],['#fff9e7','#f6d2bf','#c78f7a'],['#e4fff0','#b6dccc','#759e9c']],
  wheat:[['#fff4d5','#f3c686','#b6804a'],['#fff1e3','#edb2a1','#b67665'],['#fffce9','#ead7a8','#a3905d']],
  surf:[['#fff1de','#f3baac','#cf8979'],['#eafffb','#afdbd9','#6fa0ac'],['#fffbec','#f3dbab','#b89a62']],
  snow:[['#f4fcff','#b8d9f5','#8297ba'],['#fff4ff','#e0bdea','#a17bb5'],['#fff7e8','#e5d5be','#a89b81']],
  coffee:[['#fff5df','#e9b994','#b37f65'],['#fff4ec','#f0c5ba','#af8075'],['#fff8e5','#eccb9a','#ab8054']],
  moon:[['#ffeff8','#e6bbdf','#a77da5'],['#edf4ff','#c6c8f1','#8f89b4'],['#fff8e5','#e5d3af','#ae977e']]
 };
 const random=(a,b)=>a+(b-a)*Math.random(),tau=Math.PI*2;
 let w=0,h=0,previous=null,trail=0,flowers=[],painted=false;
 function lift(){previous=null;trail=0;}
 function clear(){
  flowers=[];lift();
  if(painted)ctx.clearRect(0,0,w,h);
  canvas.dataset.active='false';painted=false;
 }
 function resize(width,height){
  if(width===w&&height===h)return;
  clear();w=width;h=height;
  const dpr=Math.min(1.5,devicePixelRatio||1);
  canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);
 }
 function grow(x,y,dir,now,diam,key,small=false){
  const p=palettes[key]??palettes.meadow,kind=Math.floor(random(0,3));
  const a=clamp(diam*.076,15,25)*random(.86,1.14)*(small?.56:1);
  if(flowers.length>=27)flowers.shift();
  flowers.push({x,y,dir,born:now,life:random(1290,1660)*(small?.89:1),a,kind,colors:p[Math.floor(random(0,3))],spin:random(0,tau),drift:random(10,25),small});
  canvas.dataset.active='true';
 }
 function follow(e,row,diam,key){
  if(reduce.matches||document.hidden||!w||!h)return;
  const r=reel.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(y<Math.max(row-diam*.40,h*.37)||y>row+diam*.42||x<10||x>w-10){lift();return;}
  const now=performance.now();
  if(!previous||now-previous.now>285){
   grow(x,y-13,1,now,diam,key);
   grow(x-19,y+14,-1,now+45,diam,key,true);
   grow(x+22,y-21,1,now+85,diam,key,true);
   previous={x,y,now};return;
  }
  const from=previous,dx=x-from.x,dy=y-from.y,len=Math.hypot(dx,dy),dir=Math.sign(dx)||1;
  const gap=clamp(diam*.12,25,44);
  if(len>0){
   const start=Math.max(0,gap-trail),points=Math.max(0,1+Math.floor((len-start)/gap));
   for(let m=Math.max(0,points-5);m<points;m++){
    const t=(start+m*gap)/len,ex=mix(from.x,x,t),ey=mix(from.y,y,t);
    grow(ex,ey+random(-20,11),dir,now,diam,key);
    if(Math.random()<.48)grow(ex+random(-13,13),ey+random(17,26),dir,now+50,diam,key,true);
   }
   trail=(trail+len)%gap;
  }
  previous={x,y,now};
 }
 function petal(kind,open,colors){
  const wide=kind===0?.45:kind===1?.27:.34;
  const tip=mix(.65,1,open);
  ctx.beginPath();ctx.moveTo(-.11,.12);
  ctx.bezierCurveTo(-wide*.83,-.21,-wide*1.14,-tip*.83,-wide*.43,-tip*.99);
  ctx.bezierCurveTo(-wide*.12,-tip*.99,-wide*.12,-tip*.93,0,-tip*(kind===0?.94:1.02));
  ctx.bezierCurveTo(wide*.12,-tip*.96,wide*.19,-tip*1.04,wide*.44,-tip);
  ctx.bezierCurveTo(wide*1.31,-tip*.74,wide*.85,-.19,.11,.12);
  ctx.closePath();
  const fill=ctx.createLinearGradient(0,-tip,0,.1);
  fill.addColorStop(0,colors[0]);fill.addColorStop(.56,colors[1]);fill.addColorStop(1,colors[2]);
  ctx.fillStyle=fill;ctx.fill();
  ctx.strokeStyle='#fff9eabb';ctx.lineWidth=.016;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-.018,.02);
  ctx.quadraticCurveTo(-.07,-tip*.42,-.061,-tip*.74);
  ctx.strokeStyle='#fffdf478';ctx.lineWidth=.015;ctx.stroke();
 }
 function leaf(side){
  ctx.beginPath();ctx.moveTo(side*.07,.05);ctx.quadraticCurveTo(side*.63,.05,side*.97,.37);
  ctx.quadraticCurveTo(side*.23,.55,side*.07,.05);ctx.fillStyle=side>0?'#8eb79e':'#64877d';ctx.fill();
  ctx.beginPath();ctx.moveTo(side*.08,.11);ctx.quadraticCurveTo(side*.50,.21,side*.79,.34);
  ctx.lineWidth=.024;ctx.strokeStyle='#d3dfbcaa';ctx.stroke();
 }
 function draw(now){
  if(reduce.matches||document.hidden){if(flowers.length||painted)clear();return;}
  if(!flowers.length){if(painted)clear();return;}
  ctx.clearRect(0,0,w,h);painted=true;
  flowers=flowers.filter(f=>now-f.born<f.life);
  for(const f of flowers){
   const age=now-f.born;if(age<0)continue;
   const q=clamp(age/f.life),scale=ease(0,.17,q),shed=ease(.57,1,q);
   const alpha=ease(0,.072,q)*(1-ease(.74,1,q));
   const s=f.a*(.27+.73*scale), x=f.x+f.dir*f.drift*q, y=f.y-20*q;
   ctx.save();ctx.translate(x,y);ctx.scale(s,s*.91);
   ctx.globalAlpha=alpha;
   if(!f.small){ctx.save();ctx.rotate(f.dir*.28);leaf(-1);leaf(1);ctx.restore();}
   ctx.rotate(f.spin+f.dir*q*.36);
   const n=[5,8,6][f.kind];
   for(let j=0;j<n;j++){
    ctx.save();ctx.rotate(j*tau/n+.057*Math.sin(j*17+f.spin));
    const sep=shed*(.38+(j%3)*.13);
    ctx.translate(f.dir*sep*.18,-sep);ctx.rotate((j%2?1:-1)*shed*.35);
    ctx.scale(j%3===0?.93:1,j%3===1?.91:1);
    if(j%2)ctx.globalAlpha*=.91;
    petal(f.kind,scale,f.colors);ctx.restore();
   }
   ctx.globalAlpha=alpha*(1-shed);
   ctx.beginPath();ctx.arc(0,0,f.kind===1?.225:.177,0,tau);
   ctx.fillStyle=f.kind===1?'#d6a963':'#ac7768';ctx.fill();
   for(let j=0;j<10;j++){
    const a=j*tau/10,r=.089+(j%2)*.049;
    ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,.026+(j%2)*.009,0,tau);
    ctx.fillStyle=j%2?'#fff3bc':'#f6d99a';ctx.fill();
   }
   ctx.restore();
  }
  if(!flowers.length)clear();
 }
 return {resize,clear,lift,follow,draw};
}
