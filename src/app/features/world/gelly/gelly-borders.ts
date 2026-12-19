import * as THREE from 'three';

/** Low, walk-through flower beds framing the paths and the edge of the spawn plaza. */
export function buildFlowerBorders(scene: THREE.Scene): void {
  const plants: THREE.Matrix4[] = [], gems: THREE.Matrix4[] = [];
  const colors: number[] = [], hues: number[] = [];
  const pose = new THREE.Object3D();
  function bud(x: number, y: number, z: number, w: number, h: number, tilt: number, color: number) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, w);
    pose.rotation.set(0, 0, tilt);
    pose.updateMatrix();
    plants.push(pose.matrix.clone());
    colors.push(color);
  }

  for (const side of [-1, 1]) {
    for (const [cx, cz, baseSize] of [[7.4, 6.9, 1.12], [8.3, 4.4, .93], [4.2, -.68, .72],
      [6.8, -9, .91], [13, -8, 1], [16, -13, .74], [2.3, -19, .95], [8, 15, .93]]) {
      const x = cx * side;
      const size = baseSize * (1 + .12 * side * Math.sin(cx * 2));
      const centerZ = cz + .48 * side * Math.cos(cx);
      const count = cz > 3 ? 44 : 27;
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996 + cx, r = Math.sqrt(i / count) * size;
        const px = x + Math.cos(a) * r * 1.83;
        const pz = centerZ + Math.sin(a) * r * 1.28;
        const w = (.21 + .15 * Math.sin(a * 3) ** 2) * size;
        bud(px, .24 + w * .5, pz, w, w * 1.84, Math.cos(a)*.88,
          [0x087e89, 0x164074, 0x1bb19d, 0x66c741, 0x236cbc][i % 5]);
        if (i % 5 !== 0) continue;
        const y = .26 + w * 2.25;
        for (let j = 0; j < 5; j++) {
          const t = j * Math.PI * .4;
          bud(px + .11*Math.sin(t), y + .092*Math.cos(t), pz, .083, .104, -t,
            [0xff70ba, 0xffedff, 0xff8e43][i % 3]);
        }
        bud(px, y, pz + .063, .082, .082, 0, 0xffcf35);
      }
      for (const i of [-1, 0, 1]) {
        const h = (i === 0 ? 2.56 : i === side ? 1.96 : 1.51) * size;
        pose.position.set(x + i * .56 * size, .17 + h / 2, centerZ - .19);
        pose.scale.set(.36 * size, h, .36 * size);
        pose.rotation.set(.06, .4 + i, -.34 * i);
        pose.updateMatrix();
        gems.push(pose.matrix.clone());
        hues.push(i === 0 ? 0x00caff : i === side ? 0x8a46ff : 0xff41eb);
      }
    }
  }
  const foliage = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7),
    new THREE.MeshStandardMaterial({ roughness: .32 }), plants.length);
  plants.forEach((matrix, i) => {
    foliage.setMatrixAt(i, matrix);
    foliage.setColorAt(i, new THREE.Color(colors[i]));
  });
  const prism = new THREE.LatheGeometry([new THREE.Vector2(0, -.5), new THREE.Vector2(.84, -.38),
    new THREE.Vector2(1, .27), new THREE.Vector2(0, .5)], 6).toNonIndexed();
  prism.computeVertexNormals();
  const crystals = new THREE.InstancedMesh(prism, new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 tint;
      varying float height, facet;
      void main(){
        tint = instanceColor;
        height = position.y + .5;
        facet = abs(normalize(normalMatrix * mat3(instanceMatrix) * normal).x);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float height, facet;
      void main(){
        float edge = smoothstep(.92,1.,facet) + exp(-90.*abs(height-.77));
        vec3 c = tint*(.17 + height*height*2. + facet*.56) + vec3(.53,.79,1.)*(edge + pow(height,8.));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), gems.length);
  gems.forEach((matrix, i) => {
    crystals.setMatrixAt(i, matrix);
    crystals.setColorAt(i, new THREE.Color(hues[i]));
  });
  scene.add(foliage, crystals);
}
