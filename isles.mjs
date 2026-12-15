import * as T from './vendor/three.module.min.js';
const TAU=Math.PI*2, R=2.34;
const m=(color, extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
const mesh=(g,b,mat,x=0,y=0,z=0)=>{const o=new T.Mesh(b,mat);o.position.set(x,y,z);g.add(o);return o;};
const cyl=(g,a,b,h,y,mat)=>mesh(g,new T.CylinderGeometry(a,b,h,110),mat,0,y);
const c=(x)=>new T.Color(x);
const rng=(seed)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const cap=(x)=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const v=cap((x-a)/(b-a));return v*v*(3-2*v);};
const rad=(x,z)=>(Math.atan2(x,-z)+TAU)%TAU;
const hill=(x,z)=>.032+.12*Math.exp(-((x+.95)**2+(z+.75)**2)*.77)+.025*Math.sin(x*2.8+z)*Math.cos(z*2.1);

function disk(radius,rings,n,height){
 const v=[0,height(0,0),0],idx=[];
 for(let j=1;j<=rings;j++)for(let i=0;i<n;i++){
   const p=i*TAU/n,x=Math.sin(p)*radius*j/rings,z=-Math.cos(p)*radius*j/rings;
   v.push(x,height(x,z),z);
 }
 for(let i=0;i<n;i++)idx.push(0,1+(i+1)%n,1+i);
 for(let j=1;j<rings;j++)for(let i=0;i<n;i++){
   const a=(j-1)*n+1+i,b=(j-1)*n+1+(i+1)%n,d=j*n+1+i,e=j*n+1+(i+1)%n;
   idx.push(a,b,d,b,e,d);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.setIndex(idx);geo.computeVertexNormals();
 return geo;
}
function pedestal(g,theme){
 const cfg={
  meadow:['#735238','#4a392f','#99754f'],
  coast:['#163341','#102832','#285a65'],
  pond:['#767e57','#48564b','#b2a478']
 }[theme];
 cyl(g,2.05,1.95,.13,-.475,m(cfg[1]));
 cyl(g,2.31,2.04,.24,-.318,m(cfg[0]));
 cyl(g,2.34,2.31,.12,-.138,m(cfg[2]));
 // A gently irregular sediment band around the outer edge.
 const edge=new T.TorusGeometry(2.22,.012,5,110);edge.rotateX(Math.PI/2);
 mesh(g,edge,m(cfg[1]),0,-.296);
}
function marks(g,paint){
 const positions=[], colors=[];
 const idle=c('#d8ccd1'), lit=c(paint), geo=new T.BufferGeometry();
 for(let i=0;i<60;i++){
   const a=i*TAU/60,len=i%5===0?.12:.06;
   for(const rr of [2.58,2.58+len]){positions.push(Math.sin(a)*rr,-.04,-Math.cos(a)*rr);colors.push(idle.r,idle.g,idle.b);}
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 const col=new T.Float32BufferAttribute(colors,3);geo.setAttribute('color',col);
 g.add(new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.8})));
 const marker=mesh(g,new T.SphereGeometry(.038,8,6),new T.MeshBasicMaterial({color:lit}),0,-.04,-2.57);
 const dim=idle.clone().multiplyScalar(.44);
 let old=-1;
 return p=>{
   const n=Math.floor(p*60+1e-7);
   if(n!==old){old=n;for(let i=0;i<60;i++){const q=i<n?lit:(i%5===0?idle:dim);col.setXYZ(i*2,q.r,q.g,q.b);col.setXYZ(i*2+1,q.r,q.g,q.b);}col.needsUpdate=true;}
   marker.position.set(Math.sin(TAU*p)*2.58,-.04,-Math.cos(TAU*p)*2.58);
 };
}
function colorGeo(geo, f){
 const pos=geo.getAttribute('position'), out=[];
 for(let i=0;i<pos.count;i++){const co=f(pos.getX(i),pos.getY(i),pos.getZ(i),i);out.push(co.r,co.g,co.b);}
 geo.setAttribute('color',new T.Float32BufferAttribute(out,3));return geo;
}
function stamp(g,geo,mat,transform,colors){
 const o=new T.InstancedMesh(geo,mat,transform.length);
 const dummy=new T.Object3D();
 for(let i=0;i<transform.length;i++){
   const [x,y,z,sx,sy,sz,ry=0,rx=0,rz=0]=transform[i];
   dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
   o.setMatrixAt(i,dummy.matrix);
   if(colors)o.setColorAt(i,colors[i]);
 }
 o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;
 g.add(o);return o;
}
function boulders(g,seed,rr,n,theme='',rj=.19){
 const random=rng(seed), ps=[],cs=[];
 const colors=(theme==='coast'?['#506575','#71818b','#344652']:['#b1ab8b','#7a8a75','#555e58','#a7a28e']).map(c);
 for(let i=0;i<n;i++){
   const a=random()*TAU,d=rr+(random()-.5)*rj,r=.055+random()*.17;
   const x=Math.cos(a)*d,z=Math.sin(a)*d;
   ps.push([x,theme==='meadow'?hill(x,z):.004,z,r*(.9+random()),r*(.55+random()*.52),r,a,random()*.64]);
   cs.push(colors[Math.floor(random()*colors.length)]);
 }
 return stamp(g,new T.IcosahedronGeometry(1,1),m('#fff'),ps,cs);
}
function pathFan(g,r,color){
 const pts=[0,.02,0],n=24;
 for(let i=0;i<=n;i++){const a=((i/n)-.5)*.18;pts.push(Math.sin(a)*r,.02,-Math.cos(a)*r);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 const inds=[];for(let i=1;i<=n;i++)inds.push(0,i+1,i);geo.setIndex(inds);
 const fan=mesh(g,geo,new T.MeshBasicMaterial({color,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
 fan.renderOrder=4;
 return fan;
}
function meadow(){
 const g=new T.Group();pedestal(g,'meadow');const dial=marks(g,'#f5eac9');
 const rimMats=g.children.filter(o=>o.isMesh).slice(0,4).map((o,i)=>[o.material,o.material.color.clone(),c(['#697591','#465673','#a9bad4','#6d7d9c'][i])]);
 const rand=rng(581);
 const soilGeo=colorGeo(disk(R,24,100,hill),()=>c('#94c6a0'));
 mesh(g,soilGeo,m('#fff',{vertexColors:true}),0,-.005);
 const rocks=boulders(g,71,2.16,43,'meadow',.3);
 const rockColors=new Float32Array(rocks.instanceColor.array), rockFrost=c('#c7d8ec');
 const stones=[],stoneColors=[];
 const clear=(x,z)=>.40*Math.exp(-((x+.31)**2+(z-.10)**2)*4.5)
   +.22*Math.exp(-((x-.95)**2+(z+.52)**2)*6.8);
 for(const [x,z,r] of [[-.42,.44,.17],[.78,-.52,.12],[-1.12,-.34,.105],[-.13,1.54,.12]]){
   for(let j=0;j<9;j++){
     const a=rand()*TAU,d=r*Math.sqrt(rand()),sx=x+Math.sin(a)*d,sz=z+Math.cos(a)*d, q=.015+rand()*.032;
     stones.push([sx,hill(sx,sz)+.008,sz,q*1.1,q*.38,q,rand()*TAU]);
     stoneColors.push(c('#879185').lerp(c('#d5c9b5'),rand()));
   }
 }
 stamp(g,new T.IcosahedronGeometry(1,0),m('#fff'),stones,stoneColors);
 const tr=[],cols=[],meta=[];
 for(let i=0;i<17000;i++){
   const a=TAU*rand(),r=2.28*Math.sqrt(rand()),x=r*Math.sin(a),z=-r*Math.cos(a);
   if(rand()<clear(x,z)*.80)continue;
   const clump=.53+.35*Math.sin(x*11+z*5)*Math.sin(z*9-x*4);
   if(rand()>.55+clump*.48)continue;
   const size=.52+rand()*.96, h=(.53+clump*.65)*size, hue=rand();
   tr.push([x,hill(x,z),z,size,h,size,a,rand()*.25-.1,(rand()-.5)*.28]);
   cols.push(c('#3d6d3c').lerp(c('#b6d86b'),hue*.89));
   meta.push([a,hue]);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([-.023,0,0,.023,0,0,.012,.086,.018,-.014,.076,.014,.001,.166,.062],3));
 geo.setIndex([0,1,2,0,2,3,3,2,4]);geo.computeVertexNormals();
 geo.setAttribute('color',new T.Float32BufferAttribute([.42,.49,.45,.48,.55,.51,.84,.91,.88,.79,.87,.84,1,.99,.98],3));
 const grassMat=m('#fff',{side:T.DoubleSide,vertexColors:true});
 const motion={time:{value:0},turn:{value:0},gust:{value:0},season:{value:0}};
 // The same broad crescent drives directional bending and the light on the grass.
 const hook=r=>-.42*(1-smooth(.16,2.52,r))+.09*Math.sin(r*1.6);
 const windGLSL=`
 float bendArc(float r){return -.42*(1.-smoothstep(.16,2.52,r))+.09*sin(r*1.6);}
 vec3 windShape(vec2 q,float turn,float strength){
   float r=length(q),heading=atan(q.x,-q.y);
   float curve=bendArc(r)+.085*sin(r*4.+heading*2.);
   float phase=turn-heading-curve;
   float d=atan(sin(phase),cos(phase));
   float swell=exp(-pow(abs((d+.07)*3.8),2.))*smoothstep(.22,.76,r)*strength;
   float shadow=exp(-pow(abs((d-.34)*2.42),2.))*smoothstep(.24,.84,r)*strength;
   float returnWave=exp(-pow(abs((d-.87)*3.3),2.))*smoothstep(.2,.7,r)*strength;
   return vec3(swell,shadow,returnWave);
 }
 `;
 grassMat.onBeforeCompile=(s)=>{
   Object.assign(s.uniforms,{uWind:motion.time,uTurn:motion.turn,uGust:motion.gust,uSeason:motion.season});
   s.vertexShader='uniform float uWind,uTurn,uGust,uSeason; varying float vMeadowLight;\n'+windGLSL+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 q=instanceMatrix[3].xz;
   float pocket=sin(dot(q,vec2(4.4,-2.7))+.55*sin(q.y*6.1));
   float ripple=sin(dot(q,vec2(10.8,7.3))+q.y*q.x*5.);
   float phaseLag=.079*pocket+.037*ripple;
   vec3 wave=windShape(q,uTurn-phaseLag,uGust);
   vec2 tangent=normalize(vec2(-q.y,q.x)+vec2(.0001));
   vec2 radial=normalize(q+vec2(.0001));
   vec2 dir=normalize(tangent+radial*(.18+.18*pocket));
   vec2 along=vec2(dot(normalize(instanceMatrix[0].xz),dir),dot(normalize(instanceMatrix[2].xz),dir));
   float tip=clamp(position.y/.166,0.,1.);
   float h=mix(.55,1.17,smoothstep(0.,1.,uSeason));
   h=mix(h,.95,smoothstep(1.,2.,uSeason));
   h=mix(h,.62,smoothstep(2.,3.,uSeason));
   h*=.92+.13*sin(q.x*3.5+q.y*6.);
   float air=.021*sin(uWind*1.43+dot(q,vec2(3.6,4.)))+.010*sin(uWind*(2.67+.21*pocket)+dot(q,vec2(9.7,-6.2)));
   float give=.78+.24*pocket+.10*ripple;
   float lean=give*(.186*wave.x+.104*wave.y-.034*wave.z);
   float flex=tip*tip*(.72+.28*tip);
   transformed.y=position.y*h*(1.-tip*(.44*wave.x+.15*wave.y)*give+.08*wave.z*tip);
   transformed.xz+=along*flex*h*(air+lean);
   float treeShadow=exp(-dot(q-vec2(-.81,-.50),q-vec2(-.81,-.50))*9.)+exp(-dot(q-vec2(1.10,-.97),q-vec2(1.10,-.97))*10.)+exp(-dot(q-vec2(-1.04,1.28),q-vec2(-1.04,1.28))*13.);
   vMeadowLight=1.+(.37+.23*tip)*wave.x-.55*wave.y+.08*wave.z-treeShadow*.19;
   `);
   s.fragmentShader='varying float vMeadowLight;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vMeadowLight;');
 };
 const grass=stamp(g,geo,grassMat,tr,cols);
 const flowers=[],fc=[],leaf=[], lc=[], flowerColors=['#ffa6bc','#decafa','#ffc8b5','#fff5e5'].map(c);
 for(let i=0;i<98;i++){
   const a=rand()*TAU,r=Math.sqrt(rand())*2.14,x=Math.sin(a)*r,z=-Math.cos(a)*r;
   if(rand()<clear(x,z)*.75)continue;
   const s=.012+rand()*.020, yy=hill(x,z)+.046+rand()*.053;
   for(let j=0;j<5;j++){
     const ang=j*TAU/5;
     flowers.push([x+Math.sin(ang)*s,yy,z+Math.cos(ang)*s,s*.87,s*.45,s,ang]);
     fc.push(flowerColors[i%4]);
   }
   flowers.push([x,yy+.01,z,s*.66,s*.51,s*.66]);fc.push(c('#edaa4c'));
   leaf.push([x,yy-.033,z,.005,.043,.005]);lc.push(c('#63814f'));
 }
 // Petals and stems share one sampled breeze per plant so the blossoms stay attached.
 function flowerPart(geometry,centers,isStem){
   geometry.setAttribute('aRoot',new T.InstancedBufferAttribute(new Float32Array(centers.flatMap(([x,,z])=>[x,z])),2));
   const mat=m('#fff');
   mat.customProgramCacheKey=()=>isStem?'meadow-flower-stem-v15':'meadow-flower-petal-v15';
   mat.onBeforeCompile=(s)=>{
     Object.assign(s.uniforms,{uWind:motion.time,uTurn:motion.turn,uGust:motion.gust});
     s.vertexShader='uniform float uWind,uTurn,uGust; attribute vec2 aRoot;\n'+windGLSL+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec2 q=aRoot;
     float phase=dot(q,vec2(4.4,-2.7))+.55*sin(q.y*6.1);
     float phaseLag=.12+.087*sin(phase)+.026*sin(dot(q,vec2(10.8,7.3)));
     vec3 wave=windShape(q,uTurn-phaseLag,uGust);
     vec2 tangent=normalize(vec2(-q.y,q.x)+vec2(.0001)),radial=normalize(q+vec2(.0001));
     float tremble=.014*sin(uWind*1.63+phase)+.006*sin(uWind*2.94+phase*1.9);
     vec2 delta=(tangent+radial*.22)*(.054*wave.x+.028*wave.y-.018*wave.z+tremble)
                +radial*.008*sin(uWind*1.25+phase);
     float top=${isStem?'pow(clamp((position.y+1.)*.5,0.,1.),1.65)':'1.'};
     vec2 local=vec2(dot(normalize(instanceMatrix[0].xz),delta),dot(normalize(instanceMatrix[2].xz),delta));
     vec2 invScale=1./vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
     transformed.xz+=local*invScale*top;
     transformed.y-=(.014*wave.x+.009*wave.y)*top/max(length(instanceMatrix[1].xyz),.001);
     `);
   };
   return mat;
 }
 const flowerGeo=new T.IcosahedronGeometry(1,0),stemGeo=new T.CylinderGeometry(1,1,2,3);
 const petals=stamp(g,flowerGeo,flowerPart(flowerGeo,flowers.map((_,i)=>leaf[Math.floor(i/6)]),false),flowers,fc);
 const flowerStems=stamp(g,stemGeo,flowerPart(stemGeo,leaf,true),leaf,lc);
 const grove=new T.Group();g.add(grove);
 const trunk=m('#6e5846'), leaves=m('#fff',{roughness:.9});const treeTop=[],treeCol=[];
 for(const [x,z,s] of [[-1.03,-.88,1],[.88,-1.35,.9],[-1.27,1.04,.67]]){
   const y=hill(x,z);
   const branch=mesh(grove,new T.CylinderGeometry(.036*s,.067*s,.49*s,7),trunk,x,y+.22*s,z);
   branch.rotation.z=-.16;
   for(let j=0;j<15;j++){
     const a=rand()*TAU,d=rand()*.29*s,rs=(.12+rand()*.15)*s;
     treeTop.push([x+Math.cos(a)*d,y+(.42+rand()*.31)*s,z+Math.sin(a)*d,rs,rs*(.7+rand()*.65),rs,a]);
     treeCol.push(c('#527e4e').lerp(c('#afc377'),rand()));
   }
 }
 const trees=stamp(g,new T.IcosahedronGeometry(1,2),leaves,treeTop,treeCol);
 const butterflies=[];
 const ball=new T.SphereGeometry(1,10,7), cream=m('#fff0de'), hair=m('#684a4f');
 const oval=(parent,mat,x,y,z,sx,sy,sz)=>{
   const o=mesh(parent,ball,mat,x,y,z);o.scale.set(sx,sy,sz);return o;
 };
 const group=(parent,x=0,y=0,z=0)=>{const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;};
 const wingShape=new T.Shape();
 wingShape.moveTo(0,0);wingShape.bezierCurveTo(.045,.043,.136,.10,.125,.017);
 wingShape.bezierCurveTo(.119,-.014,.078,-.033,.065,-.023);
 wingShape.bezierCurveTo(.106,-.067,.037,-.097,0,0);
 const wingGeo=new T.ShapeGeometry(wingShape,12);wingGeo.rotateX(-Math.PI/2);
 for(const [x,y,z,ink] of [[-1.88,.29,.35,'#ffa9c0'],[1.84,.34,-.64,'#d7a9f4']]){
   const b=group(g,x,y,z), wings=[], paint=m(ink,{side:T.DoubleSide,emissive:ink,emissiveIntensity:.23});
   oval(b,hair,0,0,0,.009,.012,.055);
   for(const sign of [-1,1]){
     const w=group(b);
     const plate=mesh(w,wingGeo,paint);plate.scale.x=sign;
     oval(w,cream,sign*.071,.007,-.021,.021,.006,.015);wings.push(w);
   }
   butterflies.push({b,wings,x,y,z});
 }
 const leafGeo=new T.SphereGeometry(1,6,4);
 const leafPaint=['#ca8f48','#f1b960','#f4d18c'].map(ink=>m(ink,{transparent:true,opacity:0,depthWrite:false}));
 const autumnLeaves=Array.from({length:21},(_,i)=>{
   const [x,z]=[[-1.03,-.88],[.88,-1.35],[-1.27,1.04]][i%3];
   const o=mesh(g,leafGeo,leafPaint[i%3]);o.scale.set(.034,.011,.019);o.visible=false;
   return {o,x,z,seed:rand()};
 });
 const flakes=[], flakeMat=new T.MeshBasicMaterial({color:'#eff6ff',transparent:true,opacity:0,depthWrite:false});
 for(let i=0;i<88;i++){
   const a=rand()*TAU,r=2.51*Math.sqrt(rand());
   const o=mesh(g,new T.IcosahedronGeometry(.007+rand()*.014,0),flakeMat,Math.sin(a)*r,0,Math.cos(a)*r);
   flakes.push([o,rand()*1.72,rand()]);
 }
 const palette=(hex)=>hex.map(c);
 const grassLo=palette(['#609353','#257745','#a2793f','#9cacc4']);
 const grassHi=palette(['#c3dfa1','#8fc56d','#efca73','#f0f6ff']);
 const soilLo=palette(['#9dad74','#52844e','#a18051','#b3c3d6']);
 const soilHi=palette(['#d0dca2','#98bc6c','#e8c780','#f4f9ff']);
 const treeLo=palette(['#72a674','#247c55','#b48146','#aebed3']);
 const treeHi=palette(['#c7e4a5','#61b578','#ffdb86','#eff4ff']);
 const tint=new T.Color(), hiTemp=new T.Color(), petalFade=c('#dfb391');
 const sPosition=soilGeo.getAttribute('position'), sColors=soilGeo.getAttribute('color');
 const tileMeta=Array.from({length:sPosition.count},(_,i)=>{
   const x=sPosition.getX(i),z=sPosition.getZ(i);
   return [x,z,.47+.41*Math.sin(x*5.2+z)*Math.cos(z*4.3)];
 });
 const treeMeta=treeTop.map(([x,y,z],i)=>[x,z,.30+.68*((i*1.618)%1)]);
 const transform=new T.Object3D();
 function applyBloom(obj,src,fade,season){
   for(let i=0;i<src.length;i++){
     const [x,y,z,sx,sy,sz,ry=0]=src[i],ratio=fade*(.85+.15*Math.sin(x*11.+z*8.));
     const height=hill(x,z);
     transform.position.set(x,height+(y-height)*(1+.52*Math.sin(Math.min(1,season)*Math.PI*.5)),z);
     transform.rotation.set(0,ry,0);transform.scale.set(sx*ratio,sy*ratio,sz*ratio);
     transform.updateMatrix();obj.setMatrixAt(i,transform.matrix);
   }
   obj.instanceMatrix.needsUpdate=true;
 }
 function seasonColor(out,lo,hi,season,hue){
   const n=Math.min(2,Math.floor(season)),q=season-n;
   return out.copy(lo[n]).lerp(lo[n+1],q).lerp(hiTemp.copy(hi[n]).lerp(hi[n+1],q),hue);
 }
 // A sweep arrives at each patch in order; the palette settles gradually in its wake.
 const curve=p=>smooth(.06,.235,p)+smooth(.315,.495,p)+smooth(.722,.998,p);
 const adv=(p,x,z,start,end,spread,heading)=>{
   const r=Math.hypot(x,z),q=rad(x,z)+hook(r);
   const order=Math.sin(q-heading)*.5+.5;
   const arrive=start+spread*(order*.88+.12*(r/2.34))+.006*Math.sin(x*5.+z*3.);
   return smooth(arrive,end+spread*.25*(order-.5),p);
 };
 const around=(p,x,z)=>adv(p,x,z,.025,.243,.112,.55)+adv(p,x,z,.287,.523,.143,2.51)+adv(p,x,z,.697,.976,.129,5.14);
 let old=-1;
 return {g,update:(p,t,state)=>{
   dial(p);motion.time.value=t;motion.turn.value=TAU*p;
   const still=t<=0;
   motion.gust.value=still?0:(state==='running'||state==='paused'?(1.-.46*smooth(.79,1,p))*(.72+.28*smooth(0,.07,p)):0);
   const season=curve(p);motion.season.value=season;
   for(let i=0;i<butterflies.length;i++){
     const {b,wings,x,y,z}=butterflies[i], f=t*.81+i*2.7;
     const fsize=1-smooth(.37+i*.038,.65+i*.035,p);
     b.visible=fsize>.015;b.scale.setScalar(fsize*(i===0?.89:.77));
     b.position.set(x+Math.sin(f)*.17,y+.073*Math.sin(f*1.6),z+.125*Math.cos(f));
     b.rotation.set(.16,.46*Math.sin(f)+i*.86,-.16*Math.sin(f));
     const flap=.32+.86*Math.sin(t*21+i*.76);wings[0].rotation.z=flap;wings[1].rotation.z=-flap;
   }
   const leafFade=smooth(.42,.55,p)*(1-smooth(.665,.87,p));
   for(const mat of leafPaint)mat.opacity=leafFade*.82;
   for(const {o,x,z,seed} of autumnLeaves){
     const f=(seed+t*(.51+seed*.11))%1;
     o.visible=leafFade>.01;
     if(o.visible){
       o.position.set(x+.14*Math.sin(seed*TAU)+f*.53+.13*Math.sin(f*7+seed), hill(x,z)+.15+(1-f)*.59,z+.21*Math.cos(seed*TAU)+f*.18);
       o.rotation.set(t*2.4+seed*6.,t*1.5+seed*3.,Math.sin(t*3+seed*5)*1.8);
     }
   }
   flakeMat.opacity=smooth(.724,.91,p)*.90;
   for(const [o,y,b] of flakes)o.position.y=.20+((y-t*(.15+b*.20))%1.72+1.72)%1.72;
   const key=Math.floor(p*170+.0001);if(key===old)return;old=key;
   for(let i=0;i<meta.length;i++){
     const [a,hue]=meta[i], [x,,z]=tr[i];
     seasonColor(tint,grassLo,grassHi,around(p,x,z),hue*.89);
     grass.setColorAt(i,tint);
   }
   grass.instanceColor.needsUpdate=true;
   for(let i=0;i<tileMeta.length;i++){
     const [x,z,hue]=tileMeta[i];seasonColor(tint,soilLo,soilHi,around(p,x,z),hue);
     sColors.setXYZ(i,tint.r,tint.g,tint.b);
   }
   sColors.needsUpdate=true;
   for(let i=0;i<treeMeta.length;i++){
     const [x,z,hue]=treeMeta[i];seasonColor(tint,treeLo,treeHi,around(p,x,z),hue);trees.setColorAt(i,tint);
   }
   trees.instanceColor.needsUpdate=true;
   const bloom=1-.23*smooth(.16,.32,p)-.74*smooth(.43,.78,p);
   petals.visible=flowerStems.visible=bloom>.055;
   if(petals.visible){
     applyBloom(petals,flowers,bloom,season);applyBloom(flowerStems,leaf,bloom,season);
     for(let i=0;i<fc.length;i++){tint.copy(fc[i]).lerp(petalFade,.58*smooth(.32,.69,p));petals.setColorAt(i,tint);}
     petals.instanceColor.needsUpdate=true;
   }
   const freeze=smooth(2.15,3,season);
   for(let i=0;i<rocks.count;i++){
     tint.fromArray(rockColors,i*3).lerp(rockFrost,freeze*.73);
     rocks.setColorAt(i,tint);
   }
   rocks.instanceColor.needsUpdate=true;
   for(const [mat,a,b] of rimMats)mat.color.copy(a).lerp(b,smooth(1.78,3,season));
 }};
}
function water(g,pond,live=false){
 const u={uTime:{value:0},uProgress:{value:0},uPond:{value:pond?1:0},uDeep:{value:c(pond?'#137985':'#102b4d')},uShallow:{value:c(pond?'#69ddcc':'#378ea1')},uFoam:{value:c(pond?'#d3ffed':'#bce7ef')},uFish:{value:Array.from({length:3},()=>new T.Vector4())},uWake:{value:0}};
 if(live)u.uRipples={value:Array.from({length:10},()=>new T.Vector4(0,0,-10,0))};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:`
 varying vec3 vP; uniform float uTime,uPond;
 float wave(vec2 q) {vec2 w=q+vec2(sin(q.y*2.3+q.x*.82+uTime*.38),sin(q.x*2.7-q.y*1.2-uTime*.23))*.19;
   return sin(w.x*7.2+w.y*4.1+sin(w.y*4.)*.5+uTime*1.8)*.51+sin(w.y*7.4-w.x*2.31-uTime*1.33)*.30+sin((w.x-w.y)*14.75+uTime*2.9)*.15+sin(dot(w,vec2(2.8,1.6))+uTime*.83)*.04;}
 void main(){vec3 p=position; p.y+=wave(p.xz)*mix(.068,.014,uPond)*smoothstep(0.,.30,${pond?'1.94':'2.34'}-length(p.xz));vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
 `,fragmentShader:`
 varying vec3 vP; uniform float uTime,uProgress,uPond;uniform vec3 uDeep,uShallow,uFoam; uniform vec4 uFish[3]; uniform float uWake;
 float ridge(vec2 q) {
   vec2 w=q+vec2(sin(q.y*2.3+q.x*.82+uTime*.38),sin(q.x*2.7-q.y*1.2-uTime*.23))*.19;
   return sin(w.x*7.2+w.y*4.1+sin(w.y*4.)*.5+uTime*1.8)*.51+sin(w.y*7.4-w.x*2.31-uTime*1.33)*.30+sin((w.x-w.y)*14.75+uTime*2.9)*.15+sin(dot(w,vec2(2.8,1.6))+uTime*.83)*.04;
 }
 ${live?`
 uniform vec4 uRipples[10];
 vec2 refractRipple(vec2 q,out float rings){
   vec2 shift=vec2(0.);rings=0.;
   for(int i=0;i<10;i++){
     vec4 drop=uRipples[i]; float age=uTime-drop.z;
     if(age<0. || age>1.56 || drop.w==0.)continue;
     vec2 off=q-drop.xy; float d=length(off);
     float front=age*.94-d;
     if(front<-.046 || front>.31)continue;
     float env=smoothstep(-.046,.036,front)*(1.-smoothstep(.11,.30,front))
       *smoothstep(.0,.045,d)*(1.-smoothstep(.37,1.56,age))*drop.w;
     float wave=sin(front*66.);
     shift+=off/max(d,.02)*wave*env*.060;
     rings+=env*(pow(max(0.,wave),4.)-.36*pow(max(0.,-wave),2.));
   }
   return shift;
 }
 float caustic(vec2 p,float time){
   // Animated Voronoi cell boundaries, bent by the pond current and local waves.
   vec2 ip=floor(p),fp=fract(p);
   float nearest=6., second=6.;
   for(int j=-1;j<=1;j++){
     for(int i=-1;i<=1;i++){
       vec2 o=vec2(float(i),float(j)), id=ip+o;
       vec2 seed=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453);
       vec2 pt=o+.5+.35*sin(seed*6.2831853+time*vec2(.69,-.52))-fp;
       float d=dot(pt,pt);
       second=min(second,max(d,nearest));nearest=min(nearest,d);
     }
   }
   return second-nearest;
 }`:""}
 void main(){
  vec2 q=vP.xz; float r=length(q), w=ridge(q), high=clamp(.49+w*.50,0.,1.);
  float edge=smoothstep(mix(1.8,1.0,uPond),mix(2.35,1.94,uPond),r);
  vec3 col=mix(uDeep,uShallow,high*mix(.42,.105,uPond)+mix(.17,.62,uPond)*edge);
  vec2 d1=q+vec2(sin(q.y*5.+uTime*.41),sin(q.x*5.-uTime*.55))*.09;
  float detail=sin((d1.x+d1.y*.94)*29.+w*4.+uTime*.7)*sin(d1.y*23.-d1.x*.4+w*3.6-uTime);
  float skin=sin(dot(q,vec2(18.,27.))+sin(q.x*12.-q.y*8.+uTime)*2.+uTime*.7)*sin(dot(q,vec2(36.,-14.))-uTime*.8);
  col+=uFoam*pow(max(0.,detail),12.)*high*mix(.105,.12,uPond);
  float crest=smoothstep(.69,.91,w+edge*.14)*smoothstep(.08,.79,detail*.35+.55);
  col=mix(col,uFoam,crest*mix(.46,.048,uPond));
  float angle=uProgress*6.2831853;
  vec2 d=vec2(sin(angle),-cos(angle));
  float beam=smoothstep(.92,.9965,dot(normalize(q+vec2(.00001)),d))*smoothstep(.12,.9,r)*(1.-smoothstep(1.94,2.34,r));
  col+=vec3(.98,.66,.26)*beam*mix(.20,.0,uPond)*(high*.8+.15);
  if(uPond>.5){
    ${live?`
    float ripples;
    vec2 bend=refractRipple(q,ripples);
    vec2 p=q+bend;
    vec2 flow=p*3.75+.33*vec2(sin(p.y*5.2+p.x*2.0-uTime*.62),cos(p.x*4.5-p.y*3.4+uTime*.53));
    float cells=caustic(flow+vec2(uTime*.075,-uTime*.045),uTime);
    float soft=(1.-smoothstep(.020,.31,cells));
    float thread=(1.-smoothstep(.009,.079,cells));
    float glimmer=.58+.42*sin(p.x*2.9+p.y*3.8+sin(p.x*4.3-p.y*2.1)+uTime*.46);
    float bank=smoothstep(1.73,1.95,r),depth=smoothstep(.18,1.83,r);
    vec3 warm=vec3(.58,.73,.46);
    col*=.87+.12*high+.11*depth;
    col+=warm*(soft*.091+thread*.117)*(.38+.52*depth)*(.54+.46*glimmer);
    col=mix(col,uShallow,bank*.13);
    col+=uFoam*ripples*.36*(1.-smoothstep(1.87,1.95,r));
    `:""}
    // Three small, open wake trains. Each is generated underneath its own fish.
    col+=uFoam*pow(max(0.,skin),6.)*.034;
    float wake=0., shade=0.;
    for(int i=0;i<3;i++){
      vec4 fish=uFish[i];
      vec2 delta=q-fish.xy, dir=fish.zw;
      float back=-dot(delta,dir), side=dot(delta,vec2(dir.y,-dir.x));
      float sideAbs=abs(side);
      float footprint=smoothstep(-.016,.085,back)*(1.-smoothstep(.27,.56,back));
      float width=.066+max(0.,back)*.30;
      footprint*=1.-smoothstep(width*.56,width,sideAbs);
      float phase=(back-side*side*2.9)*36.-${live?"uTime*9.6":"uProgress*51."}+float(i)*1.7;
      float arc=pow(max(0.,sin(phase)),11.);
      float vMargin=.019+max(back,0.)*.27;
      float edgeWake=1.-smoothstep(.009,.023,abs(sideAbs-vMargin));
      float tailEdge=edgeWake*smoothstep(-.015,.037,back)*(1.-smoothstep(.145,.34,back));
      wake+=footprint*arc*(.7+.3*sin(side*21.+float(i)))+tailEdge*.39;
      shade+=footprint*pow(max(0.,sin(phase+.87)),8.)*.10;
    }
    col*=1.-min(.12,shade*uWake);
    col+=uFoam*min(.52,wake*.40)*uWake*(1.-smoothstep(1.86,1.95,r));
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 mesh(g,disk(pond?1.95:R,44,132,()=>0),mat,0,pond?.026:.007);
 return u;
}
function coast(){
 const g=new T.Group();pedestal(g,'coast');const dial=marks(g,'#fff1ad'), u=water(g,false);
 const shoal=new T.Group();g.add(shoal);
 mesh(shoal,new T.IcosahedronGeometry(1,1),m('#596e6d'),0,.035,0).scale.set(.57,.19,.57);
 boulders(shoal,32,.47,21,'coast',.19);
 cyl(shoal,.294,.34,.09,.14,m('#838f89'));
 const beacon=new T.Group();g.add(beacon);beacon.position.y=.18;
 const plaster=m('#eee4ca'),brick=m('#c95e43'),steel=m('#253444'),gold=m('#ffe9a5',{emissive:'#ffb343',emissiveIntensity:.9,roughness:.4});
 const sections=7;
 for(let j=0;j<sections;j++){ const lower=.167-j*.008, upper=lower-.008; cyl(beacon,upper,lower,.075,.035+j*.074,j%2===0?plaster:brick); }
 cyl(beacon,.177,.146,.044,.529,steel);
 cyl(beacon,.112,.115,.115,.604,m('#eac774',{emissive:'#ffc455',emissiveIntensity:.36}));
 for(let i=0;i<7;i++){const a=i*TAU/7;mesh(beacon,new T.CylinderGeometry(.009,.009,.133,6),steel,.116*Math.cos(a),.605,.116*Math.sin(a));}
 mesh(beacon,new T.ConeGeometry(.177,.109,24),steel,0,.714,0);
 mesh(beacon,new T.SphereGeometry(.026,10,8),gold,0,.779,0);
 mesh(beacon,new T.BoxGeometry(.053,.093,.018),steel,0,.044,.163);
 const projector=new T.Group();g.add(projector);
 const beamGeo=new T.BufferGeometry();
 beamGeo.setAttribute('position',new T.Float32BufferAttribute([0,.784,-.035,-.258,.33,-2.31,.258,.33,-2.31,0,.69,-2.31],3));
 beamGeo.setIndex([0,1,2,0,3,1,0,2,3]);
 beamGeo.setAttribute('strength',new T.Float32BufferAttribute([1,0,0,.08],1));
 const beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'attribute float strength;varying float v;void main(){v=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float v;void main(){gl_FragColor=vec4(1.,.8,.42,v*.39);}'});
 mesh(projector,beamGeo,beamMat).renderOrder=6;
 const glow=new T.PointLight('#ffd581',2.1,2,.9);glow.position.set(0,.79,0);g.add(glow);
 const birds=[];
 for(let j=0;j<5;j++){
  const bird=new T.Group();g.add(bird);const wings=[];
  for(const side of [-1,1]){
   const wing=mesh(bird,new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(side*.15,.024,.045),new T.Vector3(side*.034,0,.065)]),new T.MeshBasicMaterial({color:'#eeeeeb',side:T.DoubleSide}));wings.push(wing);
  }
  birds.push({bird,wings});
 }
 return {g,update:(p,t)=>{
   dial(p);u.uProgress.value=p;u.uTime.value=t;projector.rotation.y=-TAU*p;
   for(let i=0;i<birds.length;i++){
    const a=.42+i*.17+t*.31,R=1.46+i*.15;
    const {bird,wings}=birds[i];bird.position.set(Math.sin(a)*R,.5+.17*Math.sin(i*1.4+t*.6),-Math.cos(a)*R);
    bird.rotation.y=-a+Math.PI/2;wings[0].rotation.z=Math.sin(8*t+i)*.44;wings[1].rotation.z=-wings[0].rotation.z;
   }
 }};
}
function pond(live=false){
 const g=new T.Group();pedestal(g,'pond');const dial=marks(g,'#c0f6d8'),u=water(g,true,live), rand=rng(288);
 // Keep the swimming lanes open; the plants follow the bank, not the hand.
 u.uDeep.value.set(live?'#14575b':'#146775');u.uShallow.value.set(live?'#61c7ad':'#58c9b0');u.uFoam.value.set(live?'#cbf3dc':'#c2eddf');
 let touchIndex=0,finIndex=0,lastTime=0,lastPress=-Infinity,lastGlide=-Infinity,wasGliding=false,prevX=0,prevZ=0;
 function splash(x,z,time,strength,fin=false){
   if(!live)return;
   // Keep the reserved touch slots separate so the fish never erase a fresh tap.
   const i=fin?4+(finIndex++%6):(touchIndex++%4);
   u.uRipples.value[i].set(x,z,time,strength);
 }
 function poke(x,z,press,now){
   if(!live)return;
   if(press){
     if(now-lastPress<170)return;
     lastPress=now;lastGlide=now;splash(x,z,lastTime,.92);
   }else if(!wasGliding || (now-lastGlide>125 && Math.hypot(x-prevX,z-prevZ)>.125)){
     lastGlide=now;prevX=x;prevZ=z;splash(x,z,lastTime,.31);
   }
   wasGliding=true;
 }

 const shoreGeo=new T.RingGeometry(1.89,2.35,160,12);shoreGeo.rotateX(-Math.PI/2);
 const p0=shoreGeo.getAttribute('position');
 const fringe=a=>Math.sin(a*9)*.022+Math.sin(a*15+.8)*.018+Math.sin(a*4)*.028;
 const bank=(a,r)=>.031+.049*smooth(1.94,2.23,r)+.016*(.4+.6*Math.cos(a*6-.7))*smooth(1.96,2.34,r);
 for(let i=0;i<p0.count;i++){
   const x=p0.getX(i),z=p0.getZ(i),a=rad(x,z),r=Math.hypot(x,z);
   const d=fringe(a)*(1-smooth(2.15,2.35,r));
   p0.setXYZ(i,x*(r+d)/r,bank(a,r),z*(r+d)/r);
 }
 shoreGeo.computeVertexNormals();
 const sand=c('#b8a471'),grass=c('#59813d'),lightMoss=c('#8aab40'),wet=c('#81ad81');
 colorGeo(shoreGeo,(x,y,z)=>{
   const r=Math.hypot(x,z),a=rad(x,z),d=r-fringe(a);
   const grain=Math.sin(x*61+z*47)*Math.sin(z*51-x*30);
   const contour=2.019+.041*Math.sin(a*7)+.032*Math.sin(a*12+.4);
   const green=smooth(contour-.037,contour+.064,d);
   return sand.clone().lerp(wet,(1-smooth(1.9,2.014,d))*.72)
     .lerp(grass,green).lerp(lightMoss,green*(.34+.21*Math.sin(a*13)+.13*grain));
 });
 mesh(g,shoreGeo,m('#fff',{vertexColors:true,roughness:.96}),0,0,0);

 const rgb=arr=>arr.map(c), pebble=new T.IcosahedronGeometry(1,2);
 const bead=new T.SphereGeometry(1,10,6), tip=new T.SphereGeometry(1,10,7);
 const rockRows=[],rockColors=[],stones=rgb(['#808b74','#7d8e86','#5d7770','#aaa284','#8a9086']);
 const shadowGeo=new T.CircleGeometry(1,20);shadowGeo.rotateX(-Math.PI/2);
 const shadows=[];
 const shadow=(x,y,z,w,h)=>shadows.push([x,y,z,w,1,h]);
 const shorePos=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
 const pockets=[.14,.92,1.82,2.54,3.37,4.13,5.28,5.94];
 for(let i=0;i<95;i++){
   const a=i<63?pockets[i%pockets.length]+(rand()-.5)*.29:rand()*TAU;
   const r=i>84?1.75+rand()*.17:2.01+rand()*.251, [x,z]=shorePos(a,r);
   const v=rand(),d=i<18?.051+v*.07:.014+v*v*.052;
   const y=r<1.95?.008:bank(a,r)-.003;
   const w=d*(1+rand()*.51),h=d*(.45+rand()*.44);
   rockRows.push([x,y,z,w,h,d,a,rand()*.42]);rockColors.push(stones[i%stones.length]);
   if(i<48)shadow(x+.023,y+.005,z-.022,w*1.14,d*.94);
 }
 const mossRows=[],mossColors=[],grain=rgb(['#428234','#648f39','#80a943','#a7ba59']);
 const stems=[],stemCols=[],leafRows=[],leafCols=[],decoRand=rng(303);
 const blade=new T.BufferGeometry();
 blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.5,.28,0,0,.31,.15,.5,.28,0,-.37,.69,.18,0,.73,.30,.37,.69,.18,.02,1,.53],3));
 blade.setIndex([0,2,1,0,3,2,1,2,4,2,5,4,2,3,6,2,6,5,4,5,7,5,6,7]);blade.computeVertexNormals();
 for(let i=0;i<630;i++){
   const a=rand()*TAU,r=2.045+rand()*.291;
   if(r<2.17 && Math.cos(a*9+.6)>.45)continue;
   const [x,z]=shorePos(a,r), q=.008+rand()**2*.025;
   mossRows.push([x,bank(a,r)-.001,z,q*1.36,q*.43,q]);mossColors.push(grain[i%4]);
   if(i%3!==0){
     const h=.027+rand()**1.7*.085;
     stems.push([x,bank(a,r)-.002,z,.009+rand()*.018,h,.022+rand()*.038,rand()*TAU,.13+rand()*.22,(rand()-.5)*.51]);
     stemCols.push(grain[(i+2)%4]);
   }
 }
 const waving=[],smallBloom=[];
 const petals=new T.SphereGeometry(1,12,8), foliage=rgb(['#468a4c','#699f45','#2f7040','#85a844']);
 const leafMat=m('#fff',{vertexColors:false,side:T.DoubleSide});
 for(let i=0;i<pockets.length;i++){
   const a=pockets[i]-.10, r=2.15+i%2*.09,[x,z]=shorePos(a,r);
   const tuft=new T.Group();tuft.position.set(x,bank(a,r)-.003,z);g.add(tuft);
   const tall=i!==2&&i!==4;
   for(let j=0;j<7;j++){
     const leaf=mesh(tuft,blade,m(foliage[(j+i)%4],{side:T.DoubleSide}),0,0,0);
     leaf.scale.set(.039+rand()*.020,(tall?.112:.066)+rand()*(tall?.16:.068),.045+rand()*.077);
     leaf.rotation.set(.17+rand()*.60,j*TAU/7,(rand()-.5)*.53);
   }
   waving.push([tuft,a,.045+(i%3)*.012]);
   shadow(x+.025,bank(a,r)+.005,z-.016,.105,.061);
   for(let j=0;j<5;j++){
     const [fx,fz]=shorePos(a+.09+(decoRand()-.5)*.22,2.12+decoRand()*.158);
     const fy=bank(a,Math.hypot(fx,fz)),h=.021+decoRand()*.057,k=.015+decoRand()*.009;
     stems.push([fx,fy,fz,.008,h,.009,j,.10,.12]);stemCols.push(foliage[1]);
     for(let n=0;n<5;n++){
       const q=n*TAU/5+j;
       smallBloom.push([fx+Math.cos(q)*k*.64,fy+h,fz+Math.sin(q)*k*.64,k*.68,k*.25,k*.41,-q,0,(j%2-.5)*.28]);
     }
     leafRows.push([fx,fy+h+.005,fz,k*.42,k*.25,k*.42]);leafCols.push(c('#dda44b'));
   }
 }
 stamp(g,shadowGeo,new T.MeshBasicMaterial({color:'#233c29',transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),shadows);
 stamp(g,pebble,m('#fff'),rockRows,rockColors);
 stamp(g,pebble,m('#fff'),mossRows,mossColors);
 stamp(g,blade,leafMat,stems,stemCols);
 stamp(g,petals,m('#fff0de'),smallBloom);
 stamp(g,bead,m('#fff'),leafRows,leafCols);

 // Lotus leaves, buds and flowers form little compositions in the sheltered shallows.
 const padGeo=disk(1,5,36,(x,z)=>.11*(x*x+z*z)+.031*Math.sin(x*5+z*6));
 const padAttr=padGeo.getAttribute('position');
 for(let j=1;j<padAttr.count;j++){
   const x=padAttr.getX(j),z=padAttr.getZ(j),a=rad(x,z),r=Math.hypot(x,z);
   const q=.28+a*(TAU-.48)/TAU,sc=r*(1+.029*Math.sin(a*9)+.016*Math.cos(a*13));
   padAttr.setXYZ(j,Math.sin(q)*sc,padAttr.getY(j),-Math.cos(q)*sc);
 }
 padGeo.computeVertexNormals();
 const padMid=c('#3d793b'),padEdge=c('#77ac52');
 colorGeo(padGeo,(x,y,z)=>padMid.clone().lerp(padEdge,cap(Math.hypot(x,z)*.76+.1*Math.sin(rad(x,z)*18))));
 const padMat=m('#fff',{vertexColors:true,side:T.DoubleSide,roughness:.63});
 const petalPinks=['#f6b4b5','#ec8fa9','#f4b5c7','#ffdacb'].map(q=>m(q,{roughness:.55}));
 const anther=m('#eaae51'),under=m('#629246');
 const floats=[], flowerShade=[];
 function pad(x,z,r,twist){
   const o=mesh(g,padGeo,padMat,x,.045,z);o.scale.setScalar(r);o.rotation.y=twist;
   floats.push([o,x,z,.048,twist,rand()*TAU,.014]);
   const v=mesh(g,shadowGeo,new T.MeshBasicMaterial({color:'#124e49',opacity:.16,transparent:true,depthWrite:false}),x+.028,.042,z-.021);
   v.scale.set(r*1.01,1,r*.86);
 }
 function lotus(x,z,s,h,bud=false){
   const reed=new T.Group();reed.position.set(x,.038,z);g.add(reed);
   mesh(reed,new T.CylinderGeometry(.009*s,.014*s,h,8),under,0,h/2);
   const bloom=new T.Group();reed.add(bloom);bloom.position.y=h;
   const layers=bud?[[6,.036,.068,.77,.019]]:[[9,.074,.086,.31,.012],[7,.049,.062,.58,.029],[5,.025,.049,.86,.052]];
   for(const [n,outer,len,up,y] of layers){
     for(let k=0;k<n;k++){
       const a=k*TAU/n+outer*11,root=new T.Group();bloom.add(root);
       root.rotation.y=a;root.position.set(Math.sin(a)*outer*s,y*s,Math.cos(a)*outer*s);
       const petal=mesh(root,tip,petalPinks[(k+Math.floor(up*10))%4],0,len*up*.28*s,len*.27*s);
       petal.scale.set(.029*s,.012*s,len*s);petal.rotation.x=-up;
     }
   }
   const center=mesh(bloom,bead,bud?petalPinks[1]:anther,0,(bud?.076:.054)*s,0);
   center.scale.set(.035*s,.028*s,.035*s);
   flowerShade.push([reed,x,z,rand()*TAU]);
 }
 for(const [a,r,s,buds] of [[5.06,1.62,1,2],[.89,1.65,.86,1],[2.51,1.65,1.15,1],[3.69,1.75,.77,1]]){
   const [x,z]=shorePos(a,r);
   lotus(x,z,s,.08+s*.045);
   for(let j=0;j<buds;j++){
     const q=a+.16+j*.14, [px,pz]=shorePos(q,r+.07+j*.035);lotus(px,pz,.67,.10+j*.04,true);
   }
   for(let j=0;j<5;j++){
     const [px,pz]=shorePos(a+(j-2)*.113,r+Math.sin(j*2.1)*.115+.06);
     pad(px,pz,.069+rand()*.083,a+j*1.97);
   }
 }
 // A tiny central rosette stays inside the inner fish's orbit.
 pad(-.108,.021,.132,1.1);pad(.112,.071,.103,2.1);pad(.106,-.096,.084,3.4);
 lotus(-.013,-.012,.86,.101);
 const drift=[];
 for(let i=0;i<14;i++){
   const a=[1.01,2.64,3.81,5.13][i%4]+(rand()-.5)*.68,r=1.56+rand()*.268;
   const s=.014+rand()*.022;
   const o=mesh(g,petals,petalPinks[i%4]);o.scale.set(s,s*.27,s*.69);
   drift.push([o,a,r,rand()*TAU,i%4]);
 }
 // Two dragonflies skim separate banks; their touchdown rings never cross the dial.
 const rippleGeo=new T.RingGeometry(.92,1,48);rippleGeo.rotateX(-Math.PI/2);
 const wingGeo=new T.SphereGeometry(1,10,5);
 const wingMat=new T.MeshBasicMaterial({color:'#dbfff0',transparent:true,opacity:.50,depthWrite:false});
 const flyBody=m('#5f957e',{metalness:.05,roughness:.55}),flies=[];
 for(let i=0;i<2;i++){
   const body=new T.Group();g.add(body);
   const thorax=mesh(body,bead,flyBody,0,0,-.008);thorax.scale.set(.017,.017,.034);
   const abdomen=mesh(body,bead,flyBody,0,0,.042);abdomen.scale.set(.010,.010,.054);
   const wings=[];
   for(const sign of [-1,1]){
     const joint=new T.Group();body.add(joint);wings.push([joint,sign]);
     for(const offset of [-.019,.024]){
       const w=mesh(joint,wingGeo,wingMat,sign*.044,0,offset);
       w.scale.set(.056,.003,.014);w.rotation.y=sign*(offset<0?.34:-.32);
     }
   }
   const ring=mesh(g,rippleGeo,new T.MeshBasicMaterial({color:'#d7fff0',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
   flies.push({body,wings,ring});
 }
 const swimmers=[],paddles=[],tailTip=new T.Vector3(),patterns=[['#ffe7c4','#e45721'],['#f5a752','#f9e5bb'],['#fff1d5','#db622f']];
 for(let j=0;j<3;j++){
  const fish=new T.Group();g.add(fish);
  const f=m(patterns[j][0],{roughness:.38}),patch=m(patterns[j][1],{roughness:.46}),fin=new T.MeshBasicMaterial({color:patterns[j][1],transparent:true,opacity:.80,side:T.DoubleSide,depthWrite:false});
  const body=mesh(fish,new T.SphereGeometry(1,live?24:18,12),f,0,0,0);body.scale.set(.071,.047,.205);
  const bodyPos=body.geometry.getAttribute('position'),neutral=new Float32Array(bodyPos.array),spots=[],fins=[];
  if(live)body.frustumCulled=false;
  for(const [z,s,x] of [[-.082,.062,.005],[.053,.045,-.019],[.134,.023,.015]]){
   const a=mesh(fish,new T.SphereGeometry(1,12,8),patch,x,.032,z);a.scale.set(s,.019,s*.74);a.rotation.y=.4;spots.push([a,x,z]);
  }
  for(const s of [-1,1]){
   mesh(fish,new T.SphereGeometry(.009,8,6),m('#2f3027'),s*.044,.026,-.137);
   const f2=mesh(fish,new T.SphereGeometry(1,8,5),fin,s*.073,.002,-.021);f2.scale.set(.065,.007,.055);f2.rotation.y=s*.7;fins.push([f2,s]);
  }
  const tail=new T.Group();fish.add(tail);tail.position.z=.145;
  for(const s of [-1,1]){
   let shape;
   if(live){
     const fan=new T.Shape();fan.moveTo(0,0);
     fan.bezierCurveTo(s*.027,.035,s*.103,.089,s*.105,.143);
     fan.bezierCurveTo(s*.075,.159,s*.036,.132,0,.105);
     fan.quadraticCurveTo(s*.019,.058,0,0);
     shape=new T.ShapeGeometry(fan,9);shape.rotateX(Math.PI/2);
     const pos=shape.attributes.position;
     for(let n=0;n<pos.count;n++){const z=pos.getZ(n);pos.setY(n,.018*Math.sin(z*16)-.06*Math.abs(pos.getX(n)));}
     shape.computeVertexNormals();
   }else shape=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(s*.10,0,.15),new T.Vector3(0,0,.092)]);
   mesh(tail,shape,fin);
  }
  fish.scale.setScalar([.81,.94,1.04][j]);
  paddles.push(-1);swimmers.push({fish,tail,body,bodyPos,neutral,spots,fins});
 }
 return {g,poke,unpoke(){wasGliding=false;},update:(p,t,state,reduce=false)=>{
  lastTime=t;
  dial(p);u.uProgress.value=p;u.uTime.value=t;
  for(const [o,a,amp] of waving){
   o.rotation.z=amp*(Math.sin(t*1.45-a*2.1)+.42*Math.sin(t*2.8+a));o.rotation.x=amp*.64*Math.cos(t*1.65+a);
  }
  for(const [o,x,z,y,twist,phase,amp] of floats){
   o.position.set(x+.015*Math.sin(t*.58+phase),y+.005*Math.sin(t*1.49+phase),z+.015*Math.cos(t*.49+phase));
   o.rotation.set(amp*Math.sin(t*1.33+phase),twist+.075*Math.sin(t*.48+phase),amp*Math.cos(t*1.22+phase));
  }
  for(const [o,x,z,phase] of flowerShade){
   o.rotation.z=.085*Math.sin(t*1.23+phase);o.rotation.x=.068*Math.cos(t*1.17+phase);
  }
  for(const [o,angle,r,phase,id] of drift){
   const q=angle+.074*Math.sin(t*(.34+id*.045)+phase),rr=r+.045*Math.sin(t*.71+phase);
   o.position.set(Math.sin(q)*rr,.043+.006*Math.sin(t*1.45+phase),-Math.cos(q)*rr);
   o.rotation.set(.12*Math.sin(t+phase),q+.71*Math.sin(t*.44+phase),.075*Math.cos(t*.94+phase));
  }
  for(let i=0;i<flies.length;i++){
   const {body,wings,ring}=flies[i],f=((t*(i?.127:.136)+.43*i)%1),angle=(i?4.4:1.91)+.23*Math.sin(f*TAU);
   const r=1.84+.13*Math.cos(f*TAU+.6),dip=Math.pow(Math.max(0,Math.cos((f-.56)*TAU)),27);
   body.position.set(Math.sin(angle)*r,.054+(1-dip)*(.257+.060*Math.sin(f*TAU*2)),-Math.cos(angle)*r);
   body.rotation.y=-angle+1.25*Math.cos(f*TAU);body.rotation.z=.22*Math.sin(f*TAU);
   for(const [w,sgn] of wings)w.rotation.z=sgn*.69*Math.sin(t*56+i);
   const hit=.56,age=(f-hit+1)%1,ha=(i?4.4:1.91)+.23*Math.sin(hit*TAU),hr=1.84+.13*Math.cos(hit*TAU+.6);
   ring.visible=age<.16;
   if(ring.visible){ring.position.set(Math.sin(ha)*hr,.045,-Math.cos(ha)*hr);ring.scale.setScalar(.021+.105*age/.16);ring.material.opacity=.28*smooth(0,.025,age)*(1-smooth(.042,.16,age));}
  }
  const a=TAU*p, dirX=Math.cos(a),dirZ=Math.sin(a),motion=state==='running'?1:.65;
  const trailGain=(.21+.79*smooth(0,.052,p))*(1.-.82*smooth(.967,1,p));
  u.uWake.value=live?Math.max(.27,state==='running'?.74:.46):trailGain;
  for(let i=0;i<swimmers.length;i++){
   const {fish,tail,body,bodyPos,neutral,spots,fins}=swimmers[i], along=.45+i*.49;
   if(!live){
     const x=Math.sin(a)*along,z=-Math.cos(a)*along;
     fish.position.set(x,.047+Math.sin(t*3.8+i*1.3)*.004,z);
     fish.rotation.y=-a-Math.PI/2+Math.sin(t*5.2+i*.9)*.071;
     fish.rotation.z=Math.sin(t*4.5+i)*.032;
     tail.rotation.y=Math.sin(t*7.4+i)*.41;
     u.uFish.value[i].set(x-dirX*.133,z-dirZ*.133,dirX,dirZ);
     continue;
   }
   const rate=[4.45,4.9,4.13][i], phase=t*rate+i*1.93+.31*Math.sin(t*1.3+i);
   const roll=Math.sin(phase);
   // Independent tail strokes and glides; stay within the dial's readable line.
   const offset=reduce?0:motion*(.022*Math.sin(t*(1.68-i*.18)+i)+.022*Math.sin(t*.85+i*1.8));
   const angle=a+offset, rr=along+(reduce?0:.026*Math.sin(t*1.38+i*2.1));
   fish.position.set(Math.sin(angle)*rr,.048+.006*Math.sin(t*2.1+i*1.5),-Math.cos(angle)*rr);
   fish.rotation.set(reduce?0:.08*Math.sin(phase-1.19),-angle-Math.PI/2+(reduce?0:roll*.158),reduce?0:.098*Math.sin(phase+.72));
   const bend=z=>reduce?0:Math.sin(phase-z*8)*(.026+.068*Math.pow(cap((z+.17)/.37),1.7)) - (reduce?0:roll*.026);
   for(let n=0;n<bodyPos.count;n++){
     bodyPos.setXYZ(n,neutral[3*n]+bend(neutral[3*n+2]*.205)/.071,neutral[3*n+1],neutral[3*n+2]);
   }
   bodyPos.needsUpdate=true;body.geometry.computeVertexNormals();
   for(const [spot,sx,sz] of spots)spot.position.x=sx+bend(sz);
   for(const [fin,sign] of fins){fin.position.x=sign*.073+bend(-.021);fin.rotation.y=sign*(.68+.23*Math.sin(phase+.66*sign));fin.rotation.z=sign*.21*Math.sin(phase-.5);}
   tail.position.x=bend(.155);
   tail.rotation.y=reduce?0:(Math.sin(phase-1.46)*.53+Math.sin(phase*2.-1.7)*.10)*motion;
   tail.rotation.z=reduce?0:Math.sin(phase-.2)*.20;
   tailTip.set(0,0,.12).applyEuler(tail.rotation).add(tail.position).multiply(fish.scale).applyEuler(fish.rotation).add(fish.position);
   const heading=fish.rotation.y, dx=-Math.sin(heading),dz=-Math.cos(heading);
   u.uFish.value[i].set(tailTip.x+dx*.046,tailTip.z+dz*.046,dx,dz);
   const beat=Math.floor((phase+.30)/TAU);
   if(!reduce && beat!==paddles[i]){
     if(paddles[i]>=0)splash(tailTip.x,tailTip.z,t,state==='running'?.63:.44,true);
     paddles[i]=beat;
   }
  }
 }};
}

function wheat(){
 const g=new T.Group(), random=rng(592);
 const dial=marks(g,'#ffe29e');
 const earth=c('#795039'), ochre=c('#ad8050'), verge=c('#869950'), gravel=c('#b09d71');
 cyl(g,2.06,1.97,.13,-.475,m('#6f5340'));cyl(g,2.32,2.06,.24,-.318,m('#97734a'));
 cyl(g,2.34,2.32,.12,-.138,m('#b49a68'));
 const ground=(x,z)=>{
  const r=Math.hypot(x,z),a=rad(x,z);
  return -.045+.028*Math.cos((r-.76)*TAU/.123)*smooth(.68,.86,r)*(1-smooth(2.02,2.17,r))+.017*Math.sin(a*11+r*7)*smooth(1.87,2.32,r);
 };
 const surface=colorGeo(disk(R,110,116,ground),(x,y,z)=>{
  const r=Math.hypot(x,z),a=rad(x,z);
  const cv=.31+.18*Math.sin(x*23+z*29)+.16*Math.cos((r-.76)*TAU/.123);
  return earth.clone().lerp(ochre,cap(cv)).lerp(gravel,(1-smooth(.62,.84,r))*.79).lerp(verge,smooth(2.00+.035*Math.sin(a*11),2.30,r)*.91);
 });
 mesh(g,surface,m('#fff',{vertexColors:true,roughness:1}));
 const weather=c('#ad8054'),smallGravel=c('#b89b70'), scatter=[],scatterCols=[];
 for(let i=0;i<580;i++){
  const a=random()*TAU,r=i%2?.58*Math.sqrt(random()):2.01+.28*random(),x=Math.sin(a)*r,z=-Math.cos(a)*r;
  const d=.008+.049*random()*random();
  scatter.push([x,ground(x,z)+.008,z,d*(.9+random()),d*.49,d,a]);scatterCols.push(weather.clone().lerp(smallGravel,random()));
 }
 stamp(g,new T.IcosahedronGeometry(1,0),m('#fff'),scatter,scatterCols);

 const stems=[],stemCs=[], heads=[],headCs=[], cutAt=[],awnAt=[], remnants=[],stubbleCols=[],green=[],greenCs=[];
 const amber=c('#dc9c3e'), honey=c('#f3ce70'), straw=c('#b27e40'), stubble=c('#b48e54');
 for(let band=0;band<10;band++){
   const center=.86+band*.102, n=Math.round(center*211);
   for(let j=0;j<n;j++){
    const a=(j+.85*random())*TAU/n,r=center+(random()-.5)*.103,x=Math.sin(a)*r,z=-Math.cos(a)*r,y=ground(x,z),size=.66+random()*.63;
    if(random()<.07)continue;
    remnants.push([x,y+.012,z,.010*size,.017*size,.011*size,a]);stubbleCols.push(straw.clone().lerp(stubble,random()));
    stems.push([x,y,z,size*.78,size,size*.78,a,(random()-.5)*.31,(random()-.5)*.42]);
    stemCs.push(straw.clone().lerp(honey,.35+random()*.53));cutAt.push(a/TAU);
    heads.push([x,y,z,size*.78,size,size*.78,a,(random()-.5)*.14,(random()-.5)*.19]);
    headCs.push(amber.clone().lerp(honey,.26+random()*.73));awnAt.push(a/TAU);
   }
 }
 const bladeBase=new T.CylinderGeometry(.0045,.010,.178,4);bladeBase.translate(.011,.087,0);
 const earBase=new T.SphereGeometry(1,5,5);earBase.scale(.022,.054,.0155);earBase.rotateZ(-.25);earBase.translate(.028,.174,0);
 const stubbleGeo=new T.CylinderGeometry(.63,1,1,4);
 stamp(g,stubbleGeo,m('#fff'),remnants,stubbleCols);
 const crop={value:0}, breeze={value:0};
 function cropMaterial(geometry,turns){
   geometry.setAttribute('aTurn',new T.InstancedBufferAttribute(new Float32Array(turns),1));
   const mat=m('#fff');
   mat.onBeforeCompile=shader=>{
     shader.uniforms.uHarvest=crop;shader.uniforms.uBreeze=breeze;
     shader.vertexShader='uniform float uHarvest,uBreeze;attribute float aTurn;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat cut=1.-smoothstep(-.008,.012,aTurn-uHarvest);if(uHarvest<=0.)cut=0.;float bend=sin(uBreeze*2.1+instanceMatrix[3].x*4.2+instanceMatrix[3].z*2.1)*.087;transformed.x+=position.y*(bend+cut*.44);transformed.y*=1.-cut*.989;transformed.xz*=1.-cut*.88;');
   };
   return mat;
 }
 stamp(g,bladeBase,cropMaterial(bladeBase,cutAt),stems,stemCs);
 stamp(g,earBase,cropMaterial(earBase,awnAt),heads,headCs);
 const corn1=c('#657e42'),corn2=c('#a1aa54');
 for(let i=0;i<1180;i++){
  const a=random()*TAU, lane=i%3, r=1.90+lane*.080+(random()-.5)*.086;
  if(random()>.8+.17*Math.sin(a*23))continue;
  const x=Math.sin(a)*r,z=-Math.cos(a)*r,s=.46+random()*.56;
  for(const side of [-1,1]){
   green.push([x,ground(x,z)+.046*s,z,.012*s,.095*s,.009*s,a,side*.4,side*.49]);
   greenCs.push(corn1.clone().lerp(corn2,random()));
  }
 }
 stamp(g,new T.ConeGeometry(1,1,4),m('#fff'),green,greenCs);
 const oak=m('#745641'), lattice=m('#d1ad76'), plaster=m('#dac4a0'), trim=m('#bb8762'), roof=m('#976147'), mort=m('#a38c70');
 cyl(g,.43,.46,.042,.035,mort);cyl(g,.235,.337,.59,.31,plaster);
 cyl(g,.316,.337,.04,.072,trim);cyl(g,.231,.247,.03,.565,trim);
 mesh(g,new T.ConeGeometry(.325,.245,12),roof,0,.708,0).rotation.y=.12;
 const window=mesh(g,new T.BoxGeometry(.070,.099,.026),oak,.142,.435,.223);window.rotation.y=.43;
 const door=mesh(g,new T.BoxGeometry(.118,.189,.030),oak,0,.164,.304);door.rotation.x=-.17;
 mesh(g,new T.BoxGeometry(.17,.021,.111),mort,0,.058,.35);
 const rotor=new T.Group();rotor.position.set(0,.596,.311);g.add(rotor);
 for(let j=0;j<4;j++){
  const spoke=new T.Group();spoke.rotation.z=j*Math.PI/2;rotor.add(spoke);
  mesh(spoke,new T.BoxGeometry(.030,.54,.032),oak,0,.273,0);
  for(const s of [-1,1]) mesh(spoke,new T.BoxGeometry(.010,.337,.013),lattice,s*.053,.373,.013);
  for(let k=0;k<7;k++)mesh(spoke,new T.BoxGeometry(.118,.012,.014),lattice,0,.213+k*.052,.014);
 }
 mesh(rotor,new T.SphereGeometry(.051,10,7),trim,0,0,.037);

 const car=new T.Group();g.add(car);
 const red=m('#d74231',{roughness:.56}), redDark=m('#88352d'), alloy=m('#514440',{metalness:.2,roughness:.55}), tyre=m('#28252c'), brass=m('#c88758'), glass=m('#42616b',{roughness:.3,metalness:.22});
 const square=(w,h,d,mat,x,y,z)=>mesh(car,new T.BoxGeometry(w,h,d),mat,x,y,z);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=64;shadowCanvas.height=64;
 const sc=shadowCanvas.getContext('2d'), haze=sc.createRadialGradient(32,32,3,32,32,32);haze.addColorStop(0,'#3f250fcf');haze.addColorStop(1,'#3f250f00');sc.fillStyle=haze;sc.fillRect(0,0,64,64);
 const shadow=mesh(car,new T.PlaneGeometry(.70,.84),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}),0,.017,0);shadow.rotation.x=-Math.PI/2;
 square(.29,.09,.48,alloy,0,.119,.055);
 square(.31,.145,.305,red,0,.224,.13);
 square(.23,.04,.23,redDark,0,.313,.147);
 square(.239,.153,.178,glass,0,.253,-.105);
 square(.262,.045,.209,red,0,.352,-.105);
 square(.107,.064,.054,red,0,.143,.314);
 square(.069,.015,.065,m('#ffecac',{emissive:'#f8ad51',emissiveIntensity:.36}),0,.167,-.20);
 for(const x of [-.15,.15]){
   for(const z of [-.091,.197]){
    const rear=z>0, rr=rear?.074:.086;
    const wheel=mesh(car,new T.CylinderGeometry(rr,rr,.046,14),tyre,x,.092,z);wheel.rotation.z=Math.PI/2;
    const hub=mesh(car,new T.CylinderGeometry(rr*.49,rr*.49,.050,10),brass,x,.092,z);hub.rotation.z=Math.PI/2;
   }
   square(.017,.02,.30,redDark,x*.64,.113,-.247);
 }
 square(.875,.059,.099,red,0,.072,-.342);
 for(const s of [-1,1])square(.062,.097,.195,redDark,s*.433,.083,-.407);
 const reel=new T.Group();reel.position.set(0,.123,-.404);car.add(reel);
 for(let i=0;i<5;i++){const a=i*TAU/5;mesh(reel,new T.BoxGeometry(.79,.010,.014),alloy,0,Math.cos(a)*.043,Math.sin(a)*.043);}
 for(let i=0;i<22;i++)square(.014,.018,.086,brass,(i-10.5)*.039,.048,-.426);
 const dust=new T.Group();car.add(dust);const motes=[];
 for(let i=0;i<21;i++){
  const a=random(), side=(random()-.5)*.43;
  const o=mesh(dust,new T.IcosahedronGeometry(.007+random()*.009,0),new T.MeshBasicMaterial({color:'#efc47e',transparent:true,opacity:0,depthWrite:false}));motes.push([o,a,side]);
 }
 // Little exhaust puffs drift independently of the moving harvester.
 const pipe=new T.CylinderGeometry(.012,.014,.092,8);
 mesh(car,pipe,alloy,-.110,.349,.135);
 mesh(car,new T.CylinderGeometry(.016,.016,.012,8),alloy,-.110,.397,.135);
 const exhaust=new T.Vector3(-.110,.407,.135), outlet=new T.Vector3();
 const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=64;
 const smokeCtx=smokeCanvas.getContext('2d');
 for(const [x,y,r,a] of [[30,37,21,.63],[23,29,15,.56],[40,31,18,.58],[33,23,16,.50]]){
   const puff=smokeCtx.createRadialGradient(x,y,0,x,y,r);
   puff.addColorStop(0,`rgba(255,250,238,${a})`);
   puff.addColorStop(.48,`rgba(255,250,238,${a*.63})`);
   puff.addColorStop(1,'rgba(255,250,238,0)');
   smokeCtx.fillStyle=puff;smokeCtx.fillRect(0,0,64,64);
 }
 const smokeTexture=new T.CanvasTexture(smokeCanvas);smokeTexture.colorSpace=T.SRGBColorSpace;
 const smoke=Array.from({length:8},(_,i)=>{
   const o=new T.Sprite(new T.SpriteMaterial({map:smokeTexture,color:i%2?'#fff7eb':'#f8ebda',transparent:true,opacity:0,depthWrite:false,toneMapped:false}));
   o.visible=false;g.add(o);
   return {o,start:new T.Vector3(),born:-Infinity,life:.74+(i%3)*.105,seed:i*2.39996};
 });
 let nextSmoke=0,smokeIndex=0;
 return {g,update:(p,t,state)=>{
  dial(p);crop.value=p;breeze.value=t;rotor.rotation.z=.49-t*.53;
  const a=TAU*p, r=1.32;car.position.set(Math.sin(a)*r,0,-Math.cos(a)*r);car.rotation.y=-a-Math.PI/2;
  reel.rotation.x=-p*TAU*12;
  car.updateMatrix();outlet.copy(exhaust).applyMatrix4(car.matrix);
  if(state!=='running')nextSmoke=t;
  if(t>0&&state==='running'&&t>=nextSmoke){
   const q=smoke[smokeIndex++%smoke.length];q.born=t;
   q.start.copy(outlet);
   nextSmoke=t+.17+(smokeIndex%3)*.031;
  }
  for(const q of smoke){
   const u=(t-q.born)/q.life;const active=t>0&&state!=='idle'&&u>=0&&u<1;
   q.o.visible=active;
   if(state==='idle')q.born=-Infinity;
   if(!active)continue;
   const size=.102+u*.158, drift=u*u;
   q.o.position.copy(q.start).lerp(outlet,.80*(1-smooth(.07,.78,u)));
   q.o.position.x+=drift*.114+u*.033*Math.cos(q.seed);q.o.position.y+=u*.315;
   q.o.position.z+=drift*.069+u*.025*Math.sin(q.seed);
   q.o.scale.set(size*1.13,size,1);
   q.o.material.rotation=q.seed+u*.38;
   q.o.material.opacity=(.60+.40*smooth(0,.12,u))*(1-smooth(.28,1,u))*.91;
  }
  const gain=smooth(.005,.028,p)*(1.-smooth(.955,1,p));
  for(const [o,b,side] of motes){const d=(b+p*9)%1;o.position.set(side*(.6+d),.07+d*.18,.22+d*.32);o.material.opacity=gain*(1-d)*.60;}
 }};
}

function surf(){
 const g=new T.Group(), random=rng(4198), dial=marks(g,'#fff1bc');
 const ambient={value:0};
 const rocky=m('#a9926e'), pebble=m('#c0ad8d'), sandLight=m('#ebca86'), navy=m('#243149'), white=m('#fff2d5');
 const rShore=(a)=>2.074+.045*Math.sin(a*6+.6)+.017*Math.cos(a*13);
 cyl(g,2.325,2.16,.245,-.34,m('#a07751'));cyl(g,2.34,2.325,.116,-.161,m('#c7a16d'));
 const coastSurface=disk(R,35,144,(x,z)=>.012+.017*smooth(1.97,2.34,Math.hypot(x,z)));
 const land=new T.ShaderMaterial({uniforms:{warm:{value:c('#e4b779')}},vertexShader:`
 varying vec2 vQ;
 void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec2 vQ;uniform vec3 warm;
 void main(){
  float flecks=fract(sin(dot(floor(vQ*224.),vec2(37.243,41.43)))*18056.312);
  vec3 col=warm*(1.+(flecks-.5)*.105);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 mesh(g,coastSurface,land);
 const ocean=disk(1,46,144,()=>.035), pos=ocean.getAttribute('position');
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),r=rShore(rad(x,z));pos.setXYZ(i,x*r,.039,z*r);
 }
 ocean.computeVertexNormals();
 const sea=new T.ShaderMaterial({uniforms:{uT:ambient,deep:{value:c('#0a7c91')},lagoon:{value:c('#57cbb8')},lightAqua:{value:c('#e1f3cb')}},vertexShader:`
 varying vec2 vQ;uniform float uT;
 void main(){
  vec3 p=position;
  p.y+=.006*(sin(p.x*11.+p.z*8.+uT*.9)+sin(p.z*13.-p.x*3.-uT*.72));
  vQ=p.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }
 `,fragmentShader:`
 varying vec2 vQ;uniform float uT;uniform vec3 deep,lagoon,lightAqua;
 void main(){
  float a=mod(atan(vQ.x,-vQ.y)+6.2831853,6.2831853),r=length(vQ);
  float shore=2.074+.045*sin(a*6.+.6)+.017*cos(a*13.);
  float atEdge=smoothstep(shore-.35,shore-.035,r);
  float inner=1.-smoothstep(.53,.89,r);
  vec2 q=vQ+vec2(sin(vQ.y*9.1+uT*.70),sin(vQ.x*8.4-uT*.48))*.10;
  float wr=sin(dot(q,vec2(18.4,11.8))+sin(q.y*10.)*1.8+uT*.94);
  float shimmer=pow(max(0.,wr),8.)*pow(max(0.,sin(dot(q,vec2(-9.,18.3))-uT*.68)),4.);
  vec3 col=mix(deep,lagoon,max(.14+wr*.038,max(atEdge,inner)*.88));
  float foam=(smoothstep(shore-.048,shore-.017,r)-smoothstep(shore-.013,shore,r));
  col=mix(col,lightAqua,foam*.63+shimmer*.25);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 mesh(g,ocean,sea);
 const tiny=disk(.58,11,82,(x,z)=>.073+.022*(1-smooth(.32,.58,Math.hypot(x,z))));
 const tip=tiny.getAttribute('position');
 for(let i=1;i<tip.count;i++){
   const x=tip.getX(i),z=tip.getZ(i),a=rad(x,z),q=1+.068*Math.sin(a*4)+.039*Math.cos(a*7);
   tip.setXYZ(i,x*q,tip.getY(i),z*q);
 }
 tiny.computeVertexNormals();mesh(g,tiny,sandLight);
 const rocks=[],rockTint=[];
 for(let i=0;i<24;i++){
   const a=random()*TAU,r=2.18+(random()-.5)*.24,s=.023+random()**2*.090;
   rocks.push([Math.sin(a)*r,.038,-Math.cos(a)*r,s*1.28,s*.68,s,a,.21]);
   rockTint.push(c('#a88d6d').lerp(c('#d4c19c'),random()));
 }
 stamp(g,new T.IcosahedronGeometry(1,1),m('#fff'),rocks,rockTint);
 for(const [x,z,s] of [[-.24,.031,.125],[.074,.14,.105],[-.04,.25,.047]]){
  const o=mesh(g,new T.IcosahedronGeometry(s,1),s<.06?pebble:rocky,x,.084,z);o.scale.set(1.25,.77,.92);
 }
 const palm=new T.Group();palm.position.set(-.13,.092,-.065);g.add(palm);
 const trunkPath=new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.007,.27,.01),new T.Vector3(.11,.53,.012),new T.Vector3(.255,.74,.027)]);
 const trunk=new T.TubeGeometry(trunkPath,20,.042,8,false);
 colorGeo(trunk,(x,y,z)=>c('#8d5a3d').lerp(c('#c58d58'),.45+.24*Math.cos(y*118)));
 mesh(palm,trunk,m('#fff',{vertexColors:true}));
 const crown=new T.Group();crown.position.copy(trunkPath.getPoint(1));palm.add(crown);
 const leafColors=[c('#366c45'),c('#678e46'),c('#94b842')];
 for(let j=0;j<7;j++){
   const a=j*TAU/7+.08, l=.46+random()*.23, v=[], idx=[], tint=[];
   for(let i=0;i<=18;i++){
     const s=i/18, taper=(.85+((i%3===1)?.14:0))*Math.pow(Math.sin(Math.PI*s),.82), yy=.13*Math.sin(s*Math.PI)-.15*s*s;
     for(let k=-1;k<=1;k++){v.push(k*taper*.125,yy+(k===0?.027*taper:0),-s*l);const cc=leafColors[j%2].clone().lerp(leafColors[2],.39*s+(k===0?.34:.09));tint.push(cc.r,cc.g,cc.b);}
     if(i<18){const n=i*3;idx.push(n,n+3,n+1,n+1,n+3,n+4,n+1,n+4,n+2,n+2,n+4,n+5);}
   }
   const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(v,3));b.setAttribute('color',new T.Float32BufferAttribute(tint,3));b.setIndex(idx);b.computeVertexNormals();
   mesh(crown,b,m('#fff',{vertexColors:true,side:T.DoubleSide}),0,0,0).rotation.y=a;
 }
 for(let j=0;j<3;j++)mesh(crown,new T.SphereGeometry(.039,8,6),m('#775036'),.058*Math.cos(j*TAU/3),-.043,.058*Math.sin(j*TAU/3));
 const star=new T.Shape();
 for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?.034:.087;i===0?star.moveTo(Math.cos(a)*r,Math.sin(a)*r):star.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
 star.closePath();const starB=new T.ExtrudeGeometry(star,{depth:.009,bevelEnabled:true,bevelThickness:.009,bevelSize:.008,bevelSegments:2,steps:1});starB.rotateX(-Math.PI/2);
 mesh(g,starB,m('#e78f56'),.29,.086,.246);
 const dune=[],duneCs=[];
 for(let j=0;j<100;j++){
   const a=random()*TAU,r=2.19+random()*.11,z=-Math.cos(a)*r,x=Math.sin(a)*r;
   if(Math.sin(a*11) < .31)continue;
   dune.push([x,.055,z,.012,.061+random()*.083,.011,a,random()*.29,(random()-.5)*.8]);duneCs.push(c('#748c4d').lerp(c('#abb760'),random()));
 }
 stamp(g,new T.ConeGeometry(1,1,4),m('#fff'),dune,duneCs);
 const shell=new T.Group();shell.position.set(-1.27,.035,1.77);shell.rotation.y=.56;g.add(shell);
 const shellTint=m('#f2c5a5'), shellValley=m('#ce9a84');
 for(let i=0;i<7;i++){
  const edge=(i-3)/3, r=.070-.008*Math.abs(edge), theta=edge*.84;
  const o=mesh(shell,new T.SphereGeometry(1,12,7),i%2===0?shellTint:shellValley,Math.sin(theta)*r*.68,.013,-Math.cos(theta)*r*.55);
  o.rotation.y=-theta;o.scale.set(.023,.017,r*.68);
 }
 // Group the little details so the coast does not become an evenly covered prop belt.
 const sprout=rng(1391), smallPalm=palm.clone(true);
 smallPalm.position.set(.22,.092,-.26);smallPalm.rotation.y=2.56;smallPalm.scale.setScalar(.58);g.add(smallPalm);
 const littleCrown=smallPalm.children[smallPalm.children.length-1];
 const tuftRoot=new T.Group();g.add(tuftRoot);
 const grasses=[],leafM=[m('#567747',{side:T.DoubleSide}),m('#84934c',{side:T.DoubleSide}),m('#9d9f54',{side:T.DoubleSide})];
 const spots=[[-.34,.090,.21,.90],[.30,.095,.12,.94],[-.29,.087,-.28,.64],
  [-1.58,.032,1.54,1.12],[-1.43,.031,1.66,.86],[1.50,.035,1.56,1.0],
  [1.71,.032,1.39,.76],[-1.88,.034,-1.10,.8],[.72,.034,-2.06,.85],[.85,.034,-2.03,.76]];
 for(const [x,y,z,scale] of spots){
   const grp=new T.Group();grp.position.set(x,y,z);grp.scale.setScalar(scale);tuftRoot.add(grp);
   const s0=sprout()*TAU;
   for(let i=0;i<5;i++){
     const h=.055+sprout()*.11,w=.013+sprout()*.01,d=.027+sprout()*.051;
     const bg=new T.BufferGeometry().setFromPoints([new T.Vector3(-w,0,0),new T.Vector3(w,0,0),new T.Vector3(w*.64,h*.51,d*.32),new T.Vector3(-w*.62,h*.53,d*.3),new T.Vector3(0,h,d)]);
     bg.setIndex([0,1,2,0,2,3,3,2,4]);bg.computeVertexNormals();
     const l=mesh(grp,bg,leafM[i%3],(sprout()-.5)*.038,0,(sprout()-.5)*.038);l.rotation.y=s0+i*TAU/5;
   }
   grasses.push([grp,sprout()*TAU]);
 }
 // A single striped umbrella & a folded towel on the quiet side of the beach.
 const cabana=new T.Group();cabana.position.set(-1.59,.043,-1.51);cabana.rotation.set(.055,-.38,-.06);g.add(cabana);
 const cloth=new T.Group();cloth.position.y=.29;cabana.add(cloth);
 const canvasA=m('#efb06e',{side:T.DoubleSide}),canvasB=m('#fff2c9',{side:T.DoubleSide}),pole=m('#a4815e');
 mesh(cabana,new T.CylinderGeometry(.009,.012,.322,8),pole,0,.160);
 const canopyRadius=.194;
 for(let i=0;i<8;i++){
   const angle=i*TAU/8, v=[],indices=[];
   for(let j=0;j<=3;j++)for(let k=0;k<=5;k++){
      const f=j/3,r=canopyRadius*f,b=angle+(k/5)*TAU/8;
      const d=.007*Math.sin(k/5*Math.PI)*f;
      v.push(Math.cos(b)*r,.083*(1-f**1.56)+d,Math.sin(b)*r);
      if(j<3&&k<5){const n=j*6+k;indices.push(n,n+1,n+6,n+1,n+7,n+6);}
   }
   const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(v,3));b.setIndex(indices);b.computeVertexNormals();
   mesh(cloth,b,i%2?canvasA:canvasB);
 }
 mesh(cloth,new T.SphereGeometry(.016,8,6),pole,0,.088,0);
 const towel=new T.Group();towel.position.set(-1.77,.045,-1.39);towel.rotation.y=-.66;g.add(towel);
 const terracotta=m('#ca875e'), canvasTan=m('#f7e1ac'), lagoonCloth=m('#73a5a6');
 mesh(towel,new T.BoxGeometry(.100,.014,.218),lagoonCloth);
 for(const d of [-.081,-.061,.057,.079])mesh(towel,new T.BoxGeometry(.098,.003,.011),canvasTan,0,.008,d);
 for(let i=0;i<5;i++)mesh(towel,new T.BoxGeometry(.009,.004,.027),canvasTan,(i-2)*.019,.001,.115);
 const bucket=new T.Group();bucket.position.set(-1.44,.039,-1.65);bucket.rotation.z=.12;g.add(bucket);
 mesh(bucket,new T.CylinderGeometry(.034,.024,.054,12),terracotta,0,.029);
 const handle=new T.TorusGeometry(.034,.004,4,12,Math.PI);
 mesh(bucket,handle,canvasTan,.001,.056,0);
 for(const [x,z,s] of [[-.42,-.077,.037],[.27,-.25,.063],[.34,-.17,.041],[1.63,1.46,.042],[1.55,1.55,.022]]){
   const o=mesh(g,new T.IcosahedronGeometry(s,1),s>.045?rocky:pebble,x,x<.6?.093:.036,z);o.scale.set(1.29,.70,.84);
 }
 const crab=new T.Group(), crabLegs=[];g.add(crab);
 const crabPaint=m('#d77348'),crabShell=m('#de8c56'),eyeDark=m('#3b3432');
 function pebShape(parent,material,x,y,z,sx,sy,sz){
   const o=mesh(parent,new T.SphereGeometry(1,12,8),material,x,y,z);o.scale.set(sx,sy,sz);return o;
 }
 pebShape(crab,crabShell,0,.036,0,.089,.036,.062);
 for(const side of [-1,1]){
   for(let j=0;j<3;j++){
      const l=new T.Group();l.position.set(side*.067,.025,-.023+j*.028);crab.add(l);
      const shin=pebShape(l,crabPaint,side*.030,0,.005,.043,.009,.009);
      shin.rotation.z=-side*.22;crabLegs.push([l,j,side]);
   }
   const claw=pebShape(crab,crabPaint,side*.105,.056,-.054,.033,.020,.033);
   claw.rotation.y=side*.28;
   pebShape(crab,crabShell,side*.038,.069,-.044,.013,.027,.012);
   pebShape(crab,eyeDark,side*.038,.088,-.048,.009,.009,.009);
 }
 // Two little gulls wander over one sector, while the clock cue stays readable.
 const gulls=[],feather=m('#fff1d4',{side:T.DoubleSide}),wingTip=m('#647c84',{side:T.DoubleSide});
 for(let j=0;j<2;j++){
   const bird=new T.Group();g.add(bird);const wings=[];
   pebShape(bird,feather,0,0,0,.023,.022,.056);
   pebShape(bird,feather,0,.011,-.041,.021,.021,.027);
   const beak=mesh(bird,new T.ConeGeometry(.012,.037,6),terracotta,0,.009,-.068);beak.rotation.x=-Math.PI/2;
   for(const side of [-1,1]){
     const wing=new T.Group();bird.add(wing); wings.push([wing,side]);
     const v=[0,.001,-.026,side*.087,.013,-.049,side*.166,.009,.005,side*.109,-.006,.043,side*.015,-.006,.03];
     const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(v,3));b.setIndex([0,1,3,0,3,4,1,2,3]);b.computeVertexNormals();
     mesh(wing,b,feather);
     const end=new T.BufferGeometry().setFromPoints([new T.Vector3(side*.095,.015,-.042),new T.Vector3(side*.166,.012,.006),new T.Vector3(side*.110,-.003,.043)]);
     end.computeVertexNormals();mesh(wing,end,wingTip);
   }
   bird.scale.setScalar(j===0?1:.78);gulls.push([bird,wings]);
 }
 const shoreBits=[];
 for(const [a,len,phase] of [[.52,.25,.6],[1.83,.19,1.2],[2.76,.27,.4],[4.01,.29,1.9],[5.24,.20,2.3]]){
   const n=20, geo=new T.BufferGeometry(), b=new T.Float32BufferAttribute(new Float32Array((n+1)*6),3),ii=[];
   for(let i=0;i<n;i++){const k=i*2;ii.push(k,k+1,k+2,k+1,k+3,k+2);}
   geo.setAttribute('position',b);geo.setIndex(ii);
   const o=mesh(g,geo,new T.MeshBasicMaterial({color:'#e2fff0',side:T.DoubleSide,transparent:true,opacity:.23,depthWrite:false}));
   o.frustumCulled=false;o.renderOrder=1;shoreBits.push([o,b,n,a,len,phase]);
 }
 function smallMotion(t){
   littleCrown.rotation.x=Math.sin(t*1.8+.8)*.056;
   cloth.rotation.z=Math.sin(t*1.9)*.034;cloth.rotation.x=Math.sin(t*.91)*.023;
   for(const [grp,phase] of grasses){grp.rotation.x=Math.sin(t*2.1+phase)*.14;grp.rotation.z=Math.sin(t*1.7+phase)*.10;}
   const pos=2.23;
   const a=2.51+Math.sin(t*1.08)*.085;
   crab.position.set(Math.sin(a)*pos,.036+.006*Math.abs(Math.sin(t*8)), -Math.cos(a)*pos);
   crab.rotation.y=-a+.16*Math.sin(t*1.05);
   for(const [leg,j,side] of crabLegs)leg.rotation.z=Math.sin(t*10+j*2.13)*.29*side;
   for(let i=0;i<gulls.length;i++){
    const [bird,wings]=gulls[i],phase=t*.62+i*.82;
    bird.position.set(-1.46+Math.sin(phase)*.54,.50+i*.14+.075*Math.sin(t*1.3+i),.28-i*.49+Math.cos(phase)*.66);
    bird.rotation.y=-phase-Math.PI/2;bird.rotation.z=.10*Math.sin(phase);
    for(const [wing,side] of wings)wing.rotation.z=side*(.14+Math.sin(t*7.2+i)*.42);
   }
   for(const [o,attr,n,a,len,phase] of shoreBits){
     const time=t*1.41+phase, breathe=.5+.5*Math.sin(time);
     for(let i=0;i<=n;i++){
       const f=i/n,angle=a+len*(f-.5),taper=Math.sin(Math.PI*f)**.8;
       const r=rShore(angle)-.181+breathe*.08+Math.sin(f*13.+time)*.011;
       for(let k=0;k<2;k++){
         const rr=r+k*(.007+ .021*taper)*taper;
         attr.setXYZ(i*2+k,Math.sin(angle)*rr,.054,-Math.cos(angle)*rr);
       }
     }
     attr.needsUpdate=true;o.material.opacity=.18+.29*Math.sin(breathe*Math.PI);
   }
 }
 const mover=new T.Group();g.add(mover);
 const rider=new T.Group();mover.add(rider);
 mesh(rider,new T.SphereGeometry(1,20,12),white,0,.02,0).scale.set(.113,.027,.265);
 mesh(rider,new T.SphereGeometry(1,18,10),m('#ef8f48'),0,.044,-.01).scale.set(.062,.010,.197);
 const body=new T.Group();body.position.y=.056;rider.add(body);
 const skin=m('#eab083'), orange=m('#e86b36'), shorts=m('#284d67'), hair=m('#52372e'), shoe=m('#f0ac80');
 const upper=new T.Group();body.add(upper);
 const upAxis=new T.Vector3(0,1,0), delta=new T.Vector3();
 const stance=[];
 function joint(parent,r,material){
   return mesh(parent,new T.CapsuleGeometry(r,1,4,7),material);
 }
 function fit(o,ax,ay,az,bx,by,bz){
   delta.set(bx-ax,by-ay,bz-az);
   const len=delta.length();
   o.position.set((ax+bx)*.5,(ay+by)*.5,(az+bz)*.5);
   o.scale.y=len;
   o.quaternion.setFromUnitVectors(upAxis,delta.divideScalar(Math.max(.0001,len)));
 }
 const torso=mesh(upper,new T.SphereGeometry(1,14,11),orange,.009,.107,-.003);torso.scale.set(.10,.114,.067);
 const hips=mesh(upper,new T.SphereGeometry(1,13,10),shorts,0,.011,.022);hips.scale.set(.090,.053,.067);
 for(const i of [-1,1]){
   const z=i*.105;
   mesh(body,new T.SphereGeometry(.027,10,7),shoe,i*.045,.011,z-.012).scale.set(.83,.59,1.31);
   stance.push({i,z,thigh:joint(body,.031,shorts),shin:joint(body,.023,skin),
      shoulder:joint(upper,.026,orange),arm:joint(upper,.020,skin)});
 }
 mesh(upper,new T.SphereGeometry(.092,18,14),skin,.008,.237,-.039).scale.set(.94,1,.91);
 const coiffure=mesh(upper,new T.SphereGeometry(.095,15,12),hair,.005,.277,-.026);coiffure.scale.set(.98,.68,.95);
 mesh(upper,new T.SphereGeometry(.053,12,8),hair,-.034,.276,-.085).scale.set(1.04,.65,1.12);
 for(const i of [-1,1])mesh(upper,new T.SphereGeometry(.008,8,6),navy,i*.032,.235,-.120);
 function balance(t,load,bank,push){
   const shift=bank*.18+.018*Math.sin(t*3.4);
   const poseY=.160-.053*load;
   const poseZ=.020+.036*load-.024*push;
   upper.position.set(shift,poseY,poseZ);
   upper.rotation.set(-.14+.40*load-.18*push,-.13*Math.sin(t*2.1),-.85*bank);
   for(const {i,z,thigh,shin,shoulder,arm} of stance){
     const kX=i*(.053+.021*load)+shift*.70;
     const kY=.085-.022*load;
     const kZ=z*.50-.044*load-.020;
     fit(thigh,shift+i*.043,poseY,poseZ+.012,kX,kY,kZ);
     fit(shin,kX,kY,kZ,i*.045,.022,z);
     const lift=.025*Math.sin(t*3.2+i*.65)+i*bank*.18;
     const elbowX=i*(.146+.020*load),elbowY=.075+lift,elbowZ=-.039+i*.049+.030*push;
     fit(shoulder,i*.069,.128,-.008,elbowX,elbowY,elbowZ);
     fit(arm,elbowX,elbowY,elbowZ,i*(.200+.019*load),.047+lift*1.50,-.072+i*.070+.05*push);
   }
 }
 // In the rider's frame X points in toward the island; -Z is the direction of travel.
 // A broad crest spans X along the clock radius, building and breaking across Z.
 const profileCurve=new T.CatmullRomCurve3([
  new T.Vector3(0,0,.51),new T.Vector3(0,.016,.36),new T.Vector3(0,.063,.21),
  new T.Vector3(0,.144,.105),new T.Vector3(0,.238,.032),new T.Vector3(0,.259,-.022),
  new T.Vector3(0,.174,-.106),new T.Vector3(0,.041,-.258),new T.Vector3(0,0,-.41)
 ]);
 const W=32,L=54, verts=(W+1)*(L+1);
 const profile=Array.from({length:W+1},(_,i)=>profileCurve.getPoint(i/W));
 const waveB=new T.BufferGeometry(), wp=new T.Float32BufferAttribute(new Float32Array(verts*3),3);
 const wcols=[],win=[],waveUV=[];
 const base=c('#0e939c'), shoulder=c('#41b9b0'), jade=c('#91dccc'), foam=c('#e9ffe8');
 for(let j=0;j<=L;j++)for(let k=0;k<=W;k++){
   const u=j/L,s=k/W;
   const lip=Math.exp(-(((s-.61)*10)**2));
   const tint=base.clone().lerp(shoulder,smooth(.2,.55,s)*.8).lerp(jade,lip*.75).lerp(foam,lip*(.21+.07*Math.sin(u*53)));
   wcols.push(tint.r,tint.g,tint.b);waveUV.push(u,s);
   if(j<L&&k<W){const n=j*(W+1)+k;win.push(n,n+1,n+W+1,n+1,n+W+2,n+W+1);}
 }
 waveB.setIndex(win);waveB.setAttribute('position',wp);
 waveB.setAttribute('color',new T.Float32BufferAttribute(wcols,3));
 waveB.setAttribute('aTide',new T.Float32BufferAttribute(waveUV,2));
 const waveMat=m('#fff',{vertexColors:true,side:T.DoubleSide,roughness:.37,metalness:.02,transparent:true,depthWrite:false,emissive:'#075564',emissiveIntensity:.19});
 waveMat.onBeforeCompile=shader=>{
   shader.uniforms.uSurfTime=ambient;
   shader.vertexShader='attribute vec2 aTide; varying vec2 vTide;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTide=aTide;');
   shader.fragmentShader='uniform float uSurfTime; varying vec2 vTide;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 q=vTide;
    float time=uSurfTime*1.45;
    float wav=sin(q.x*56.+time)+.37*sin(q.x*107.-time*.58);
    float lip=exp(-pow(abs((q.y-.605+wav*.027)*11.),2.));
    float glassLines=pow(max(0.,sin(q.x*69.-q.y*30.+time+sin(q.x*25.+time*.65))),7.);
    float breaks=smoothstep(-.27,.82,sin(q.x*28.+time*.78)+sin(q.x*51.-time)*.31);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.98,.92),min(.96,lip*(.31+.59*breaks)+glassLines*.165*lip));
    diffuseColor.a*=smoothstep(0.,.12,q.x)*(1.-smoothstep(.84,1.,q.x))*smoothstep(0.,.25,q.y)*(1.-smoothstep(.75,1.,q.y));
   `);
 };
 const crestMesh=mesh(mover,waveB,waveMat);crestMesh.frustumCulled=false;crestMesh.renderOrder=1;
 function spread(u){return smooth(0,.22,u)*(1-smooth(.57,1,u))*(.88+.12*Math.cos((u-.29)*3.));}
 function span(u){return -.33+1.49*u;}
 function bend(u,t){return (u-.30)**2*.103-.017+.016*Math.sin(u*11-t*1.78);}
 const dropGeo=new T.SphereGeometry(1,7,6), droplets=[];
 function waveHeight(u,z,t,tall){
   const local=z-bend(u,t);
   if(local>profile[0].z||local<profile[W].z)return 0;
   for(let k=1;k<=W;k++)if(local>=profile[k].z){
     const lo=profile[k-1],hi=profile[k],fraction=cap((lo.z-local)/Math.max(.0001,lo.z-hi.z));
     return (lo.y+(hi.y-lo.y)*fraction)*waveAmp(u,t,tall);
   }
   return 0;
 }
 function waveAmp(u,t,tall){return spread(u)*tall*(.97+.11*Math.sin(u*16-t*3.12));}
 const riderU=.33/1.49;
 for(let j=0;j<70;j++){
   const material=m(j%5?'#e8fff2':'#fff8dd',{roughness:.34,transparent:true,opacity:0,depthWrite:false});
   const o=mesh(mover,dropGeo,material);o.renderOrder=3;
   droplets.push([o,.11+random()*.73,random(),.009+random()**2*.019,random(),random()]);
 }
 const foamBits=[];
 for(let j=0;j<51;j++){
   const material=new T.MeshBasicMaterial({color:j%4?'#d9f9ec':'#fff7df',transparent:true,depthWrite:false});
   const o=mesh(mover,new T.IcosahedronGeometry(1,0),material);o.renderOrder=2;
   foamBits.push([o,.02+random()*.94,random(),random()]);
 }
 function animate(p,t,state){
   ambient.value=t;dial(p);smallMotion(t);
   crown.rotation.z=Math.sin(t*1.64)*.041;
   const a=TAU*p,r=1.62;
   mover.position.set(Math.sin(a)*r,.041,-Math.cos(a)*r);mover.rotation.y=-a-Math.PI/2;
   const rise=smooth(.002,.10,p),finish=1-smooth(.89,1,p);
   const turn=Math.max(0,Math.cos(a*4));
   const swell=.50+.50*Math.sin(t*3.06+.29*Math.sin(t*1.11)+a*.73);
   const tall=(.71+.38*rise)*finish*(.77+.39*swell+.10*turn*turn);
   const boardZ=bend(riderU,t)+.01+(.06*Math.sin(t*2.55+a*.9))*finish;
   const mid=waveHeight(riderU,boardZ,t,tall),nose=waveHeight(riderU,boardZ-.115,t,tall),back=waveHeight(riderU,boardZ+.115,t,tall);
   const bank=(.102+.12*Math.sin(a*4-.32)+.103*Math.sin(t*2.86+.7))*finish;
   rider.position.set(.012*Math.sin(t*2.2)*finish,.007+Math.max(mid,.58*(nose+back)),boardZ);
   rider.rotation.z=bank;
   rider.rotation.x=Math.atan2(nose-back,.28)*.53-.04*finish;
   balance(t, (.26+.61*swell)*finish,bank,Math.sin(t*3.06+1.48)*finish);
   crestMesh.visible=tall>.017;
   waveMat.opacity=finish>.07?1:finish/.07;
   for(let j=0;j<=L;j++){
    const u=j/L, x=span(u);
    const amp=waveAmp(u,t,tall);
    const z0=bend(u,t);
    for(let k=0;k<=W;k++){
      const q=profile[k], v=k/W, ripple=.042*Math.sin(u*29+v*13-t*3.7)*q.y;
      wp.setXYZ(j*(W+1)+k,x,q.y*amp+ripple*amp,z0+q.z);
    }
   }
   if(crestMesh.visible){wp.needsUpdate=true;waveB.computeVertexNormals();}
   const power=(.27+.73*rise)*finish*(.77+.23*swell);
   for(const [o,u,seed,s,drift,pop] of droplets){
    const life=(t*(1.35+pop*.41)+seed)%1;
    const y=waveAmp(u,t,tall)*.225+Math.sin(life*Math.PI)*(.035+pop*.220)*finish*(.53+.47*swell)-life*(.150+drift*.124);
    o.visible=y>.012&&finish>.02;
    if(o.visible){
     const x=span(u)+(drift-.52)*life*.23;
     o.position.set(x,y,bend(u,t)-.066-life*(.10+pop*.31));
     o.scale.set(s,s*(.9+pop*.68),s*.87);
     o.rotation.z=(drift-.5)*1.4;
     o.material.opacity=(1-life)**.6*power*(.68+.30*pop);
    }
   }
   for(const [o,u,b,j] of foamBits){
    const ph=(t*.84+b)%1,env=spread(u);
    const q=(.015+.041*j)*(.67+.62*ph);
    o.visible=finish>.02;
    o.position.set(span(u)+.025*Math.sin(t*3+u*21),.006+env*tall*(.18+.067*Math.sin(ph*Math.PI))*(1-ph*.85),bend(u,t)-.037-ph*(.27+.14*j));
    o.scale.set(q*(1.25+j*.54),q*.33,q*(.8+j*.40));
    o.material.opacity=(1-ph)*power*(.57+.42*env);
   }
 }
 return {g,update:animate};
}

