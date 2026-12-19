import * as THREE from 'three';
import { GellyCameraController } from './gelly-camera.controller';
import { GellyPlayerController } from './gelly-player.controller';
import { GellyHeroRenderer } from './gelly/gelly-hero.renderer';
import { NeonHeroRenderer } from './neon/neon-hero.renderer';

describe('Behind camera', () => {
  for (const Hero of [NeonHeroRenderer, GellyHeroRenderer]) {
    it('stays behind ' + Hero.name + ' during steering, reversals and stops', () => {
      const hero = new Hero();
      const player = new GellyPlayerController(new THREE.Scene(), hero);
      const camera = new GellyCameraController(16 / 9);
      camera.init(player.position, player.heading, player.eyes);
      const direction = new THREE.Vector3();
      const body = hero.mesh.children[0];
      const step = (x: number, z: number, dt: number) => {
        player.update(dt, {x, z});
        camera.update(player.position, player.heading, player.eyes, dt);
        return direction.subVectors(player.position, camera.camera.position).setY(0).normalize();
      };
      step(0, 0, 1/60);
      expect(body.getWorldDirection(new THREE.Vector3()).dot(direction)).toBeLessThan(0);
      for (const [x, z, dt] of [[1, 0, 1/30], [0, 0, 1/30], [-1, -1, .1], [1, -1, 1/60], [0, 0, 1/30]]) {
        for (let frame = 0; frame < 90; frame++) {
          const forward = step(x, z, dt);
          expect(forward.x).toBeCloseTo(Math.sin(player.heading), 6);
          expect(forward.z).toBeCloseTo(Math.cos(player.heading), 6);
        }
        expect(body.getWorldDirection(new THREE.Vector3()).setY(0).normalize().dot(direction)).toBeGreaterThan(.999);
      }
      player.destroy();
    });
  }

  it('allows a held side view, recenters on release and clears the offset on reinitialization', () => {
    const camera = new GellyCameraController(.5);
    const origin = new THREE.Vector3();
    camera.init(origin);
    camera.orbit(500, 0);
    for (let i = 0; i < 60; i++) camera.update(origin, Math.PI, origin, 1/60);
    expect(Math.abs(camera.camera.position.x)).toBeGreaterThan(8);
    camera.endOrbit();
    for (let i = 0; i < 60; i++) camera.update(origin, Math.PI, origin, 1/60);
    expect(camera.camera.position.x).toBeCloseTo(0);
    expect(camera.camera.position.z).toBeCloseTo(8.5);
    camera.orbit(500, 0);
    camera.init(origin);
    expect(camera.camera.position.x).toBeCloseTo(0);
  });
});
