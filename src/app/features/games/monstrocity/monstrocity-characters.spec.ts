import * as T from 'three';
import { PersonWalk } from './monstrocity-walk';
import { createExplorer } from './monstrocity-explorer';
import { createCitizen,CITIZEN_STYLES } from './monstrocity-citizen';
describe('Monstrocity character animation rigs',()=>{
 const materials=new Map<number,T.MeshStandardMaterial>();
 const material=(color:number)=>{if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color}));return materials.get(color)!};
 afterAll(()=>materials.forEach(m=>m.dispose()));
 it('keeps four articulated limbs and knee pivots after batching every character',()=>{
  const actors=[createExplorer(false,material),createExplorer(true,material),...CITIZEN_STYLES.map((_,i)=>createCitizen(i,material))];
  for(const actor of actors){
   const motion=new PersonWalk(actor);
   motion.update(.016,0,0);
   const elbow=actor.getObjectByName('elbow')!;
   const before=elbow.rotation.x;
   motion.update(.14,0,.26);
   expect(elbow.rotation.x).not.toBeCloseTo(before);
   let draws=0;
   actor.traverse(o=>{
    if(o instanceof T.Mesh){
     draws++;
     expect(o.geometry.getAttribute('uv').count).toEqual(o.geometry.getAttribute('position').count);
    }
   });
   expect(draws).toBeLessThanOrEqual(15);
   const limbs=actor.children.filter(c=>c.name==='limb');expect(limbs.length).toBe(4);
   expect(limbs[1].getObjectByName('knee')).toBeDefined();expect(limbs[3].getObjectByName('knee')).toBeDefined();
   limbs.forEach((limb,i)=>{limb.rotation.x=Math.sin(i)*.8;const knee=limb.getObjectByName('knee');if(knee)knee.rotation.x=.7;});
   const bounds=new T.Box3().setFromObject(actor);expect(Number.isFinite(bounds.min.y)).toBeTrue();expect(bounds.max.y).toBeGreaterThan(1.5);expect(bounds.max.y).toBeLessThan(2.5);
   actor.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});
  }
 });
 it('plants each supporting boot through acceleration and steps around a reversal',()=>{
  for(const actor of [createExplorer(false,material),createExplorer(true,material),createCitizen(3,material)]){
   const walk=new PersonWalk(actor);
   const ankles=actor.children.filter(c=>c.name==='limb').flatMap(c=>c.getObjectByName('ankle')??[]);
   expect(ankles.length).toBe(2);
   const floor=.112*actor.scale.y;
   let last:T.Vector3[]=[];
   let contacts=0,turnLift=false;
   for(let i=0;i<340;i++){
    const dz=(i<120?1.4:i<240?3.2:0)/60;
    const before=actor.rotation.y;
    actor.position.z+=dz;
    walk.update(1/60,0,dz,i<260?0:Math.PI);
    expect(Math.abs(actor.rotation.y-before)).toBeLessThan(.11);
    const feet=ankles.map(o=>o.getWorldPosition(new T.Vector3()));
    for(const [index,pos] of feet.entries()){
     expect(pos.y).toBeGreaterThan(floor-.0001);
     if(i>260 && pos.y>floor+.035)turnLift=true;
     if(last[index] && pos.y<floor+.0001 && last[index].y<floor+.0001){
      contacts++;
      expect(pos.distanceTo(last[index])).toBeLessThan(.001);
     }
    }
    last=feet;
   }
   expect(contacts).toBeGreaterThan(300);
   expect(turnLift).toBeTrue();
   expect(actor.rotation.y).toBeCloseTo(Math.PI,3);
   last.forEach(p=>expect(p.y).toBeCloseTo(floor,5));
   actor.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});
  }
 });
 it('assigns each city resident a different civilian identity',()=>{
  const actors=CITIZEN_STYLES.map((_,i)=>createCitizen(i,material));
  expect(new Set(actors.map(a=>a.userData['appearance'])).size).toBe(10);
  expect(actors.every(a=>a.name.startsWith('citizen-'))).toBeTrue();
  for(const actor of actors)actor.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});
 });
});
