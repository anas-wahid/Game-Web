import * as T from 'three';

export const HEIGHT=4.95;
export const start=.35,end=4.20, well=-9.50, left=-11.42,right=-7.58;
const run=end-start, N=14, rise=.5*HEIGHT/N, step=run/N;
const clamp=T.MathUtils.clamp;

// Each point over the stairwell can belong to two flights at different heights.
// Pick the connected surface nearest the previous foot height, including when reversing.
export function walkingSurface(x,z,previous){
 if(x<start||z<left||z>right) return Math.round(previous/HEIGHT)*HEIGHT;
 const progress=clamp((x-start)/run,0,1);
 const relative=z>well?progress*.5:1.-progress*.5;
 const deck=clamp(Math.round(previous/HEIGHT-relative),-1,2);
 return (deck+relative)*HEIGHT;
}
export function stairWalls(block){
 for(let z of [left,right])block((start+5.88)*.5,z,5.88-start,.104);
 block((start+end)*.5,well,run+.11,.135);
 block(5.785,well,.07,3.84);
}

export function signMap(text,secondary,base,letter){
 const elem=document.createElement('canvas');
 elem.width=896;elem.height=352;
 let ctx=elem.getContext('2d'), seed=2562;
 const r=()=>((seed=seed*16807%2147483647)/2147483647);
 ctx.fillStyle=base;ctx.fillRect(0,0,896,352);
 ctx.strokeStyle=ctx.fillStyle=letter;ctx.lineWidth=7;
 ctx.strokeRect(14,14,868,324);
 ctx.font='900 158px Arial';ctx.textAlign='center';ctx.fillText(text,448,194,764);
 ctx.fillRect(56,220,784,5);
 ctx.font='bold 72px Arial';ctx.fillText(secondary,448,307,770);
 for(let i=0;i<9300;i++){
  let u=896*r(),v=352*r();ctx.globalAlpha=r()*.56;
  ctx.fillStyle=r()<.48?'#482109':'#c4b093';
  ctx.fillRect(u,v,.8+r()*3,r()*6);
  if(i<400){
    u=r()*896;v=(r()<.5?0:352)+(r()-.5)*45;
    ctx.fillRect(u,v,15*r(),14*r());
  }
 }
 ctx.globalAlpha=1;
 for(let x of [35,861])for(let y of [35,317]){
  ctx.fillStyle='#40291e';ctx.beginPath();ctx.arc(x,y,11,0,6.283);ctx.fill();
  ctx.fillStyle='#948776';ctx.beginPath();ctx.arc(x-1,y-2,7,0,6.283);ctx.fill();
 }
 let tex=new T.CanvasTexture(elem);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}

