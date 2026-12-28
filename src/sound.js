import {DefaultLoadingManager} from 'three';
let context,main,footsteps,room,muted=false,last=0,lastStrike=-1;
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
export function foley(x,phase,speed,roof=0){
 if(room)room.gain.setTargetAtTime(.3+(x+6)*.019+.26*roof,context.currentTime,.23);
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
 source.start(now,cues[step%cues.length],.66);
}
