import * as T from 'three';

// The watcher faces local -Z. The three named pivots can move independently.
export function addVisitor(group){
 const {sin,cos,PI,exp,abs,pow}=Math, tau=2*PI;
 const root=new T.Group();root.name='The night shift';group.add(root);
 function pivot(name,x,y,z){
  const joint=new T.Group();joint.name=name;joint.position.set(x,y,z);root.add(joint);return joint;
 }
 const head=pivot('head',.021,2.018,-.137);
 const loader=new T.TextureLoader();
 function fabric(file,linear=false){
  const m=loader.load('assets/shelter/'+file+'.jpg');
  m.anisotropy=4;m.wrapS=m.wrapT=T.RepeatWrapping;
  if(!linear)m.colorSpace=T.SRGBColorSpace;
  return m;
 }
 const coat=new T.MeshStandardMaterial({name:'Waterlogged coat',vertexColors:true,
   map:fabric('leather_white'),normalMap:fabric('leather_white_n',true),normalScale:new T.Vector2(.39,.39),
   roughness:.43,side:T.DoubleSide});
 const matte=new T.MeshStandardMaterial({name:'The watcher',vertexColors:true,roughness:.69,side:T.DoubleSide});
 const glints=new T.MeshBasicMaterial({name:'Catchlights',vertexColors:true});
 const cloth=0x354141,trim=0x222827,black=0x0b0d0e,skin=0x9f9f8d;
 let seed=55112;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const batches=new Map();
 function batch(part,mat){
  if(!batches.has(part))batches.set(part,new Map());
  const byMaterial=batches.get(part);
  if(!byMaterial.has(mat))byMaterial.set(mat,{position:[],uv:[],color:[],index:[]});
  return byMaterial.get(mat);
 }
 // Sections progress upwards. Each stores height, offset and two ellipse radii.
 function loft(part,mat,col,rows,n=14,deform=null){
  const data=batch(part,mat),base=data.position.length/3,tint=new T.Color(col);
  const M=rows.length;
  rows.forEach(([y,x,z,w,d],i)=>{
   for(let j=0;j<n;j++){
    const a=j*tau/n,p={x:x+w*sin(a),y,z:z-d*cos(a),light:1};
    if(deform)deform(p,a,i,j);
    if(part===head){
     const {y,z}=p;
     p.y=.967*y+.255*z;p.z=.967*z-.255*y;
     p.x+=p.y*.104;
    }
    data.position.push(p.x,p.y,p.z);
    data.uv.push((x+sin(a)*w)*2.2+z,p.y*2.2+.37*p.z);
    const light=p.light*(.86+rand()*.23);
    data.color.push(tint.r*light,tint.g*light,tint.b*light);
    if(i<M-1){
     const l=base+i*n+j,r=base+i*n+(j+1)%n;
     data.index.push(l,l+n,r,r,l+n,r+n);
    }
   }
  });
  const top=base+n*(M-1);
  for(let i=1;i<n-1;i++)data.index.push(base,base+i,base+i+1,top,top+i+1,top+i);
 }
 function oval(part,mat,col,x,y,z,w,h,d,n=10){
  loft(part,mat,col,[-1,-.67,0,.67,1].map(t=>{
   const f=Math.sqrt(1.001-t*t);
   return [y+t*h,x,z,f*w,f*d];
  }),n);
 }
 function fold(p,a){
  const k=.004*sin(8*a+p.y*3)+.003*sin(15*a-p.y*7)+.002*sin(p.y*94+3*a);
  p.x+=sin(a)*k;p.z-=cos(a)*k;
  p.light*=.79+31*k+.12*sin(5*a+p.y*4);
 }
 // Uneven weight, half a step forward with the left boot.
 for(let s of [-1,1]){
  const ankle=s*.138,z=-.087*s;
  loft(root,coat,0x24292b,[
    [.003,ankle,z-.056,.074,.168],[.035,ankle,z-.056,.078,.17],
    [.048,ankle,z-.056,.075,.165],[.087,ankle,z-.041,.068,.145],
    [.129,ankle,z,.065,.093],[.19,ankle,z,.069,.091],[.23,ankle,z,.063,.092]
  ],16,(p,a,i)=>{if(i===1)p.light=.39; if(i>2)p.y-=.028*Math.max(0,cos(a));});
  loft(root,coat,0x272d30,[
    [.15,ankle,z,.086,.098],[.184,ankle,z,.084,.092],[.208,ankle,z,.076,.082],
    [.23,ankle,z,.081,.091],[.32,s*.14,z,.072,.077],[.455,s*.145,z*.91,.075,.09],
    [.56,s*.143,z*.76-.029,.065,.082],[.59,s*.14,z*.72-.044,.068,.085],
    [.625,s*.14,z*.68-.049,.078,.088],[.65,s*.136,z*.64-.033,.075,.081],
    [.715,s*.136,z*.59-.021,.077,.083],[.96,s*.12,z*.36,.091,.105],
    [1.18,s*.099,.024,.103,.123]
  ],18,fold);
 }
 loft(root,matte,0x615c4e,[
  [1.758,.01,-.035,.081,.085],[1.88,.014,-.061,.067,.076],
  [1.96,.021,-.116,.061,.066],[2.03,.021,-.118,.062,.067]
 ],18);
 // Torn oilskin with a standing collar and old horn buttons.
 const hem=Array.from({length:48},()=>rand()**3*.149);
 loft(root,coat,cloth,[
  [.795,0,.022,.25,.179],[.97,0,.022,.241,.165],[1.13,.005,.018,.217,.152],
  [1.25,.006,.022,.178,.135],[1.30,.008,.021,.165,.129],[1.34,.008,.021,.178,.125],
  [1.447,.005,.015,.18,.127],[1.58,.001,.005,.204,.139],
  [1.683,0,0,.214,.136],[1.77,-.003,-.005,.227,.133],
  [1.822,-.002,-.006,.201,.122],[1.856,.007,-.018,.146,.116],
  [1.875,.012,-.029,.08,.088]
 ],48,(p,a,i,j)=>{
  fold(p,a);
  p.y+=.022*sin(a)*p.y;
  if(i===0)p.y-=hem[j]+.095*sin(3*a)+.046*sin(8*a);
  if(i<3)p.light*=.53+.19*i;
  if(i>=3&&i<=8&&cos(a)>.98){p.z-=.007;p.light*=.54;}
  if(i>=6&&i<=9&&cos(a)>.4)p.z+=.013*sin(3*a+2*p.y);
 });
 loft(root,coat,trim,[
  [1.782,.007,-.022,.136,.135],[1.855,.009,-.028,.119,.117],
  [1.92,.012,-.023,.112,.102]
 ],24,(p,a,i)=>{fold(p,a);p.y-=.101*Math.max(0,cos(a))*i/2;});
 for(let [y,z] of [[1.7,-.156],[1.565,-.151],[1.421,-.126],[1.286,-.12],[1.15,-.148]])
  oval(root,matte,0x585644,.015,y,z,.012,.012,.006,8);
 for(let s of [-1,1]){
  const arm=pivot(s===1?'leftArm':'rightArm',s*.212,1.748+s*.024,-.012);
  loft(arm,coat,cloth,[
   [-.856,s*.099,-.131,.056,.059],[-.803,s*.103,-.117,.059,.061],
   [-.756,s*.106,-.102,.058,.061],[-.632,s*.103,-.055,.067,.071],
   [-.52,s*.096,-.023,.068,.076],[-.47,s*.091,-.003,.071,.071],
   [-.441,s*.089,.01,.074,.073],[-.409,s*.085,.009,.067,.079],
   [-.368,s*.076,.01,.077,.081],[-.233,s*.055,.003,.076,.093],
   [-.097,s*.026,-.003,.082,.095],[.001,s*.005,0,.078,.096],
   [.052,-s*.006,.003,.054,.066],[.066,-s*.025,.003,.021,.045]
  ],18,(p,a,i)=>{fold(p,a);if(i<2)p.light*=.51;if(i===0)p.y-=rand()**3*.056;});
  loft(arm,matte,0x716e60,[
   [-.979,s*.101,-.15,.018,.044],[-.956,s*.098,-.15,.026,.052],
   [-.904,s*.096,-.139,.029,.048],[-.862,s*.097,-.135,.023,.032],
   [-.812,s*.101,-.122,.029,.038]
  ],12);
  for(let k=0;k<4;k++){
   const z=-.188+.025*k,y=-1.135+[.024,0,.009,.046][k];
   loft(arm,matte,0x777569,[
    [y,s*.054,z+.011,.005,.007],[y+.025,s*.071,z+.006,.009,.01],
    [y+.052,s*.086,z+.003,.008,.009],[-1.026,s*.097,z,.011,.011],
    [-.974,s*.1,z,.01,.011],[-.953,s*.098,z,.011,.012]
   ],7);
  }
  loft(arm,matte,0x777569,[
   [-1.016,s*.05,-.224,.007,.009],[-.985,s*.062,-.218,.013,.013],
   [-.948,s*.073,-.20,.015,.017],[-.909,s*.09,-.173,.02,.022]
  ],8);
 }
 // Gaunt cheek planes, orbital depressions, brow ridge and a partly open mouth.
 const bell=x=>exp(-x*x);
 const skull=[
  [-.149,.032,.04,-.048],[-.132,.049,.066,-.035],[-.114,.064,.079,-.023],
  [-.096,.072,.088,-.017],[-.079,.074,.09,-.014],[-.061,.082,.092,-.008],
  [-.046,.09,.095,-.006],[-.033,.097,.102,.002],[-.017,.094,.108,.008],
  [0,.095,.108,.01],[.017,.096,.115,.008],[.028,.097,.119,.006],
  [.047,.099,.116,.008],[.079,.099,.113,.01],[.112,.088,.104,.014],
  [.145,.064,.079,.014],[.162,.032,.045,.017],[.167,.012,.018,.017]
 ];
 loft(head,matte,skin,skull.map(([y,w,d,z])=>[y,0,z,w,d]),42,(p,a)=>{
  if(cos(a)<.1){p.light*=.39;return;}
  const x=abs(p.x),y=p.y;
  const eyes=bell((x-.038)/.032)*bell((y-.001)/.022);
  const nose=bell(x/.014)*bell((y+.038)/.039);
  const cheek=bell((x-.055)/.021)*bell((y+.063)/.027);
  const mouth=bell(x/.03)*bell((y+.095)/.021);
  p.z+=.023*eyes-.033*nose+.015*cheek+.01*mouth;
  p.light*=Math.max(.013,1-1.64*eyes-.68*cheek-1.08*mouth-.44*bell((y+.06)/.009)*bell(x/.021));
  p.light*=.81+.14*sin(a*21);
 });
 for(let s of [-1,1]){
  oval(head,matte,0x847e70,s*.094,-.023,.002,.013,.035,.019);
  oval(head,matte,black,s*.038,.001,-.084,.026,.014,.013,14);
  oval(head,glints,0xbbc2b8,s*.036,.002,-.098,.0028,.0021,.0019,7);
 }
 oval(head,matte,0x161513,0,-.095,-.098,.022,.014,.007);
 // A wet scalp and stringy locks clinging to the forehead and jaw.
 loft(head,matte,0x121617,[
  [-.12,0,.062,.076,.049],[-.03,0,.06,.101,.08],[.065,0,.017,.108,.118],
  [.11,0,.013,.102,.123],[.15,0,.011,.082,.105],[.175,0,.008,.043,.066],
  [.181,0,.009,.014,.024]
 ],30,(p,a)=>{p.y+=.005*sin(7*a);p.light*=.7+.3*sin(13*a);});
 for(let j=0;j<49;j++){
  const a=tau*j/49,dx=sin(a),dz=-cos(a),width=.003+rand()*.011;
  const h=(dz<-.62?.053:-.104)-rand()*.121;
  loft(head,matte,0x111615,[
   [h,dx*.107-.025*rand(),dz*.133+.01,.001,.001],
   [h+.043,dx*.108-.014,dz*.13+.009,width*.53,width*.42],
   [(h+.095)*.5,dx*.109-.009,dz*.124+.009,width*.88,width*.8],
   [.106,dx*.101,dz*.119+.011,width,width*.95],
   [.149,dx*.074,dz*.094+.015,width*.63,width*.55]
  ],5);
 }
 for(const [part,byMaterial] of batches)for(const [mat,data] of byMaterial){
  const geo=new T.BufferGeometry();
  for(const name of ['position','uv','color'])
   geo.setAttribute(name,new T.Float32BufferAttribute(data[name],name==='uv'?2:3));
  geo.setIndex(data.index);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);mesh.name=mat.name;
  part.add(mesh);
 }
 return root;
}
