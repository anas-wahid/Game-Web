import * as T from 'three';

// All fitting positions are in metres relative to the basement slab.
export function addBoilers(group,block){
 const {PI,sin,cos}=Math,tau=2*PI,V=(...p)=>new T.Vector3(...p);
 const loader=new T.TextureLoader(),batches=new Map();
 function tile(file,color=true){
  const t=loader.load('assets/'+file+'.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(color)t.colorSpace=T.SRGBColorSpace;
  return t;
 }
 const corrosion=tile('rusty_metal_04_Diffuse'),pits=tile('concrete_layers_02_nor_gl',false);
 function finish(name,map,roughness,metalness,bump=0){
  const m=new T.MeshStandardMaterial({name,map,roughness,metalness,vertexColors:true});
  if(bump){m.normalMap=pits;m.normalScale.setScalar(bump);}
  batches.set(m,{position:[],normal:[],color:[],uv:[],index:[]});
  return m;
 }
 const steel=finish('Boiler plate',corrosion,.69,.24,.24);
 const stone=finish('Boiler foundations',tile('concrete_layers_02_Diffuse'),.94,0,.68);
 const cast=finish('Cast fittings',null,.51,.36);
 const trim=finish('Gauge vitreous enamel',null,.29,.07);
 const brass=0xc89b5e,oxide=0xa55b36,iron=0x554e48,ash=0x292826,voidColor=0x090a0a;
 const white=0xeee6cc,silver=0xb8b7ae,red=0xb6361c,copper=0xaf7952;
 const up=V(0,1,0),face=new T.Quaternion().setFromAxisAngle(up,-PI/2);
 function put(g,m,col,center,q,span=1,rise=1){
  const b=batches.get(m),base=b.position.length/3,c=new T.Color(col);
  const {position:p,normal:n,uv}=g.attributes;
  if(q)g.applyQuaternion(q);
  g.translate(center.x,center.y,center.z);
  for(let k=0;k<p.count;k++){
   const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
   const occlusion=(.51+.49*T.MathUtils.smoothstep(y,0,.49))*(1-.24*T.MathUtils.smoothstep(x,5.31,5.8));
   const tone=occlusion*(m===steel?1.55:1);
   b.position.push(x,y,z);b.normal.push(n.getX(k),n.getY(k),n.getZ(k));
   b.uv.push(uv.getX(k)*span+center.z*.16,uv.getY(k)*rise+center.y*.71);
   b.color.push(c.r*tone,c.g*tone,c.b*tone);
  }
  if(g.index)for(const i of g.index.array)b.index.push(base+i);
  else for(let i=0;i<p.count;i++)b.index.push(base+i);
 }
 function box(x,y,z,w,h,d,m,col,angle=0){
  const q=angle?new T.Quaternion().setFromAxisAngle(V(1,0,0),angle):null;
  put(new T.BoxGeometry(w,h,d),m,col,V(x,y,z),q,Math.max(d,w)*.68,h*.68);
 }
 function pipe(a,b,r,m,col,sides=10,r2=r,open=false){
  const axis=b.clone().sub(a),len=axis.length();
  const q=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
  put(new T.CylinderGeometry(r2,r,len,sides,1,open),m,col,a.clone().lerp(b,.5),q,tau*r*.56,len*.56);
 }
 function ring(x,y,z,radius,tube,m,col,segments=24){
  put(new T.TorusGeometry(radius,tube,6,segments),m,col,V(x,y,z),face,4,1);
 }
 function disc(x,y,z,r,len,m,col,sides=20){
  pipe(V(x,y,z),V(x+len,y,z),r,m,col,sides);
 }
 function bend(points,r,m,col,n=8){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  put(new T.TubeGeometry(path,points.length*3,r,n,false),m,col,V(),null,path.getLength()*.65,tau*r);
 }
 function bolts(x,y,z,R,count,r){
  for(let i=0;i<count;i++){
   const a=tau*(i+.5)/count;
   disc(x,y+R*cos(a),z+R*sin(a),r,r*1.18,cast,i%4?iron:oxide,6);
  }
 }
 function wheel(x,y,z,r,col=red){
  disc(x-.036,y,z,r*.24,.098,cast,iron,12);
  disc(x-.051,y,z,r*.16,.022,cast,brass,6);
  for(let k=0;k<5;k++){
   const a=tau*k/5+.15;
   pipe(V(x,y,z),V(x,y+r*sin(a),z+r*cos(a)),r*.058,cast,col,6,r*.04,true);
  }
  ring(x,y,z,r,r*.083,cast,col);
 }
 function dial(x,y,z,r,angle){
  disc(x,y,z,r,.095,cast,ash,24);
  disc(x-.006,y,z,r*.92,.007,trim,white,24);
  ring(x-.007,y,z,r*.94,.009,cast,brass);
  for(let i=0;i<=20;i++){
   const a=-2.33+i*.233;
   const at=t=>V(x-.011,y+cos(a)*t*r,z+sin(a)*t*r);
   pipe(at(i%5?.75:.61),at(.84),i%5?.0014:.003,trim,i<17?ash:red,4,.002,true);
  }
  pipe(V(x-.014,y,z),V(x-.014,y+r*.72*cos(angle),z+r*.72*sin(angle)),.006,trim,red,5,.001);
  disc(x-.019,y,z,.012,.012,cast,ash,8);
 }
 function valve(x,y,z,r=.165){
  const p=t=>V(x,y+t,z);
  pipe(p(-.15),p(0),.107,steel,silver,12,.152);
  pipe(p(0),p(.15),.152,steel,silver,12,.107);
  for(let t of [-.183,.145])pipe(p(t),p(t+.038),.132,cast,iron,12);
  disc(x-.296,y,z,.024,.2,cast,brass,8);
  disc(x-.215,y,z,.074,.143,steel,silver,10);
  wheel(x-.292,y,z,r);
 }
 // Twin fire-tube shells. Both furnace doors and the fittings face the aisle.
 function furnace(z,id,tint){
  const y=1.695;
  block(4.23,z,2.94,2.89);
  box(4.41,.116,z,2.63,.232,2.59,stone,0xa3a39b);
  for(let x of [3.55,5.32]){
   box(x,.37,z,.293,.30,1.81,steel,silver);
   box(x,.259,z,.364,.058,2.23,cast,iron);
   for(let s of [-1,1]){
    box(x,.69,z+s*.725,.29,.42,.69,steel,0xbfc4bf,s*.69);
    pipe(V(x,.276,z+s*1.018),V(x,.346,z+s*1.018),.046,cast,iron,6);
   }
  }
  disc(3.298,y,z,1.162,2.364,steel,tint,40);
  for(let x of [3.32,3.413,4.81,5.564])disc(x,y,z,1.19,.067,steel,0xbcb0a0,40);
  disc(3.247,y,z,1.19,.068,cast,iron,40);
  disc(3.23,y,z,1.144,.03,steel,silver,40);
  disc(3.195,y,z,.988,.068,steel,tint,40);
  ring(3.211,y,z,1.01,.022,cast,iron,40);
  bolts(3.194,y,z,1.084,24,.033);
  // Access hatch, hinge pins and weighted latch.
  const cy=y-.234;
  disc(3.088,cy,z,.6,.135,cast,ash,32);
  disc(3.075,cy,z,.555,.057,steel,0xc29d7c,32);
  ring(3.06,cy,z,.52,.025,cast,iron,32);
  bolts(3.034,cy,z,.453,14,.032);
  for(let s of [-1,1]){
   box(3.099,cy+.299*s,z-.536,.171,.079,.36,cast,iron);
   pipe(V(3.039,cy+.299*s-.092,z-.62),V(3.039,cy+.299*s+.092,z-.62),.048,cast,oxide,10);
  }
  box(3.049,cy,z+.545,.095,.16,.37,cast,iron);
  pipe(V(3,cy+.04,z+.61),V(2.968,cy-.37,z+.69),.021,cast,silver,8);
  disc(2.97,cy,z+.61,.038,.064,cast,brass,6);
  disc(3.023,cy,z,.233,.057,cast,iron);
  disc(3.013,cy,z,.185,.014,trim,voidColor);
  for(let i=-2;i<=2;i++){
   const l=Math.sqrt(.185**2-(i*.063)**2);
   box(3.006,cy+i*.063,z,.03,.022,2*l,cast,iron);
  }
  // Direct-reading manometer with an old brass siphon line.
  const gz=z+.292;
  bend([[3.185,2.072,gz],[3.058,2.093,gz],[3.056,2.19,gz],[3.056,2.305,gz]],.018,cast,brass);
  dial(3.012,2.331,gz,.163,id===1?-1.3:.54);
  // Punched Roman identifiers on enamel plates.
  box(3.157,2.353,z-.249,.084,.24,.393,cast,ash);
  box(3.112,2.353,z-.249,.013,.209,.363,trim,0xc6b996);
  for(let j=0;j<id;j++){
   const zz=z-.249+(j-(id-1)/2)*.078;
   box(3.101,2.354,zz,.012,.134,.023,cast,ash);
   for(let s of [-1,1])box(3.1,2.354+s*.067,zz,.012,.014,.057,cast,ash);
  }
  for(let s of [-1,1])disc(3.098,2.353,z-.249+s*.15,.012,.012,cast,oxide,6);
  // Sight glass and shut-off cocks, on the curved outer edge of the head.
  const sz=z-.888;
  for(let h of [1.34,2.056]){
   disc(2.936,h,sz,.055,.33,cast,brass,8);
   wheel(2.932,h,sz,.084);
  }
  for(let d of [-.052,.052])pipe(V(3.06,1.345,sz+d),V(3.06,2.05,sz+d),.008,cast,silver,5);
  pipe(V(3.06,1.34,sz),V(3.06,2.05,sz),.029,trim,0xb3ba9d);
  pipe(V(3.06,1.34,sz),V(3.06,1.735,sz),.03,trim,0x295348);
  // Insulated stack and the riser to the long steam header.
  pipe(V(5.109,2.71,z),V(5.109,4.54,z),.337,steel,0xc5bfb0,24);
  for(let h of [2.886,3.073,4.034,4.48])
   pipe(V(5.109,h-.035,z),V(5.109,h+.037,z),.381,cast,iron,24);
  bend([[3.986,2.77,z],[3.986,3.202,z],[3.927,3.43,z],[3.777,3.496,z],[3.44,3.496,z],[2.938,3.496,z]],.122,steel,silver,12);
  disc(3.348,3.496,z,.177,.082,cast,iron,16);
  bolts(3.315,3.496,z,.149,8,.019);
  // Condensate return.
  const vz=z+1.306;
  bend([[3.202,.216,vz],[3.202,1.66,vz],[3.245,1.816,vz],[3.472,1.844,vz],[3.874,1.844,vz],[3.977,1.83,vz-.244]],.069,steel,0xc7bcaa);
  valve(3.202,1.395,vz,.19);
  for(let h of [.35,.573,1.05])pipe(V(3.202,h,vz),V(3.202,h+.044,vz),.094,cast,iron);
  block(3.702,vz+.036,1.872,.41);
 }
 furnace(-4.22,1,0x95b8b3);
 furnace(3.808,2,0xc6aa8d);

 // Condensate manifold, expansion elbows and loose electrical leads between boilers.
 block(4.27,-.17,3.02,3.1);
 for(let z of [-1.61,-.68,.25,1.18]){
  const x=3.17;
  bend([[x,.19,z],[x,2.24,z],[x,2.56,z],[x+.26,2.76,z],[4.12,2.76,z],[4.52,2.76,z]],.079,steel,0xc5c4bc);
  valve(x,z>0?1.68:1.232,z);
  for(let h of [.402,2.216])pipe(V(x,h,z),V(x,h+.066,z),.112,cast,iron);
 }
 for(let z of [-1.85,1.41]){
  box(4.54,1.407,z,.106,2.81,.11,steel,silver);
  box(4.54,.082,z,.48,.164,.428,stone,silver);
 }
 pipe(V(4.52,2.76,-1.94),V(4.52,2.76,1.55),.178,steel,white,16);
 for(let z of [-1.941,1.504])pipe(V(4.52,2.76,z),V(4.52,2.76,z+.057),.21,cast,iron,16);
 bend([[4.52,2.76,1.4],[4.52,3.36,1.4],[4.334,3.496,1.4],[3.7,3.496,1.4],[2.94,3.496,1.4]],.101,steel,silver,12);
 for(let i=0;i<3;i++){
  const x=3.731+i*.058;
  bend([[x,4.535,-2.24],[x,3.338,-1],[x,3.05,.41],[x,3.355,1.89],[x,4.535,2.431]],.015,cast,ash,5);
 }
 // Vertical accumulator at the blind end of the gallery.
 const tx=4.384,tz=7.691;
 block(4.26,tz,2.843,2.614);
 box(tx,.135,tz,2.346,.27,2.346,stone,silver);
 const profile=[[0,.27],[.876,.27],[.953,.38],[.953,3.131],[.92,3.28],[.784,3.418],[.494,3.542],[.131,3.61],[0,3.61]];
 put(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32),steel,0x92afa3,V(tx,0,tz),null,3,1.63);
 for(let h of [.294,.741,2.441,3.052]){
  pipe(V(tx,h,tz),V(tx,h+.085,tz),.981,cast,iron,32);
  for(let j=0;j<12;j++){
   const a=j*.257+.075;
   pipe(V(tx-.969*sin(a),h+.042,tz+.969*cos(a)),V(tx-.999*sin(a),h+.042,tz+.999*cos(a)),.022,cast,oxide,6);
  }
 }
 disc(3.312,1.593,tz,.436,.331,steel,silver,24);
 disc(3.279,1.593,tz,.484,.046,cast,iron,24);
 disc(3.241,1.593,tz,.351,.058,steel,silver,24);
 bolts(3.244,1.593,tz,.411,16,.032);
 disc(2.988,1.593,tz,.053,.31,cast,brass,10);
 wheel(3.01,1.593,tz,.286);
 pipe(V(tx,3.58,tz),V(tx,4.54,tz),.131,steel,white,16);
 pipe(V(tx,3.711,tz),V(tx,3.805,tz),.178,cast,iron,16);
 // Ceiling hangers and the continuous flow and return lines.
 for(let [x,y,r,c] of [[2.937,3.496,.146,white],[3.202,.221,.098,silver],[5.624,1.95,.155,0x839898]]){
  pipe(V(x,y,-6.61),V(x,y,9.7),r,steel,c,14);
  for(let z of [-6.48,-2.168,1.86,5.982,9.48]){
   pipe(V(x,y,z),V(x,y,z+.093),r+.041,cast,iron,16);
   if(y>3)for(let d of [-1,1]){
    box(x+d*(r+.02),3.962,z+.046,.022,1.145,.052,cast,iron);
    box(x+d*(r+.02),4.486,z+.046,.111,.091,.167,steel,silver);
   }
   if(y<1)box(x,.055,z+.046,.297,.11,.344,stone,silver);
  }
 }
 block(3.202,1.545,.28,16.31);
 block(5.624,1.545,.31,16.31);
 for(const [m,data] of batches){
  const g=new T.BufferGeometry();
  for(const k of ['position','normal','color','uv'])g.setAttribute(k,new T.Float32BufferAttribute(data[k],k==='uv'?2:3));
  g.setIndex(data.index);
  const mesh=new T.Mesh(g,m);mesh.name=m.name;group.add(mesh);
 }
}
