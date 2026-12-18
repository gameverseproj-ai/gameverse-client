import { WorldTheme } from '../../../shared/world/world-theme.model';

export const NEON_WORLD_THEME: WorldTheme = {
  id: 'neon', worldId: 'neon-city', clearColor: 0x101c35,
  fogColor: 0x24395b, fogDensity: .0045,
  sky: { top: 0x0f0b47, middle: 0x203faa, bottom: 0x4489df, haze: 0x4569a0,
    panorama: '/assets/worlds/neon-sky-v1.jpg', center: .56, horizon: .055 },
  rimLight: { color: 0x699cff, intensity: 1.8 },
  ambientLight: { color: 0xc4d8ff, intensity: .28 },
  hemisphereLight: { skyColor: 0x9bd8ff, groundColor: 0x252a51, intensity: .85 },
  directionalLight: { color: 0xffeed7, intensity: 2.8, position: [15, 35, 18] },
  accentLights: [
    { color: 0x31eaff, intensity: 12, distance: 32, position: [-8, 6, -10] },
    { color: 0xeb40ff, intensity: 12, distance: 32, position: [8, 6, -20] },
  ],
  ground: { color: 0x14283f, roughness: .55, size: 200, gridDivisions: 50,
    gridColor1: 0x308b9c, gridColor2: 0x3d536e, gridOpacity: .035 },
  spawnRingColor: 0x49efff,
};
