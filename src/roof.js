import * as T from 'three';
import {signMap} from './stairs.js';

export function addRoof(group,block){
 let seed=5127;
 const rnd=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 const range=(a,b)=>a+(b-a)*rnd(),V=(...p)=>new T.Vector3(...p);
 const up=V(0,1,0),loader=new T.TextureLoader();
 const batches=new Map(),unit=new T.BoxGeometry(1,1,1).toNonIndexed();
 const tube=new T.CylinderGeometry(1,1,1,9).toNonIndexed();
 function tex(id,linear=false){
  const t=loader.load('assets/'+id+'.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(!linear)t.colorSpace=T.SRGBColorSpace;
  return t;
 }
 function surface(name,texture,tile,normal=0,options={}){
  const m=new T.MeshStandardMaterial({name,map:tex(texture+'_Diffuse'),vertexColors:true,roughness:.91,...options});
  if(normal){m.normalMap=tex(texture+'_nor_gl',true);m.normalScale.setScalar(normal);}
  batches.set(m,{tile,position:[],normal:[],uv:[],color:[]});
  return m;
 }
 const pitch=surface('Tar and grit','damaged_concrete_floor_03',3.42,.61,{roughness:.8});
 const brick=surface('Kiln brick','broken_brick_wall',1.68,1.12);
 const cement=surface('Concrete coping','concrete_layers_02',2.2,.86);
 const old=surface('Render','plaster_brick_01',2.7,1.05);
 const steel=surface('Patinated steel','rusty_metal_04',1.5,0,{metalness:.34,roughness:.56});
 const glass=surface('Filthy skylight','concrete_layers_02',1.36,0,
  {roughness:.24,metalness:.09,transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false});
 old.userData.scale=2.7;brick.userData.scale=1.68;
 const iron=0x7b7069,silver=0xc8c8c7,dark=0x464840,lead=0x646565;
 function put(geo,m,x,y,z,w,h,d,tint,rot){
  const {position,normal}=geo.attributes,b=batches.get(m),p=V(),n=V(),color=new T.Color(tint);
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i);p.x*=w;p.y*=h;p.z*=d;
   n.fromBufferAttribute(normal,i);
   if(rot){p.applyQuaternion(rot);n.applyQuaternion(rot);}
   p.x+=x;p.y+=y;p.z+=z;
   b.position.push(p.x,p.y,p.z);b.normal.push(n.x,n.y,n.z);
   b.uv.push((Math.abs(n.x)>.69?p.z:p.x)/b.tile,(Math.abs(n.y)>.69?-p.z:p.y)/b.tile);
   b.color.push(color.r,color.g,color.b);
  }
 }
 const box=(...p)=>put(unit,...p);
 function rod(a,b,r,col=iron){
  const v=b.clone().sub(a),p=a.clone().lerp(b,.5);
  put(tube,steel,p.x,p.y,p.z,r,v.length(),r,col,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 function sign(x,y,z,ry,width,label,sub,color='#25464a',ink='#e8e4c8'){
  let m=new T.MeshStandardMaterial({map:signMap(label,sub,color,ink),roughness:.67});
  let plate=new T.Mesh(new T.PlaneGeometry(width,width*352/896),m);
  plate.position.set(x,y,z);plate.rotation.y=ry;plate.name=label;
  group.add(plate);
 }
 function deck(a,b,c,d){
  box(pitch,(a+b)/2,-.095,(c+d)/2,b-a,.19,d-c,0x767c82);
 }
 deck(-18.35,6.35,-14.2,-11.42);
 deck(-18.35,.35,-11.42,-7.58);deck(5.80,6.35,-11.42,-7.58);
 deck(-18.35,6.35,-7.58,-.89);
 deck(-18.35,.79,-.89,2.35);deck(3.5,6.35,-.89,2.35);
 deck(-18.35,6.35,2.35,10.2);
 // Lapped bitumen strips stop at the curb and concrete stair head.
 for(let i=0;i<24;i++){
  let x=i<12?i-5.5:5.5-i;
  const seam=(a,b)=>box(pitch,x,.004,(a+b)/2,.039,.009,b-a,0x545555);
  const start=x< -1.7?-13.86:-7.24;
  if(x>.79&&x<3.6){seam(start,-1);seam(2.49,9.86);}
  else seam(start,9.86);
  for(let z=start+range(.8,4.2);z<9.5;z+=range(4.6,6.5)){
   if(z<2.52&&z>-1.1&&x>=.5&&x<4)continue;
   box(pitch,x+.5,.004,z,.96,.009,.021,0x585954);
  }
 }
 // Parapet, cap stones with individual joints, and the strip of flashing at their foot.
 function parapet(x,z,alongX,len){
  const piece=(m,t,y,w,h,d,color)=>box(m,x+(alongX?t:0),y,z+(alongX?0:t),alongX?w:d,h,alongX?d:w,color);
  piece(brick,0,.35,len,.7,.32,0xcdc4b9);
  piece(steel,0,.082,len,.165,.368,lead);
  piece(steel,0,.166,len,.02,.395,iron);
  const count=Math.round(len/1.26),width=len/count;
  for(let i=0;i<count;i++)piece(cement,(i+.5)*width-len/2,.745,width-.008,.101+range(-.008,.008),.426,
   [0xc8c2b9,0xaca99e,0xb8b2a6][Math.floor(3*rnd())]);
 }
 for(let x of [-18.15,6.15])parapet(x,-2,false,24.4);
 for(let z of [-14.04,10.04])parapet(-6,z,true,23.98);
 // West door opens back flat against the wall so the passage stays clear.
 function wall(x,z,w,d){
  box(old,x,1.56,z,w,3.12,d,0xd2d1ca);block(x,z,w,d);
 }
 wall(2.1,-11.57,7.68,.26);
 wall(-1.61,-11.323,.26,.234);
 wall(-1.61,-8.455,.26,2.29);
 box(old,-1.61,2.723,-10.403,.26,.794,1.606,0xd2d1ca);
 for(let z of [-11.21,-9.6]){
  box(steel,-1.61,1.17,z,.323,2.34,.085,iron);
  box(steel,-1.76,1.17,z,.045,2.34,.13,lead);
 }
 box(steel,-1.61,2.33,-10.405,.346,.1,1.71,iron);
 box(steel,-1.61,.009,-10.405,.346,.018,1.7,silver);
 box(steel,-1.83,1.16,-8.841,.075,2.28,1.51,0x628081);
 box(steel,-1.876,1.14,-8.841,.018,2.01,1.28,0x748487);
 for(let y of [.23,1.06,2.04])rod(V(-1.81,y,-9.59),V(-1.81,y+.14,-9.59),.034,silver);
 box(steel,-1.903,1.036,-8.25,.048,.21,.077,iron);
 rod(V(-1.9,1.074,-8.25),V(-2,1.074,-8.25),.027,silver);
 rod(V(-2,1.074,-8.25),V(-2,1.074,-8.43),.019,silver);
 block(-1.83,-8.841,.135,1.53);
 sign(-1.889,1.7,-8.84,-Math.PI/2,.74,'CAUTION','KEEP   CLEAR','#d7ab52','#37231c');
 sign(-1.748,2.685,-10.4,-Math.PI/2,1.46,'STAIRS','03  /  02  /  01');
 sign(-1.469,2.682,-10.4,Math.PI/2,1.2,'ROOF','EXIT','#7e2e24');
 box(steel,.17,2.65,-10.46,.06,.555,1.4,dark);
 sign(.137,2.65,-10.46,-Math.PI/2,1.38,'DOWN','LEVEL   03');
 for(let z of [-10.98,-9.94])rod(V(.17,2.89,z),V(.17,3.13,z),.016,silver);
 // Tall industrial strip windows on the south and east.
 function bank(x,z,alongX,length,count){
  const piece=(m,t,y,w,h,d,col,offset=0)=>box(m,x+(alongX?t:offset),y,z+(alongX?offset:t),alongX?w:d,h,alongX?d:w,col);
  block(x,z,alongX?length:.26,alongX?.26:length);
  piece(brick,0,.56,length,1.12,.26,0xd8ccc6);
  piece(cement,0,1.128,length,.095,.345,0xb3aba0);
  piece(old,0,2.99,length,.26,.26,0xd2d1ca);
  for(let s of [-1,1])piece(old,s*(length/2-.167),1.987,.334,1.742,.26,0xd2d1ca);
  const span=length-.67,dx=span/count;
  for(let i=0;i<=count;i++)piece(steel,dx*i-span/2,2.008,i%3?.025:.07,1.712,i%3?.05:.103,iron);
  for(let j=0;j<=3;j++)piece(steel,0,1.181+j*.555,span,.042,.068,iron);
  for(let i=0;i<count;i++)for(let j=0;j<3;j++){
   if(rnd()<.36)continue;
   piece(glass,(i+.5)*dx-span/2,1.457+j*.555,dx-.01,.537,.006,0xb2ccdb);
  }
 }
 bank(2.1,-7.44,true,7.68,13);
 bank(5.81,-9.505,false,3.87,6);
 box(cement,2.1,3.213,-9.51,8.0,.205,4.65,0xc5c2bb);
 box(pitch,2.1,3.35,-9.51,8.06,.071,4.71,lead);
 for(let x of [-1.45,5.68]){
  rod(V(x,0,-7.19),V(x,3.14,-7.19),.071,iron);
  for(let y of [.24,1.035,2.68])rod(V(x,y,-7.19),V(x,y+.065,-7.19),.088,silver);
 }
 // Ridge vent, steel muntins and surviving panes. A few bays are entirely open.
 const cx=2.145,cz=.73;
 block(cx,cz,3.1,3.61);
 for(let s of [-1,1]){
  box(cement,cx+s*1.44,.168,cz,.17,.336,3.58,0xbabab3);
  box(cement,cx,.168,cz+s*1.705,2.71,.336,.17,0xa4a094);
  box(steel,cx+s*1.44,.346,cz,.203,.085,3.61,lead);
  box(steel,cx,.345,cz+s*1.705,2.83,.085,.19,lead);
  let q=new T.Quaternion().setFromAxisAngle(V(0,0,1),-s*Math.atan2(.512,1.44));
  const len=Math.hypot(1.44,.512);
  for(let j=0;j<7;j++){
   let z=cz+(j-3)*.565;
   box(steel,cx+s*.72,.64,z,len+.05,.074,.054,iron,q);
   if(j<6&&!(s===-1&&j===2)&&!(s===1&&(j===0||j===4))){
    box(glass,cx+s*.72,.642,z+.2825,len,.004,.562,0x9db8c5,q);
   }
   if(j===0||j===6){
    for(let k=1;k<5;k++){
     const h=(5-k)*.102;
     box(steel,cx+s*k*.288,.39+h/2,z,.02,h,.024,iron);
    }
   }
  }
  box(steel,cx+s*.72,.64,cz,.047,.056,3.428,iron,q);
  box(steel,cx+s*.034,.902,cz,.109,.041,3.56,silver,q);
 }
 // Pairs of drooping communications cables carried on old galvanized standoffs.
 const mast=V(-17.83,3.64,8.75),anchor=V(-1.51,3.74,-7.49);
 rod(V(mast.x,0,mast.z),mast,.04,silver);
 rod(V(anchor.x,3.18,anchor.z),anchor,.044,silver);
 for(let p of [mast,anchor]){
  rod(p.clone().add(V(-.28,-.15,0)),p.clone().add(V(.28,-.15,0)),.026,iron);
  for(let s of [-1,1])rod(p.clone().add(V(s*.215,-.18,0)),p.clone().add(V(s*.215,0,0)),.045,dark);
 }
 for(let s of [-1,1]){
  const cable=t=>mast.clone().lerp(anchor,t).add(V(s*.215,(-3.72+.53*s)*t*(1-t),0));
  for(let i=0;i<20;i++)rod(cable(i/20),cable((i+1)/20),.019,dark);
 }
 // Small loose chips collect around the raised curbs and parapet.
 for(let i=0;i<560;i++){
  let x,z;
  switch(i%4){
   case 0:x=(rnd()>.5?1:-1)*(5.8-rnd()**3*1.6);z=range(-13.8,9.75);break;
   case 1:x=range(-5.9,5.89);z=9.75-rnd()**3*1.7;break;
   case 2:x=range(-1.5,5.83);z=-7.24+rnd()**3*1.73;break;
   case 3:x=cx+(rnd()<.5?-1:1)*(1.56+rnd()**3*.51);z=range(-1.16,2.67);break;
  }
  if(x>.32&&z<-7.5&&z>-11.5)continue;
  let w=.012+rnd()**4*.088;
  const q=new T.Quaternion().setFromEuler(new T.Euler(range(-.22,.22),rnd()*6.28,range(-.21,.21)));
  box(cement,x,w*.121,z,w,w*.32,w*range(.39,1.26),rnd()<.7?0x979184:0x5f4c43,q);
 }
 // Faded maintenance stencil inside the stair enclosure.
 {
  const c=document.createElement('canvas');c.width=1024;c.height=600;
  const g=c.getContext('2d');
  g.fillStyle='#e1d7b9';g.font='900 384px Arial';
  g.fillText('04',92,393);g.fillRect(96,430,809,16);
  g.font='bold 81px Arial';g.fillText('ROOF   ACCESS',95,539,795);
  for(let x of [184,411,675,807])g.clearRect(x,0,12,418);
  g.strokeStyle='#dd8736';g.lineWidth=48;
  g.beginPath();g.moveTo(936,265);g.lineTo(600,265);g.lineTo(753,134);
  g.moveTo(607,265);g.lineTo(739,394);g.stroke();
  g.globalCompositeOperation='destination-out';
  for(let i=0;i<56000;i++){
   g.globalAlpha=rnd()*.96;
   g.fillRect(930*rnd(),580*rnd(),1+6*rnd(),1+rnd()*4);
  }
  for(let i=0;i<170;i++){
   g.globalAlpha=.24+rnd()*.59;
   g.fillRect(960*rnd(),552*rnd(),2+6*rnd(),3+100*rnd());
  }
  const stamp=new T.CanvasTexture(c);stamp.colorSpace=T.SRGBColorSpace;stamp.anisotropy=4;
  const ink=new T.MeshStandardMaterial({map:stamp,transparent:true,opacity:.73,depthWrite:false,roughness:.9});
  const mark=new T.Mesh(new T.PlaneGeometry(3.38,1.98),ink);
  mark.name='Roof stencilling';mark.position.set(1.91,1.5,-11.432);group.add(mark);
 }
 // Dry grasses seeded in the dirt against the parapet.
 const seedhead=surface('Weathered grass','gravel_concrete',.42);
 const blade=(v1,v2,w,c)=>{
  const axis=v2.clone().sub(v1),p=v1.clone().lerp(v2,.5);
  const rot=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
  put(unit,seedhead,p.x,p.y,p.z,w,axis.length(),w*.46,c,rot);
 };
 for(let [cx,cz] of [[-5.79,8.6],[-4.6,9.71],[-5.73,3.51],[-5.81,-8.75],[5.77,4.56],[5.71,5.13],[4.36,9.77],[5.78,9.63],[-.35,-7.16],[5.62,-6.78]]){
  for(let k=0;k<43;k++){
   const base=V(cx+range(-.23,.23),0,cz+range(-.21,.21));
   const h=range(.11,.71),drift=V(-.16+range(-.39,.38),1,range(-.48,.53)).multiplyScalar(h);
   const tip=base.clone().add(drift),mid=base.clone().lerp(tip,.62);
   mid.x+=.04;mid.y+=.043;
   const tint=rnd()<.4?0xd0ac56:0x888e49;
   blade(base,mid,.012,tint);blade(mid,tip,.007,tint);
   if(k%5===0)blade(tip,tip.clone().addScaledVector(drift,.164),.021,0xe4bd7d);
  }
 }
 for(let [m,b] of batches){
  let g=new T.BufferGeometry();
  for(let k of ['position','normal','color','uv'])g.setAttribute(k,new T.Float32BufferAttribute(b[k],k==='uv'?2:3));
  let mesh=new T.Mesh(g,m);mesh.name=m.name;group.add(mesh);
 }
}
