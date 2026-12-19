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
  private readonly rotating: THREE.Object3D[] = [];
  private readonly pulses: THREE.Mesh[] = [];
  private readonly stone = new THREE.MeshStandardMaterial({ color: 0x172e49, roughness: .57, metalness: .22 });
  private readonly ceramic = new THREE.MeshPhysicalMaterial({ color: 0x729bb9, roughness: .3, metalness: .18, clearcoat: .65, clearcoatRoughness: .25 });
  private readonly teal = new THREE.MeshPhysicalMaterial({ color: 0x008eaa, roughness: .32, metalness: .12, clearcoat: .5 });
  private readonly cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x10dcff).multiplyScalar(1.9) });
  private readonly pink = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf530eb).multiplyScalar(2.2) });
  private readonly ice = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8bdfff).multiplyScalar(3) });
  private readonly amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9b32).multiplyScalar(2.8) });
  private readonly path = new THREE.MeshStandardMaterial({ color: 0x23425d, roughness: .48, metalness: .2 });
  private readonly inlay = new THREE.MeshStandardMaterial({ color: 0x41657b, roughness: .4, metalness: .45 });
  private readonly brass = new THREE.MeshStandardMaterial({ color: 0xd7bf84, roughness: .3, metalness: .65 });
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

  private tree(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1): void {
    const tree = new THREE.Group(); tree.position.set(x, y, z); tree.scale.setScalar(scale); parent.add(tree);
    const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(.12, 1.2, 0), new THREE.Vector3(-.15, 2.5, .1)]);
    this.mesh(tree, new THREE.TubeGeometry(trunk, 12, .18, 8, false), this.stone, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const px = i === 0 ? 0 : i === 1 ? -.85 : .8;
      const py = i === 0 ? 3.1 : 2.65;
      const branch = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(px * .6, 1.9, 0), new THREE.Vector3(px, py, 0)]);
      this.mesh(tree, new THREE.TubeGeometry(branch, 8, .1, 6, false), this.stone, 0, 0, 0);
      const crown = this.mesh(tree, new THREE.SphereGeometry(1, 20, 12), i === 1 ? this.ceramic : this.teal, px, py, 0);
      crown.scale.set(i ? .85 : 1.05, i ? .8 : 1.25, .85);
      const fruit = this.mesh(tree, new THREE.SphereGeometry(.13, 10, 8), this.ice, px + .32, py -.5, .65);
      fruit.scale.y = 1.3;
    }
    this.ring(tree, 1.05, 0, 2.7, 0, this.cyan);
    const collar = this.mesh(tree, new THREE.CylinderGeometry(.4, .5, .25, 16), this.brass, 0, .12, 0);
    collar.castShadow = false;
  }

  private shelter(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1): void {
    const house = new THREE.Group(); house.position.set(x, y, z); house.scale.setScalar(scale); parent.add(house);
    this.mesh(house, this.profile([[0,0],[2.2,0],[2.45,.15],[2.35,.32],[0,.34]]), this.stone, 0, 0, 0);
    this.mesh(house, this.profile([[0,0],[1.85,0],[2,.5],[2,1.8],[1.8,2.7],[0,2.7]]), this.ceramic, 0, .3, 0);
    // Overhanging, curved ceramic roof with a turned-up lip and inset ribs.
    this.mesh(house, this.profile([[0,0],[2.45,0],[2.6,.15],[2.25,.4],[1.6,1],[.65,1.5],[0,1.6]]), this.teal, 0, 2.85, 0);
    this.ring(house, 2.52, 0, 3.02, 0, this.pink);
    this.ring(house, 1.78, 0, 3.69, 0, this.teal);
    for (const side of [-1, 1]) {
      const window = new THREE.Group(); window.position.set(side * .88, 1.8, 1.75); window.rotation.y = side * .4; house.add(window);
      this.mesh(window, new THREE.TorusGeometry(.48, .1, 8, 24), this.stone, 0, 0, 0);
      this.mesh(window, new THREE.CircleGeometry(.43, 24), this.amber, 0, 0, .075);
      this.mesh(window, new RoundedBoxGeometry(.06,.78,.07,2,.025), this.stone, 0, 0, .06);
      this.mesh(window, new RoundedBoxGeometry(.78,.06,.07,2,.025), this.stone, 0, 0, .06);
    }
    this.mesh(house, new THREE.SphereGeometry(.25, 16, 10), this.ice, 0, 4.62, 0);
    this.ring(house, 1.96, 0, .6, 0, this.pink);
    // Recessed entrance and curved metal mullions give the pavilion a front and a scale.
    this.mesh(house, new RoundedBoxGeometry(.8, 1.45, .16, 2, .12), this.stone, 0, 1.15, 2.01);
    this.mesh(house, new RoundedBoxGeometry(.57, 1.22, .04, 2, .1), this.glass, 0, 1.18, 2.11);
    this.mesh(house, new RoundedBoxGeometry(1.4, .15, .9, 2, .08), this.ceramic, 0, .31, 2.24);
    for (const side of [-1, 1]) {
      this.mesh(house, new THREE.CylinderGeometry(.035, .035, 1.9, 6), this.brass, side * .55, 1.45, 2.04);
    }
    // A dark reveal under the roof separates the three material layers.
    this.ring(house, 2.06, 0, 2.83, 0, this.stone);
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
    const paving = new THREE.MeshStandardMaterial({ color: 0x2f536c, roughness: .48, metalness: .2 });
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

  build(scene: THREE.Scene): void {
    // Colored light from the arcade spills across the floor. Keep the seams
    // anchored to world coordinates as the endless ground follows the camera.
    const paving = new THREE.MeshStandardMaterial({ color: 0x122243, roughness: .69, metalness: .14 });
    paving.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 plaza;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nplaza = (modelMatrix * vec4(position, 1.)).xz;');
      shader.fragmentShader = 'varying vec2 plaza;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 p = plaza - vec2(0., 8.);
        float r = length(p);
        vec2 cells = (p + vec2(p.y, -p.x)) * .34;
        vec2 tile = abs(fract(cells) - .5);
        float edge = 1. - smoothstep(.0, .012 + fwidth(cells.x), min(tile.x, tile.y));
        diffuseColor.rgb *= 1. - .42 * edge * (1. - smoothstep(12., 48., r));
        diffuseColor.rgb += vec3(.02, .12, .23) * exp(-.27 * abs(r - 7.));
        diffuseColor.rgb += vec3(.135, .014, .12) * exp(-.12 * distance(p, vec2(11., -14.)));
        diffuseColor.rgb += vec3(.01, .12, .25) * exp(-.12 * distance(p, vec2(-14., -18.)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .035, .09), smoothstep(33., 55., r));
      `);
    };
    const floor = this.mesh(this.root, new THREE.CircleGeometry(56, 72), paving, 0, .009, 8);
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;
    // Flat walkable plaza and stepping stones retain the existing movement plane.
    const plaza = this.mesh(this.root, new THREE.CircleGeometry(7, 64), this.path, 0, .035, 8);
    plaza.rotation.x = -Math.PI / 2;
    this.ring(this.root, 6.8, 0, .07, 8, this.cyan);
    this.ring(this.root, 6.4, 0, .07, 8, this.ceramic);
    this.plazaDetails();
    const promenadeTile = new RoundedBoxGeometry(8, .06, 1.31, 2, .025);
    for (let i = 0; i < 13; i++) {
      this.mesh(this.root, promenadeTile, i % 3 ? this.path : this.inlay, 0, .045, 1 - i * 1.4);
      for (const side of [-1, 1]) this.mesh(this.root, new THREE.BoxGeometry(.15, .04, 1.15), i % 3 ? this.cyan : this.pink, side * 4.2, .08, 1 - i * 1.4);
    }
    // Straight radial promenade, clipped exactly to the central circle.
    const sortWalk=new THREE.Shape();
    sortWalk.moveTo(20.8,4);sortWalk.lineTo(20.8,12);
    for(let i=0;i<=32;i++){const z=4-i/4;sortWalk.lineTo(Math.sqrt(49-z*z),8+z);}
    sortWalk.closePath();
    const walkway=this.mesh(this.root,new THREE.ShapeGeometry(sortWalk),this.path,0,.05,0);
    walkway.rotation.x=Math.PI/2;walkway.material=this.path.clone();(walkway.material as THREE.Material).side=THREE.DoubleSide;
    for(const z of [4,12]){
      const start=Math.sqrt(49-16),length=20.8-start;
      this.mesh(this.root,new THREE.BoxGeometry(length,.045,.12),this.pink,start+length/2,.08,z);
    }
    // Small nearby destinations bring detail into the first camera view.
    this.shelter(this.root, -12, 0, -6);
    this.obstacles.push({ x: -12, z: -6, halfWidth: 2.6, halfDepth: 2.6 });
    this.shelter(this.root, 14, 0, -15, 1.2);
    this.obstacles.push({ x: 14, z: -15, halfWidth: 3.2, halfDepth: 3.2 });
    this.garden(-9, 3, this.cyan); this.garden(10, -4, this.pink);
    this.garden(-12, -19, this.ice); this.garden(11, 16, this.cyan);
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? -1 : 1, x = side * (17 + i % 3 * 2), z = i === 2 ? 1 : 15 - i * 5;
      this.tree(this.root, x, 0, z, .8 + i % 3 * .2);
      this.obstacles.push({ x, z, halfWidth: .55, halfDepth: .55 });
    }
    // Low benches and luminous lamps give the world a human scale.
    for (const side of [-1, 1]) {
      this.mesh(this.root, new RoundedBoxGeometry(3, .4, 1, 3, .18), this.ceramic, side * 9, .65, side > 0 ? 15 : 8);
      for (const dz of [-.3, .3]) this.mesh(this.root, new THREE.BoxGeometry(2.3, .5, .12), this.stone, side * 9, .25, (side > 0 ? 15 : 8) + dz);
      this.obstacles.push({ x: side * 9, z: side > 0 ? 15 : 8, halfWidth: 1.5, halfDepth: .5 });
      for (let i = 0; i < 4; i++) {
        const x = side * 6, z = 4 - i * 6;
        this.mesh(this.root, new THREE.CylinderGeometry(.09, .15, 1.5, 6), this.ceramic, x, .75, z);
        this.mesh(this.root, new THREE.CylinderGeometry(.26, .32, .3, 12), this.stone, x, 1.55, z);
        this.mesh(this.root, new THREE.SphereGeometry(.19, 12, 8), this.ice, x, 1.68, z);
        this.ring(this.root, .27, x, 1.43, z, this.brass);
        this.obstacles.push({ x, z, halfWidth: .2, halfDepth: .2 });
      }
    }
    // A levitating orrery: a distinct landmark beside the main entrance.
    const orb = new THREE.Group(); orb.position.set(-20, 5, -31); this.root.add(orb);
    this.mesh(orb, new THREE.SphereGeometry(1.6, 24, 16), this.glass, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const orbit = this.ring(orb, 2.4 + i * .6, 0, 0, 0, i % 2 ? this.pink : this.cyan);
      orbit.rotation.set(i * .7, i * .8, .4); this.rotating.push(orbit);
    }
    this.mesh(this.root, new THREE.CylinderGeometry(3.5, 4.5, .6, 10), this.stone, -20, .3, -31);
    this.obstacles.push({ x: -20, z: -31, halfWidth: 4.5, halfDepth: 4.5 });
    this.island(-37, 17, -48, 5, true);
    this.island(55, 16, -52, 4.5, true);
    this.island(-20, 15, -65, 3, false);
    this.island(10, 20, 75, 7, true);
    this.island(34, 7, 0, 4, false);
    this.island(-32, 8, 12, 4, false);
    for (let i = 0; i < 8; i++) {
      const pulse = this.mesh(this.root, new THREE.SphereGeometry(.07, 6, 4), this.cyan, i % 2 ? 4.2 : -4.2, .2, 0);
      this.pulses.push(pulse);
    }
    scene.add(this.root);
  }
  update(time: number, delta: number): void {
    this.pulses.forEach((pulse, i) => pulse.position.z = 5 - ((time * 3 + i * 3) % 23));
    this.floating.forEach((island, i) => island.position.y = island.userData['baseY'] + Math.sin(time * .55 + i) * .35);
    this.rotating.forEach((orbit, i) => orbit.rotation.y += delta * (.15 + i * .08));
  }
  destroy(): void {
    disposeObject(this.root); this.root.removeFromParent();
  }
}
