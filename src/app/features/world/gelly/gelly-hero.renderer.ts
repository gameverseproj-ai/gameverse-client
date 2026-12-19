import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HeroAction, HeroRenderer } from '../../../shared/world/hero-renderer.interface';

/** A small articulated jelly rig. All facial features inherit body deformation. */
export class GellyHeroRenderer implements HeroRenderer {
  readonly mesh = new THREE.Group();
  readonly spawnY = .15;
  private readonly rig = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly eyes: THREE.Group[] = [];
  private readonly arms: THREE.Group[] = [];
  private readonly feet: THREE.Mesh[] = [];
  private readonly shadow = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshBasicMaterial({color: 0x211343, transparent: true, opacity: .24, depthWrite: false}));
  private readonly halo = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.56, 64), new THREE.MeshBasicMaterial({color: 0xff94dd, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false}));
  private focus = false;
  private greeting = true;
  private readonly sprout = new THREE.Group();
  private gait = 0;
  private blend = 0;
  private jumpTime = -1;
  private waveTime = -1;
  private landing = 0;

  build(scene: THREE.Scene): void {
    // View-space highlights keep the translucent candy edge readable in every direction.
    const jelly = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 n, view;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          view = -p.xyz;
          n = normalMatrix * normal;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 n, view;
        void main() {
          vec3 N = normalize(n);
          float rim = 1. - max(dot(N, normalize(view)), 0.);
          float light = smoothstep(-.8, .95, dot(N, vec3(-.35,.85,.38)));
          vec3 c = mix(vec3(.52,.003,.17),vec3(1.32,.088,.34),light);
          c += vec3(.82,.07,.015) * smoothstep(.43,.91,-N.y);
          c += mix(vec3(.8,.24,.85), vec3(.3,.64,1.4),smoothstep(.25,.9,N.x)) * pow(rim,1.45);
          vec2 gloss = (N.xy - vec2(-.42,.63)) * vec2(1.,1.55);
          c += vec3(1.,.71,.8) * (1.4*exp(-65.*dot(gloss,gloss)) + .25*exp(-10.*dot(gloss,gloss)));
          c += vec3(.8,.46,.6)*pow(max(0.,dot(N,normalize(vec3(.7,.45,.55)))),54.);
          gl_FragColor = vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const dark = new THREE.MeshBasicMaterial({color: 0x280e42});
    const white = new THREE.MeshBasicMaterial({color: 0xfff7fd});
    const sphere = new THREE.SphereGeometry(1, 32, 24);
    const part = (parent: THREE.Object3D, mat: THREE.Material, xyz: number[], scale: number[]) => {
      const m = new THREE.Mesh(sphere,mat);m.position.set(...xyz as [number,number,number]);m.scale.set(...scale as [number,number,number]);m.castShadow=true;parent.add(m);return m;
    };
    this.mesh.add(this.rig);this.rig.add(this.torso);this.torso.position.y=1.35;
    part(this.torso,jelly,[0,0,0],[1.15,1.12,.92]);
    part(this.torso,jelly,[0,1.12,0],[.23,.24,.22]);
    const leaf = new THREE.MeshPhysicalMaterial({color: 0x84e548, roughness: .4, clearcoat: .5});
    this.torso.add(this.sprout);
    this.sprout.position.y = 1.21;
    part(this.sprout, leaf, [.23, .18, .02], [.38, .145, .17]).rotation.z = .58;
    part(this.sprout, leaf, [-.21, .11, .02], [.29, .135, .16]).rotation.z = -.25;
    this.buildSatchel();
    const blush = new THREE.MeshBasicMaterial({color:0xff9eac});
    const iris = new THREE.MeshBasicMaterial({color:0x9043a9});
    part(this.torso,white,[-.32,.81,.588],[.048,.054,.035]);
    for(const side of [-1,1]) {
      const arm=new THREE.Group();arm.position.set(side*1.01,-.18,0);this.torso.add(arm);
      part(arm,jelly,[side*.22,-.23,.08],[.245,.45,.26]);this.arms.push(arm);
      this.feet.push(part(this.rig,jelly,[side*.48,.22,.18],[.36,.23,.46]));
      const eye=new THREE.Group();eye.position.set(side*.407,.085,.847);this.torso.add(eye);this.eyes.push(eye);
      part(eye,dark,[0,0,0],[.195,.266,.098]);
      part(eye,iris,[.015,-.145,.065],[.112,.082,.027]);
      part(eye,white,[-.052,.09,.091],[.074,.079,.025]);
      part(eye,white,[.071,-.084,.1],[.026,.032,.015]);
      part(this.torso,blush,[side*.71,-.185,.717],[.164,.084,.031]).rotation.y=side*.58;
      part(this.torso,white,[side*.69,-.16,.762],[.032,.018,.018]);
    }
    const smile = new THREE.Shape();
    smile.moveTo(-.19, .06);
    smile.quadraticCurveTo(0, -.016, .19, .06);
    smile.bezierCurveTo(.17, -.215, -.17, -.215, -.19, .06);
    const mouth = new THREE.Mesh(new THREE.ShapeGeometry(smile), dark);
    mouth.position.set(0, -.2, .926);
    this.torso.add(mouth);
    part(this.torso,blush,[0,-.289,.932],[.094,.042,.012]);
    this.rig.rotation.y = Math.PI - .12;
    this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=.06;
    this.halo.rotation.x=-Math.PI/2;this.halo.position.y=.07;
    this.mesh.add(this.shadow,this.halo);scene.add(this.mesh);
  }

  /** The follow camera sees the satchel. Let it squash and bounce with the torso. */
  private buildSatchel(): void {
    const bag = new THREE.Group();
    bag.position.set(0, -.09, -.81);
    this.torso.add(bag);
    const body = new THREE.MeshStandardMaterial({ color: 0x195477, roughness: .55 });
    const flap = new THREE.MeshPhysicalMaterial({ color: 0x28dace, roughness: .38, clearcoat: .4 });
    const honey = new THREE.MeshStandardMaterial({ color: 0xffac32, roughness: .38, metalness: .16 });
    const pouch = new THREE.Mesh(new RoundedBoxGeometry(1.02, .85, .43, 4, .19), body);
    const lid = new THREE.Mesh(new RoundedBoxGeometry(1.04, .49, .36, 4, .17), flap);
    lid.position.set(0, .21, -.08);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(.185, .047, 8, 16, Math.PI), honey);
    handle.position.y = .4;
    bag.add(pouch, lid, handle);
    for (const side of [-1, 1]) {
      const strap = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * .36, .26, .05),
        new THREE.Vector3(side * .53, .54, .24),
        new THREE.Vector3(side * .61, .58, .54),
      ]);
      bag.add(new THREE.Mesh(new THREE.TubeGeometry(strap, 12, .052, 8, false), honey));
    }
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 ? .085 : .165;
      const angle = i * Math.PI / 5;
      if (i === 0) star.moveTo(0, radius);
      else star.lineTo(Math.sin(angle) * radius, Math.cos(angle) * radius);
    }
    star.closePath();
    const clasp = new THREE.Mesh(new THREE.ExtrudeGeometry(star, {
      depth: .05, bevelThickness: .025, bevelSize: .018, bevelSegments: 3,
    }), new THREE.MeshStandardMaterial({ color: 0xffdf50, emissive: 0xffb725, emissiveIntensity: .45 }));
    clasp.position.set(0, .02, -.32);
    bag.add(clasp);
  }

  playAction(action: HeroAction): void {
    if(action==='jump' && this.jumpTime<0){this.jumpTime=0;this.waveTime=-1;}
    if(action==='wave' && this.jumpTime<0)this.waveTime=0;
  }

  update(delta: number, movement: { x: number; z: number; turning?: boolean }, time: number): void {
    const speed=Math.hypot(movement.x,movement.z);
    this.blend=speed === 0 ? 0 : THREE.MathUtils.damp(this.blend,Math.min(speed,1.6),10,delta);
    this.gait+=delta*(9+speed*3);
    if (speed > 0 || movement.turning) this.greeting = false;
    if (speed > .05) this.waveTime = -1;
    const greeting = this.greeting && !this.focus;
    this.rig.rotation.y = THREE.MathUtils.damp(this.rig.rotation.y, greeting ? Math.PI - .12 : 0, 7, delta);
    this.sprout.rotation.z = .13 * Math.sin(time * 3) + this.blend * .25 * Math.sin(this.gait);
    let lift=0, stretch=1;
    if(this.jumpTime>=0){
      this.jumpTime+=delta;
      const t=this.jumpTime;
      if(t<.12)stretch=1-.25*Math.sin(t/.12*Math.PI/2);
      else {const flight=(t-.12)/.72;lift=2.7*4*flight*(1-flight);stretch=1+.22*Math.sin(Math.PI*flight);}
      if(t>=.84){this.jumpTime=-1;lift=0;this.landing=1;}
    }
    this.landing=Math.max(0,this.landing-delta*5);
    stretch-=this.landing*.28;
    const bounce=Math.abs(Math.sin(this.gait))*this.blend*.16;
    const sy=stretch+Math.sin(time*2.3)*.025+Math.cos(this.gait*2)*this.blend*.045;
    this.torso.scale.set(1/Math.sqrt(sy),sy,1/Math.sqrt(sy));
    this.torso.position.y=1.35+(sy-1)*1.08;
    this.rig.position.y=Math.max(0,lift)+bounce;
    this.torso.rotation.z=Math.sin(this.gait)*.065*this.blend + (greeting ? .09 + .045*Math.sin(time*2) : 0);
    this.torso.rotation.x=this.blend*.09 - (greeting ? .19 : 0);
    for(let i=0;i<2;i++){
      const phase=this.gait+i*Math.PI;
      this.feet[i].position.y=.22+Math.max(0,Math.sin(phase))*.32*this.blend;
      this.feet[i].position.z=.18+Math.cos(phase)*.3*this.blend;
      this.feet[i].rotation.x=Math.cos(phase)*.3*this.blend;
      this.arms[i].rotation.x=-Math.cos(phase)*.65*this.blend;
      const waving = i === 1 && (greeting || this.waveTime >= 0);
      const angle = waving ? 1.92 + Math.sin(time * (this.waveTime >= 0 ? 14 : 5)) * .27
        : (i === 0 ? -1 : 1) * (.31 + Math.max(0,lift)*.22);
      this.arms[i].rotation.z = THREE.MathUtils.damp(this.arms[i].rotation.z, angle, 12, delta);
    }
    if (this.waveTime >= 0) {
      this.waveTime += delta;
      if (this.waveTime > 1.8) this.waveTime = -1;
    }
    const blinkPhase=time%4.7;
    const blink=blinkPhase>4.48?Math.max(.08,Math.abs(blinkPhase-4.59)/.11):1;
    this.eyes.forEach(eye=>eye.scale.y=blink);
    const shadowScale=1-Math.min(lift,3)*.14;
    this.shadow.scale.setScalar(shadowScale);
    this.shadow.material.opacity=.24-Math.min(lift,3)*.045;
    this.halo.material.opacity=THREE.MathUtils.damp(this.halo.material.opacity,this.focus?.55:0,6,delta);
    this.halo.scale.setScalar(1+Math.sin(time*3)*.06);
  }

  getEyePosition(target: THREE.Vector3): void {
    // The camera follows the heading even while the character greets the player.
    this.mesh.localToWorld(target.set(0, this.rig.position.y + this.torso.position.y + .13, .9));
  }

  setFocused(focused:boolean):void {this.focus=focused;}
  destroy():void {
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
    this.mesh.traverse(o=>{if(o instanceof THREE.Mesh){geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.mesh.removeFromParent();
  }
}
