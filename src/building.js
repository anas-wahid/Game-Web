import * as T from 'three';
import {addMill} from './mill.js';
import {addUtilities} from './utilities.js';
import {addShelter} from './shelter.js';
import {addDebris} from './debris.js';
import {addWorkshop} from './workshop.js';
import {addLoft} from './loft.js';
import {HEIGHT,addStairs,stairWalls} from './stairs.js';

import {addPlant} from './plant.js';
import {addLookout} from './lookout.js';
import {addBasement} from './basement.js';
import {addWest} from './west.js';
import {addRoof} from './roof.js';

export function build(scene){
 const floors=[], obstacles=[[],[],[],[]];
 const services=new T.Group();
 addUtilities(services);
 for(let level=0;level<3;level++){
  const group=new T.Group();
  group.name='Level '+(level+1);
  group.position.y=HEIGHT*level;
  const block=(x,z,w,d)=>obstacles[level].push([x,z,w*.5,d*.5]);
  addMill(group,block,level);
  addWest(group,block,level);
  group.add(level===0?services:services.clone());
  if(level)block(-5.8,5,.67,1.3);
  [addShelter,addWorkshop,addLoft][level](group,block);
  addDebris(group,level);
  stairWalls(block);
  floors.push(group);
  scene.add(group);
 }
 const roof=new T.Group();
 roof.name='Rooftop';
 roof.position.y=HEIGHT*3;
 const block=(x,z,w,d)=>obstacles[3].push([x,z,w*.5,d*.5]);
 stairWalls(block);
 block(.39,-8.54,.13,1.92);
 addRoof(roof,block);
 addWest(roof,block,3);
 addPlant(roof,block);
 addLookout(roof,block);
 scene.add(roof);
 floors.push(roof);
 addStairs(scene);
 const below=new T.Group();
 below.name='B1 | Pump gallery';
 below.position.y=-HEIGHT;
 const barrier=(x,z,w,d)=>obstacles[-1].push([x,z,w*.5,d*.5]);
 obstacles[-1]=[];
 stairWalls(barrier);
 barrier(.39,-10.46,.15,1.92);
 const cellar=addBasement(below,barrier);
 addWest(below,barrier,-1);
 scene.add(below);
 floors[-1]=below;
 return {floors,obstacles,cellar};
}
