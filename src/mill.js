import * as T from 'three';

const loader = new T.TextureLoader();
const maps = {};
function texture(name,srgb=true) {
 if (!maps[name]) {
  const t=maps[name]=loader.load('assets/'+name);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;
  if(srgb) t.colorSpace=T.SRGBColorSpace;
 }
 return maps[name];
}
export function addMill(scene,block,storey=0){
 let seed=4258+storey*733;
 const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 const pick=(a,b)=>a+(b-a)*rand();
 const V=(...a)=>new T.Vector3(...a);
 const batches=new Map();
 function mat(name,tex,scale,tint=0xffffff,bump=0.6,settings={}){
  let m=new T.MeshStandardMaterial({color:tint,roughness:.94,vertexColors:true,...settings});
  m.name=name;
  if(tex) {
   m.map=texture(tex.includes('.')?tex:tex+'_Diffuse.jpg');
   if(bump) {
    m.normalMap=texture((tex.includes('.')?'concrete_layers_02':tex)+'_nor_gl.jpg',false);
    m.normalScale.setScalar(bump);
    if(tex.includes('.')) {m.normalMap=m.normalMap.clone(); m.normalMap.repeat.set(3,2);}
   }
  }
  m.userData.scale=scale;
  batches.set(m,{position:[],normal:[],uv:[],color:[]});
  return m;
 }
 const concrete=mat('Shuttering','concrete_layers_02',2.65,0xf3efea,.92);
 const joist=mat('Board form','concrete_layers_02',2.2,0xbfb9b5,1.1);
 const old=mat('Render','plaster_brick_01',2.7,0xd1d8e1,.8);
 const bricks=mat('Kiln brick','broken_brick_wall',1.68,0xc6b7ad,.85);
 const white=mat('Lime wash','painted_worn_brick',2.45,0xd1d8dd,1.1);
 const metal=mat('Window steel','rusty_metal_04',1.45,0x8b8882,0,{roughness:.61,metalness:.55});
 const frame=mat('Oxidised enamel','rusty_metal_04',.7,0x525856,0,{roughness:.58,metalness:.55});
 const glass=mat('Remnant panes','concrete_layers_02',2,0xa8bed2,0,{roughness:.25,metalness:.15,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide});
 const hero=mat('Silver paint','throwup.png',1,0xfffaff,.3);
 const hare=mat('Whitewashed brick','hare.png',1,0xffffff,.25);
 const raven=mat('Assembly','raven.png',1,0xc9cfd5,.35);
 const ground=mat('Factory floor','concrete_floor_worn_02',3.65,0xe9ecf4,.88);
 ground.roughnessMap=texture('concrete_floor_worn_02_Rough.jpg',false);
 ground.roughness=.88;
 ground.userData.detail=texture('damaged_concrete_floor_03_Diffuse.jpg');
 ground.userData.crack=texture('cracked_concrete_Diffuse.jpg');
 const door=mat('Roller','rusted_shutter',3.75,0xbcb9b2,.7,{roughness:.67,metalness:.3});
 const crust=mat('Fracture','damaged_concrete_floor_03',.75,0xdd9162,1.6);
 const cap=mat('Loose aggregates','damaged_concrete_floor_03',.92,0xe8e8ed,1);
 function face(m, a,b,c,d, level=1, coords=null){
  const B=batches.get(m),n=V().crossVectors(V().subVectors(b,a),V().subVectors(c,a)).normalize();
  const scale=m.userData.scale;
  const vert=Math.abs(n.y)>.65, side=Math.abs(n.x)>.65;
  for(const i of (d?[0,1,2,0,2,3]:[0,1,2])){
   let p=[a,b,c,d][i];
   B.position.push(p.x,p.y,p.z);
   B.normal.push(n.x,n.y,n.z);
   if(coords) B.uv.push(...coords[i]);
   else B.uv.push((side?p.z:p.x)/scale, (vert?-p.z:p.y)/scale);
   B.color.push(level,level,level);
  }
 }
 // Axis-aligned slabs, piers and glazing bars share continuous, metre-scaled UVs.
 function box(m,x,y,z,w,h,d,level=1,rot=null,jitter=0){
  let p=[];
  for(let i=0;i<8;i++) {
   let q=V(w*((i&1)-.5),h*(((i>>1)&1)-.5),d*(((i>>2)&1)-.5));
   if(jitter) q.add(V(pick(-1,1),pick(-1,1),pick(-1,1)).multiplyScalar(jitter));
   if(rot) q.applyQuaternion(rot);
   p.push(q.add(V(x,y,z)));
  }
  for(let ids of [[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[2,6,7,3],[4,0,1,5]]){
   face(m,...ids.map(i=>p[i]),level);
  }
 }
 function bar(m,a,b,w,d=w){
  const dir=b.clone().sub(a),c=a.clone().lerp(b,.5);
  box(m,c.x,c.y,c.z,w,dir.length(),d,1,new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
 }
 const decal=(m,l,r,h)=>face(m,l,r,r.clone().add(V(0,h,0)),l.clone().add(V(0,h,0)),1,[[0,0],[1,0],[1,1],[0,1]]);
 // Slabs and structure
 // The two shells meet at the edges of a continuous, open stairwell.
 function slab(m,y,h,cut){
  const x0=-18.35,x1=6.35,z0=-14.2,z1=10.2;
  function part(xa,xb,za,zb){
    box(m,(xa+xb)/2,y,(za+zb)/2,xb-xa,h,zb-za);
  }
  if(!cut)return part(x0,x1,z0,z1);
  part(x0,x1,z0,-11.42);
  if(m===joist&&storey===2){
    part(x0,x1,-7.58,-.89);
    part(x0,.79,-.89,2.35);
    part(3.5,x1,-.89,2.35);
    part(x0,x1,2.35,z1);
  } else part(x0,x1,-7.58,z1);
  part(x0,.35,-11.42,-7.58);
  part(5.80,x1,-11.42,-7.58);
 }
 slab(ground,-.095,.19,true);
 slab(joist,4.655,.21,true);
 box(concrete,0,4.32,-2,.46,.48,24);
 box(concrete,5.86,4.28,-2,.32,.55,24);
 // The party wall has two openings, one at each end of the extended floor.
 for(let [a,b] of [[-14,-11.02],[-7.98,5.84],[7.76,10]]){
  box([white,old,white][storey],-6.19,2.275,(a+b)/2,.38,4.55,b-a);
  block(-6.19,(a+b)/2,.38,b-a);
 }
 for(let [a,b] of [[-11.02,-7.98],[5.84,7.76]]){
  box(joist,-6.19,3.78,(a+b)/2,.46,1.54,b-a);
  for(let z of [a,b])box(metal,-6.19,1.54,z,.459,3.08,.095);
  box(frame,-6.19,3.01,(a+b)/2,.48,.105,b-a);
 }
 const [a0,b0]=[[-6,0],[-6,1.5],[-1,6]][storey];
 box(storey===2?bricks:old,(a0+b0)*.5,2.27,-2,b0-a0,4.54,.30);
 block((a0+b0)*.5,-2,b0-a0,.3);
 if(!storey){
  for(let [a,b,base] of [[9.99,7.76,0],[5.84,-1.98,0],[7.76,5.84,3.09]]){
   const u=z=>(9.99-z)/11.97;
   face(hare,V(-5.993,base,a),V(-5.993,base,b),V(-5.993,4.55,b),V(-5.993,4.55,a),1,
    [[u(a),base/4.55],[u(b),base/4.55],[u(b),1],[u(a),1]]);
  }
  decal(hero,V(-6,0,-1.844),V(0,0,-1.844),4.17);
  block(-5.8,5,.67,1.3);
 }else{
  const art=mat('Upper murals','upper.png',1,0xffffff,.38);
  const v=storey===1?.504:.005;
  const pt=(x,y)=>V(x,y,-1.84);
  face(art,pt(a0,0),pt(b0,0),pt(b0,4.08),pt(a0,4.08),1,[[.003,v],[.997,v],[.997,v+.49],[.003,v+.49]]);
  box(joist,(a0+b0)*.5,.10,-2.003,b0-a0,.20,.33);
  box(concrete,storey===1?1.52:-1.02,2.04,-2,.23,4.08,.36);
  block(storey===1?1.52:-1.02,-2,.23,.36);
 }
 for(let z of [-12,-7,-2,3,8]){
  box(concrete,0,4.325,z,12,.49,.46);
  box(concrete,0,2.04,z,.48,4.08,.48);
  box(joist,-5.94,2.045,z,.34,4.09,.49);
  block(0,z,.48,.48); block(-5.94,z,.34,.49);
  // pilaster foot and stepped corbel
  box(joist,0,.11,z,.523,.22,.522);
  box(concrete,0,4.035,z,.75,.2,.75);
  box(concrete,0,3.855,z,.61,.16,.61);
  const m=mat('Pier numbers '+z,null,1,0xffffff,0,{transparent:true,depthWrite:false});
  let canvas=document.createElement('canvas');canvas.width=176;canvas.height=768;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=['#1c5355','#853c21','#a16b1b'][storey];ctx.fillRect(0,335,176,433);
  ctx.fillStyle='#212324';ctx.font='bold 143px impact, sans-serif';ctx.textAlign='center';
  ctx.fillText(String((storey+1)*10+(z+12)/5+1),88,255,152);
  ctx.fillStyle='#242121';ctx.fillRect(0,305,176,15);
  ctx.fillStyle='#d3ab58';ctx.fillRect(0,320,176,22);
  ctx.globalCompositeOperation='destination-out';
  for(let i=0;i<6400;i++){
   ctx.globalAlpha=rand()*.91;ctx.fillRect(rand()*176,rand()*768,rand()*3,rand()*5);
  }
  m.map=new T.CanvasTexture(canvas); m.map.colorSpace=T.SRGBColorSpace;
  for(let sign of [-1,1]){
   decal(m,V(-.24*sign,0,z+.242*sign),V(.24*sign,0,z+.242*sign),2.16);
   decal(m,V(.242*sign,0,z+.24*sign),V(.242*sign,0,z-.24*sign),2.16);
  }
 }
 // Back loading door, its steel rails and a low brick return
 if(storey===0){
 box(old,0,2.27,10.22,12,4.54,.44);
 box(door,2.55,1.83,9.964,4.35,3.66,.07);
 for(let x of [.32,4.78]) box(metal,x,1.94,9.88,.17,3.88,.24);
 box(frame,2.55,3.84,9.77,4.71,.4,.45);
 for(let y of [.1, .18,3.48]) box(frame,2.55,y,9.9,4.33,.063,.065);
 for(let x of [1.7,3.4]) {
  box(frame,x,.67,9.846,.34,.03,.032);
  for(let d of [-.147,.147])box(frame,x+d,.67,9.89,.038,.038,.09);
 }
 }else{
  box(storey===2?old:white,-3.0,2.275,10.21,6,4.55,.42);
  windowBay(0,5.63,2);
  box(concrete,5.815,2.275,10.12,.37,4.55,.29);
 }
 // Window bays. A few surviving triangles of dusty glass remain attached to the steel.
 function windowBay(a,b,back=0){
  const sill=.84, top=3.99, w=b-a, mid=(a+b)*.5;
  const B=(m,z,y,x,d,h,t)=>back===3?box(m,-12-x,y,z,t,h,d):back?box(m,z,y,back===2?10+(x-6):-14-(x-6),d,h,t):box(m,x,y,z,t,h,d);
  const pt=(z,y)=>back===3?V(-18.13,y,z):back?V(z,y,back===2?10.13:-14.13):V(6.13,y,z);
  B(bricks,mid,sill/2,6.15,w,sill,.32);
  B(concrete,mid,sill,6.105,w,.105,.49);
  B(concrete,mid,4.275,6.14,w,.57,.34);
  let nx=Math.round(w/.68), ny=5;
  let stepX=w/nx, stepY=(top-sill)/ny;
  for(let i=0;i<=nx;i++){
   let z=a+i*stepX;
   let thick=i%3===0||i===nx;
   B(frame,z,(top+sill)/2,6.135,thick?.063:.026,top-sill,thick?.105:.05);
   if(thick) B(metal,z,(top+sill)/2,6.073,.063,top-sill,.022);
  }
  for(let j=0;j<=ny;j++){
   let y=sill+j*stepY;
   B(frame,mid,y,6.14,w,j===3?.062:.03,.071);
   if(j===ny) continue;
   for(let i=0;i<nx;i++){
    let l=a+i*stepX;
    let chance=rand();
    const P=(u,v)=>pt(l+stepX*u,y+stepY*v);
    if(chance<.14) face(glass,P(0,0),P(1,0),P(1,1),P(0,1));
    else if(chance<.74){
     let top=rand()>.5?1:0;
     let cut=pick(.06,.98);
     face(glass,P(0,top),P(1,top),P(cut,Math.abs(top-pick(.06,.35))),null);
     face(glass,P(0,top),P(cut,Math.abs(top-pick(.04,.28))),P(0,Math.abs(top-pick(.09,.93))),null);
    }
   }
  }
 }
 for(const [a,b] of [[-13.9,-9.85],[-9.23,-5.05],[.85,4.78],[5.38,9.7]]) windowBay(a,b);
 for(const [a,b] of [[-14,-13.9],[-9.85,-9.23],[-5.05,-4.46],[.46,.85],[4.78,5.38],[9.7,10]]){
  box(concrete,6.11,2.275,(a+b)/2,.5,4.55,b-a);
 }
 if(!storey){
  box(white,2.65,2.275,-14.2,6.7,4.55,.4);
  decal(raven,V(-.70,0,-13.993),V(6,0,-13.993),4.55);
 }else{
  box(storey===1?old:bricks,2.65,2.275,-14.2,6.7,4.55,.4);
 }
 box(concrete,-5.70,2.275,-14.18,.6,4.55,.36);
 windowBay(-5.4,-.7,true);
 if(storey===1){
  windowBay(-4.46,.46);
 }else{
 // Spalled opening. Lay up broken courses from the two sides, leaving a ragged arch.
 box(concrete,6.12,4.28,-2,.42,.55,5.1);
 for(let j=0;j<37;j++) {
  let y=.056+j*.108;
  let aa=-4.46+pick(.10,.42)+(j<5?.17*(6-j):j>20?.28:0)+(j>30?.25:0);
  let bb=.46-pick(.09,.49)-(j<13?(13-j)*.092:.04)-(j>26?.116*(j-26):0);
  if(j===0)aa=bb=-2;
  else if(j<5){aa+=pick(0,.63)/j;bb-=pick(0,.25)/j;}
  for(let side of [-1,1]){
   let start=side<0?-4.46:.46, end=side<0?aa:bb;
   for(let k=0;k<15;k++){
    const l=Math.min(Math.abs(end-start),k===0&&j%2?.14:pick(.22,.31));
    const q=new T.Quaternion().setFromEuler(new T.Euler(pick(-.033,.033),pick(-.072,.072),pick(-.05,.05)));
    box(rand()<.17?cap:crust,6.127+pick(-.023,.023),y,start-side*l*.5,.34+pick(-.036,.03),.107,l,pick(.66,1.26),q,.014);
    start-=side*l;
    if(Math.abs(end-start)<.012)break;
   }
  }
 }
 for(let j=0;j<12;j++){
  let a=V(pick(5.93,6.24),3.99,pick(-3.9,-.1)),b=a.clone().add(V(pick(-.09,.08),-pick(.14,.73),pick(-.22,.22)));
  bar(metal,a,b,.016);bar(metal,b,b.clone().add(V(pick(-.09,.09),-pick(.13,.4),pick(-.31,.31))),.016);
 }
 for(let i=0;i<45;i++) {
  let z=pick(-4.31,.42);
  let q=new T.Quaternion().setFromEuler(new T.Euler(pick(-.32,.32),pick(-3,3),pick(-.42,.42)));
  box(rand()<.55?crust:cap,pick(5.42,6.23),pick(.012,.12),z,pick(.13,.36),pick(.08,.21),pick(.13,.42),pick(.52,1.03),q,.046);
 }
 block(5.95,-2,1.1,4.87);
 // Distorted edge of an old steel frame and a torn section of its transom
 bar(metal,V(6.03,4,-4.06),V(5.67,.05,-3.69),.072,.075);
 bar(frame,V(6.03,3.91,-4.05),V(5.87,3.66,-1.05),.06);
 bar(metal,V(5.91,3.82,-2.47),V(5.73,2.98,-2.41),.039);
 bar(metal,V(5.73,2.98,-2.41),V(5.50,2.75,-2.53),.037);
 bar(frame,V(5.89,3.15,-3.92),V(5.62,2.99,-2.22),.04);
 }
 // Glazing continues around the west facade. Larger piers frame the openings.
 for(let i=0;i<5;i++){
  const z=-14+4.8*i;
  windowBay(z+.25,z+4.55,3);
  box(concrete,-18.08,2.275,z,.5,4.55,.5);
 }
 box(concrete,-18.08,2.275,10,.5,4.55,.5);
 for(const side of [1,2]){
  const z=side===1?-14.15:10.15;
  for(let x of [-17.83,-12.15,-6.57])box(concrete,x,2.275,z,.53,4.55,.43);
  windowBay(-17.59,-12.4,side);
  windowBay(-11.9,-6.74,side);
 }
 for(let z of [-12,-7,-2,3,8]){
  box(concrete,-12.06,4.32,z,12.04,.48,.46);
  for(let x of [-15.31,-8.88]){
   box(storey===1?bricks:concrete,x,2.04,z,.43,4.08,.43);
   block(x,z,.45,.45);
   box(joist,x,.17,z,.55,.34,.55);
   box(joist,x,3.98,z,.73,.30,.73);
   box(joist,x,3.77,z,.57,.15,.57);
  }
 }
 for(let x of [-15.31,-8.88])box(joist,x,4.305,-2,.43,.46,24);
 for(const [m,B] of batches) {
  if(!B.position.length)continue;
  let g=new T.BufferGeometry();
  for(let k in B)g.setAttribute(k,new T.Float32BufferAttribute(B[k],k==='uv'?2:3));
  let mesh=new T.Mesh(g,m);
  mesh.name=m.name;
  scene.add(mesh);
 }
}
