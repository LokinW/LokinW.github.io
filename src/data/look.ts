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
    pageBg: '#030072',
    pageText: '',
    pageTextMuted: '',
    lightAngle: -87,
    ambient: 0.14,
    intro: 'resolve',
    introDuration: 6,
    coarseToFine: true,
  },
  grain: GRAIN_PRESETS.none!.settings,
  display: DISPLAY_PRESETS.phosphor!.settings,
};
