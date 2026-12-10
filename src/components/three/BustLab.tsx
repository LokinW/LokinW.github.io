import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import BustScene, { hasWebGL } from './BustScene';
import {
  applyPageColors, applyPreset as presetWithPage, migrate, TEXT_DIRECTIONS, TEXT_EASES,
  DEFAULT_PRESET, DOT_SHAPES, INTROS, MATRICES, MODES, PRESETS, STORAGE_KEY, THEME_COLORS, resolveColor,
  type DitherSettings,
} from './dither/settings';
import { BLENDS, GRAIN_PRESETS, GRAIN_STORAGE_KEY, GRAIN_TYPES, type GrainSettings } from '../grain/grain';
import { SITE_LOOK } from '@/data/look';
import { DISPLAY_PRESETS, DISPLAY_STORAGE_KEY, MASKS, type DisplaySettings } from './display/settings';

declare global {
  interface Window { claude?: { use: (name: string) => Promise<any> } }
}

/**
 * The bust plus, when `lab` is on, a panel to switch styles and fine-tune
 * them. Without `lab` it renders the default preset and nothing else.
 */
export default function BustLab({ lab = false }: { lab?: boolean }) {
  const [settings, setSettings] = useState<DitherSettings>(() => (lab ? load() : SITE_LOOK.bust));
  const [grain, setGrain] = useState<GrainSettings>(() => (lab ? loadGrain() : SITE_LOOK.grain));
  const [display, setDisplay] = useState<DisplaySettings>(() => (lab ? loadDisplay() : SITE_LOOK.display));
  const [replay, setReplay] = useState(0);
  const sync = useLabSync(lab, settings, grain, display);

  useEffect(() => {
    if (!lab) return;
    try { localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(display)); } catch {}
  }, [lab, display]);

  useEffect(() => {
    if (!lab) return;
    try { localStorage.setItem(GRAIN_STORAGE_KEY, JSON.stringify(grain)); } catch {}
    dispatchEvent(new CustomEvent('look:grain', { detail: grain }));
  }, [lab, grain]);

  useEffect(() => applyPageColors(settings), [settings.pageBg, settings.pageText, settings.pageTextMuted, settings.pageScreen]);

  // Hero text intro, timed against the bust intro.
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const textTimer = useRef<number | undefined>(undefined);
  const onIntroStart = useCallback(() => {
    clearTimeout(textTimer.current);
    hideHeroText();
    const s = settingsRef.current;
    const instant = s.intro === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = instant ? 0 : s.introDuration * 1000 * s.textStart;
    textTimer.current = window.setTimeout(() => playHeroText(s, instant), delay);
  }, []);
  // Without WebGL there is no bust intro: show the text straight away.
  useEffect(() => {
    if (!hasWebGL()) playHeroText(settingsRef.current, true);
    return () => clearTimeout(textTimer.current);
  }, []);

  useEffect(() => {
    if (!lab) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
  }, [lab, settings]);

  return (
    <>
      <BustScene settings={settings} display={display} replay={replay} onIntroStart={onIntroStart} />
      {lab && createPortal(
        <Panel
          settings={settings} onChange={setSettings} onReplay={() => setReplay((n) => n + 1)}
          grain={grain} onGrainChange={setGrain} sync={sync}
          display={display} onDisplayChange={setDisplay}
        />,
        // Rendered at the top level: inside the hero card it would be
        // clipped by the card and covered by the site header.
        document.body,
      )}
    </>
  );
}

// --- Hero text -------------------------------------------------------------

const heroScreen = () => document.querySelector<HTMLElement>('.hero__screen');
const heroTexts = () => [...document.querySelectorAll<HTMLElement>('[data-hero-text]')];

function hideHeroText() {
  heroTexts().forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
  heroScreen()?.setAttribute('data-intro-pending', '');
}

