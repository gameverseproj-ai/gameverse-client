import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HeroAction, HeroRenderer } from '../../../shared/world/hero-renderer.interface';
import { disposeObject } from '../gelly/gelly-models';

export class NeonHeroRenderer implements HeroRenderer {
  readonly mesh = new THREE.Group();
  readonly spawnY = .12;
  private readonly body = new THREE.Group();
  private readonly hands: THREE.Group[] = [];
  private readonly eyes: THREE.Mesh[] = [];
  private readonly trails = new THREE.Group();
  private readonly wake = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 v;
      uniform float time;
      void main(){
        float beam = pow(1.-v.x,1.6);
        float pulse = .7 + .3*sin(v.x*21.-time*6.);
        gl_FragColor=vec4(.22,1.68,2.65,beam*pulse);
      }`
  });
  private readonly jets = new THREE.Group();
  private readonly halo = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { power: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v; uniform float power; void main(){gl_FragColor=vec4(.04,.84,1.,power*exp(-dot(v,v)*25.));}',
  }));
  private jump = -1;
  private wave = -1;
  private focused = false;
  private greeting = true;

  build(scene: THREE.Scene): void {
    const shell = new THREE.MeshPhysicalMaterial({
      color: 0xead8fc, roughness: .23, clearcoat: 1, clearcoatRoughness: .13,
      iridescence: .28, emissive: 0x502377, emissiveIntensity: .38,
    });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffa627, metalness: .71, roughness: .23, emissive: 0x742602 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x040329, roughness: .22, clearcoat: .14, metalness: .16, emissive: 0x020016 });
    // Keep the screen deep blue under the brass lamps. Its reflections follow
    // the camera and the eye light stays visible without desktop bloom.
    const visor = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 n;
        varying vec2 p;
        void main() {
          n = normalMatrix * normal;
          p = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec3 n;
        varying vec2 p;
        void main() {
          vec3 normal = normalize(n);
          float edge = pow(1. - max(0., normal.z), 2.);
          vec3 col = vec3(.002,.005,.044) + edge * vec3(.22,.025,.55);
          vec2 q = vec2(abs(p.x)-.45,p.y-.09);
          col += vec3(.0,.21,.44) * exp(-9.*dot(q,q));
          vec2 shine = (p - vec2(.39,.58) + normal.xy*.17) * vec2(2.,9.);
          col += vec3(.12,.32,.86) * exp(-dot(shine,shine));
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const rim = new THREE.MeshStandardMaterial({color: 0x6426a7, metalness: .45, roughness: .22});
    const cyan = new THREE.MeshBasicMaterial({color: new THREE.Color(.018, 1.19, 1.55)});
    const pink = new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, .009, .78)});
    const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geometry, mat);
      m.position.set(x, y, z);
      m.castShadow = mat === shell;
      parent.add(m);
      return m;
    };
    const ball = new THREE.SphereGeometry(1, 24, 16);
    const ring = (parent: THREE.Object3D, r: number, tube: number, mat: THREE.Material, x: number, y: number, z: number) =>
      add(parent, new THREE.TorusGeometry(r, tube, 10, 48), mat, x, y, z);

    this.mesh.add(this.body);
    this.body.position.y = 1.72;
    this.body.scale.setScalar(1.13);
    this.body.rotation.order = 'YXZ';
    this.body.rotation.y = Math.PI + .32;
    add(this.body, new RoundedBoxGeometry(2.25, 1.94, 1.68, 7, .63), shell, 0, 0, 0);
    // Squash rounded solids along the depth axis for a pillowed visor and gasket.
    add(this.body, new RoundedBoxGeometry(1.99, 1.63, 1, 7, .48), rim, 0, 0, .692).scale.z = .38;
    add(this.body, new RoundedBoxGeometry(1.91, 1.54, 1, 7, .46), visor, 0, 0, .715).scale.z = .4;
    for (const side of [-1, 1]) {
      const eye = add(this.body, new THREE.CapsuleGeometry(.125, .37, 8, 20), cyan, side * .45, .087, .919);
      eye.scale.z = .38;
      this.eyes.push(eye);
      const ear = new THREE.Group();
      this.body.add(ear);
      ear.position.set(side * 1.12, .01, .02);
      ear.rotation.y = side * 1.43;
      add(ear, new THREE.CylinderGeometry(.46,.46,.25,48), gold, 0,0,0).rotation.x = Math.PI / 2;
      ring(ear,.45,.065,gold,0,0,.11);
      ring(ear,.34,.029,pink,0,0,.135);
      add(ear,ball,gold,0,0,.13).scale.set(.32,.32,.095);

      const arm = new THREE.Group();
      this.body.add(arm);
      this.hands.push(arm);
      const glove = add(arm,new THREE.CapsuleGeometry(.225,.34,8,20),shell,0,-.32,0);
      glove.scale.z = 1.06;
      add(arm,ball,shell,-side*.17,-.51,.1).scale.set(.14,.2,.14);
      add(arm,new THREE.CylinderGeometry(.236,.236,.117,32),pink,0,-.21,0);
    }
    const smile = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.17,-.22,.93),
      new THREE.Vector3(0,-.46,.93), new THREE.Vector3(.17,-.22,.93));
    add(this.body, new THREE.TubeGeometry(smile,24,.042,10,false), cyan,0,0,0);
    for (const x of [-.17,.17]) add(this.body,ball,cyan,x,-.22,.93).scale.setScalar(.042);
    add(this.body,new THREE.CylinderGeometry(.06,.09,.27,20),gold,0,1.06,0);
    const jewel = add(this.body,new THREE.OctahedronGeometry(.31),new THREE.MeshPhysicalMaterial({
      color: 0xdd009b, emissive: 0xff0080, emissiveIntensity: .26, flatShading: true, roughness: .16,
    }),0,1.38,0);
    jewel.rotation.y = .33;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(jewel.geometry),new THREE.LineBasicMaterial({color: new THREE.Color(2,1,2)}));
    jewel.add(edges);

    // A luminous turbine is visible during forward flight.
    add(this.body, ball,glass,0,0,-.8).scale.set(.58,.58,.1);
    ring(this.body,.54,.053,gold,0,0,-.859);
    ring(this.body,.36,.027,cyan,0,0,-.9);
    add(this.body, new THREE.OctahedronGeometry(.24),pink,0,0,-.91).scale.z = .35;
    ring(this.body,.38,.06,gold,0,-.94,0).rotation.x = Math.PI/2;
    add(this.body,ball,cyan,0,-.97,0).scale.set(.36,.075,.36);
    this.jets.position.y = -.96;
    this.body.add(this.jets);
    const plume = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float h; void main(){ gl_FragColor=vec4(.04,.85,1.,h*h*.65); }',
    });
    for (const radius of [.18,.32,.43]) {
      add(this.jets,new THREE.CylinderGeometry(radius,.015,.8,24,1,true),plume,0,-.4,0);
    }
    // Twin exhaust ribbons arc behind the waving pilot. Their path lies in
    // the navigation frame so banking the shell never sweeps them over its face.
    for (const side of [-1,1]) {
      const arc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(.18*side,.7,0),
        new THREE.Vector3(.67+.15*side,.46,.15),
        new THREE.Vector3(1.62+.18*side,.52,.58),
        new THREE.Vector3(2.32+.16*side,.86,1.34),
        new THREE.Vector3(1.42+.12*side,1.42,2.3),
      ]);
      const ribbon = new THREE.Mesh(new THREE.TubeGeometry(arc,40,.052,8,false), this.wake);
      ribbon.raycast = () => {};
      this.trails.add(ribbon);
    }
    this.mesh.add(this.trails);
    this.halo.rotation.x = -Math.PI / 2;
    this.mesh.add(this.halo);
    scene.add(this.mesh);
  }

  update(delta: number, movement: { x: number; z: number; turning?: boolean }, time: number): void {
    const moving = Math.min(1, Math.hypot(movement.x, movement.z));
    if (moving > 0 || movement.turning) this.greeting = false;
    const greet = this.greeting && !this.focused;
    const damp = (a: number,b: number) => THREE.MathUtils.damp(a,b,6,delta);
    let lift = 0;
    if (this.jump >= 0) {
      this.jump += delta;
      lift = Math.sin(Math.min(1,this.jump/.8)*Math.PI)*2.5;
      if (this.jump >= .8) this.jump = -1;
    }
    this.body.position.y = 1.72 + Math.sin(time*2.4)*.09 + lift;
    this.body.rotation.y = damp(this.body.rotation.y, greet ? Math.PI + .32 : Math.PI*2);
    this.body.rotation.x = damp(this.body.rotation.x, greet ? -.27 : moving*.18);
    this.body.rotation.z = damp(this.body.rotation.z, greet ? .21 + Math.sin(time*1.8)*.055 : 0);
    this.hands.forEach((hand,i) => {
      const side = i ? 1 : -1;
      const raised = i === 1 && (greet || this.wave >= 0);
      hand.position.set(side*1.42,raised ? -.175 : -.5, .14);
      hand.rotation.z = damp(hand.rotation.z,side*(raised ? 2.19 + Math.sin(time*6)*.25 : .54));
      hand.rotation.x = moving*.66;
    });
    if (this.wave >= 0) {
      this.wave += delta;
      if (this.wave > 1.5) this.wave = -1;
    }
    const blink = 1 - .92 * Math.max(0,1 - Math.abs(time%4.2 - 4)/.105);
    this.eyes.forEach(eye => eye.scale.y = blink);
    this.wake.uniforms['time'].value = time;
    this.trails.scale.setScalar(damp(this.trails.scale.x, greet ? 1 : .001));
    this.trails.position.y = lift + Math.sin(time * 2.4) * .09;
    this.jets.scale.y = .85 + moving*.5 + .08*Math.sin(time*13);
    this.halo.material.uniforms['power'].value = (this.focused ? 1.25 : .82)/(1+lift);
  }

  playAction(action: HeroAction): void {
    if (action === 'jump' && this.jump < 0) this.jump = 0;
    if (action === 'wave') this.wave = 0;
  }
  setFocused(focused: boolean): void { this.focused = focused; }
  getEyePosition(target: THREE.Vector3): void {
    // The idle greeting rotates the shell, never the navigation viewpoint.
    this.mesh.updateWorldMatrix(true,false);
    this.mesh.localToWorld(target.set(0,this.body.position.y+.09,.8));
  }
  destroy(): void { disposeObject(this.mesh); this.mesh.removeFromParent(); }
}
