export interface WorldThemeLight {
  readonly color: number;
  readonly intensity: number;
}

export interface WorldThemeAccentLight {
  readonly color: number;
  readonly intensity: number;
  readonly distance: number;
  readonly position: [number, number, number];
}

export interface WorldThemeGround {
  readonly color: number;
  readonly roughness: number;
  readonly emissive?: number;
  readonly emissiveIntensity?: number;
  readonly size: number;
  readonly gridDivisions: number;
  readonly gridOpacity?: number;
  readonly gridColor1: number;
  readonly gridColor2: number;
}

export interface WorldThemeHemisphereLight {
  readonly skyColor: number;
  readonly groundColor: number;
  readonly intensity: number;
}

export interface WorldTheme {
  readonly id: string;
  readonly worldId: string;
  readonly sky?: {
    cloudSea?: boolean;
    top: number; middle: number; bottom: number; haze: number;
    panorama: string;
    /** Texture coordinates of the forward bearing and the geometric horizon. */
    center: number; horizon: number;
    /** Horizontal and vertical texture coverage per radian around the spawn view. */
    scale: [number, number];
    /** Disc centre in texture space and horizontal lens correction. */
    planet: [number, number, number];
  };
  readonly rimLight?: WorldThemeLight;
  readonly clearColor: number;
  readonly fogColor: number;
  readonly fogDensity: number;
  readonly ambientLight: WorldThemeLight;
  readonly hemisphereLight?: WorldThemeHemisphereLight;
  readonly directionalLight: WorldThemeLight & { readonly position: [number, number, number] };
  readonly accentLights: readonly WorldThemeAccentLight[];
  readonly ground: WorldThemeGround;
  readonly spawnRingColor: number;
}
