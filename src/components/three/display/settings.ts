/**
 * Display simulation applied behind the page text: the bust and the hero
 * background are drawn as light on a screen (glow, haze, glass
 * reflections, pixel structure, vignette).
 */
export const MASKS = ['none', 'aperture', 'slot', 'shadow', 'led'] as const;
export type Mask = (typeof MASKS)[number];

export interface DisplaySettings {
  enabled: boolean;
  /** Tight glow around bright marks. */
  bloom: number;
  /** Glow radius in CSS pixels. */
  bloomRadius: number;
  /** Brightness above which marks glow (0–1). */
  bloomThreshold: number;
  /** Wide, soft haze from bright areas (light scattering in the glass). */
  halation: number;
  /** Blacks are never black: the screen's own faint emission. */
  blackLift: number;
  /** Faint double image of bright marks on the front glass. */
  ghost: number;
  /** Ghost offset in CSS pixels (x, y). */
  ghostOffset: [number, number];
  /** Light from the content gathering along the edges, like curved glass. */
  edgeReflection: number;
  vignette: number;
  /** Pixel structure. */
  mask: Mask;
  maskStrength: number;
  maskScale: number;
  scanlines: number;
  /** Scanline period in CSS pixels. */
  scanlinePeriod: number;
  /** Colour fringing towards the edges. */
  aberration: number;
  /** Barrel distortion of the bust image (CRT tube). */
  curvature: number;
  flicker: number;
  /** A slow bright band rolling down the screen. */
  rollBar: number;
  noise: number;
  /** Tint of blacks and haze: hex or theme token. Empty = the bright mark colour. */
  glowTint: string;
}

const off: DisplaySettings = {
  enabled: false, bloom: 0, bloomRadius: 6, bloomThreshold: 0.35, halation: 0, blackLift: 0, ghost: 0,
  ghostOffset: [10, 14], edgeReflection: 0, vignette: 0, mask: 'none', maskStrength: 0, maskScale: 1,
  scanlines: 0, scanlinePeriod: 3, aberration: 0, curvature: 0, flicker: 0, rollBar: 0, noise: 0, glowTint: '',
};

export const DISPLAY_PRESETS: Record<string, { label: string; note: string; settings: DisplaySettings }> = {
  phosphor: {
    label: 'Phosphor', note: 'CRT glow and scanlines on flat glass',
    settings: {
      ...off, enabled: true, bloom: 0.55, bloomRadius: 5, bloomThreshold: 0.3, halation: 0.35, blackLift: 0.05,
      ghost: 0.18, edgeReflection: 0.45, vignette: 0.45, mask: 'aperture', maskStrength: 0.3, maskScale: 1,
      scanlines: 0.35, scanlinePeriod: 3, aberration: 0.35, flicker: 0.2, rollBar: 0.25, noise: 0.3,
    },
  },
  crt: {
    label: 'CRT tube', note: 'Curved glass, shadow mask, stronger lines',
    settings: {
      ...off, enabled: true, bloom: 0.65, bloomRadius: 6, bloomThreshold: 0.28, halation: 0.45, blackLift: 0.06,
      ghost: 0.2, edgeReflection: 0.6, vignette: 0.6, mask: 'shadow', maskStrength: 0.45, maskScale: 1,
      scanlines: 0.55, scanlinePeriod: 3, aberration: 0.5, curvature: 0.12, flicker: 0.3, rollBar: 0.4, noise: 0.4,
    },
  },
  lcd: {
    label: 'LCD panel', note: 'Fine subpixels, backlight bleed, clean glass',
    settings: {
      ...off, enabled: true, bloom: 0.3, bloomRadius: 4, bloomThreshold: 0.4, halation: 0.25, blackLift: 0.1,
      ghost: 0.1, edgeReflection: 0.3, vignette: 0.25, mask: 'aperture', maskStrength: 0.18, maskScale: 1,
      aberration: 0.1, noise: 0.1,
    },
  },
  led: {
    label: 'LED wall', note: 'Separate LEDs with dark gaps and strong bloom',
    settings: {
      ...off, enabled: true, bloom: 0.8, bloomRadius: 7, bloomThreshold: 0.25, halation: 0.5, blackLift: 0.02,
      ghost: 0.12, edgeReflection: 0.4, vignette: 0.35, mask: 'led', maskStrength: 0.75, maskScale: 2, noise: 0.15,
    },
  },
  off: { label: 'Off', note: 'No display simulation', settings: { ...off } },
};

export const DEFAULT_DISPLAY = 'phosphor';
export const DISPLAY_STORAGE_KEY = 'display-settings-v1';
