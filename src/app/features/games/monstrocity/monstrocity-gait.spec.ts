import { Guardian, gaitPose } from './monstrocity-gait';
import { stoneFlight } from './monstrocity-aim';
import * as T from 'three';

describe('Monstrocity encounters',()=>{
 for(const art of ['mossback','twigwalker'] as const){
  it('keeps the supporting ankle level during weight transfer for '+art,()=>{
   const actor=new Guardian(art);
   for(let i=0;i<2;i++){
    const ankle=actor.ankles[i];
    actor.pose(2,4*i);
    const start=ankle.getWorldPosition(new T.Vector3());
    for(let frame=1;frame<=32;frame++){
     actor.pose(2+frame/40,4*i+frame/8);
     const pos=ankle.getWorldPosition(new T.Vector3());
     expect(pos.x).toBeCloseTo(start.x,5);
     expect(pos.y).toBeCloseTo(start.y,5);
     expect(ankle.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion())).toBeLessThan(.00001);
    }
   }
   actor.destroy();
  });
  it('articulates '+art+' in depth and releases its resources',()=>{
   const actor=new Guardian(art);
   const scene=new T.Scene();
   scene.add(actor.root);
   const bounds=new T.Box3().setFromObject(actor.root);
   expect(bounds.max.z-bounds.min.z).toBeGreaterThan(.7);
   actor.pose(1,0);
   const foot=actor.knees[0].getWorldPosition(new T.Vector3());
   actor.pose(1,4);
   expect(actor.knees[0].getWorldPosition(new T.Vector3()).distanceTo(foot)).toBeGreaterThan(.25);
   const neutral=actor.head.rotation.x;
   actor.pose(1,4,1);
   expect(actor.head.rotation.x).toBeLessThan(neutral);
   expect(actor.root.rotation.y).toBe(0);
   actor.destroy();
   expect(scene.children.length).toBe(0);
  });
 }
 it('alternates contact and lift half a cycle apart',()=>{
  for(let i=0;i<8;i++){
   expect(gaitPose(i).left).toEqual(gaitPose(i+4).right);
   if(i<4)expect(gaitPose(i).right.lift).toBe(0);
  }
  expect(gaitPose(7.99999).right.depth).toBeCloseTo(gaitPose(0).right.depth,4);
 });
 it('releases from the hand and reaches the accepted target on time',()=>{
  const shot={originX:.72,originY:.81,x:.4,y:.45};
  expect(stoneFlight(shot,.1).scale).toBe(0);
  expect(stoneFlight(shot,.14).x).toBe(shot.originX);
  expect(stoneFlight(shot,.57).y).toBeLessThan(shot.y);
  expect(stoneFlight(shot,1)).toEqual(jasmine.objectContaining({x:shot.x,y:shot.y}));
 });
});
