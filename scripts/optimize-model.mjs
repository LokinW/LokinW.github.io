// Rebuilds public/models/bust.glb from the high-poly source in assets-src/.
// Usage: npm run optimize:model [-- --ratio 0.2]
//
// The source mesh is flat-shaded (one normal per face), so vertices can't be
// welded until normals are dropped. We weld, simplify, recompute smooth
// normals, then quantize and Draco-compress.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, quantize, draco, prune, dedup, center } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';

const SRC = 'assets-src/bust-source.glb';
const OUT = 'public/models/bust.glb';
const ratioArg = process.argv.indexOf('--ratio');
const RATIO = ratioArg > -1 ? Number(process.argv[ratioArg + 1]) : 0.25;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule(),
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });

const doc = await io.read(SRC);

for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    prim.setAttribute('NORMAL', null);
    prim.setAttribute('TEXCOORD_0', null);
  }

await MeshoptSimplifier.ready;
await doc.transform(
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: 0.001 }),
  center({ pivot: 'below' }),
  dedup(),
  prune(),
);

// Smooth vertex normals (area-weighted).
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    const idx = prim.getIndices();
    const n = new Float32Array(pos.getCount() * 3);
    const a = [], b = [], c = [];
    for (let i = 0; i < idx.getCount(); i += 3) {
      const ia = idx.getScalar(i), ib = idx.getScalar(i + 1), ic = idx.getScalar(i + 2);
      pos.getElement(ia, a); pos.getElement(ib, b); pos.getElement(ic, c);
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const v of [ia, ib, ic]) for (let k = 0; k < 3; k++) n[v * 3 + k] += cr[k];
    }
    for (let v = 0; v < n.length; v += 3) {
      const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1;
      n[v] /= l; n[v + 1] /= l; n[v + 2] /= l;
    }
    prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(n).setBuffer(pos.getBuffer()));
  }

await doc.transform(quantize(), draco({ method: 'edgebreaker' }));
await io.write(OUT, doc);

const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
  .reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
console.log(`wrote ${OUT}: ${Math.round(tris).toLocaleString()} triangles`);