function snow(){
 const g=new T.Group(), rand=rng(951338);
 const start=.151, tickGroup=new T.Group();g.add(tickGroup);tickGroup.rotation.y=-TAU*start;
 const dial=marks(tickGroup,'#ffdd9e');
 const time={value:0}, progress={value:0}, shine={value:0}, lanternPos={value:new T.Vector2()};
 const snowMat=m('#b9cbed',{roughness:.82,emissive:'#4b67a1',emissiveIntensity:.18});
 const driftMat=m('#8b9dc9',{roughness:.88,emissive:'#514a90',emissiveIntensity:.19});
 const icy=m('#a8cbe3',{roughness:.46,emissive:'#294a77',emissiveIntensity:.24});
 const wood=m('#9c5831',{roughness:.94});
 const darkWood=m('#4f2b32'), trim=m('#cf8b43'), brass=m('#ecb85d',{metalness:.32,roughness:.43});
 const amber=m('#ffe9ad',{emissive:'#ff9e36',emissiveIntensity:1.24});
 const rose=m('#d53948',{roughness:.5}), roseDark=m('#902343'), cream=m('#ffe9b8');
 const spruce=m('#3d756b',{roughness:.87,emissive:'#236472',emissiveIntensity:.22});
 const spruceDark=m('#21514d',{roughness:.88,emissive:'#1e4a70',emissiveIntensity:.22});
 const paleRock=m('#91a8cf',{roughness:.96});
 const moss=m('#527770');
 const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);p.add(a);return a;};
 const ball=new T.SphereGeometry(1,18,12);
 const oval=(p,mat,x,y,z,sx,sy,sz)=>{const a=mesh(p,ball,mat,x,y,z);a.scale.set(sx,sy,sz);return a;};
 const box=(p,mat,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),mat,x,y,z);
 const log=(p,mat,from,to,r0,r1=r0,sides=10)=>{
   const a=new T.Vector3(...from),b=new T.Vector3(...to),v=b.clone().sub(a);
   const o=mesh(p,new T.CylinderGeometry(r1,r0,v.length(),sides),mat);
   o.position.copy(a.addScaledVector(v,.5));
   o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
 };
 const tube=(p,mat,points,r=.02)=>{
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   return mesh(p,new T.TubeGeometry(curve,24,r,7,false),mat);
 };
 cyl(g,2.06,1.96,.13,-.469,m('#55465b'));
 cyl(g,2.31,2.055,.23,-.318,m('#a57d67'));
 cyl(g,2.34,2.31,.13,-.140,m('#dad8e8'));
 const lakeDist=(x,z)=>{
   const a=(x-.56)/1.31,b=(z+.025)/1.30;
   return Math.hypot(a,b)+.042*Math.sin(x*8.+z*4.3)+.027*Math.cos(z*9.-x*3.1);
 };
 const ground=(x,z)=>{
   const r=Math.hypot(x,z),road=Math.exp(-Math.pow((r-1.965)*15,2));
   const waves=.018*Math.sin(x*6.4+z*2.2)*Math.sin(z*5.7)+.022*Math.sin(z*4.2-x*3.);
   const knoll=.09*Math.exp(-((x+.89)**2+(z+.65)**2)*2.5);
   const top=.052+(waves*.60+knoll)*(1-road*.86);
   return -.045+(top+.045)*smooth(.976,1.084,lakeDist(x,z));
 };
 const snowGeo=colorGeo(disk(R,73,172,ground),(x,y,z)=>{
   const d=lakeDist(x,z),r=Math.hypot(x,z);
   const color=c('#a2b4db').lerp(c('#808ec1'),.25+.24*Math.sin(z*4+x)*Math.cos(x*3-z));
   return color.lerp(c('#c6bcdf'),smooth(1.65,2.31,r)*.36).lerp(c('#829ed0'),(1-smooth(.992,1.07,d))*.7);
 });
 mesh(g,snowGeo,m('#fff',{vertexColors:true,roughness:.81,emissive:'#6771a1',emissiveIntensity:.18}));
 const lake=new T.ShaderMaterial({uniforms:{uTime:time,uShine:shine,uLamp:lanternPos},vertexShader:`
 varying vec2 vQ;
 void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec2 vQ; uniform float uTime,uShine;uniform vec2 uLamp;
 float pool(vec2 p,vec2 ctr,vec2 scale){vec2 q=(p-ctr)*scale;return exp(-dot(q,q));}
 void main(){
  vec2 q=vQ;
  float lake=length((q-vec2(.56,-.025))/vec2(1.31,1.30))+.042*sin(q.x*8.+q.y*4.3)+.027*cos(q.y*9.-q.x*3.1);
  if(lake>1.048||length(q)>2.325)discard;
  float rip=sin(q.y*49.+sin(q.x*15.)*1.35+uTime*1.46)*sin(q.x*16.-uTime*.62+q.y*4.);
  float muscle=sin(q.y*16.+q.x*7.+uTime*.82+sin(q.x*6.)*2.);
  vec3 col=mix(vec3(.029,.083,.22),vec3(.15,.31,.59),smoothstep(.05,1.12,lake)*.44+.12*muscle);
  float stripe=sin(q.y*37.+uTime*.85+.77*sin(q.x*13.));
  float flash=pow(max(0.,rip),6.);
  col+=vec3(.16,.35,.56)*flash*.16;
  float g=pool(q,vec2(.83+.13*sin(uTime*.64+q.y*5.),-.43),vec2(3.0,.90));
  float pink=pool(q,vec2(1.25+.10*sin(uTime*.55+q.y*6.),-.32),vec2(5.,1.04));
  col+=(vec3(.10,.61,.45)*g+vec3(.49,.14,.53)*pink)*(.28+.38*stripe*stripe)*(.83+uShine*.24);
  float gold=pool(q,vec2(-.23+sin(q.y*29.+uTime*.84)*.037,.46),vec2(8.3,1.71));
  col+=gold*vec3(.95,.48,.135)*(.32+.67*pow(.5+.5*stripe,2.))*(.85+uShine*.28);
  float passing=pool(q,uLamp,vec2(4.4,4.4));
  col+=vec3(.82,.43,.17)*passing*(.14+.36*stripe*stripe);
  col+=vec3(.22,.39,.59)*smoothstep(.931,1.02,lake)*.37;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 mesh(g,disk(2.33,30,144,()=>0),lake,0,.013,0);
 // Mounded background relief, inside the circular silhouette.
 for(const [x,z,w,h,d] of [[-.73,-1.22,.52,.235,.38],[.35,-1.24,.64,.255,.34],[.96,-.97,.36,.146,.33],[-1.29,-.86,.37,.13,.32]]){
   oval(g,driftMat,x,.026,z,w,h,d).rotation.y=.21;
   oval(g,snowMat,x-.047,.065+h*.54,z-.025,w*.80,h*.56,d*.79).rotation.z=.035;
 }
 const cabin=group(g,-.82,.085,-.36);cabin.rotation.y=-.31;
 oval(cabin,driftMat,0,-.015,.018,.71,.105,.643);
 box(cabin,darkWood,0,.275,0,.83,.47,.73);
 for(let i=0;i<7;i++){
   const y=.095+i*.061;
   for(const d of [-1,1]){
     log(cabin,i%3===1?trim:wood,[-.47,y,d*.342],[.47,y,d*.342],.040);
     log(cabin,wood,[d*.412,y,-.416],[d*.412,y,.426],.038);
   }
 }
 for(let i=0;i<5;i++){
   const y=.507+i*.041,x=.38-i*.075;
   if(x>.03)for(const d of [-1,1])log(cabin,wood,[-x,y,d*.336],[x,y,d*.336],.027);
 }
 // Thick rounded A-frame snow cap with sculpted soft scallops along the eaves.
 function roofSkin(mat,w,d,base,rise){
   const v=[],ix=[], nx=36,nz=18;
   for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
     const u=i/nx*2-1,vv=j/nz*2-1;
     const x=u*w*(1-.044*Math.pow(Math.abs(vv),8));
     const z=vv*d*(1-.042*Math.pow(Math.abs(u),8))+.009*Math.sin(u*15.)*Math.pow(Math.abs(vv),5);
     const y=base+rise*(1-.96*Math.pow(Math.sqrt(u*u+.011),.95))+.034*Math.sin(vv*5.7+u*9.)*Math.pow(Math.abs(u),5);
     v.push(x,y,z);
     if(i&&j){const k=i*(nz+1)+j;ix.push(k,k-1,k-nz-1,k-1,k-nz-2,k-nz-1);}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();
   mesh(cabin,geo,mat);
 }
 roofSkin(m('#663948',{side:T.DoubleSide}),.553,.527,.475,.440);
 roofSkin(m('#bdcdf1',{side:T.DoubleSide,emissive:'#635579',emissiveIntensity:.16}),.567,.538,.505,.453);
 for(const side of [-1,1])for(let j=0;j<8;j++){
   const z=-.457+j*.13,r=.064+.017*Math.sin(j*2.3+side);
   oval(cabin,snowMat,side*(.525+.016*Math.sin(j*1.4)),.529+.021*Math.cos(j*1.7),z,r,.066+.017*Math.cos(j*1.8),.104);
 }
 for(const z of [-.454,.454]){
   log(cabin,trim,[-.48,.475,z],[0,.881,z],.028);
   log(cabin,trim,[0,.881,z],[.48,.475,z],.028);
 }
 box(cabin,darkWood,.087,.220,.382,.25,.31,.054);
 box(cabin,wood,.087,.218,.417,.192,.279,.025);
 oval(cabin,wood,.087,.353,.417,.097,.060,.021);
 box(cabin,trim,.087,.065,.455,.36,.061,.202);
 box(cabin,trim,.087,.029,.531,.44,.050,.225);
 oval(cabin,brass,.143,.232,.437,.018,.018,.010);
 const window=(parent,x,y,z,w,h,rotate=0)=>{
   const a=group(parent,x,y,z);a.rotation.y=rotate;
   box(a,darkWood,0,0,0,w+.045,h+.055,.061);
   box(a,amber,0,0,.034,w,h,.016);
   box(a,trim,0,0,.049,.018,h+.018,.016); box(a,trim,0,0,.049,w+.016,.018,.016);
   box(a,trim,0,-h*.55,.039,w+.065,.026,.078);
   oval(a,snowMat,0,h*.53,.038,w*.61,.025,.044);
 };
 window(cabin,-.217,.322,.410,.205,.168);
 window(cabin,.016,.594,.356,.158,.136);
 window(cabin,-.442,.307,.09,.211,.156,-Math.PI/2);
 box(cabin,paleRock,.285,.789,-.142,.174,.390,.157);
 for(let j=0;j<4;j++)box(cabin,j%2?darkWood:paleRock,.287,.655+j*.082,-.137,.187,.056,.174);
 box(cabin,darkWood,.285,1.011,-.142,.204,.049,.185);
 oval(cabin,snowMat,.285,1.042,-.141,.135,.040,.109);
 const chimney=new T.Vector3(.285,1.057,-.142);cabin.updateMatrix();chimney.applyMatrix4(cabin.matrix);
 function lamp(p,x,y,z,scale=1){
   const a=group(p,x,y,z);a.scale.setScalar(scale);
   box(a,darkWood,0,-.075,0,.115,.027,.104);box(a,amber,0,-.009,0,.079,.123,.074);
   for(const xx of [-.047,.047])for(const zz of [-.043,.043])log(a,brass,[xx,-.071,zz],[xx,.052,zz],.008);
   box(a,brass,0,.063,0,.117,.028,.107);
   const top=mesh(a,new T.ConeGeometry(.078,.057,4),darkWood,0,.103,0);top.rotation.y=Math.PI*.25;
   return a;
 }
 lamp(cabin,.297,.388,.458,.80);
 const cabinLight=new T.PointLight('#ffc178',.67,2.05,2);cabinLight.position.set(.275,.388,.605);cabin.add(cabinLight);
 const glowMat=(color,strength)=>new T.ShaderMaterial({uniforms:{uColor:{value:c(color)},strength:{value:strength}},vertexShader:`
 varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec2 uv0;uniform vec3 uColor;uniform float strength;
 void main(){float r=length(uv0-.5)*2.;gl_FragColor=vec4(uColor,(1.-smoothstep(0.,1.,r))*strength); #include <colorspace_fragment>
 }`.replace('; #include',';\n #include'),transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
 for(const [x,z,w] of [[-.64,.232,1.0],[-.97,.17,.57]]){
   const glow=mesh(g,new T.PlaneGeometry(w,w*.78),glowMat('#ffaf60',.35),x,.121,z);glow.rotation.x=-Math.PI/2;
 }
 function pine(x,z,s){
   const a=group(g,x,ground(x,z),z);a.scale.setScalar(s);
   log(a,wood,[0,0,0],[0,.65,0],.062,.032);
   for(let j=0;j<4;j++){
     const y=.275+j*.185,r=.315-j*.064;
     const cone=mesh(a,new T.ConeGeometry(r,.45-j*.037,11),j%2?spruce:spruceDark,0,y-.008,0);cone.rotation.y=j*.53+x;
     oval(a,snowMat,-.021,y+.103,0,r*.83,.090-j*.006,r*.83);
     for(let k=0;k<5;k++){
       const q=k*TAU/5+j*.40;
       oval(a,snowMat,Math.sin(q)*r*.64,y+.052+Math.sin(q*3)*.012,Math.cos(q)*r*.64,r*.34,.054,r*.36);
     }
   }
   oval(a,snowMat,-.011,1.005,0,.070,.133,.070);
 }
 for(const v of [[-1.29,-.48,.99],[-1.02,-1.00,.51],[-1.48,-.69,.42],[-.50,-1.22,.49],[.92,-1.29,.43],[1.21,-1.03,.41],[1.36,-.73,.35],[1.56,.93,.50],[-1.31,.59,.39],[.05,-1.26,.34]])pine(...v);
 for(let i=0;i<64;i++){
   const a=rand()*TAU,x=.56+Math.sin(a)*(1.29+(rand()-.5)*.1),z=-.025-Math.cos(a)*(1.3+(rand()-.5)*.09);
   if(Math.hypot(x,z)>1.83||x<-.40&&z<.20)continue;
   const r=.037+rand()*.11,y=Math.max(.039,ground(x,z));
   oval(g,paleRock,x,y,z,r,r*.48,r*.66);
   oval(g,snowMat,x-.006,y+r*.29,z,r*.89,r*.40,r*.57);
 }
 const iceFloats=[];
 for(const [x,z,w] of [[1.28,.59,.148],[1.20,.77,.108],[1.44,-.14,.137],[.32,1.02,.093]]){
   const floe=group(g,x,.034,z);oval(floe,icy,0,0,0,w,.032,w*.63);oval(floe,snowMat,0,.023,0,w*.89,.017,w*.52);iceFloats.push({floe,x,z});
 }
 for(const [x,z] of [[-1.64,.36],[-1.04,.78],[1.55,.66]]){
   for(let j=0;j<12;j++){
     const a=j*2.4,r=rand()*.13,yy=ground(x,z)+.05+rand()*.09;
     oval(g,j%3===0?rose:moss,x+Math.sin(a)*r,yy,z+Math.cos(a)*r,.033,.03,.031);
   }
   oval(g,snowMat,x,ground(x,z)+.122,z,.133,.056,.104);
 }
 const trackAngle=p=>TAU*(p+start);
 const trackR=a=>1.956+.026*Math.sin(a*2+.5)+.018*Math.sin(a*5);
 const track=(a,lane=0)=>{
   const r=trackR(a)+lane,x=Math.sin(a)*r,z=-Math.cos(a)*r;return [x,ground(x,z),z];
 };
 const lines=[];
 function trackMesh(lane,width,glow){
   const vv=[],uv=[],ix=[],n=240;
   for(let i=0;i<=n;i++){
     const f=i/n,a=trackAngle(f);
     for(const w of [-width,width]){
       const [x,y,z]=track(a,lane+w);vv.push(x,y+.009+(glow?.008:0),z);uv.push(f,w<0?0:1);
     }
     if(i>0){const k=i*2;ix.push(k-2,k,k-1,k-1,k,k+1);}
   }
   const b=new T.BufferGeometry();
   b.setAttribute('position',new T.Float32BufferAttribute(vv,3));b.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.setIndex(ix);
   const mat=new T.ShaderMaterial({uniforms:{uProgress:progress,uGlow:{value:glow}},vertexShader:`
   varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,fragmentShader:`
   varying vec2 vUV;uniform float uProgress,uGlow;
   void main(){float d=uProgress-vUV.x,side=1.-smoothstep(.11,.5,abs(vUV.y-.5));
   float done=smoothstep(0.,.005,d);
   vec3 color=mix(vec3(.29,.36,.53),vec3(1.,.57,.17),step(.001,uGlow));
   float a=side*mix(.24,(.62+.28*exp(-d*9.))*done*uGlow,step(.001,uGlow));
   gl_FragColor=vec4(color,a);
   #include <colorspace_fragment>
   }`,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.NormalBlending});
   const o=mesh(g,b,mat);o.renderOrder=glow?4:1;lines.push(o);
 }
 for(const lane of [-.075,.075])trackMesh(lane,.027,0);
 trackMesh(0,.083,.38);trackMesh(0,.038,1);
 for(const arc of [[.208,.267],[.655,.790]]){
   let prev=null;
   for(let i=0;i<7;i++){
     const a=TAU*(arc[0]+(arc[1]-arc[0])*i/6),[x,y,z]=track(a,.207);
     log(g,wood,[x,y,z],[x,y+.211,z],.030,.022);
     oval(g,snowMat,x,y+.214,z,.051,.040,.050);
     if(prev){const [px,py,pz]=prev;for(const h of [.086,.153])tube(g,wood,[[px,py+h,pz],[(px+x)/2,(py+y)/2+h-.018,(pz+z)/2],[x,y+h,z]],.011);}
     prev=[x,y,z];
   }
 }
 // Northern lights are a pair of curved translucent 3D curtains.
 function skyRibbon(layer){
   const uniforms={uTime:time,uShine:shine,uLayer:{value:layer}};
   const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:`
   varying vec2 vUV;uniform float uTime,uLayer;
   void main(){vUV=uv;vec3 p=position;float x=(uv.x-.5)*3.9;
    p.x=x+uLayer*.15;
    p.y=.49+uv.y*(1.19+uLayer*.10)+.22*sin(uv.x*5.6+.45+uLayer*.90)+.09*sin(uv.x*11.+uTime*.62);
    p.z=-2.04+.57*pow(abs(x)/2.,1.72)+.14*sin(uv.x*14.+uTime*.55+uLayer*1.5)+uLayer*.13;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,fragmentShader:`
   varying vec2 vUV; uniform float uTime,uLayer,uShine;
   void main(){
    float x=vUV.x,y=vUV.y;float taper=smoothstep(0.,.19,x)*(1.-smoothstep(.78,1.,x));
    float h=.36+.08*sin(x*7.-uTime*.37+uLayer);
    float down=smoothstep(.04,h,y), rise=1.-smoothstep(h,.91,y);
    float folds=sin(x*97.+sin(x*15.+uTime*.57)*1.12+uTime*.81);
    float curtain=(.45+.55*pow(.5+.5*folds,2.4))*(.68+.32*sin(x*26.-uTime*.68+uLayer));
    vec3 mint=vec3(.19,.92,.58), orchid=vec3(.81,.27,.88);
    vec3 color=mix(mint,orchid,smoothstep(.48,.91,x)+.0);
    color=mix(color,vec3(.32,.54,1.),smoothstep(.47,.95,y)*.68);
    gl_FragColor=vec4(color,taper*down*rise*curtain*(.46+uShine*.14)*mix(1.,.63,uLayer));
    #include <colorspace_fragment>
   }`});
   const obj=mesh(g,new T.PlaneGeometry(4,1.6,87,14),mat);obj.frustumCulled=false;obj.renderOrder=3+layer;
 }
 skyRibbon(0);skyRibbon(1);
 const stars=[];
 for(let i=0;i<25;i++){
   const x=(rand()-.5)*3.65,y=.38+rand()*1.17,z=-1.99+Math.abs(x)*.31;
   const mat=new T.MeshBasicMaterial({color:i%3===0?'#ffeea9':'#dcf0ff',transparent:true,opacity:.65,depthWrite:false});
   const o=oval(g,mat,x,y,z,.010+rand()*.009,.010+rand()*.013,.010);
   if(i%7===0){oval(g,mat,x,y,z,.047,.005,.007);oval(g,mat,x,y,z,.005,.052,.007);}
   stars.push([mat,rand()*TAU]);
 }
 const flakes=[],flakeMat=new T.MeshBasicMaterial({color:'#f1f4ff',transparent:true,opacity:.76,depthWrite:false});
 for(let i=0;i<98;i++){
   const a=rand()*TAU,r=2.43*Math.sqrt(rand()),x=Math.sin(a)*r,z=Math.cos(a)*r,b=rand();
   const o=oval(g,flakeMat,x,0,z,.007+b*.010,.007+b*.010,.007+b*.010);
   flakes.push([o,x,z,rand()*1.8,b]);
 }
 const smoke=[];
 const smokeTexCanvas=document.createElement('canvas');smokeTexCanvas.width=smokeTexCanvas.height=64;
 const cx=smokeTexCanvas.getContext('2d');
 const fog=cx.createRadialGradient(32,32,1,32,32,31);
 fog.addColorStop(0,'rgba(255,238,235,.8)');fog.addColorStop(.45,'rgba(242,217,241,.49)');fog.addColorStop(1,'rgba(226,213,255,0)');
 cx.fillStyle=fog;cx.fillRect(0,0,64,64);
 const smokeTex=new T.CanvasTexture(smokeTexCanvas);smokeTex.colorSpace=T.SRGBColorSpace;
 for(let i=0;i<5;i++){
   const o=new T.Sprite(new T.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,toneMapped:false}));g.add(o);o.renderOrder=5;smoke.push(o);
 }
 const sled=group(g), body=group(sled);
 for(const x of [-.154,.154]){
   tube(body,brass,[[x,.024,.303],[x,.027,.193],[x,.028,-.215],[x,.052,-.327],[x,.126,-.369],[x,.174,-.322]],.023);
   log(body,darkWood,[x,.038,.154],[x,.119,.142],.022);log(body,darkWood,[x,.039,-.139],[x,.117,-.124],.022);
 }
 for(let i=0;i<5;i++)box(body,i%2?wood:trim,0,.121,-.219+i*.104,.357,.053,.104);
 const bag=group(body,0,.182,.042);bag.rotation.y=.08;
 oval(bag,rose,0,.105,0,.173,.150,.163);
 box(bag,rose,0,.116,0,.273,.198,.214);
 box(bag,cream,0,.119,.155,.199,.121,.018);
 const seal=oval(bag,rose,.012,.107,.169,.024,.022,.008);seal.rotation.z=-.13;
 for(const x of [-.040,.040])log(bag,trim,[0,.089,.17],[x*2.03,.144,.17],.004,.004,5);
 const gift=group(body,-.012,.440,.045);gift.rotation.y=.16;
 box(gift,cream,0,0,0,.229,.149,.204);
 box(gift,roseDark,0,.002,0,.034,.155,.207);box(gift,roseDark,0,.002,0,.232,.156,.031);
 for(const s of [-1,1])oval(gift,rose,s*.042,.090,0,.061,.025,.038).rotation.z=s*.39;
 tube(body,brass,[[.157,.119,-.215],[.172,.247,-.221],[.181,.426,-.223],[.188,.485,-.269],[.19,.453,-.295]],.016);
 const lantern=lamp(body,.192,.375,-.295,.77);
 const sledLight=new T.PointLight('#ffb55e',.68,1.09,2);sledLight.position.set(.17,.290,-.268);body.add(sledLight);
 const groundHalo=mesh(g,new T.PlaneGeometry(.92,.85),glowMat('#ffc574',.60));groundHalo.rotation.x=-Math.PI/2;groundHalo.renderOrder=6;
 const glitter=Array.from({length:70},(_,i)=>{
   const mat=new T.MeshBasicMaterial({color:i%4?'#ffe7ae':'#fff5e5',transparent:true,depthWrite:false,toneMapped:false});
   const o=oval(g,mat,0,0,0,1,1,1);o.renderOrder=6;
   return {o,mat,i,b:rand(),c:rand(),s:.007+rand()*.013};
 });
 const [px,py,pz]=track(trackAngle(0),.225),delivery=group(g,px,py,pz);delivery.rotation.y=-trackAngle(0)+.23;
 log(delivery,wood,[0,0,0],[0,.250,0],.033,.022);
 box(delivery,roseDark,0,.258,0,.151,.104,.105);
 const mailFlag=group(delivery,.081,.273,.002);
 log(mailFlag,brass,[0,0,0],[0,.11,0],.006);box(mailFlag,rose,.002,.104,.025,.015,.037,.050);
 oval(delivery,snowMat,0,.319,0,.092,.026,.065);
 const arrivalHalo=mesh(g,new T.PlaneGeometry(.59,.59),glowMat('#ffe5a8',0),px,py+.026,pz);
 arrivalHalo.rotation.x=-Math.PI/2;arrivalHalo.renderOrder=6;
 const flyingLetter=group(g);
 box(flyingLetter,cream,0,0,0,.188,.119,.019);
 for(const s of [-1,1])log(flyingLetter,trim,[s*.088,.054,.012],[0,-.018,.012],.005,.005,5);
 oval(flyingLetter,rose,0,-.016,.016,.019,.017,.007);
 let doneAt=null,last='';
 return {g,update:(p,t,state)=>{
   if(state!==last){if(state==='done')doneAt=t;else doneAt=null;last=state;}
   const welcome=doneAt===null?0:(1-smooth(.65,2.5,t-doneAt))*smooth(0,.24,t-doneAt);
   dial(p);progress.value=p;time.value=t;shine.value=p*.55+welcome;
   const a=trackAngle(p),[x,y,z]=track(a);
   lanternPos.value.set(x*.82,z*.82);
   for(let i=0;i<iceFloats.length;i++){
     const {floe,x,z}=iceFloats[i],f=t*.92+i*1.6;
     floe.position.set(x+Math.sin(f)*.023,.036+.009*Math.cos(f*1.2),z+Math.cos(f*.71)*.017);
     floe.rotation.y=.185*Math.sin(f*.65);floe.rotation.z=.085*Math.sin(f);
   }
   sled.position.set(x,y+.012,z);sled.rotation.y=-a-Math.PI/2;
   const postage=doneAt===null?0:t-doneAt, mail=smooth(.08,1.12,postage);
   flyingLetter.visible=doneAt!==null&&postage>.04&&postage<1.12;
   mailFlag.rotation.x=Math.PI*.54*(1-(doneAt===null?0:smooth(.76,1.26,postage)));
   if(flyingLetter.visible){
     flyingLetter.position.set(x+(px-x)*mail,y+.43+(py-y-.07)*mail+.29*Math.sin(Math.PI*mail),z+(pz-z)*mail);
     flyingLetter.rotation.set(.24*Math.sin(mail*4),-.42+mail*1.17,-.18-.24*Math.sin(mail*3));
     flyingLetter.scale.setScalar(1-.77*smooth(.76,1,mail));
   }
   const moving=state==='running'&&t>0;
   body.rotation.z=moving?.033*Math.sin(t*2.9+a*5):0;
   body.position.y=moving?.0095*Math.sin(t*4.0+a*9):0;
   lantern.rotation.z=moving?.105*Math.sin(t*3+a*6):0;
   sledLight.intensity=.65+.07*Math.sin(t*11.7)+.035*Math.sin(t*6.1);
   cabinLight.intensity=.67+welcome*.7+.039*Math.sin(t*3.8);
   amber.emissiveIntensity=1.05+welcome*.68+.079*Math.sin(t*5.7);
   groundHalo.position.set(x,y+.036,z);groundHalo.material.uniforms.strength.value=.46+.09*Math.sin(t*5.9)+welcome*.12;
   arrivalHalo.material.uniforms.strength.value=.69*welcome;
   for(const [mat,b] of stars)mat.opacity=.48+.33*(.5+.5*Math.sin(t*1.53+b));
   for(const [o,x,z,h,b] of flakes){
     const y=((h-t*(.13+b*.21))%1.8+1.8)%1.8;
     o.position.set(x+.073*Math.sin(y*3.9+b*8.4)+.032*Math.sin(t*.48+h*6),.075+y,z+.061*Math.cos(y*2.7+b*7));
   }
   for(let i=0;i<smoke.length;i++){
     const o=smoke[i],f=(i/smoke.length+t*.48)%1;
     o.position.set(chimney.x+.11*f+.047*Math.sin(f*7.1)*f,chimney.y+.039+f*.45,chimney.z-.14*f);
     o.scale.setScalar(.096+.165*f);o.material.opacity=(.66+.34*smooth(0,.13,f))*(1-smooth(.27,1,f))*.70;
   }
   for(const {o,mat,i,b,c,s} of glitter){
     const f=(b+(moving?t*.89:p*9))%1;
     const offset=i<31?f*.122:(.014+c*.49);
     const q=p-offset;
     o.visible=q>0&&(p<.999||i>31||welcome>0);
     if(!o.visible)continue;
     const [tx,ty,tz]=track(trackAngle(q),(b-.5)*(.17+.20*f));
     o.position.set(tx,ty+.018+(i<31?.183*Math.sin(f*Math.PI)*(1-f):.032*Math.sin(t*3+i)**2),tz);
     o.scale.setScalar(s*(.70+.41*Math.sin(t*6+i)**2));
     mat.opacity=(i<31?.83*(1-f):.39)*(.48+.51*Math.sin(t*3+i)**2);
   }
 }};
}

function coffee(){
 const g=new T.Group(),rand=rng(78356);
 // The dial and the beans share a plane as well as a heading, so perspective cannot offset them.
 const dialPlane=new T.Group();dialPlane.position.y=.156;g.add(dialPlane);
 const dial=marks(dialPlane,'#ffdcb0');
 const ceramic=m('#dfb190',{roughness:.30}),lip=m('#ffdfb6',{roughness:.24});
 const cocoaBand=m('#a56141',{roughness:.42}),metal=m('#c6a78e',{roughness:.26,metalness:.57});
 const amber=m('#ffd299',{emissive:'#ffa22e',emissiveIntensity:1.35,roughness:.38});
 const wood=m('#81503a',{roughness:.72}),goldWood=m('#b77a4a',{roughness:.53});
 const leafM=[m('#5c7135'),m('#8c984a'),m('#a5a35b')],white=m('#f9e3be'),pollen=m('#e6ad54');
 const sphere=new T.SphereGeometry(1,12,8), rock=new T.IcosahedronGeometry(1,1),box=new T.BoxGeometry(1,1,1);
 const S=(parent,mat,x,y,z,sx,sy,sz)=>{const o=mesh(parent,sphere,mat,x,y,z);o.scale.set(sx,sy,sz);return o;};
 const B=(parent,mat,x,y,z,sx,sy,sz)=>{const o=mesh(parent,box,mat,x,y,z);o.scale.set(sx,sy,sz);return o;};
 function tube(parent,pts,r,mat){
  const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
  return mesh(parent,new T.TubeGeometry(curve,Math.max(9,pts.length*4),r,6,false),mat);
 }
 const profile=[[0,-.383],[1.86,-.383],[2.02,-.345],[2.18,-.27],[2.30,-.176],[2.348,-.062],[2.35,.049],[2.335,.106],[2.298,.146],[2.235,.150],[2.171,.127],[2.112,.074],[2.075,.035],[0,.035]];
 const vessel=new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),156);
 mesh(g,vessel,[ceramic,lip]);
 const segments=profile.length-1;
 // Coalesce materials into two draw calls: group ranges follow the sides of each segment.
 const src=vessel.index.array,side=[],top=[];
 for(let i=0;i<156;i++)for(let j=0;j<segments;j++){
  const list=j>=6&&j<12?top:side,k=(i*segments+j)*6;
  for(let l=0;l<6;l++)list.push(src[k+l]);
 }
 vessel.setIndex(side.concat(top));vessel.clearGroups();vessel.addGroup(0,side.length,0);vessel.addGroup(side.length,top.length,1);
 function torus(parent,r,w,y,mat){let o=mesh(parent,new T.TorusGeometry(r,w,8,132),mat,0,y);o.rotation.x=-Math.PI/2;return o;}
 torus(g,2.317,.012,-.132,cocoaBand);torus(g,2.243,.020,.140,lip);
 torus(g,2.108,.012,.053,m('#986020',{roughness:.37}));
 const uniforms={uTime:{value:0},uProgress:{value:0},uMelt:{value:new T.Vector3()},uEspresso:{value:c('#401b14')},uRoast:{value:c('#6e321b')},uCrema:{value:c('#d98438')},uMilk:{value:c('#ffe1b0')}};
 const foamShader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
 varying vec2 vP; uniform float uTime;
 void main(){vec3 p=position;vP=p.xz;float r=length(vP);p.y+=.006*sin(r*13.-uTime*1.1)*(1.-smoothstep(1.8,2.10,r));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
 `,fragmentShader:`
 varying vec2 vP;uniform float uTime,uProgress;uniform vec3 uMelt;
 uniform vec3 uEspresso,uRoast,uCrema,uMilk;
 float h(vec2 p){return fract(sin(dot(p,vec2(123.34,345.45)))*43758.5453);}
 float n(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),f.x),f.y);}
 float seg(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}
 float pourArc(vec2 p,float w,float foot,float rise,float thick){
  float edge=abs(p.x)/w;
  float bend=foot+rise*pow(edge,1.85)+.032*p.x;
  float thickness=thick*(.92+.23*sin(min(1.,edge)*3.));
  return (1.-smoothstep(thickness*.44,thickness,abs(p.y-bend)))*
         (1.-smoothstep(.80,1.04,edge));
 }
 void main(){
  vec2 q=vP;float r=length(q),a=atan(q.y,q.x);float drift=2.93+uTime*.17+uProgress*6.2831853*.34;
  float gran=n(q*49.),bank=n(q*4.);
  float phi=a+log(.095+r)*2.44-r*2.38-drift+.16*sin(a*3.+r*7.)+.10*(bank-.5);
  float fat=sin(phi+.4),band=smoothstep(-.32,.64,fat);
  vec3 col=mix(uEspresso,uRoast,.34+.28*sin(a+.43)+.12*gran);
  col=mix(col,uCrema,band*(.79+.19*n(q*7.)));
  float ribbon=pow(max(0.,sin(phi+.54)),17.);
  float threads=pow(max(0.,sin(phi*5.+r*3.+.28*n(q*11.))),13.);
  col=mix(col,uMilk,ribbon*.58+threads*(.10+.13*band));
  float gloss=pow(max(0.,sin(r*6.7+a+sin(phi)*.5)),19.)*smoothstep(.5,1.8,r)*(1.-smoothstep(1.96,2.10,r));
  col+=vec3(.15,.073,.020)*gloss*(.35+.45*n(q*5.));
  // As the beans sink, roast-colored threads unwind behind each one and diffuse.
  float pigment=0.;
  for(int k=0;k<3;k++){
    float id=float(k),melt=uMelt[k],beanR=.70+id*.50-.24*melt;
    float beanA=uProgress*6.2831853-1.5707963;
    float spread=.05+.095*melt;
    float trail=mod(beanA-a+6.2831853,6.2831853);
    float ribbonR=beanR-trail*(.085+.05*id)+.025*sin(trail*14.+uTime*1.2);
    float ink=exp(-pow(abs(r-ribbonR)/spread,1.55))*exp(-trail*(2.8-.97*melt));
    pigment+=ink*smoothstep(.0,.25,melt)*(1.-smoothstep(.78,1.,melt))*.50;
  }
  col=mix(col,uRoast,min(.53,pigment));
  // Each layer of the tulip is a soft crescent of microfoam left in the crema.
  float sway=.046*sin(uTime*.93)+.044*sin(uTime*.53+1.);
  vec2 rel=q-vec2(.008,.065);
  vec2 sip=vec2(dot(rel,vec2(.64,.768)),dot(rel,vec2(.768,-.64)));
  sip+=vec2(.027*sin(sip.y*5.-uTime*.7)+sway*sip.y,.024*sin(sip.x*4.+uTime*.65));
  sip+=vec2((bank-.5)*.044,(n(q*13.)-.5)*.033);
  float settle=smoothstep(.77,.998,uProgress);
  float darkCrema=exp(-dot(rel,rel)*1.56)*settle*.32;
  col=mix(col,uRoast,darkCrema);
  float f1=pourArc(sip,.58,-.60,.38,.095);
  float pourMid=pourArc(sip,.47,-.35,.28,.112);
  vec2 heartP=vec2(abs(sip.x+.018)*3.08,(sip.y+.14)*2.00);
  vec2 lobe=heartP-vec2(.25,.75), tip=heartP-vec2(.5,.5)*max(heartP.x+heartP.y,0.);
  float dHeart=heartP.y+heartP.x>1.?length(lobe)-.35355:
    sqrt(min(dot(heartP-vec2(0.,1.),heartP-vec2(0.,1.)),dot(tip,tip)))*sign(heartP.x-heartP.y);
  float f3=1.-smoothstep(-.043,.069,dHeart);
  float stem=1.-smoothstep(.010,.033,seg(sip,vec2(-.045,-.75),vec2(.001,-.12)));
  float lift1=smoothstep(.77,.94,uProgress);
  float lift2=smoothstep(.82,.98,uProgress);
  float lift3=smoothstep(.87,.999,uProgress);
  float body=max(f1*.90*lift1,max(pourMid*.93*lift2,f3*.97*lift3));
  float foamShade=.77+.20*n(q*25.)+.10*gran;
  vec3 steamed=mix(uMilk,vec3(.98,.88,.73),.38);
  float movement=.87+.13*sin(phi+.48);
  col=mix(col,steamed,max(body,stem*.57*lift3)*foamShade*(.84+.15*settle)*movement);
  // Tiny bubbles briefly dome and pop at different points along the cup.
  for(int k=0;k<4;k++){
   float id=float(k);
   float age=fract(uTime*(.23+id*.009)+id*.277);
   float shot=floor(uTime*(.23+id*.009)+id*.277);
   float angle=1.13+id*1.62+.16*(h(vec2(shot,id))-.5);
   vec2 at=vec2(cos(angle),sin(angle))*(1.88+.09*h(vec2(id,shot+5.)));
   float vis=smoothstep(.12,.42,age)*(1.-smoothstep(.65,.72,age));
   float br=.019+.028*smoothstep(.1,.65,age);
   float bd=length(q-at);
   float bead=(1.-smoothstep(br*.84,br*1.2,bd))*vis;
   col=mix(col,uRoast,bead*.43);
   float gleam=1.-smoothstep(.006,.017,length(q-at+vec2(br*.31,br*.4)));
   col=mix(col,uMilk,gleam*vis*.77);
   float burst=smoothstep(.67,.73,age)*(1.-smoothstep(.75,.93,age));
   float ringGap=abs(bd-(br+max(age-.69,0.)*.19));
   col=mix(col,uMilk,(1.-smoothstep(.003,.016,ringGap))*burst*.38);
  }
  float ring=smoothstep(1.89,2.10,r);
  col=mix(col,uRoast,ring*.36);
  // Grain and small caramel bubbles cluster mostly near the wall and in pale crema.
  vec2 cells=q*58.,id=floor(cells),f=fract(cells)-.5;
  vec2 shift=vec2(h(id+12.),h(id+51.))-.5;
  float bDist=length(f-shift*.56),bR=.075+h(id+1.)*.112;
  float bubble=(1.-smoothstep(bR,bR+.07,bDist))*step(.62,h(id+6.));
  float bright=(1.-smoothstep(.013,.05,abs(bDist-bR)))*step(.65,h(id+6.));
  float grainMask=.27*ring+.19*band+.055;
  col=mix(col,uEspresso,bubble*grainMask);col+=bright*grainMask*vec3(.165,.080,.028);
  vec2 bubbles=q*24., cell=floor(bubbles), f2=fract(bubbles)-.5;
  vec2 center=vec2(h(cell+7.),h(cell+19.))-.5;
  float radius=.07+.12*h(cell+11.);
  float region=smoothstep(1.59,2.04,r)*(1.-smoothstep(2.07,2.112,r))*(.31+.69*pow(max(0.,sin(a*2.0+1.7)),2.));
  float allowed=step(.69,h(cell+24.))*region;
  float bl=length(f2-center*.62);
  col=mix(col,uEspresso,(1.-smoothstep(radius,radius+.025,bl))*allowed*.61);
  col+=vec3(.22,.089,.031)*(1.-smoothstep(.015,.051,abs(bl-radius)))*allowed;
  col*=.87+.18*gran+.075*n(q*16.);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 mesh(g,disk(2.112,35,136,()=>0),foamShader,0,.065,0);
 function littleFlower(x,y,z,s,yaw){
  const sprig=new T.Group();sprig.position.set(x,y,z);sprig.rotation.y=yaw;g.add(sprig);
  for(let k=0;k<4;k++){
   const a=k*1.12-.5,leaf=S(sprig,leafM[k%3],Math.cos(a)*.128*s,.020*s,Math.sin(a)*.128*s,.116*s,.026*s,.042*s);
   leaf.rotation.y=-a;
   tube(sprig,[[Math.cos(a)*.07*s,.037*s,Math.sin(a)*.07*s],[Math.cos(a)*.19*s,.044*s,Math.sin(a)*.19*s]],.005*s,leafM[2]);
  }
  for(let k=0;k<6;k++){
   const a=k*TAU/6,o=S(sprig,white,Math.cos(a)*.050*s,.065*s,Math.sin(a)*.050*s,.044*s,.028*s,.026*s);o.rotation.y=-a;
  }
  S(sprig,pollen,0,.088*s,0,.028*s,.023*s,.028*s);
 }
 littleFlower(-1.64,.134,-1.42,.72,.7);littleFlower(-.92,.159,-2.0,.73,1.7);
 littleFlower(1.61,.135,1.49,.73,2.2);littleFlower(-1.99,.12,.68,.66,-.8);
 // Little café sign and lantern on the back of the saucer.
 const sign=new T.Group();g.add(sign);sign.position.set(-1.34,.14,-1.78);sign.rotation.y=.28;
 const board=new T.Group();sign.add(board);board.position.y=.235;board.rotation.x=-.25;
 B(board,wood,0,0,0,.43,.46,.068);B(board,m('#34292b'),0,0,.036,.353,.377,.014);
 for(const i of [-1,1]){B(board,goldWood,i*.19,0,.040,.044,.444,.017);B(board,goldWood,0,i*.21,.04,.42,.032,.017);}
 const chalk=m('#ded0bc',{emissive:'#775f44',emissiveIntensity:.12});
 tube(board,[[-.098,.048,.048],[-.071,-.047,.048],[-.026,-.071,.048],[.043,-.067,.048],[.087,-.027,.048],[.098,.048,.048],[-.097,.048,.048]],.009,chalk);
 tube(board,[[.096,.031,.048],[.139,.043,.048],[.158,.021,.048],[.143,-.018,.048],[.085,-.036,.048]],.009,chalk);
 tube(board,[[-.104,-.101,.048],[-.043,-.115,.048],[.043,-.114,.048],[.109,-.096,.048]],.008,chalk);
 for(const dx of [-.040,.032])tube(board,[[dx,.075,.048],[dx-.014,.101,.048],[dx+.011,.13,.048],[dx+.003,.156,.048]],.007,chalk);
 const lantern=new T.Group();g.add(lantern);lantern.position.set(-.67,.155,-2.08);lantern.rotation.y=.32;
 B(lantern,wood,0,.023,0,.215,.041,.192);B(lantern,amber,0,.119,0,.147,.178,.134);
 for(const x of [-.087,.087])for(const z of [-.077,.077])B(lantern,wood,x,.120,z,.026,.194,.022);
 for(const y of [.068,.174]){
  B(lantern,goldWood,0,y,.084,.174,.017,.016);B(lantern,goldWood,0,y,-.084,.174,.017,.016);
  B(lantern,goldWood,.093,y,0,.017,.017,.161);B(lantern,goldWood,-.093,y,0,.017,.017,.161);
 }
 const roof=mesh(lantern,new T.CylinderGeometry(.043,.151,.090,4),wood,0,.235);roof.rotation.y=Math.PI*.25;
 tube(lantern,[[-.049,.265,0],[-.042,.313,0],[0,.332,0],[.042,.313,0],[.049,.265,0]],.010,goldWood);
 const warm=new T.PointLight('#ff9d3c',.54,.95,2);warm.position.set(0,.12,.05);lantern.add(warm);
 // Spoon, biscuit and sugar fit inside the ceramic border.
 const spoon=new T.Group();g.add(spoon);spoon.position.set(-.65,.137,2.08);spoon.rotation.y=-Math.PI*.56;
 const scoop=disk(1,11,54,(x,z)=>.083*(x*x+z*z)-.043);
 const sp=scoop.getAttribute('position');for(let i=0;i<sp.count;i++)sp.setXYZ(i,sp.getX(i)*.118,sp.getY(i),sp.getZ(i)*.169);
 scoop.computeVertexNormals();mesh(spoon,scoop,m('#cab2a1',{roughness:.25,metalness:.52,side:T.DoubleSide}),0,.068,-.22);
 tube(spoon,[[0,.09,-.093],[0,.085,.012],[.008,.055,.147],[.012,.054,.302]],.026,metal);
 const end=S(spoon,metal,.013,.055,.28,.047,.020,.079);end.rotation.y=.1;
 const sugar=m('#e8bb7b',{roughness:.94});
 for(const [x,z,a] of [[-1.33,1.73,.44],[-1.48,1.59,-.21]]){
   const o=B(g,sugar,x,.209,z,.156,.148,.148);o.rotation.y=a;o.rotation.z=.055;
   const crystals=[],cs=[];
   for(let i=0;i<35;i++){const d=.009+rand()*.009;crystals.push([x+(rand()-.5)*.157,.277+rand()*.013,z+(rand()-.5)*.147,d,d*.62,d]);cs.push(c(i%3?'#f0d4a9':'#cd995a'));}
   stamp(g,rock,m('#fff'),crystals,cs);
 }
 const cookie=new T.Group();g.add(cookie);cookie.position.set(1.41,.153,1.71);cookie.rotation.y=.31;
 const biscuit=m('#cf843e',{roughness:.87}),cookieTop=m('#e2a659',{roughness:.8}),chips=m('#81502a',{roughness:.91});
 mesh(cookie,new T.CylinderGeometry(.186,.170,.074,40),biscuit,0,.041,0);
 S(cookie,cookieTop,0,.072,0,.174,.030,.174);
 for(let k=0;k<14;k++){const a=k*TAU/14;S(cookie,biscuit,Math.sin(a)*.164,.046,Math.cos(a)*.164,.034,.040,.034);}
 for(let k=0;k<18;k++){const a=rand()*TAU,r=.029+rand()*.122;S(cookie,chips,Math.sin(a)*r,.092,Math.cos(a)*r,.005+rand()*.007,.003,.006+rand()*.005);}
 for(const x of [-.026,.026])S(cookie,chips,x,.109,0,.031,.015,.073);
 const grounds=[],groundColors=[];
 for(let i=0;i<139;i++){
  const a=(i%3===0?2.96:i%3===1?.08:4.74)+(rand()-.5)*.30,r=2.12+rand()*.15,d=.006+rand()**2*.019;
  grounds.push([Math.sin(a)*r,.142,Math.cos(a)*r,d,d*.39,d,rand()*TAU]);groundColors.push(c(i%4?'#a25832':'#653323'));
 }
 stamp(g,rock,m('#fff'),grounds,groundColors);
 // Each coffee bean keeps its own roast geometry and etched crease.
 const beans=[],beanDark=m('#411c13',{roughness:.52}),roast=m('#a15b35',{roughness:.53,vertexColors:true});
 const beanGeo=new T.SphereGeometry(1,24,14);
 const p=beanGeo.getAttribute('position');
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=1+.032*Math.sin(z*10+x*12)*Math.sin(y*7);
  p.setXYZ(i,x*.127*w,y*.057*w+.007*Math.sin(x*4+z*4),z*.195*w);
 }
 beanGeo.computeVertexNormals();
 colorGeo(beanGeo,(x,y,z)=>c('#be7d50').lerp(c('#503027'),cap(.55-.34*y/.057+.13*Math.pow(Math.sin(x*57+z*21),2))));
 const crease=[[-.019,.012,-.177],[.012,.036,-.143],[.009,.053,-.090],[-.020,.058,-.024],[-.008,.055,.041],[.026,.049,.093],[.020,.026,.147],[.010,.014,.177]];
 const shadowGeo=new T.CircleGeometry(1,30);shadowGeo.rotateX(-Math.PI/2);
 const haloGeo=new T.RingGeometry(.89,1,49);haloGeo.rotateX(-Math.PI/2);
 const haloMat=new T.MeshBasicMaterial({color:'#f3b869',transparent:true,depthWrite:false,opacity:.31,side:T.DoubleSide});
 for(let k=0;k<3;k++){
  const bean=new T.Group();g.add(bean);bean.scale.setScalar([.79,1.04,1.27][k]);
  mesh(bean,beanGeo,roast);tube(bean,crease,.009,beanDark);
  const shadow=mesh(g,shadowGeo,new T.MeshBasicMaterial({color:'#32130e',transparent:true,opacity:.32,depthWrite:false}));
  const wake=mesh(g,haloGeo,haloMat);beans.push({bean,shadow,wake,size:[.79,1.04,1.27][k]});
 }
 const hGeo=new T.BufferGeometry(),hArr=new Float32Array(39*3);
 hGeo.setAttribute('position',new T.BufferAttribute(hArr,3));
 const steam=new T.Points(hGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,
  vertexShader:`void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=95./-p.z;}`,
  fragmentShader:`void main(){float r=length(gl_PointCoord-vec2(.5))*2.;float soft=1.-smoothstep(.0,1.,r);gl_FragColor=vec4(.97,.83,.69,soft*soft*.115);}`}));
 steam.frustumCulled=false;g.add(steam);
 return {g,update:(progress,t,state)=>{
   dial(progress);uniforms.uTime.value=t;uniforms.uProgress.value=progress;
   warm.intensity=.51+.11*Math.sin(t*2.6)+.094*Math.sin(t*7.4);
   const baseA=TAU*progress,busy=state==='running'?1:.34;
   for(let i=0;i<3;i++){
    const {bean,shadow,wake,size}=beans[i];
    const melt=smooth(.52+i*.071,.90+i*.048,progress),remain=1-melt;
    uniforms.uMelt.value.setComponent(i,melt);
    const a=baseA,r=[.70,1.20,1.70][i]-.24*melt;
    const w=Math.sin(t*2+i*1.18),x=Math.sin(a)*r,z=-Math.cos(a)*r;
    const sinking=1-smooth(.20,.95,melt);
    bean.visible=remain>.022;
    bean.position.set(x,.116-.060*smooth(.76,1,melt),z);
    bean.scale.set(size*(.22+.78*Math.sqrt(remain)),size*(.10+.9*sinking),size*(.22+.78*Math.sqrt(remain)));
    bean.rotation.set(.08*Math.sin(t*2.55+i)+.30*melt,-a-Math.PI/2+.17*Math.sin(i*2)+.08*w,.08*Math.sin(t*1.7+i));
    shadow.visible=bean.visible;
    shadow.material.opacity=.32*remain;
    shadow.position.set(x+.035*remain,.075,z+.018*remain);shadow.rotation.y=bean.rotation.y;shadow.scale.set((.146+i*.028)*remain,1,(.192+i*.043)*remain);
    const dir=baseA+Math.PI/2,side=.085+.024*i;
    wake.visible=remain>.035;
    wake.position.set(x-.11*Math.cos(dir)-.12*Math.cos(a),.079,z+.11*Math.sin(dir)-.12*Math.sin(a));
    wake.rotation.y=-a-Math.PI/2;wake.scale.set(.125+side+w*.008+melt*.13,1,.105+side+melt*.09);
   }
   haloMat.opacity=(.28+.045*Math.sin(t*2.1))*busy*(1-.43*smooth(.96,1,progress));
   for(let i=0;i<39;i++){
    const phase=i%13,k=Math.floor(i/13),age=(phase/13+t*(.23+k*.035))%1,wave=Math.sin(age*7.7+t*.64+k*2);
    hArr[i*3]=[-1.24,-.92,-.55][k]+.095*wave*age+.30*age*age;
    hArr[i*3+1]=.102+age*(.53+.086*k);
    hArr[i*3+2]=-1.62+.072*k+Math.cos(age*6+k)*.042;
   }
   hGeo.attributes.position.needsUpdate=true;
 }};
}

function moon(){
 const g=new T.Group(), rand=rng(8432), group=(par,x=0,y=0,z=0)=>{const o=new T.Group();o.position.set(x,y,z);par.add(o);return o;};
 const velvet=m('#4f729e',{roughness:.98}), edge=m('#6277a5',{roughness:.58}), dark=m('#243252',{roughness:.68});
 const silver=m('#b6abc9',{roughness:.32,metalness:.68}), warm=m('#d6bcaa',{roughness:.36,metalness:.63});
 const pearl=m('#ffeedc',{roughness:.23,metalness:.22,emissive:'#e4cbff',emissiveIntensity:.24});
 const sphere=new T.SphereGeometry(1,24,16);
 function bead(par,mat,x,y,z,sx,sy=sx,sz=sx){let o=mesh(par,sphere,mat,x,y,z);o.scale.set(sx,sy,sz);return o;}
 function curve(par,pts,width,mat,closed=false){
   const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed);
   return mesh(par,new T.TubeGeometry(path,Math.max(12,pts.length*5),width,7,closed),mat);
 }
 function ring(par,r,t,y,mat){const o=mesh(par,new T.TorusGeometry(r,t,9,120),mat,0,y);o.rotation.x=-Math.PI/2;return o;}
 const body=new T.LatheGeometry([[0,-.39],[2.03,-.39],[2.23,-.32],[2.325,-.19],[2.34,-.04],[2.32,.055],[2.285,.10],[2.19,.103],[2.138,.050],[0,.050]].map(a=>new T.Vector2(...a)),128);
 mesh(g,body,edge);ring(g,2.303,.025,.070,silver);ring(g,2.226,.022,.101,warm);ring(g,2.268,.019,-.276,silver);
 ring(g,2.32,.017,-.165,dark);
 // Small engraved lozenges wrap the velvet base.
 const filigree=[];
 for(let i=0;i<52;i++){
   const a=i*TAU/52,r=2.333;filigree.push([Math.sin(a)*r,-.118,-Math.cos(a)*r,.019,.029,.012,-a,0,Math.PI/4]);
 }
 stamp(g,new T.OctahedronGeometry(1),silver,filigree);
 // Use the same unrotated 12 o'clock origin as the standard dial.
 const dial=marks(g,'#e9efff');
 const tint=c('#254b84'), ink=c('#142247'), light=c('#a5c7fe'), embroidery=c('#bfdfff');
 const un={uT:{value:0},uP:{value:0},uLamp:{value:0},uClose:{value:0},uTint:{value:tint},uInk:{value:ink},uLight:{value:light},uThread:{value:embroidery}};
 const mat=new T.ShaderMaterial({uniforms:un,side:T.DoubleSide,vertexShader:`
  varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
  varying vec2 q;uniform float uT,uP,uLamp,uClose;uniform vec3 uTint,uInk,uLight,uThread;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float line(float v,float w){return 1.-smoothstep(w*.30,w,abs(v));}
  void main(){
   float r=length(q),a=atan(q.x,-q.y);
   float turnAngle=uP*6.2831853;
   float d=atan(sin(a-turnAngle),cos(a-turnAngle));
   float pile=hash(floor(q*272.))-.5;
   float sheen=.5+.5*cos(dot(q,vec2(2.2,-2.0))+.17*sin(uT*.55));
   vec3 col=mix(uInk,uTint,.41+.39*sheen-.26*smoothstep(1.45,2.14,r)-.20*uClose);
   float sweep=exp(-pow(abs(d)*2.78,2.8))*smoothstep(.30,.86,r);
   float ray=sweep*(.37+.63*smoothstep(1.09,2.06,r))*uLamp*(1.-uClose);
   float pool=(1.-smoothstep(.50,1.10,length(q*vec2(1.,.91))))*(.18+.82*uClose);
   float travel=mod(a+6.2831853,6.2831853);
   float completed=(1.-smoothstep(uP*6.2831853-.13,uP*6.2831853+.035,travel))*smoothstep(.02,.11,uP);
   float track=exp(-abs(r-2.087)*106.)*completed;
   float stem=exp(-abs(d)*64.)*smoothstep(.55,1.28,r)*(1.-smoothstep(1.94,2.05,r));
   col=mix(col,uLight,pool*.37+ray*.42+(track*.39+stem*.32)*uLamp*(1.-uClose));
   float f=a*18.,wave=.5+.5*cos(f);
   float petal=line(r-(1.73+.20*pow(wave,.74)),.014);
   float curl=line(r-(1.73-.13*pow(wave,.65)),.012)*smoothstep(.10,.31,wave);
   float inner=line(r-1.71,.009), outer=line(r-2.055,.011);
   float pearls=line(r-(1.46+.015*sin(f)),.024)*pow(wave,23.);
   float art=max(max(petal,curl)*.9,max(pearls,inner*.47));
   col=mix(col,uThread,art*(.009+.51*ray)+outer*(.09+.32*ray));
   float rip=sin(q.y*74.-uT*2.1+1.2*sin(q.x*10.+uT*.7));
   float frost=pow(max(0.,rip*.73+.27*sin(q.x*17.+q.y*30.)),12.);
   float column=exp(-abs(q.x-.69+q.y*.07)*4.8)*(1.-smoothstep(-1.52,.96,q.y));
   float turn=pow(max(0.,cos(r*37.-uT*3.1+3.8*sin(a*2.)+uP*4.)),20.)*exp(-abs(r-1.04)*2.8);
   col=mix(col,vec3(.67,.81,1.),frost*(.055+.48*column+.13*ray)*(1.-.38*uClose)+turn*.26*ray);
   float castle=exp(-abs(q.x+.62-q.y*.17)*9.3)*(1.-smoothstep(-1.54,-.24,q.y));
   col=mix(col,vec3(.92,.63,.42),frost*castle*.29);
   col*=.97+.09*pile;
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 mesh(g,disk(2.147,21,116,()=>0),mat,0,.054,0);
 function shadow(par,x,y,z,sx,sz,opacity){
   const geo=new T.PlaneGeometry(2,2);geo.rotateX(-Math.PI/2);
   const sm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uAlpha:{value:opacity}},vertexShader:`varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 uv0;uniform float uAlpha;void main(){float a=1.-smoothstep(.20,.98,length(uv0*2.-1.));gl_FragColor=vec4(.069,.037,.092,a*a*uAlpha);}`});
   const o=mesh(par,geo,sm,x,y,z);o.scale.set(sx,1,sz);return o;
 }
 shadow(g,0,.059,-.04,.75,.79,.54);
 // A small crescent cameo on the front of the music box.
 const badge=group(g,0,-.136,2.334);bead(badge,warm,0,0,0,.21,.113,.030);bead(badge,dark,0,0,.025,.175,.088,.017);
 const cres=new T.Shape();cres.moveTo(.032,.062);cres.bezierCurveTo(-.116,.098,-.117,-.096,.041,-.059);cres.bezierCurveTo(-.026,-.051,-.039,.033,.032,.062);
 mesh(badge,new T.ShapeGeometry(cres,24),new T.MeshBasicMaterial({color:'#ecd6f1',side:T.DoubleSide}),0,0,.043);
 // The key is fitted into the front-left wall of the music box, not onto the stage.
 const keyBearingAngle=-.77, keyBearingRadius=2.30;
 const wind=group(g,Math.sin(keyBearingAngle)*keyBearingRadius,-.138,Math.cos(keyBearingAngle)*keyBearingRadius);
 wind.rotation.y=keyBearingAngle;
 const brass=m('#d5a45f',{roughness:.33,metalness:.57});
 const brassEdge=m('#eed5a6',{roughness:.29,metalness:.56});
 function spindle(par,front,back,depth,z,mat){
   const o=cyl(par,front,back,depth,0,mat);
   o.rotation.x=Math.PI/2;o.position.z=z;return o;
 }
 // Fixed flange and socket. Only the axle and handle turn.
 spindle(wind,.159,.179,.073,.039,dark);
 spindle(wind,.130,.155,.051,.084,silver);
 mesh(wind,new T.TorusGeometry(.114,.012,11,40),warm,0,0,.111);
 spindle(wind,.075,.080,.043,.111,dark);
 for(const x of [-.106,.106]){
   const screw=bead(wind,brassEdge,x,0,.111,.017,.017,.010);
   const slot=mesh(wind,new T.BoxGeometry(.016,.003,.003),dark,x,0,screw.position.z+.010);
   slot.rotation.z=.38;
 }
 const key=group(wind,0,0,.117);
 spindle(key,.041,.052,.243,.112,brass);
 spindle(key,.063,.058,.047,.231,brassEdge);
 for(const side of [-1,1]){
   const loop=mesh(key,new T.TorusGeometry(.126,.018,12,42),brass,side*.118,0,.267);
   loop.scale.set(1.08,.73,1);loop.rotation.z=side*.34;
   const contour=mesh(key,new T.TorusGeometry(.128,.006,8,40),brassEdge,side*.118,0,.279);
   contour.scale.copy(loop.scale);contour.rotation.z=loop.rotation.z;
 }
 bead(key,brassEdge,0,0,.275,.048,.049,.025);
 // A tiny engraved notch makes the direction legible even before the handle makes half a turn.
 const notch=mesh(key,new T.BoxGeometry(.019,.047,.007),dark,.196,.077,.283);notch.rotation.z=-.65;
 const notes=[];
 for(let i=0;i<4;i++){
   const a=(i+1)*TAU/4, r=1.90;
   const note=group(g,Math.sin(a)*r,.056,-Math.cos(a)*r);
   cyl(note,.114,.135,.041,.024,dark);ring(note,.100,.009,.048,silver);
   const gl=pearl.clone();
   bead(note,gl,0,.070,0,.046,.022,.046);
   const shimmer=group(note,0,.075,0);
   for(let k=0;k<6;k++){
     const ar=k*TAU/6;mesh(shimmer,new T.OctahedronGeometry(.017-(k%2)*.006),gl,Math.sin(ar)*.15,.065,-Math.cos(ar)*.15);
   }
   notes.push({gl,shimmer});
 }
 // A silver-white swan holds centre stage. Its beak points along local +Z.
 const swanPivot=group(g), swanBody=group(swanPivot,0,.115,0);
 const plume=m('#f4edf4',{roughness:.37}), pearlGrey=m('#d6dff5',{roughness:.43});
 const featherWhite=m('#ece6f4',{roughness:.47,side:T.DoubleSide});
 const featherBlue=m('#a3b7d9',{roughness:.50,side:T.DoubleSide});
 const featherLilac=m('#c6b9d8',{roughness:.48,side:T.DoubleSide});
 const beakGold=m('#d9a981',{roughness:.44});
 const eyeDark=m('#241e34',{roughness:.28});
 // Closed, tapered lofts keep the silhouette smooth from every viewing angle.
 const v3=p=>new T.Vector3(...p);
 function loft(parent,pts,dimensions,material,up=[0,1,0]){
  const path=new T.CatmullRomCurve3(pts.map(v3),false,'centripetal'),hint=v3(up);
  const positions=[], triangles=[], segments=28,sides=16;
  for(let i=0;i<=segments;i++){
   const t=i/segments,center=path.getPoint(t),tangent=path.getTangent(t);
   const first=tangent.clone().cross(hint).normalize();
   const second=tangent.clone().cross(first).normalize();
   const f=t*(dimensions.length-1),idx=Math.min(dimensions.length-2,Math.floor(f)),mix=f-idx;
   const [w,h]=dimensions[idx].map((a,k)=>T.MathUtils.lerp(a,dimensions[idx+1][k],mix));
   for(let j=0;j<sides;j++){
    const theta=j/sides*TAU,q=center.clone().addScaledVector(first,w*Math.cos(theta)).addScaledVector(second,h*Math.sin(theta));
    positions.push(q.x,q.y,q.z);
    if(i<segments){
     const a=i*sides+j,b=i*sides+(j+1)%sides;
     triangles.push(a,b,a+sides,b,b+sides,a+sides);
    }
   }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(triangles);geometry.computeVertexNormals();
  return mesh(parent,geometry,material);
 }
 loft(swanBody,[[0,.23,-.68],[0,.19,-.49],[0,.21,-.22],[0,.25,.04],[0,.29,.31],[0,.375,.47]],[[0,0],[.17,.12],[.345,.228],[.37,.266],[.27,.21],[0,0]],plume);
 const throat=group(swanBody,0,.295,.245);
 loft(throat,[[0,-.10,-.12],[0,.065,.055],[0,.22,.11],[0,.42,.079],[0,.61,.06],[0,.72,.145],[0,.72,.26]],[[.13,.10],[.164,.13],[.127,.111],[.082,.076],[.067,.066],[.063,.062],[.025,.025]],plume,[1,0,0]);
 bead(throat,plume,0,.689,.243,.097,.093,.127);
 bead(throat,pearlGrey,0,.649,.310,.067,.038,.080);
 loft(throat,[[0,.678,.323],[0,.654,.387],[0,.636,.467]],[[.064,.043],[.046,.027],[0,0]],beakGold);
 loft(throat,[[0,.664,.334],[0,.650,.393]],[[.063,.015],[.035,0]],eyeDark);
 for(const side of [-1,1]){
  const eye=bead(throat,eyeDark,side*.083,.710,.294,.014,.015,.018);eye.rotation.y=side*.27;
  bead(throat,plume,side*.094,.715,.297,.005);
 }
 // Each feather curves back, with three overlapping rows following the arm of the wing.
 const fans=[];
 for(const side of [-1,1]){
  const wing=group(swanBody,side*.207,.32,.035);fans.push({wing,side});
  loft(wing,[[0,0,.12],[side*.19,.18,.055],[side*.42,.39,-.085],[side*.60,.51,-.295]],[[.110,.09],[.213,.095],[.159,.076],[.006,.008]],plume);
  for(let row=0;row<3;row++){
   for(let i=0;i<(row===0?10:8);i++){
    const frac=i/(row===0?9:7);
    const root=side*(.045+frac*(.48-row*.07)),raise=.057+frac*(.41-row*.075)+row*.039;
    const endX=side*(.23+frac*(.87-row*.20)),endY=.14+Math.sin(frac*1.73)*(.55-row*.130);
    const endZ=-.63+.34*frac+row*.105,width=.085-row*.012;
    const start=[root,raise,.082-frac*.24+row*.072];
    const tip=[endX,endY,endZ];
    const mid=[start[0]*.38+tip[0]*.62,raise*.43+endY*.57+.020,start[2]*.48+endZ*.52];
    loft(wing,[start,mid,tip],[[width*.35,.023],[width*.91,.022],[width,.018],[width*.82,.015],[width*.59,.010],[0,0]],row===0?(i%3===0?featherBlue:featherLilac):featherWhite);
   }
  }
 }
 for(let i=-2;i<=2;i++){
  loft(swanBody,[[i*.026,.26,-.34],[i*.051,.29,-.54],[i*.068,.35,-.753+Math.abs(i)*.051]],[[.042,.023],[.044,.024],[0,0]],i%2?featherLilac:featherWhite);
 }
 const wakes=[];
 for(let i=0;i<3;i++){
  const mat=new T.MeshBasicMaterial({color:'#b5d7ff',transparent:true,opacity:0,depthWrite:false});
  const o=ring(swanPivot,.43,.0045,.065+i*.001,mat);
  wakes.push({o,mat,i});
 }
 // A low silver moon and three distant towers set the stage without blocking the dancer.
 const moonDisk=group(g,.93,1.01,-1.54);
 const moonMat=new T.ShaderMaterial({vertexShader:`varying vec3 loc;void main(){loc=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  varying vec3 loc;
  float h(vec3 v){return fract(sin(dot(v,vec3(31.8,63.8,25.13)))*43758.5453);}
  float n(vec3 p){vec3 j=floor(p),a=fract(p);a=a*a*(3.-2.*a);
   return mix(mix(mix(h(j),h(j+vec3(1,0,0)),a.x),mix(h(j+vec3(0,1,0)),h(j+vec3(1,1,0)),a.x),a.y),
    mix(mix(h(j+vec3(0,0,1)),h(j+vec3(1,0,1)),a.x),mix(h(j+vec3(0,1,1)),h(j+vec3(1,1,1)),a.x),a.y),a.z);
  }
  void main(){float s=n(loc*5.)*.62+n(loc*18.)*.25+n(loc*41.)*.13;float v=smoothstep(.19,.77,s);
  gl_FragColor=vec4(mix(vec3(.36,.50,.89),vec3(1.,.89,.73),v*.67+.30),1.);
  #include <colorspace_fragment>
 }`});
 bead(moonDisk,moonMat,0,0,0,.290);
 const mistMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(.56,.66,1.,(1.-smoothstep(.16,1.,d))*.26);}`});
 mesh(moonDisk,new T.PlaneGeometry(1.09,1.09),mistMat,0,0,-.10);
 const palace=group(g,-.67,.056,-1.69);
 bead(palace,dark,0,.03,0,.41,.07,.24);
 const glass=m('#ffcf83',{emissive:'#fca950',emissiveIntensity:.90,roughness:.38});
 for(const [x,z,h,r] of [[-.23,.028,.33,.081],[.024,-.030,.59,.103],[.241,.043,.39,.076],[-.11,.112,.238,.070],[.13,.135,.26,.059]]){
   const tower=group(palace,x,0,z);
   cyl(tower,r*.91,r,h,.05+h/2,edge);
   const roof=mesh(tower,new T.ConeGeometry(r*1.21,h*.58,10),silver,0,.052+h+h*.29);
   bead(tower,warm,0,roof.position.y+h*.30,0,.017);
   bead(tower,glass,0,h*.53,r*.84,r*.26,h*.136,.019);
 }
 const petals=[],blossoms=[];
 const petalsMat=[m('#d6d6ed',{roughness:.44}),m('#bcc9eb',{roughness:.39}),m('#eee1f1',{roughness:.46})];
 const crystalM=m('#80a0e1',{roughness:.22,metalness:.26,flatShading:true});
 function bloom(x,z,scale){
  const flower=group(g,x,.068,z);flower.scale.setScalar(scale);blossoms.push(flower);
  bead(flower,m('#466b86'),0,.001,0,.215,.016,.15);
  for(let j=0;j<2;j++)for(let k=0;k<7;k++){
   const a=k*TAU/7+j*.38;
   const bud=group(flower,0,.012,0);bud.rotation.y=a;
   const o=bead(bud,petalsMat[(k+j)%3],0,.055+j*.034,-.094+j*.018,.043-j*.007,.026,.105-j*.028);
   o.rotation.x=-.32-j*.37;
  }
  bead(flower,warm,0,.092,0,.035,.027,.035);
 }
 for(const [x,z,s] of [[-1.69,-.87,.71],[-1.83,.18,.50],[1.74,.72,1.0],[1.41,1.24,.69],[-.93,1.22,.54],[1.78,-.77,.60]])bloom(x,z,s);
 for(const [x,z] of [[-1.79,-.75],[1.87,.54]]){
  for(let j=0;j<4;j++){
   const o=mesh(g,new T.CylinderGeometry(0,.065+j*.008,.27+rand()*.26,5),crystalM,x+(rand()-.5)*.21,.20+rand()*.10,z+(rand()-.5)*.21);
   o.rotation.set((rand()-.5)*.61,rand()*TAU,(rand()-.5)*.69);
  }
 }
 for(let j=0;j<12;j++){
  const o=bead(g,petalsMat[j%3],0,.083,0,.041,.010,.067);
  petals.push({o,ar:rand()*TAU,r:1.09+rand()*.92,seed:rand()*TAU});
 }
 const halo=group(g);const glints=[];
 for(let k=0;k<14;k++){
   const a=rand()*TAU,r=.34+rand()*1.65;
   const o=mesh(halo,new T.OctahedronGeometry(.009+rand()*.016),pearl,Math.sin(a)*r,.2+rand()*.82,-Math.cos(a)*r);
   glints.push({o,a,r,y:o.position.y,f:rand()});
 }
 const moonlight=new T.PointLight('#dbcdff',1.2,3.9,1.8);moonlight.position.set(.08,2.65,.3);g.add(moonlight);
 let last=null,clock=0;
 return {g,update:(p,t,state)=>{
  const dt=last===null?0:Math.max(0,Math.min(.06,t-last));last=t;
  if(state==='idle')clock=0;else if(state==='running')clock+=dt;
  const a=p*TAU,bow=smooth(.895,.992,p),open=smooth(0,.10,p);
  const lightOn=state==='idle'?.50:.91;
  un.uP.value=p;un.uT.value=clock;un.uLamp.value=lightOn;un.uClose.value=bow;
  dial(p);
  key.rotation.z=.24+a;
  swanPivot.rotation.y=Math.PI-a;
  swanBody.position.y=.115+Math.sin(clock*1.62)*.016;
  throat.rotation.x=.24*bow+.035*Math.sin(clock*1.55);
  for(const {wing,side} of fans){
   const breath=(.050+.124*open)*Math.sin(clock*2.2+(side<0?.36:0));
   wing.rotation.z=side*(.047+breath*(1-bow)-.38*bow);
   wing.rotation.x=.058*Math.sin(clock*1.85+.35*side)*open*(1-bow);
   wing.rotation.y=side*.14*bow;
  }
  moonlight.intensity=1.10+.96*bow;
  for(const {o,mat,i} of wakes){
   const q=(clock*.34+i/3)%1,s=1+q*1.31;
   o.scale.set(s*.81,s*1.22,1);
   o.position.z=-.13-q*.16;
   mat.opacity=(.26*Math.sin(q*Math.PI)**1.22+.04)*(1-.74*bow);
  }
  for(const {o,ar,r,seed} of petals){
    const phi=ar+clock*.11;
    o.position.set(Math.sin(phi)*r,.081+.008*Math.sin(phi*5.+seed),-Math.cos(phi)*r);
    o.rotation.set(.13*Math.sin(phi*4.+seed),-phi+seed,.085*Math.sin(phi*6.));
  }
  for(let i=0;i<blossoms.length;i++)blossoms[i].rotation.z=.044*Math.sin(clock*.84+i);
  for(let i=0;i<notes.length;i++){
    const {gl,shimmer}=notes[i],near=1-smooth(.0,.058,Math.abs(p-(i+1)/4));
    gl.emissiveIntensity=.15+1.83*near*(1-bow);
    shimmer.visible=near>.06&&bow<.90;shimmer.rotation.y=clock*.55;
    shimmer.scale.setScalar(.57+.43*near);
  }
  for(const {o,a,r,y,f} of glints){
    const phase=(clock*.33+f)%1;const psi=a+clock*.14;
    o.position.set(Math.sin(psi)*(r-.12*phase),y+.31*phase,-Math.cos(psi)*(r-.12*phase));
    o.rotation.y=psi;
    const rel=Math.atan2(Math.sin(psi-p*TAU),Math.cos(psi-p*TAU));
    const lit=Math.exp(-rel*rel*10)*(1-bow);
    const gleam=Math.sin(phase*Math.PI)**2;
    o.scale.setScalar((.09+lit*.86+bow*(r<1.0?.56:0))*gleam);
  }
 }};
}

export function makeWorld(canvas, stage) {
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.32;
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.1,55);
 scene.add(new T.HemisphereLight('#faf1de','#2c3b60',2.5));
 const key=new T.DirectionalLight('#ffeabf',3.0);key.position.set(-4,5,3);scene.add(key);
 const rim=new T.DirectionalLight('#b7daff',1.5);rim.position.set(4,3,-5);scene.add(rim);
 const root=new T.Group();scene.add(root);
 const worlds={}, mk={meadow,coast,pond,wheat,surf,snow,coffee,moon};
 let slot='',world=null,seen=-Infinity;
 const ray=new T.Raycaster(),ndc=new T.Vector2(),inverse=new T.Matrix4(),localRay=new T.Ray();
 const waterline=new T.Plane(new T.Vector3(0,1,0),-.026),surfacePoint=new T.Vector3();
 function select(id,now) {
   const next=id==='pond'&&stage.id==='stage'?'pondLive':id;
   if(next===slot)return;
   if(world){world.unpoke?.();root.remove(world.g);}
   slot=next;
   world=worlds[next]??(worlds[next]=next==='pondLive'?pond(true):mk[id]());root.add(world.g);seen=now;
 }
 function size(){
   const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
   camera.aspect=w/h;
   const ratio=Math.max(1,1.105/camera.aspect);
   camera.position.set(.08,6.15*ratio,6.9*ratio);camera.lookAt(0,.01,0);camera.updateProjectionMatrix();
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.62));renderer.setSize(w,h,false);
 }
 const observer=new ResizeObserver(size);
 function setStage(next){
   observer.unobserve(stage);stage=next;observer.observe(stage);size();
 }
 size();observer.observe(stage);
 let rotX=0,rotY=0;
 function ripple(clientX,clientY,pressed,now){
   if(slot!=='pondLive' || !world)return;
   const bounds=canvas.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
   ndc.set(2*(clientX-bounds.left)/bounds.width-1,1-2*(clientY-bounds.top)/bounds.height);
   ray.setFromCamera(ndc,camera);
   inverse.copy(world.g.matrixWorld).invert();
   localRay.copy(ray.ray).applyMatrix4(inverse);
   const hit=localRay.intersectPlane(waterline,surfacePoint);
   if(hit&&Math.hypot(hit.x,hit.z)<1.90)world.poke(hit.x,hit.z,pressed,now);
   else world.unpoke();
 }
 return {select,setStage,ripple,clearRipple(){if(slot==='pondLive')world?.unpoke();},draw(p,t,now,x,y,reduce,state){
   if(!world)return;
   const arrival=reduce?0:1-smooth(0,460,now-seen);
   world.g.scale.setScalar(1-arrival*.12);world.g.rotation.y=arrival*.22;
   rotX+=((reduce?0:y*.13)-rotX)*.064;rotY+=((reduce?0:x*.36)-rotY)*.064;
   root.rotation.x=rotX;root.rotation.y=rotY;
   world.update(p,reduce?0:t,state,reduce);renderer.render(scene,camera);
 }};
}
