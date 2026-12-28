import * as T from 'three';

// Only suspended particles inside the sun shafts catch the light.
export function dust(scene,{sun}){
 const field=new T.BufferGeometry(),positions=[];
 let s=731;
 function r(){s=(s*16807)%2147483647;return s/2147483647;}
 for(let floor=0;floor<3;floor++)for(let i=0;i<2400;i++)positions.push(11.7*r()-5.85,3.95*r()+.08+4.95*floor,23.5*r()-13.75);
 field.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 const uniforms={clock:{value:0},shade:{value:null},light:{value:sun.shadow.matrix}};
 let shader=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float clock;uniform sampler2D shade;uniform mat4 light;
   varying float fade;
   void main(){
    float seed=dot(position,vec3(4.16,9.34,23.12));
    vec3 p=position+.115*vec3(sin(clock*.54+seed),cos(clock*.66+seed),sin(clock*.48-seed));
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    vec3 q=(light*vec4(p,1.)).xyz;
    float d=dot(texture2D(shade,q.xy),vec4(.99609375,.0038909912,.000015199,.0000000596));
    fade=step(q.z,d)*(.65+.35*sin(clock+seed))*(1.-smoothstep(2.,9.,-v.z))*smoothstep(.12,.89,-v.z);
    gl_PointSize=clamp(5.4/-v.z,1.,4.);
   }`,
  fragmentShader:`varying float fade;
   void main(){
    float s=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(.87,.53,.18,fade*s*.44);
   }`
 });
 const mesh=new T.Points(field,shader);
 mesh.onBeforeRender=()=>{uniforms.clock.value=performance.now()/1000;uniforms.shade.value=sun.shadow.map.texture;};
 scene.add(mesh);
}
