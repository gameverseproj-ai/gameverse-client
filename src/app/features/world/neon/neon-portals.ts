import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GamePortal } from '../../../shared/world/game-portal.model';
import { createWorldSign } from '../world-sign';

function marquee(group: THREE.Group, title: string, y: number, z: number, width: number, color: number): void {
  const edge = new THREE.Mesh(new RoundedBoxGeometry(width, 1.14, .26, 3, .12),
    new THREE.MeshBasicMaterial({ color }));
  const enamel = new THREE.Mesh(new RoundedBoxGeometry(width - .12, 1.02, .18, 3, .09),
    new THREE.MeshStandardMaterial({ color: 0x091637, roughness: .4 }));
  const name = createWorldSign(title, width - .45, 1.56, '#f1fcff');
  edge.position.set(0, y, z);
  enamel.position.set(0, y, z + .09);
  name.position.set(0, y, z + .20);
  group.add(edge, enamel, name);
}

/** A pearl-and-sapphire racquet club, on the original walkable entrance footprint. */
export const NEON_PORTALS: GamePortal[] = [{
  id: 'tennis', name: 'Tennis Island', route: '/games/tennis', available: true,
  position: [0, 0, -20], scale: [12, 11, 5], color: 0x49efff,
  buildGroup: () => {
    const group = new THREE.Group();
    const shell = new THREE.MeshPhysicalMaterial({ color: 0x7665c7, metalness: .22, roughness: .28, clearcoat: .7, clearcoatRoughness: .25 });
    const teal = new THREE.MeshPhysicalMaterial({ color: 0x211654, roughness: .3, metalness: .25, clearcoat: .6 });
    const cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x07ddff).multiplyScalar(2.2) });
    const violet = new THREE.MeshBasicMaterial({ color: 0xff56da });
    const brass = new THREE.MeshStandardMaterial({ color: 0xffbd43, roughness: .26, metalness: .5, emissive: 0x9a4004 });
    const window = new THREE.MeshPhysicalMaterial({ color: 0x0c708e, roughness: .18, metalness: .35, clearcoat: 1, emissive: 0xff8b14, emissiveIntensity: 1.45 });
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
      parent.add(mesh); return mesh;
    };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material = shell) =>
      add(new RoundedBoxGeometry(w, h, d, 3, Math.min(.22, w / 3, h / 3, d / 3)), material, x, y, z);
    const archShape = (radius: number, spring: number, bottom: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-radius, bottom); shape.lineTo(-radius, spring);
      shape.absarc(0, spring, radius, Math.PI, 0, true);
      shape.lineTo(radius, bottom); shape.closePath(); return shape;
    };
    box(12, .4, 7, 0, .2, 0);
    box(11.8, .18, 6.8, 0, .1, 0, teal);
    // Solid shallow arched body, inset behind the structural frame.
    add(new THREE.ExtrudeGeometry(archShape(4.4, 5, .4), {
      depth: 3.5, bevelEnabled: true, bevelThickness: .12, bevelSize: .12, bevelSegments: 2, steps: 1,
    }), teal, 0, 0, -2);
    for (const side of [-1, 1]) {
      box(2.25, 4.7, 4.6, side * 4.65, 2.85, 0);
      box(2.5, .55, 4.9, side * 4.65, .65, 0);
      box(2.5, .65, 4.9, side * 4.65, 5.05, 0, teal);
      box(.55, 3.5, .16, side * 4.65, 2.9, 2.36, teal);
      box(.16, 2.9, .12, side * 4.65, 2.9, 2.48, cyan);
    }

    // A gold crown and stepped spires frame the entry even from the far gardens.
    const beacon = new THREE.MeshBasicMaterial({color:new THREE.Color(3,1.08,.22)});
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        const x = side*(5.12-i*.86), h = 7.45 + i*1.98;
        box(1.14,h,1.32,x,h/2,-1,shell);
        box(.25,h-.6,.12,x,h/2,-.29,i===1 ? cyan : beacon);
        add(new THREE.ConeGeometry(.83,1.92,6),brass,x,h+.94,-1);
        add(new THREE.OctahedronGeometry(.19),beacon,x,h+1.98,-1);
      }
      box(2.57,.15,5.02,side*4.65,5.36,0,brass);
      box(2.57,.17,5.02,side*4.65,.88,0,brass);
      box(.24,3.12,.16,side*4.65,2.9,2.52,beacon);
    }
    add(new THREE.TorusGeometry(4.67,.15,10,60,Math.PI),brass,0,5.15,2.14);
    add(new THREE.TorusGeometry(4.48,.06,8,60,Math.PI),beacon,0,5.15,2.16);

    for (let i = 0; i < 7; i++) {
      const arch = add(new THREE.TorusGeometry(4.65, .67, 12, 12, Math.PI / 7 - .016), shell, 0, 5.15, 0);
      arch.rotation.z = i * Math.PI / 7 + .008; arch.scale.z = 3.3;
    }
    // Fine inner vaults and recessed fluted bays make the arch read as designed architecture.
    add(new THREE.TorusGeometry(4.0, .09, 8, 48, Math.PI), brass, 0, 5.15, 1.86);
    add(new THREE.TorusGeometry(3.86, .035, 6, 48, Math.PI), cyan, 0, 5.15, 1.92);
    for (const side of [-1, 1]) {
      box(1.35, 3.7, .14, side * 2.8, 2.85, 1.72, window);
      for (let rib = 0; rib < 3; rib++) box(.065, 3.55, .12, side * (2.37 + rib * .4), 2.85, 1.84, brass);
      box(.11, 4.6, .12, side * 3.86, 2.85, 1.9, cyan);
      box(1.55, .16, .6, side * 2.8, .94, 1.9, shell);
    }
    // The portal sits in front of the wall; its animated surface uses the world's existing clock.
    const energy = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t; varying vec2 p; void main(){float r=length((p-vec2(0.,2.))/vec2(1.4,2.));float wave=.5+.5*sin(r*19.-t*2.);gl_FragColor=vec4(vec3(.08,.72,.85)+vec3(.08,.18,.15)*wave,1.);}',
    });
    const door = add(new THREE.ShapeGeometry(archShape(1.25, 2.65, .55)), energy, 0, 0, 2.05);
    door.userData['portalSurface'] = true;
    for (const side of [-1, 1]) {
      box(.55, 2.15, .65, side * 1.52, 1.63, 2.12);
      box(.09, 2.1, .08, side * 1.23, 1.62, 2.49, cyan);
    }
    add(new THREE.TorusGeometry(1.52, .28, 10, 28, Math.PI), shell, 0, 2.65, 2.12);
    add(new THREE.TorusGeometry(1.25, .045, 6, 28, Math.PI), cyan, 0, 2.65, 2.49);
    box(4.5, .18, 1.3, 0, .47, 2.8);
    box(3.8, .18, .95, 0, .62, 2.65);
    // Crossed oval rackets with real string geometry, rather than a flat texture.
    for (const side of [-1, 1]) {
      const racket = new THREE.Group();
      racket.position.set(side * .7, 7.08, 2.12); racket.rotation.z = -side * .48; group.add(racket);
      const rim = add(new THREE.TorusGeometry(.73, .1, 8, 28), shell, 0, 0, 0, racket); rim.scale.y = 1.3;
      const light = add(new THREE.TorusGeometry(.62, .035, 6, 28), cyan, 0, 0, .08, racket); light.scale.y = 1.3;
      for (const offset of [-.4, -.2, 0, .2, .4]) {
        const vertical = 2 * .8 * Math.sqrt(1 - (offset / .62) ** 2);
        add(new THREE.CylinderGeometry(.015, .015, vertical, 4), cyan, offset, 0, .04, racket);
        const horizontal = 2 * .62 * Math.sqrt(1 - (offset / .8) ** 2);
        const string = add(new THREE.CylinderGeometry(.015, .015, horizontal, 4), cyan, 0, offset, .04, racket);
        string.rotation.z = Math.PI / 2;
      }
      add(new THREE.CylinderGeometry(.09, .09, 1.3, 10), shell, 0, -1.45, 0, racket);
      add(new THREE.CylinderGeometry(.14, .14, .55, 10), teal, 0, -1.8, 0, racket);
    }
    marquee(group, 'Tennis Island', 4.97, 2.48, 6.65, 0x50eaff);
    add(new THREE.CylinderGeometry(.65, .75, .25, 24), shell, 0, 10, 0);
    const badge = add(new THREE.OctahedronGeometry(.59), cyan, 0, 10.5, 2.3);
    const crest = box(1.44,1.44,.24,0,10.5,2.19,brass);
    crest.rotation.z = Math.PI/4;
    badge.scale.y = 1.2; badge.userData['spin'] = .35; badge.userData['floatY'] = 10.5;
    return group;
  },
}];

