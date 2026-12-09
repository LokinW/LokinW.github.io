import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Overridable for preview builds that host the model elsewhere.
const MODEL_URL = import.meta.env.PUBLIC_MODEL_URL || '/models/bust.glb';
// Overridable for preview builds served from a sub-path.
const DRACO_PATH = import.meta.env.PUBLIC_DRACO_PATH || '/draco/';
/** Seconds per full turn (matches the old OrbitControls autoRotateSpeed 1.25). */
const SECONDS_PER_TURN = 48;
/** Model height in scene units. */
const MODEL_HEIGHT = 5.4;

const readModelColor = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--color-model').trim() || '#888878';

const withDraco = (loader: GLTFLoader) => {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  loader.setDRACOLoader(draco);
};

function Bust({ onReady }: { onReady: () => void }) {
  const { scene } = useLoader(GLTFLoader, MODEL_URL, withDraco);
  const group = useRef<THREE.Group>(null);
  const direction = useRef(-1);
  const reducedMotion = useMemo(
    () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // Normalise size/position and give every mesh the site's stone material.
  const model = useMemo(() => {
    const root = scene.clone(true);
    // The model ships without normals; flat shading derives them per face,
    // which reproduces the original sculpt's faceted detail exactly.
    const material = new THREE.MeshStandardMaterial({ color: readModelColor(), roughness: 0.9, metalness: 0, flatShading: true });
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = material;
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = MODEL_HEIGHT / size.y;
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    // Widest footprint while rotating, for fitting narrow (portrait) screens.
    const footprint = Math.max(size.x, size.z) * scale;
    return { root, footprint, material };
  }, [scene]);

  // Follow the --color-model token when the theme changes.
  useEffect(() => {
    const update = () => model.material.color.set(readModelColor());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette', 'data-theme'] });
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', update);
    return () => { observer.disconnect(); mq.removeEventListener('change', update); };
  }, [model]);

  // On portrait screens shrink the bust so it (mostly) fits the width.
  const viewportWidth = useThree((s) => s.viewport.width);
  const fit = Math.min(1, (viewportWidth * 1.05) / model.footprint);

  useEffect(onReady, [onReady]);

  // Rotation direction follows scroll direction, as on the old site.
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

export default function BustScene() {
  const [ready, setReady] = useState(false);
  return (
    <div className="bust-scene" data-ready={ready || undefined} aria-hidden="true">
      <Canvas
        camera={{ fov: 25, position: [0, 0, 20], near: 1, far: 100 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.08} />
        <directionalLight position={[25, 10, 0]} intensity={1.6} />
        <directionalLight position={[-10, 5, 10]} intensity={0.25} />
        <Suspense fallback={null}>
          <Bust onReady={() => setReady(true)} />
        </Suspense>
      </Canvas>
    </div>
  );
}

useLoader.preload(GLTFLoader, MODEL_URL, withDraco);
