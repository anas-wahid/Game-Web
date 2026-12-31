import * as T from 'three';

// A second view from below the waterline gives the figure, arches and lamps
// matching reflections. The normal pass still sees the textured floor beneath.
export function flood(group,slab,renderer,cam,scene){
 const waterline=.029, y=group.position.y+waterline;
 const mirror=new T.PerspectiveCamera();
 const target=new T.WebGLRenderTarget(512,288,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
 const rough=new T.TextureLoader().load('assets/damaged_concrete_floor_03_nor_gl.jpg');
 rough.wrapS=rough.wrapT=T.RepeatWrapping;
 const u={reflection:{value:target.texture},rough:{value:rough},clock:{value:0},matrix:{value:new T.Matrix4()},
          stepA:{value:new T.Vector3(0,0,-100)},stepB:{value:new T.Vector3(0,0,-100)}};
 const surface=new T.Mesh(new T.PlaneGeometry(23.98,23.97),new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,
  vertexShader:`
    varying vec3 wp;
    varying vec4 refl;
    uniform mat4 matrix;
    void main(){
     wp=(modelMatrix*vec4(position,1.)).xyz;
     refl=matrix*vec4(wp,1.);
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
  fragmentShader:`
    uniform float clock;
    uniform sampler2D reflection,rough;
    uniform vec3 stepA,stepB;
    varying vec3 wp;
    varying vec4 refl;
    vec2 wave(vec2 p,float time){
     float r=length(p);
     float front=r-time*1.45;
     float e=exp(-abs(front)*7.-time*1.15)*smoothstep(0.,.1,time);
     return p/(r+.01)*sin(44.*front)*e;
    }
    void main(){
     vec2 p=wp.xz;
     vec3 toEye=normalize(cameraPosition-wp);
     float f=pow(1.-max(.0,toEye.y),3.2);
     vec2 grain=texture2D(rough,p*.46).rg-.5;
     vec2 n=texture2D(rough,p*.20+vec2(.002,-.004)*clock).rg-.5;
     n+=.4*grain;
     vec2 ripple=wave(p-stepA.xy,clock-stepA.z)+wave(p-stepB.xy,clock-stepB.z);
     ripple+=wave(p-vec2(-1.45,-.44),mod(clock,2.63));
     ripple+=wave(p-vec2(-.28,4.75),mod(clock*.84,1.98));
     vec2 uv=.5+.5*refl.xy/refl.w;
     vec2 jitter=(n*vec2(.045,.095)+ripple*.034+vec2(0.,sin(p.x*3.+p.y*4.+clock)*.00076));
     uv=clamp(uv+jitter,.001,.999);
     vec3 c=texture2D(reflection,uv).rgb;
     c+=texture2D(reflection,uv+vec2(.0003,.005)).rgb*.34;
     c+=texture2D(reflection,uv-vec2(.0003,.005)).rgb*.34;
     c=c*vec3(.43,.504,.53)+vec3(.001,.004,.005);
     float rim=smoothstep(-8.35,-5.1,p.y);
     float patches=.48+.25*sin(p.x*2.9+p.y)+.15*sin(p.y*4.3)+grain.x*1.7;
     float cover=mix(smoothstep(.37,.71,patches),.81,rim);
     gl_FragColor=vec4(c,(.26+.68*f)*cover);
    }`
 }));
 surface.rotation.x=-Math.PI/2;surface.position.set(-6,waterline,-2);group.add(surface);
 const dir=new T.Vector3(),last=new T.Vector2(0,-8),here=new T.Vector2();
 let prev=-1,even=false;
 return (state,t)=>{
  if(state.feet> -2.05){surface.visible=false;return;}
  here.set(state.x,state.z);
  u.clock.value=t;
  if(here.distanceTo(last)>.632&&state.feet< -4.89){
   const point=even?u.stepA:u.stepB;even=!even;
   point.value.set(here.x,here.y,t);last.copy(here);
  }
  if(t>prev&&t-prev<.059)return;
  prev=t;
  cam.updateMatrixWorld();
  mirror.projectionMatrix.copy(cam.projectionMatrix);
  mirror.position.copy(cam.position);mirror.position.y=2*y-cam.position.y;
  cam.getWorldDirection(dir);dir.y*=-1;
  mirror.up.set(0,1,0).applyQuaternion(cam.quaternion);mirror.up.y*=-1;
  mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
  u.matrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
  const output=renderer.getRenderTarget();
  surface.visible=slab.visible=false;
  renderer.setRenderTarget(target);
  renderer.render(scene,mirror);
  renderer.setRenderTarget(output);
  surface.visible=slab.visible=true;
 };
}
