import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WorldEnvironment } from '../../../shared/world/world-environment.interface';
import { WorldObstacle } from '../../../shared/world/world-obstacle.model';
import { disposeObject } from '../gelly/gelly-models';

/** A ceramic garden district: layered architecture, inlaid promenades and suspended terraces. */
export class NeonEnvironment implements WorldEnvironment {
  readonly obstacles: WorldObstacle[] = [];
  private readonly root = new THREE.Group();
  private readonly floating: THREE.Object3D[] = [];

  private readonly pulses: THREE.Mesh[] = [];
  private readonly meadow = new THREE.MeshStandardMaterial({ color: 0x19626a, roughness: .96 });
  private readonly stone = new THREE.MeshStandardMaterial({ color: 0x172e49, roughness: .57, metalness: .22 });
  private readonly ceramic = new THREE.MeshPhysicalMaterial({ color: 0x729bb9, roughness: .3, metalness: .18, clearcoat: .65, clearcoatRoughness: .25 });
  private readonly teal = new THREE.MeshPhysicalMaterial({ color: 0x322489, roughness: .32, metalness: .12, clearcoat: .5 });
  private readonly cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x10dcff).multiplyScalar(1.9) });
  private readonly pink = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf530eb).multiplyScalar(2.2) });
  private readonly ice = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8bdfff).multiplyScalar(3) });
  private readonly amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9221).multiplyScalar(2.1) });
  private readonly path = new THREE.MeshStandardMaterial({ color: 0x3143a2, roughness: .48, metalness: .2 });
  private readonly inlay = new THREE.MeshStandardMaterial({ color: 0x5361ae, roughness: .4, metalness: .45 });
  private readonly brass = new THREE.MeshStandardMaterial({ color: 0xffb53b, roughness: .3, metalness: .65 });
  private readonly glass = new THREE.MeshPhysicalMaterial({ color: 0x24b7cb, roughness: .2, metalness: .25, clearcoat: 1, emissive: 0x147d91, emissiveIntensity: .18 });

  private mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.receiveShadow = true; mesh.castShadow = !(material instanceof THREE.MeshBasicMaterial); parent.add(mesh); return mesh;
  }

  private ring(parent: THREE.Object3D, radius: number, x: number, y: number, z: number, material: THREE.Material): THREE.Mesh {
    const ring = this.mesh(parent, new THREE.TorusGeometry(radius, .06, 6, 48), material, x, y, z);
    ring.rotation.x = -Math.PI / 2; return ring;
  }

  private profile(points: number[][]): THREE.LatheGeometry {
    const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(curve.getPoints(24), 32);
  }

  private readonly windows = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 v;
      void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 v;
      void main(){
        float x=fract(v.x*10.);
        float glow=sin(x*3.14159)*sin(v.y*3.14159);
        vec3 col=mix(vec3(.84,.12,.055),vec3(3.1,1.33,.3),glow);
        float bars = smoothstep(.006,.021,abs(x-.5)) * smoothstep(.006,.019,abs(v.y-.58));
        gl_FragColor=vec4(col*mix(.15,1.,bars),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  private readonly clock = { value: 0 };
  private readonly water = new THREE.ShaderMaterial({
    uniforms: { time: this.clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 v;
      uniform float time;
      void main() {
        v = uv;
        vec3 p = position;
        p.x += .08 * (1.-v.y) * sin(time*2. + v.y*12.);
        p.z += .32 * (1.-exp(-12.*(1.-v.y)));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float time;
      void main(){
        float flow = v.y*12. + time*2.6;
        float band = sin(43.*v.x + sin(flow)*.35) + .65*sin(93.*v.x - cos(flow));
        float foam = pow(max(0.,sin(flow + v.x*32.)), 6.);
        float edge = smoothstep(.0,.15,min(v.x,1.-v.x));
        float alpha = edge * smoothstep(.03,.78,v.y + band*.08);
        vec3 col = mix(vec3(.04,.27,1.),vec3(.17,1.85,2.8),.58+band*.24);
        gl_FragColor = vec4(col + .72*foam, alpha*.86);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  private waterfall(parent: THREE.Object3D, x: number, y: number, z: number, length: number): void {
    const curtain = this.mesh(parent,new THREE.PlaneGeometry(2.2,length,8,24),this.water,x,y-length/2,z);
    curtain.castShadow = false;
    curtain.rotation.y = -.2;
  }

  private tree(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1): void {
    const tree = new THREE.Group();
    tree.position.set(x,y,z);
    tree.scale.setScalar(scale);
    parent.add(tree);
    const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(.16,1,0),new THREE.Vector3(-.08,2.7,0)]);
    this.mesh(tree,new THREE.TubeGeometry(trunk,10,.13,7,false),this.stone,0,0,0);
    const blooms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),
      new THREE.MeshStandardMaterial({roughness:.82, emissive:0x640835, emissiveIntensity:.55}), 120);
    const dummy = new THREE.Object3D();
    const colors = [0xc31582,0xff359c,0xff65c0,0xfface5];
    for (let i=0; i<6; i++) {
      const a = i*2.4 + x;
      const r = i === 0 ? .15 : 1.23;
      const tip = new THREE.Vector3(Math.sin(a)*r, i === 0 ? 3.45 : 2.45 + .48*Math.sin(i*7),Math.cos(a)*r);
      const branch = new THREE.QuadraticBezierCurve3(new THREE.Vector3(.12,1.35,0),
        new THREE.Vector3(tip.x,1.9,tip.z),tip);
      this.mesh(tree,new THREE.TubeGeometry(branch,6,.075,5,false),this.stone,0,0,0);
      for (let n=0; n<20; n++) {
        const angle = n*2.4;
        const out = Math.sqrt(n/20);
        dummy.position.copy(tip).add(new THREE.Vector3(Math.cos(angle)*out,.42-out*out*.56+.15*Math.sin(n*47),Math.sin(angle)*out));
        dummy.scale.set(.48,.34,.44).multiplyScalar(1.14-.32*out);
        dummy.rotation.y = angle;
        dummy.updateMatrix();
        blooms.setMatrixAt(i*20+n,dummy.matrix);
        blooms.setColorAt(i*20+n,new THREE.Color(colors[Math.floor((1-out)*3.9 + (n%2)*.8)] ?? colors[3]));
      }
    }
    blooms.castShadow = true;
    tree.add(blooms);
  }

  private shelter(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1): void {
    const house = new THREE.Group();
    house.position.set(x,y,z);
    house.scale.setScalar(scale);
    parent.add(house);
    this.mesh(house,new THREE.CylinderGeometry(2.4,2.65,.44,40),this.ceramic,0,.22,0);
    this.mesh(house,new THREE.CylinderGeometry(1.85,1.85,2.55,40,1,true),this.windows,0,1.65,0);
    this.mesh(house,this.profile([[0,0],[2.4,0],[2.45,.2],[2.05,.36],[1.86,1.16],[1.2,1.8],[0,2.1]]),this.teal,0,2.89,0);
    this.ring(house,2.46,0,3.03,0,this.brass);
    this.ring(house,2.02,0,2.8,0,this.amber);
    this.mesh(house,new THREE.OctahedronGeometry(.26),this.brass,0,5.14,0).scale.y = 1.9;
    const frame = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.17,2.52,10),this.brass,10);
    const arches = new THREE.InstancedMesh(new THREE.TorusGeometry(.6,.094,6,18,Math.PI),this.brass,10);
    const ribs = new THREE.InstancedMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,3.2,2.3),new THREE.Vector3(0,4.08,1.87),
      new THREE.Vector3(0,4.72,1.2),new THREE.Vector3(0,5,0)]),15,.035,5,false),this.brass,10);
    const dummy = new THREE.Object3D();
    for (let i=0;i<10;i++) {
      const a = i*Math.PI/5;
      dummy.position.set(Math.sin(a)*1.97,1.65,Math.cos(a)*1.97);
      dummy.updateMatrix(); frame.setMatrixAt(i,dummy.matrix);
      dummy.position.set(0,0,0); dummy.rotation.y = a;
      dummy.updateMatrix(); ribs.setMatrixAt(i,dummy.matrix);
      dummy.rotation.y += Math.PI/10;
      dummy.position.set(Math.sin(dummy.rotation.y)*1.93,2.08,Math.cos(dummy.rotation.y)*1.93);
      dummy.updateMatrix(); arches.setMatrixAt(i,dummy.matrix);
    }
    house.add(frame, arches, ribs);
  }

  /** The robot can fly off the paths. Only the buildings and trees block navigation. */
  private terrace(x: number, z: number, radius: number): void {
    this.mesh(this.root,new THREE.CylinderGeometry(radius,radius*.84,.86,48),this.path,x,-.44,z);
    if (x !== 0 && x !== 24) {
      const lawn = this.mesh(this.root,new THREE.CylinderGeometry(radius*.98,radius,.06,48),this.meadow,x,-.023,z);
      lawn.castShadow = false;
    }
    this.ring(this.root,radius*.95,x,-.34,z,this.pink);
    this.ring(this.root,radius,x,-.04,z,this.brass);
    this.mesh(this.root,new THREE.CylinderGeometry(radius*.86,.65,radius*.74,14),this.stone,x,-.85-radius*.37,z);
  }

  private skyway(side: number): void {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side*5,-.35,-24),new THREE.Vector3(side*13,1,-29),
      new THREE.Vector3(side*24,5,-24),new THREE.Vector3(side*34,9,-30),
      new THREE.Vector3(side*38,11,-52),new THREE.Vector3(side*71,14,-70)
    ]);
    for (const [height,radius,mat] of [[-.56,.87,this.ceramic],[-.11,.84,this.brass],[.14,.79,this.cyan]] as const) {
      const bridge = this.mesh(this.root,new THREE.TubeGeometry(path,96,radius,8,false),mat,0,height,0);
      bridge.scale.y = .92;
    }
    for (const edge of [-1, 1]) {
      const points = path.getSpacedPoints(96).map((p, i) => {
        const tangent = path.getTangentAt(i / 96);
        return new THREE.Vector3(p.x + edge * tangent.z * .68, p.y*.92 + .61, p.z - edge * tangent.x * .68);
      });
      this.mesh(this.root,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),96,.085,6,false),this.brass,0,0,0);
    }
    for (let i=1;i<12;i++) {
      const p = path.getPointAt(i/12);
      this.mesh(this.root,new THREE.CylinderGeometry(.57,.36,8,10),this.ceramic,p.x,p.y*.92-4,p.z);
      this.mesh(this.root,new THREE.SphereGeometry(.22,10,8),this.amber,p.x,p.y*.92+.8,p.z);
    }
  }

  private island(x: number, y: number, z: number, radius: number, house: boolean): void {
    const island = new THREE.Group(); island.position.set(x, y, z); this.root.add(island);
    // The underside is visible from street level. Layer a lit observation deck
    // over a recessed drive, so the terraces stay legible against the skyline.
    const deck = new THREE.Group();
    deck.scale.setScalar(radius);
    island.add(deck);
    this.mesh(deck, this.profile([[0,-.38],[.56,-.32],[.86,-.16],[1,-.06],[.98,0],[0,.06]]),
      this.ceramic, 0, 0, 0);
    this.mesh(deck, new THREE.CylinderGeometry(.73, .42, .18, 32), this.stone, 0, -.35, 0);
    this.mesh(deck, new THREE.CylinderGeometry(.39, .25, .09, 32), this.glass, 0, -.48, 0);
    for (const [r, h, mat] of [
      [1, -.08, this.cyan], [.8, -.22, this.brass], [.6, -.35, this.pink], [.32, -.51, this.ice],
    ] as const) {
      const band = this.mesh(deck, new THREE.TorusGeometry(r, .022, 6, 48), mat, 0, h, 0);
      band.rotation.x = Math.PI / 2;
    }
    this.mesh(deck, new THREE.OctahedronGeometry(.115), this.cyan, 0, -.64, 0).scale.y = 1.6;
    this.waterfall(island,0,.06,radius,14);
    if (house) this.shelter(island, -.4, .3, 0, .85);
    else this.tree(island, 0, .3, 0, 1.4);
    this.tree(island, radius * .5, .3, .6, .6);
    island.userData['baseY'] = y; this.floating.push(island);
  }

  private garden(x: number, z: number, material: THREE.Material): void {
    this.mesh(this.root, this.profile([[0,0],[2.6,0],[2.9,.12],[2.8,.3],[0,.3]]), this.stone, x, .15, z);
    this.ring(this.root, 2.7, x, .33, z, material);
    for (let i = 0; i < 5; i++) {
      const angle = i * 2.4, height = 1.3 + i % 3 * .5;
      const crystal = this.mesh(this.root, new THREE.OctahedronGeometry(1), i % 2 ? this.ceramic : this.glass,
        x + Math.sin(angle) * 1.5, height * .65, z + Math.cos(angle) * 1.5);
      crystal.scale.set(.35, height, .35); crystal.rotation.z = Math.sin(i) * .2;
    }
    this.plantBed(x, z);
    this.obstacles.push({ x, z, halfWidth: 2.8, halfDepth: 2.8 });
  }

  /** One draw call per material for the small foliage. It does not enter the walk corridors. */
  private plantBed(x: number, z: number): void {
    const leafGeometry = new THREE.SphereGeometry(1, 8, 6);
    const leaves = new THREE.InstancedMesh(leafGeometry, this.teal, 18);
    const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 8, 6), this.brass, 6);
    const matrix = new THREE.Object3D();
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.39996, radius = 1.8 + (i % 3) * .16;
      matrix.position.set(x + Math.cos(angle) * radius, .53 + i % 3 * .1, z + Math.sin(angle) * radius);
      matrix.rotation.set(Math.sin(angle) * .6, angle, Math.cos(angle) * .6);
      matrix.scale.set(.15, .45 + i % 4 * .07, .2);
      matrix.updateMatrix(); leaves.setMatrixAt(i, matrix.matrix);
      if (i < 6) {
        matrix.position.y += .45; matrix.scale.setScalar(1); matrix.updateMatrix(); tips.setMatrixAt(i, matrix.matrix);
      }
    }
    leaves.receiveShadow = true; leaves.castShadow = true;
    this.root.add(leaves, tips);
  }

  /** Etched radial paving replaces a blank disc without adding colliders or a height step. */
  private plazaDetails(): void {
    const paving = new THREE.MeshStandardMaterial({ color: 0x303786, roughness: .48, metalness: .2 });
    const sector = new THREE.RingGeometry(2.55, 6.2, 10, 1, .018, Math.PI / 6 - .036);
    const tiles = new THREE.InstancedMesh(sector, paving, 12);
    const etching = new THREE.InstancedMesh(
      new THREE.RingGeometry(4.91, 4.96, 12, 1, .065, Math.PI / 6 - .13), this.inlay, 12,
    );
    const matrix = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      matrix.position.set(0, .045, 8); matrix.rotation.set(-Math.PI / 2, 0, i * Math.PI / 6);
      matrix.updateMatrix(); tiles.setMatrixAt(i, matrix.matrix);
      matrix.position.y = .057;
      matrix.updateMatrix(); etching.setMatrixAt(i, matrix.matrix);
    }
    tiles.receiveShadow = true; this.root.add(tiles, etching);
    for (const radius of [2.48, 6.27]) this.ring(this.root, radius, 0, .06, 8, this.brass);
    const center = this.mesh(this.root, new THREE.CircleGeometry(2.4, 48), this.stone, 0, .05, 8);
    center.rotation.x = -Math.PI / 2;
    const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .08, .025, 8), this.cyan, 24);
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      matrix.position.set(Math.cos(angle) * 6.55, .09, 8 + Math.sin(angle) * 6.55);
      matrix.rotation.set(0, 0, 0); matrix.updateMatrix(); studs.setMatrixAt(i, matrix.matrix);
    }
    this.root.add(studs);
    // Recessed navigation marks point down the two playable promenades.
    const mark = new THREE.Shape();
    mark.moveTo(-.58, -.18);
    mark.lineTo(0, .2); mark.lineTo(.58, -.18);
    mark.lineTo(.58, -.36); mark.lineTo(0, -.01); mark.lineTo(-.58, -.36);
    mark.closePath();
    const arrow = new THREE.ShapeGeometry(mark).rotateX(-Math.PI / 2);
    for (const radius of [5.35, 5.84]) {
      this.mesh(this.root, arrow, this.cyan, 0, .075, 8 - radius);
      this.mesh(this.root, arrow, this.pink, radius, .075, 8).rotation.y = -Math.PI / 2;
    }
  }

  private stardust(): void {
    const positions = [];
    for (let i=0; i<450; i++) {
      const a = i*2.4, r = 5 + (i*7.79)%34;
      positions.push(Math.sin(a)*r, .25+(i*.87)%8, Math.cos(a)*r);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    const material = new THREE.ShaderMaterial({
      uniforms: { time: this.clock },
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float time;
        varying float sparkle;
        void main(){
          vec3 p = position;
          p.y += sin(time + p.x)*.44;
          vec4 eye = modelViewMatrix * vec4(p,1.);
          sparkle = pow(.5+.5*cos(time*1.6+p.z*12.),3.) * smoothstep(3.,8.,-eye.z);
          gl_Position = projectionMatrix*eye;
          gl_PointSize = clamp(105./max(1.,-eye.z),2.,13.);
        }`,
      fragmentShader: `
        varying float sparkle;
        void main(){
          vec2 p=abs(gl_PointCoord-.5);
          float ray = exp(-45.*min(p.x,p.y)-6.*max(p.x,p.y));
          gl_FragColor = vec4(1.9,1.52,.86, sparkle*(ray+exp(-32.*dot(p,p))));
        }`,
    });
    this.root.add(new THREE.Points(geometry,material));
  }

  build(scene: THREE.Scene): void {
    this.stardust();
    this.terrace(0,8,7);
    this.terrace(0,-20,8);
    this.terrace(24,8,7);
    this.terrace(-13,-7,7);
    this.terrace(15,-13,7);
    this.terrace(-9,3,3.7);
    this.terrace(11,16,4);
    this.terrace(10,-4,4);
    this.terrace(-12,-19,4);
    this.skyway(-1);
    this.skyway(1);
    this.waterfall(this.root,-13,0,0,13);
    this.waterfall(this.root,15,0,-6,12);
    // Flat walkable plaza and stepping stones retain the existing movement plane.
    const plaza = this.mesh(this.root, new THREE.CircleGeometry(7, 64), this.path, 0, .035, 8);
    plaza.rotation.x = -Math.PI / 2;
    this.ring(this.root, 6.8, 0, .07, 8, this.cyan);
    this.ring(this.root, 6.4, 0, .07, 8, this.ceramic);
    this.plazaDetails();
    this.mesh(this.root,new THREE.BoxGeometry(12.48,.58,19.2),this.path,0,-.33,-7.45);
    for (const side of [-1,1]) {
      for (const [x, width, material] of [[5.95,.12,this.brass],[5.66,.14,this.pink],[4.48,.31,this.cyan],[3.73,.085,this.cyan]] as const) {
        this.mesh(this.root,new THREE.BoxGeometry(width,.055,18.5),material,x*side,.075,-7.5);
      }
    }
    const promenadeTile = new RoundedBoxGeometry(8, .06, 1.31, 2, .025);
    for (let i = 0; i < 13; i++) {
      this.mesh(this.root, promenadeTile, i % 3 ? this.path : this.inlay, 0, .045, 1 - i * 1.4);
      for (const side of [-1, 1]) this.mesh(this.root, new THREE.BoxGeometry(.15, .04, 1.15), i % 3 ? this.cyan : this.pink, side * 4.2, .08, 1 - i * 1.4);
    }
    // Straight radial promenade, clipped exactly to the central circle.
    this.mesh(this.root, new THREE.BoxGeometry(15,.44,8),this.path,13.5,-.23,8);
    const sortWalk=new THREE.Shape();
    sortWalk.moveTo(20.8,4);sortWalk.lineTo(20.8,12);
    for(let i=0;i<=32;i++){const z=4-i/4;sortWalk.lineTo(Math.sqrt(49-z*z),8+z);}
    sortWalk.closePath();
    const walkway=this.mesh(this.root,new THREE.ShapeGeometry(sortWalk),this.path,0,.05,0);
    walkway.rotation.x=Math.PI/2;walkway.material=this.path.clone();(walkway.material as THREE.Material).side=THREE.DoubleSide;
    for(const z of [4,12]){
      const start=Math.sqrt(49-16),length=20.8-start;
      this.mesh(this.root,new THREE.BoxGeometry(length,.045,.16),this.pink,start+length/2,.08,z);
      this.mesh(this.root,new THREE.BoxGeometry(length,.045,.12),this.brass,start+length/2,.08,z+(z === 4 ? .25 : -.25));
    }
    // Small nearby destinations bring detail into the first camera view.
    this.shelter(this.root, -12, 0, -6);
    this.obstacles.push({ x: -12, z: -6, halfWidth: 2.6, halfDepth: 2.6 });
    this.shelter(this.root, 14, 0, -15, 1.2);
    this.obstacles.push({ x: 14, z: -15, halfWidth: 3.2, halfDepth: 3.2 });
    this.garden(-9, 3, this.cyan); this.garden(10, -4, this.pink);
    this.garden(-12, -19, this.ice); this.garden(11, 16, this.cyan);
    for (const [x,z,size] of [[-16,-5,1.32],[-9,-9,1.08],[10,-12,1.18],[18,-10,1.45],[-10,3,1.08],[12,16,1.14]]) {
      this.tree(this.root,x,0,z,size);
      this.obstacles.push({x,z,halfWidth:.4,halfDepth:.4});
    }
    for (const side of [-1,1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * 6, z = 2 - i * 6;
        this.mesh(this.root, new THREE.CylinderGeometry(.09, .15, 1.5, 6), this.ceramic, x, .75, z);
        this.mesh(this.root, new THREE.CylinderGeometry(.26, .32, .3, 12), this.stone, x, 1.55, z);
        this.mesh(this.root, new THREE.SphereGeometry(.195, 12, 8), this.amber, x, 1.82, z).scale.y = 1.55;
        this.ring(this.root, .27, x, 1.43, z, this.brass);
        this.obstacles.push({ x, z, halfWidth: .2, halfDepth: .2 });
      }
    }
    this.island(-34, 10, -30, 5, true);
    this.island(35, 9, -25, 5.2, true);
    this.island(-16, 10, -48, 3.8, false);
    this.island(10, 20, 75, 7, true);
    this.island(34, 7, 0, 4, false);
    this.island(-32, 8, 12, 4, false);
    for (let i = 0; i < 8; i++) {
      const pulse = this.mesh(this.root, new THREE.SphereGeometry(.07, 6, 4), this.cyan, i % 2 ? 4.2 : -4.2, .2, 0);
      this.pulses.push(pulse);
    }
    scene.add(this.root);
  }
  update(time: number, _delta: number): void {
    this.pulses.forEach((pulse, i) => pulse.position.z = 5 - ((time * 3 + i * 3) % 23));
    this.floating.forEach((island, i) => island.position.y = island.userData['baseY'] + Math.sin(time * .55 + i) * .35);
    this.clock.value = time;
  }
  destroy(): void {
    disposeObject(this.root); this.root.removeFromParent();
  }
}
