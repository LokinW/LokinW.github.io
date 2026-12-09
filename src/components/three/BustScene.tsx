import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { vertexShader, fragmentShader } from './dither/ditherShader';
import { createGlyphAtlas } from './dither/glyphAtlas';
import {
  DOT_SHAPES, INTROS, MATRICES, MODES, PRESETS, DEFAULT_PRESET, resolveColor, type DitherSettings,
} from './dither/settings';

// Overridable for preview builds that host the model elsewhere.
const MODEL_URL: string = import.meta.env.PUBLIC_MODEL_URL || '/models/bust.glb';
// Overridable for preview builds served from a sub-path.
const DRACO_PATH: string = import.meta.env.PUBLIC_DRACO_PATH || '/draco/';
/** Seconds per full turn. */
const SECONDS_PER_TURN = 48;
/** Model height in scene units. */
const MODEL_HEIGHT = 5.4;

const withDraco = (loader: GLTFLoader) => {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  loader.setDRACOLoader(draco);
};

const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function Bust({ onReady }: { onReady: () => void }) {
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
  const viewportWidth = useThree((s) => s.viewport.width);
  const fit = Math.min(1, (viewportWidth * 1.05) / model.footprint);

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
    group.current.rotation.y += direction.current * delta * ((Math.PI * 2) / SECONDS_PER_TURN);
  });

  return (
    <group ref={group} position={[0, 0.6 * fit + (1 - fit) * 0.9, 0]} rotation={[0, -1.1, 0]} scale={fit}>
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
function StylePass({ settings, ready, replay }: { settings: DitherSettings; ready: boolean; replay: number }) {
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

  useEffect(() => () => { target.dispose(); material.dispose(); }, [target, material]);
  useEffect(() => () => glyphs.dispose(), [glyphs]);

  // Resolve colours now and whenever the theme changes.
  useEffect(() => {
    const update = () => {
      colorsRef.current = [...settings.colors, settings.ornamentColor].map((c) => new THREE.Color(resolveColor(c)));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette', 'data-theme', 'style'] });
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', update);
    return () => { observer.disconnect(); mq.removeEventListener('change', update); };
  }, [settings.colors, settings.ornamentColor]);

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
    else if (s.intro === 'none' || prefersReducedMotion()) u.uIntro.value = 1;
    else {
      if (startRef.current === null) startRef.current = now;
      u.uIntro.value = Math.min(1, (now - startRef.current) / Math.max(0.3, s.introDuration));
    }

    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(quad.scene, quad.camera);
  }, 1);

  return null;
}

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};

export interface BustSceneProps {
  settings?: DitherSettings;
  /** Increment to replay the intro. */
  replay?: number;
}

export default function BustScene({ settings = PRESETS[DEFAULT_PRESET]!.settings, replay = 0 }: BustSceneProps) {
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
          <Bust onReady={() => setReady(true)} />
        </Suspense>
        <StylePass settings={settings} ready={ready} replay={replay} />
      </Canvas>
    </div>
  );
}

useLoader.preload(GLTFLoader, MODEL_URL, withDraco);