export function addStairs(scene){
 const root=new T.Group();root.name='East staircase';scene.add(root);
 const V=(x,y,z)=>new T.Vector3(x,y,z), loader=new T.TextureLoader();
 function load(file,color){
  let t=loader.load('assets/'+file+'.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(color)t.colorSpace=T.SRGBColorSpace;
  return t;
 }
 const steel=load('rusty_metal_04_Diffuse',true);
 function material(name,map,r,m,bump){
  let mat=new T.MeshStandardMaterial({name,map,roughness:r,metalness:m,vertexColors:true});
  if(bump){mat.normalMap=load(bump+'_nor_gl');mat.normalScale.setScalar(.5);}
  return mat;
 }
 const tread=material('Cement treads',load('concrete_layers_02_Diffuse',true),.89,0,'concrete_layers_02');
 const metal=material('Riveted steel',steel,.68,.38);
 const paint=material('Old safety enamel',steel,.58,.19);
 const iron=0x89857f,yellow=0xffc652,dark=0x665c53;
 paint.color.multiplyScalar(1.58);
 tread.color.multiplyScalar(1.26);
 const batches=new Map();
 const unit=new T.BoxGeometry(1,1,1).toNonIndexed();
 const pipeGeo=new T.CylinderGeometry(1,1,1,8).toNonIndexed();
 const up=V(0,1,0);
 function put(mesh,mat,xyz,scale,q,c){
  if(!batches.has(mat))batches.set(mat,{position:[],normal:[],uv:[],color:[]});
  const dst=batches.get(mat),p=V(),n=V(),color=new T.Color(c);
  const attr=mesh.attributes;
  for(let i=0;i<attr.position.count;i++){
   p.fromBufferAttribute(attr.position,i).multiply(scale);
   n.fromBufferAttribute(attr.normal,i);
   if(q){p.applyQuaternion(q);n.applyQuaternion(q);}
   p.add(xyz);
   dst.position.push(p.x,p.y,p.z);dst.normal.push(n.x,n.y,n.z);
   let size=mat===tread?2.12:1.13;
   dst.uv.push((Math.abs(n.x)>.68?p.z:p.x)/size,(Math.abs(n.y)>.70?-p.z:p.y)/size);
   dst.color.push(color.r,color.g,color.b);
  }
 }
 function box(mat,x,y,z,w,h,d,c,rotation){
  put(unit,mat,V(x,y,z),V(w,h,d),rotation,c);
 }
 function rod(a,b,r,c=yellow,mat=paint){
  const dir=b.clone().sub(a);
  put(pipeGeo,mat,a.clone().lerp(b,.5),V(r,dir.length(),r),new T.Quaternion().setFromUnitVectors(up,dir.normalize()),c);
 }
 function beam(a,b,h,d,c=iron){
  let mid=a.clone().lerp(b,.5);
  put(unit,metal,mid,V(a.distanceTo(b),h,d),new T.Quaternion().setFromUnitVectors(V(1,0,0),b.clone().sub(a).normalize()),c);
 }
 function plate(x,y,z,ry,w,label,sub,col='#1f4143',ink='#ede0bd'){
  const mat=new T.MeshStandardMaterial({map:signMap(label,sub,col,ink),roughness:.74});
  let sign=new T.Mesh(new T.PlaneGeometry(w,w*352/896),mat);
  sign.name=label;sign.position.set(x,y,z);sign.rotation.y=ry;root.add(sign);
 }
 const rot=-Math.PI/2;
 function rail(a,b,count){
  for(let y of [.5,1.005])rod(a.clone().add(V(0,y,0)),b.clone().add(V(0,y,0)),y>.9?.034:.021);
  for(let i=0;i<=count;i++){
   const p=a.clone().lerp(b,i/count);
   rod(p.clone().add(V(0,-.085,0)),p.clone().add(V(0,1.006,0)),.027);
   rod(p.clone().add(V(0,.88,0)),p.clone().add(V(0,.972,0)),.037,iron,metal);
   box(metal,p.x,p.y,p.z,.108,.092,.091,dark);
  }
 }
 // Guard the blind ends. Both lanes are open on intermediate floors.
 for(let [y,z] of [[-HEIGHT,-10.46],[3*HEIGHT,-8.54]]){
  rail(V(.37,y,z-.90),V(.37,y,z+.9),2);
  box(metal,.386,y+.094,z,.08,.16,1.91,iron);
 }
 for(let level=-1;level<3;level++){
  let base=level*HEIGHT,middle=base+HEIGHT*.5;
  box(tread,5,middle-.105,well,1.6,.21,3.82,0xd0c9bc);
  for(let x of [4.29,5.70])box(metal,x,middle-.27,well,.143,.22,3.80,iron);
  for(let z of [left+.115,right-.115]){
   box(metal,5.66,middle-1.37,z,.12,2.74,.12,iron);
   beam(V(5.65,middle-1.31,z),V(4.37,middle-.29,z),.101,.091);
  }
  rail(V(5.73,middle,left+.055),V(5.73,middle,right-.055),4);
  for(let s of [1,-1]){
   const center=well+s*.96;
   const xAt=t=>s>0?start+run*t:end-run*t;
   const yAt=t=>(s>0?base:middle)+HEIGHT*.5*t;
   const at=(t,z,dy=0)=>V(xAt(t),yAt(t)+dy,z);
   for(let i=0;i<N;i++){
    let x=xAt((i+.5)/N),y=yAt((i+1)/N);
    box(tread,x,y-.101,center,step+.006,.202,1.855,[0xd3cbc2,0xbdbab4,0xd6d3c9,0xc2bdb4][(i+level+4)%4]);
    const lead=x-s*step*.5;
    box(metal,lead+s*.032,y-.008,center,.084,.023,1.86,iron);
    box(paint,lead+s*.005,y-.022,center,.029,.046,1.846,yellow);
    for(let k of [1,2])box(metal,lead+s*(.021+k*.013),y+.004,center,.005,.004,1.83,dark);
   }
   for(let side of [1,-1]){
    const z=center+side*.893;
    beam(at(0,z,-.123),at(1,z,-.123),.241,.064);
    for(let y of [-.241,-.006])beam(at(0,z,y),at(1,z,y),.023,.097);
    rail(at(0,z,.055),at(1,z,.055),5);
    for(let i=0;i<=5;i++){
     let p=at(i/5,z,-.117);
     rod(p.clone().add(V(0,0,-.045)),p.clone().add(V(0,0,.045)),.029,0xc5b4a3,metal);
    }
   }
  }
  // Perimeter railings frame the stair void on the floor above the flights.
  for(let z of [left,right]){
   rail(V(start,base+HEIGHT,z),V(5.76,base+HEIGHT,z),5);
   box(metal,3.075,base+HEIGHT-.12,z,5.48,.245,.076,iron);
   rail(V(end,middle,z),V(5.73,middle,z),2);
  }
  // Directional signs read from the switchback landing.
  plate(5.673,middle+1.38,-9.50,rot,1.22,'STAIRS',level<0?'←  L01      B1  →':(level===2?'←  RF':'←  L0'+(level+2))+'      L0'+(level+1)+'  →','#cc9e41','#251c13');
  for(let z of [-9.95,-9.05])rod(V(5.727,middle+.98,z),V(5.727,middle+1.56,z),.018,iron,metal);
  box(metal,5.691,middle+1.38,-9.50,.03,.495,1.247,dark);
 }
 for(let level=0;level<3;level++){
  let h=level*HEIGHT;
  const color=['#234c49','#7a3320','#9a6319'][level];
  // Enamel plaques clipped to the stair header.
  {
   box(metal,.085,h+3.72,-8.54,.065,.674,1.67,dark);
   plate(.047,h+3.72,-8.54,rot,1.65,level===2?'ROOF':'UP   0'+(level+2),'EAST   STAIRS',color);
   for(let z of [-9.16,-7.92])rod(V(.10,h+3.93,z),V(.10,h+4.15,z),.018,iron,metal);
  }
  if(level>0){
   box(metal,.085,h+3.72,-10.46,.065,.674,1.67,dark);
   plate(.047,h+3.72,-10.46,rot,1.65,'DOWN','LEVEL   0'+level,color);
   for(let z of [-11.08,-9.84])rod(V(.10,h+3.93,z),V(.10,h+4.15,z),.018,iron,metal);
  }
  box(metal,-5.811,h+3.72,-9.5,.24,1.125,2.82,dark);
  plate(-5.685,h+3.72,-9.5,Math.PI/2,2.78,'WEST   0'+(level+1),
     ['MESS HALL','PRESS ROOM','CINEMA'][level],color);
  // Paint carried around the landing columns.
  for(let z of [-12,-7]) plate(.003,h+1.69,z+.255,0,.45,'L0'+(level+1),'STAIRS',color);
 }
 // Basement is the new end of the return flight.
 box(tread,2.98,1.125-HEIGHT,-11.415,5.24,2.25,.114,0x9d9992);
 box(tread,.438,1.129-HEIGHT,-10.46,.164,2.26,1.813,0xb2a997);
 plate(.342,1.56-HEIGHT,-10.46,rot,1.42,'EXIT','UP  TO  01   →','#235143','#f5ead6');
 for(let [h,z,label,sub,col] of [[0,-10.46,'B1   ↓','BASEMENT','#8c2820'],[-HEIGHT,-8.54,'UP   01','GROUND  FLOOR','#285248']]){
  box(metal,.085,h+3.16,z,.065,.674,1.67,dark);
  plate(.047,h+3.16,z,rot,1.65,label,sub,col);
  for(let dz of [-.62,.62])rod(V(.1,h+3.44,z+dz),V(.1,h+4.57,z+dz),.019,iron,metal);
 }
 for(const [mat,data] of batches){
  const geo=new T.BufferGeometry();
  for(let name in data)geo.setAttribute(name,new T.Float32BufferAttribute(data[name],name==='uv'?2:3));
  let mesh=new T.Mesh(geo,mat);mesh.name=mat.name;root.add(mesh);
 }
}
