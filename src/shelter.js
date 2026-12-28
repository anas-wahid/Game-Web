import * as THREE from 'three';

// Coordinates and measurements in metres. The two areas are batched separately
// so the distant furniture can be culled independently of the sleeping space.
export function addShelter(scene, block) {
  const {sin,cos,max,min,abs,sqrt,pow,exp,PI}=Math;
  const V=(...p)=>new THREE.Vector3(...p);
  const clamp=(x,l=0,h=1)=>min(h,max(l,x));
  const gaussian=x=>exp(-x*x);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const loader=new THREE.TextureLoader();
  function tex(file,normal=false) {
    const t=loader.load('assets/shelter/'+file+'.jpg');
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=4;
    if(!normal)t.colorSpace=THREE.SRGBColorSpace;
    return t;
  }
  function finish(name,roughness, metalness=0, map, strength=0, reversible=false) {
    const mat=new THREE.MeshStandardMaterial({
      name, color:0xffffff, vertexColors:true, roughness,metalness,
      side:reversible?THREE.DoubleSide:THREE.FrontSide
    });
    if(map)mat.map=tex(map);
    if(strength) {
      mat.normalMap=tex(map+'_n',true);
      mat.normalScale.setScalar(strength);
    }
    return mat;
  }
  const wood=finish('Rough pallet wood',.93,0,'rough_wood',.65);
  const hide=finish('Cracked leather',.7,0,'leather_white',.82);
  const ticking=finish('Mattress ticking',1,0,'ticking');
  const wool=finish('Wool check',1,0,'wool',0,true);
  const cloth=finish('Canvas',.99,0,'canvas',0,true);
  const metal=finish('Pressed steel',.45,.78), plain=finish('Hardware',.71);
  const print=finish('Labels',.6,0,'labels');
  const bottle=finish('PET',.25,.27);
  const batches=new Map();
  let frame=new THREE.Matrix4(),seed=69083;
  function random(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
  function at(x,y,z,ry,fn,rx=0,rz=0){
    const prev=frame;
    const mat=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
    frame=prev.clone().multiply(mat.setPosition(x,y,z));
    fn(); frame=prev;
  }
  function add(g,mat,col,fade) {
    if(!batches.has(mat))batches.set(mat,{position:[],normal:[],uv:[],color:[],index:[]});
    const b=batches.get(mat),offset=b.position.length/3,c=new THREE.Color(col);
    g.applyMatrix4(frame);
    const {position,normal,uv}=g.attributes;
    for(let i=0;i<position.count;i++){
      b.position.push(position.getX(i),position.getY(i),position.getZ(i));
      b.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      b.uv.push(uv.getX(i),uv.getY(i));
      const f=fade?fade[i]:1;
      b.color.push(c.r*f,c.g*f,c.b*f);
    }
    const index=g.index;
    for(let i=0;i<(index?index.count:position.count);i++)b.index.push(offset+(index?index.getX(i):i));
    g.dispose();
  }
  function pack(name) {
    for(const [mat,b] of batches){
      const g=new THREE.BufferGeometry();
      for(const attr of ['position','normal','uv','color'])
        g.setAttribute(attr,new THREE.Float32BufferAttribute(b[attr],attr==='uv'?2:3));
      g.setIndex(b.index);
      const mesh=new THREE.Mesh(g,mat);
      mesh.name=name+' / '+mat.name;
      mesh.castShadow=mesh.receiveShadow=true;
      scene.add(mesh);
    }
    batches.clear();
  }
  function box(x,y,z,w,h,d,mat,col,rx=0,ry=0,rz=0){
    const g=new THREE.BoxGeometry(w,h,d),{uv}=g.attributes;
    if(mat===wood||mat===cloth){
      const a=random(),b=random();
      for(let i=0;i<24;i++){
        const u=(i<8?d:w)*uv.getX(i),v=((i>=8&&i<16)?d:h)*uv.getY(i);
        uv.setXY(i,a+(h>w&&h>d?v:u)*.79,b+(h>w&&h>d?u:v)*1.05);
      }
    }
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    add(g,mat,col);
  }
  function tube(points,radius,mat,col,closed=false,sides=5) {
    const path=new THREE.CatmullRomCurve3(points.map(p=>V(...p)),closed);
    add(new THREE.TubeGeometry(path,max(8,Math.ceil(points.length*1.22)),radius,sides,closed),mat,col);
  }
  function revolve(profile,mat,col,segments=14,label=-1) {
    const g=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),segments);
    if(label>=0){
      const uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+.25,1-(label+.982-.964*uv.getY(i))*.25);
    }
    add(g,mat,col);
  }
  function cyl(x,y,z,r,h,mat,col,n=14,rx=0,rz=0) {
    add(new THREE.CylinderGeometry(r,r,h,n).rotateX(rx).rotateZ(rz).translate(x,y,z),mat,col);
  }
  function sheet(nx,ny,sample,mat,col) {
    const pos=[],uv=[],shade=[],index=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const [x,y,z,u,v,f]=sample(i/nx,j/ny);
      const a=j*(nx+1)+i;
      pos.push(x,y,z);uv.push(u,v);shade.push(f);
      if(i&&j)index.push(a-nx-2,a-1,a,a-nx-2,a,a-nx-1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeVertexNormals();
    add(g,mat,col,shade);
  }

  // Sample the rounded upholstery as one welded volume. The deformations
  // and the piping use identical surface coordinates so the seams follow folds.
  function cushion(w,h,d,r,mat,col,kind='pad',density=20,seam=true){
    const phase=random()*23, bag=kind==='bag',pillow=kind==='pillow',bed=kind==='bed';
    const nx=max(6,Math.ceil(density*w)),ny=max(5,Math.ceil(density*h)),nz=max(6,Math.ceil(density*d));
    function project(a,b,c) {
      const x=w*.5*a,y=h*.5*b,z=d*.5*c;
      const dx=x-clamp(x,r-w*.5,w*.5-r),dy=y-clamp(y,r-h*.5,h*.5-r),dz=z-clamp(z,r-d*.5,d*.5-r);
      const q=1-r/max(.001,sqrt(dx*dx+dy*dy+dz*dz));
      const creases=sin(46*x+5*z+phase+2*cos(5*z+3*x))*cos(31*z+3*y+phase)+.42*cos(83*z+17*x+phase);
      const noise=sin(7.2*z+phase)*sin(11.1*x+7*y)+.36*sin(16*z+13*x+11*y+phase);
      const squish=exp(-3*(a*a+c*c));
      const squeeze=abs(a*c),edge=max(pow(a,6),pow(c,6));
      const tucks=bed?pow(max(0,cos(27*x)*cos(25*z)),4):0;
      const fullness=pillow?1.1-.32*edge-.6*squeeze:1-.06*squeeze;
      const rumple=(pillow?.014:bag?.006:.0045)*creases*(.23+.77*edge);
      const v=bed?-.01*squish-.014*tucks:pillow?-.032*squish+.013*noise:-.013*squish;
      const side=rumple+.009*noise;
      return [
        x-dx*q+side*a+.006*b*sin(27*z+phase),
        (y-dy*q)*fullness+max(b,0)*v+(bed?.005:.009)*noise+rumple,
        z-dz*q+side*c+.005*a*sin(18*x+phase),
        x+.73*y+phase,z+.69*y-phase,
        clamp(.81+.16*b+.11*noise+.04*creases-.48*tucks-.15*squish,.16,1.12)
      ];
    }
    const pos=[],uv=[],shade=[],index=[],seen=new Map();
    function vertex(i,j,k){
      const key=(nx+1)*((ny+1)*k+j)+i;
      if(seen.has(key))return seen.get(key);
      const unit=s=>.64*(s*2-1)-.36*cos(s*PI);
      const [x,y,z,u,v,f]=project(unit(i/nx),unit(j/ny),unit(k/nz));
      const n=pos.length/3;
      seen.set(key,n);pos.push(x,y,z);uv.push(u,v);shade.push(f);
      return n;
    }
    function face(m,n,fn){
      for(let i=0;i<m;i++)for(let j=0;j<n;j++){
        const a=fn(i,j),b=fn(i+1,j),c=fn(i+1,j+1),d=fn(i,j+1);
        index.push(a,b,c,a,c,d);
      }
    }
    if(!bed)face(nx,nz,(i,k)=>vertex(i,0,k));
    face(nz,nx,(k,i)=>vertex(i,ny,k));
    face(nx,ny,(i,j)=>vertex(i,j,nz));face(ny,nx,(j,i)=>vertex(i,j,0));
    face(ny,nz,(j,k)=>vertex(nx,j,k));face(nz,ny,(k,j)=>vertex(0,j,k));
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeVertexNormals();
    add(g,mat,col,shade);
    if(seam){
      for(const level of pillow?[0]:bed?[-.79,.79]:[.73]){
        const p=[],n=bed?26:11;
        for(let i=0;i<n;i++)p.push(project(2*i/n-1,level,-1));
        for(let i=0;i<n;i++)p.push(project(1,level,2*i/n-1));
        for(let i=0;i<n;i++)p.push(project(1-2*i/n,level,1));
        for(let i=0;i<n;i++)p.push(project(-1,level,1-2*i/n));
        tube(p,bed?.0055:.004,plain,bed?0x675746:bag?0x292822:0x6f6553,true,4);
      }
    }
  }

  // Rolled edge, diagonally bunched folds and a long overhang at the foot.
  function blanket(){
    function drape(u,v) {
      const s=lerp(-.48+.14*sin(8*v+1)+.27*v,1.31+.07*sin(6*v+1),u);
      const t=lerp(-.53+.1*sin(8*u+2),.91+.098*sin(7*u+1),v);
      const a=max(0,s-1.022),b=max(0,t-.55),over=sqrt(a*a+b*b);
      const drop=clamp(over*7),fold=.61*sin(16*s+2*t+sin(9*t))+.4*sin(15*t-9*s+3*cos(5*s));
      const rumple=.45*cos(34*s+21*t+3*sin(11*t))+.46*sin(37*t-6*s+3*cos(12*s));
      const curl=gaussian((u-.058)*15),ridge=gaussian((t-.21-.29*s)*9);
      const h=.45+.04*fold+.023*rumple+.073*curl+.053*ridge+.012*sin(60*t+23*s);
      return [s-a+.089*(1-exp(-a*31))-.04*curl+.02*fold*drop,
        max(.018,h-(over>0?over*over/(.035+over)+drop*.035:0)),
        t-b+.07*(1-exp(-b*27))+.037*fold*drop+.023*ridge,
        u*2.35,v*2.1,clamp(.83+.17*fold+.09*rumple-.27*drop,.31,1.08)];
    }
    sheet(73,60,drape,wool,0xffffff);
    for(const side of [0,1]){
      const p=[],q=[];
      for(let i=0;i<=46;i++){p.push(drape(side,i/46));q.push(drape(i/46,side))}
      tube(p,.009,cloth,0x632c22);tube(q,.009,cloth,0x65271b);
    }
  }

  function pallet(w,d){
    for(const x of [-w/2+.078,0,w/2-.078]){
      box(x,.010,0,.143,.020,d,wood,0xbcb7ab);
      box(x,.118,0,.145,.022,d,wood,0xcfbfaa);
      for(const z of [-d/2+.082,0,d/2-.082])box(x,.063,z,.127,.088,.143,wood,0xc9b4a0);
    }
    for(let i=0;i<8;i++)box(.014*sin(i),.140,-d/2+d/8*(i+.5),w,.022,d/8-.028,wood,
      [0xffffff,0xeee4cf,0xd6bfaa,0xffefd8][i%4],0,.009*sin(29*i));
  }
  function crate(w,h,d,open){
    for(const i of [-1,1])for(const j of [-1,1])
      box(i*(w/2-.041),h/2,j*(d/2-.041),.056,h,.056,wood,0xbab59f);
    for(const sign of [-1,1]){
      for(let k=0;k<4;k++){
        const y=h/4*(k+.5);
        box(0,y,sign*d/2,w,h/4-.017,.018,wood,k===1?0xddc4a3:0xf6ebde);
        box(sign*w/2,y,0,.018,h/4-.016,d-.014,wood,k===1?0xcebaa3:0xe4dbcb);
        if(sign===1)for(const x of [-1,1])cyl(x*(w/2-.038),y,d/2+.009,.0048,.002,metal,0x655647,7,PI/2);
      }
    }
    for(let k=0;k<5;k++)
      box(0,open?.012:h+.012,d*((k+.5)/5-.5),w+.03,.024,d/5-.008,wood,0xf3ecda);
  }
  function beer(){
    revolve([[0,.004],[.026,.004],[.029,0],[.031,.004],[.031,.01],[.033,.015],[.033,.15],
      [.028,.16],[.029,.162],[.029,.165],[.026,.165],[.026,.162],[0,.162]],metal,0xacb0a1);
    revolve([[.0332,.015],[.0332,.15]],print,0xffffff,14,3);
    box(0,.163,.004,.009,.001,.018,metal,0x343731);
  }
  function can(type=0,opened=false) {
    const r=.04,h=.11;
    revolve([[0,.003],[r,.003],[r,.001],[r+.0015,.001],[r+.0015,.005],[r,.005],
      [r,h-.005],[r+.0015,h-.005],[r+.0015,h],[r-.001,h],[r-.001,h-.012]],metal,0xb6b7ab,18);
    revolve([[r+.0003,.008],[r+.0003,h-.008]],print,0xffffff,18,type);
    if(opened){
      cyl(0,h-.014,0,.039,.003,plain,0x241f17);
      cyl(0,h+.026,-.021,.037,.0015,metal,0xaba690,16,1.1);
    }else{
      cyl(0,h-.002,0,.039,.002,metal,0xaaa998);
      cyl(0,h-.0008,0,.029,.001,metal,0x939382);
    }
  }
  function water(){
    const profile=[[0,.01],[.031,.012],[.037,0],[.043,.001],[.045,.008],[.045,.026]];
    for(const h of [.033,.051,.069,.165,.183,.201]){
      profile.push([.045,h],[.043,h+.003],[.043,h+.005],[.045,h+.008]);
    }
    profile.push([.044,.224],[.039,.234],[.018,.26],[.015,.269],[.015,.285],[0,.285]);
    revolve(profile,bottle,0x63909b,14);
    revolve([[.0455,.085],[.0455,.161]],print,0xffffff,14,2);
    cyl(0,.279,0,.017,.017,plain,0x224e83);
    cyl(0,.267,0,.019,.002,bottle,0xb7cfb9);
  }
  function cup(){
    revolve([[0,.002],[.043,.002],[.046,.007],[.048,.087],[.046,.086],[.043,.01],[0,.009]],
      plain,0xb3b9a5,20);
    tube([[.046,.074,0],[.077,.072,0],[.08,.048,0],[.068,.026,0],[.046,.025,0]],.005,plain,0x989780);
    cyl(0,.021,0,.044,.002,plain,0x38312c);
    revolve([[.0485,.082],[.049,.088],[.045,.088],[.045,.082]],plain,0x223a43,20);
  }
  function radio(){
    box(0,.085,0,.257,.17,.09,plain,0x312f27);
    box(0,.085,.045,.248,.159,.005,metal,0x5d564a);
    box(-.044,.085,.05,.147,.139,.008,plain,0x161410);
    for(let i=0;i<23;i++)box(-.044,.02+i*.0059,.056,.148,.003,.004,plain,0x655f50);
    box(.079,.132,.053,.069,.037,.004,plain,0xcfc5a8);
    for(let i=0;i<14;i++)box(.048+i*.0047,.137,.056,.0015,.006+.006*(i%3===0),.001,plain,0x333128);
    box(.089,.13,.057,.002,.031,.001,plain,0xc33b1a);
    for(const y of [.043,.089]){
      cyl(.078,y,.058,.02,.016,plain,0x22221c,18,PI/2);
      cyl(.078,y,.068,.015,.002,metal,0xbcb097,18,PI/2);
    }
    for(const x of [-1,1])box(x*.098,.198,0,.011,.057,.021,plain,0x272620);
    box(0,.222,0,.197,.014,.021,plain,0x222320);
    tube([[-.093,.166,-.03],[-.205,.366,-.03],[-.323,.58,-.03]],.0024,metal,0xbcbabd);
    cyl(-.323,.58,-.03,.004,.012,plain,0x1c1916,8);
  }
  function packbag(){
    const olive=0x676743,strap=0x373529;
    at(0,.26,0,0,()=>cushion(.39,.53,.245,.07,cloth,olive,'bag',25,false),-.08);
    at(0,.49,.026,0,()=>cushion(.409,.13,.272,.052,cloth,0x615f46,'bag',26));
    at(-.012,.20,.127,0,()=>cushion(.286,.226,.103,.042,cloth,0x817558,'bag',27));
    for(const k of [-1,1]){
      at(k*.197,.16,0,0,()=>cushion(.098,.236,.176,.038,cloth,olive,'bag',23));
      box(k*.109,.385,.154,.023,.192,.018,cloth,strap,.03);
      box(k*.109,.323,.166,.031,.041,.012,plain,0x211f19);
      box(k*.109,.326,.173,.023,.005,.003,metal,0x716856);
      tube([[k*.11,.44,-.101],[k*.15,.3,-.21],[k*.124,.083,-.207],[k*.104,.044,-.115]],.023,cloth,strap);
    }
    box(-.013,.202,.181,.08,.04,.003,cloth,0x996735);
    tube([[-.054,.52,-.04],[-.046,.601,-.052],[.04,.61,-.059],[.068,.519,-.064]],.011,cloth,strap);
  }

  // The open crate and its lower neighbours have been used as pantry storage.
  at(-3.95,0,-.34,-.098,()=>{
    pallet(2.11,1.21);
    at(.017,.242,-.021,.018,()=>cushion(2.055,.196,1.16,.056,ticking,0xe8d8c3,'bed',19));
    at(-.664,.388,-.081,-.15,()=>cushion(.51,.169,.804,.072,cloth,0xf7ebde,'pillow',30),.086,-.028);
    at(-.71,.57,-.42,.23,()=>cushion(.58,.196,.54,.077,cloth,0x77837a,'pillow',29),.817,.15);
    blanket();
  });
  block(-3.95,-.33,2.15,1.30);
  at(-2.13,0,-.88,-.19,()=>{
    crate(.857,.482,.49,false);
    at(-.237,.506,-.103,-.13,radio);
    at(-.204,.506,.107,.25,cup);
    at(.195,.506,-.114,-.37,water);
    at(.319,.506,-.064,.06,water);
    at(.064,.506,.123,-.38,()=>can(1,true));
    at(.30,.506,.083,.35,()=>can(0));
    at(.307,.616,.083,.29,()=>can(0));
    at(.145,.506,.129,.44,()=>can(0));
    at(-.24,.506,.008,-.18,()=>box(0,.009,0,.152,.018,.06,cloth,0x7b4327));
  });
  block(-2.13,-.88,.90,.55);
  at(-2.073,0,-.232,.32,packbag);
  block(-2.073,-.232,.451,.34);
  at(-1.694,0,-.195,.17,water);
  at(-1.816,0,-.093,-.36,water);
  at(-2.43,.046,.138,.53,water,PI/2);
  at(-3.015,.042,.743,.88,()=>can(0,true),PI/2);
  at(-3.18,0,.694,.11,beer);
  at(-5.476,0,-.76,.15,()=>{
    crate(.53,.366,.725,true);
    at(.06,.238,.082,.17,()=>cushion(.31,.412,.404,.042,cloth,0x697078,'bag',16,false),.17);
  });
  block(-5.469,-.76,.583,.78);
  at(-5.03,0,.64,-.18,()=>{
    crate(.61,.346,.383,true);
    at(-.169,.026,.012,.46,beer);
    at(-.093,.028,.024,-.26,beer);
    at(.09,.03,.023,0,()=>box(0,.203,0,.189,.42,.137,cloth,0xb39b6a,0,0,-.13));
  });
  block(-5.03,.64,.64,.42);

  // A clothesline anchored to the side wall. The cloth follows
  // the curve of the cord at the two pegged edges.
  function cord(t){return [-6.02+3.587*t,2.634-.21*t-.33*4*t*(1-t),-.367-1.65*t]}
  tube(Array.from({length:20},(_,i)=>cord(i/19)),.0055,cloth,0xa99b81);
  function towel(start,width,len,col) {
    const sample=(u,v)=>{
      const [x,y,z]=cord(start+u*width);
      const phase=26*u+1.4*v+1.08*sin(8*u+v);
      const wave=(.017*sin(phase)+.022*sin(13*u-1.63*v)+.011*cos(43*u+v))*(.24+v);
      const fold=.011*cos(8*u+7*v)+.017*sin(21*u+2*v);
      return [x+.062*v*sin(3*u)+.42*wave,y-len*v+v*fold-.042*sin(PI*u),
        z+wave-.011+v*.06,u*width*7,v*len*2.2,
        (.83+.11*sin(phase)+fold*2.8)*(v>.875&&v<.96?.5:1)];
    };
    sheet(32,24,sample,cloth,col);
    for(const u of [.044,.95]){
      const [x,y,z]=cord(start+width*u);
      box(x,y,z,.018,.073,.024,wood,0xffdfac,-.13,.44,.01);
      box(x,y,z+.007,.022,.007,.016,metal,0x77776d);
    }
    tube(Array.from({length:23},(_,i)=>sample(i/22,1)),.005,cloth,col);
  }
  towel(.157,.154,.769,0xc9bfa4);
  towel(.354,.115,.528,0x516965);
  pack('Pallet bed');

  // A threadbare three-seater with one fallen cushion and a loose throw.
  at(2.4,0,-13.19,-.104,()=>{
    for(const i of [-1,1])for(const j of [-1,1])
      box(i*.986,.058,j*.367,.095,.116,.101,wood,0x65503e);
    at(0,.183,0,0,()=>cushion(2.235,.197,.914,.05,hide,0xe0d6c5,'base',11));
    at(0,.457,-.376,0,()=>cushion(2.206,.689,.176,.073,hide,0xe5decd,'base',12),-.105);
    for(const i of [-1,1]){
      at(i*1.009,.337,.055,0,()=>cushion(.253,.412,.834,.065,hide,0xe1d2bc,'pad',15,false));
      at(i*1.007,.558,.05,i*.024,()=>cushion(.281,.142,.874,.069,hide,0xfaefd6,'pad',19));
    }
    for(let i=-1;i<=1;i++){
      at(i*.595,.342+.013*abs(i),.114+.037*sin(i*3.6+1),.039*i,()=>{
        cushion(.60,.163,.749,.072,hide,i===0?0xceb89e:0xeee7d6,'pad',20);
      },-.035*i,.021*i);
    }
    at(-.584,.645,-.184,.012,()=>cushion(.641,.201,.577,.09,hide,0xf7eddb,'pad',21),1.324,.035);
    at(.035,.613,-.133,-.07,()=>cushion(.615,.182,.532,.088,hide,0xe8dfce,'pad',21),1.16,-.02);
    at(.571,.506,.021,-.145,()=>cushion(.632,.185,.511,.086,hide,0xe7d9bd,'pad',20),.32,.122);
    at(-.567,.551,.086,-.34,()=>cushion(.429,.167,.449,.07,cloth,0x63665d,'pillow',27),.53,.21);
    function throwFold(u,v) {
      const a=u-.5, crease=sin(a*18+2*v)+.55*cos(a*51-5*v);
      const drip=max(0,v-.577);
      return [.004+a*.437-.071*v+.024*sin(8*v+6*u),max(.029,.486+.022*crease+.018*sin(v*22+u*7)-1.02*drip),
        .039+.952*(v-drip)+drip*.07+.017*crease+.021*sin(3*u+v*7),u,v*1.8,
        (.81+.11*crease)*(v>.91&&v<.965?.53:1)];
    }
    sheet(31,29,throwFold,cloth,0x824e35);
    tube(Array.from({length:25},(_,i)=>throwFold(i/24,1)),.005,cloth,0x784632);
  });
  block(2.4,-13.19,2.26,1.04);
  at(3.943,0,-12.96,-.268,()=>{
    crate(.455,.405,.513,false);
    at(.074,.429,.16,-.35,beer);
    at(-.042,.429,.133,.36,beer);
    at(.091,.429,-.082,0,water);
    at(-.089,.429,-.094,.17,()=>can(0,true));
  });
  block(3.943,-12.96,.482,.536);
  at(3.833,.034,-12.435,-.693,beer,PI/2);
  at(1.48,.035,-12.344,.177,beer,PI/2);
  at(1.604,0,-12.422,-.5,beer);
  pack('Old sofa');
}
