/**
 * Settings for the stylised bust (dither / halftone / ASCII / mosaic / pixel).
 * Colours are either a hex value or a CSS custom property name such as
 * '--color-accent', resolved at runtime so the effect follows the theme.
 */
export const MODES = ['halftone', 'dither', 'ascii', 'mosaic', 'pixel'] as const;
export type Mode = (typeof MODES)[number];

export const MATRICES = ['bayer2', 'bayer4', 'bayer8', 'noise'] as const;
export type Matrix = (typeof MATRICES)[number];

export const DOT_SHAPES = ['circle', 'square', 'diamond'] as const;
export type DotShape = (typeof DOT_SHAPES)[number];

export const INTROS = ['converge', 'resolve', 'scan', 'none'] as const;
export type Intro = (typeof INTROS)[number];

export const TEXT_EASES = {
  expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
  quart: 'cubic-bezier(0.25, 1, 0.5, 1)',
  cubic: 'cubic-bezier(0.33, 1, 0.68, 1)',
  back: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;
export type TextEase = keyof typeof TEXT_EASES;

export const TEXT_DIRECTIONS = ['up', 'down', 'in', 'out'] as const;
export type TextDirection = (typeof TEXT_DIRECTIONS)[number];

export interface DitherSettings {
  mode: Mode;
  /** Cell size in CSS pixels. */
  cell: number;
  /** Gap between marks, 0–0.6 of a cell (LED / grid look). */
  gap: number;
  contrast: number;
  brightness: number;
  gamma: number;
  /** Shifts the on/off threshold for dither modes (-0.5 … 0.5). */
  threshold: number;
  matrix: Matrix;
  dotShape: DotShape;
  /** Scales halftone dots (1 = touching at full brightness). */
  dotScale: number;
  /** Brightness (0–1) where marks switch from the dim to the bright colour. */
  split: number;
  /** Width of the blend around the split (0 = hard edge). */
  splitSoftness: number;
  /** ASCII ramp, darkest first. */
  charset: string;
  /** Mark colours: primary, secondary, tertiary, quaternary (used by the ramp modes). */
  colors: [string, string, string, string];
  /** Repeating ornament behind the bust (chromostereopsis with a red/blue pair). */
  ornament: boolean;
  ornamentColor: string;
  ornamentScale: number;
  ornamentOpacity: number;
  /** 0 = ornament fills the screen, 1 = only a small area around the bust. */
  ornamentFade: number;
  /** Light direction around the bust in degrees (0 = from the right). */
  /** Page colour overrides (hex). Empty = follow the theme. */
  pageBg: string;
  pageText: string;
  pageTextMuted: string;
  /** The hero card / screen colour. Empty = follow --color-bg. */
  pageScreen: string;
  lightAngle: number;
  /** Seconds per full turn of the bust. */
  turnSeconds: number;
  /** Bust framing inside the hero card: offset as a fraction of half the card, and zoom. */
  bustX: number;
  bustY: number;
  bustZoom: number;
  /** Framing on portrait screens (phones): vertical offset and zoom; centred horizontally. */
  bustYPortrait: number;
  bustZoomPortrait: number;
  /** Hero text intro, timed against the bust intro. */
  textStart: number;      // 0–1: when in the bust intro the text starts
  textDuration: number;   // ms
  textEase: TextEase;
  textScale: number;      // start scale (grows to 1)
  textDistance: number;   // px travelled
  textDirection: TextDirection;
  textStagger: number;    // ms between name and role
  textBlur: number;       // start blur in px
  ambient: number;
  intro: Intro;
  introDuration: number;
  /** Grid steps from coarse to fine while the intro plays. */
  coarseToFine: boolean;
}

const base: DitherSettings = {
  mode: 'halftone',
  cell: 7,
  gap: 0,
  contrast: 1.4,
  brightness: 0.05,
  gamma: 1,
  threshold: 0,
  matrix: 'bayer4',
  dotShape: 'circle',
  dotScale: 1,
  split: 0.45,
  splitSoftness: 0.12,
  charset: ' .:-=+*#%@',
  colors: ['--color-action', '--color-accent', '--color-text', '--color-border-strong'],
  ornament: false,
  ornamentColor: '--color-action',
  ornamentScale: 12,
  ornamentOpacity: 0.85,
  ornamentFade: 0.55,
  pageBg: '',
  pageText: '',
  pageTextMuted: '',
  pageScreen: '',
  lightAngle: 20,
  turnSeconds: 90,
  bustX: 0.3,
  bustY: -0.55,
  bustZoom: 2,
  bustYPortrait: 0.12,
  bustZoomPortrait: 1.05,
  textStart: 0.78,
  textDuration: 400,
  textEase: 'expo',
  textScale: 0.94,
  textDistance: 14,
  textDirection: 'up',
  textStagger: 70,
  textBlur: 0,
  ambient: 0.12,
  intro: 'converge',
  introDuration: 2.8,
  coarseToFine: true,
};

export const PRESETS: Record<string, { label: string; note: string; settings: DitherSettings }> = {
  halftone: {
    label: 'Halftone',
    note: 'Cloudflare-style dot grid, one colour',
    settings: { ...base, mode: 'halftone', cell: 7, dotScale: 1.2, contrast: 1.7, brightness: 0.12, colors: ['--color-action', '--color-accent', '--color-text', '--color-border-strong'] },
  },
  dither: {
    label: '1-bit dither',
    note: 'Ordered dither in red over a blue ornament (chromostereopsis)',
    settings: {
      ...base, mode: 'dither', cell: 3, contrast: 1.6, brightness: 0.02, matrix: 'bayer4',
      colors: ['--color-accent', '--color-action', '--color-text', '--color-border-strong'],
      ornament: true, ornamentColor: '--color-action', ornamentScale: 16, ornamentFade: 0.8, intro: 'resolve',
    },
  },
  ascii: {
    label: 'ASCII',
    note: 'Character ramp in a monospace face',
    settings: {
      ...base, mode: 'ascii', cell: 11, contrast: 1.5, brightness: 0.08,
      colors: ['--color-text', '--color-text-muted', '--color-accent', '--color-border-strong'], intro: 'resolve',
    },
  },
  mosaic: {
    label: 'Glyph mosaic',
    note: 'Dots, crosses, rings and squares in a colour ramp',
    settings: {
      ...base, mode: 'mosaic', cell: 9, contrast: 1.5, brightness: 0.06,
      colors: ['--color-action', '--color-accent', '--color-text', '--color-border-strong'], intro: 'converge',
    },
  },
  pixel: {
    label: 'Pixel posterize',
    note: 'Chunky pixels, three tones with dithered steps',
    settings: {
      ...base, mode: 'pixel', cell: 5, matrix: 'bayer2', contrast: 1.3,
      colors: ['--color-action', '--color-accent', '--color-text', '--color-border-strong'], intro: 'scan',
    },
  },
};

/**
 * Settings that belong to the page, not to a style: switching style presets
 * keeps these as they are.
 */
export const KEEP_ON_PRESET = [
  'pageBg', 'pageText', 'pageTextMuted', 'pageScreen', 'turnSeconds', 'bustX', 'bustY', 'bustZoom',
  'bustYPortrait', 'bustZoomPortrait',
  'textStart', 'textDuration', 'textEase', 'textScale', 'textDistance', 'textDirection', 'textStagger', 'textBlur',
] as const satisfies readonly (keyof DitherSettings)[];

export function applyPreset(current: DitherSettings, preset: DitherSettings): DitherSettings {
  const next = { ...preset };
  for (const k of KEEP_ON_PRESET) (next as any)[k] = current[k];
  return next;
}

/** Older saved settings had the navy as page background; it's now the card's colour. */
export function migrate(saved: Partial<DitherSettings>): Partial<DitherSettings> {
  if (saved && !('pageScreen' in saved) && saved.pageBg) return { ...saved, pageScreen: saved.pageBg, pageBg: '' };
  return saved;
}

export const DEFAULT_PRESET = 'halftone';
export const STORAGE_KEY = 'bust-dither-settings-v1';

/** The theme colours offered in the panel's colour menus. */
export const THEME_COLORS = [
  '--color-action',
  '--color-accent',
  '--color-text',
  '--color-text-muted',
  '--color-text-subtle',
  '--color-border-strong',
  '--color-text-highlight',
] as const;

/** Page colour overrides, written as inline custom properties on <html>. */
export const PAGE_COLOR_VARS = {
  pageBg: '--color-bg',
  pageScreen: '--color-screen',
  pageText: '--color-text',
  pageTextMuted: '--color-text-muted',
} as const;

export function applyPageColors(s: Pick<DitherSettings, keyof typeof PAGE_COLOR_VARS>) {
  const root = document.documentElement;
  for (const [key, cssVar] of Object.entries(PAGE_COLOR_VARS)) {
    const value = s[key as keyof typeof PAGE_COLOR_VARS];
    if (value) root.style.setProperty(cssVar, value);
    else root.style.removeProperty(cssVar);
  }
}

export function resolveColor(value: string): string {
  if (!value.startsWith('--')) return value;
  const v = getComputedStyle(document.documentElement).getPropertyValue(value).trim();
  return v || '#ffffff';
}
