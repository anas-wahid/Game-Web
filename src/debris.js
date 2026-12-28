import * as THREE from 'three';

// All loose material is static. Pack the facets of each material in a single draw.
export function addDebris(scene,level=0) {
  let seed = 3734621+967*level;
  function rnd() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const range = (a,b) => a + (b-a)*rnd();
  const choose = a => a[Math.floor(rnd()*a.length)];
  const near = () => (rnd()+rnd()+rnd()+rnd()-2)*0.94;
  const tau = Math.PI*2;
  const pigment = (hex, level = 1) => new THREE.Color(hex).multiplyScalar(level);
  const batches = [];
  function material(name, settings = {}, basic = false) {
    const props = { side: THREE.DoubleSide, vertexColors: true, ...settings };
    const mat = basic ? new THREE.MeshBasicMaterial(props)
      : new THREE.MeshStandardMaterial({roughness: .91, ...props});
    mat.name = name;
    mat.forceSinglePass = true;
    const p = [], c = [], uv = [];
    function tri(a,b,d,col,f=1) {
      if(level && [a,b,d].some(p=>p[0]>.25 && p[2]>-11.55 && p[2]<-7.48))return;
      for(const v of [a,b,d]) {
        p.push(v[0],v[1],v[2]);
        c.push(col.r*f, col.g*f, col.b*f);
        if(basic) c.push(f);
        if(mat.map) uv.push(v[3] || 0, v[4] || 0);
      }
    }
    function quad(a,b,d,e,col,f=1) {
      tri(a,b,d,col,f); tri(a,d,e,col,f);
    }
    batches.push(() => {
      if(!p.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(c,basic?4:3));
      if(uv.length) geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo,mat);
      mesh.name = name;
      mesh.receiveShadow = !basic;
      mesh.castShadow = !mat.transparent;
      scene.add(mesh);
      p.length = c.length = uv.length = 0;
    });
    return {tri,quad};
  }
  function paint(w,h,fn,repeat=false) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    fn(canvas.getContext('2d',{willReadFrequently:true}),w,h);
    const tex=new THREE.CanvasTexture(canvas);
    if(repeat) tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.anisotropy=4;
    return tex;
  }
  function grain(ctx,w,h,power) {
    const img = ctx.getImageData(0,0,w,h);
    const data = img.data;
    for(let i=0;i<data.length;i+=4) {
      const d=(rnd()+rnd()-1)*power;
      data[i]+=d; data[i+1]+=d; data[i+2]+=d;
    }
    ctx.putImageData(img,0,0);
  }
  function foundation(ctx,w,h,base) {
    ctx.fillStyle=base;
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<1500;i++){
      const x=rnd()*w, y=rnd()*h;
      ctx.fillStyle=rnd()<.68?'#221a1322':'#ffffee33';
      ctx.beginPath();
      ctx.arc(x,y,.45+Math.pow(rnd(),9)*14,0,tau);
      ctx.fill();
    }
  }
  const stoneMap = paint(256,256,(c,w,h) => {
    foundation(c,w,h,'#e9e6e3');
    for(let i=0;i<900;i++) {
      c.fillStyle=choose(['#ffffff66','#1a161133','#11111155']);
      c.beginPath();
      c.arc(w*rnd(),h*rnd(),range(.15,1.7),0,tau);
      c.fill();
    }
    grain(c,w,h,87);
  },true);
  const woodMap = paint(512,256,(c,w,h) => {
    c.fillStyle='#e2d7bf'; c.fillRect(0,0,w,h);
    for(let i=0;i<780;i++) {
      const y=h*rnd();
      c.strokeStyle=choose(['#3c2e201e','#140c0622','#fffcf84d']);
      c.lineWidth=range(.4,1.6)+Math.pow(rnd(),9)*6;
      c.beginPath(); c.moveTo(-4,y);
      c.bezierCurveTo(140,y+range(-26,24),408,y+range(-8,20),516,y);
      c.stroke();
    }
    for(let i=0;i<1100;i++) {
      c.fillStyle=choose(['#29242044','#f1eee352','#23201644']);
      c.fillRect(w*rnd(),h*rnd(),1+Math.pow(rnd(),4)*114,rnd()*2);
    }
    grain(c,w,h,54);
  },true);
  const aoMap = paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,1)');
    g.addColorStop(.35,'rgba(255,255,255,.9)');
    g.addColorStop(.57,'rgba(255,255,255,.5)');
    g.addColorStop(.81,'rgba(255,255,255,.12)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const rubble=material('Chipped plaster, stone and clinker',{map:stoneMap,bumpMap:stoneMap,bumpScale:.005});
  const timber=material('Split laths',{map:woodMap,bumpMap:woodMap,bumpScale:.003});
  const rust=material('Rusted steel',{map:stoneMap,metalness:.29,roughness:.71});
  const metal=material('Tin and aluminium',{metalness:.65,roughness:.36});
  const leaves=material('Dried leaves',{map:stoneMap});
  const glass=material('Glass fragments',{transparent:true,opacity:.49,roughness:.12,metalness:.19,depthWrite:false});
  const shade=material('Debris contact',{transparent:true,map:aoMap,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1},true);
  const dirtMap=paint(256,256,c=>{
    for(let i=0;i<3700;i++){
      const x=near()*98,y=near()*82;
      const fade=Math.max(0,1-(x*x+y*y)/15400);
      if(fade<=0) continue;
      c.globalAlpha=fade*range(.22,.78);
      c.fillRect(128+x,128+y,range(.6,2.4),range(.6,1.8));
    }
  });
  const dirt=material('Settled grit',{map:dirtMap,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-.3,polygonOffsetUnits:-1},true);
  const black=pigment(0x000000);
  const white=pigment(0xffffff);
  function local(x,z,a,y=0) {
    const co=Math.cos(a),si=Math.sin(a);
    return (X,Y,Z,u=0,v=0)=>[x+co*X-si*Z,y+Y,z+co*Z+si*X,u,v];
  }
  function shadow(f,w,d,o) {
    shade.quad(f(-w,.0014,-d,0,0),f(-w,.0014,d,0,1),
      f(w,.0014,d,1,1),f(w,.0014,-d,1,0),black,o*.55);
  }
  const stoneColors=[0x9b9282,0x928e85,0x7c776f,0x726959,0x565451,0xaaa399,0xb0a898,0xb1afa5];
  const lime=[0xe1dcd1,0xd4cdbe,0xc8bfb0,0xc8bfa9];
  const clay=[0xae6145,0x985033,0x9a5742,0x823d2c,0xb36c51];
  // Different chips have different fracture patterns. Small grit has only a few
  // facets, larger stones have an asymmetrical beveled shoulder and exposed core.
  function chip(x,z,w,d,h,col,angle,brick=false) {
    const f=local(x,z,angle);
    const n=brick?8:w>.14?6:w>.085?5:4;
    const cw=w*.5,cd=d*.5;
    const top=[],base=[];
    const u0=rnd(),v0=rnd();
    const run=range(-.4,.4)*h;
    const bevel=brick ? .91 : range(.49,.96);
    for(let i=0;i<n;i++){
      const theta=(i+range(-.24,.24))*tau/n;
      const ch=range(.6,.98);
      const a=brick?[ch,1,1,ch,-ch,-1,-1,-ch][i]:Math.cos(theta)*range(.78,1.18);
      const b=brick?[-1,-ch,ch,1,1,ch,-ch,-1][i]:Math.sin(theta)*range(.78,1.18);
      const u=u0+a*cw*2.8, v=v0+b*cd*2.8;
      base.push(f(a*cw,.0009,b*cd,u+h*2,v-h*2));
      const bevelHere=bevel*range(brick ? .95 : .78,1.06);
      top.push(f(a*cw*bevelHere,h*range(brick ? .91 : .61,1.07)+run*a,b*cd*bevelHere,u,v));
    }
    const cap=f(0,h*1.05,0,u0,v0);
    const coating = brick && rnd()<.28 ? pigment(choose(stoneColors)) : col;
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      rubble.tri(cap,top[j],top[i],coating,range(.91,1.05));
      const side=(v,s)=>[v[0],v[1],v[2],u0+s,v0+v[1]*2.8];
      const len=Math.hypot(base[j][0]-base[i][0],base[j][2]-base[i][2])*2.8;
      rubble.quad(side(base[i],0),side(top[i],0),side(top[j],len),side(base[j],len),col,range(.6,.93));
    }
    shadow(f,w*.9,d*.96,brick ? .72 : .57);
  }
  function grit(x,z,w,d,c) {
    const f=local(x,z,rnd()*tau);
    const a=f(-w*.5,.0012,d*.24,0,0), b=f(w*.28,.0012,d*.47,0,.11);
    const t=f(0,Math.min(.014,w*.22)+.001,-d*.13,.06,.06),e=f(w*.42,.0014,-d*.52,.1,.05);
    rubble.tri(a,b,t,c);rubble.tri(t,b,e,c,.66);rubble.tri(e,a,t,c,.83);
    if(w>.029) shadow(f,w*.97,d*1.11,.48);
  }
  function plank(x,z,length,width,h,angle,tint,tilt=0) {
    const f=local(x,z,angle), color=pigment(tint);
    const l=length*.5,b=width*.5, v0=rnd(), u0=rnd();
    const edge = (x1,z1,y1)=>f(x1,y1+(x1+l)*tilt,z1,u0+x1*.89,v0+z1*4);
    const n=width>.061?10:4;
    let last;
    for(let i=0;i<=n;i++){
      const z1=-b+width*i/n;
      const p=-l+range(0,.04),q=l-range(.001,Math.min(.17,length*.29));
      const row=[edge(p,z1,0),edge(p,z1,h),edge(q,z1,h),edge(q,z1,0)];
      if(last) {
        timber.quad(last[0],row[0],row[1],last[1],color,.53);
        timber.quad(last[1],row[1],row[2],last[2],color);
        timber.quad(last[2],row[2],row[3],last[3],color,.75);
      }
      if(i===0||i===n) timber.quad(...row,color,.67);
      last=row;
    }
    shadow(f,length*.83,width*1.21,.78);
    if(width>.064){
      for(const ln of [-.27,.32]) {
        const a=ln*width;
        const aa=-l+.069;
        rust.quad(edge(aa,a,h+.001),edge(aa+.009,a,h+.001),edge(aa+.009,a+.009,h+.001),
          edge(aa,a+.009,h+.001),pigment(0x493c33));
      }
    }
  }
  function sheet(x,z,length,width,angle,tilt) {
    const f=local(x,z,angle);
    const n=Math.floor(width/.028);
    const tone=pigment(0x6d726a);
    let prev;
    for(let i=0;i<=n;i++){
      const v=(i/n-.5)*width;
      const h=.034+.027*Math.cos(i*1.57);
      const row=[];
      for(let j=0;j<=5;j++) {
        const u=(j/5-.5)*length+near()*.056;
        const dent=(j>3? (j-3)*.06:0)*(i/n);
        row.push(f(u,h+tilt*(u+length*.5)+dent+near()*.012,v,j/5,i/n));
        if(j&&prev) rust.quad(prev[j-1],row[j-1],row[j],prev[j],tone,range(.84,1.04));
      }
      prev=row;
    }
    shadow(f,length*.91,width*.89,.82);
  }
  function rod(x,z,len,angle,rise) {
    const f=local(x,z,angle);
    const col=pigment(choose([0x553727,0x673a26,0x72543f]));
    let last;
    const sides=6,n=Math.ceil(len/.085);
    for(let i=0;i<=n;i++){
      const u=i/n,r=.009;
      const bend=Math.max(0,(u-.73)/.27);
      const row=[];
      for(let j=0;j<=sides;j++) {
        const a=j/sides*tau;
        row.push(f((u-.5)*len,.011+bend*bend*rise+r*Math.cos(a),.096*bend+r*Math.sin(a),u*8,j/sides));
        if(j&&last) rust.quad(row[j-1],last[j-1],last[j],row[j],col,range(.69,1.02));
      }
      last=row;
    }
    shadow(f,len*.77,.033,.64);
  }
  function leaf(x,z) {
    const f=local(x,z,tau*rnd());
    const l=range(.024,.066),d=l*range(.21,.5);
    const c=pigment(choose([0x754629,0x9e723a,0x644223,0x997548,0x977b48,0x684832,0x665531,0x865528]));
    const tip=f(l,rnd()*.026+.004,d*near(),.4,.8),stem=f(-l,.004,0,.44,.17);
    const m=f(0,.003,0,.41,.52);
    for(let i of [-1,1]){
      const c1=f(-l*.32,range(.002,.017),d*i,.38+.14*i,.46);
      const c2=f(l*.47,range(.003,.009),d*i*.68,.38+.12*i,.67);
      leaves.tri(stem,c1,m,c,.71); leaves.tri(c1,c2,m,c); leaves.tri(tip,m,c2,c,1.08);
    }
    shadow(f,l*1.5,d*1.91,.55);
  }
  function shard(x,z) {
    const f=local(x,z,tau*rnd());
    const l=.015+.119*Math.pow(rnd(),3),d=l*range(.21,.68);
    const c=pigment(choose([0x719a93,0x72959b,0xadc0b6,0x56766b]));
    const h=.005+rnd()*.014;
    const a=f(-l,h,d*.1),b=f(l*range(-.5,.75),.006,-d),e=f(l,.004,d);
    glass.tri(a,b,e,c);
    glass.quad(a,b,f(l*.3,.001,-d),f(-l,h-.004,d*.1),c,.38);
    shadow(f,l*1.51,d*1.55,.27);
  }

  // One small print atlas for the newspapers, crushed cans, and opened packs.
  const printMap=paint(1024,1024,(c,w,h)=>{
    c.textAlign='center';
    for(let i=0;i<2;i++) {
      c.save();c.translate(i*512,0);
      c.fillStyle=i?'#c7bca4':'#c9c7bd'; c.fillRect(0,0,512,640);
      c.fillStyle='#35322d'; c.font='bold 58px Georgia';
      c.fillText(i?'Industrial Review':'Evening Journal',256,63,460);
      c.fillRect(25,80,462,4); c.fillRect(25,90,462,1);
      c.font='bold 34px Georgia';
      c.fillText(i?'New life for the district':'Mills face final closure',256,133,480);
      for(let j=0;j<5;j++) {
        const x=24+94*j;
        for(let k=0;k<66;k++) {
          c.fillStyle=k%10===0?'#24221e':'#524d45';
          let u=0;
          while(u<73) {
            const ww=range(4,15);
            c.fillRect(x+u,151+k*7,ww,k%10===0?4:2.5);
            u+=ww+range(1.6,3.8);
          }
        }
      }
      c.fillStyle='#8b887e'; c.fillRect(25,148,275,173);
      for(let j=0;j<17;j++) {
        const x=25+rnd()*218,t=range(15,130),bw=range(11,50);
        c.fillStyle=choose(['#4f4e4c','#343331','#665f55']);c.fillRect(x,321-t,bw,t);
        c.fillStyle='#a39f96';
        for(let u=3;u<bw-4;u+=8) for(let v=5;v<t-5;v+=10) c.fillRect(x+u,321-t+v,4,6);
      }
      c.fillStyle='#474743'; c.fillRect(309,416,180,110);
      c.fillStyle='#c9c5b9';c.font='bold 29px Arial';c.fillText('FOR LEASE',399,480,158);
      c.restore();
    }
    for(let i=0;i<3;i++) {
      c.save();c.translate(i*340,640);
      c.fillStyle=['#941c19','#163844','#b13727'][i];c.fillRect(0,0,340,384);
      c.fillStyle='#d6cba8';c.fillRect(0,26,340,9);c.fillRect(0,346,340,8);
      c.beginPath();c.arc(171,160,102,0,tau);c.fill();
      c.fillStyle=i===1?'#273333':'#8a2922';
      c.font='italic 900 67px Georgia';
      c.fillText(['TIDE','BREW','STAG'][i],170,180,190);
      c.fillStyle='#d6cba8';c.font='bold 19px Arial';
      c.fillText(['BLOOD ORANGE','S T R O N G','FILTER TIPS'][i],170,300);
      c.fillRect(15,151,45,143);c.fillStyle='#292824';
      for(let j=18;j<57;j+=3) c.fillRect(j,158,range(1,2.7),128);
      c.restore();
    }
    for(let i=0;i<2100;i++) {
      c.fillStyle=choose(['#120f0b14','#fff2d714','#56461b17']);
      c.beginPath();c.arc(w*rnd(),h*rnd(),rnd()**3*19,0,tau);c.fill();
    }
    grain(c,w,h,44);
  });
  const paper=material('Faded newsprint',{map:printMap,roughness:.96});
  const label=material('Labels',{map:printMap,metalness:.24,roughness:.42});
  function page(x,z,a,w=.29,offset=0) {
    const f=local(x,z,a);
    const ix=rnd()<.5?.005:.505;
    const col=pigment(white,range(.61,.91));
    const curl=range(.02,.048);
    let prev;
    for(let i=0;i<=7;i++) {
      const row=[];
      for(let j=0;j<=6;j++) {
        const u=j/6,v=i/7;
        const fold=Math.max(0,.012-2*Math.abs(u-.5));
        const lift=curl*(u*v)**3;
        row.push(f(w*(u-.5),.0035+offset+lift+fold+rnd()*.004,1.29*w*(v-.5),ix+.485*u,.995-.61*v));
        if(j&&prev) paper.quad(prev[j-1],row[j-1],row[j],prev[j],col,range(.94,1));
      }
      prev=row;
    }
    shadow(f,w*.88,w*1.14,.61);
  }
  function pack(x,z,a) {
    const f=local(x,z,a);
    const bl=f(-.027,.002,.044),br=f(.027,.002,.044),tl=f(-.027,.002,-.044),tr=f(.027,.002,-.044);
    const k=f(-.027,.026,.044,.666,.004),l=f(.027,.026,.044,.993,.004);
    const m=f(-.027,.026,-.044,.666,.368),n=f(.027,.026,-.044,.993,.368);
    paper.quad(m,k,l,n,white);
    const base=pigment(0xbbb3a1);
    rubble.quad(tl,tr,n,m,base);
    rubble.quad(tr,br,l,n,base);
    rubble.quad(bl,tl,m,k,base);
    rubble.quad(br,bl,k,l,base);
    paper.quad(m,n,f(.027,.043,-.065,.993,.33),f(-.027,.043,-.065,.666,.33),white);
    shadow(f,.065,.086,.74);
  }
  function can(x,z,a,kind,crush) {
    const f=local(x,z,a);
    const tint=pigment(0xccc4b6);
    const n=12;
    const ring=[[-1,.82],[-.94,.82],[-.81,1],[-.44,1],[.3,1],[.86,1],[.97,.83],[1,.85]];
    let prev;
    const spin=range(.9,2.7);
    const axis=.061-crush*.013;
    for(const [u,r] of ring) {
      const row=[];
      for(let j=0;j<=n;j++) {
        const t=j/n*tau+spin;
        const bend=(1-u*u)*crush*Math.max(.01,Math.cos(t));
        const radius=.033*r*(1-bend*.89);
        row.push(f(u*axis+bend*.009,.032+radius*Math.cos(t),radius*Math.sin(t),kind*.332+.004+j/n*.321,.18+u*.165));
        if(j&&prev) {
          if(Math.abs(u)>.9 || u===-.81) metal.quad(prev[j-1],row[j-1],row[j],prev[j],tint);
          else label.quad(prev[j-1],row[j-1],row[j],prev[j],white);
        }
        if(j&&Math.abs(u)===1) metal.tri(row[j-1],row[j],f(u*axis*.97,.032,0),tint,.85);
      }
      prev=row;
    }
    const p=f(axis+.0002,.044,0);
    for(let j=0;j<12;j++) {
      const v=j=>f(axis+.0002,.044+.009*Math.cos(tau*j/12),.007*Math.sin(tau*j/12));
      metal.tri(p,v(j),v(j+1),pigment(0x221d18));
    }
    shadow(f,.103,.059,.83);
  }

  // The breach has a fan of masonry, with heavy pieces close to the footing.
  for(let i=0;i<360;i++) {
    const z=range(-4.6,.6)+near()*.33;
    const x=5.94-Math.pow(rnd(),1.55)*2.34;
    const strength=(x-3.6)/2.34;
    const height=.08+.29*strength*(.6+.4*Math.sin(z*4));
    if(rnd()<.16) {
      chip(x,z,range(.14,.246),.11,range(.039,.098),pigment(choose(clay)),tau*rnd(),true);
    } else {
      const w=range(.065,.13)+height*rnd()**2;
      chip(x,z,w,w*range(.44,1.14),Math.min(w*.82,height*range(.23,1.36)),
        pigment(choose(rnd()<.13?clay:stoneColors)),tau*rnd());
    }
  }
  for(let i=0;i<24;i++) {
    const z=range(-4.6,.65);
    shadow(local(5.3+near()*.39,z,near()),range(.5,1.4),range(.44,.96),.23);
  }
  const occupied=(x,z)=>(x<-1.19&&z<2.35&&z>-1.9) || (x>.9&&x<3.9&&z<-12.2);
  function cluster(cx,cz,dx,dz,n,scale) {
    shadow(local(cx,cz,0),dx*.91,dz*.96,.14);
    for(let i=0;i<4;i++) {
      const w=range(.41,.78),d=range(.41,.78);
      const f=local(cx+dx*near(),cz+dz*near(),rnd()*tau);
      dirt.quad(f(-w,.001,-d,0,0),f(-w,.001,d,0,1),f(w,.001,d,1,1),f(w,.001,-d,1,0),black,.74);
    }
    for(let i=0;i<n;i++){
      const x=cx+dx*near(),z=cz+dz*near();
      if(Math.abs(x)>5.96||z>9.94||z<-13.94||occupied(x,z)) continue;
      const s=.012+(.024*rnd()+.176*rnd()**5)*scale;
      const pick=rnd(), palette=pick<.08?clay:pick<.41?lime:stoneColors;
      const color=pigment(choose(palette),range(.67,1.09));
      if(s<.064 || (s<.12&&rnd()<.68)) grit(x,z,s,s*range(.51,1.34),color);
      else chip(x,z,s,s*range(.47,1.2),s*range(.056,palette===lime ? .17 : .51),color,rnd()*tau);
    }
  }
  // Windrows along walls, pillars, and in the lee of the breach.
  for(let i=0;i<33;i++) {
    cluster(choose([5.62,-5.68]),range(-13.75,9.6),range(.26,.83),range(.5,2.3),60,1);
  }
  for(let i=0;i<10;i++) cluster(range(-5.76,5.76),choose([-13.7,9.72]),2,.38,45,.88);
  for(const z of [3,8,-2,-7,-12]) cluster(0,z,.73,.82,66,.93);
  for(let i=0;i<6;i++) cluster(range(-5.8,.25),-2.3,1,.42,36,1);
  for(let i=0;i<14;i++) cluster(range(3.85,5.77),range(-4.81,1.22),1.25,1.11,51,.86);
  for(const [x,z,dx,dz] of [
    [1.44,5.14,1.44,.52],[.44,4.2,.97,1.1],[-3.4,3.12,1.22,.65],[-2.8,6,.53,1.1],
    [-4.1,7.9,1.6,.62],[3.76,2.7,1.3,.51],[4.4,8.46,1.51,.72],[-1.23,-.36,.61,1.3],
    [2.21,-4.78,1.21,.84],[-3.26,-7.61,1,.77],[-1.12,-10.5,1,.64],[3.56,-8.74,1.14,1.52]
  ]) cluster(x,z,dx,dz,71,1.12);
  for(let i=0;i<520;i++) {
    const x=range(-5.9,5.9),z=range(-13.9,9.9);
    if(!occupied(x,z)) grit(x,z,range(.014,.052),range(.011,.043),pigment(choose(stoneColors)));
  }
  for(let i=0;i<460;i++){
    const x=5.91-rnd()**1.8*2.21,z=range(-13.91,9.89);
    if(z< -4.12 || z>.32) shard(x,z);
  }
  for(let i=0;i<390;i++){
    const x=5.81-3.8*rnd()**2.25,z=range(-13.85,9.82);
    if(!occupied(x,z)) leaf(x,z);
  }
  for(let i=0;i<92;i++) leaf(1.33+near(),3.55+near());

  const boards=[0xb7a084,0x8d7562,0x9c8973,0xa39d8f,0x977e63];
  for(const [x,z,length,width,angle,slope=0] of [
    [1.07,4.47,1.76,.093,.33],[1.36,4.7,1.21,.12,-.12,.062],
    [1.66,4.25,.81,.057,.61],[.21,2.47,.8,.064,.64],
    [4.19,1.73,1.8,.138,1.32],[4.49,1.75,2.08,.107,1.35],
    [3.87,-1.41,1.86,.156,-.23,.14],[3.61,-2.86,1.45,.13,.75,.18],
    [4.78,-8.3,1.2,.094,2.14],[4.33,-8.3,1.72,.174,1.68],
    [-4.8,-7.11,1.52,.115,-1.2],[-4.92,-7.8,1.92,.14,-1.54,.06],
    [-4.83,7.1,2.09,.142,1.8],[-5.22,7.56,1.24,.076,1.96],
    [-1.6,-10.84,.95,.14,.72],[-1.27,-10.57,.95,.14,.93,.04],
  ]) plank(x,z,length,width,.025,angle,choose(boards),slope);
  for(let i=0;i<52;i++){
    const x=choose([-5.23,4.98])+near()*.63,z=range(-13.36,9.41);
    if(!occupied(x,z)) plank(x,z,range(.16,.67),range(.014,.049),.009,rnd()*tau,choose(boards));
  }
  rod(3.76,-.94,2.14,-.62,.23);
  rod(3.72,-.62,2.11,-.61,.31);
  rod(3.11,-3.24,1.88,-.22,.27);
  rod(3.77,1.25,1.37,1.66,.09);
  rod(-3.68,-7.72,2.21,2.51,.12);
  sheet(3.68,-2.36,1.68,.62,-.42,.127);
  sheet(4.24,-3.26,1.19,.52,.14,.24);
  sheet(-4.51,-8.18,1.55,.77,2.18,.062);

  // Litter drifts into corners and collects just beyond the improvised bedding.
  page(-2.54,2.95,.42,.33); page(-2.69,2.81,-.44,.317,.013);
  page(-2.95,3.27,.98,.24); page(-3.5,2.64,-.39,.21);
  page(-.74,.52,1.7,.34); page(-.79,.65,1.02,.29,.009);
  page(-.97,4.98,.45,.29); page(-4.52,6.52,.91,.27);
  page(3.11,6.17,-1.16,.34); page(4.48,-10.55,2.83,.32);
  page(2.78,-11.99,-.85,.37); page(2.92,-11.96,.45,.34,.014);
  page(-2.56,-3.14,.56,.34); page(-1.11,-9.92,.55,.21);
  for(const [x,z] of [[-2.21,2.74],[-1.14,.98],[.72,3.88],[-.67,4.88],[-3.37,2.88],[3.4,-12.12],[1.63,-11.87],[-2.89,-3.71],[4.76,7.74],[2.6,-2.1]]) {
    can(x,z,rnd()*tau,choose([0,1]),rnd());
  }
  pack(-2.29,3.13,.48);pack(-.62,.2,.71);pack(1.75,-11.76,-.86);
  for(const finish of batches) finish();
}