/** Fade in from transparent while growing slightly and moving into place. */
function playHeroText(s: DitherSettings, instant = false) {
  const els = heroTexts();
  heroScreen()?.removeAttribute('data-intro-pending');
  if (instant) return;
  els.forEach((el, i) => {
    const d = s.textDistance;
    const [dx, dy] =
      s.textDirection === 'up' ? [0, d]
      : s.textDirection === 'down' ? [0, -d]
      : s.textDirection === 'in' ? [i === 0 ? -d : d, 0]
      : [i === 0 ? d : -d, 0];
    el.animate(
      [
        { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(${s.textScale})`, filter: `blur(${s.textBlur}px)` },
        { opacity: 1, transform: 'none', filter: 'blur(0px)' },
      ],
      { duration: s.textDuration, delay: i * s.textStagger, easing: TEXT_EASES[s.textEase], fill: 'backwards' },
    );
  });
}

function loadDisplay(): DisplaySettings {
  try {
    const saved = JSON.parse(localStorage.getItem(DISPLAY_STORAGE_KEY) ?? 'null');
    return saved ? { ...SITE_LOOK.display, ...saved } : SITE_LOOK.display;
  } catch {
    return SITE_LOOK.display;
  }
}

function loadGrain(): GrainSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(GRAIN_STORAGE_KEY) ?? 'null');
    return saved ? { ...SITE_LOOK.grain, ...saved } : SITE_LOOK.grain;
  } catch {
    return SITE_LOOK.grain;
  }
}

type SyncState = 'off' | 'saving' | 'synced' | 'error';

/**
 * Saves the current look to the preview's database (when it runs as a
 * Claude artifact), so Claude can read it back and bake it into the site.
 */
function useLabSync(lab: boolean, settings: DitherSettings, grain: GrainSettings, display: DisplaySettings): SyncState {
  const [state, setState] = useState<SyncState>('off');
  const [db, setDb] = useState<any>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!lab || !window.claude?.use) return;
    let alive = true;
    window.claude.use('db').then((d) => alive && d && setDb(d)).catch(() => {});
    // Palette changes come from the corner switcher: re-sync on those too.
    const observer = new MutationObserver(() => setTick((n) => n + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette', 'data-theme'] });
    return () => { alive = false; observer.disconnect(); };
  }, [lab]);

  useEffect(() => {
    if (!db) return;
    setState('saving');
    const t = setTimeout(async () => {
      let palette = 'original';
      try { palette = localStorage.getItem('palette-preview') ?? 'original'; } catch {}
      try {
        await db.doc('lab/current').set({ bust: settings, grain, display, palette, savedAt: new Date().toISOString() });
        setState('synced');
      } catch {
        setState('error');
      }
    }, 900);
    return () => clearTimeout(t);
  }, [db, settings, grain, display, tick]);

  return state;
}

function load(): DitherSettings {
  const fallback = SITE_LOOK.bust;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return saved ? { ...fallback, ...migrate(saved) } : fallback;
  } catch {
    return fallback;
  }
}

const MODE_LABELS: Record<string, string> = {
  halftone: 'Halftone', dither: '1-bit dither', ascii: 'ASCII', mosaic: 'Glyph mosaic', pixel: 'Pixel posterize',
};
const INTRO_LABELS: Record<string, string> = { converge: 'Converge', resolve: 'Resolve', scan: 'Scan', none: 'None' };

function Panel({ settings: s, onChange, onReplay, grain: g, onGrainChange, sync, display: d, onDisplayChange }: {
  settings: DitherSettings;
  onChange: (s: DitherSettings) => void;
  onReplay: () => void;
  grain: GrainSettings;
  onGrainChange: (g: GrainSettings) => void;
  sync: SyncState;
  display: DisplaySettings;
  onDisplayChange: (d: DisplaySettings) => void;
}) {
  const setD = <K extends keyof DisplaySettings>(key: K, value: DisplaySettings[K]) => onDisplayChange({ ...d, [key]: value });
  const activeDisplay = Object.entries(DISPLAY_PRESETS).find(([, p]) => JSON.stringify(p.settings) === JSON.stringify(d))?.[0];
  const setG = <K extends keyof GrainSettings>(key: K, value: GrainSettings[K]) => onGrainChange({ ...g, [key]: value });
  const activeGrain = Object.entries(GRAIN_PRESETS).find(([, p]) => JSON.stringify(p.settings) === JSON.stringify(g))?.[0];
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof DitherSettings>(key: K, value: DitherSettings[K]) => onChange({ ...s, [key]: value });
  const setColor = (i: number, value: string) => {
    const colors = [...s.colors] as DitherSettings['colors'];
    colors[i] = value;
    onChange({ ...s, colors });
  };
  // Presets change the bust style, not page colours, framing or text intro.
  const applyPreset = (key: string) => {
    onChange(presetWithPage(s, PRESETS[key]!.settings));
    onReplay();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(s, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  const bustOnly = (x: DitherSettings) => JSON.stringify(presetWithPage(PRESETS[DEFAULT_PRESET]!.settings, x));
  const activePreset = Object.entries(PRESETS).find(([, p]) => bustOnly(p.settings) === bustOnly(s))?.[0];
  const colorNames = colorLabels(s.mode);

  return (
    <aside className="lab" data-open={open || undefined} aria-label="Bust style controls">
      <style>{css}</style>
      <button className="lab__toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide controls' : 'Bust style'}
      </button>
      {open && (
        <div className="lab__body">
          <Section title="Direction">
            <div className="lab__presets">
              {Object.entries(PRESETS).map(([key, p]) => (
                <button key={key} type="button" className="lab__preset" aria-pressed={activePreset === key} onClick={() => applyPreset(key)} title={p.note}>
                  {p.label}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Display">
            <div className="lab__presets">
              {Object.entries(DISPLAY_PRESETS).map(([key, p]) => (
                <button key={key} type="button" className="lab__preset" aria-pressed={activeDisplay === key} onClick={() => onDisplayChange({ ...p.settings })} title={p.note}>
                  {p.label}
                </button>
              ))}
            </div>
            {d.enabled && (
              <>
                <Sub title="Light" />
                <Slider label="Glow" value={d.bloom} min={0} max={2} step={0.01} onChange={(v) => setD('bloom', v)} />
                <Slider label="Glow radius" value={d.bloomRadius} min={1} max={20} step={0.5} unit="px" onChange={(v) => setD('bloomRadius', v)} />
                <Slider label="Glows above" value={d.bloomThreshold} min={0} max={0.9} step={0.01} onChange={(v) => setD('bloomThreshold', v)} />
                <Slider label="Haze" value={d.halation} min={0} max={1.5} step={0.01} onChange={(v) => setD('halation', v)} />
                <Slider label="Black glow" value={d.blackLift} min={0} max={0.4} step={0.005} onChange={(v) => setD('blackLift', v)} />
                <ColorRow label="Glow tint" value={d.glowTint || s.colors[0]} onChange={(v) => setD('glowTint', v)} />
                <Sub title="Glass" />
                <Slider label="Ghost image" value={d.ghost} min={0} max={0.6} step={0.01} onChange={(v) => setD('ghost', v)} />
                <Slider label="Ghost offset X" value={d.ghostOffset[0]} min={-40} max={40} step={1} unit="px" onChange={(v) => setD('ghostOffset', [v, d.ghostOffset[1]])} />
                <Slider label="Ghost offset Y" value={d.ghostOffset[1]} min={-40} max={40} step={1} unit="px" onChange={(v) => setD('ghostOffset', [d.ghostOffset[0], v])} />
                <Slider label="Edge light" value={d.edgeReflection} min={0} max={1.5} step={0.01} onChange={(v) => setD('edgeReflection', v)} />
                <Slider label="Vignette" value={d.vignette} min={0} max={1} step={0.01} onChange={(v) => setD('vignette', v)} />
                <Slider label="Colour fringe" value={d.aberration} min={0} max={2} step={0.01} onChange={(v) => setD('aberration', v)} />
                <Slider label="Curvature" value={d.curvature} min={0} max={0.4} step={0.005} onChange={(v) => setD('curvature', v)} />
                <Sub title="Pixels" />
                <Row label="Mask">
                  <Select value={d.mask} options={MASKS} labels={{ none: 'None', aperture: 'Aperture grille', slot: 'Slot mask', shadow: 'Shadow mask', led: 'LED' }} onChange={(v) => setD('mask', v)} />
                </Row>
                {d.mask !== 'none' && (
                  <>
                    <Slider label="Mask strength" value={d.maskStrength} min={0} max={1} step={0.01} onChange={(v) => setD('maskStrength', v)} />
                    <Slider label="Mask scale" value={d.maskScale} min={1} max={6} step={0.5} unit="×" onChange={(v) => setD('maskScale', v)} />
                  </>
                )}
                <Slider label="Scanlines" value={d.scanlines} min={0} max={1} step={0.01} onChange={(v) => setD('scanlines', v)} />
                <Slider label="Line spacing" value={d.scanlinePeriod} min={2} max={8} step={0.5} unit="px" onChange={(v) => setD('scanlinePeriod', v)} />
                <Sub title="Signal" />
                <Slider label="Flicker" value={d.flicker} min={0} max={1} step={0.01} onChange={(v) => setD('flicker', v)} />
                <Slider label="Rolling band" value={d.rollBar} min={0} max={1} step={0.01} onChange={(v) => setD('rollBar', v)} />
                <Slider label="Noise" value={d.noise} min={0} max={1} step={0.01} onChange={(v) => setD('noise', v)} />
              </>
            )}
          </Section>

          <Section title="Intro">
            <Row label="Style">
              <Select value={s.intro} options={INTROS} labels={INTRO_LABELS} onChange={(v) => { set('intro', v); onReplay(); }} />
            </Row>
            <Slider label="Duration" value={s.introDuration} min={0.6} max={6} step={0.1} unit="s" onChange={(v) => set('introDuration', v)} />
            <Check label="Coarse → fine grid" checked={s.coarseToFine} onChange={(v) => set('coarseToFine', v)} />
            <button type="button" className="lab__button lab__button--primary" onClick={onReplay}>Replay intro</button>
          </Section>

          <Section title="Text intro">
            <Slider label="Starts at" value={s.textStart} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)} %`} onChange={(v) => set('textStart', v)} />
            <Slider label="Duration" value={s.textDuration} min={100} max={1500} step={10} unit="ms" onChange={(v) => set('textDuration', v)} />
            <Row label="Easing">
              <Select value={s.textEase} options={Object.keys(TEXT_EASES) as (keyof typeof TEXT_EASES)[]} labels={{ expo: 'Expo out (strongest)', quart: 'Quart out', cubic: 'Cubic out', back: 'Back out (overshoot)' }} onChange={(v) => set('textEase', v)} />
            </Row>
            <Slider label="Start scale" value={s.textScale} min={0.7} max={1.1} step={0.005} onChange={(v) => set('textScale', v)} />
            <Slider label="Distance" value={s.textDistance} min={0} max={80} step={1} unit="px" onChange={(v) => set('textDistance', v)} />
            <Row label="Direction">
              <Select value={s.textDirection} options={TEXT_DIRECTIONS} labels={{ up: 'Up', down: 'Down', in: 'In from the sides', out: 'Out from the middle' }} onChange={(v) => set('textDirection', v)} />
            </Row>
            <Slider label="Stagger" value={s.textStagger} min={0} max={400} step={10} unit="ms" onChange={(v) => set('textStagger', v)} />
            <Slider label="Start blur" value={s.textBlur} min={0} max={16} step={0.5} unit="px" onChange={(v) => set('textBlur', v)} />
            <button type="button" className="lab__button lab__button--primary" onClick={onReplay}>Replay intro</button>
          </Section>

          <Section title="Bust">
            <Slider label="Turn time" value={s.turnSeconds} min={10} max={240} step={1} unit="s" onChange={(v) => set('turnSeconds', v)} />
            <Slider label="Position X" value={s.bustX} min={-1} max={1} step={0.01} onChange={(v) => set('bustX', v)} />
            <Slider label="Position Y" value={s.bustY} min={-1} max={1} step={0.01} onChange={(v) => set('bustY', v)} />
            <Slider label="Zoom" value={s.bustZoom} min={0.5} max={3} step={0.01} unit="×" onChange={(v) => set('bustZoom', v)} />
            <Slider label="Mobile Y" value={s.bustYPortrait} min={-1} max={1} step={0.01} onChange={(v) => set('bustYPortrait', v)} />
            <Slider label="Mobile zoom" value={s.bustZoomPortrait} min={0.4} max={2.5} step={0.01} unit="×" onChange={(v) => set('bustZoomPortrait', v)} />
          </Section>

          <Section title="Marks">
            <Row label="Mode">
              <Select value={s.mode} options={MODES} labels={MODE_LABELS} onChange={(v) => set('mode', v)} />
            </Row>
            <Slider label="Cell size" value={s.cell} min={2} max={24} step={1} unit="px" onChange={(v) => set('cell', v)} />
            {(s.mode === 'dither' || s.mode === 'pixel') && (
              <>
                <Row label="Matrix">
                  <Select value={s.matrix} options={MATRICES} onChange={(v) => set('matrix', v)} />
                </Row>
                <Slider label="Gap" value={s.gap} min={0} max={0.6} step={0.02} onChange={(v) => set('gap', v)} />
                <Slider label="Threshold" value={s.threshold} min={-0.5} max={0.5} step={0.01} onChange={(v) => set('threshold', v)} />
              </>
            )}
            {s.mode === 'halftone' && (
              <>
                <Row label="Shape">
                  <Select value={s.dotShape} options={DOT_SHAPES} onChange={(v) => set('dotShape', v)} />
                </Row>
                <Slider label="Dot scale" value={s.dotScale} min={0.4} max={1.6} step={0.01} onChange={(v) => set('dotScale', v)} />
              </>
            )}
            {s.mode === 'ascii' && (
              <Row label="Characters">
                <input className="lab__input" value={s.charset} onChange={(e) => e.target.value.length > 1 && set('charset', e.target.value)} spellCheck={false} />
              </Row>
            )}
          </Section>

          <Section title="Tone">
            <Slider label="Contrast" value={s.contrast} min={0.5} max={3} step={0.05} onChange={(v) => set('contrast', v)} />
            <Slider label="Brightness" value={s.brightness} min={-0.5} max={0.5} step={0.01} onChange={(v) => set('brightness', v)} />
            <Slider label="Gamma" value={s.gamma} min={0.4} max={2.5} step={0.05} onChange={(v) => set('gamma', v)} />
            <Slider label="Light angle" value={s.lightAngle} min={-180} max={180} step={1} unit="°" onChange={(v) => set('lightAngle', v)} />
            <Slider label="Ambient" value={s.ambient} min={0} max={1} step={0.01} onChange={(v) => set('ambient', v)} />
          </Section>

          <Section title="Colour">
            {(s.mode === 'ascii' || s.mode === 'halftone') && (
              <>
                <Slider label="Bright from" value={s.split} min={0} max={1} step={0.01} onChange={(v) => set('split', v)} />
                <Slider label="Blend" value={s.splitSoftness} min={0} max={0.5} step={0.01} onChange={(v) => set('splitSoftness', v)} />
              </>
            )}
            {colorNames.map((name, i) => (
              <ColorRow key={name} label={name} value={s.colors[i]!} onChange={(v) => setColor(i, v)} />
            ))}
          </Section>

          <Section title="Page">
            <PaletteRow />
            <PageColorRow label="Screen card" cssVar="--color-screen" value={s.pageScreen} onChange={(v) => set('pageScreen', v)} />
            <PageColorRow label="Background" cssVar="--color-bg" value={s.pageBg} onChange={(v) => set('pageBg', v)} />
            <PageColorRow label="Text" cssVar="--color-text" value={s.pageText} onChange={(v) => set('pageText', v)} />
            <PageColorRow label="Muted text" cssVar="--color-text-muted" value={s.pageTextMuted} onChange={(v) => set('pageTextMuted', v)} />
          </Section>

          <Section title="Grain">
            <div className="lab__presets">
              {Object.entries(GRAIN_PRESETS).map(([key, p]) => (
                <button key={key} type="button" className="lab__preset" aria-pressed={activeGrain === key} onClick={() => onGrainChange({ ...p.settings })} title={p.note}>
                  {p.label}
                </button>
              ))}
            </div>
            {g.type !== 'none' && (
              <>
                <Row label="Type">
                  <Select value={g.type} options={GRAIN_TYPES} labels={{ none: 'None', film: 'Film', paper: 'Paper', dots: 'Dot screen', scanlines: 'Scanlines', dither: 'Dither vignette', stipple: 'Stipple' }} onChange={(v) => setG('type', v)} />
                </Row>
                <Slider label="Opacity" value={g.opacity} min={0} max={1} step={0.01} onChange={(v) => setG('opacity', v)} />
                <Slider label="Scale" value={g.scale} min={1} max={8} step={0.5} unit="×" onChange={(v) => setG('scale', v)} />
                {(g.type === 'film' || g.type === 'paper') && (
                  <Slider label="Contrast" value={g.contrast} min={0.2} max={3} step={0.05} onChange={(v) => setG('contrast', v)} />
                )}
                {(g.type === 'dots' || g.type === 'scanlines' || g.type === 'dither' || g.type === 'stipple') && (
                  <Slider label={g.type === 'dither' ? 'Base dither' : 'Density'} value={g.density} min={0} max={1} step={0.01} onChange={(v) => setG('density', v)} />
                )}
                {(g.type === 'film' || g.type === 'paper' || g.type === 'scanlines' || g.type === 'stipple') && (
                  <Slider label="Animation" value={g.speed} min={0} max={30} step={1} unit="fps" onChange={(v) => setG('speed', v)} />
                )}
                <Slider label="Vignette" value={g.vignette} min={0} max={1} step={0.01} onChange={(v) => setG('vignette', v)} />
                {g.vignette > 0 && (
                  <Check label="Reverse (strongest in the centre)" checked={!!g.vignetteReverse} onChange={(v) => setG('vignetteReverse', v)} />
                )}
                <Row label="Blend">
                  <Select value={g.blend} options={BLENDS} onChange={(v) => setG('blend', v)} />
                </Row>
                {(g.type === 'dots' || g.type === 'scanlines' || g.type === 'dither' || g.type === 'stipple') && (
                  <ColorRow label="Colour" value={g.color} onChange={(v) => setG('color', v)} />
                )}
                <Row label="Layer">
                  <Select value={g.layer} options={['over', 'under'] as const} labels={{ over: 'Over everything', under: 'Under content' }} onChange={(v) => setG('layer', v)} />
                </Row>
              </>
            )}
          </Section>

          <Section title="Ornament">
            <Check label="Pattern behind the bust" checked={s.ornament} onChange={(v) => set('ornament', v)} />
            {s.ornament && (
              <>
                <ColorRow label="Colour" value={s.ornamentColor} onChange={(v) => set('ornamentColor', v)} />
                <Slider label="Tile size" value={s.ornamentScale} min={6} max={40} step={1} unit="cells" onChange={(v) => set('ornamentScale', v)} />
                <Slider label="Opacity" value={s.ornamentOpacity} min={0.1} max={1} step={0.01} onChange={(v) => set('ornamentOpacity', v)} />
                <Slider label="Edge fade" value={s.ornamentFade} min={0} max={1} step={0.01} onChange={(v) => set('ornamentFade', v)} />
              </>
            )}
          </Section>

          <p className="lab__sync" data-state={sync}>
            {sync === 'synced' ? 'Saved for Claude' : sync === 'saving' ? 'Saving…' : sync === 'error' ? 'Could not save for Claude' : 'Saved in this browser'}
          </p>
          <div className="lab__footer">
            <button type="button" className="lab__button" onClick={copy}>{copied ? 'Copied' : 'Copy settings'}</button>
            <button type="button" className="lab__button" onClick={() => applyPreset(DEFAULT_PRESET)}>Reset</button>
          </div>
        </div>
      )}
    </aside>
  );
}

function colorLabels(mode: DitherSettings['mode']): string[] {
  switch (mode) {
    case 'halftone': return ['Bright dots', 'Dim dots'];
    case 'dither': return ['Pixels'];
    case 'ascii': return ['Bright chars', 'Dim chars', 'Intro flicker'];
    case 'mosaic': return ['Ramp 3', 'Ramp 2', 'Ramp 4 (light)', 'Ramp 1 (dark)'];
    case 'pixel': return ['Mid tone', 'Shadow', 'Highlight'];
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="lab__section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function Sub({ title }: { title: string }) {
  return <p className="lab__sub">{title}</p>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="lab__row">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Slider({ label, value, min, max, step, unit = '', format, onChange }: {
  label: string; value: number; min: number; max: number; step: number; unit?: string;
  format?: (v: number) => string; onChange: (v: number) => void;
}) {
  const decimals = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  return (
    <label className="lab__row">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{format ? format(value) : `${value.toFixed(decimals)}${unit ? ` ${unit}` : ''}`}</output>
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="lab__check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function Select<T extends string>({ value, options, labels, onChange }: {
  value: T; options: readonly T[]; labels?: Record<string, string>; onChange: (v: T) => void;
}) {
  return (
    <select className="lab__input" value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => <option key={o} value={o}>{labels?.[o] ?? o}</option>)}
    </select>
  );
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const isToken = value.startsWith('--');
  const [hex, setHex] = useState(() => toHex(resolveColor(value)));
  useEffect(() => {
    const update = () => setHex(toHex(resolveColor(value)));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette', 'data-theme', 'style'] });
    return () => observer.disconnect();
  }, [value]);
  return (
    <label className="lab__row">
      <span>{label}</span>
      <select className="lab__input" value={isToken ? value : 'custom'} onChange={(e) => onChange(e.target.value === 'custom' ? hex : e.target.value)}>
        {THEME_COLORS.map((t) => <option key={t} value={t}>{t.replace('--color-', '')}</option>)}
        <option value="custom">custom</option>
      </select>
      <HexField label={label} value={hex} onCommit={onChange} />
    </label>
  );
}

/** The palette switch (same storage as the corner switcher it replaces in the lab). */
function PaletteRow() {
  const KEY = 'palette-preview';
  const [value, setValue] = useState(() => {
    try { return localStorage.getItem(KEY) ?? document.documentElement.dataset.defaultPalette ?? 'original'; } catch { return 'original'; }
  });
  const apply = (v: string) => {
    const d = document.documentElement.dataset;
    delete d.palette; delete d.theme;
    if (v !== 'original') {
      d.palette = 'variant';
      if (v !== 'variant-auto') d.theme = v === 'variant-dark' ? 'dark' : 'light';
    }
    try { localStorage.setItem(KEY, v); } catch {}
    setValue(v);
  };
  return (
    <Row label="Palette">
      <Select
        value={value}
        options={['original', 'variant-light', 'variant-dark', 'variant-auto'] as const}
        labels={{ original: 'Original', 'variant-light': 'Variante hell', 'variant-dark': 'Variante dunkel', 'variant-auto': 'Variante (System)' }}
        onChange={apply}
      />
    </Row>
  );
}

/** Theme value by default; a custom colour once picked. "Theme" clears it. */
function PageColorRow({ label, cssVar, value, onChange }: {
  label: string; cssVar: string; value: string; onChange: (v: string) => void;
}) {
  // What the theme alone would give, read with the override briefly removed.
  const themeValue = () => {
    const root = document.documentElement;
    const saved = root.style.getPropertyValue(cssVar);
    root.style.removeProperty(cssVar);
    const v = toHex(getComputedStyle(root).getPropertyValue(cssVar).trim());
    if (saved) root.style.setProperty(cssVar, saved);
    return v;
  };
  const [themeHex, setThemeHex] = useState(themeValue);
  useEffect(() => {
    const update = () => setThemeHex(themeValue());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette', 'data-theme'] });
    return () => observer.disconnect();
  }, []);
  return (
    <label className="lab__row">
      <span>{label}</span>
      <select className="lab__input" value={value ? 'custom' : 'theme'} onChange={(e) => onChange(e.target.value === 'theme' ? '' : themeHex)}>
        <option value="theme">theme</option>
        <option value="custom">custom</option>
      </select>
      <HexField label={label} value={value || themeHex} onCommit={onChange} />
    </label>
  );
}

/**
 * Hex text field plus swatch. Pasting applies at once; typing applies on
 * Enter or blur once the value parses. Escape reverts.
 */
function HexField({ label, value, onCommit }: { label: string; value: string; onCommit: (hex: string) => void }) {
  const [text, setText] = useState(value);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => { setText(value); setInvalid(false); }, [value]);
  const commit = (raw: string) => {
    const hex = parseColor(raw);
    if (!hex) { setInvalid(true); return; }
    setInvalid(false);
    setText(hex);
    if (hex !== value) onCommit(hex);
  };
  return (
    <span className="lab__color">
      <input
        className="lab__input lab__hex"
        value={text}
        spellCheck={false}
        autoComplete="off"
        aria-label={`${label} hex`}
        aria-invalid={invalid || undefined}
        onChange={(e) => { setText(e.target.value); const h = parseColor(e.target.value, true); if (h) { setInvalid(false); if (h !== value) onCommit(h); } }}
        onPaste={(e) => { e.preventDefault(); const t = e.clipboardData.getData('text'); setText(t.trim()); commit(t); }}
        onBlur={() => commit(text)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(text); }
          if (e.key === 'Escape') { setText(value); setInvalid(false); }
        }}
        onFocus={(e) => e.target.select()}
      />
      <input type="color" className="lab__swatch" value={value} onChange={(e) => onCommit(e.target.value)} aria-label={`${label} colour picker`} />
    </span>
  );
}

