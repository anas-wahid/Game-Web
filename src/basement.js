import * as T from 'three';
import {gallery} from './gallery.js';
import {addVisitor} from './visitor.js';
import {addBoilers} from './boilers.js';
import {flood} from './flood.js';
import {knock} from './sound.js';

export function addBasement(group,block){
 const {slab,fittings}=gallery(group,block);
 addBoilers(group,block);
 const figure=addVisitor(group);
 const head=figure.getObjectByName('head'),left=figure.getObjectByName('leftArm'),right=figure.getObjectByName('rightArm');
 figure.visible=false;
 figure.traverse(o=>{o.userData.apparition=true;});
 const torch=new T.SpotLight(0xffedcf,0,16,.36,.68,1.78);
 torch.castShadow=true;torch.shadow.mapSize.set(512,512);
 torch.shadow.camera.near=.09;torch.shadow.camera.far=16;
 torch.shadow.bias=-.00027;torch.shadow.normalBias=.018;
 const direction=new T.Vector3(),eye=new T.Vector3(),look=new T.Vector3();
 let switched=true,world,light,reflect,seen=0,phase=0,delay=0,first=true;
 const smooth=T.MathUtils.smoothstep;
 const coarse=matchMedia('(pointer:coarse)').matches;
 const lampHud=document.getElementById('lamp');
 const toggle=()=>{switched=!switched;};
 function connect(scene,renderer,lighting,cam){
  world=renderer;light=lighting;
  scene.add(torch,torch.target);
  reflect=flood(group,slab,renderer,cam,scene);
  if(lampHud)lampHud.onclick=toggle;
  // Soft bloom around the old fixtures. Centre depth controls visibility.
  const n=80,rgba=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=(j*n+i)*4,r=Math.hypot(i-40,j-40)/40;
   rgba[k]=rgba[k+1]=rgba[k+2]=255;
   rgba[k+3]=255*Math.pow(Math.max(0,1-r),3);
  }
  const t=new T.DataTexture(rgba,n,n);t.magFilter=T.LinearFilter;t.needsUpdate=true;
  for(const lamp of fittings){
   const sprite=new T.Sprite(new T.SpriteMaterial({map:t,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));
   sprite.position.copy(lamp.bulb.position);sprite.scale.setScalar(2.31);
   group.add(sprite);lamp.halo=sprite;
  }
 }
 function update(state,cam,t,dt){
  const depth=smooth(-state.feet,.12,1.94),inRoom=state.feet< -4.78;
  const power=light.b1Power;
  if(lampHud){
   const label=(coarse?'':'[L]  ')+'LAMP  '+(switched?'ON':'OFF');
   if(lampHud.hidden!==(depth===0))lampHud.hidden=depth===0;
   if(lampHud.textContent!==label)lampHud.textContent=label;
  }
  if(depth===0&&state.feet>=0){
   phase=0;seen=0;delay=0;first=true;figure.visible=false;
   torch.intensity=0;power.set(1,1,1);return;
  }
  cam.getWorldDirection(direction);
  let dim=1;
  if(first&&state.feet< -2.15){knock(2);first=false;}
  if(inRoom&&state.x> -6.15){
   // The shift worker is seen at the far gate, then on the way back out.
   const returning=phase>=3;
   if(phase===0){
    figure.position.set(-1.48,0,6.96);
    if(state.z>-6.94&&state.x<.45&&direction.z>.69)seen+=dt;
    if(seen>.16&&state.z> -2.75){phase=1;delay=0;knock(1);}
    if(state.z>3.8&&phase===0)phase=2;
   }
   if(phase===1){
    delay+=dt;
    dim=1-.91*smooth(delay,0,.15)*(1-smooth(delay,.32,.57));
    if(delay>.22)figure.position.z=3.55-Math.min(1.24,delay*.72);
    if(delay>1.63||state.z>1.61){
     phase=2;delay=0;knock(3);
    }
   }else if(phase===2){
    delay+=dt;
    if(delay<.37)dim=.14+.86*smooth(delay,.12,.37);
    if(state.z>4.72){phase=3;delay=0;seen=0;}
   }else if(returning&&phase===3){
    figure.position.set(-1.52,0,-4.48);
    if(direction.z<-.64&&state.x<.3&&state.z<6.53)seen+=dt;
    if(seen>1.28||state.z<-.76){phase=4;delay=0;knock(2);}
   }else if(phase===4){
    delay+=dt;
    if(delay<.47)dim=.19+.81*smooth(delay,.15,.47);
   }
   figure.visible=phase===0||phase===1||phase===3;
   figure.rotation.y=Math.atan2(figure.position.x-state.x,figure.position.z-state.z);
   figure.rotation.z=.022*Math.sin(t*1.65);
   head.rotation.x=.225*smooth(seen,.12,1.5)+.031*Math.sin(t);
   head.rotation.z=.19*Math.sin(.73*t);
   left.rotation.x=.08*Math.sin(t*2.1);right.rotation.x=-left.rotation.x;
  }else figure.visible=false;
  const flicker=1-.68*smooth(Math.sin(t*2.07)+.16*Math.sin(t*14.9),1.058,1.16);
  power.set((.94+.045*Math.sin(17*t))*dim*flicker,.96*dim,.74+.26*Math.sin(t*2.53));
  for(let {channel,bulb,halo,col} of fittings){
   const p=channel==='blue'?power.x:channel==='far'?power.y:channel==='red'?power.z:1;
   bulb.material.color.copy(col).multiplyScalar(5.7*p);
   halo.material.color.copy(col).multiplyScalar(.38*p);
  }
  // Body-mounted beam trails the line of sight slightly when turning.
  eye.set(.138,-.21,-.058).applyQuaternion(cam.quaternion).add(cam.position);
  torch.position.copy(eye);
  look.copy(direction).multiplyScalar(7.45).add(cam.position);
  look.y-=.58+.035*Math.cos(t*2.4);
  if(torch.intensity===0||dt===0)torch.target.position.copy(look);
  else torch.target.position.lerp(look,1-Math.exp(-dt*11));
  torch.intensity=switched?depth*dim*53:0;
  if(torch.intensity>0)world.shadowMap.needsUpdate=true;
  reflect(state,t);
 }
 return {connect,update,toggle};
}
