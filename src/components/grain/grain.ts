/**
 * Page grain: a fixed, click-through layer drawn from small generated
 * textures (canvas) or CSS patterns. No WebGL, no per-frame redraws: the
 * animated types just jump the texture offset a few times per second.
 */
import { resolveColor } from '../three/dither/settings';

export const GRAIN_TYPES = ['none', 'film', 'paper', 'dots', 'scanlines', 'dither', 'stipple'] as const;
export type GrainType = (typeof GRAIN_TYPES)[number];

export const BLENDS = ['normal', 'overlay', 'soft-light', 'screen', 'multiply', 'difference', 'color-dodge'] as const;
export type Blend = (typeof BLENDS)[number];

export interface GrainSettings {
  type: GrainType;
  /** Layer opacity, 0–1. */
  opacity: number;
  /** Size of one grain / pixel / dot pitch multiplier. */
  scale: number;
  /** Frames per second for animated grain; 0 = static. */
  speed: number;
  /** Noise contrast (film, paper). */
  contrast: number;
  /** Amount of marks (dots, stipple, dither). */
  density: number;
  /** Vignette strength, 0–1. */
  vignette: number;
  /** false: grain strongest at the edges. true: strongest in the centre, fading out. */
  vignetteReverse: boolean;
  blend: Blend;
  /** Mark colour: hex or a theme token like '--color-text'. */
  color: string;
  /** Over everything, or under the content (only shows where sections are transparent). */
  layer: 'over' | 'under';
}

const base: GrainSettings = {
  type: 'none', opacity: 0.15, scale: 1, speed: 0, contrast: 1, density: 0.35, vignette: 0, vignetteReverse: false,
  blend: 'normal', color: '--color-text', layer: 'over',
};

export const GRAIN_PRESETS: Record<string, { label: string; note: string; settings: GrainSettings }> = {
  none: { label: 'None', note: 'No texture', settings: { ...base } },
  film: {
    label: 'Film', note: 'Fine animated luminance noise',
    settings: { ...base, type: 'film', opacity: 0.16, speed: 14, contrast: 1, blend: 'overlay' },
  },
  paper: {
    label: 'Paper', note: 'Static, soft clumpy grain like uncoated stock',
    settings: { ...base, type: 'paper', opacity: 0.28, scale: 1, contrast: 1.2, blend: 'soft-light' },
  },
  dots: {
    label: 'Dot screen', note: 'Fine regular dot grid (Cloudflare hero)',
    settings: { ...base, type: 'dots', opacity: 0.14, scale: 1, density: 0.3, color: '--color-text', vignette: 0.7, vignetteReverse: true },
  },
  scanlines: {
    label: 'Scanlines', note: 'Thin horizontal lines, slowly drifting',
    settings: { ...base, type: 'scanlines', opacity: 0.08, scale: 1, speed: 8, density: 0.34, color: '--color-text' },
  },
  dither: {
    label: 'Dither vignette', note: 'Ordered-dither darkening towards the edges',
    settings: { ...base, type: 'dither', opacity: 1, scale: 3, density: 0, vignette: 0.75, color: '--color-bg' },
  },
  stipple: {
    label: 'Stipple', note: 'Sparse coloured specks',
    settings: { ...base, type: 'stipple', opacity: 0.55, scale: 1, density: 0.18, color: '--color-accent', speed: 0 },
  },
};

export const GRAIN_STORAGE_KEY = 'page-grain-settings-v1';

// ---------------------------------------------------------------------------