/**
 * '#ff2d5a', 'ff2d5a', '#f25', 'F25', 'rgb(255 45 90)', 'red' → '#ff2d5a'.
 * With `strict`, only full 6-digit hex counts (so typing "#ff" doesn't apply).
 */
function parseColor(input: string, strict = false): string | null {
  const s = input.trim().replace(/;$/, '').replace(/^["']|["']$/g, '');
  const hex = s.replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(hex)) return '#' + hex.toLowerCase();
  if (strict) return null;
  if (/^[0-9a-f]{3}$/i.test(hex)) return '#' + [...hex.toLowerCase()].map((c) => c + c).join('');
  if (!s) return null;
  // Anything else CSS understands (rgb(), hsl(), oklch(), names).
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe || !CSS.supports('color', s)) return null;
  probe.fillStyle = '#000';
  probe.fillStyle = s;
  const v = probe.fillStyle;
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
}

function toHex(color: string): string {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return '#ffffff';
  c.fillStyle = color;
  const v = c.fillStyle;
  return typeof v === 'string' && v.startsWith('#') ? v : '#ffffff';
}

const css = `
.lab {
  --lab-bg: #1b1c20; --lab-raised: #26282d; --lab-field: #121316; --lab-border: #34363d; --lab-border-strong: #4a4d56;
  --lab-text: #ececef; --lab-muted: #9b9ea8; --lab-accent: #4e9aff; --lab-on-accent: #0b0c0e;
  position: fixed; top: var(--space-4); right: var(--space-4); z-index: calc(var(--z-header) + 2);
  width: min(22.5rem, calc(100vw - 2 * var(--space-4)));
  max-height: calc(100svh - 2 * var(--space-4)); display: flex; flex-direction: column;
  border: 1px solid var(--lab-border); border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--lab-bg) 92%, transparent);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  color: var(--lab-text); font: 13px/1.4 var(--font-sans); box-shadow: 0 8px 32px rgb(0 0 0 / 0.25);
}
.lab:not([data-open]) { width: auto; }
.lab__toggle {
  padding: var(--space-2) var(--space-3); text-align: left; font-weight: 600; font-size: 13px;
  border-bottom: 1px solid transparent;
}
.lab[data-open] .lab__toggle { border-bottom-color: var(--lab-border); }
.lab__body { overflow-y: auto; padding: var(--space-2) var(--space-3) var(--space-3); display: flex; flex-direction: column; gap: var(--space-3); }
.lab__section { border: 0; padding: 0; margin: 0; display: flex; flex-direction: column; gap: var(--space-2); }
.lab__section legend {
  padding: 0 0 var(--space-1); font-size: 11px; font-weight: 600; color: var(--lab-muted);
}
.lab__presets { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-1); }
.lab__preset, .lab__button {
  padding: 6px 8px; border-radius: var(--radius-sm); border: 1px solid var(--lab-border);
  background: var(--lab-raised); color: var(--lab-text); font-size: 12px; text-align: center;
}
.lab__preset:hover, .lab__button:hover { border-color: var(--lab-border-strong); }
.lab__preset[aria-pressed='true'], .lab__button--primary {
  background: var(--lab-accent); border-color: var(--lab-accent); color: var(--lab-on-accent);
}
.lab__row { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr) auto; align-items: center; gap: var(--space-2); }
.lab__row > span { color: var(--lab-muted); }
.lab__row output { min-width: 3.2rem; text-align: right; font-variant-numeric: tabular-nums; color: var(--lab-muted); }
.lab__row input[type='range'] { width: 100%; accent-color: var(--lab-accent); }
.lab__row > .lab__input:only-of-type:last-child { grid-column: 2 / -1; }
.lab__input {
  width: 100%; min-width: 0; padding: 4px 6px; border-radius: var(--radius-sm); border: 1px solid var(--lab-border);
  background: var(--lab-field); color: var(--lab-text); font: inherit; font-size: 12px;
}
.lab__color { display: flex; align-items: center; gap: 4px; }
.lab__hex { width: 5.6rem; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.5px; }
.lab__hex[aria-invalid] { border-color: #ff6576; color: #ff8b93; }
.lab__swatch { width: 28px; height: 24px; padding: 0; border: 1px solid var(--lab-border); border-radius: var(--radius-sm); background: none; }
.lab__check { display: flex; align-items: center; gap: var(--space-2); color: var(--lab-muted); }
.lab__check input { accent-color: var(--lab-accent); }
.lab__sub { margin: var(--space-1) 0 0; font-size: 11px; color: var(--lab-muted); opacity: 0.8; border-top: 1px dashed var(--lab-border); padding-top: var(--space-1); }
.lab__sync { margin: 0; font-size: 11px; color: var(--lab-muted); }
.lab__sync[data-state='synced']::before { content: '● '; color: #33c481; }
.lab__sync[data-state='error'] { color: #ff8b93; }
/* The panel carries the palette switch; hide the separate corner one. */
body:has(.lab) theme-switcher { display: none; }

@media (max-width: 700px) {
  .lab {
    top: auto; right: 0; left: 0; bottom: 0;
    width: 100%; max-height: 60svh;
    border-radius: 18px 18px 0 0; border-bottom: 0;
    padding-bottom: env(safe-area-inset-bottom);
  }
  .lab:not([data-open]) {
    left: auto; right: var(--space-3); bottom: calc(var(--space-3) + env(safe-area-inset-bottom));
    width: auto; border-radius: var(--radius-full); border-bottom: 1px solid var(--lab-border); padding-bottom: 0;
  }
  .lab__toggle { padding: var(--space-3) var(--space-4); font-size: 14px; text-align: center; }
  .lab[data-open] .lab__toggle::before {
    content: ''; display: block; width: 36px; height: 4px; margin: 0 auto var(--space-2);
    border-radius: 2px; background: var(--lab-border-strong);
  }
  .lab__body { font-size: 14px; overscroll-behavior: contain; }
  .lab__row { grid-template-columns: 6.5rem minmax(0, 1fr) auto; min-height: 36px; }
  .lab__row input[type='range'] { height: 28px; }
  .lab__preset, .lab__button { padding: 10px 8px; font-size: 13px; }
  .lab__input { padding: 7px 8px; font-size: 16px; }   /* 16px: no zoom-on-focus in iOS */
  .lab__hex { font-size: 14px; width: 6.2rem; }
}
.lab__footer { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); padding-top: var(--space-2); border-top: 1px solid var(--lab-border); }
`;
