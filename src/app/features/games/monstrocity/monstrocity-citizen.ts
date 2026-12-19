import * as T from 'three';
import { buildPerson } from './monstrocity-explorer';

export const CITIZEN_STYLES = [
 {id:'courier',skin:0xb98060,hair:0x342b25,coat:0x576b88,trim:0xa9b5bb,pants:0x34434a,width:.23,height:1.02,hat:'cap',accessory:'satchel'},
 {id:'gardener',skin:0xd0a180,hair:0x8c7761,coat:0x89916c,trim:0xd6c49a,pants:0x5d5142,width:.28,height:.97,hat:'brim',accessory:'apron'},
 {id:'mechanic',skin:0x956449,hair:0x292725,coat:0x667a7c,trim:0xccad70,pants:0x343b44,width:.27,height:1.05,hat:'beanie',accessory:'vest'},
 {id:'teacher',skin:0xd2aa8a,hair:0x5b443a,coat:0x8a6c82,trim:0xcabda7,pants:0x41404b,width:.20,height:1.03,hat:'bob',accessory:'satchel'},
 {id:'baker',skin:0xba8b6e,hair:0x675044,coat:0xb5a88b,trim:0xe1d4b4,pants:0x5d6559,width:.29,height:1,hat:'cap',accessory:'apron'},
 {id:'night-watch',skin:0x806049,hair:0x32302c,coat:0x465560,trim:0x9aa5a0,pants:0x343e43,width:.28,height:1.08,hat:'brim',accessory:'vest'},
 {id:'student',skin:0xd5ab88,hair:0x382d28,coat:0xbc9658,trim:0xe0d5b3,pants:0x4d6172,width:.21,height:.94,hat:'hood',accessory:'none'},
 {id:'neighbour',skin:0xa7795c,hair:0x9c9585,coat:0x947665,trim:0xcbb7a1,pants:0x545c56,width:.25,height:.96,hat:'bun',accessory:'scarf'},
 {id:'traveller',skin:0xdaa78a,hair:0x654032,coat:0x5f7f7d,trim:0xc0b899,pants:0x3b454c,width:.22,height:1.04,hat:'scarf',accessory:'satchel'},
 {id:'caretaker',skin:0x9f775b,hair:0x77796f,coat:0x7f7355,trim:0xb4b595,pants:0x414b42,width:.26,height:1,hat:'beanie',accessory:'vest'},
] as const;

/** Townspeople have their own clothing and silhouettes; they never use the explorer outfit. */
export function createCitizen(index:number,material:(color:number)=>T.MeshStandardMaterial){
 const style=CITIZEN_STYLES[index%CITIZEN_STYLES.length];
 const root=buildPerson(2+index%CITIZEN_STYLES.length,material,style);
 root.name='citizen-'+style.id;
 root.userData['appearance']=style.id;
 root.scale.set(style.id==='baker'?1.06:1,style.height,1);
 return root;
}
