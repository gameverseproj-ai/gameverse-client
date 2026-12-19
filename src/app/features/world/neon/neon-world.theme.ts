import { WorldTheme } from '../../../shared/world/world-theme.model';

export const NEON_WORLD_THEME: WorldTheme = {
  id: 'neon', worldId: 'neon-city', clearColor: 0x101c35,
  fogColor: 0x3653a1, fogDensity: .009,
  sky: { top: 0x0f0b47, middle: 0x071352, bottom: 0x4489df, haze: 0x9775ee,
    cloudSea: true, panorama: '/assets/worlds/neon-gardens-v2.jpg', center: .514, horizon: .392,
    scale: [.67, 1.96], planet: [.745, .72, .61] },
  rimLight: { color: 0xff40d9, intensity: 3.4 },
  ambientLight: { color: 0xc4d8ff, intensity: .28 },
  hemisphereLight: { skyColor: 0x9bd8ff, groundColor: 0x7154d6, intensity: 1.18 },
  directionalLight: { color: 0xfff2e3, intensity: 2.95, position: [22, 25, 18] },
  accentLights: [
    { color: 0x09edff, intensity: 16, distance: 12, position: [3, 2, 7] },
    { color: 0xff24b8, intensity: 14, distance: 12, position: [-3, 1, 8] },
  ],
  ground: { color: 0x14283f, roughness: .55, size: 200, gridDivisions: 50,
    gridColor1: 0x308b9c, gridColor2: 0x3d536e, gridOpacity: .035 },
  spawnRingColor: 0x49efff,
};
