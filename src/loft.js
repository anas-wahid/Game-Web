import * as THREE from 'three';

// Static batches in two zones, built in storey-local space.
export function addLoft(group,block){
 const {PI,cos,sin,abs,max,min,pow}=Math, V=(...p)=>new THREE.Vector3(...p);
 let seed=7144, R=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 const tex=new THREE.TextureLoader();
 const batches=new Map();
 function material(name,map=null,rough=.87,metalness=0){
   if(typeof map==='string'){
    map=tex.load('assets/'+map+'.jpg');
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
   }
   if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;}
   const m=new THREE.MeshStandardMaterial({name,map,roughness:rough,metalness,side:THREE.DoubleSide,vertexColors:true});
   return m;
 }
 const plain=material('Bakelite and paper'),iron=material('Oxidised fittings',null,.48,.55);
 const wood=material('Sawn oak','shelter/rough_wood');
 const rust=material('Distressed cabinet steel','rusty_metal_04_Diffuse',.72,.3);
 const cloth=material('Tarpaulin','shelter/canvas',.94);
 const wool=material('Plaid wool','shelter/wool',.98);
 const leather=material('Threadbare vinyl','shelter/leather_white');
 const distressed=material('Aged paint','concrete_layers_02_Diffuse',.68,.1);
 const brass=0xaf8d51,black=0x222526,metal=0x52504c,bone=0xe8d7ac;
 let matrix=new THREE.Matrix4();
 function put(x,y,z,angle,fn,tip=0,lean=0){
  const old=matrix;
  matrix=old.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip,angle,lean,'YXZ')).setPosition(x,y,z));
  fn();
  matrix=old;
 }
 function mesh(g,m,col,ao=null){
  if(!batches.has(m))batches.set(m,{position:[],normal:[],color:[],uv:[],index:[]});
  const b=batches.get(m),offset=b.position.length/3,c=new THREE.Color(col);
  g.applyMatrix4(matrix);
  const {position:p,normal:n,uv}=g.attributes;
  for(let j=0;j<p.count;j++){
   const shade=ao?ao[j]:1;
   b.position.push(p.getX(j),p.getY(j),p.getZ(j));
   b.normal.push(n.getX(j),n.getY(j),n.getZ(j)); b.uv.push(uv.getX(j),uv.getY(j));
   b.color.push(c.r*shade,c.g*shade,c.b*shade);
  }
  for(let j=0;j<(g.index?g.index.count:p.count);j++)b.index.push(offset+(g.index?g.index.getX(j):j));
  g.dispose();
 }
 function finish(){
  for(const [mat,b] of batches){
   const g=new THREE.BufferGeometry();
   for(const k of ['position','normal','color','uv'])g.setAttribute(k,new THREE.Float32BufferAttribute(b[k],k==='uv'?2:3));
   g.setIndex(b.index);
   const o=new THREE.Mesh(g,mat);
   o.name='Loft / '+mat.name;
   o.castShadow=o.receiveShadow=true;group.add(o);
  }
  batches.clear();
 }
 function box(x,y,z,w,h,d,m,c,tip=0,rot=0,lean=0){
  const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;
  if(m.map){
   const a=R(),b=R();
   for(let i=0;i<24;i++)uv.setXY(i,a+uv.getX(i)*(i<8?d:w),b+uv.getY(i)*(i>=8&&i<16?d:h));
  }
  mesh(g.rotateX(tip).rotateZ(lean).rotateY(rot).translate(x,y,z),m,c);
 }
 function rod(a,b,r,m,c,r2=r,n=7){
  const v=V(...a),u=V(...b).sub(v),mid=v.addScaledVector(u,.5);
  const g=new THREE.CylinderGeometry(r2,r,u.length(),n);
  mesh(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),u.normalize())).translate(...mid),m,c);
 }
 function cyl(x,y,z,r,h,m,c,n=13){rod([x,y-h*.5,z],[x,y+h*.5,z],r,m,c,r,n);}
 function wire(path,r,m,c){
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p=>V(...p))),path.length*2,r,5),m,c);
 }
 function sheet(nx,ny,m,col,fn){
  const g=new THREE.PlaneGeometry(1,1,nx,ny),{position,uv}=g.attributes,ao=[];
  for(let i=0;i<position.count;i++){
   const [x,y,z,u,v,k=1]=fn(uv.getX(i),uv.getY(i));
   position.setXYZ(i,x,y,z);uv.setXY(i,u,v);ao.push(k);
  }
  g.computeVertexNormals();mesh(g,m,col,ao);
 }
 function pad(x,y,z,w,h,d,m,c){
   const g=new THREE.BoxGeometry(w,h,d,10,5,9),p=g.attributes.position;
   const r=min(h*.41,.065),axis=(a,b)=>THREE.MathUtils.clamp(a,r-b/2,b/2-r);
   for(let i=0;i<p.count;i++){
    const o=V().fromBufferAttribute(p,i),a=V(axis(o.x,w),axis(o.y,h),axis(o.z,d));
    const q=o.sub(a).normalize();
    a.addScaledVector(q,r+.006*sin(a.z*56+cos(a.x*33))+.005*cos(a.x*37+a.z*8));
    p.setXYZ(i,x+a.x,y+a.y,z+a.z);
   }
   g.computeVertexNormals();mesh(g,m,c);
 }
 // A shop drawing, with flange elevations, a section through the shaft and a bill of parts.
 function draft(){
  const el=document.createElement('canvas');el.width=1024;el.height=768;
  const c=el.getContext('2d');
  c.fillStyle='#25536b';c.fillRect(0,0,1024,768);
  c.strokeStyle='#b1d8d6';c.fillStyle='#b1d8d6';c.lineWidth=1.6;c.font='13px monospace';
  const line=(x,y,a,b)=>{c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()};
  c.strokeRect(20,21,984,726);c.strokeRect(26,27,972,714);
  c.strokeRect(705,610,293,131);
  c.fillText('MILL NO. 04    /   TOOL DESIGN',718,633);
  c.fillText('DRIVE SHAFT      REV. 3',718,662);c.fillText('SECTION  5A       12 / 06 / 78',718,698);
  c.fillText('269-03-88       SCALE  1:4',718,728);
  for(const y of [640,676,709])line(705,y,998,y);
  for(let k=0;k<2;k++){
   c.save();c.translate(232+492*k,243);c.scale(1+0.31*k,1+0.31*k);
   for(let r of [23,28,55,60,91,128,136,160]){
    c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();
   }
   for(let j=0;j<12;j++){
    c.rotate(PI/6);c.beginPath();c.arc(108,0,8,0,2*PI);c.stroke();line(92,0,126,0);line(108,-14,108,14);
   }
   line(-173,0,175,0);line(0,-171,0,171);line(-164,-170,164,-170);
   c.fillText('420.50',-21,-174);c.fillText('FIG. 0'+(k+1),-27,181);c.restore();
  }
  for(let j=0;j<8;j++){
   const x=88+71*j,w=j===2?66:37,h=j%3===0?145:75;
   c.strokeRect(x,599-h/2,w,h);c.fillText(String(w*3),x,496);
   for(let k=0;k<14;k++)line(x,599-h/2+(h-17)*k/14,x+w,599-h/2+(h-17)*k/14+17);
  }
  line(60,599,670,599);line(88,512,620,512);line(88,694,620,694);
  for(let i=0;i<26000;i++){c.fillStyle=R()>.5?'#ffffff15':'#00000024';c.fillRect(1024*R(),768*R(),R()*3,1.2)}
  return material('Cyanotypes',new THREE.CanvasTexture(el));
 }
 const plan=draft();
 function plans(x,y,z,w,az=0,col=0xffffff,printed=true){
  put(x,y,z,az,()=>sheet(15,7,printed?plan:plain,col,(u,v)=>[(u-.5)*w,
   .001+.002*sin(u*9+v*2)+pow(abs(2*u-1),8)*(.02+.011*cos(v*8)),(.5-v)*w*.75,u,v,.89+.09*u]));
 }
 function rolled(x,y,z,a,length=.67){
  put(x,y,z,a,()=>{
   rod([-length/2,.032,0],[length/2,.032,0],.031,plain,bone,.031,12);
   for(const s of [-1,1])rod([s*length/2,.032,0],[s*(length/2+.002),.032,0],.021,plain,0x352f25);
   rod([-.007,.032,0],[.007,.032,0],.032,plain,0x886539);
  });
 }
 function cabinet(w,drawers,pull){
  const h=.128*drawers+.13,d=.84;
  box(0,h/2,0,w,h-.044,d,distressed,0x708578);
  box(0,h,0,w+.037,.046,d+.031,wood,0xb99672);
  box(0,.057,0,w-.09,.114,d-.04,iron,black);
  for(let j=0;j<drawers;j++){
   const y=.161+.128*j,q=j===pull?.42:R()*.033;
   if(q>.1){
    box(0,y-.044,.42+q/2,w-.08,.026,q,wood,0x92866b);
    for(let i of [-1,1])box(i*(w/2-.053),y,.42+q/2,.021,.092,q,plain,0x323734);
    box(0,y-.016,.42+q/2,w*.72,.031,q*.95,plain,bone);
    plans(.11,y,.42+q/2,.42,-.08);
   }
   box(0,y,.421+q,w-.046,.118,.041,distressed,0x9ba89a);
   box(0,y,.445+q,.143,.055,.008,iron,brass);
   box(0,y,.45+q,.117,.031,.006,plain,bone);
   for(const k of [-1,1]){
    let x=k*w*.3;
    box(x,y,.49+q,.196,.017,.018,iron,0xb9bcb8);
    for(const s of [-1,1])box(x+.086*s,y,.463+q,.018,.021,.055,iron,metal);
   }
  }
  return h+.025;
 }
 function taskLamp(){
  cyl(0,.015,0,.093,.03,iron,black);
  const joints=[[0,.03,0],[-.27,.45,0],[.17,.61,.03]];
  for(let i=0;i<2;i++)for(const q of [-.017,.017]){
   let a=joints[i].slice(),b=joints[i+1].slice();a[2]+=q;b[2]+=q;rod(a,b,.009,iron,black);
  }
  for(let [x,y,z] of joints)rod([x,y,z-.035],[x,y,z+.035],.018,iron,brass);
  rod([.17,.61,.03],[.217,.507,.07],.047,iron,0x254941,.115,16);
  rod([.217,.507,.07],[.22,.503,.07],.11,plain,0x8f875f,.11,16);
  wire([[0,.011,0],[-.17,.005,-.14],[-.36,-.043,-.263],[-.48,-.38,-.32]],.004,plain,black);
 }
 function board(){
  for(let s of [-1,1]){
   const x=.492*s;
   box(x,.042,0,.084,.084,.82,rust,0x838282);
   for(let k of [-1,1])rod([x,.055,k*.323],[x,.92,0],.033,distressed,0x707b72);
   rod([x-.06,.88,0],[x+.06,.88,0],.052,iron,metal);
  }
  box(0,.37,0,1.02,.066,.068,rust,0x686f68);
  put(0,.966,0,0,()=>{
   box(0,0,0,1.64,.067,1.122,wood,0xd5a769);
   box(0,.055,.559,1.64,.048,.04,wood,0xaf8853);
   plans(-.012,.036,-.02,1.19,.012);
   box(-.735,.071,0,.048,.015,1.08,plain,0xb59b63);
   box(-.014,.085,-.285,1.485,.024,.047,plain,0x97723d);
   for(let s of [-1,1])box(s*.57,.061,-.43,.074,.003,.029,plain,bone,0,.3*s);
   for(let i=0;i<5;i++)rod([.048*i,.053,.51],[.048*i+.154,.053,.492],.005,plain,0xd39e39);
  },.63);
 }
 function chair(){
  for(let s of [-1,1]){
   for(let a of [-1,1])rod([s*.219,.017,a*.227],[s*.186,.47,a*.177],.015,iron,metal);
   rod([s*.193,.37,-.176],[s*.193,.901,-.255],.016,iron,metal);
   rod([s*.18,.428,-.208],[s*.18,.428,.211],.016,iron,metal);
  }
  pad(0,.474,.003,.448,.08,.431,leather,0x5b3327);
  put(0,.795,-.212,0,()=>pad(0,0,0,.47,.211,.07,leather,0x6b4133),-.10);
 }
 put(-4.39,0,-8.36,1.33,board);block(-4.39,-8.36,1.37,1.82);
 put(-3.27,0,-8.17,-1.36,chair);block(-3.27,-8.17,.55,.55);
 put(-5.395,0,-11.24,PI/2,()=>{
  const h=cabinet(1.89,8,5);put(-.59,h,-.095,0,taskLamp);rolled(.29,h,.24,.1);rolled(.39,h,.111,.03);
 });block(-5.28,-11.24,1.25,1.93);
 put(-5.36,0,-4.69,PI/2,()=>{
  const h=cabinet(1.86,5,1);plans(-.43,h,.017,.67,.09);for(let i=0;i<6;i++)rolled(.316,h,.31-i*.089,.042*i);
 });block(-5.2,-4.69,1.4,1.89);
 put(3.37,0,-3.43,PI-.21,board);block(3.37,-3.43,1.88,1.36);
 put(2.84,0,-4.65,.58,chair);block(2.84,-4.65,.57,.57);
 put(2.4,0,-13.34,.027,()=>{
  const h=cabinet(1.88,7,4);put(-.59,h,-.1,-.36,taskLamp);plans(.19,h,.02,.835,.13);
  rolled(.443,h,-.262,-.06);
 });block(2.4,-13.18,1.96,1.31);
 for(let i=0;i<22;i++)plans(-4.13+1.71*R(),.006+i*.0004,-11.51+7.63*R(),.24+R()*.37,R()*4,i%5?0xdaccad:0xffffff,i%5===0);
 for(let i=0;i<5;i++)rolled(-3.6+.2*i,.002,-10.012-i*.16,.88*R(),.72);
 put(4.61,.233,-5.1,2.7,chair,0,PI/2);block(4.61,-5.1,.96,.67);
 finish();
 // A full-size A-frame shelter with stitched rain fly, improvised ridge poles and tie-outs.
 function tent(){
  const slope=1.49,depth=2.57;
  const ridge=t=>1.99-.22*sin(PI*t);
  const point=(side,u,v)=>{
   const crease=sin(v*19+u*1.4)+.63*sin(34*v+u*3.1)+.41*cos(v*59-2*u);
   const p=u*.79+.21*sin(u*PI*.5);
   const x=side*(p*slope-.076*sin(u*PI)+.028*crease*u);
   const z=(v-.5)*depth+.016*sin(14*u+2*v);
   const y=ridge(v)*(1-p)+p*.096-.047*sin(PI*u)+.035*crease*p;
   return [x,max(.023,y),z,u*2.06,v*2.51,.83+.087*crease+.071*cos(14*u+v*7)-.18*p];
  };
  for(let s of [-1,1]){
   sheet(26,46,cloth,s===1?0x9c753b:0x637f76,(u,v)=>point(s,u,v));
   for(let v of [0,.50,1]){
    wire(Array.from({length:18},(_,i)=>point(s,i/17,v)),.009,cloth,0x382d1c);
   }
   wire(Array.from({length:23},(_,i)=>point(s,1,i/22)),.012,cloth,0x403d2b);
   for(let j=0;j<3;j++){
    const anchor=[s*1.694,.032,(j-1)*1.366];
    rod(point(s,.79,j/2),anchor,.005,cloth,bone);
    rod([anchor[0],0,anchor[2]],[anchor[0]+s*.038,.13,anchor[2]],.015,iron,metal);
   }
  }
  for(let s of [-1,1]){
   const z=s*(depth/2-.038);
   for(let i of [-1,1])rod([1.379*i,.018,z],[0,ridge(0)-.021,z],.028,wood,0xccaf85);
  }
  wire(Array.from({length:22},(_,j)=>[0,ridge(j/21)+.005,(j/21-.5)*depth]),.013,cloth,bone);
  sheet(20,18,cloth,0x8c8161,(u,v)=>[(u-.5)*2.74*(1-v),.04+v*1.86,-1.22+.032*sin(u*28+v),u*2.4,v*1.9,.52+.10*cos(u*28+v)]);
  // Rubber groundsheet, foam pad, loose quilt and a stuff sack.
  box(0,.022,0,2.74,.036,2.66,cloth,0x323a37);
  pad(-.064,.112,.028,1.61,.165,2.16,cloth,0xb9ab8f);
  pad(-.32,.291,-.682,.79,.201,.42,cloth,bone);
  pad(.42,.283,-.717,.624,.196,.414,cloth,0x877d62);
  sheet(33,35,wool,0xe4c398,(u,v)=>{
   const k=sin(u*23+3*sin(v*3.2))+cos(v*27+u*5)+.51*sin(u*43-v*19);
   return [(u-.5)*1.59+.058*sin(v*8),.305+.039*k-.115*pow(abs(u*2-1),7),1.223-v*1.60+.09*cos(u*11),2*u,v*2,.85+.095*k];
  });
  rod([.94,.175,.497],[.91,.175,1.09],.133,cloth,0x8e4220,.125,14);
  for(let z of [.621,.968])rod([.925,.174,z],[.925,.174,z+.033],.141,plain,black,.142,15);
 }
 function stool(){
  for(let side of [-1,1])for(let s of [-1,1])rod([side*.174,.019,s*.237],[side*.167,.411,-s*.203],.014,iron,metal);
  for(let s of [-1,1])rod([-.18,.406,.205*s],[.18,.406,.205*s],.021,wood,0xf9cd82);
  sheet(7,12,cloth,0xb68045,(u,v)=>[(u-.5)*.34,.426-.072*sin(v*PI)+.008*cos(12*u)*sin(v*PI),.422*(v-.5),u,v,.87+.13*cos(u*12)]);
 }
 function crate(){
  for(let s of [-1,1]){
   for(let j=0;j<4;j++){
    box(0,.055+j*.102,s*.246,.741,.083,.021,wood,0xf1cfad);
    box(s*.352,.055+j*.102,0,.024,.083,.482,wood,0xd9b080);
   }
   for(let i of [-1,1])box(i*.312,.212,s*.205,.062,.392,.061,wood,0xcc9864);
  }
  for(let i=0;i<5;i++)box(0,.417,-.202+.101*i,.739,.025,.096,wood,0xe1bc96);
 }
 function enamel(x,y,z,r,h,c){
  cyl(x,y+h*.5,z,r,h,plain,c,16);
  cyl(x,y+h-.006,z,r+.002,.011,iron,metal,16);
  cyl(x,y+h+.001,z,r-.006,.003,plain,0x281a12,14);
  wire([[x+r*.92,y+h*.8,z],[x+r*1.64,y+h*.81,z],[x+r*1.75,y+h*.4,z],[x+r*.96,y+h*.27,z]],r*.09,plain,c);
 }
 function stove(){
  const red=0x9a341d;
  cyl(0,.139,0,.129,.272,distressed,red,18);
  for(let y of [.017,.144,.267])cyl(0,y,0,.135,.019,iron,metal,16);
  cyl(0,.294,0,.049,.059,iron,brass);
  cyl(0,.34,0,.103,.036,iron,black);
  for(let j=0;j<4;j++)put(0,0,0,j*PI/2,()=>box(.085,.372,0,.122,.029,.014,iron,metal));
  // Enamel pot and soot-stained lid.
  cyl(0,.48,0,.144,.185,plain,0x648476,22);
  cyl(0,.405,0,.145,.042,iron,0x343333,22);
  cyl(0,.574,0,.148,.021,iron,metal,21);
  rod([0,.58,0],[0,.604,0],.143,plain,0x597369,.068,19);cyl(0,.622,0,.032,.034,plain,black);
  for(let k of [-1,1])wire([[.134*k,.529,-.059],[.194*k,.534,-.042],[.194*k,.534,.042],[.134*k,.529,.059]],.009,iron,black);
 }
 function canteen(x,z,c){
  cyl(x,.132,z,.056,.264,plain,c,16);
  rod([x,.264,z],[x,.3,z],.056,iron,metal,.026,14);cyl(x,.31,z,.026,.036,plain,black);
 }
 put(3.19,0,1.81,-1.97,tent);block(3.19,1.81,3.24,3.64);
 put(.52,0,1.07,-.33,stove);block(.52,1.07,.39,.42);
 put(.762,0,2,.27,()=>{
  crate();
  enamel(-.188,.434,.093,.047,.097,0xb0c9c7);
  enamel(-.056,.434,-.062,.051,.095,0xbeaf8a);
  box(.202,.45,.084,.162,.035,.239,cloth,0x604328,0,.21);
  box(.201,.475,.087,.145,.016,.205,plain,bone,0,.29);
 });block(.762,2,.81,.596);
 put(-.571,0,.56,-1.04,stool);block(-.571,.56,.526,.54);
 put(.88,0,3.382,1.79,stool);block(.88,3.382,.526,.54);
 canteen(.102,1.639,0x697a66);canteen(.219,1.523,0x526b7c);
 put(3.611,0,4.148,.14,crate);block(3.611,4.148,.815,.579);
 // A rope line and a windbreak hung against the beam.
 const line=t=>[-5.887+t*5.83,2.446+.26*t-.389*sin(PI*t),7.999-.316*sin(PI*t)];
 wire(Array.from({length:17},(_,i)=>line(i/16)),.009,cloth,0xb9a481);
 for(const [a,w,len,color] of [[.056,.18,1.57,0xd3c6af],[.293,.091,.61,0x7c4636],[.435,.21,1.26,0x556967],[.711,.108,.82,0x9b845d]]){
  const hang=(u,v)=>{
   const [x,y,z]=line(a+w*u),k=sin(26*u+v*2.1)+.66*cos(37*u-v*2)+.49*cos(13*u+v);
   return [x+.061*sin(v*2)*sin(u*7),y-v*len-.081*sin(u*PI)+v*.04*k,z+k*(.016+v*.041)+.11*v,u*w*9,v*len*1.39,(.83+.106*k)*(v>.91&&v<.964?.49:1)];
  };
  sheet(32,18,cloth,color,hang);
  for(const s of [.06,.94])box(...line(a+w*s),.022,.101,.035,wood,0xf4cc87,.15);
  wire(Array.from({length:22},(_,j)=>hang(j/21,1)),.007,cloth,color);
 }
 put(-4.9,0,8.877,-.38,crate);
 put(-4.96,.435,8.826,-.49,crate);block(-4.9,8.85,.91,.81);
 finish();
}