const rand = (() => {
  let s = 1234567;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();

function tile(size: number, draw: (img: ImageData) => void): string {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  draw(img);
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

function rgb(color: string): [number, number, number] {
  const c = document.createElement('canvas').getContext('2d')!;
  c.fillStyle = '#000';
  c.fillStyle = color;
  const v = String(c.fillStyle);
  if (v.startsWith('#')) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number];
  const m = v.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
  return [m[0]!, m[1]!, m[2]!];
}

const bayer8 = (() => {
  let n = 1;
  let mat = [[0]];
  while (n < 8) {
    const next: number[][] = Array.from({ length: n * 2 }, () => Array(n * 2).fill(0));
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = mat[y]![x]! * 4;
        next[y]![x] = v; next[y]![x + n] = v + 2; next[y + n]![x] = v + 3; next[y + n]![x + n] = v + 1;
      }
    mat = next; n *= 2;
  }
  return mat.map((row) => row.map((v) => (v + 0.5) / 64));
})();

/** Applies `s` to the layer element. Returns a cleanup function. */
export function renderGrain(el: HTMLElement, s: GrainSettings): () => void {
  const st = el.style;
  st.cssText = '';
  Object.assign(st, {
    position: 'fixed', inset: '0', pointerEvents: 'none',
    zIndex: s.layer === 'over' ? '1000' : '-1',
    opacity: String(s.opacity), mixBlendMode: s.blend,
  });
  if (s.type === 'none' || s.opacity <= 0) { st.display = 'none'; return () => {}; }

  const color = resolveColor(s.color);
  const [r, g, b] = rgb(color);
  const px = Math.max(1, s.scale);
  let timer: number | undefined;
  let cleanup = () => {};

  // Edge vignette as a mask (dither does its own).
  if (s.vignette > 0 && s.type !== 'dither') {
    const inner = Math.round(70 - s.vignette * 55);
    const faded = `rgb(0 0 0 / ${(1 - s.vignette).toFixed(3)})`;
    const mask = s.vignetteReverse
      ? `radial-gradient(ellipse at center, #000 ${inner}%, ${faded} 100%)`
      : `radial-gradient(ellipse at center, ${faded} ${inner}%, #000 100%)`;
    st.maskImage = mask;
    st.setProperty('-webkit-mask-image', mask);
  }

  const animate = (step: () => void) => {
    if (s.speed > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = window.setInterval(step, 1000 / Math.min(30, s.speed));
    }
  };
  const jitter = (size: number) => () => {
    st.backgroundPosition = `${Math.floor(rand() * size)}px ${Math.floor(rand() * size)}px`;
  };

  switch (s.type) {
    case 'film': {
      const size = 192;
      st.backgroundImage = `url(${tile(size, (img) => {
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.max(0, Math.min(255, 128 + (rand() - 0.5) * 255 * s.contrast));
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
        }
      })})`;
      st.backgroundSize = `${size * px}px`;
      st.imageRendering = px > 1 ? 'pixelated' : 'auto';
      animate(jitter(size * px));
      break;
    }
    case 'paper': {
      const size = 256;
      // Two octaves of value noise plus fine speckle.
      const grid = (n: number) => Array.from({ length: n * n }, rand);
      const g1 = grid(16), g2 = grid(48);
      const sample = (gr: number[], n: number, x: number, y: number) => {
        const fx = (x / size) * n, fy = (y / size) * n;
        const x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
        const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const a = gr[y0 * n + x0]!, b2 = gr[y0 * n + x1]!, c = gr[y1 * n + x0]!, d = gr[y1 * n + x1]!;
        return a + (b2 - a) * sx + (c - a) * sy + (a - b2 - c + d) * sx * sy;
      };
      st.backgroundImage = `url(${tile(size, (img) => {
        for (let y = 0; y < size; y++)
          for (let x = 0; x < size; x++) {
            const n = sample(g1, 16, x, y) * 0.45 + sample(g2, 48, x, y) * 0.35 + rand() * 0.2;
            const v = Math.max(0, Math.min(255, 128 + (n - 0.5) * 255 * s.contrast * 1.4));
            const i = (y * size + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
          }
      })})`;
      st.backgroundSize = `${size * px}px`;
      animate(jitter(size * px));
      break;
    }
    case 'dots': {
      const pitch = 4 * px;
      const radius = Math.max(0.4, s.density * pitch * 0.5);
      st.backgroundImage = `radial-gradient(circle at center, ${color} ${radius}px, transparent ${radius + 0.6}px)`;
      st.backgroundSize = `${pitch}px ${pitch}px`;
      break;
    }
    case 'scanlines': {
      const pitch = 3 * px;
      const line = Math.max(0.5, s.density * pitch);
      st.backgroundImage = `repeating-linear-gradient(to bottom, ${color} 0 ${line}px, transparent ${line}px ${pitch}px)`;
      let y = 0;
      animate(() => { y = (y + 1) % pitch; st.backgroundPosition = `0 ${y}px`; });
      break;
    }
    case 'stipple': {
      const size = 160;
      const p = s.density * 0.12;
      const make = () => tile(size, (img) => {
        for (let i = 0; i < img.data.length; i += 4) {
          const on = rand() < p;
          img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = on ? 255 : 0;
        }
      });
      st.backgroundImage = `url(${make()})`;
      st.backgroundSize = `${size * px}px`;
      st.imageRendering = 'pixelated';
      animate(jitter(size * px));
      break;
    }
    case 'dither': {
      // Viewport-sized, low-res: each texel is `px` CSS pixels.
      const draw = () => {
        const w = Math.ceil(innerWidth / px), h = Math.ceil(innerHeight / px);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d')!;
        const img = ctx.createImageData(w, h);
        const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const d = Math.hypot(x - cx, y - cy) / maxD;
            const edge = Math.max(0, Math.min(1, (d - (1 - s.vignette) * 0.9) / Math.max(0.05, s.vignette)));
            const t = s.vignetteReverse ? Math.max(0, Math.min(1, (1 - d / 0.75) * s.vignette * 1.6)) : edge;
            const dark = Math.min(1, s.density + t * t);
            const on = bayer8[y % 8]![x % 8]! < dark;
            const i = (y * w + x) * 4;
            img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = on ? 255 : 0;
          }
        ctx.putImageData(img, 0, 0);
        st.backgroundImage = `url(${c.toDataURL('image/png')})`;
      };
      st.backgroundSize = '100% 100%';
      st.imageRendering = 'pixelated';
      draw();
      let t: number | undefined;
      const onResize = () => { clearTimeout(t); t = window.setTimeout(draw, 150); };
      addEventListener('resize', onResize);
      cleanup = () => removeEventListener('resize', onResize);
      break;
    }
  }

  return () => { clearInterval(timer); cleanup(); };
}
