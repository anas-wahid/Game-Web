import * as T from 'three';

// Layers of trees and factory roofs beyond the glazing provide parallax against the HDR sky.
export function addYard(scene){
 let seed=18047;
 const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296,
 r=(a,b)=>a+(b-a)*rand(), V=(...a)=>new T.Vector3(...a),
 C=(hex,m=1)=>new T.Color(hex).multiplyScalar(m);
 const load=name=>{
  const t=new T.TextureLoader().load('assets/'+name+'_Diffuse.jpg');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
 };
 const aging=load('concrete_layers_02'),kiln=load('broken_brick_wall');
 let P=[],K=[];
 function tri(a,b,c,color){
  P.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
  for(let i=0;i<3;i++)K.push(color.r,color.g,color.b);
 }
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col);}
 function batch(shadows){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('color',new T.Float32BufferAttribute(K,3));
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  m.customProgramCacheKey=()=>shadows?'foliage':'roofs';
  m.onBeforeCompile=s=>{
   s.uniforms.aging={value:aging};s.uniforms.kiln={value:kiln};
   s.vertexShader='varying vec3 outer;\n'+s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nouter=position-cameraPosition;');
   s.fragmentShader='uniform sampler2D aging,kiln;varying vec3 outer;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float distanceToEye=length(outer);
    float sunset=pow(max(0.,dot(normalize(outer),normalize(vec3(1.,.343,-.364)))),9.);
    vec3 haze=vec3(.54,.47,.43)+sunset*vec3(1.,.56,.19);
    ${shadows?'':`
    vec3 wp=outer+cameraPosition;
    vec3 n=normalize(cross(dFdx(outer),dFdy(outer)));
    vec2 uv=abs(n.y)>.78?wp.xz:vec2(wp.x+wp.z,wp.y);
    vec3 chip=texture2D(aging,uv*.125).rgb;
    float heat=max(0.,dot(n,normalize(vec3(1.,.343,-.364))));
    outgoingLight*=.42+2.5*chip;
    outgoingLight*=vec3(.56,.65,.82)+vec3(2.,1.02,.44)*heat;
    if(abs(n.y)>.92){
     outgoingLight*=.77+.37*texture2D(aging,uv*.41).r;
     outgoingLight*=.7+.30*smoothstep(.007,.04,abs(fract(wp.x*.32+.5)-.5));
    }
    if(vColor.r>vColor.b*2. && abs(n.y)<.2 && abs(n.x*n.z)<.005)
      outgoingLight=texture2D(kiln,uv*.32).rgb*vec3(.52,.54,.59);
    `}
    outgoingLight=mix(outgoingLight,haze,1.-exp(-.0021*distanceToEye));
    #include <opaque_fragment>`);
  };
  let mesh=new T.Mesh(g,m);
  mesh.castShadow=shadows;mesh.name=shadows?'Canopy':'Distant roofs';
  scene.add(mesh);P=[];K=[];
 }
 function rod(a,b,w,w2,col,steps=4){
  let dir=b.clone().sub(a).normalize(),u=dir.clone().cross(V(.01,.1,1)).normalize(),v=dir.clone().cross(u);
  let ra=a.clone().addScaledVector(u,w),rb=b.clone().addScaledVector(u,w2);
  for(let j=1;j<=steps;j++){
   const t=j*6.283185/steps,ofs=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
   const a1=a.clone().addScaledVector(ofs,w),b1=b.clone().addScaledVector(ofs,w2);
   quad(ra,rb,b1,a1,col.clone().multiplyScalar(1+ofs.x*.52+ofs.y*.18));
   ra=a1;rb=b1;
  }
 }
 const steel=C(0x312b27), brick=C(0x694638), sash=C(0x302c2a);
 const image=new T.TextureLoader().load('assets/facade.png');
 image.colorSpace=T.SRGBColorSpace;image.anisotropy=4;
 image.wrapS=T.RepeatWrapping;
 function skin(origin,along,width,height,elev,xScale,yScale){
  const material=new T.MeshBasicMaterial({map:image,color:0xffdfb7,side:T.DoubleSide});
  material.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 dir;\n'+s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ndir=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;');
   s.fragmentShader='varying vec3 dir;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float m=pow(max(0.,dot(normalize(dir),normalize(vec3(1.,.343,-.364)))),14.);
    vec3 haze=vec3(.51,.46,.38)+m*vec3(.94,.53,.19);
    outgoingLight=mix(outgoingLight,haze,1.-exp(-.0034*length(dir)));
    #include <opaque_fragment>`);
  };
  let g=new T.PlaneGeometry(width,height);
  const uv=g.attributes.uv;
  for(let j=0;j<4;j++)uv.setXY(j,uv.getX(j)*xScale,uv.getY(j)*yScale);
  let wall=new T.Mesh(g,material);
  wall.position.copy(origin).addScaledVector(along,width/2);wall.position.y=elev+height*.5;
  wall.rotation.y=-Math.atan2(along.z,along.x);
  scene.add(wall);
 }
 const gravel=new T.TextureLoader().load('assets/gravel_concrete_Diffuse.jpg');
 gravel.colorSpace=T.SRGBColorSpace;gravel.wrapS=gravel.wrapT=T.RepeatWrapping;gravel.repeat.set(17,17);
 const pavement=new T.MeshBasicMaterial({map:gravel,color:0x777168,transparent:true,depthWrite:false});
 pavement.onBeforeCompile=s=>{
  s.uniforms.aging={value:aging};
  s.fragmentShader='uniform sampler2D aging;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 p=(vMapUv/17.-.5)*100.;
   if(abs(p.x+6.)<12.17&&p.y>-10.15&&p.y<14.15)discard;
   float fade=1.-smoothstep(34.,46.,length(p));
   float dirt=texture2D(aging,p*.068).g;
   float road=1.-smoothstep(2.97,3.18,abs(p.x-15.));
   float divide=step(abs(p.x-15.),.084)*step(.41,fract(p.y/4.));
   outgoingLight*=vec3(.48,.55,.62)+vec3(1.28,.71,.24)*smoothstep(.12,.42,dirt);
   outgoingLight*=.44+1.8*dirt;
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.39,.43,.58)+divide*vec3(.12,.11,.07),road);
   diffuseColor.a=fade;
   #include <opaque_fragment>`);
 };
 let gravelLot=new T.Mesh(new T.PlaneGeometry(100,100),pavement);
 gravelLot.renderOrder=-1;
 gravelLot.position.y=-3.985;gravelLot.rotation.x=-Math.PI/2;scene.add(gravelLot);
 const soft=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++)soft[i*4+3]=Math.round(211*Math.max(0,1-Math.hypot((i%64)-31.5,(i>>6)-31.5)/32)**1.8);
 const tex=new T.DataTexture(soft,64,64);
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 const shadows=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
 function shade(x,z,w,h,angle=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),shadows);
  mesh.rotation.order='YXZ';mesh.rotation.x=-Math.PI/2;mesh.rotation.y=angle;
  mesh.position.set(x,-3.947,z);scene.add(mesh);
 }
 shade(29,-14.4,12,11);
 shade(27,-13.75,19,3,.36);
 shade(30,0,7,70);
 shade(12,-24,55,8);
 for(let z=-13;z<19;z+=11)shade(11,z+1,12,1,.36);
 function facade(origin,along,num,levels){
  let pt=(a,b)=>origin.clone().addScaledVector(along,a).add(V(0,b,0));
  const top=levels*3.3-4;
  let n=V(along.z,0,-along.x);
  // A parapet and flat roof are visible from the upper floors of the mill.
  const rear=pt(0,top).addScaledVector(n,8);
  const rearEnd=pt(num*4.6,top).addScaledVector(n,8);
  quad(pt(0,top),pt(num*4.6,top),rearEnd,rear,C(0x615e5c));
  for(let t of [0,num*4.6]){
   let a=pt(t,top),b=a.clone().addScaledVector(n,8);
   quad(a,pt(t,-4),pt(t,-4).addScaledVector(n,8),b,brick);
   for(let u of [.3,3.83,7.56]){
    let end=b.clone().addScaledVector(n,u-8);
    rod(end,end.clone().setY(-4),.19,.18,C(0x6b493b));
   }
   for(let k of [top-.21,top-.55])rod(a.clone().setY(k),b.clone().setY(k),.125,.125,C(0x514741));
  }
  skin(origin.clone().addScaledVector(n,-.175),along,num*4.6,levels*3.3,-4,Math.max(1,num/8),num===16?1:.874);
  for(let j=0;j<num;j++){
   let a=j*4.6,b=a+4.6;
   rod(pt(a,-4),pt(a,top+.17),.12,.12,C(0x716254));
   if(rand()<.25)rod(pt(a+2,top),pt(a+2,top+r(.61,1.9)),.34,.3,steel,8);
  }
  for(let t=0;t<=num*4.6;t+=num*4.6)rod(pt(t,top),pt(t,top).addScaledVector(n,8),.26,.26,C(0x383331));
  rod(rear,rearEnd,.26,.26,C(0x383331));
  rod(pt(0,top),pt(num*4.6,top),.26,.26,C(0x383331));
  for(let j=1;j<num-1;j+=3){
   const pos=(u,h,d)=>pt(j*4.6+u,top+h).addScaledVector(n,d);
   rod(pos(0,0,3.2),pos(0,1.02,3.2),.43,.37,steel,10);
   rod(pos(0,.85,3.2),pos(0,1.22,3.2),.79,.026,C(0x786867),10);
   for(let a of [1,2.3,3.6]){
    let q=pos(a,0,5.6);
    rod(q,pos(a,.37,5.6),.26,.26,sash,7);
    rod(pos(a,.37,5.6),pos(a,.65,5.6),.385,.13,C(0x886756),7);
   }
   for(let k=0;k<3;k++)rod(pos(-4,.13,1.1+.21*k),pos(6,.13,1.1+.21*k),.073,.073,sash,6);
  }
 }
 facade(V(32,0,-42),V(0,0,1),16,2);
 facade(V(21,0,6),V(0,0,1),6,3);
 facade(V(-20,0,-24),V(1,0,0),11,3);
 facade(V(22,0,-38),V(0,0,1),5,4);
 facade(V(-34,0,25),V(0,0,-1),10,3);
 facade(V(20,0,23),V(-1,0,0),9,2);
 for(let [x,z,h] of [[29,-15,12],[31,-13.5,10],[38,-27,16],[22,18,10],[21,16,11]]){
   rod(V(x,-4,z),V(x,h,z),.79,.5,brick,14);
   for(let y=0;y<5;y++)rod(V(x,h-y*.91,z),V(x,h-y*.91+.10,z),.53+y*.022,.53+y*.022,steel,14);
 }
 for(let i=0;i<5;i++){
  let z=-24+11*i;
  rod(V(14.5,-4,z),V(14.5,5.2,z),.15,.094,steel);
  rod(V(13.3,4.72,z),V(15.7,4.72,z),.076,.076,steel);
  for(let k of [13.54,14,15.19]){
   rod(V(k,4.71,z),V(k,4.98,z),.055,.054,steel);
   const wire=t=>V(k,4.975-.54*Math.sin(Math.PI*t),z+t*11);
   for(let j=0;j<10;j++)rod(wire(j*.1),wire(j*.1+.1),.021,.021,sash,4);
  }
 }
 // Distant roofline and riveted water tank silhouetted behind the yard.
 for(let [x,z] of [[35.6,1.9]]){
  const base=V(x,0,z),p=(i,h,radius)=>base.clone().add(V(Math.cos(i*.5*Math.PI)*radius,h,Math.sin(i*.5*Math.PI)*radius));
  for(let i=0;i<4;i++){
   rod(p(i,2.4,2.0),p(i,12.8,1.38),.135,.13,steel,6);
   rod(p(i,4,1.93),p(i+1,12.4,1.4),.052,.052,steel);
   rod(p(i+1,4,1.93),p(i,12.4,1.4),.052,.052,steel);
  }
  for(let i=0;i<12;i++){
   const a=i/3,b=(i+1)/3;
   rod(p(a,12.22,2.55),p(b,12.22,2.55),.125,.125,steel);
   rod(p(a,12.22,2.52),p(a,13.22,2.52),.04,.04,steel);
   rod(p(a,13.22,2.52),p(b,13.22,2.52),.045,.045,steel);
   rod(p(a,10.85,1.4),p(a,12.22,2.55),.065,.065,steel);
  }
  rod(p(0,12.05,0),p(0,12.38,0),1.9,2.26,steel,28);
  rod(p(0,12.35,0),p(0,16.45,0),2.05,2.05,C(0x654e41),28);
  for(let i=0;i<44;i++)rod(p(i/11,12.38,2.05),p(i/11,16.45,2.05),.027,.027,C(0x302e29));
  for(let u of [-.31,.31])rod(V(x+u,2.59,z+2.55),V(x+u,13.7,z+2.55),.045,.045,steel);
  for(let j=0;j<31;j++)rod(V(x-.31,2.7+j*.35,z+2.55),V(x+.31,2.7+j*.35,z+2.55),.04,.04,sash);
  for(let h=12.4;h<16.51;h+=.80)rod(p(0,h,0),p(0,h+.082,0),2.105,2.105,steel,28);
  rod(p(0,16.49,0),p(0,17.52,0),2.43,.03,C(0x413831),28);
  rod(p(0,17.48,0),p(0,18.08,0),.18,.165,steel,9);
  rod(p(0,18.08,0),p(0,18.29,0),.33,.04,steel,9);
 }
 // Weeds, service lines and overhead pipes between the outbuildings.
 for(let z of [-20,17]){
   for(let x=-20;x<20;x+=6){
    rod(V(x,-4,z),V(x,1.3,z),.13,.13,sash);
    rod(V(x,1.12,z-.65),V(x,1.12,z+.65),.09,.09,sash);
    rod(V(x,-.55,z),V(x+1.7,1.1,z),.09,.09,sash);
   }
   for(let dz of [-.38,.34])rod(V(-21,1.41,z+dz),V(21,1.41,z+dz),.27,.27,C(0x826044),9);
 }
 batch(false);
 const bark=C(0x372c23);
 function leaves(center,size,N,phase){
  for(let i=0;i<N;i++){
   let xyz=V(r(-1,1),r(-1,1),r(-1,1)).normalize().multiplyScalar(size*r(.1,1.));
   xyz.y*=.74;
   let p=center.clone().add(xyz);
 let axis=V(r(-1,1),r(-.88,.1),r(-1,1)).normalize().multiplyScalar(size*r(.12,.30));
   let bitangent=axis.clone().cross(V(r(-1,1),r(-1,1),r(-1,1))).multiplyScalar(.42);
   let q=p.clone().add(axis),corner=q.clone().addScaledVector(axis,.34);
   let h=r(0,1);
   let tone=C(h<.14?0xa77731:h<.46?0x72742e:0x474d22,phase*r(.31,1.59)*(1+xyz.y/size*.6));
   quad(p,q.clone().add(bitangent),corner,q.clone().sub(bitangent),tone);
  }
 }
 function tree(x,z,h,width,sparse=false){
  shade(x,z,width*2,width*2);
  shade(x-4,z+1.5,11,2*width,.36);
  let start=V(x,-3.96,z),p=start.clone(),l=r(-.45,.45);
  for(let i=1;i<=8;i++){
   let a=i/8,tip=start.clone().add(V(l*a+r(-.12,.12),h*a,.18*Math.sin(i*1.28)));
   rod(p,tip,.021*h*(1.1-a),.021*h*(1.-a),bark,5);
   if(i>2){
    let arm=i*2.4;
    for(let j=0;j<4;j++){
     let theta=arm+j*1.65;
     let spread=width*r(.55,1.24)*Math.sqrt(1.17-a);
     let end=tip.clone().add(V(spread*Math.sin(theta),r(.14,.26)*h,spread*Math.cos(theta)));
     let mid=tip.clone().lerp(end,.54).add(V(r(-.21,.22),-.31,r(-.22,.23)));
     rod(tip,mid,.0061*h,.0029*h,bark,3);
     rod(mid,end,.0029*h,.009,bark,3);
     for(let i=0;i<5;i++){
      let b=end.clone().lerp(mid,r(0,.84)),e=b.clone().add(V(r(-.56,.56),r(.12,.89),r(-.58,.58)));
      rod(b,e,.014,.003,bark,3);
      if(!sparse||rand()>.59)leaves(e,r(.38,.8),sparse?17:29,.24+.68*a);
     }
    }
   }
   p=tip;
  }
 }
 for(let args of [[9.7,3.23,6.6,2.52],[9.4,-6.4,7.6,2.39,true],[10.5,-13,5.7,3.1],[19.25,-4.2,5.34,2.36],[9.1,9.1,6.65,2.11,true],[-6,-17,7,2.1],[-1.2,-18,4.96,2.8]])tree(...args);
 for(let args of [[-25,3,11,4],[-23,15,10.9,5.2],[-24,-7,9.5,5.7],[-10,16,7.3,4.35],[1.5,17,7.5,5.2],[10.7,18,11.9,5.67],[-21,-18,10,4.6],[19.3,2.2,7.5,3.4]])tree(...args,true);
 // Wind-bent grasses in the broken sill
 for(let j=0;j<118;j++){
  let a=V(r(5.76,6.29),.025,rand()<.5?r(-4.4,-3.24):r(-1.1,.45));
  let h=r(.14,.69), c=a.clone().add(V(r(-.17,.17),h,r(-.11,.11)));
  let b=a.clone().lerp(c,.6);b.y+=.083;
  let col=C(rand()<.4?0xb09452:0x8e8836,r(.36,1.21));
  tri(a,b,a.clone().add(V(.009,0,.011)),col);
  tri(b,c,b.clone().add(V(.005,0,.009)),col);
  if(rand()<.12)leaves(c,.13,9,.85);
 }
 batch(true);
}
