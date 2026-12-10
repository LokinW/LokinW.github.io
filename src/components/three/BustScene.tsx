import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { vertexShader, fragmentShader } from './dither/ditherShader';
import { createGlyphAtlas } from './dither/glyphAtlas';
import { fullscreenVertex, brightPassFragment, blurFragment, compositeFragment } from './display/displayShader';
import { MASKS, DISPLAY_PRESETS, DEFAULT_DISPLAY, type DisplaySettings } from './display/settings';
import {
  DOT_SHAPES, INTROS, MATRICES, MODES, PRESETS, DEFAULT_PRESET, resolveColor, type DitherSettings,
} from './dither/settings';

// Overridable for preview builds that host the model elsewhere.
const MODEL_URL: string = import.meta.env.PUBLIC_MODEL_URL || '/models/bust.glb';
// Overridable for preview builds served from a sub-path.
const DRACO_PATH: string = import.meta.env.PUBLIC_DRACO_PATH || '/draco/';
/** Model height in scene units. */
const MODEL_HEIGHT = 5.4;

const withDraco = (loader: GLTFLoader) => {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  loader.setDRACOLoader(draco);
};

const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function Bust({ onReady, settings }: { onReady: () => void; settings: DitherSettings }) {
  const { scene } = useLoader(GLTFLoader, MODEL_URL, withDraco);
  const group = useRef<THREE.Group>(null);
  const direction = useRef(-1);
  const reducedMotion = useMemo(prefersReducedMotion, []);

  // Normalise size/position. The model ships without normals; flat shading
  // derives them per face, which keeps the sculpt's faceted detail. It is
  // rendered white: the style pass turns light into marks and colour.
  const model = useMemo(() => {
    const root = scene.clone(true);
    const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0, flatShading: true });
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = material;
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = MODEL_HEIGHT / size.y;
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    const footprint = Math.max(size.x, size.z) * scale;
    return { root, footprint };
  }, [scene]);

  // On portrait screens shrink the bust so it (mostly) fits the width.
  const viewport = useThree((s) => s.viewport);
  const portrait = viewport.width < viewport.height;
  const fit = Math.min(1, (viewport.width * 1.05) / model.footprint);
  // Framing inside the card: separate values for portrait (phones), where
  // the bust is centred and sized against the width.
  const zoom = portrait ? (settings.bustZoomPortrait ?? 1.05) * fit : settings.bustZoom * fit;
  const x = portrait ? 0 : (settings.bustX * viewport.width) / 2;
  const y = portrait
    ? ((settings.bustYPortrait ?? 0.12) * viewport.height) / 2
    : (settings.bustY * viewport.height) / 2 + 0.6 * fit + (1 - fit) * 0.9;

  useEffect(onReady, [onReady]);

  // Rotation direction follows scroll direction.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y !== last) direction.current = y > last ? -1 : 1;
      last = y;
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  useFrame((_, delta) => {
    if (!group.current || reducedMotion) return;
    group.current.rotation.y += direction.current * delta * ((Math.PI * 2) / Math.max(5, settings.turnSeconds));
  });

  return (
    <group ref={group} position={[x, y, 0]} rotation={[0, -1.1, 0]} scale={zoom}>
      <primitive object={model.root} />
    </group>
  );
}

function Lights({ angle, ambient }: { angle: number; ambient: number }) {
  const a = (angle * Math.PI) / 180;
  return (
    <>
      <ambientLight intensity={ambient} />
      <directionalLight position={[Math.cos(a) * 25, 10, Math.sin(a) * 25]} intensity={2.4} />
      <directionalLight position={[-10, 5, 10]} intensity={0.2} />
    </>
  );
}

