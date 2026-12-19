import { WorldTheme } from '../../../shared/world/world-theme.model';

export const GELLY_WORLD_THEME: WorldTheme = {
  id: 'gelly',
  worldId: 'gelly',
  clearColor: 0x7A5CFF,           // Mid-sky violet — sky dome covers it
  fogColor: 0xb28bdb,
  fogDensity: .006,
  sky: { top: 0x332e97, middle: 0x7365df, bottom: 0xff9ddd, haze: 0xd59ae2,
    panorama: '/assets/worlds/jelly-sky-v1.jpg', center: .522, horizon: .145,
    scale: [.49, 1.52], planet: [.368, .49, .18] },
  ambientLight:  { color: 0xeadbff, intensity: .25 },
  hemisphereLight: { skyColor: 0xc8d9ff, groundColor: 0x786098, intensity: .74 },
  directionalLight: { color: 0xffecd2, intensity: 2.3, position: [24, 35, 18] },
  rimLight: { color: 0xffa6d4, intensity: 1.65 },
  accentLights: [
    // Portal accent lights positioned at building locations — Art Bible colors
    { color: 0x57FF8A, intensity: 5.5, distance: 120, position: [-20, 14, -12] },
    { color: 0xFF6BFF, intensity: 5.5, distance: 120, position: [ 20, 14, -12] },
    { color: 0xFFD65C, intensity: 5.0, distance: 110, position: [  0, 20, -35] },
  ],
  ground: {
    color: 0x34365f,              // Cool ground keeps the colored paths and gardens distinct
    roughness: 0.75,
    emissive: 0x252844,
    emissiveIntensity: 0.04,
    size: 200,
    gridDivisions: 40,
    gridColor1: 0x5856a8,
    gridColor2: 0x34365f,
  },
  spawnRingColor: 0xFF6BFF,
};
