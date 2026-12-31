()=>{
 let state=window.inspectScene({}).state;
 let log=[], peak=0,area=new Set();
 function move(x,z){
   let dx=x-state.x,dz=z-state.z;
   let yaw=-Math.atan2(dx,-dz);
   window.inspectScene({yaw});
   let best=1e6,stalled=0;
   for(let n=0; n<1100; n++){
     let before=state.feet;
     state=window.walkTest('KeyW',1);
     peak=Math.max(peak,Math.abs(state.feet-before));
     const dist=Math.hypot(x-state.x,z-state.z);
     area.add(document.getElementById('zone').textContent);
     if(dist<.043)break;
     if(dist<best) {best=dist;stalled=0;}
     else if(++stalled>35)throw Error('blocked at '+JSON.stringify(state)+' going to '+x+','+z+' '+JSON.stringify(log));
   }
   log.push([state.x,state.z,state.feet].map(v=>Math.round(v*100)/100));
 }
 const up=()=>{move(-.85,-8.54);move(4.99,-8.54);move(4.99,-10.46);move(-.85,-10.46);};
 const down=()=>{move(-.89,-10.46);move(4.99,-10.46);move(4.99,-8.54);move(-.85,-8.54);};
 function wing(){
  move(-1.59,-9.5);move(-12,-9.5);move(-12,6.82);
  move(-4.14,6.82);move(-12,6.82);move(-12,-9.5);move(-1.59,-9.5);
 }
 move(-.89,-10.46);
 move(2.08,-10.46);move(-.89,-10.46);
 down();
 if(Math.abs(state.feet+4.95)>.01)throw Error('missed basement');
 move(-1.49,-9.5);move(-12,-9.5);move(-12,8.57);move(-12,-9.5);move(-1.49,-9.5);
 move(-1.49,-8.54);move(-1.49,-4.66);move(-1.49,7.92);
 move(1.61,7.92);move(1.61,3.52);move(1.61,-4.71);
 move(-1.49,-4.71);move(-1.49,-8.54);
 up();
 if(Math.abs(state.feet)>.01)throw Error('missed ground floor');
 wing();
 move(-.85,-8.54);
 move(2.72,-8.54);
 move(-.82,-8.54);
 up();
 if(state.feet!==4.95)throw Error('missed 2nd');
 wing();
 move(-.89,-5.81);move(2.10,-4.33);move(2.02,1.45);
 move(2.10,-4.33);move(-.89,-5.81);
 up();
 if(state.feet!==9.9)throw Error('missed 3rd');
 wing();
 move(-1.94,-9.94);move(-1.94,2.38);move(-1.94,-9.94);
 up();
 if(Math.abs(state.feet-14.85)>.01)throw Error('missed roof');
 move(-3.5,-10.46);move(-10,-10.46);move(-10,3.13);move(-17,3.13);move(-17,-5.9);move(-10,-5.9);move(-10,-10.46);move(-3.5,-10.46);move(-3.5,-6.6);move(-1.5,-6.45);move(-1.5,4.58);move(-.3,8.78);move(4.25,8.78);
 move(4.25,4.58);move(-1.5,4.58);
 move(-1.5,-6.45);move(-3.5,-6.6);move(-3.5,-10.46);
 down();
 down();
 down();
 move(-.85,-5.03);move(1.86,-3.88);move(1.88,3.14);move(-.92,4.81);
 if(state.feet!==0||peak>.07)throw Error('altitude issue');
 return {peak,areas:Array.from(area),log};
}
