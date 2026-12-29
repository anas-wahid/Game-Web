import * as T from 'three';

const vertexShader=`
 varying vec2 vUv;
 void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
 }
`;
const medium=`
 varying vec2 vUv;
 uniform sampler2D shadow, depth;
 uniform mat4 shadowMat, rays;
 uniform vec3 eye, sunRay;
 uniform vec2 px;
 uniform float seconds;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 float readD(vec2 uv){return .045/(1.-texture2D(depth,uv).r*(1.-.045/110.));}
 vec3 getP(vec2 uv){
   return (rays*vec4(uv*2.-1.,1.,1.)).xyz*readD(uv);
 }
 float shadowD(vec2 uv){
  return dot(texture2D(shadow,uv),vec4(.99609375,.0038909912,.000015199,.0000000596));
 }
 void main(){
  vec3 v=getP(vUv);
  float dist=length(v);
  vec3 d=v/dist;
  float z=readD(vUv);
  float jitter=hash(gl_FragCoord.xy);
  float occ=0.;
  if(z<25.){
   vec3 a=getP(vUv+vec2(px.x,0.))-v,b=v-getP(vUv-vec2(px.x,0.));
   vec3 c=getP(vUv+vec2(0.,px.y))-v,e=v-getP(vUv-vec2(0.,px.y));
   vec3 n=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(e,e)?c:e));
   float t=jitter*6.28;
   vec2 axis=vec2(cos(t),sin(t));
   for(int i=0;i<12;i++){
    float radius=(1.+float(i)*2.)*min(1.5,4./z);
    vec3 off=getP(vUv+axis*radius*px)-v;
    float r=length(off)+.0001;
    occ+=max(0.,dot(n,off)/r-.09)*(1.-smoothstep(.02,.57,r));
    axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
   }
   occ=min(.76,occ*.152);
  }
  float len=min(dist,20.);
  if(d.x>.0001)len=min(len,(6.06-eye.x)/d.x);
  if(d.z<-.0001)len=min(len,(-14.05-eye.z)/d.z);
  float ds=len/30.;
  vec3 p=(shadowMat*vec4(eye,1.)).xyz;
  vec3 delta=(shadowMat*vec4(d*ds,0.)).xyz;
  p+=jitter*delta;
  float fog=0.;
  for(int i=0;i<30;i++){
    fog+=step(p.z,shadowD(p.xy));
    p+=delta;
  }
  float mu=max(0.,dot(d,sunRay));
  float scatter=fog*ds*(1.-.86*smoothstep(14.1,16.3,eye.y))*(.0036+.005*mu+.022*pow(mu,8.));
  gl_FragColor=vec4(scatter,occ,min(1.,z*.0333),1.);
 }
`;
const camera=`
 varying vec2 vUv;
 uniform sampler2D img,volume,depth;
 uniform float seconds,exposure;
 uniform vec3 eye;
 uniform vec2 px;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 vec3 film(vec3 c){
  c=max(c-.0006,0.);
  vec3 o=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  return pow(o,vec3(.4545));
 }
 void main(){
  vec2 q=vUv*2.-1.;
  float r=dot(q,q);
  vec2 p=.5+(.5*q)*(.86+.065*r+.0015*r*r);
  vec2 aberr=q*.00068*r;
  vec3 c=vec3(texture2D(img,p+aberr).r,texture2D(img,p).g,texture2D(img,p-aberr).b);
  float luma=dot(c,vec3(.24,.66,.10));
  vec3 f=texture2D(volume,p).rgb;
  float haze=textureLod(volume,p,1.5).r;
  c*=1.-f.g*.93;
  float below=smoothstep(.11,3.02,-eye.y);
  c+=vec3(1.,.51,.19)*mix(f.r,haze,.67)*(1.-below);
  c+=mix(vec3(.019,.024,.035),vec3(.016,.042,.052),below)*f.b;
  c+=below*vec3(.0018,.0031,.0042)*exp(-r*4.);
  c*=1.-below*.12*r;
  vec3 wide=textureLod(img,p,5.7).rgb;
  vec3 bloom=textureLod(img,p,3.3).rgb;
  c+=min(wide,vec3(4.))*.031+min(bloom,vec3(4.))*.023;
  c=film(c*exposure);
  c=mix(c,vec3(dot(c,vec3(.26,.63,.11))),.11);
  c*=vec3(.998,1.,1.018);
  c*=1.-.137*r*r;
  vec3 h=fract(gl_FragCoord.xyx*.1031+fract(seconds)*13.);
  h+=dot(h,h.yzx+33.33);
  c+=.034*(fract((h.x+h.y)*h.z)-.5);
  gl_FragColor=vec4(c,1.);
 }
`;
export function lens(renderer,world,cam,lighting){
 const {sun,direction}=lighting;
 const hdrType=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
 const full=new T.WebGLRenderTarget(4,4,{type:hdrType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
 full.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
 const air=new T.WebGLRenderTarget(2,2,{depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2));
 quad.frustumCulled=false;
 const flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={
  img:{value:full.texture},depth:{value:full.depthTexture},volume:{value:air.texture},
  px:{value:new T.Vector2()},seconds:{value:0},exposure:{value:1.7},
  shadow:{value:null},shadowMat:{value:sun.shadow.matrix},sunRay:{value:direction},
  eye:{value:cam.position},rays:{value:new T.Matrix4()}
 };
 const stage=fragmentShader=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false});
 const vol=stage(medium), sensor=stage(camera);
 return {
  resize(w,h){
    full.setSize(w,h);air.setSize(Math.ceil(w/2),Math.ceil(h/2));
    uniforms.px.value.set(1/w,1/h);renderer.setSize(w,h,false);
  },
  render(time,exposure){
    renderer.setRenderTarget(full);
    renderer.render(world,cam);
    uniforms.seconds.value=time;
    uniforms.exposure.value=exposure;
    uniforms.shadow.value=sun.shadow.map.texture;
    uniforms.rays.value.extractRotation(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    renderer.setRenderTarget(air);
    quad.material=vol;renderer.render(quad,flat);
    renderer.setRenderTarget(null);
    quad.material=sensor;renderer.render(quad,flat);
  }
 };
}
