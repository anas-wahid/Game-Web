import * as T from 'three';

// Retired rooftop extract plant. Build in metres relative to the roof membrane.
export function addPlant(group,block){
 const pi=Math.PI, tau=pi*2, V=(...xyz)=>new T.Vector3(...xyz), up=V(0,1,0);
 let seed=503;
 const r=(a,b)=>a+(b-a)*((seed=Math.imul(seed,16807)>>>0)/4294967296);
 const loader=new T.TextureLoader(),batches=new Map();
 function tile(t){
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=3;return t;
 }
 function coat(name,map,roughness,metalness,bumpy=false){
  const m=new T.MeshStandardMaterial({name,vertexColors:true,roughness,metalness});
  if(map){m.map=map;map.colorSpace=T.SRGBColorSpace;}
  if(bumpy){m.normalMap=grain;m.normalScale.set(.2,.2);}
  batches.set(m,{position:[],normal:[],uv:[],color:[],index:[]});
  return m;
 }
 const grain=tile(loader.load('assets/concrete_layers_02_nor_gl.jpg'));
 const patina=tile(loader.load('assets/rusty_metal_04_Diffuse.jpg'));
 const iron=coat('Oxidised angle iron',patina,.74,.32,true);
 const cast=coat('Plant concrete pads',tile(loader.load('assets/concrete_layers_02_Diffuse.jpg')),.88,0,true);
 const wire=coat('Wire, fasteners and louvres',null,.6,.41);
 const rubber=coat('Gaskets and fan housings',null,.88,0);
 // The ends of the sheet-metal panels have lost most of their enamel.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const pen=canvas.getContext('2d',{willReadFrequently:true}),small=document.createElement('canvas');
 pen.fillStyle='#acacac';pen.fillRect(0,0,512,512);
 for(const s of [8,25,76,240,512]){
  small.width=small.height=s;
  const x=small.getContext('2d'),noise=x.createImageData(s,s);
  for(let i=0;i<noise.data.length;i+=4){
   noise.data[i]=noise.data[i+1]=noise.data[i+2]=r(0,255);noise.data[i+3]=255;
  }
  x.putImageData(noise,0,0);pen.globalAlpha=.22;pen.drawImage(small,0,0,512,512);
 }
 const pixels=pen.getImageData(0,0,512,512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const i=4*(x+y*512),d=Math.min(x,y,511-x,511-y),f=pixels.data[i];
  const q=f-Math.exp(-d/8)*44;
  const red=q<100?96:q<114?158:q<121?186:Math.min(248,f*1.43);
  pixels.data[i]=red; pixels.data[i+1]=red*(q<114?.55:q<121?.78:.99);pixels.data[i+2]=red*(q<114?.29:q<121?.56:.96);
 }
 pen.putImageData(pixels,0,0);
 for(let i=0;i<470;i++){
  const x=r(0,512),y=r(0,470);
  pen.globalAlpha=r(.05,.34);pen.fillStyle=i%4?'#592505':'#fffbeb';
  pen.fillRect(x,y,r(.28,1.95),r(4,86));
  pen.fillRect(x-1,y,r(2,4),r(1,4));
 }
 const enamel=coat('Weathered enamel',tile(new T.CanvasTexture(canvas)),.65,.13,true);
 const print=document.createElement('canvas');print.width=512;print.height=512;
 const ink=print.getContext('2d');
 for(const [i,text,base,col] of [[0,'EXTRACT   04','#263f40','#ddd6b1'],[1,'DANGER','#993818','#faf3da'],[2,'480  VOLTS','#dbd1ac','#282821'],[3,'FAN   /   B','#cab683','#393629']]){
  ink.fillStyle=base;ink.fillRect(0,128*i,512,128);
  ink.strokeStyle=ink.fillStyle=col;ink.lineWidth=4;ink.strokeRect(10,10+128*i,492,108);
  ink.font='bold 84px Arial';ink.textAlign='center';ink.fillText(text,256,93+128*i,454);
  for(let x of [25,487]){ink.beginPath();ink.arc(x,128*i+64,6,0,tau);ink.fill();}
 }
 for(let i=0;i<10000;i++){
  ink.globalAlpha=r(.1,.46);ink.fillStyle=i%2?'#6c4c36':'#ddd4be';
  ink.fillRect(r(0,512),r(0,512),r(.6,5),r(.8,4));
 }
 const label=coat('Plant nameplates',new T.CanvasTexture(print),.78,.1);
 const ivory=0xd7d4be,silver=0xafb4b1,rust=0xaf693c,coal=0x1e2021,teal=0x4a726e;
 const rotate=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
 function add(g,pos,m,col,rot=null){
  if(rot)g.applyQuaternion(rot);
  g.translate(pos.x,pos.y,pos.z);
  const b=batches.get(m),n=b.position.length/3,c=new T.Color(col);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const f=.63+.37*T.MathUtils.smoothstep(p.getY(i),0,.32);
   b.color.push(c.r*f,c.g*f,c.b*f);
  }
  for(const k of ['position','normal','uv'])for(let v of g.attributes[k].array)b[k].push(v);
  if(g.index)for(let i of g.index.array)b.index.push(n+i);
  else for(let i=0;i<p.count;i++)b.index.push(n+i);
  g.dispose();
 }
 function box(x,y,z,w,h,d,m,c,rot){
  const g=new T.BoxGeometry(w,h,d);
  if(m===cast||m===iron){
   const uv=g.attributes.uv,p=g.attributes.position,n=g.attributes.normal;
   for(let i=0;i<p.count;i++){
    const u=Math.abs(n.getX(i))>.6?p.getZ(i)+z:p.getX(i)+x;
    uv.setXY(i,u*.68,(Math.abs(n.getY(i))>.6?p.getZ(i)+z:p.getY(i)+y)*.68);
   }
  }
  add(g,V(x,y,z),m,c,rot);
 }
 function pipe(a,b,rad,m,col,count=8,r2=rad,open=false){
  const dir=b.clone().sub(a);
  add(new T.CylinderGeometry(r2,rad,dir.length(),count,1,open),a.clone().lerp(b,.5),m,col,
      new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
 }
 function plaque(x,y,z,w,row){
  const g=new T.PlaneGeometry(w,w*.25),uv=g.attributes.uv;
  for(let i=0;i<4;i++)uv.setY(i,1-.25*(row+1)+.006+uv.getY(i)*.238);
  add(g,V(x,y,z),label,0xffffff,rotate(0,pi/2,0));
 }
 function trunk(points,radius,m,col){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  add(new T.TubeGeometry(path,points.length*3,radius,6,false),V(0,0,0),m,col);
 }
 // Twin belt-driven exhaust fans. A raised radial cage leaves the blades visible.
 function fan(z){
  const y=1.05;
  const disk=(x,t,R,m,c,seg=32)=>pipe(V(x,y,z),V(x+t,y,z),R,m,c,seg);
  disk(-3.329,.04,.517,iron,0xbeb3a5);
  disk(-3.285,.01,.47,rubber,0x161817);
  for(let j=0;j<7;j++){
   const a=j*tau/7+.07;
   // Broad swept blades pitched toward the motor hub.
   const blade=new T.Shape();
   blade.moveTo(.046,-.041);blade.lineTo(.37,-.112);
   blade.quadraticCurveTo(.432,-.024,.414,.09);
   blade.lineTo(.132,.064);blade.closePath();
   let g=new T.ExtrudeGeometry(blade,{depth:.006,bevelEnabled:false,curveSegments:4});
   g.rotateX(-.34);g.rotateZ(a);g.rotateY(pi/2);
   add(g,V(-3.231,y,z),wire,j===5?0x5d4637:0x54544d);
  }
  disk(-3.27,.09,.103,iron,0xb5a58d,16);
  disk(-3.18,.02,.059,wire,0x625446,12);
  for(let i=0;i<12;i++){
   const a=i*tau/12;
   const point=(x,s)=>V(x,y+s*Math.cos(a),z+s*Math.sin(a));
   pipe(point(-3.291,.484),point(-3.151,.451),.009,wire,0x423831,5,.009,true);
   pipe(point(-3.151,.451),point(-3.121,.029),.007,wire,0x554c40,5,.007,true);
   pipe(point(-3.295,.495),point(-3.272,.495),.014,wire,silver,6);
  }
  for(let i=0;i<10;i++){
   const radius=.068+i*.0425;
   add(new T.TorusGeometry(radius,.0058,3,32),V(-3.108-.075*radius,y,z),wire,
    i===9?0x78604b:0x403a34,rotate(0,pi/2,0));
  }
 }
 for(const z of [-4.17,-2.63,-1.13]){
  box(-4.21,.079,z,2.09,.158,.242,cast,0xc0bbae);
  box(-4.21,.168,z,2.02,.026,.19,rubber,coal);
 }
 for(let x of [-5.033,-3.387])box(x,.248,-2.65,.12,.143,3.48,iron,0xb49f8e);
 box(-4.21,1.038,-2.65,1.733,1.45,3.36,rubber,0x302d29);
 for(const z of [-4.34,-.96]){
  box(-4.21,1.037,z,1.742,1.426,.034,enamel,ivory);
  if(z< -2){
   box(-4.21,1.074,z-.029,1.55,1.11,.044,rubber,coal);
   for(let i=0;i<17;i++)box(-4.21,.564+i*.064,z-.078,1.535,.014,.083,enamel,0xadada0,rotate(.49,0,0));
   for(let x of [-4.71,-4.21,-3.71])box(x,1.08,z-.116,.028,1.118,.024,iron,0xb4a090);
  }
 }
 for(const [z,w] of [[-3.722,1.18],[-2.516,1.18],[-1.438,.922]]){
  box(-3.338,1.04,z,.028,1.414,w,enamel,ivory);
  box(-5.082,1.04,z,.036,1.406,w,enamel,silver);
  box(-4.21,1.785,z,1.811,.062,w+.012,enamel,0xb7b3a5);
  for(let dz of [-1,1])for(let y of [.393,1.681]){
   const u=z+dz*(w/2-.046);
   pipe(V(-3.33,y,u),V(-3.307,y,u),.018,wire,0x63523a,6);
  }
 }
 box(-3.314,1.747,-2.65,.056,.079,3.501,enamel,teal);
 box(-3.321,.352,-2.65,.065,.094,3.485,iron,0x91867a);
 for(const z of [-4.343,-3.125,-1.917,-.95])box(-4.21,1.821,z,1.805,.04,.032,iron,0xc7b5a7);
 fan(-3.722);fan(-2.516);
 plaque(-3.321,1.541,-1.438,.649,0);
 for(let i=0;i<5;i++)box(-3.311,.516+.05*i,-1.434,.05,.024,.675,wire,0x58564c,rotate(0,0,-.22));
 box(-3.253,1.059,-1.495,.212,.58,.482,iron,0xc0bab1);
 box(-3.131,1.059,-1.495,.036,.572,.486,enamel,teal);
 plaque(-3.109,1.196,-1.495,.343,1);plaque(-3.109,1.105,-1.495,.34,2);
 box(-3.079,.942,-1.496,.076,.103,.126,rubber,coal);
 box(-3.027,.942,-1.496,.032,.046,.191,wire,0xab3724,rotate(-.76,0,0));
 for(let z of [-1.57,-1.405]){
  pipe(V(-3.232,.769,z),V(-3.232,.702,z),.037,iron,silver);
  trunk([[-3.232,.74,z],[-3.233,.51,z],[-3.20,.275,z+.035],[-3.147,.212,z+.168],[-3.147,.189,z+.53],[-3.243,.189,.84],[-3.50,.196,1.38],[-3.58,.101,1.509]],.018,rubber,coal);
 }
 block(-4.125,-2.661,2.22,3.478);
 // Rolled galvanised elbow and crimped hems at each joint.
 function elbow(x,R){
  const y=1.035,z=.372,curve=.637;
  const p=a=>V(x,y-curve+curve*Math.cos(a),z+curve*Math.sin(a));
  const flange=(v,dir)=>{
   pipe(v.clone().addScaledVector(dir,-.018),v.clone().addScaledVector(dir,.018),R+.029,iron,0xc6c1ae,24);
   pipe(v.clone().addScaledVector(dir,-.006),v.clone().addScaledVector(dir,.006),R+.033,wire,0x76756b,24);
  };
  const begin=V(x,y,-.967),Z=V(0,0,1);
  box(x,y,-.923,2*R+.144,2*R+.144,.067,iron,0xccbeaa);
  pipe(begin,p(0),R,enamel,silver,24);
  for(let t of [-.858,-.283,z])flange(V(x,y,t),Z);
  for(let i=0;i<5;i++){
   const a=i*pi/10,b=(i+1)*pi/10;
   const bend=new T.TorusGeometry(curve,R,24,3,b-a);
   // Local torus x,y become world y,z.
   bend.rotateZ(a);bend.rotateX(pi/2);bend.rotateZ(pi/2);
   add(bend,V(x,y-curve,z),enamel,i%2?0xc7c6ba:0xb9b8ad);
   flange(p(b),V(0,-Math.sin(b),Math.cos(b)));
  }
  pipe(p(pi/2),V(x,.137,z+curve),R,enamel,silver,24);
  box(x,.106,z+curve,2*R+.21,.212,2*R+.21,cast,0xada697);
  box(x,.223,z+curve,2*R+.178,.036,2*R+.178,iron,0xb8a190);
  flange(V(x,.26,z+curve),up);
 }
 elbow(-4.62,.349);elbow(-3.79,.286);
 block(-4.305,.277,1.904,2.484);
 for(let z of [-.615,.14,.84]){
  box(-3.99,.069,z,1.932,.138,.135,cast,0xb8ada3);
  box(-3.99,.149,z,1.912,.024,.095,iron,0xb6a99b);
  if(z<0)for(let x of [-4.62,-3.79]){
   box(x,.414,z,.084,.53,.093,iron,0xb4af98);
   box(x,.677,z,.338,.037,.119,iron,0x938c78);
  }
 }
 // Cowl vents, flashing plates, seams and paired metal retaining straps.
 function vent(x,z,R,height){
  let d=2*R+.238;
  box(x,.067,z,d,.134,d,cast,0x959086);
  box(x,.139,z,d-.05,.03,d-.05,iron,0xc9c0b6);
  const section=(a,b,f,g,m,c)=>pipe(V(x,a,z),V(x,b,z),R*f,m,c,20,R*g);
  section(.142,.32,1.25,1,iron,0xbab1a8);
  section(.296,height,1,1,enamel,silver);
  for(let y of [.33,height*.55,height-.031])section(y-.023,y+.023,1.075,1.075,iron,0xaca195);
  section(height,height+R*.76,.91,.91,rubber,coal);
  for(let i=0;i<8;i++){
   let angle=i*pi/4,u=x+1.05*R*Math.cos(angle),v=z+1.05*R*Math.sin(angle);
   pipe(V(u,height-.078,v),V(u,height+R*.8,v),.011,wire,rust,5);
  }
  section(height+.69*R,height+.82*R,1.51,1.51,iron,0xc3baa1);
  section(height+.82*R,height+1.41*R,1.51,.13,enamel,ivory);
  block(x,z,d,d);
 }
 vent(-4.296,3.05,.576,.77);
 vent(5.398,-4.32,.154,1.495);
 vent(5.398,-3.45,.124,1.054);
 for(const [material,data] of batches){
  const g=new T.BufferGeometry();
  for(let key of ['position','normal','color','uv'])g.setAttribute(key,new T.Float32BufferAttribute(data[key],key==='uv'?2:3));
  g.setIndex(data.index);
  const mesh=new T.Mesh(g,material);mesh.name=material.name;group.add(mesh);
 }
}
