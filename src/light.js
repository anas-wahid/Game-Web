import * as T from 'three';
import {HDRLoader} from '../vendor/HDRLoader.js';

const direction = new T.Vector3(1,.343,-.364).normalize();
function noiseTexture(){
 let v=new Uint8Array(256*256), s=42;
 for(let i=0;i<v.length;i++) v[i]=(s=(s*16807)%2147483647)%256;
 let tex=new T.DataTexture(v,256,256,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}

const giCode=`
uniform highp sampler3D probes;
uniform sampler2D grit;
varying vec3 vRoom;
vec3 cubeSide(vec3 xyz,float side){
 vec3 val=texture(probes,vec3(xyz.xy,(xyz.z+side)/6.0)).rgb;
 return val*val*2.3;
}
vec3 indirectLight(vec3 wp,vec3 n){
 vec3 uvw=clamp((wp+vec3(6.,0.,14.)+.105*n)/vec3(12.,1.,24.),vec3(.016,0.,.008),vec3(.984,20.,.992));
 float deck=clamp(floor((wp.y+.20)/4.95),0.,3.);
 float local=clamp((wp.y-4.95*deck+.1*n.y)/4.55,.042,.958);
 uvw.y=(deck+local)/4.;
 if(wp.x>.36&&wp.z>-11.42&&wp.z<-7.58)uvw.y=clamp((wp.y+.20+.10*n.y)/19.80,.011,.989);
 vec3 light=vec3(0.);
 vec3 sq=n*n;
 light+=sq.x*cubeSide(uvw, n.x>0.?0.:3.);
 light+=sq.y*cubeSide(uvw, n.y>0.?1.:4.);
 light+=sq.z*cubeSide(uvw, n.z>0.?2.:5.);
 return light;
}
float grain(vec2 p){return texture2D(grit,p/256.).r;}
float dirt(vec2 p){return grain(p)*.49+grain(p*3.5)*.28+grain(p*11.)*.15+grain(p*37.)*.08;}
`;
const ageCode=`
 vec3 wp=vRoom;
 vec2 flatCoord=vec2(wp.x+.73*wp.z,wp.y);
 float stain=dirt(vec2(flatCoord.x*3.,flatCoord.y*.75));
 float above=mod(wp.y+.20,4.95)-.20;
 float boundary=min(above,4.55-above);
 float fade=1.-smoothstep(.0,.13+.38*stain,max(0.,boundary));
 float rain=grain(vec2(flatCoord.x*19.,wp.y*.8))+.4*grain(flatCoord*45.);
 float soot=pow(smoothstep(.29,.86,stain),2.);
 vec3 col=vec3(.97,1.,1.03)*(1.09-.4*soot);
 col*=1.-fade*(.39+.23*rain);
 col*=1.-.29*smoothstep(.74,1.32,rain)*soot;
 diffuseColor.rgb*=col;
`;
const floorCode=`
 uniform sampler2D damaged;
 uniform sampler2D cracks;
`;
const wear=`
 vec2 pos=vRoom.xz;
 float stains=dirt(pos*1.08);
 float scum=dirt(pos*5.75);
 float mottled=smoothstep(.30,.69,stains*.69+scum*.31);
 vec3 layer=texture2D(damaged,mat2(.13,.21,-.21,.13)*pos).rgb;
 vec3 aged=texture2D(cracks,pos*.317).rgb;
 float split=smoothstep(.35,.62,dirt(pos*.62+33.));
 float line=clamp(aged.r*4.2,.17,1.16);
 diffuseColor.rgb=mix(diffuseColor.rgb,layer*vec3(.78,.94,1.09),.73*mottled);
 diffuseColor.rgb*=mix(1.,line,split)*(.57+scum*.73);
 diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.24,.64,.12))),diffuseColor.rgb,.24);
 diffuseColor.rgb*=vec3(.85,.9,.97);
 vec2 seam=abs(fract((pos+.05)/vec2(3.,5.)+.5)-.5)*vec2(3.,5.);
 float border=min(seam.x,seam.y);
 diffuseColor.rgb*=.63+.37*smoothstep(.002,.018,border+(.5-scum)*.039);
 float nearWall=min(6.-abs(pos.x),12.-abs(pos.y+2.));
 if ((vRoom.y<8. && pos.x<(vRoom.y>1.?1.50:0.))||(vRoom.y>=8.&&pos.x>-1.)) nearWall=min(nearWall,abs(pos.y+2.)-.15);
 float postDist=length(max(vec2(abs(pos.x),abs(mod(pos.y+4.5,5.)-2.5))-.24,0.));
 diffuseColor.rgb*=.48+.52*smoothstep(-.015,.35+stains*.28,min(postDist,nearWall));
 float wet=smoothstep(.55,.604,.74*stains+.2*scum+.06*rainNoise);
 diffuseColor.rgb*=1.-wet*.32;
`.replace('rainNoise','grain(pos*116.)');

// A second scale of rain staining breaks up the repeat of the roll roofing.
const felt=`
 vec2 parcel=vRoom.xz;
 float pool=dirt(parcel*1.5+5.)*.69+dirt(parcel*6.)*.23+.08*grain(parcel*139.);
 float wetRoof=smoothstep(.59,.647,pool)*step(vRoom.y,14.885);
 float residue=grain(parcel*.8);
 float curb=min(6.-abs(parcel.x),12.-abs(parcel.y+2.));
 float edge=min(curb,length(max(abs(parcel-vec2(2.145,.73))-vec2(1.54,1.80),0.)));
 edge=min(edge,length(max(abs(parcel-vec2(-4.125,-2.66))-vec2(1.14,1.8),0.)));
 float darkening=mix(.39,1.,smoothstep(.0,.14+residue*.33,edge));
 diffuseColor.rgb*=darkening*(1.29-.69*pool)*(.74+.56*grain(parcel*74.));
 diffuseColor.rgb*=mix(vec3(.85,.92,1.),vec3(1.,.85,.61),smoothstep(.52,.84,residue)*.43);
 diffuseColor.rgb*=1.-.49*wetRoof;
`;
const rain=`
 vec3 skyBounce=reflect(normalize(vRoom-cameraPosition),worldN);
 float grazing=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
 vec3 sheen=mix(vec3(.64,.46,.31),vec3(.37,.46,.59),smoothstep(.08,.74,skyBounce.y));
 sheen+=vec3(1.,.54,.13)*pow(max(0.,dot(skyBounce,normalize(vec3(1.,.343,-.364)))),14.);
 reflectedLight.indirectSpecular+=sheen*(.04+.67*grazing)*wetRoof*darkening;
`;

export async function illuminate(scene,renderer){
 const loader=new T.TextureLoader();
 const [sunset,district,hdr,buffer]=await Promise.all([
  loader.loadAsync('assets/horizon.png'),
  loader.loadAsync('assets/district.png'),
  new HDRLoader().loadAsync('assets/sky.hdr'),
  fetch(T.DefaultLoadingManager.resolveURL('assets/indirect.bin')).then(r=>r.arrayBuffer())
 ]);
 const source=new Uint8Array(buffer),rgba=new Uint8Array(32*48*64*6*4);
 if(source.length!==32*48*64*6*3)throw new Error('Incomplete light bake');
 for(let i=0,j=0;i<source.length;i+=3,j+=4){
  rgba[j]=source[i];rgba[j+1]=source[i+1];rgba[j+2]=source[i+2];rgba[j+3]=255;
 }
 const probes=new T.Data3DTexture(rgba,32,48,64*6);
 probes.format=T.RGBAFormat;probes.type=T.UnsignedByteType;
 probes.minFilter=probes.magFilter=T.LinearFilter;
 probes.needsUpdate=true;
 const grit=noiseTexture();
 const sun=new T.DirectionalLight(new T.Color().setRGB(1,.475,.148),17);
 sun.target.position.set(0,9.2,-2);
 sun.position.copy(sun.target.position).addScaledVector(direction,29);
 sun.castShadow=true;
 const sh=sun.shadow;
 Object.assign(sh.camera,{left:-14.25,right:14.25,top:13.45,bottom:-13.45,near:1,far:56});
 sh.camera.updateProjectionMatrix();
 sh.mapSize.set(3072,2816);sh.normalBias=.011;sh.bias=-.000075;sh.radius=2.6;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 scene.add(sun,sun.target);
 const materials=new Set();
 scene.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material;
  if(!m.isMeshStandardMaterial)return;
  o.castShadow=!m.transparent;
  o.receiveShadow=true;
  m.shadowSide=T.DoubleSide;
  if(!m.isMeshStandardMaterial||materials.has(m))return;
  materials.add(m);
  const roof=m.name==='Tar and grit', floor=m.name==='Factory floor', wall=m.userData.scale!==undefined&&!floor;
  m.customProgramCacheKey=()=>roof?'roof':floor?'slab':wall?'wall':'furniture';
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{probes:{value:probes},grit:{value:grit}});
   if(floor)Object.assign(s.uniforms,{damaged:{value:m.userData.detail},cracks:{value:m.userData.crack}});
   s.vertexShader='varying vec3 vRoom;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n vRoom=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader=giCode+(floor?floorCode:'')+s.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+(roof?felt:wall?ageCode:floor?wear:''))
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(roof?'roughnessFactor=mix(.87,.21,wetRoof);':floor?'roughnessFactor=mix(clamp(roughnessFactor,.55,.92),.23,wet);':''))
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(roof?'normal=normalize(mix(normal,nonPerturbedNormal,.44+.54*wetRoof));':floor?'normal=normalize(mix(normal,nonPerturbedNormal,.32+.57*wet));':''))
    .replace('#include <lights_fragment_maps>',`
     #include <lights_fragment_maps>
     vec3 worldN=inverseTransformDirection(normal,viewMatrix);
     vec3 incident=indirectLight(vRoom,worldN);
     ${roof?rain:''}
     irradiance+=3.141593*(incident*vec3(1.39,1.49,1.63)+vec3(.012,.017,.021));
    `);
  };
 });
 // Camera-facing HDR sky and distant factory horizon.
 sunset.colorSpace=district.colorSpace=T.SRGBColorSpace;
 hdr.wrapS=T.RepeatWrapping;hdr.magFilter=hdr.minFilter=T.LinearFilter;
 const sky=new T.Mesh(new T.SphereGeometry(88,40,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{sky:{value:hdr},sunset:{value:sunset},district:{value:district},sunDir:{value:direction}},
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  fragmentShader:`varying vec3 ray;uniform sampler2D sky,sunset,district;uniform vec3 sunDir;
  void main(){
   vec3 d=normalize(ray);
   vec2 uv=vec2(atan(d.z,d.x)*.15915494+.65542,asin(d.y)*.233+.4405);
   vec3 high=min(texture2D(sky,uv).rgb,vec3(11.))*vec3(1.27,.93,.74)*.64;
   float az=atan(d.z,d.x)+.349;
   float a=atan(sin(az),cos(az)),b=atan(-sin(az),-cos(az));
   float h=asin(d.y);
   float parallax=(cameraPosition.y-16.)*.004;
   float v=(h<0.?-.427*tanh(-h*1.92):h*.52)+parallax*(1.-smoothstep(.0,.31,h));
   vec3 west=texture2D(sunset,vec2(.519+a/3.38,.427+v)).rgb;
   vec3 east=texture2D(district,vec2(.5+b/3.38,.349+(v<0.?v*.81:v))).rgb;
   vec3 c=mix(west,east,smoothstep(1.48,1.66,abs(a)))*1.94;
   c=mix(c,high,smoothstep(.68,1.08,h));
   float f=clamp(dot(sunDir,d),0.,1.);
   c+=vec3(1.,.50,.165)*(.23*pow(f,13.)+1.1*pow(f,248.)+32.*pow(f,14600.));
   gl_FragColor=vec4(min(c,vec3(32.)),1.);
  }`
 }));
 sky.frustumCulled=false;sky.renderOrder=100;
 scene.add(sky);
 return {sun,direction};
}
