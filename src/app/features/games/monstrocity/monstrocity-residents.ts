import { blocked, CityMap } from './monstrocity.map';
import { Point, Run } from './monstrocity.types';
export interface ResidentRoute { id:string; from:Point; to:Point; speed:number; waitA:number; waitB:number; offsetSeconds:number }
const routes=new Map<string,ResidentRoute>();
/** Short, collision-free dashes from cover to cover, staggered for each resident. */
export function residentRoute(p:{id:string;x:number;z:number},map:CityMap):ResidentRoute {
 const key=`${map.version}:${p.id}:${p.x}:${p.z}`;
 const cached=routes.get(key);if(cached)return cached;
 let to={x:p.x,z:p.z};
 const hash=Array.from(p.id).reduce((v,c)=>v+c.charCodeAt(0),0);
 const directions=[[1,0],[0,1],[-1,0],[0,-1]];
 for(let n=0;n<4;n++){
  const [x,z]=directions[(n+hash)%4];let length=0;
  for(let d=.2;d<=5.2;d+=.2){if(blocked({x:p.x+x*d,z:p.z+z*d},map))break;length=d;}
  if(length>=2.4){to={x:p.x+x*length,z:p.z+z*length};break;}
 }
 const route={id:p.id,from:{x:p.x,z:p.z},to,speed:2.8,waitA:1.5,waitB:2.3,offsetSeconds:hash*.137};
 routes.set(key,route);return route;
}
export function residentPose(route:ResidentRoute,seconds:number){
 const length=Math.hypot(route.to.x-route.from.x,route.to.z-route.from.z),travel=length/route.speed;
 const period=travel*2+route.waitA+route.waitB;
 const phase=((seconds+route.offsetSeconds)%period+period)%period;
 let progress=0,running=false,direction=1;
 if(phase>=route.waitA && phase<route.waitA+travel){progress=(phase-route.waitA)/travel;running=true;}
 else if(phase>=route.waitA+travel && phase<route.waitA+travel+route.waitB)progress=1;
 else if(phase>=route.waitA+travel+route.waitB){progress=1-(phase-route.waitA-travel-route.waitB)/travel;running=true;direction=-1;}
 progress=progress*progress*(3-2*progress);
 return {x:route.from.x+(route.to.x-route.from.x)*progress,z:route.from.z+(route.to.z-route.from.z)*progress,running,facing:Math.atan2((route.to.x-route.from.x)*direction,(route.to.z-route.from.z)*direction),stride:seconds*13+route.offsetSeconds};
}

// Keep the original routes and IDs for server distance checks and saved runs.
// The central pair alternate days. Opposite inner districts share a shift,
// and the outer ring is traversed clockwise with five districts between picks.
export function streetRoster(map:CityMap,day:number,night:boolean):Set<string>{
 const roster=new Set<string>();
 if(!night)roster.add(day%2===0?'keeper':'gardener');
 const inner:CityMap['residents']=[],outer:CityMap['residents']=[];
 for(const person of map.residents){
  if(person.id==='keeper'||person.id==='gardener')continue;
  const ring=Math.max(Math.abs(person.x),Math.abs(person.z))>50?outer:inner;
  ring.push(person);
 }
 for(const ring of [inner,outer]){
  ring.sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
 }
 if(inner.length && (!night||!outer.length)){
  roster.add(inner[day%inner.length].id);
  if(!night)roster.add(inner[(day+inner.length/2)%inner.length].id);
 }
 for(let i=0;outer.length && i<(night?2:3);i++){
  roster.add(outer[(day*3+i*Math.floor(outer.length/3))%outer.length].id);
 }
 return roster;
}

/** Keep someone already in conversation range until the player moves away.
 * This is a presentation filter only. No change to authoritative simulation time. */
export class StreetPopulation {
 private shift='';
 private scheduled=new Set<string>();
 private present=new Set<string>();
 private runId='';
 constructor(private readonly map:CityMap){}
 update(run:Pick<Run,'id'|'survivedDays'|'phase'|'nearby'|'dialogue'>){
  const night=run.phase==='night';
  const shift=run.survivedDays+':'+night;
  if(this.runId!==run.id||this.shift!==shift){
   const sameRun=this.runId===run.id;
   this.scheduled=streetRoster(this.map,run.survivedDays,night);
   const next=new Set(this.scheduled);
   if(sameRun)for(const p of run.nearby){
    if(p.kind==='resident'&&this.present.has(p.id))next.add(p.id);
   }
   this.present=next;
   this.runId=run.id;
   this.shift=shift;
  }
  if(run.dialogue)this.present.add(run.dialogue.residentId);
  if(this.present.size>this.scheduled.size)for(const id of this.present){
   if(!this.scheduled.has(id)&&run.dialogue?.residentId!==id&&!run.nearby.some(p=>p.kind==='resident'&&p.id===id))this.present.delete(id);
  }
  return this.present;
 }
}
