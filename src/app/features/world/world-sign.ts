import * as THREE from 'three';

/** Localized lettering stays in perspective on the facade at any camera angle. */
export function createWorldSign(text: string, width: number, height: number, ink: string): THREE.Mesh {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  const redraw = (translate: (value: string) => string, rtl = false) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.font = '900 98px Arial, sans-serif';
    const original = text.replace(/\s+/g, ' ').trim();
    const localized = translate(original);
    const lines = localized === original ? text.split('\n') : [localized];
    lines.forEach((line, i) => ctx.fillText(line, 384, lines.length === 1 ? 128 : 74 + i * 108, 710));
    texture.needsUpdate = true;
  };
  sign.userData['localize'] = redraw;
  redraw(value => value);
  return sign;
}