/** Renders the default scene to a target, then draws the style pass on screen. */
function StylePass({ settings, display, ready, replay, onIntroStart }: {
  settings: DitherSettings; display: DisplaySettings; ready: boolean; replay: number; onIntroStart?: () => void;
}) {
  const { gl, scene, camera, size } = useThree();
  const startRef = useRef<number | null>(null);
  const colorsRef = useRef<THREE.Color[]>([]);

  const target = useMemo(() => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true }), []);
  const glyphs = useMemo(() => createGlyphAtlas(settings.charset), [settings.charset]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        premultipliedAlpha: true,
        uniforms: {
          tScene: { value: target.texture },
          tGlyphs: { value: null },
          uResolution: { value: new THREE.Vector2() },
          uCell: { value: 7 },
          uGap: { value: 0 },
          uMode: { value: 0 },
          uMatrix: { value: 1 },
          uDotShape: { value: 0 },
          uDotScale: { value: 1 },
          uGlyphCount: { value: 10 },
          uContrast: { value: 1 },
          uBrightness: { value: 0 },
          uGamma: { value: 1 },
          uThreshold: { value: 0 },
          uSplit: { value: 0.45 },
          uSplitSoft: { value: 0.12 },
          uColA: { value: new THREE.Color() },
          uColB: { value: new THREE.Color() },
          uColC: { value: new THREE.Color() },
          uColD: { value: new THREE.Color() },
          uOrnament: { value: 0 },
          uOrnColor: { value: new THREE.Color() },
          uOrnScale: { value: 12 },
          uOrnOpacity: { value: 0.85 },
          uOrnFade: { value: 0.55 },
          uIntro: { value: 0 },
          uIntroStyle: { value: 0 },
          uCoarse: { value: 1 },
          uTime: { value: 0 },
        },
      }),
    [target],
  );

  const quad = useMemo(() => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
    return { scene: s, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }, [material]);

  // --- Display simulation resources -------------------------------------
  const fx = useMemo(() => {
    const rt = (opts: THREE.RenderTargetOptions = {}) =>
      new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType, ...opts });
    const marks = rt();
    const bright = rt();
    const glowA = rt(), glowB = rt(), haloA = rt(), haloB = rt();
    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
      const m = new THREE.ShaderMaterial({ vertexShader: fullscreenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
      const s = new THREE.Scene();
      s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
      return { m, s };
    };
    const brightPass = pass(brightPassFragment, { tSource: { value: marks.texture }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0.3 } });
    const blur = pass(blurFragment, { tSource: { value: null }, uDirection: { value: new THREE.Vector2() } });
    const composite = pass(compositeFragment, {
      tMarks: { value: marks.texture }, tGlow: { value: glowB.texture }, tHalo: { value: haloB.texture },
      uResolution: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uTime: { value: 0 },
      uBg: { value: new THREE.Color() }, uTint: { value: new THREE.Color() },
      uBloom: { value: 0 }, uHalation: { value: 0 }, uBlackLift: { value: 0 }, uGhost: { value: 0 },
      uGhostOffset: { value: new THREE.Vector2() }, uEdge: { value: 0 }, uVignette: { value: 0 },
      uMask: { value: 0 }, uMaskStrength: { value: 0 }, uMaskScale: { value: 1 }, uScan: { value: 0 },
      uScanPeriod: { value: 3 }, uAberration: { value: 0 }, uCurvature: { value: 0 }, uFlicker: { value: 0 },
      uRoll: { value: 0 }, uNoise: { value: 0 },
    });
    return { marks, bright, glowA, glowB, haloA, haloB, brightPass, blur, composite };
  }, []);

  useEffect(() => () => {
    [fx.marks, fx.bright, fx.glowA, fx.glowB, fx.haloA, fx.haloB].forEach((t) => t.dispose());
    [fx.brightPass.m, fx.blur.m, fx.composite.m].forEach((m) => m.dispose());
  }, [fx]);

  useEffect(() => () => { target.dispose(); material.dispose(); }, [target, material]);
  useEffect(() => () => glyphs.dispose(), [glyphs]);

  // Resolve colours now and whenever the theme changes.
  useEffect(() => {
    const update = () => {
      colorsRef.current = [...settings.colors, settings.ornamentColor, '--color-screen', display.glowTint || settings.colors[0]]
        // The passes write raw values to the screen, so keep colours in the
        // sRGB numbers they were picked in (no linear conversion).
        .map((c) => new THREE.Color().setStyle(resolveColor(c), THREE.LinearSRGBColorSpace));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette', 'data-theme', 'style'] });
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', update);
    return () => { observer.disconnect(); mq.removeEventListener('change', update); };
  }, [settings.colors, settings.ornamentColor, display.glowTint]);

  // (Re)start the intro when the model is ready or a replay is requested.
  useEffect(() => {
    if (ready) startRef.current = null;
  }, [ready, replay, settings.intro]);

  useFrame((state) => {
    const dpr = gl.getPixelRatio();
    const w = Math.max(1, Math.floor(size.width * dpr));
    const h = Math.max(1, Math.floor(size.height * dpr));
    if (target.width !== w || target.height !== h) target.setSize(w, h);

    const u = material.uniforms;
    const s = settings;
    u.tGlyphs.value = glyphs;
    u.uResolution.value.set(w, h);
    u.uCell.value = Math.max(1, s.cell * dpr);
    u.uGap.value = s.gap;
    u.uMode.value = MODES.indexOf(s.mode);
    u.uMatrix.value = MATRICES.indexOf(s.matrix);
    u.uDotShape.value = DOT_SHAPES.indexOf(s.dotShape);
    u.uDotScale.value = s.dotScale;
    u.uGlyphCount.value = [...s.charset].length;
    u.uContrast.value = s.contrast;
    u.uBrightness.value = s.brightness;
    u.uGamma.value = s.gamma;
    u.uThreshold.value = s.threshold;
    u.uSplit.value = s.split ?? 0.45;
    u.uSplitSoft.value = s.splitSoftness ?? 0.12;
    const [a, b, c, d, o] = colorsRef.current;
    if (a) { u.uColA.value.copy(a); u.uColB.value.copy(b); u.uColC.value.copy(c); u.uColD.value.copy(d); u.uOrnColor.value.copy(o); }
    u.uOrnament.value = s.ornament ? 1 : 0;
    u.uOrnScale.value = s.ornamentScale;
    u.uOrnOpacity.value = s.ornamentOpacity;
    u.uOrnFade.value = s.ornamentFade ?? 0.55;
    u.uIntroStyle.value = INTROS.indexOf(s.intro);
    u.uCoarse.value = s.coarseToFine ? 1 : 0;
    u.uTime.value = state.clock.elapsedTime;

    const now = state.clock.elapsedTime;
    if (!ready) u.uIntro.value = 0;
    else {
      if (startRef.current === null) {
        startRef.current = now;
        onIntroStart?.();
      }
      u.uIntro.value = s.intro === 'none' || prefersReducedMotion()
        ? 1
        : Math.min(1, (now - startRef.current) / Math.max(0.3, s.introDuration));
    }

    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, camera);

    if (!display.enabled) {
      // Marks straight onto the transparent canvas; the page shows through.
      gl.setRenderTarget(null);
      gl.clear();
      gl.render(quad.scene, quad.camera);
      return;
    }

    // 1. Marks offscreen.
    const sizeTo = (t: THREE.WebGLRenderTarget, div: number) => {
      const tw = Math.max(1, Math.floor(w / div)), th = Math.max(1, Math.floor(h / div));
      if (t.width !== tw || t.height !== th) t.setSize(tw, th);
    };
    sizeTo(fx.marks, 1);
    sizeTo(fx.bright, 2);
    sizeTo(fx.glowA, 4); sizeTo(fx.glowB, 4);
    sizeTo(fx.haloA, 4); sizeTo(fx.haloB, 4);
    gl.setRenderTarget(fx.marks);
    gl.clear();
    gl.render(quad.scene, quad.camera);

    // 2. Bright part of the marks.
    fx.brightPass.m.uniforms.uThreshold!.value = display.bloomThreshold;
    fx.brightPass.m.uniforms.uTexel!.value.set(1 / w, 1 / h);
    gl.setRenderTarget(fx.bright);
    gl.render(fx.brightPass.s, quad.camera);

    // 3. Blur: glow (¼ res) and haze (⅛ res), two iterations each.
    const blur = (src: THREE.WebGLRenderTarget, a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, radiusPx: number, div: number) => {
      // Radius in texels of the downscaled target. Each pass's outer tap
      // sits at 3.23 × step; steps above ~1.2 texels leave gaps (blocky
      // light), so reach large radii with more passes instead.
      const radius = (radiusPx * dpr) / div;
      const passes = Math.min(6, Math.max(1, Math.ceil(radius / (3.23 * 1.2))));
      const step = Math.min(1.2, radius / 3.23 / Math.sqrt(passes));
      const bu = fx.blur.m.uniforms;
      let from = src;
      for (let i = 0; i < passes; i++) {
        bu.tSource!.value = from.texture;
        bu.uDirection!.value.set(step / a.width, 0);
        gl.setRenderTarget(a); gl.render(fx.blur.s, quad.camera);
        bu.tSource!.value = a.texture;
        bu.uDirection!.value.set(0, step / a.height);
        gl.setRenderTarget(b); gl.render(fx.blur.s, quad.camera);
        from = b;
      }
    };
    blur(fx.bright, fx.glowA, fx.glowB, display.bloomRadius, 4);
    blur(fx.bright, fx.haloA, fx.haloB, display.bloomRadius * 5, 4);

    // 4. Composite: the screen.
    const cu = fx.composite.m.uniforms;
    const bg = colorsRef.current[5], tint = colorsRef.current[6];
    if (bg) cu.uBg!.value.copy(bg);
    if (tint) cu.uTint!.value.copy(tint);
    cu.uResolution!.value.set(w, h);
    cu.uDpr!.value = dpr;
    cu.uTime!.value = now;
    cu.uBloom!.value = display.bloom;
    cu.uHalation!.value = display.halation;
    cu.uBlackLift!.value = display.blackLift;
    cu.uGhost!.value = display.ghost;
    cu.uGhostOffset!.value.set((display.ghostOffset[0] * dpr) / w, (-display.ghostOffset[1] * dpr) / h);
    cu.uEdge!.value = display.edgeReflection;
    cu.uVignette!.value = display.vignette;
    cu.uMask!.value = MASKS.indexOf(display.mask);
    cu.uMaskStrength!.value = display.mask === 'none' ? 0 : display.maskStrength;
    cu.uMaskScale!.value = display.maskScale;
    cu.uScan!.value = display.scanlines;
    cu.uScanPeriod!.value = display.scanlinePeriod;
    cu.uAberration!.value = display.aberration;
    cu.uCurvature!.value = display.curvature;
    cu.uFlicker!.value = prefersReducedMotion() ? 0 : display.flicker;
    cu.uRoll!.value = prefersReducedMotion() ? 0 : display.rollBar;
    cu.uNoise!.value = display.noise;
    gl.setRenderTarget(null);
    gl.render(fx.composite.s, quad.camera);
  }, 1);

  return null;
}

export const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};

export interface BustSceneProps {
  settings?: DitherSettings;
  display?: DisplaySettings;
  /** Increment to replay the intro. */
  replay?: number;
  /** Called when the bust intro starts (also on replay). */
  onIntroStart?: () => void;
}

export default function BustScene({
  settings = PRESETS[DEFAULT_PRESET]!.settings,
  display = DISPLAY_PRESETS[DEFAULT_DISPLAY]!.settings,
  replay = 0,
  onIntroStart,
}: BustSceneProps) {
  const [ready, setReady] = useState(false);
  const [webgl] = useState(hasWebGL);
  if (!webgl) return null;
  return (
    <div className="bust-scene" data-ready={ready || undefined} aria-hidden="true">
      <Canvas
        camera={{ fov: 25, position: [0, 0, 20], near: 1, far: 100 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }}
      >
        <Lights angle={settings.lightAngle} ambient={settings.ambient} />
        <Suspense fallback={null}>
          <Bust onReady={() => setReady(true)} settings={settings} />
        </Suspense>
        <StylePass settings={settings} display={display} ready={ready} replay={replay} onIntroStart={onIntroStart} />
      </Canvas>
    </div>
  );
}

useLoader.preload(GLTFLoader, MODEL_URL, withDraco);
