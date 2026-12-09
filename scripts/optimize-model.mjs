// Rebuilds public/models/bust.glb from the high-poly source in assets-src/.
// Usage: npm run optimize:model
//
// Keeps every triangle of the source. The source is flat-shaded (one normal
// per face), so instead of storing normals we drop them, weld the shared
// vertices, and let the material render faceted (`flatShading: true`), which
// reproduces the original look exactly at a fraction of the size.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, quantize, draco, prune, dedup } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';

const SRC = 'assets-src/bust-source.glb';
const OUT = 'public/models/bust.glb';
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

await doc.transform(weld(), dedup(), prune(), quantize(), draco({ method: 'edgebreaker' }));
await io.write(OUT, doc);
const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
  .reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
console.log(`wrote ${OUT}: ${Math.round(tris).toLocaleString()} triangles`);
