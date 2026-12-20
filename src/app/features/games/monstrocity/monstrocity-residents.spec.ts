import { blocked, mapFor } from './monstrocity.map';
import { residentPose,residentRoute,streetRoster,StreetPopulation } from './monstrocity-residents';
describe('residents dash between cover',()=>{
 for(const version of ['courtyard-v1','city-v2','city-v3'])it(`keeps ${version} routes walkable, with running and waiting phases`,()=>{
  const map=mapFor(version);
  for(const person of map.residents){
   const route=residentRoute(person,map);let running=0,waiting=0;
   expect(Math.hypot(route.to.x-route.from.x,route.to.z-route.from.z)).withContext(person.id).toBeGreaterThan(2);
   for(let t=0;t<20;t+=.1){const pose=residentPose(route,t);expect(blocked(pose,map)).withContext(person.id).toBeFalse();pose.running?running++:waiting++;}
   expect(running).toBeGreaterThan(0);expect(waiting).toBeGreaterThan(0);
  }
 });
 it('has a deterministic position for interaction and rendering at the same active time',()=>{
  const map=mapFor('city-v2'),route=residentRoute(map.residents[0],map);
  expect(residentPose(route,17.25)).toEqual(residentPose(route,17.25));
  expect(residentPose(route,0)).not.toEqual(residentPose(route,2));
 });
});

describe('Monstrocity street population',()=>{
 for(const [version,dayCount,nightCount] of [['courtyard-v1',1,0],['city-v2',3,1],['city-v3',6,2]] as const){
  it('keeps '+version+' sparse and rotates every resident into view',()=>{
   const map=mapFor(version),seen=new Set<string>();
   for(let day=0;day<16;day++){
    const daytime=streetRoster(map,day,false),night=streetRoster(map,day,true);
    expect(daytime.size).toBe(dayCount);
    expect(night.size).toBe(nightCount);
    for(const id of night)expect(daytime.has(id)).toBeTrue();
    for(const id of daytime)seen.add(id);
   }
   expect([...seen].sort()).toEqual(map.residents.map(p=>p.id).sort());
  });
 }
 it('keeps a nearby speaker at night only until the player walks away',()=>{
  const streets=new StreetPopulation(mapFor('city-v3'));
  const player={id:'run',survivedDays:0,dialogue:null,nearby:[
   {kind:'resident' as const,id:'keeper',state:'available' as const,position:{x:-5,z:-6}}
  ]};
  expect(streets.update({...player,phase:'day'}).has('keeper')).toBeTrue();
  expect(streets.update({...player,phase:'night'}).has('keeper')).toBeTrue();
  expect(streets.update({...player,phase:'night',nearby:[]}).has('keeper')).toBeFalse();
  expect(streets.update({...player,phase:'night'}).has('keeper')).toBeFalse();
 });
});
