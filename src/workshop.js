import * as THREE from 'three';

// All dimensions below are metres in this storey's local frame.
export function addWorkshop(group,block){
 const T=THREE, PI=Math.PI, tau=PI*2, V=(...p)=>new T.Vector3(...p);
 let seed=33847;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const r=(a,b)=>a+(b-a)*random();
 const shade=(c,s=1)=>new T.Color(c).multiplyScalar(s);
 const loader=new T.TextureLoader();
 function texture(name,srgb=true){
  const map=loader.load('assets/'+name+'.jpg');
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=2;
  if(srgb)map.colorSpace=T.SRGBColorSpace;
  return map;
 }
 function material(name,map,roughness,metalness=0,normalMap){
  const m=new T.MeshStandardMaterial({name,vertexColors:true,roughness,metalness});
  if(map)m.map=texture(map);
  if(normalMap){m.normalMap=texture(normalMap,false);m.normalScale.setScalar(.45);}
  return m;
 }
 const wood=material('Fibre / worn timber','shelter/rough_wood',.91,0,'shelter/rough_wood_n');
 const steel=material('Machine / scale','rusty_metal_04_Diffuse',.65,.34);
 const paint=material('Machine / paint',null,.67,.21,'shelter/leather_white_n');
 // Low-frequency oxidation, bare pits and long runs of old lubricant.
 function enamel(){
  const surface=document.createElement('canvas');surface.width=surface.height=512;
  const ctx=surface.getContext('2d'),noise=document.createElement('canvas');
  const next=seed;
  ctx.fillStyle='#efe9e3';ctx.fillRect(0,0,512,512);
  for(const dim of [8,32,128,512]){
   noise.width=noise.height=dim;
   const s=noise.getContext('2d'),px=s.createImageData(dim,dim);
   for(let i=0;i<px.data.length;i+=4){
    px.data[i]=px.data[i+1]=px.data[i+2]=r(0,255);
    px.data[i+3]=255;
   }
   s.putImageData(px,0,0);
   ctx.globalAlpha=.23;ctx.drawImage(noise,0,0,512,512);
  }
  const pixels=ctx.getImageData(0,0,512,512);
  for(let i=0;i<pixels.data.length;i+=4){
   const f=pixels.data[i];
   const k=f<118?.41:f<127?.68:1.28;
   pixels.data[i]=k*f*(f<127?1.81:1);
   pixels.data[i+1]=k*f*(f<127?.93:1);
   pixels.data[i+2]=k*f*(f<127?.66:1);
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<370;i++){
   ctx.fillStyle=i%4?'#402710':'#ffecd9';ctx.globalAlpha=r(.05,.41);
   const x=r(0,512),y=r(0,512);
   ctx.fillRect(x,y,r(.28,1.8),r(2,73));
   ctx.fillRect(x-1,y,r(2,6),r(.92,3));
  }
  seed=next;
  const tex=new T.CanvasTexture(surface);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
 }
 paint.map=enamel();
 const bare=material('Turned steel',null,.36,.64);
 const matte=material('Enamel / rubber',null,.83);
 const paper=material('Paperboard','shelter/canvas',.93);
 const soot=0x262521, edge=0x99978d, oxide=0x774c34;
 const jade=0x66968b,green=0x3a695f,ochre=0xca8e3d,cream=0xc1bfa5;
 // Shared stencils and factory inventory labels.
 const atlas=document.createElement('canvas');atlas.width=512;atlas.height=1024;
 const pen=atlas.getContext('2d');
 const titles=['HART  /  14','DANGER','PARTS  48','03   C','WAY OIL','LOT   265','FRAGILE','JOURNAL'];
 for(let i=0;i<8;i++){
  const y=i*128;
  pen.fillStyle=['#162524','#ae512a','#ccbb92','#293936','#c59e6f','#b6af9b','#b89b7d','#403e36'][i];
  pen.fillRect(0,y,512,128);
  pen.fillStyle=[0,1,3,7].includes(i)?'#f8e9bc':'#272524';
  pen.strokeStyle=pen.fillStyle;pen.lineWidth=4;pen.strokeRect(9,y+9,494,110);
  pen.font='900 77px Arial';pen.textAlign='center';pen.fillText(titles[i],256,y+86,442);
  if(i===0||i===4||i===5)for(let j=0;j<58;j++)pen.fillRect(104+5*j,y+94,r(1,4),11);
 }
 for(let i=0;i<28000;i++){
  pen.globalAlpha=r(.04,.47);pen.fillStyle=random()>.35?'#262019':'#faf6df';
  pen.fillRect(r(0,512),r(0,1024),r(1,4),r(1,5));
 }
 const ink=new T.CanvasTexture(atlas);ink.colorSpace=T.SRGBColorSpace;
 const label=new T.MeshStandardMaterial({name:'Faded stencils',map:ink,vertexColors:true,roughness:.81});
 const dark=new T.MeshBasicMaterial({name:'Machine contact',color:0x151008,transparent:true,depthWrite:false,vertexColors:true,opacity:.51});
 const batch=new Map();
 let frame=new T.Matrix4();
 function at(x,y,z,angle,fn,roll=0,pitch=0){
  const m=frame;
  frame=m.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,angle,roll,'YXZ')).setPosition(x,y,z));
  fn();frame=m;
 }
 function add(g,m,c){
  if(!batch.has(m))batch.set(m,{position:[],normal:[],uv:[],color:[],index:[]});
  const B=batch.get(m),n=B.position.length/3;
  g.applyMatrix4(frame);
  for(let a of ['position','normal','uv'])for(const v of g.attributes[a].array)B[a].push(v);
  const cc=shade(c),num=g.attributes.position.count;
  for(let i=0;i<num;i++){
   const f=.53+.47*T.MathUtils.smoothstep(g.attributes.position.getY(i),0,.17);
   B.color.push(f*cc.r,f*cc.g,f*cc.b);
   if(m===dark)B.color.push(g.attributes.opacity.getX(i));
  }
  if(g.index)for(const j of g.index.array)B.index.push(n+j);
  else for(let j=0;j<num;j++)B.index.push(n+j);
  g.dispose();
 }
 function flush(zone){
  for(const [m,b] of batch){
   const g=new T.BufferGeometry();
   for(const k of ['position','uv','normal','color'])
    g.setAttribute(k,new T.Float32BufferAttribute(b[k],k==='uv'?2:k==='color'&&m===dark?4:3));
   g.setIndex(b.index);
   const o=new T.Mesh(g,m);o.name=zone+' / '+m.name;group.add(o);
  }
  batch.clear();
 }
 function box(x,y,z,w,h,d,m,c,rZ=0,rX=0,rY=0){
  let g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv;
  let a=r(0,1),b=r(0,1);
  for(let i=0;i<24;i++){
   let u=uv.getX(i)*(i<8?d:w),v=uv.getY(i)*(i>=8&&i<16?d:h);
   if((h>w&&h>d)||(d>w&&i>=8&&i<16))[u,v]=[v,u];
   uv.setXY(i,u*.81+a,v*.89+b);
  }
  add(g.rotateZ(rZ).rotateX(rX).rotateY(rY).translate(x,y,z),m,c);
 }
 function cyl(x,y,z,radius,h,m,c,axis='y',N=14,top=radius){
  const g=new T.CylinderGeometry(top,radius,h,N);
  if(axis==='z')g.rotateX(PI/2);else if(axis==='x')g.rotateZ(-PI/2);
  add(g.translate(x,y,z),m,c);
 }
 function rod(a,b,radius,m,c,N=7){
  let p=V(...a),q=V(...b),dir=q.clone().sub(p),mid=p.lerp(q,.5);
  add(new T.CylinderGeometry(radius,radius,dir.length(),N,1,true)
   .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
   .translate(...mid.toArray()),m,c);
 }
 function ring(x,y,z,radius,thick,m,c,axis='z'){
  const g=new T.TorusGeometry(radius,thick,6,22);
  if(axis==='x')g.rotateY(PI/2);else if(axis==='y')g.rotateX(-PI/2);
  add(g.translate(x,y,z),m,c);
 }
 function tag(x,y,z,w,i,roll=0,pitch=0){
  const g=new T.PlaneGeometry(w,w*.25),uv=g.attributes.uv;
  for(let j=0;j<4;j++)uv.setY(j,1-(i+.99-.98*uv.getY(j))*.125);
  add(g.rotateZ(roll).rotateX(pitch).translate(x,y,z),label,0xffffff);
 }
 function stain(x,z,w,d){
  const g=new T.PlaneGeometry(w,d,8,6).rotateX(-PI/2),op=[];
  for(let j=0;j<63;j++){
   const u=Math.abs((j%9-4)/4),v=Math.abs((Math.floor(j/9)-3)/3);
   op.push((1-u**2.6)*(1-v**2.4)*r(.83,1));
  }
  g.setAttribute('opacity',new T.Float32BufferAttribute(op,1));
  add(g.translate(x,.002,z),dark,0xffffff);
 }
 function wheel(x,y,z,rad,angle,axis='z'){
  at(x,y,z,axis==='x'?PI/2:0,()=>{
   ring(0,0,0,rad,.012,bare,0x79776c);
   cyl(0,0,0,.029,.067,steel,0xe0d2bf,'z');
   for(let n=0;n<3;n++){
    const a=n*tau/3+angle,u=Math.cos(a)*rad,v=Math.sin(a)*rad;
    rod([0,0,-.018],[u,v,0],.0085,bare,edge);
    if(n===0)cyl(u,v,.044,.012,.087,matte,soot,'z',8);
   }
  });
 }
 function oilCan(x,y,z,scale=1){
  cyl(x,y+.08*scale,z,.064*scale,.16*scale,paint,ochre);
  cyl(x,y+.19*scale,z,.064*scale,.06*scale,paint,ochre,'y',14,.018*scale);
  rod([x,y+.21*scale,z],[x+.107*scale,y+.36*scale,z],.006*scale,bare,edge);
  cyl(x,y+.034*scale,z,.065*scale,.016*scale,steel,0xffebcd);
 }
 // The spindle, centre, bed, feed screw and carriage all share one axis.
 function lathe(){
  stain(0,.05,3.95,1.78);
  for(const x of [-1.12,1.09]){
   box(x,.048,0,.68,.095,.84,steel,0xb2a493);
   box(x,.438,0,.59,.70,.68,paint,green);
   box(x,.43,.345,.52,.583,.025,steel,0x9caba1);
   box(x,.43,.365,.492,.552,.024,paint,jade);
   for(let k=0;k<5;k++)box(x,.279+k*.039,.381,.26,.012,.022,matte,0x202422);
   cyl(x+.16,.635,.39,.025,.04,bare,edge,'z',8);
   for(const i of [-.22,.22])for(const j of [-.37,.37])cyl(x+i,.1,j,.024,.028,bare,edge,'y',6);
  }
  box(-.05,.799,0,3.24,.084,.89,steel,0xcbbca8);
  box(-.04,.86,0,3.15,.096,.78,paint,jade);
  box(.16,.959,-.055,2.44,.16,.53,paint,green);
  for(const z of [-.26,.143]){
   box(.09,1.059,z,2.67,.059,.114,bare,edge);
   box(.09,1.091,z,2.67,.016,.075,bare,0xc8c5ba);
  }
  for(const y of [.86,.954]){
   cyl(.245,y,.347,.023,2.5,bare,edge,'x',12);
   for(let i=0;i<18;i++)cyl(-.87+i*.131,y,.347,.025,.022,steel,0xc3c7b6,'x',7);
  }
  // Tall cast housing with several worn protective lips.
  box(-1.167,1.148,-.008,.78,.551,.725,paint,jade);
  box(-1.167,1.456,-.009,.695,.071,.657,paint,green);
  box(-1.167,1.495,-.009,.712,.018,.656,steel,0xdddbce);
  box(-1.164,1.193,.364,.694,.366,.032,paint,green);
  tag(-1.16,1.297,.384,.433,0);
  for(let i=0;i<3;i++){
   const x=-1.39+i*.232;
   cyl(x,1.124,.39,.056,.034,bare,edge,'z',18);
   cyl(x,1.124,.421,.044,.044,matte,soot,'z',18);
   rod([x,1.124,.423],[x-.038,1.032,.475],.009,bare,edge);
   cyl(x-.038,1.032,.495,.021,.053,paint,i===0?0x992f23:0x272621,'z');
  }
  for(let i=0;i<8;i++)box(-1.418+i*.064,1.456,.322,.026,.047,.011,matte,0x252b29);
  cyl(-.746,1.319,-.047,.195,.113,paint,green,'x',22);
  cyl(-.628,1.319,-.047,.172,.158,bare,edge,'x',30);
  cyl(-.542,1.319,-.047,.131,.024,steel,0xd9d4c6,'x',22);
  for(let n=0;n<3;n++){
   const a=n*tau/3+.37;
   box(-.508,1.319+.087*Math.cos(a),-.047+.087*Math.sin(a),.118,.084,.058,bare,edge,0,a);
  }
  cyl(.107,1.319,-.047,.044,1.338,bare,0xa6a495,'x',18);
  cyl(.854,1.319,-.047,.053,.166,bare,edge,'x',14,.078);
  box(1.087,1.149,-.047,.475,.126,.416,paint,green);
  box(1.103,1.242,-.047,.361,.173,.215,paint,jade);
  cyl(1.113,1.319,-.047,.108,.377,paint,jade,'x',19);
  cyl(1.36,1.319,-.047,.027,.128,bare,edge,'x');
  wheel(1.449,1.319,-.047,.115,.66,'x');
  box(-.056,1.126,.065,.543,.067,.73,steel,0xe5ded1);
  box(-.056,1.195,.196,.378,.081,.45,bare,edge);
  box(-.056,1.251,.132,.174,.067,.163,paint,green);
  box(-.056,1.289,.132,.202,.025,.183,bare,edge);
  cyl(-.056,1.318,.132,.029,.04,bare,soot,'y',6);
  rod([-.056,1.318,.132],[.086,1.318,.27],.014,bare,edge);
  box(-.056,.962,.439,.564,.319,.158,paint,jade);
  wheel(-.191,.946,.591,.133,1.3);
  wheel(.096,1.026,.591,.069,-.92);
  tag(.102,.873,.521,.178,1);
  oilCan(-1.237,1.504,.115,.8);
  rod([-1.112,1.492,-.226],[-.937,1.955,-.226],.018,steel,cream);
  rod([-.937,1.955,-.226],[-.388,1.863,-.106],.016,bare,edge);
  cyl(-.388,1.794,-.106,.146,.156,paint,green,'y',20,.055);
  cyl(-.388,1.713,-.106,.147,.009,paint,cream,'y',20);
  add(new T.TubeGeometry(new T.CatmullRomCurve3([V(-1.45,1.49,-.21),V(-1.62,.29,-.45),V(-1.73,.018,.1),V(-1.33,.012,.63),V(-.83,.011,.92),V(.25,.011,.73),V(.84,.012,.92)]),40,.011,6),matte,soot);
 }
 at(-4.05,0,-9.21,PI/2-.032,lathe);
 block(-4.02,-9.21,1.34,3.39);
 function bench(){
  stain(0,0,3.06,1.14);
  for(let x of [-1.18,1.18])for(let z of [-.324,.324]){
   box(x,.442,z,.09,.884,.087,steel,0xb2afa9);
   box(x,.04,z,.14,.074,.14,steel,0x857e74);
  }
  box(0,.204,0,2.525,.049,.706,wood,0xd4bd9e);
  box(0,.79,0,2.552,.166,.74,paint,green);
  for(let j=0;j<4;j++)box(0,.912,.313-j*.209,2.705,.078,.207,wood,shade(0xfff2de,r(.7,1.13)));
  for(let x of [-.948,-.318,.318,.948]){
   box(x,.787,.385,.603,.144,.041,steel,0xdbd3b8);
   box(x,.798,.422,.185,.019,.047,bare,edge);
  }
  for(let i=0;i<6;i++){
   const x=.043+i*.139;
   cyl(x,.983,.148,.061,.064,steel,0xe7dcc4);
   cyl(x,1.017,.148,.038,.006,matte,soot);
  }
  cyl(-.821,1.006,.25,.17,.11,paint,0x683e31);
  box(-.821,1.106,.24,.209,.104,.431,paint,0x89402a);
  for(const z of [.108,.397]){
   box(-.821,1.186,z,.284,.109,.111,paint,0x8a4636);
   box(-.821,1.259,z,.287,.045,.076,bare,edge);
  }
  cyl(-.821,1.114,.566,.032,.25,bare,edge,'z');
  rod([-.858,.936,.68],[-.797,1.176,.68],.012,bare,edge);
  for(let j=0;j<4;j++){
   box(.71,.954+.005*j,-.139,.44,.004,.273,matte,0xd4c8a4,0,0,r(-.1,.2));
   box(-.67+j*.37,.341,.053,.341,.222,.456,paper,0xc5a173,0,0,r(-.06,.06));
  }
  oilCan(1.15,.95,.17);
 }
 at(-3.46,0,-13.464,.014,bench);block(-3.46,-13.4,2.78,1.11);
 // Bent tool cabinets and half-open drawers on the other side of the staircase.
 at(2.54,0,-13.56,-.054,()=>{
  stain(0,0,2.76,1.03);
  for(let j=0;j<5;j++){
   const x=-.94+.47*j;
   box(x,.935,0,.467,1.87,.517,steel,0xb5a088);
   const col=j===2?0x975236:0x617a76;
   box(x,.94,.264,.428,1.778,.024,matte,soot);
   at(x-.211,.94,.281,j===1?-1.03:j===3?-.29:0,()=>{
    box(.21,0,0,.42,1.775,.039,paint,col);
    tag(.21,.515,.021,.234,j===3?3:2);
    box(.363,.018,.052,.03,.143,.068,bare,edge);
    for(let l=0;l<5;l++)for(let f of [-.661,.654])box(.211,f+.034*l,.021,.272,.012,.017,matte,soot);
   });
  }
 });
 block(2.54,-13.39,2.46,1.11);
 flush('03 / Machine shop');

 function pallet(){
  for(let i=-1;i<=1;i++){
   box(i*.47,.016,0,.114,.032,1.02,wood,0xcfbeaa);
   box(i*.47,.074,0,.079,.091,1.02,wood,0xebd4ac);
  }
  for(let n=-3;n<=3;n++)box(0,.134,n*.144,1.16,.033,.124,wood,shade(0xfff0db,r(.74,1.17)));
 }
 function crate(w,h,d,labelId=5){
  box(0,h*.5,0,w-.045,h-.045,d-.047,wood,0xbca17f);
  const count=Math.ceil(h/.14);
  for(let i=0;i<count;i++){
   const y=(i+.5)*h/count;
   for(let f of [-1,1]){
    box(0,y,f*d*.5,w,h/count-.004,.03,wood,shade(0xffeccb,r(.67,1.12)));
    box(f*w*.5,y,0,d,h/count-.004,.03,wood,shade(0xf3dbbb,r(.71,1.01)),0,0,PI/2);
   }
  }
  box(0,h-.018,0,w,.035,d,wood,0xe0cfaf);
  for(let f of [-1,1]){
   const z=f*(d*.5+.037);
   for(let s of [-1,1]){
    box(s*(w/2-.042),h*.5,z,.087,h,.048,wood,0xecdbbc);
    box(0,h/2+s*(h/2-.036),z,w-.09,.07,.044,wood,0xe4dabb);
   }
   box(0,h*.5,z,Math.hypot(w-.2,h-.16),.075,.035,wood,0xf8e4c7,Math.atan2(h-.16,w-.2));
   box(f*(w*.5+.021),h/2,0,.018,h,.061,steel,0x8c877b);
   box(f*(w*.27),h+.006,0,.038,.011,d+.071,steel,0x968877);
  }
  tag(-w*.16,h*.694,d/2+.018,Math.min(.448,w*.38),labelId);
 }
 function drum(color){
  stain(0,0,.97,.98);
  cyl(0,.445,0,.296,.89,paint,color,'y',22);
  for(let y of [.018,.304,.592,.875])cyl(0,y,0,.311,.033,steel,0xbcaa99,'y',22);
  cyl(0,.894,0,.294,.017,steel,0xdbcbaf,'y',22);
  cyl(.135,.912,.113,.049,.024,steel,0xb5b2a3,'y',8);
  cyl(0,.487,0,.297,.137,paint,0xb6a588,'y',22);
  box(0,.484,.296,.219,.089,.007,matte,0xb3a581);
  tag(0,.484,.301,.208,4);
 }
 function rack(failed=false){
  const w=2.795,d=.88,h=2.81;
  for(const x of [-w*.5,w*.5])for(const z of [-d*.5,d*.5]){
   box(x,h/2,z,.063,h,.071,steel,0x7a8a8d);
   box(x+.032,h/2,z,.009,h,.078,paint,green);
   box(x,.041,z,.146,.082,.144,steel,0x918371);
   if(!failed)for(let i=0;i<12;i++)box(x,.17+i*.203,z+.037,.019,.048,.005,matte,soot);
  }
  for(let x of [-w*.5,w*.5])for(let side of [-1,1])
   rod([x,.25,side*d*.5],[x,2.69,-side*d*.5],.014,bare,edge);
  for(let i=0;i<4;i++){
   let y=.174+i*.819;
   box(0,y,0,w,.052,d,steel,0xccbb99);
   for(let f of [-1,1])box(0,y,f*d*.487,w,.091,.057,paint,i===1?0x965338:ochre);
   if(!failed){
    tag(-1,y,.459,.31,i%2?3:2);
    let x=-1.32;
    while(x<.9){
     const w=r(.322,.612),h=r(.22,.61),d=r(.32,.655);
     if(random()<.76){
      at(x+w*.5,y+.032,r(-.114,.065),r(-.073,.073),()=>{
       box(0,h*.5,0,w,h,d,paper,shade(0xc1a579,r(.72,1.16)));
       box(0,h/2,d/2+.003,.039,h,.008,matte,0x977e58);
       box(0,h+.003,0,.039,.006,d,matte,0x977e58);
       tag(-w*.19,h*.61,d/2+.005,w*.32,random()>.5?6:2);
      });
     }
     x+=w+.064;
    }
   }
  }
 }
 for(let z of [.24,3.20,6.16]){
  at(-5.23,0,z,PI/2,()=>{stain(0,0,3.18,1.39);rack();});
  block(-5.23,z,1.03,2.91);
 }
 at(-2.47,0,2.87,.095,()=>{
  stain(0,0,2.13,1.84);pallet();
  at(0,.151,0,0,()=>crate(1.02,.804,.877));
  at(.063,.958,-.037,.146,()=>crate(.827,.579,.622,6));
 });
 block(-2.47,2.87,1.31,1.23);
 at(-2.253,0,4.28,-.11,()=>{stain(0,0,1.9,1.7);pallet();at(-.038,.151,0,0,()=>crate(1.015,.758,.859,2));});
 block(-2.253,4.28,1.3,1.2);
 for(let [x,z,c] of [[-1.19,3.85,0x853a29],[-1.74,5.21,0x374e54],[4.84,5.18,0x8f4b2d],[5.13,4.55,0x525c51],[4.22,4.81,0xbb7939]]){
  at(x,0,z,r(-.6,.6),()=>drum(c));block(x,z,.595,.595);
 }
 // A collapsed rack, still attached to its diagonal braces.
 at(3.997,.451,2.893,-.16,()=>rack(true),0,-1.49);
 block(4.18,1.503,3.27,3.05);
 at(.085,.002,.08,-.302,()=>{
  stain(0,0,1.92,1.73);
  for(let i=0;i<5;i++)at(0,.151*i,0,r(-.105,.105),pallet);
 });
 block(.085,.08,1.35,1.28);
 for(let j=0;j<3;j++){
  const x=2.05+j*1.229;
  at(x,0,8.983,r(-.061,.061),()=>{
   stain(0,0,1.84,1.62);pallet();at(0,.151,0,0,()=>crate(1.029,.7,.831));
   if(j!==0)at(.01,.851,0,r(-.11,.11),()=>crate(.96,.654,.731,6));
  });block(x,8.983,1.197,1.07);
 }
 // A few remaining personal items on a former shipping clerk's desk.
 at(-2.17,0,8.883,-PI+.06,()=>{
  stain(0,0,2.4,1.12);
  for(const x of [-.76,.76])for(const z of [-.31,.31])box(x,.369,z,.072,.734,.072,steel,cream);
  box(0,.754,0,1.74,.058,.756,wood,0xe8d6b7);
  box(0,.677,.023,1.631,.097,.67,paint,green);
  for(let j=0;j<7;j++)box(-.304,.786+j*.004,-.067,.289,.004,.207,matte,0xc6bca1,0,0,r(-.33,.31));
  box(.113,.795,.107,.195,.029,.25,paint,0x333633,0,0,-.117);
  tag(.113,.811,.103,.16,7,-.117,-PI/2);
  cyl(.532,.842,-.156,.048,.119,paint,0xe1d9bc);
  cyl(.532,.902,-.156,.042,.003,matte,soot);
  ring(.58,.852,-.156,.029,.006,paint,cream);
 });
 block(-2.17,8.883,1.79,.834);
 flush('04 / Stores');
}
