/**
 * The site's chosen look: palette, bust style and page grain.
 * Tuned in the style lab (preview builds) and baked in here.
 */
import { PRESETS, type DitherSettings } from '@/components/three/dither/settings';
import { GRAIN_PRESETS, type GrainSettings } from '@/components/grain/grain';
import { DISPLAY_PRESETS, type DisplaySettings } from '@/components/three/display/settings';

export type PaletteChoice = 'original' | 'variant-light' | 'variant-dark' | 'variant-auto';

export interface SiteLook {
  palette: PaletteChoice;
  bust: DitherSettings;
  grain: GrainSettings;
  display: DisplaySettings;
}

export const SITE_LOOK: SiteLook = {
  // Confirmed from the lab sync, 9 Dec 2026.
  palette: 'variant-dark',
  // Tuned in the lab, 9 Dec 2026: ASCII on deep blue.
  bust: {
    ...PRESETS.ascii!.settings,
    mode: 'ascii',
    cell: 4,
    gap: 0,
    contrast: 0.8,
    brightness: 0.06,
    gamma: 1,
    threshold: 0,
    matrix: 'bayer4',
    dotShape: 'circle',
    dotScale: 1,
    split: 0.45,
    splitSoftness: 0.12,
    charset: ' .:-=+*#%@',
    colors: ['#b7daff', '#006be8', '#030072', '--color-border-strong'],
    ornament: false,
    ornamentColor: '--color-action',
    ornamentScale: 12,
    ornamentOpacity: 0.85,
    ornamentFade: 0.55,
    // The navy is the hero card now; the page around it is black.
    pageBg: '',
    pageScreen: '#030072',
    pageText: '',
    pageTextMuted: '',
    lightAngle: -87,
    ambient: 0.14,
    intro: 'resolve',
    introDuration: 6,
    coarseToFine: true,
  },
  // Tuned in the lab, 9 Dec 2026 (from the lab sync).
  grain: {
    ...GRAIN_PRESETS.dots!.settings,
    type: 'dots', opacity: 0.34, scale: 1, speed: 0, contrast: 1, density: 0, vignette: 0.01,
    vignetteReverse: false, blend: 'normal', color: '--color-text', layer: 'under',
  },
  display: {
    ...DISPLAY_PRESETS.lcd!.settings,
    enabled: true, bloom: 1.31, bloomRadius: 4, bloomThreshold: 0.4, halation: 0.05, blackLift: 0.115,
    ghost: 0.1, ghostOffset: [10, 14], edgeReflection: 0, vignette: 0, mask: 'aperture', maskStrength: 0.18,
    maskScale: 1, scanlines: 0, scanlinePeriod: 3, aberration: 0, curvature: 0, flicker: 0, rollBar: 0,
    noise: 0.1, glowTint: '',
  },
};
