import * as THREE from 'three';

// The chair fronts are local +Z. Both seats look out over the roofs, toward
// the low sun. All geometry is frozen and batched once per surface finish.
export function addLookout(group,block) {
 const T=THREE, V=(...p)=>new T.Vector3(...p), white=0xfff5de;
 const {PI,sin,cos,min,max}=Math;
 const loader=new T.TextureLoader(),batches=new Map();
 function map(file,color=true){
  const t=loader.load('assets/'+file+'.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(color)t.colorSpace=T.SRGBColorSpace;
  return t;
 }
 function material(name,roughness,metalness=0,file,double=false){
  const m=new T.MeshStandardMaterial({name,roughness,metalness,vertexColors:true,
    side:double?T.DoubleSide:T.FrontSide});
  if(file)m.map=map(file);
  batches.set(m,{position:[],normal:[],uv:[],color:[],index:[]});
  return m;
 }
 const wood=material('Split oak',.87,0,'shelter/rough_wood');
 wood.normalMap=map('shelter/rough_wood_n',false);wood.normalScale.setScalar(.59);
 const frame=material('Peeling frame',.58,.37,'rusty_metal_04_Diffuse'),
  steel=material('Tarnished nickel',.4,.55),enamel=material('Speckled enamel',.54,0,'shelter/leather_white'),
  solid=material('Radio hardware',.78),loom=material('Woven canvas',.96,0,'shelter/canvas',true),
  plaid=material('Travel rug',.97,0,'shelter/wool',true),
  label=material('Paper sleeve',.6,0,'shelter/labels');
 const rust=0x936244,chrome=0xcbc6b9,cedar=0xe7d1ad,black=0x252220;
 let M=new T.Matrix4(),seed=1043;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 function at(x,y,z,angle,fn,rx=0,rz=0){
  const prev=M;
  M=M.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,angle,rz,'YXZ')).setPosition(x,y,z));
  fn();M=prev;
 }
 function add(g,m,tint,grade){
  g.applyMatrix4(M);
  const {position:p,normal:n,uv}=g.attributes,b=batches.get(m),
   offset=b.position.length/3,c=new T.Color(tint);
  for(let j=0;j<p.count;j++){
   b.position.push(p.getX(j),p.getY(j),p.getZ(j));
   b.normal.push(n.getX(j),n.getY(j),n.getZ(j));
   b.uv.push(uv.getX(j),uv.getY(j));
   const f=grade?grade[j]:1;
   b.color.push(f*c.r,f*c.g,f*c.b);
  }
  for(let j=0;j<(g.index?.count??p.count);j++)b.index.push(offset+(g.index?g.index.getX(j):j));
  g.dispose();
 }
 function box(x,y,z,w,h,d,m,c){
  let g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv,a=rnd(),b=rnd();
  if(m.map){
   for(let i=0;i<24;i++){
    let u=uv.getX(i)*(i<8?d:w),v=uv.getY(i)*(i>=8&&i<16?d:h);
    if(m===wood)uv.setXY(i,a+1.5*(d>w?u:v),b+(d>w?v:u));
    else uv.setXY(i,a+(d>w?v:u),b+1.5*(d>w?u:v));
   }
  }
  add(g.translate(x,y,z),m,c);
 }
 function span(a,b,r,m,c,width=0,sides=7){
  let A=V(...a),B=V(...b),length=A.distanceTo(B);
  let g=width?new T.BoxGeometry(width,length,r):new T.CylinderGeometry(r,r,length,sides);
  let mid=A.clone().lerp(B,.5);
  if(m.map){
   let uv=g.attributes.uv,t=rnd(),s=rnd();
   for(let i=0;i<uv.count;i++){
    const a=uv.getY(i)*length*1.24,b=uv.getX(i)*(width||r*6)*1.4;
    uv.setXY(i,t+(m===wood?b:a),s+(m===wood?a:b));
   }
  }
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),B.sub(A).normalize()));
  add(g.translate(mid.x,mid.y,mid.z),m,c);
 }
 function tube(points,r,m,c,n=10,sides=5){
  add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p.slice(0,3)))),n,r,sides),m,c);
 }
 function form(profile,m,c,sides=16){
  let g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),sides);
  if(m===label){
   let uv=g.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i),.003+uv.getY(i)*.243);
  }
  add(g,m,c);
 }
 function fabric(nx,ny,fn,m,c){
  const pos=[],uv=[],idx=[],grade=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   let [x,y,z,u,v,f]=fn(i/nx,j/ny),k=pos.length/3;
   pos.push(x,y,z);uv.push(u,v);grade.push(f);
   if(j&&i)idx.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1);
  }
  let g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  add(g,m,c,grade);
 }
 function bolt(s,x,y,z){
  span([x-.006*s,y,z],[x+.006*s,y,z],.017,steel,0x867461);
  span([x,y,z],[x+.012*s,y,z],.008,steel,0xbfb3a2,0,6);
 }

 // Folding deck sling with the webbing following a relaxed curve between
 // the two load-bearing dowels. Adjacent stripes have a shared boundary.
 function deck(){
  for(let s of [-1,1]){
   const x=s*.304;
   span([x,.017,.413],[x,1.045,-.487],.049,wood,cedar,.034);
   span([s*.267,.019,-.406],[s*.267,.452,.345],.052,wood,0xd6c3ac,.035);
   span([s*.23,.05,-.329],[s*.23,.632,-.138],.043,wood,0xefdebf,.033);
   box(x,.585,.055,.065,.025,.544,wood,0xe0c6a9);
   span([x,.412,.271],[x,.573,.242],.018,frame,0xc2c0a8,.019);
   bolt(s,x+s*.018,.315,.151);bolt(s,x+s*.018,.586,-.085);
   bolt(s,x+s*.018,1.016,-.462);bolt(s,s*.285,.43,.303);
   for(let k of [-1,1])span([x,.582,.06+k*.211],[x,.599,.06+k*.211],.004,steel,rust);
  }
  for(let [y,z] of [[1.014,-.46],[.431,.302],[.054,-.344],[.053,.385]]){
   const w=z===-.344||z===.302?.27:.304;
   span([-w,y,z],[w,y,z],.019,wood,cedar,0,10);
  }
  function sling(u,v){
   let s=u-.5,l=sin(PI*v),w=cos(38*u+3*v+sin(7*v))*.0048+sin(27*u-6*v)*.002;
   return [s*(.48-.025*l),.452+.586*v-.36*l-.036*l*(1-4*s*s)+w*l,
    .302-.762*v-.068*l+.037*l*s*s*4+w*l,u*.97,v*1.77,.92+.11*w*180-.25*l];
  }
  for(let k=0;k<11;k++)
   fabric(3,22,(u,v)=>sling((k+u)/11,v),loom,k%2===0?0x398086:0xe9d9b6);
  for(let s of [0,1])tube(Array.from({length:22},(_,i)=>sling(s,i/21)),.004,solid,0x435047,22,4);
 }
 // Lower aluminium camp chair with pivot plates and cloth panels.
 function folding(){
  for(let s of [-1,1]){
   const x=.263*s;
   span([x,.017,.28],[x,.447,-.245],.014,frame,0xcfc9b7);
   span([x,.394,-.18],[x,.91,-.307],.014,steel,chrome);
   span([.29*s,.016,-.253],[.29*s,.43,.25],.014,steel,chrome);
   span([.29*s,.424,.217],[.29*s,.576,.184],.012,frame,chrome);
   box(.29*s,.59,-.006,.057,.027,.46,wood,0xb69071);
   box(x,.91,-.307,.029,.03,.031,solid,black);
   span([.309*s,.205,-.064],[.309*s,.245,.077],.027,frame,0xe0dad3,.008);
   bolt(s,.318*s,.23,.013);bolt(s,.299*s,.574,.184);
   span([x,.015,.28],[x,.056,.23],.018,solid,black);
   span([.29*s,.016,-.253],[.29*s,.053,-.209],.018,solid,black);
  }
  for(let [y,z] of [[.016,.28],[.016,-.253],[.42,.238],[.412,-.19],[.903,-.306]])
   span([-.275,y,z],[.275,y,z],.014,frame,0xd4d0c5);
  function seat(u,v){
   let l=sin(u*PI)*sin(v*PI);
   return [(u-.5)*.535,.437-.016*v-.059*l+.005*sin(22*v+8*u)*l,.246-.44*v,u,v,.99-.33*l];
  }
  function back(u,v){
   let l=sin(PI*u)*sin(PI*v),w=cos(24*u+5*v)*.007;
   return [(u-.5)*.551,.55+v*.365-.014*sin(PI*u),-.206-v*.084-.045*l+w,u,v,.92+.12*w*100-.2*l];
  }
  fabric(15,10,seat,loom,0xc4894d);fabric(17,11,back,loom,0xb79959);
  for(let edge of [0,1])tube(Array.from({length:16},(_,i)=>back(i/15,edge)),.005,solid,0x6b4420,14);
  // An old plaid travel rug hooked over the back, with a long unravelling edge.
  function rug(u,v){
   let a=u-.5,t=v<.45?v/.45:(v-.45)/.55;
   let angle=min(1,max(0,(v-.382)/.136))*PI;
   const f=sin(18*u+v*2)+.56*cos(30*u+3*v+sin(v*9)),w=.018*f;
   let drop=(v<.45?(.45-v)*.83:(v-.45)*.86);
   let y=.964-drop-.013*sin(PI*u)+.006*f+.025*sin(5*u)*Math.abs(2*v-1);
   let z=-.302+.072*cos(angle)+w+(v<.45?(.45-v)*.344:-.02*t);
   return [.056+.299*a+.041*v+.008*sin(v*8+u*3),y,z,u*.69,v*1.45,.81+.121*f];
  }
  fabric(25,31,rug,plaid,white);
  for(let v of [0,1]){
   tube(Array.from({length:22},(_,i)=>rug(i/21,v)),.006,solid,0x64372c,22);
   for(let i=0;i<25;i++){
    const [x,y,z]=rug(i/24,v);
    span([x,y,z],[x+rnd()*.011,y-.022-rnd()*.027,z-.008+rnd()*.016],.0017,solid,i%2?0x9e7558:0x4c3232,0,3);
   }
  }
 }
 function boxTable(){
  for(let s of [-1,1])for(let k of [-1,1])
   box(s*.217,.211,k*.138,.047,.422,.051,wood,0xb8a68e);
  for(let i=0;i<4;i++){
   let y=i*.104+.055;
   for(let s of [-1,1]){
    box(0,y,s*.173,.484,.092,.017,wood,i===0?0xb1a185:cedar);
    box(s*.252,y,0,.019,.092,.36,wood,i===1?0xdfc297:0xcebc9e);
    for(let k of [-1,1])span([k*.208,y,.181*s],[k*.208,y,.184*s],.004,steel,0x6e5744,0,6);
   }
   box(0,.422,(i-1.5)*.094,.534,.023,.089,wood,i===2?0xe4dfd7:0xffeec9);
  }
  for(let s of [-1,1]){
   box(0,.32,s*.183,.19,.027,.008,frame,chrome);
   tube([[-.069,.32,s*.19],[-.06,.276,s*.209],[0,.269,s*.214],[.06,.276,s*.209],[.069,.32,s*.19]],.005,steel,0x766555);
  }
 }
 function flask(){
  form([[0,.002],[.05,.002],[.055,.014],[.055,.268],[.048,.285],[.032,.291],[.032,.313],[0,.313]],enamel,0x395e50);
  form([[.056,.005],[.056,.038],[.054,.042]],steel,chrome);
  form([[.055,.256],[.055,.265],[.045,.29],[.043,.292],[.043,.332],[.039,.34],[0,.34]],steel,0xcac7b8);
  form([[.045,.293],[.045,.305]],solid,0x2f3128);
  tube([[.053,.223,0],[.086,.202,0],[.087,.099,0],[.049,.076,0]],.009,solid,0x272a26);
 }
 function mug(c){
  form([[0,0],[.039,0],[.042,.007],[.044,.082],[.04,.082],[.039,.011],[0,.011]],enamel,c);
  form([[.044,.077],[.045,.081],[.044,.085],[.039,.085],[.039,.079]],solid,0x233638);
  tube([[.042,.067,0],[.071,.063,0],[.066,.033,0],[.041,.023,0]],.005,solid,c);
  span([0,.016,0],[0,.02,0],.039,solid,0x422a19,0,14);
 }
 function radio(){
  box(0,.071,0,.238,.142,.074,enamel,0x593520);
  box(0,.071,.039,.233,.134,.005,steel,chrome);
  box(-.043,.071,.043,.131,.115,.004,solid,black);
  for(let i=0;i<20;i++)box(-.043,.019+i*.00545,.046,.131,.0022,.004,steel,0xa38968);
  box(.068,.096,.044,.08,.057,.006,solid,0x2a2823);
  box(.068,.097,.048,.073,.039,.003,solid,0xc6ab6c);
  for(let i=0;i<17;i++)box(.036+.004*i,.106,.051,.001,.01-(i%4===0?0:.006),.001,solid,black);
  box(.078,.097,.052,.002,.029,.002,solid,0xa53613);
  for(let x of [.046,.089]){
   span([x,.039,.041],[x,.039,.061],.016,solid,black,0,14);
   span([x,.039,.06],[x,.039,.063],.012,steel,chrome,0,14);
  }
  tube([[-.092,.143,0],[-.083,.17,0],[.066,.176,0],[.088,.144,0]],.006,solid,black);
  span([-.103,.133,-.026],[-.179,.335,-.026],.003,steel,chrome);
  span([-.179,.335,-.026],[-.266,.56,-.026],.0017,steel,chrome);
  span([-.266,.56,-.026],[-.268,.57,-.026],.004,solid,black);
 }
 function can(){
  form([[0,0],[.029,0],[.033,.014],[.033,.142],[.028,.151],[.03,.154],[.028,.157],[0,.157]],steel,chrome,12);
  form([[.0335,.014],[.0335,.142]],label,white,12);
  box(0,.158,.012,.012,.001,.017,solid,black);
  box(0,.159,-.003,.009,.001,.017,steel,chrome);
 }
 at(2.42,0,6.33,1.68,deck);block(2.42,6.33,.94,.656);
 at(2.095,0,7.13,1.842,()=>{
  boxTable();at(-.111,.434,-.075,.18,radio);at(.146,.434,-.068,-.86,flask);
  at(.034,.434,.081,.38,()=>mug(0xe5e2cf));
  at(-.136,.434,.102,-.089,()=>{
   box(0,.009,0,.121,.017,.078,loom,0xa7543c);
   box(0,.009,.038,.116,.012,.002,solid,0xc5b699);
   box(.035,.019,0,.009,.002,.081,solid,0x342927);
  });
 });block(2.095,7.13,.42,.58);
 at(1.81,0,7.93,2.08,folding);block(1.81,7.93,.73,.76);
 at(2.265,0,7.731,1.02,()=>mug(0x447d78));
 at(2.82,.034,6.65,.373,can,PI/2);
 at(1.631,0,7.398,.177,can);
 for(let i=0;i<8;i++) {
  let a=rnd()*2*PI;
  at(2.43+.13*cos(a),.003,7.25+.13*sin(a),a*4,()=>{
   span([0,0,0],[.022,0,0],.003,solid,0xb47f41,0,5);
   span([.022,0,0],[.029,0,0],.003,solid,0x636058,0,5);
  });
 }
 for(const [mat,b] of batches){
  const g=new T.BufferGeometry();
  for(let k of ['position','normal','uv','color'])g.setAttribute(k,new T.Float32BufferAttribute(b[k],k==='uv'?2:3));
  g.setIndex(b.index);
  let mesh=new T.Mesh(g,mat);
  mesh.name='Sunset seating / '+mat.name;mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
 }
}
