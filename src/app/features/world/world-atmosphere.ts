import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GamePortal, portalEntrance, portalFacing } from '../../shared/world/game-portal.model';
import { WorldObstacle } from '../../shared/world/world-obstacle.model';
import { WorldTheme } from '../../shared/world/world-theme.model';

/** The soft boxes are baked once. They give rounded objects highlights even in shadow. */
export function createReflections(renderer: THREE.WebGLRenderer, mobile: boolean): THREE.WebGLRenderTarget {
  const studio = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(studio, .06, .1, 100, { size: mobile ? 32 : 64 });
  } finally {
    generator.dispose();
    studio.dispose();
    studio.traverse(part => { if (part instanceof THREE.InstancedMesh) part.dispose(); });
  }
}

/** Angular projection keeps the painted horizon fixed to the world as the camera orbits. */
export function createSky(theme: WorldTheme): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const sky = theme.sky;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    defines: sky?.cloudSea ? { CLOUD_SEA: 1 } : {},
    uniforms: {
      landscape: { value: null }, loaded: { value: 0 },
      origin: { value: new THREE.Vector2(sky?.center ?? .5, sky?.horizon ?? 0) },
      coverage: { value: new THREE.Vector2(...(sky?.scale ?? [.5, 1.5])) },
      planet: { value: new THREE.Vector3(...(sky?.planet ?? [0, 0, 0])) },
      topColor: { value: new THREE.Color(sky?.top ?? theme.clearColor) },
      midColor: { value: new THREE.Color(sky?.middle ?? theme.clearColor) },
      horizonColor: { value: new THREE.Color(sky?.bottom ?? theme.fogColor) },
      haze: { value: new THREE.Color(sky?.haze ?? theme.fogColor) },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main(){
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 topColor, midColor, horizonColor, haze;
      uniform sampler2D landscape;
      uniform vec2 origin, coverage;
      uniform vec3 planet;
      uniform float loaded;
      void main(){
        vec3 d = normalize(vDirection);
        float angle = atan(d.x, -d.z);
        float elevation = asin(clamp(d.y, -1., 1.));
        vec3 col = mix(horizonColor, midColor, smoothstep(.0, .35, elevation));
        col = mix(col, topColor, smoothstep(.28, 1.1, elevation));
        // Ease into a mirrored return. At ±pi the two ends differ by exactly
        // two texture widths, regardless of elevation and framing.
        float bearing = cos(angle);
        float curve = angle * .318309886
          + (coverage.x - .318309886) * sin(angle) / (1. + 2.8 * (1. - bearing));
        vec2 uv = origin + vec2(curve, elevation * coverage.y);
        // Correct the local stretch of a 3:1 painting without bending the skyline.
        vec2 offset = uv - planet.xy;
        float dist = length(offset * vec2(3., 1.));
        #ifdef CLOUD_SEA
          float lens = 1. - smoothstep(.225, .52, dist);
        #else
          float lens = 1. - smoothstep(.13, .31, dist);
        #endif
        uv += lens * vec2(offset.x * planet.z, .34 * offset.x * sign(curve));
        float v = uv.y;
        float reverse = 1. - smoothstep(.2, .66, bearing);
        float weight = (1. - smoothstep(.96, 1.36, v)) * (1. - reverse * smoothstep(.31, .5, v));
        #ifdef CLOUD_SEA
          // Keep the cloud bank below the horizon and fade the outermost
          // texels before clamping so they cannot stretch into vertical bands.
          weight = (1. - smoothstep(.9, 1., v)) * smoothstep(0., .09, v);
          float mirroredDisc = 1. - smoothstep(.22, .39,
            length((vec2(1. - abs(mod(uv.x, 2.) - 1.), v) - planet.xy) * vec2(3., 1.)));
          weight *= 1. - reverse * mirroredDisc;
        #endif
        vec3 painted = texture2D(landscape, uv).rgb;
        col = mix(col, painted, loaded * weight);
        #ifdef CLOUD_SEA
          col = mix(haze, col, smoothstep(-.21, -.13, elevation));
        #else
          col = mix(haze, col, smoothstep(-.045, .018, elevation));
        #endif
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  if (sky) {
    const texture = new THREE.TextureLoader().load(sky.panorama, () => {
      material.uniforms['loaded'].value = 1;
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.MirroredRepeatWrapping;
    material.uniforms['landscape'].value = texture;
    material.addEventListener('dispose', () => texture.dispose());
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 40, 24), material);
  dome.name = 'Distant horizon';
  return dome;
}

/** Static contact and light-spill decals cost two draws even on devices without shadow maps. */
export function addGroundLighting(scene: THREE.Scene, obstacles: readonly WorldObstacle[], portals: GamePortal[]): void {
  const spots = [
    ...obstacles.map(o => ({ x: o.x, z: o.z, width: o.halfWidth * 3.1 + .8, depth: o.halfDepth * 3.1 + .8 })),
    ...portals.map(p => ({ x: p.position[0], z: p.position[2], width: p.scale[0] * 1.75, depth: p.scale[2] * 1.9 })),
  ];
  const shape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const transform = new THREE.Object3D();
  const layer = (count: number, glow: boolean) => {
    const material = new THREE.MeshBasicMaterial({
      color: glow ? 0xffffff : 0x120d30, transparent: true, opacity: glow ? .44 : .48,
      depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 decalUv;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n decalUv = uv;');
      shader.fragmentShader = 'varying vec2 decalUv;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float d = length(decalUv * 2. - 1.);
        diffuseColor.a *= 1. - smoothstep(.1, 1., d);`);
    };
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.name = glow ? 'Doorway pools of light' : 'Contact shadows';
    mesh.renderOrder = glow ? 2 : 1;
    scene.add(mesh);
    return mesh;
  };
  const shadows = layer(spots.length, false);
  spots.forEach((spot, index) => {
    transform.position.set(spot.x, .023, spot.z);
    transform.scale.set(spot.width, 1, spot.depth);
    transform.updateMatrix();
    shadows.setMatrixAt(index, transform.matrix);
  });
  const lights = layer(portals.length, true);
  portals.forEach((p, index) => {
    const normal = portalFacing(p);
    transform.position.copy(portalEntrance(p)).addScaledVector(normal, 1.65).setY(.16);
    transform.scale.set(5.7, 1, 6.8);
    transform.rotation.y = Math.atan2(normal.x, normal.z);
    transform.updateMatrix();
    lights.setMatrixAt(index, transform.matrix);
    lights.setColorAt(index, new THREE.Color(p.color));
  });
}
