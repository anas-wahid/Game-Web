import * as T from 'three';
import {build} from './building.js';
import {HEIGHT,walkingSurface,well,left,right,start,end} from './stairs.js';
import {illuminate} from './light.js';
import {lens} from './lens.js';
import {addYard} from './yard.js';
import {listen,foley,toggleSound} from './sound.js';
import {dust} from './motes.js';

const $=id=>document.getElementById(id);
const keys=new Set();
let obstacles,floors,cellar,head=1.53,pitchAssist=0;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(71,1,.045,110);
const query=new URLSearchParams(location.search),testing=query.has('inspect');
const state={x:-4.45,y:1.53,z:-6.80,yaw:-1.212,pitch:.031,roll:-.014,feet:0};
const westZones=['B1   /   TURBINE HALL','L1   /   MESS HALL','L2   /   PRESS ROOM','L3   /   CINEMA','RF   /   WATER TOWER'];
const areas=['Assembly','Rest area','Machine shop','Stores','Drafting room','Refuge'];
const clamp=T.MathUtils.clamp;
let velocity=new T.Vector2(),dx=0,dy=0,turn=0,edgeTurn=0,steps=0,pace=0,t=0,auto=0;
let stick=new T.Vector2(),stickId=null,dragId=null,lastX,lastY;
let runEnabled=false;
const running=()=>runEnabled||keys.has('ShiftLeft')||keys.has('ShiftRight');
let renderWidth=testing?innerWidth:1420;
let renderer,post,firstFrame,prev,exposure=1.65;
const touch=matchMedia('(pointer:coarse)').matches;
function resize(){
 const ar=innerWidth/innerHeight;
 cam.aspect=ar;cam.fov=ar<1?86:70;cam.updateProjectionMatrix();
 const w=Math.round(Math.min(innerWidth*devicePixelRatio,renderWidth,renderWidth*ar/.83));
 post.resize(w,Math.round(w/ar));
}
function advance(x,z){
 const r=.268;
 x=clamp(x,-18+r,5.84-r);
 z=clamp(z,-14+r,9.7-r);
 const level=Math.round(state.feet/HEIGHT);
 for(let [a,b,w,h] of obstacles[level]){
  let u=x-clamp(x,a-w,a+w),v=z-clamp(z,b-h,b+h),d=Math.hypot(u,v);
  if(d<r&&d>.00001){x+=u*(r/d-1);z+=v*(r/d-1);}
 }
 const height=walkingSurface(x,z,state.feet);
 if(Math.abs(height-state.feet)>.14)return;
 state.x=x;state.z=z;state.feet=height;
}
function move(dt){
 const hold=k=>+keys.has(k);
 let f=hold('KeyW')-hold('KeyS')+hold('ArrowUp')-hold('ArrowDown')-stick.y;
 let s=hold('KeyD')-hold('KeyA')+stick.x;
 const rot=hold('ArrowLeft')-hold('ArrowRight')+edgeTurn;
 const crouch=hold('KeyC')||hold('ControlLeft');
 const jog=running()&&!crouch;
 let factor=1-Math.exp(-dt*25);
 const yStep=dx*factor,pStep=dy*factor;
 dx-=yStep;dy-=pStep;
 state.yaw+=rot*1.57*dt-yStep;
 state.pitch=clamp(state.pitch-pStep,-1.33,1.24);
 turn=T.MathUtils.damp(turn,clamp(yStep/Math.max(dt,.001)-rot,-3,3),9,dt);
 const onFlight=state.z>left && state.z<right && state.x>start-.08 && state.x<end;
 const rate=onFlight?(crouch?.53:jog?2.08:1.22):(crouch?.87:jog?4.85:2.45);
 const speed=rate/Math.max(1,Math.hypot(s,f));
 const a=state.yaw,cos=Math.cos(a),sin=Math.sin(a);
 // Smooth acceleration in camera space so a turn redirects the current stride immediately.
 const accel=1-Math.exp(-dt*11);
 velocity.x+=(s*speed-velocity.x)*accel;
 velocity.y+=(f*speed-velocity.y)*accel;
 const stepX=(cos*velocity.x-sin*velocity.y)*dt/3;
 const stepZ=(-cos*velocity.y-sin*velocity.x)*dt/3;
 const beforeX=state.x,beforeZ=state.z;
 for(let i=0;i<3;i++)advance(state.x+stepX,state.z+stepZ);
 head=T.MathUtils.damp(head,crouch?1.04:1.53,9,dt);
 state.y=state.feet+head;
 const onStairs=state.x>=start && state.z>left && state.z<right;
 const level=Math.round(state.feet/HEIGHT);
 const section=level*2+Number(state.z>=-2);
 const climb=onStairs?Math.sign(state.z-well)*(-sin):0;
 const slope=onStairs?Math.min(1,(state.x-start)*1.6,Math.max(0,(end-state.x)*1.6)):0;
 pitchAssist=T.MathUtils.damp(pitchAssist,(climb>0?.24:.36)*climb*slope,7,dt);
 const between=Math.min(2,Math.floor(state.feet/HEIGHT));
 $('zone').textContent=state.x< -6.19?westZones[level+1]:onStairs&&state.feet<0?'EAST STAIR   /   B1–1':
    level<0?(state.x>.6&&state.z>-7?'B1   /   BOILER ROOM':'B1   /   BASEMENT'):onStairs?'EAST STAIR   /   '+(between+1)+'–'+(between===2?'RF':between+2):level===3?'RF   /   ROOFTOP':
    'L'+(level+1)+'   /   0'+(section+1)+'  '+areas[section].toUpperCase();
 const moving=Math.hypot(state.x-beforeX,state.z-beforeZ)/Math.max(dt,.0001);
 pace=T.MathUtils.damp(pace,Math.min(1.35,moving*.63),10,dt);
 // Take longer strides at speed to keep the body-camera bob comfortable.
 const stride=onFlight?Math.PI*(crouch?14:7)/(end-start):crouch?3.79:jog?2.42:3.08;
 steps+=moving*dt*stride;
 const rooftop=T.MathUtils.smoothstep(state.y,14.32,16.28)*
    Math.max(T.MathUtils.smoothstep(-state.x,1,2.3),T.MathUtils.smoothstep(state.z,-8.2,-7),T.MathUtils.smoothstep(-state.z,11.45,12.2));
 const depth=T.MathUtils.smoothstep(-state.feet,.22,3.86);
 foley(state.x,steps,moving,rooftop,depth);
 const sway=.034*pace*Math.sin(steps)+.009*Math.sin(.84*t);
 const bounce=.032*pace*Math.sin(2*steps-.38)+.007*Math.sin(1.73*t);
 cam.position.set(state.x+cos*sway,state.y+bounce,state.z-sin*sway);
 const breathing=Math.sin(t*1.55)*.0037+Math.sin(t*.71)*.0024;
 const tilt=.009*pace*Math.sin(steps*2+.6);
 cam.rotation.set(clamp(state.pitch+pitchAssist+breathing+tilt,-1.43,1.38),state.yaw+.0038*Math.cos(t*.92)+pace*.008*Math.cos(steps),state.roll+.004*Math.sin(t*1.23)+.02*pace*Math.sin(steps-.43)-turn*.014-s*.013,'YXZ');
 const sky=Math.max(0,-sin)*T.MathUtils.smoothstep(state.x,-5,5);
 const target=T.MathUtils.lerp(1.73-.85*sky+.18*Math.max(0,sin),.47+.085*sin,rooftop);
 exposure=T.MathUtils.damp(exposure,T.MathUtils.lerp(target,1.48,depth),1.5+rooftop,dt);
}
function frame(ms){
 const interval=(ms-prev)/1000,dt=clamp(interval,0,.1);
 prev=ms;t+=dt;
 move(dt);
 // Static shadows are rendered once across the complete building. Solid slabs hide distant levels.
 if(!renderer.shadowMap.needsUpdate){
  const atWell=state.z< -5.5;
  floors[-1].visible=state.feet<.22;
  for(let i=0;i<floors.length;i++)
   floors[i].visible=Math.abs(i-state.feet/HEIGHT)<(atWell||i>=2?1.07:.84);
 }
 cellar.update(state,cam,t,dt);
 post.render(t,exposure);
 const sec=Math.max(0,Math.floor((ms-firstFrame)/1000));
 $('timer').textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(v=>String(v).padStart(2,'0')).join(':');
 if(!testing){
  if(t>2&&dt>.042&&renderWidth>850){auto++;if(auto>14){renderWidth=Math.round(renderWidth*.84);auto=0;resize();}}
  else if(dt<.032)auto=Math.max(0,auto-1);
  requestAnimationFrame(frame);
 }
}
function controls(canvas){
 const active=v=>document.body.classList.toggle('walk',v);
 let looking=false,mouse=null,fromButton=false;
 const run=$('run');
 function showSpeed(){
  run.setAttribute('aria-pressed',String(runEnabled));
  run.classList.toggle('fast',running());
  $('runText').textContent=running()?'Running':'Run';
 }
 function toggleRun(){
  runEnabled=!runEnabled;
  showSpeed();
 }
 run.onclick=e=>{
  toggleRun();
  if(!touch)engage(e);
 };
 function release(stop=true){
  looking=false;mouse=null;fromButton=false;
  dx=dy=turn=edgeTurn=0;
  if(stop){keys.clear();velocity.set(0,0);}
  active(false);showSpeed();
 }
 function engage(e){
  listen();
  active(true);canvas.focus({preventScroll:true});
  if(touch)return;
  looking=true;
  fromButton=e.currentTarget!==canvas;
  mouse=e;
  edgeTurn=0;
 }
 if(touch)$('hintText').textContent='Drag to look around';
 $('hint').onclick=engage;
 canvas.addEventListener('click',e=>looking?release(false):engage(e));
 canvas.addEventListener('mouseleave',()=>{mouse=null;edgeTurn=0;});
 canvas.addEventListener('mousemove',e=>{
  if(!looking)return;
  let prev=mouse;
  mouse=e;
  const x=e.clientX/innerWidth,y=e.clientY/innerHeight;
  // Ignore the upward trip back from a button, but steer on sideways motion immediately.
  if(fromButton){
   if(y<=.53)prev={clientX:innerWidth/2,clientY:innerHeight/2};
   else if(prev && prev.clientY-e.clientY>Math.abs(prev.clientX-e.clientX)*.35 && x>.045 && x<.955)return;
   fromButton=false;
  }
  if(prev){
   dx+=(e.clientX-prev.clientX)*3.6/innerWidth;
   dy+=(e.clientY-prev.clientY)*2.1/innerHeight;
  }
  // The real pointer stays free. Keep turning at the sides for a full 360° view.
  edgeTurn=clamp((.045-x)/.035,0,1)-clamp((x-.955)/.035,0,1);
 });
 canvas.addEventListener('pointerdown',e=>{
  if(!touch)return;
  listen();
  active(true);
  canvas.setPointerCapture(e.pointerId);
  if(touch&&e.clientX<innerWidth*.4&&e.clientY>innerHeight*.48)stickId=e.pointerId;
  else {dragId=e.pointerId;lastX=e.clientX;lastY=e.clientY;}
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId===stickId){
   const rect=$('touch').getBoundingClientRect();
   stick.set(e.clientX-rect.x-52,e.clientY-rect.y-52).divideScalar(38).clampLength(0,1);
   $('touch').firstChild.style.transform='translate('+stick.x*34+'px,'+stick.y*34+'px)';
  } else if(e.pointerId===dragId){
   dx+=(e.clientX-lastX)*.004;dy+=(e.clientY-lastY)*.004;
   lastX=e.clientX;lastY=e.clientY;
  }
 });
 canvas.addEventListener('lostpointercapture',e=>{
  if(e.pointerId===stickId){stickId=null;stick.set(0,0);$('touch').firstChild.style.transform='';}
  if(e.pointerId===dragId)dragId=null;
 });
 addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.repeat)return;
  if(e.code==='Escape'){release();return;}
  if(e.code==='KeyR')toggleRun();
  if(e.code==='KeyL')cellar.toggle();
  if(e.code==='KeyH')document.body.classList.toggle('clean');
  if(e.code==='KeyM')toggleSound();
  if(e.code==='KeyF') (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
  if(/^(Key[WASD]|Arrow)/.test(e.code)){e.preventDefault();listen();}
  keys.add(e.code);
  if(e.code.startsWith('Shift'))showSpeed();
 });
 addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code.startsWith('Shift'))showSpeed();
 });
 addEventListener('blur',()=>{
  release();stick.set(0,0);stickId=dragId=null;
  $('touch').firstChild.style.transform='';
 });
}
// Several floors use the same timber, steel and masonry. Retain each UV
// transform but share one GPU upload for each loaded image.
function shareImages(){
 const sources=new WeakMap();
 scene.traverse(o=>{
  if(!o.isMesh)return;
  for(const key of ['map','normalMap','roughnessMap']){
   const t=o.material[key];
   if(!(t?.image instanceof HTMLImageElement))continue;
   if(t.anisotropy>1)t.anisotropy=4;
   const existing=sources.get(t.image);
   if(existing)t.source=existing;
   else sources.set(t.image,t.source);
  }
 });
}
async function boot(){
 if(window.resolvePackedFile)T.DefaultLoadingManager.setURLModifier(window.resolvePackedFile);
 T.Cache.enabled=true;
 renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:testing});
 const canvas=renderer.domElement;
 canvas.tabIndex=-1;
 document.body.prepend(canvas);
 let loaded=new Promise((resolve,reject)=>{
  T.DefaultLoadingManager.onLoad=resolve;
  T.DefaultLoadingManager.onProgress=(_,done,total)=>{
   $('boot').textContent=done===total?'FOCUSING':'POWERING ON  '+Math.floor(100*done/total)+'%';
  };
  T.DefaultLoadingManager.onError=url=>reject(new Error('Missing asset '+url.slice(0,90)));
 });
 ({floors,obstacles,cellar}=build(scene));
 addYard(scene);
 const lighting=await illuminate(scene,renderer);
 cellar.connect(scene,renderer,lighting,cam);
 dust(scene,lighting);
 await loaded;
 shareImages();
 post=lens(renderer,scene,cam,lighting);
 resize();
 controls(canvas);
 addEventListener('resize',resize);
 firstFrame=prev=performance.now();
 frame(firstFrame);
 document.body.classList.add('ready');
 if(testing){
  window.inspectScene=(opts={})=>{
   if('feet' in opts)head=opts.head??1.53;
   pitchAssist=0;velocity.set(0,0);
   Object.assign(state,opts);
   if(opts.fov){cam.fov=opts.fov;cam.updateProjectionMatrix();}
   if(opts.exposure)exposure=opts.exposure;
   frame(prev+(opts.advance??0));
   return {state,obstacles,zone:$('zone').textContent};
  };
  window.walkTest=(code,frames)=>{keys.add(code);for(let i=0;i<frames;i++)move(1/60);keys.delete(code);return {...state};};
 }
}
boot().catch(e=>{$('boot').textContent='Scene could not start. '+e.message;console.error(e);});
