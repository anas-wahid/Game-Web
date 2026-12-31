import * as T from 'three';
import {signMap} from './stairs.js';

// All dimensions are in metres above the old pump room slab.
export function gallery(group,block){
 const V=(...p)=>new T.Vector3(...p),up=V(0,1,0),PI=Math.PI;
 let seed=440;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rand=(a,b)=>a+(b-a)*rnd();
 const batches=new Map(),loader=new T.TextureLoader();
 const unit=new T.BoxGeometry(1,1,1).toNonIndexed(),tube=new T.CylinderGeometry(1,1,1,10).toNonIndexed();
 function map(file,color=true){
  let t=loader.load('assets/'+file+'.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(color)t.colorSpace=T.SRGBColorSpace;
  return t;
 }
 function mat(name,tex,size,normal=0,props={}){
  let m=new T.MeshStandardMaterial({name,map:map(tex.startsWith('shelter/')?tex:tex+'_Diffuse'),vertexColors:true,roughness:.9,...props});
  if(normal){m.normalMap=map(tex+'_nor_gl',false);m.normalScale.setScalar(normal);}
  m.userData.cellar=true;
  batches.set(m,{size,position:[],normal:[],uv:[],color:[]});
  return m;
 }
 const brick=mat('Damp brick','broken_brick_wall',1.79,.97);
 const paint=mat('Steam-blistered lime','plaster_brick_01',2.96,.87);
 const stone=mat('Masonry','concrete_layers_02',2.14,1.13);
 const grit=mat('Crumbled mortar','damaged_concrete_floor_03',.93,.72);
 const floor=mat('Wet flagstones','concrete_floor_worn_02',3.62,.72,{roughness:.5});
 const steel=mat('Iron scale','rusty_metal_04',1.18,0,{metalness:.3,roughness:.63});
 const shutter=mat('Rolling steel','rusted_shutter',2.7,.7);
 const wood=mat('Pallet boards','shelter/rough_wood',1.25,0);
 wood.normalMap=map('shelter/rough_wood_n',false);
 const iron=0x929693,rust=0xbb7254,deep=0x494747,dull=0xa9a899,fawn=0xada08d;
 function vertex(m,p,n,c){
  const dst=batches.get(m);
  dst.position.push(p.x,p.y,p.z);dst.normal.push(n.x,n.y,n.z);
  dst.color.push(c.r,c.g,c.b);
  dst.uv.push((Math.abs(n.x)>.68?p.z:p.x)/dst.size,(Math.abs(n.y)>.68?-p.z:p.y)/dst.size);
 }
 function put(geom,m,mid,scale,color,rot){
  const {position,normal}=geom.attributes,c=new T.Color(color),p=V(),n=V();
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i).multiply(scale);n.fromBufferAttribute(normal,i);
   if(rot){p.applyQuaternion(rot);n.applyQuaternion(rot);}
   vertex(m,p.add(mid),n,c);
  }
 }
 function box(m,x,y,z,w,h,d,color=dull,rot){put(unit,m,V(x,y,z),V(w,h,d),color,rot);}
 function rod(a,b,r,c=iron,r2=r){
  const v=b.clone().sub(a);
  put(r===r2?tube:new T.CylinderGeometry(r2/r,1,1,14).toNonIndexed(),steel,
   a.clone().lerp(b,.5),V(r,v.length(),r),c,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 function beam(a,b,w,d,c=iron){
  const v=b.clone().sub(a);
  put(unit,steel,a.clone().lerp(b,.5),V(w,v.length(),d),c,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 function face(m,a,b,c,d,tint){
  let n=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),rgb=new T.Color(tint);
  for(let v of [a,b,c,a,c,d])vertex(m,v,n,rgb);
 }
 function placard(x,y,z,ry,w,label,sub,col='#294946',ink='#f4e6c4'){
  const m=new T.MeshStandardMaterial({map:signMap(label,sub,col,ink),roughness:.76});
  const s=new T.Mesh(new T.PlaneGeometry(w,w*.393),m);
  s.position.set(x,y,z);s.rotation.y=ry;group.add(s);
 }
 // Shell and opening shared with the ground-floor down flight.
 box(floor,-6,-.095,-2,24.6,.19,24.6,0x989d9c);
 for(let x of [-18.17,6.17])box(paint,x,2.33,-2,.34,4.66,24.45,0xbac6c2);
 for(let z of [-14.17,10.17])box(brick,-6,2.33,z,24,.34+4.32,.34,0xb5b2ab);
 for(let [a,b,c,d] of [[-6,6,-14,-11.42],[-6,6,-7.58,10],[-6,.35,-11.42,-7.58],[5.8,6,-11.42,-7.58]]){
  box(stone,(a+b)/2,4.655,(c+d)/2,b-a,.21,d-c,0x8c8b84);
 }
 box(stone,-12,4.655,-2,12,.21,24,0x8c8b84);
 for(let [a,b] of [[-14,-11.02],[-7.98,10]]){
  box(paint,-6.17,2.31,(a+b)/2,.34,4.62,b-a,0x9da9aa);block(-6.17,(a+b)/2,.34,b-a);
 }
 box(stone,-6.17,3.78,-9.5,.38,1.54,3.04,0x82847c);
 placard(-5.965,3.73,-9.5,PI/2,2.76,'WEST   B1','TURBINE HALL','#772619');
 placard(-5.981,1.26,-11.91,PI/2,1.12,'DANGER','FLOOD   RISK','#ddab4a','#211a16');
 // Each intrados is built from separate wedge-shaped voussoirs.
 const cx=-1.48;
 function arch(z,i){
  const p=(a,r,d)=>V(cx+r*Math.cos(a),2.12+r*Math.sin(a),z+d);
  for(let side of [-1,1]){
   const x=cx+side*2.114;
   box(brick,x,1.98,z,.58,3.96,.68,0xc0b7ac);
   block(x,z,.62,.73);
   for(let y of [.19,2.066])box(stone,x,y,z,.73,y>1?.18:.38,.81,0xc7c4b7);
   box(steel,x,.387,z,.735,.042,.816,iron);
  }
  for(let j=0;j<21;j++){
   const a=j*PI/21+.002,b=(j+1)*PI/21-.002;
   const r=1.823+(j===10?-.07:rand(-.014,.012)),R=2.158;
   const tint=new T.Color(0xbab4a6).multiplyScalar(rand(.65,1.13));
   const d=j===10?.405:.36;
   for(let s of [-1,1]){
    const pts=[p(a,r,s*d),p(a,R,s*d),p(b,R,s*d),p(b,r,s*d)];
    face(stone,...(s===1?pts:pts.reverse()),tint);
   }
   face(stone,p(a,r,-d),p(a,r,d),p(b,r,d),p(b,r,-d),tint);
   face(stone,p(a,r,-d),p(a,R,-d),p(a,R,d),p(a,r,d),tint);
   face(stone,p(b,r,d),p(b,R,d),p(b,R,-d),p(b,r,-d),tint);
   for(let s of [-1,1]){
    let q=p(a,R-.045,.315*s),v=p(b,R-.045,.315*s);
    const pts=[q,V(q.x,4.55,q.z),V(v.x,4.55,v.z),v];
    face(brick,...(s===1?pts:pts.reverse()),0x918d80);
   }
  }
  box(stone,0,4.411,z,12,.28,.63,0x97998e);
  for(let [x,w] of [[-4.85,2.3],[3.23,5.54]])box(stone,x,3.98,z,w,.68,.5,0x8c9384);
  if(i===0){
   placard(cx,3.343,z-.431,PI,2.09,'BOILERS','NO  ADMITTANCE','#60251d');
   box(steel,cx,3.34,z-.386,2.13,.872,.068,deep);
   for(let x of [-2.13,-.83])rod(V(x,3.65,z-.39),V(x,4.28,z-.39),.018);
   placard(cx,3.343,z-.341,0,1.53,'EXIT','STAIRS   AHEAD');
  }
 }
 const spans=[-6.91,-2.53,1.86,6.25];
 spans.forEach(arch);
 // Brickwork closes the boiler plenum off from the stair landing.
 for(let [x,w] of [[-4.93,2.16],[3.28,5.46]]){
  box(brick,x,1.94,-6.91,w,3.88,.42,0x958d86);block(x,-6.91,w,.42);
 }
 box(shutter,-1.48,1.56,9.949,3.13,3.12,.088,0x91877d);
 for(let x of [-3.12,.16])box(steel,x,1.64,9.855,.15,3.28,.215,iron);
 box(steel,-1.48,3.22,9.87,3.39,.27,.23,iron);
 placard(-2.31,1.67,9.89,PI,.93,'SEALED','PUMP  No.  4','#6d3021');
 // Steel pipes and flanged unions. Some have lost their cloth lagging.
 for(let [x,y,r,col] of [[-4.83,2.52,.214,rust],[-5.18,2.91,.124,0x8f8986],[-3.88,3.12,.12,iron],[-5.52,1.02,.265,iron],[1.08,3.45,.088,0xe8b471],[-2.65,3.32,.062,deep]]){
  rod(V(x,y,-6.77),V(x,y,9.92),r,col);
  for(let z=-6.6;z<9.94;z+=2.195){
   rod(V(x,y,z),V(x,y,z+.144),r*1.145,iron);
   rod(V(x,y,z+.088),V(x,y,z+.134),r*1.26,rust);
   if(r>.16)for(let k=0;k<8;k++){
    let xx=x+Math.cos(k*PI/4)*r*1.14,yy=y+Math.sin(k*PI/4)*r*1.14;
    rod(V(xx,yy,z+.062),V(xx,yy,z+.18),.019,iron);
   }
  }
 }
 for(let z of [-12.63,-12.12]){
  rod(V(-6,1.52,z),V(6,1.52,z),.17,rust);
  for(let x=-5.6;x<6;x+=1.93)rod(V(x,1.52,z),V(x+.17,1.52,z),.213,iron);
  block(0,z,12,.38);
 }
 for(let z of [-4.22,.18,4.5,8.42]){
  for(let x of [-4.06,-5.56])rod(V(x,2.18,z),V(x,4.55,z),.034,iron);
  box(steel,-4.8,2.21,z,1.68,.099,.09,iron);
  for(let y of [.35,.78])rod(V(-5.86,y,z),V(-5.86,y+.045,z),.115,rust);
 }
 for(let j=0;j<4;j++){
  let x=-2.27+j*.133;
  for(let i=0;i<spans.length-1;i++){
   const sag=rand(.25,1.14);
   let at=t=>V(x+.12*Math.sin(PI*t),3.54-sag*4*t*(1-t),T.MathUtils.lerp(spans[i],spans[i+1],t));
   for(let k=0;k<13;k++)rod(at(k/13),at((k+1)/13),j===1?.024:.013,deep);
  }
 }
 // Corroded cages with missing bars in the service alcoves.
 for(let idx of [0,2,3]){
  const z0=spans[idx]+.27,z1=spans[idx+1]?spans[idx+1]-.28:9.94;
  for(let y of [.19,1.52,2.93])box(steel,-3.66,y,(z0+z1)/2,.072,.067,z1-z0,rust);
  for(let z=z0;z<z1;z+=.145)if(rnd()>.04)rod(V(-3.66,.05,z),V(-3.66,2.96,z),.017,iron);
  block(-3.66,(z0+z1)/2,.09,z1-z0);
 }
 // Collapsed wooden pallets and loose brick spalls.
 for(let [x,z] of [[-4.58,-4.7],[-4.72,6.18],[3.7,-12.95],[-4.58,8.01]]){
  for(let i=0;i<3;i++)box(wood,x-.55+i*.55,.095,z,.126,.152,1.19,0xad7d55);
  for(let i=0;i<6;i++)box(wood,x,.179,z-.51+.197*i,1.27,.044,.144,0xe9c5a1);
  block(x,z,1.25,1.2);
 }
 for(let i=0;i<415;i++){
  const z=rand(-6.55,9.86),x=rnd()>.5?rand(-3.42,-2.71):rand(-.24,.55);
  const size=.021+.165*rnd()**4;
  box(grit,x,.024+.12*size,z,size,.38*size,size*rand(.49,1.22),i%3?0x968473:0xa65f3f,
   new T.Quaternion().setFromEuler(new T.Euler(rand(-.26,.27),i,rand(-.25,.25))));
 }
 // Hand-scrawled message in the light of the stairwell.
 function message(){
  const c=document.createElement('canvas');c.width=1180;c.height=430;
  const g=c.getContext('2d');g.lineCap='round';g.lineJoin='round';
  const marks={D:'00 04 14 23 21 10 00',O:'00 20 24 04 00',N:'04 00 24 20',T:'00 20 - 10 14',L:'00 04 24',K:'04 00 - 02 20 - 02 24',B:'00 04 14 23 12 02 12 21 10 00',A:'04 10 24 - 03 23',C:'20 10 01 03 14 24',"'":'10 11'};
  function line(text,x,y){
   for(let l of text){
    if(marks[l]){
     g.save();g.translate(x,y+rand(-11,11));g.rotate(rand(-.095,.1));g.transform(1,0,-.12,1,0,0);
     g.strokeStyle='#241c19';g.shadowColor='#291a12';g.shadowBlur=7;g.lineWidth=rand(9,14);
     g.beginPath();let pen=false;
     for(let pair of marks[l].split(' ')){
      if(pair==='-'){pen=false;continue;}
      const u=pair[0]*39+rand(-4,4),v=pair[1]*34+rand(-6,6);
      if(pen)g.lineTo(u,v);else g.moveTo(u,v);pen=true;
      if(rnd()<.24){g.fillStyle='rgba(45,27,21,.68)';g.fillRect(u,v,rand(1,4),rand(9,58));}
     }
     g.stroke();g.restore();
    }
    x+=l==="'"?53:111;
   }
  }
  line("DON'T LOOK",73,42);line("BACK",388,241);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false});
  const mark=new T.Mesh(new T.PlaneGeometry(2.14,.93),m);
  mark.position.set(-4.9,1.73,-7.135);mark.rotation.y=PI;group.add(mark);
 }
 message();
 // Porcelain inspection lights in armoured holders.
 const fittings=[];
 function fixture(x,y,z,hex,bar,channel){
  const len=bar?1.29:.32;
  let mat=new T.MeshBasicMaterial({color:hex});
  const bulb=new T.Mesh(new T.CylinderGeometry(bar?.049:.082,bar?.049:.082,len,12),mat);
  if(bar)bulb.rotation.z=PI/2;
  bulb.position.set(x,y,z);group.add(bulb);
  fittings.push({bulb,col:new T.Color(hex),channel});
  if(bar){
   box(steel,x,y+.105,z,len+.24,.13,.281,iron);
   for(let s of [-1,1]){
    rod(V(x+s*.54,y+.12,z),V(x+s*.54,4.55,z),.014);
    box(steel,x+s*.652,y,z,.067,.138,.182,deep);
   }
  }else{
   rod(V(x,y+.137,z),V(x,y+.305,z),.237,iron,.074);
   rod(V(x,y+.205,z),V(x,4.55,z),.023);
   for(let j=0;j<5;j++){
    const a=2*PI*j/5,xx=x+.116*Math.sin(a),zz=z+.116*Math.cos(a);
    rod(V(xx,y-.18,zz),V(xx,y+.15,zz),.009,deep);
   }
   rod(V(x,y-.192,z),V(x,y-.165,z),.126,deep);
  }
 }
 fixture(-1.22,3.18,-4.84,0xa2e4ff,true,'blue');
 fixture(-1.51,3.33,8.45,0x9be7ff,true,'far');
 fixture(-3.04,2.58,1.23,0xff3910,false,'red');
 fixture(2.60,2.85,3.5,0xff5217,false,'red');
 fixture(-3.05,2.84,-8.59,0xfba651,false,'stairs');
 fixture(5.43,4.29,-11.17,0xff3612,false,'stairs');
 let slab;
 for(const [m,b] of batches){
  if(!b.position.length)continue;
  const g=new T.BufferGeometry();
  for(let key of ['position','normal','uv','color'])g.setAttribute(key,new T.Float32BufferAttribute(b[key],key==='uv'?2:3));
  const mesh=new T.Mesh(g,m);mesh.name=m.name;group.add(mesh);
  if(m===floor)slab=mesh;
 }
 return {slab,fittings};
}
