import * as T from 'three';
import {signMap} from './stairs.js';

// Keep the west wing in separate batches so it can be culled independently.
export function addWest(group,block,level){
 const PI=Math.PI,V=(...v)=>new T.Vector3(...v),up=V(0,1,0);
 const north=PI,west=-PI/2,east=PI/2;
 let seed=18261+level*219;
 const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const range=(l,h)=>l+(h-l)*R();
 const loader=new T.TextureLoader();
 const batches=new Map();
 function map(name,srgb=true){
  const t=loader.load('assets/'+name+'.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(srgb)t.colorSpace=T.SRGBColorSpace;return t;
 }
 function mat(name,file,size,roughness=.87,metalness=0,bump=null){
  const m=new T.MeshStandardMaterial({name,vertexColors:true,roughness,metalness});
  if(file)m.map=map(file);
  if(bump){m.normalMap=map(bump,false);m.normalScale.setScalar(.61);}
  batches.set(m,{size,position:[],normal:[],uv:[],color:[],index:[]});return m;
 }
 const steel=mat('Distressed iron','rusty_metal_04_Diffuse',1.25,.58,.4);
 const wood=mat('Aged oak','shelter/rough_wood',1.42,.81,0,'shelter/rough_wood_n');
 const paint=mat('Chipped paint','concrete_layers_02_Diffuse',1.36,.68,.14,'concrete_layers_02_nor_gl');
 const vinyl=mat('Upholstery','shelter/leather_white',.97,.72,0,'shelter/leather_white_n');
 const cement=mat('Cement','damaged_concrete_floor_03_Diffuse',2.35,.91,0,'damaged_concrete_floor_03_nor_gl');
 const bare=mat('Bakelite',null,1,.51,.06);
 const unit=new T.BoxGeometry(),round=new Map();
 const rot=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
 const iron=0x89827b,ash=0x3e4243,rust=0xa15232,silver=0xd2d0bc,white=0xdbd5b8,black=0x191b1b,
 teal=0x417877,red=0xae432b,gold=0xe8ac49,oak=0xb38359;
 function place(g,m,c,p,scale,q){
  const b=batches.get(m),start=b.position.length/3,v=V(),n=V(),t=new T.Color(c);
  const {position,normal}=g.attributes;
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i).multiply(scale);n.fromBufferAttribute(normal,i);
   let u=Math.abs(n.x)>.7?v.z:v.x,w=Math.abs(n.y)>.7?-v.z:v.y;
   if(q){v.applyQuaternion(q);n.applyQuaternion(q);}
   v.add(p);
   b.position.push(v.x,v.y,v.z);b.normal.push(n.x,n.y,n.z);
   const f=.61+.39*T.MathUtils.smoothstep(v.y,0,.29);
   b.color.push(t.r*f,t.g*f,t.b*f);
   b.uv.push((u+.35*p.x+.51*p.z)/b.size,(w+p.y)/b.size);
  }
  for(let j=0;j<g.index.count;j++)b.index.push(start+g.index.getX(j));
 }
 const box=(m,c,x,y,z,w,h,d,q)=>place(unit,m,c,V(x,y,z),V(w,h,d),q);
 function pipe(m,c,a,b,r,n=8){
  const dir=b.clone().sub(a);
  if(!round.has(n))round.set(n,new T.CylinderGeometry(1,1,1,n));
  place(round.get(n),m,c,a.clone().lerp(b,.5),V(r,dir.length(),r),new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
 }
 const leg=(x,z,h,r=.033,c=iron)=>pipe(steel,c,V(x,0,z),V(x,h,z),r);
 const hoop=(m,c,x,y,z,r,t,q)=>place(new T.TorusGeometry(r,t,6,26),m,c,V(x,y,z),V(1,1,1),q);
 function panel(x,y,z,ry,w,label,sub,base='#274b4a',ink='#f4e5c3'){
  const m=new T.MeshStandardMaterial({map:signMap(label,sub,base,ink),roughness:.72});
  const mesh=new T.Mesh(new T.PlaneGeometry(w,w*352/896),m);
  mesh.name=label;mesh.position.set(x,y,z);mesh.rotation.y=ry;group.add(mesh);
 }
 const lightMat=new Map();
 function light(x,y,z,w,h,d,color,power){
  if(!lightMat.has(color))lightMat.set(color,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)}));
  const m=new T.Mesh(unit,lightMat.get(color));m.scale.set(w,h,d);m.position.set(x,y,z);
  m.userData.noBake=true;group.add(m);
 }
 function pallet(x,y,z){
  for(let i of [-1,0,1])box(wood,oak,x+i*.48,y+.082,z,.102,.125,1.04);
  for(let i=0;i<6;i++)box(wood,0xd2ae7b,x,y+.151,z-.44+i*.178,1.13,.044,.141);
 }
 function crate(x,z,h=.83){
  pallet(x,0,z);block(x,z,1.15,1.12);
  box(wood,0x93755b,x,.18+h/2,z,1.02,h,1.01);
  for(let s of [-1,1]){
   for(let k of [-1,1])box(wood,0xd3b27e,x+s*.48,.18+h/2,z+k*.527,.107,h,.064);
   for(let dy of [.23,.13+h]){
    box(wood,0xbd9268,x+s*.533,dy,z,.052,.096,1.06);
    box(wood,0xb68c65,x,dy,z+s*.526,.89,.096,.067);
   }
   box(steel,iron,x+s*.273,.19+h,z,.037,.017,1.05);
  }
 }
 function drum(x,z,c){
  pipe(paint,c,V(x,0,z),V(x,.916,z),.307,20);
  for(let y of [.014,.296,.627,.912])pipe(steel,iron,V(x,y-.013,z),V(x,y+.013,z),.322,20);
  pipe(steel,ash,V(x+.18,.921,z),V(x+.18,.947,z),.045);
  block(x,z,.62,.62);
 }
 function fence(x0,x1,z,h=2.15){
  const n=Math.ceil((x1-x0)/1.78);
  for(let j=0;j<=n;j++)leg(x0+(x1-x0)*j/n,z,h,.047);
  for(let y of [.13,h])pipe(steel,iron,V(x0,y,z),V(x1,y,z),.029);
  for(let x=x0;x<x1;x+=.151)leg(x,z,h,.012);
  block((x0+x1)/2,z,x1-x0,.087);
 }
 function drops(x,z,top,amount){
  for(let i=0;i<amount;i++){
   const px=x+range(-.64,.64),pz=z+range(-.35,.35),c=[teal,red,ash,gold][i%4];
   pipe(bare,c,V(px,top,pz),V(px,top+.138,pz),.045,10);
   pipe(bare,0xb1b0a2,V(px,top+.138,pz),V(px,top+.141,pz),.043,10);
   if(i%2)box(bare,white,px,top+.007,pz+.15,.13,.011,.087,rot(0,i));
  }
 }
 function fluorescent(x,z,height,on=true){
  for(let s of [-1,1]){
   pipe(steel,ash,V(x+s*.616,height,z),V(x+s*.616,4.56,z),.009,5);
   box(steel,iron,x,height-.06,z+s*.139,1.68,.126,.019);
   if(on)light(x,height-.072,z+s*.065,1.51,.035,.041,0xc8ece6,2.28);
   else box(bare,0x918e80,x,height-.072,z+s*.065,1.51,.035,.041);
  }
  box(paint,0xdbd1ae,x,height,z,1.68,.086,.28);
 }
 function shell(){
  const color=['#743d26','#244c52','#792827'][level];
  for(let [z,w] of [[-9.5,2.61],[6.8,1.97]])panel(-6.439,3.69,z,west,w,'EAST','STAIRS    /    0'+(level+1),color);
  panel(-6.44,1.95,-5.25,west,2.18,['MESS  HALL','PRINT  SHOP','CINEMA'][level],
   ['STAFF  ONLY','MIND  THE  ROLLERS','LAST  SHOW   20.30'][level],color);
  panel(-5.941,3.68,6.8,east,2.44,'WEST   0'+(level+1),['MESS  HALL','PRESS  ROOM','CINEMA'][level],color);
  // Steel frame and paint bands, retaining a broad aisle into the wing.
  for(let x of [-15.31,-8.88])for(let z of [-12,-7,-2,3,8]){
   box(paint,[teal,red,gold][level],x,.87,z,.438,1.08,.438);
   box(steel,ash,x,1.442,z,.445,.051,.445);
   box(paint,white,x,1.505,z,.44,.055,.44);
   for(let dx of [-.178,.178])for(let dz of [-.178,.178])
    pipe(steel,rust,V(x+dx,.33,z+dz),V(x+dx,.39,z+dz),.03);
  }
  for(let x of [-17.24,-16.87,-7.54]){
   const y=x===-7.54?3.68:3.53;
   pipe(steel,x===-16.87?rust:iron,V(x,y,-14),V(x,y,10),.092,12);
   for(let z=-13.5;z<10;z+=2.5){
    pipe(steel,iron,V(x,y,z),V(x,y,z+.13),.132);
    pipe(steel,ash,V(x,y,z),V(x,4.55,z),.021);
   }
  }
  for(let z of [-10.5,-5.2,.54,5.43])fluorescent(-12.03,z,level===2?3.92:3.65,level<2&&z!==.54);
  for(let k=0;k<212;k++){
   const x=R()<.5?range(-17.94,-16.64):range(-7.49,-6.53),z=range(-13.88,9.84);
   const w=range(.018,.135);
   if(x>-7.51&&(Math.abs(z+9.5)<1.66||Math.abs(z-6.8)<1.09))continue;
   box(cement,k%3?0xb49a7a:0x763f2b,x,.018,z,w,.44*w,w*.89,rot(.14,range(-3,3),-.12));
  }
  // Time clock and a bank of open, louvred steel lockers at the entrance.
  for(let i=0;i<7;i++){
   const x=-13.56+i*.496;
   box(steel,iron,x,.97,-13.39,.493,1.93,.55);
   box(bare,black,x,1.02,-13.109,.445,1.754,.036);
   const a=(i===1||i===5)?-1.15:0;
   const f=(u,v=.0)=>[x-.215+u*Math.cos(a)+v*Math.sin(a),-13.075-u*Math.sin(a)+v*Math.cos(a)];
   const plate=(m,c,y,l,w,h,d,v)=>{
    const [x,z]=f(l,v);box(m,c,x,y,z,w,h,d,rot(0,a));
   };
   plate(paint,i%3===2?0x777e71:0x637571,1.011,.217,.434,1.74,.032,.0);
   for(let y of [.25,1.53])for(let k=0;k<5;k++)plate(steel,ash,y+k*.033,.216,.292,.017,.026,.021);
   plate(steel,silver,1.15,.385,.032,.144,.069,.033);
   plate(bare,white,1.77,.217,.152,.061,.009,.022);
   if(a!==0)for(let y of [.38,1.41])box(steel,iron,x,y,-13.36,.42,.042,.54);
  }
  block(-12.06,-13.19,3.51,1.09);
  for(let j=0;j<30;j++)box(bare,j%2?0x96866c:0xcdbe9e,range(-14.1,-10),.007+j*.00035,range(-12.68,-10.64),.242,.005,.318,rot(0,j));
 }

 function pendant(x,z,color){
  pipe(steel,ash,V(x,2.983,z),V(x,4.55,z),.014);
  pipe(steel,iron,V(x,2.888,z),V(x,3.065,z),.086);
  place(new T.CylinderGeometry(.077,.338,.223,16),steel,teal,V(x,2.84,z),V(1,1,1));
  hoop(steel,iron,x,2.73,z,.336,.018,rot(PI/2));
  light(x,2.712,z,.218,.058,.218,color,5);
 }
 function mess(){
  for(let x of [-14.09,-10.12])for(let z of [-4.49,.09,4.67])pendant(x,z,0xffaf4e);
  // Enamel-topped refectory tables and benches. One of the seats is gone.
  function table(x,z,i){
   const c=i%2?0xa36040:0x476661;
   for(let s of [-1,1]){
    for(let h of [-1,1]){
     leg(x+.835*s,z+h*.286,.771,.037,iron);
     pipe(steel,iron,V(x+.835*s,.155,z+.28*h),V(x+.835*s,.155,z+.82*h),.032);
     if(!(i===3&&h<0))leg(x+.835*s,z+.84*h,.438,.033);
    }
    if(!(i===3&&s<0)){
     box(wood,c,x,.447,z+.83*s,2.22,.07,.388);
     for(let j of [-1,1])box(steel,iron,x+j*.815,.486,z+s*.83,.061,.013,.076);
    }
   }
   box(steel,iron,x,.738,z,2.25,.086,.892);
   box(paint,0xddd4aa,x,.793,z,2.226,.038,.862);
   block(x,z,2.22,2.06);
   drops(x,z,.821,3+i%3);
   pipe(bare,white,V(x-.8,.82,z-.11),V(x-.8,.841,z-.11),.157,20);
   pipe(bare,0x796947,V(x-.8,.84,z-.11),V(x-.8,.846,z-.11),.13,20);
   box(bare,0x8b5744,x+.81,.82,z,.277,.021,.334,rot(0,-.17));
  }
  for(let [i,z] of [-4.49,.18,4.64].entries())table(-15.11,z,i);
  table(-9.02,4.56,3);
  table(-13.33,8.58,4);
  // Serving line, sneeze guard, hot pans, stacked trays and chipped tile facing.
  box(paint,0x78817b,-9.13,.51,-2.29,1.03,1.02,6.14);
  block(-9.13,-2.29,1.09,6.2);
  for(let i=0;i<24;i++)for(let j=0;j<4;j++)
   box(paint,i%6===2&&j===3?0x9d835f:0xabc4ab,-9.658,.17+j*.224,-5.2+i*.254,.031,.215,.245);
  box(steel,silver,-9.1,1.03,-2.29,1.24,.102,6.29);
  for(let z of [-5.21,-3.65,-2.1,-.55,.68])leg(-9.57,z,1.717,.032,silver);
  box(steel,silver,-9.21,1.74,-2.29,.91,.09,6.16);
  for(let z=-4.78;z<.34;z+=.68){
   box(steel,silver,-9.14,1.107,z,.74,.06,.636);
   box(bare,0x332f21,-9.14,1.141,z,.665,.012,.551);
  }
  for(let z of [-4.39,-3.59,-.38]){
   pipe(steel,iron,V(-9.17,1.15,z),V(-9.17,1.469,z),.211,18);
   pipe(steel,silver,V(-9.17,1.45,z),V(-9.17,1.486,z),.234,18);
   box(steel,ash,-9.17,1.52,z,.182,.065,.047);
  }
  for(let j=0;j<16;j++)box(bare,j%3?0xb2b3a4:teal,-9.16,1.1+.026*j,.43,.615,.025,.466,rot(0,range(-.06,.06)));
  // Long corrugated kitchen hatch and a pair of vending cabinets.
  box(steel,iron,-6.482,1.69,-1.22,.14,2.29,4.26);
  for(let j=0;j<29;j++)box(paint,0x777974,-6.58,.615+.075*j,-1.22,.046,.065,4.12);
  panel(-6.61,2.93,-1.22,west,1.79,'LUNCH','11.30   /   13.15','#993625');
  for(let j of [0,1]){
   const z=2.3+1.3*j;
   box(paint,j?red:teal,-7.12,1.05,z,1,2.1,1.2);
   box(steel,ash,-7.64,1.17,z,.048,1.25,.85);
   for(let r=0;r<4;r++)for(let k=0;k<5;k++){
    const zz=z-.311+k*.152,yy=.62+r*.29;
    if(R()<.77)pipe(bare,[red,teal,gold][k%3],V(-7.7,yy,zz),V(-7.7,yy+.15,zz),.052);
    box(steel,iron,-7.72,yy,zz,.17,.025,.15);
   }
   panel(-7.635,1.933,z,west,.713,j?'COLA':'COFFEE','25  ¢',j?'#994127':'#284748');
   box(bare,black,-7.633,.295,z,.08,.206,.54);
   block(-7.14,z,1.32,1.2);
  }
  crate(-16.85,-11.67);drum(-16.96,-10.58,teal);
  crate(-7.41,8.94,.69);
 }
 function press(){
  for(let x of [-14.09,-10.12])for(let z of [-4.4,.35])pendant(x,z,0xb6eff8);
  // Web-fed presses. The exposed paper loops over steel rollers between cast end plates.
  for(let [j,x,z] of [[0,-15.21,-4.4],[1,-8.79,-4.4],[2,-15.21,.35],[3,-8.79,.35]]){
   const c=j%2?0x486c65:0x577881;
   box(steel,iron,x,.137,z,3.18,.274,2.32);
   block(x,z,3.3,2.52);
   for(let s of [-1,1]){
    const xx=x+s*1.345;
    box(paint,c,xx,.779,z,.25,1.225,2.12);
    box(paint,c,xx,1.633,z-.269,.25,1.013,1.584);
    box(steel,ash,xx,2.133,z-.269,.276,.105,1.625);
    for(let k=0;k<8;k++)box(steel,ash,xx+s*.133,.45+k*.056,z-.468,.043,.024,.777);
    const cx=xx+s*.224;
    hoop(steel,gold,cx,1.24,z+.35,.349,.03,rot(0,east));
    for(let a=0;a<PI;a+=PI/4){
     const y=Math.cos(a)*.338,d=Math.sin(a)*.338;
     pipe(steel,iron,V(cx,1.24+y,z+.35+d),V(cx,1.24-y,z+.35-d),.021);
    }
    pipe(steel,ash,V(xx,1.24,z+.35),V(cx+s*.12,1.24,z+.35),.1,12);
   }
   for(let [dy,dz,r,c] of [[.72,.52,.412,0xded2ad],[1.45,-.41,.355,iron],[1.715,.082,.161,0x1e2221],[.623,-.47,.21,ash],[1.932,-.773,.112,silver]]){
    pipe(steel,iron,V(x-1.55,dy,z+dz),V(x+1.55,dy,z+dz),r*.28,10);
    pipe(c===0xded2ad?bare:steel,c,V(x-1.14,dy,z+dz),V(x+1.14,dy,z+dz),r,22);
   }
   box(bare,0xc6bca5,x,1.422,z+.397,2.016,.023,.913,rot(.722));
   box(paint,c,x,2.014,z-.864,2.65,.344,.16);
   panel(x,2.018,z-.956,PI,.772,'P  0'+(j+1),'EASTERN   PRESS');
   // Printed rule lines and gutters on the paper web.
   for(let k=0;k<8;k++){
    const offset=-.319+k*.082;
    for(let h=0;h<5;h++)box(bare,k===0?black:0x685c49,x-.774+h*.383,1.441-.661*offset,z+.403+.751*offset,.294,.006,k===0?.051:.023,rot(.722));
   }
   for(let side of [-1,1])for(let k=0;k<12;k++){
    const a=k*PI/6;
    pipe(steel,silver,V(x+side*1.465,1.46+.31*Math.sin(a),z-.41+.31*Math.cos(a)),
         V(x+side*1.513,1.46+.31*Math.sin(a),z-.41+.31*Math.cos(a)),.028,6);
   }
   for(let s of [-1,1])for(let k=0;k<3;k++)box(bare,[black,red,gold][k],x+s*1.35,1.111+k*.096,z+1.078,.059,.057,.067);
  }
  for(let [x,z] of [[-15.4,5.63],[-8.28,4.62],[-16.48,-11.12]]){
   pallet(x,0,z);block(x,z,1.26,1.23);
   for(let j=0;j<13;j++)box(bare,j%2?0xdad1b2:0xb8b6a2,x,.216+.071*j,z,1.044,.068,.926,rot(0,range(-.025,.025)));
   for(let s of [-1,1])box(steel,ash,x+s*.28,.641,z,.044,.947,.934);
  }
  for(let [x,z] of [[-16.49,8.44],[-14.16,8.7],[-8.29,8.63],[-7.22,-12.33]]){
   pipe(bare,0xc2ad89,V(x,0,z),V(x,1.92,z),.617,24);
   pipe(wood,0x875932,V(x,1.91,z),V(x,1.948,z),.124,12);
   pipe(bare,ash,V(x,1.948,z),V(x,1.95,z),.091,12);
   block(x,z,1.27,1.27);
  }
  for(let k=0;k<58;k++){
   box(bare,k%4?0xc7bfa9:0x978b71,range(-16.8,-7.1),.008+R()*.016,range(2.41,9.67),.305,.005,.441,rot(0,k));
  }
 }
 function cinema(){
  // A makeshift screening room with seats salvaged from the local picture house.
  box(steel,ash,-12.08,2.18,9.35,8.94,4.36,.162);
  box(vinyl,0xe3d8be,-12.08,2.37,9.231,7.71,3.246,.087);
  // A grainy print of the city outside, with a slightly unsteady film gate.
  const stock=loader.load('assets/horizon.png');stock.colorSpace=T.SRGBColorSpace;
  const seconds={value:0};
  const film=new T.Mesh(new T.PlaneGeometry(7.52,3.08),new T.ShaderMaterial({
   uniforms:{stock:{value:stock},seconds},
   vertexShader:`varying vec2 coords;
   void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 coords; uniform sampler2D stock; uniform float seconds;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.99,74.7)))*4375.545);}
    void main(){
     vec2 uv=coords;
     float frame=floor(seconds*16.);
     float flutter=hash(vec2(frame,3.));
     uv.y+=(flutter-.5)*.006;
     vec3 exposure=texture2D(stock,vec2(.13+.73*uv.x+.04*sin(seconds*.16),uv.y)).rgb;
     float grey=dot(exposure,vec3(.32,.55,.13));
     float lint=hash(floor(uv*vec2(980.,458.))+frame);
     float gate=pow(max(0.,1.-1.31*dot(uv-.5,uv-.5)),.82);
     float streak=1.-smoothstep(.0001,.0009,abs(uv.x-.235-.002*sin(seconds*9.)));
     gl_FragColor=vec4(vec3(.99,.826,.57)*gate*(.05+grey*1.61+.064*lint+.091*streak)*(.95+.09*flutter),1.);
    }`
  }));
  film.rotation.y=PI;film.position.set(-12.08,2.37,9.179);
  film.userData.noBake=true;
  film.onBeforeRender=()=>{seconds.value=performance.now()*.001;};group.add(film);
  const rays=new T.BufferGeometry(),origin=[-14.3,1.31,-5.28],corners=[[-15.8,.85],[-8.36,.85],[-8.36,3.88],[-15.8,3.88]];
  const points=[];
  for(let i=0;i<4;i++)points.push(...origin,...corners[i],9.16,...corners[(i+1)%4],9.16);
  rays.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const cone=new T.Mesh(rays,new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
   vertexShader:`varying vec3 xyz;
   void main(){xyz=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 xyz;
   void main(){
    float d=clamp((xyz.z+5.28)/14.44,0.,1.);
    float x=(xyz.x-mix(-14.3,-12.08,d))/(3.72*d+.0001);
    float haze=.032*(1.-smoothstep(.0,.75,d))*smoothstep(.0,.065,d)*(1.-smoothstep(.42,1.,abs(x)));
    gl_FragColor=vec4(1.,.76,.39,haze);
   }`
  }));
  group.add(cone);
  box(wood,oak,-12.08,.192,8.83,5.52,.384,1.42);
  block(-12.08,9,8.96,1.76);
  for(let side of [-1,1]){
   const x=-12.08+side*4.11;
   for(let k=0;k<10;k++){
    const xx=x+.118*(k-4.5);
    pipe(vinyl,k%2?0x681722:0x8e2a25,V(xx,.17,8.96),V(xx,4.29,8.96),.088,10);
   }
   box(steel,ash,x,.82,7.49,.856,1.64,.781);
   block(x,7.49,.89,.83);
   for(let y of [.48,1.18]){
    pipe(bare,black,V(x,y,7.115),V(x,y,7.06),.31,22);
    pipe(steel,iron,V(x,y,7.06),V(x,y,7.042),.129,14);
   }
  }
  for(let j=0;j<5;j++){
   const z=-3.82+1.945*j;
   for(let side of [-1,1])for(let i=0;i<4;i++){
    const x=-12.07+side*(1.42+i*.668);
    if((j===0&&i===2)||(i===3&&(j===1||j===3)))continue;
    const c=R()<.2?0x573537:0x92342b;
    box(steel,iron,x,.192,z,.126,.38,.212);
    box(steel,ash,x,.036,z,.482,.072,.536);
    box(vinyl,c,x,.481,z,.573,.141,.531);
    box(vinyl,c,x,.823,z-.251,.58,.793,.148,rot(-.135));
    box(wood,0x754831,x,.823,z-.332,.525,.67,.043,rot(-.135));
    for(let s of [-1,1])box(wood,oak,x+s*.309,.653,z,.065,.083,.573);
    block(x,z,.639,.78);
   }
  }
  for(let x of [-14.27,-9.91]){
   box(wood,oak,x,.787,-6.057,1.428,.108,.838);
   for(let a of [-.61,.61])for(let b of [-.33,.33])leg(x+a,-6.057+b,.76);
   block(x,-6.057,1.46,.889);
  }
  const x=-14.3,z=-6.057;
  box(paint,teal,x,1.216,z,.57,.749,.853);
  pipe(steel,ash,V(x,1.31,z+.32),V(x,1.31,z+.765),.142,15);
  light(x,1.31,z+.773,.169,.165,.01,0xffc07c,4);
  for(let d of [-.32,.297]){
   const zz=z+d;
   pipe(steel,iron,V(x-.165,1.788,zz),V(x+.165,1.788,zz),.286,22);
   for(let k=0;k<6;k++)pipe(bare,ash,V(x+.161,1.788+.173*Math.sin(k*PI/3),zz+.173*Math.cos(k*PI/3)),V(x+.17,1.788+.173*Math.sin(k*PI/3),zz+.173*Math.cos(k*PI/3)),.064,9);
  }
  drops(-9.91,-6.06,.843,8);
  for(let z of [-4.75,.27,5.34]){
   box(bare,ash,-6.453,2.51,z,.09,.65,.196);
   light(-6.519,2.48,z,.072,.411,.146,0xf28b36,2.76);
  }
  crate(-16.86,-12.43);
  crate(-16.79,-11.11,.673);
 }

 function cellar(){
  // Mirrored generator banks and insulated pipes along the two service trenches.
  for(let x of [-15.46,-8.77]){
   const side=x<-12?1:-1;
   for(let z of [-5.3,.21,5.73]){
    box(cement,0x897e72,x,.229,z,2.615,.458,3.76);
    block(x,z,2.79,3.93);
    pipe(paint,teal,V(x,1.522,z-1.382),V(x,1.522,z+1.264),.982,26);
    for(let j=0;j<17;j++){
     const zz=z-1.18+j*.135;
     pipe(steel,iron,V(x,1.522,zz),V(x,1.522,zz+.063),1.013,20);
    }
    for(let s of [-1,1]){
     const zz=z+1.363*s;
     pipe(steel,rust,V(x,1.522,zz),V(x,1.522,zz+.167*s),1.098,24);
     pipe(paint,0x305e59,V(x,1.522,zz+.131*s),V(x,1.522,zz+.228*s),.948,24);
     pipe(steel,ash,V(x,1.522,zz+.222*s),V(x,1.522,zz+.29*s),.631,18);
     for(let n=0;n<16;n++){
      const px=x+Math.cos(n*PI/8)*.845,y=1.522+Math.sin(n*PI/8)*.845;
      pipe(steel,iron,V(px,y,zz+.21*s),V(px,y,zz+.264*s),.045);
     }
    }
    const g=x+side*1.227;
    box(paint,0x4a5758,g,1.37,z,.345,1.119,1.36);
    for(let n=0;n<3;n++){
     pipe(bare,white,V(g,1.612,z+.36*(n-1)),V(g+side*.215,1.612,z+.36*(n-1)),.115,14);
     const px=g+side*.226;
     box(bare,black,px,1.63,z+.36*(n-1),.013,.131,.012,rot(range(-1,1)));
     box(bare,n===2?red:teal,px,1.21,z+.36*(n-1),.051,.065,.065);
    }
    pipe(steel,rust,V(x,1.942,z),V(x,3.28,z),.257,13);
    pipe(steel,rust,V(x,3.28,z),V(x-side*2.59,3.28,z),.257,13);
    pipe(steel,iron,V(x,2.85,z),V(x,2.995,z),.326,13);
   }
   for(let z of [-7.76,-2.58,3,8.46]){
    box(cement,0xc3beb1,x,2.21,z,.53,4.42,.53);
    block(x,z,.54,.54);
    box(steel,rust,x,2.83,z,.56,.85,.565);
    light(x+.29*side,2.81,z,.061,.36,.146,0xfd4725,4);
   }
  }
  for(let z of [-10.35,-4.52,.68,6.94]){
   box(cement,iron,-12.07,4.26,z,11.86,.52,.42);
   fluorescent(-12.07,z,3.543,z!==.68);
  }
  for(let x of [-13.59,-13.94,-14.21,-10.19,-9.71])pipe(steel,iron,V(x,3.762,-13.92),V(x,3.762,9.85),.125);
  panel(-6.402,3.709,-9.5,west,2.4,'EXIT','EAST  STAIRS');
  panel(-12.08,2.65,9.986,north,2.94,'TURBINES','KEEP  CLEAR','#71291c');
  fence(-17.89,-13.73,-11.12);fence(-10.46,-6.5,-11.12);
  crate(-16.75,-12.46);drum(-8.2,-12.34,red);drum(-8.88,-12.07,teal);
 }
 function tower(){
  const x=-13.49,z=-1.02;
  const at=(a,y,r)=>V(x+r*Math.cos(a),y,z+r*Math.sin(a));
  const radial=(i,h,r)=>at(i*PI/2+.7854,h,r);
  for(let i=0;i<4;i++){
   const p=radial(i,0,2.28);
   box(cement,0xb0aea6,p.x,.26,p.z,.89,.52,.89);
   block(p.x,p.z,.94,.94);
   pipe(steel,iron,p,radial(i,3.57,2.13),.16,12);
   pipe(steel,iron,radial(i,.55,2.27),radial(i+1,3.48,2.14),.058);
   pipe(steel,iron,radial(i+1,.55,2.27),radial(i,3.48,2.14),.058);
   pipe(steel,rust,radial(i,3.42,2.35),radial(i+1,3.42,2.35),.17,8);
  }
  block(x,z,3.66,3.66);
  pipe(steel,rust,V(x,0,z),V(x,3.68,z),.36,14);
  pipe(steel,iron,V(x,3.48,z),V(x,3.729,z),2.488,40);
  for(let i=0;i<64;i++){
   const a=i*PI/32,p=at(a,5.499,2.138);
   box(wood,new T.Color(0x986c4a).multiplyScalar(range(.68,1.19)),p.x,p.y,p.z,.128,3.61,.213,rot(0,-a));
  }
  for(let j=0;j<9;j++)hoop(steel,ash,x,3.86+.416*j,z,2.218,.045,rot(PI/2));
  place(new T.CylinderGeometry(.193,2.512,.861,44),steel,0x77675a,V(x,7.715,z),V(1,1,1));
  pipe(steel,iron,V(x,8.08,z),V(x,8.44,z),.207);
  for(let j of [-1,1])pipe(steel,iron,V(x+j*.291,.62,z+2.52),V(x+j*.291,7.61,z+2.52),.041);
  for(let i=0;i<23;i++)pipe(steel,iron,V(x-.306,.69+.301*i,z+2.52),V(x+.306,.69+.301*i,z+2.52),.026);
  block(x,z+2.52,.68,.18);
  panel(x+2.25,5.54,z,east,1.66,'MILL  04','WATER    /    1936','#673729');
  for(let z of [-8.28,4.73]){
   box(steel,ash,-16.14,.092,z,1.98,.184,1.76);
   pipe(steel,silver,V(-16.14,.14,z),V(-16.14,1.51,z),.547,24);
   pipe(steel,iron,V(-16.14,1.49,z),V(-16.14,1.78,z),.641,20);
   for(let y of [.19,1.37])hoop(steel,ash,-16.14,y,z,.551,.052,rot(PI/2));
   block(-16.14,z,1.93,1.76);
  }
  // A windbreak and a makeshift rooftop garden.
  for(let [x,z] of [[-15.21,8.41],[-11.72,8.39],[-9.85,-12.6],[-13.36,-12.55]]){
   box(cement,0x493828,x,.244,z,2.72,.412,1.12);
   for(let s of [-1,1]){
    box(wood,oak,x,.31,z+s*.58,2.88,.554,.062);
    box(wood,oak,x+s*1.391,.31,z,.08,.55,1.16);
   }
   for(let i=0;i<89;i++){
    const p=V(x+range(-1.32,1.32),.389,z+range(-.53,.53)),c=i%3?0x898536:0x586937;
    const h=range(.19,.97);
    pipe(bare,c,p,p.clone().add(V(-.12+range(-.21,.21),h,range(-.29,.29))),.018,4);
    for(let j of [-1,1])box(paint,c,p.x+j*.077,p.y+h*.57,p.z,.041,.327,.077,rot(.22,i,.65*j));
   }
   block(x,z,2.87,1.21);
  }
  drum(-16.68,-11.94,teal);drum(-16.11,-12.61,red);crate(-8.59,5.52);
 }
 if(level===-1)cellar();
 else if(level===3)tower();
 else{shell();[mess,press,cinema][level]();}
 for(let [m,b] of batches){
  if(!b.index.length)continue;
  const g=new T.BufferGeometry();
  for(let name of ['position','normal','uv','color'])g.setAttribute(name,new T.Float32BufferAttribute(b[name],name==='uv'?2:3));
  g.setIndex(b.index);
  const mesh=new T.Mesh(g,m);mesh.name='West / '+m.name;group.add(mesh);
 }
}
