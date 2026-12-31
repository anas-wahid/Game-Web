import {DefaultLoadingManager} from 'three';
let context,main,footsteps,room,muted=false,last=0,lastStrike=-1;
let below,echo,rumble,delayUntil=0;
const cues=[.065,1.132,2.237,3.31,4.61,5.68];
async function load(name){
 const buffer=await fetch(DefaultLoadingManager.resolveURL('assets/'+name+'.mp3')).then(r=>r.arrayBuffer());
 return context.decodeAudioData(buffer);
}
export function listen(){
 if(context){if(context.state==='suspended')context.resume();return;}
 if(!window.AudioContext)return;
 context=new AudioContext({latencyHint:'interactive'});
 if(context.state==='suspended')context.resume();
 main=context.createGain();
 main.connect(context.destination);
 // A short, irregular impulse response for the brick vaults.
 below=context.createGain();below.gain.value=0;below.connect(main);
 echo=context.createConvolver();
 const n=Math.round(1.94*context.sampleRate),ir=context.createBuffer(2,n,context.sampleRate);
 for(let c=0;c<2;c++){
  const v=ir.getChannelData(c);
  for(let k=1000;k<n;k++)v[k]=(2*Math.random()-1)*Math.exp(-6.4*k/n);
 }
 echo.buffer=ir;echo.connect(below);
 rumble=context.createBuffer(1,context.sampleRate,context.sampleRate);
 const noise=rumble.getChannelData(0);
 for(let i=0;i<noise.length;i++)noise[i]=2*Math.random()-1;
 const air=context.createBufferSource(),vent=context.createBiquadFilter();
 air.loop=true;air.buffer=rumble;
 vent.type='bandpass';vent.frequency.value=83;vent.Q.value=1.8;
 air.connect(vent);vent.connect(below);air.start();
 main.gain.value=muted?0:.8;
 load('step').then(b=>footsteps=b);
 load('air').then(b=>{
  room=context.createGain();
  room.gain.value=.32;
  const src=context.createBufferSource();
  src.buffer=b;src.loop=true;
  src.connect(room);room.connect(main);
  src.start();
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)context.suspend();else context.resume();
 });
}
export function toggleSound(){
 muted=!muted;
 if(main)main.gain.setTargetAtTime(muted?0:.8,context.currentTime,.03);
 document.getElementById('audioOff').hidden=!muted;
}
function impact(time,frequency,duration,amp,pan){
 const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
 const panner=context.createStereoPanner();panner.pan.value=pan;
 src.buffer=rumble;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=4.7;
 gain.gain.setValueAtTime(.0001,time);gain.gain.linearRampToValueAtTime(amp,time+.011);
 gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
 src.connect(filter);filter.connect(gain);gain.connect(panner);panner.connect(below);panner.connect(echo);
 src.start(time,0,duration);
}
export function knock(count){
 if(!context||!below||muted||context.state!=='running')return;
 for(let i=0;i<count;i++){
  let now=context.currentTime+.025+i*.285;
  impact(now,137,.64,2.05,-.56);
  impact(now,648,.28,.71,-.48);
  impact(now+.071,197,.84,.96,.48);
 }
}
export function foley(x,phase,speed,roof=0,depth=0){
 if(below){
  const now=context.currentTime;
  below.gain.setTargetAtTime(depth*.47,now,.16);
  if(depth>.9&&now>delayUntil){
   delayUntil=now+1.47+Math.random()*3.6;
   impact(now+.04,950+Math.random()*570,.21,.31,.7);
  }
 }
 if(room)room.gain.setTargetAtTime(.3+(Math.max(-6,x)+6)*.019+.26*roof,context.currentTime,.23);
 const step=Math.floor(phase/Math.PI+.46);
 if(step===last)return;
 last=step;
 if(muted||!footsteps||speed<.26||context.state!=='running')return;
 // Browser audio clocks can remain at zero while the output device starts.
 const now=context.currentTime;
 if(now<.002||now-lastStrike<.16)return;
 lastStrike=now;
 const source=context.createBufferSource(),level=context.createGain();
 source.buffer=footsteps;
 source.playbackRate.value=.91+Math.random()*.16;
 level.gain.setValueAtTime(0,now);
 level.gain.linearRampToValueAtTime(Math.min(.58,speed*.24),now+.008);
 level.gain.setTargetAtTime(0,now+.33,.057);
 source.connect(level);level.connect(main);
 if(depth>.05)level.connect(echo);
 source.start(now,cues[step%cues.length],.66);
}