/** A proper laboratory pavilion: glowing sample towers flank its entrance. */
NEON_PORTALS.push({id:'sort',name:'Sort Lab',route:'/games/sort',available:true,position:[24,0,8],scale:[7,10,11],entranceOffset:[-3.5,0],color:0xb98aff,buildGroup:()=>{
 const g=new THREE.Group();g.rotation.y=-Math.PI/2;
 const shell=new THREE.MeshPhysicalMaterial({color:0x8157d1,roughness:.28,metalness:.3,clearcoat:.7,clearcoatRoughness:.25});
 const dark=new THREE.MeshPhysicalMaterial({color:0x182748,roughness:.32,metalness:.28,clearcoat:.5});
 const violet=new THREE.MeshBasicMaterial({color:0xb94dff});
 const cyan=new THREE.MeshBasicMaterial({color:0x00edff});
 const trim=new THREE.MeshStandardMaterial({color:0xffb953,roughness:.26,metalness:.55});
 const add=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;};
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material=shell)=>add(new RoundedBoxGeometry(w,h,d,2,.15),mat,x,y,z);
 box(11,.4,7,0,.2,0);box(10.5,.12,6.8,0,.44,0,violet);
 box(10,5.5,5,0,3.1,-.5,dark);
 for(const side of [-1,1]){
  box(2.7,6,5.8,side*3.8,3.5,0);box(3.1,.55,6.2,side*3.8,6.5,0,dark);
  box(1.9,4.5,.16,side*3.8,3.5,2.94,dark);
  for(let j=0;j<3;j++){
   const color=[0xff008c,0x00edff,0xffe600][j];
   add(new THREE.CylinderGeometry(.58,.58,1.05,20),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.6}),side*3.8,2+j*1.2,3.04);
  }
  const glass=new THREE.MeshStandardMaterial({color:0xbbfaff,transparent:true,opacity:.22,roughness:.1,depthWrite:false});
  add(new THREE.CylinderGeometry(.7,.7,4,20,1,true),glass,side*3.8,3.25,3.04);
  box(.1,5.2,.12,side*5.1,3.5,3.05,cyan);
  // Repeating inset vanes pick up side light and distinguish the laboratory wings.
  for(let i=0;i<4;i++)box(.11,4.7,.2,side*(2.8+i*.62),3.5,-2.95,trim);
  box(2.8,.18,6,side*3.8,.75,0,trim);
  box(2.8,.14,5.95,side*3.8,5.9,0,violet);
 }
 // A suspended sample halo is a quiet silhouette above the lab, not another light source.
 const halo=add(new THREE.TorusGeometry(2.2,.07,8,48),cyan,0,7.8,-.5);halo.rotation.x=-Math.PI/3;
 add(new THREE.TorusGeometry(2.35,.14,8,48),trim,0,7.8,-.58).rotation.x=-Math.PI/3;
 box(5.2,1,5.5,0,6.3,-.4);box(5.5,.18,5.8,0,6.9,-.4,violet);
 const shape=new THREE.Shape();shape.moveTo(-1.4,.5);shape.lineTo(-1.4,3.15);shape.absarc(0,3.15,1.4,Math.PI,0,true);shape.lineTo(1.4,.5);shape.closePath();
 const energy=new THREE.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float t;varying vec2 p;void main(){float w=.5+.5*sin(p.y*4.-t*2.+sin(p.x*3.));gl_FragColor=vec4(mix(vec3(.12,.1,.7),vec3(.2,.9,1.),w),1.);}'});
 const portal=add(new THREE.ShapeGeometry(shape),energy,0,0,2.5);portal.userData['portalSurface']=true;
 for(const side of [-1,1]){box(.5,2.7,.65,side*1.65,1.85,2.6);box(.08,2.7,.1,side*1.4,1.85,2.98,cyan);}
 add(new THREE.TorusGeometry(1.65,.25,8,28,Math.PI),shell,0,3.15,2.6);
 add(new THREE.TorusGeometry(1.4,.045,6,28,Math.PI),cyan,0,3.15,2.98);
 box(4.5,.15,1.4,0,.5,3.25);box(3.8,.15,1,0,.65,3, dark);
 // Rooftop emblem makes the game legible from the central plaza.
 for(let i=0;i<3;i++){const x=(i-1)*1.05;box(.65,1.6,.45,x,8.1,1.3,dark);box(.38,.9+i*.22,.12,x,7.9,1.58,[violet,cyan,violet][i]);box(.8,.16,.5,x,8.95,1.3,shell);}
 marquee(g, 'Sort Lab', 5.45, 3, 4.6, 0xce83ff);
 return g;
}});
