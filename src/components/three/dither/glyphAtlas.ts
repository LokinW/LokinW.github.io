import * as THREE from 'three';

/** Renders the ASCII ramp into a one-row texture (white glyphs on black). */
export function createGlyphAtlas(charset: string, size = 64): THREE.CanvasTexture {
  const chars = [...charset];
  const canvas = document.createElement('canvas');
  canvas.width = size * chars.length;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(size * 0.82)}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
  chars.forEach((c, i) => ctx.fillText(c, i * size + size / 2, size * 0.54));
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = true;
  return tex;
}
