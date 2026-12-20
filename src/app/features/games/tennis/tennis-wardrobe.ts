// Persist IDs, never array indices.
export const ATHLETES = [
  { id:'mia', name:'Mia', skin:0xffbb8f, hair:0x512839, style:'pony' },
  { id:'kai', name:'Kai', skin:0xe69361, hair:0x202035, style:'sweep' },
  { id:'zoe', name:'Zoe', skin:0x995039, hair:0x321e32, style:'puffs' },
  { id:'leo', name:'Leo', skin:0xffc399, hair:0xf49a34, style:'crest' },
  { id:'aya', name:'Aya', skin:0xf6aa78, hair:0x342848, style:'bob' },
  { id:'noah', name:'Noah', skin:0x804132, hair:0x241828, style:'coils' },
  { id:'luna', name:'Luna', skin:0xffcba6, hair:0x9956cc, style:'buns' },
  { id:'max', name:'Max', skin:0xce744e, hair:0x593329, style:'crop' },
  { id:'iris', name:'Iris', skin:0xaa553b, hair:0x982f35, style:'braid' },
  { id:'finn', name:'Finn', skin:0xffbe93, hair:0xffcf67, style:'waves' },
];
export interface Look { athlete: string; kit: string; head: string; shoes: string }
export type Slot = Exclude<keyof Look,'athlete'>;
export interface Offer { id: string; price: number }
export interface Selection { look: Look; expectedPrice: number }
export const DEFAULT_LOOK: Look = { athlete:'mia', kit:'lagoon', head:'bare', shoes:'snow' };
export const STYLES: Record<Slot, Record<string, number>> = {
  kit:{lagoon:0x10bfae, coral:0xff544e, plum:0x9144ee, midnight:0x1b2857, citrus:0xd4f333},
  head:{bare:0x8796aa, band:0xfff6e2, visor:0xff4d83, cap:0x334cce},
  shoes:{snow:0xfffafa, mango:0xff972b, berry:0xe63375, mint:0x31efd3},
};
export const SLOTS: Slot[] = ['kit','head','shoes'];
export const DEMO_OFFERS: Offer[] = [
  {id:'lagoon',price:0},{id:'coral',price:0},{id:'plum',price:60},{id:'midnight',price:90},{id:'citrus',price:75},
  {id:'bare',price:0},{id:'band',price:0},{id:'visor',price:40},{id:'cap',price:55},
  {id:'snow',price:0},{id:'mango',price:35},{id:'berry',price:45},{id:'mint',price:50},
];
export function validLook(look?: Look): look is Look {
  return !!look && ATHLETES.some(a=>a.id===look.athlete) &&
    SLOTS.every(s=>typeof look[s]==='string' && Object.hasOwn(STYLES[s],look[s]));
}
export function quote(look:Look, offers:Offer[], owned:string[]):number|null {
  if(!validLook(look)) return null;
  let sum=0;
  for(const slot of SLOTS){
    if(owned.includes(look[slot])) continue;
    const offer=offers.find(o=>o.id===look[slot]);
    if(!offer || !Number.isSafeInteger(offer.price) || offer.price<0) return null;
    sum+=offer.price;
  }
  return sum;
}
