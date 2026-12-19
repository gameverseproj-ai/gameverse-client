import * as THREE from 'three';
import { portalEntrance, portalFacing } from '../../shared/world/game-portal.model';
import { GELLY_PORTALS } from './gelly/gelly-portals';
import { disposeObject } from './gelly/gelly-models';
import { NeonEnvironment } from './neon/neon-environment';
import { NEON_PORTALS } from './neon/neon-portals';
import { addGroundLighting } from './world-atmosphere';

describe('World scenery', () => {
  it('lights the approach side of every door and releases both instance buffers', () => {
    const scene = new THREE.Scene();
    const portals = [...GELLY_PORTALS, ...NEON_PORTALS];
    addGroundLighting(scene, [{ x: 3, z: 4, halfDepth: 1, halfWidth: 1 }], portals);
    const [shadows, lights] = scene.children as THREE.InstancedMesh[];
    expect(shadows.count).toBe(portals.length + 1);
    expect(lights.count).toBe(portals.length);
    const transform = new THREE.Matrix4();
    portals.forEach((portal, index) => {
      lights.getMatrixAt(index, transform);
      const relative = new THREE.Vector3().setFromMatrixPosition(transform).sub(portalEntrance(portal));
      expect(relative.y).toBeGreaterThan(0);
      expect(relative.setY(0).normalize().dot(portalFacing(portal))).toBeCloseTo(1);
    });
    const disposed = jasmine.createSpy();
    lights.addEventListener('dispose', disposed);
    shadows.addEventListener('dispose', disposed);
    disposeObject(scene);
    expect(disposed).toHaveBeenCalledTimes(2);
  });

  it('keeps both Neon promenades clear from spawn to the entrance', () => {
    const city = new NeonEnvironment();
    city.build(new THREE.Scene());
    const spawn = new THREE.Vector3(0, 0, 8);
    for (const portal of NEON_PORTALS) {
      const path = new THREE.Line3(spawn, portalEntrance(portal));
      for (const obstacle of city.obstacles) {
        const center = new THREE.Vector3(obstacle.x, 0, obstacle.z);
        const closest = path.closestPointToPoint(center, true, new THREE.Vector3());
        const clearance = Math.max(Math.abs(closest.x - center.x) - obstacle.halfWidth,
          Math.abs(closest.z - center.z) - obstacle.halfDepth);
        expect(clearance).withContext(portal.name).toBeGreaterThan(1);
      }
    }
    city.destroy();
  });
});
