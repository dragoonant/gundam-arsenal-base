import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

/**
 * Normalizes a Hunyuan3D GLB (centers X/Z, places bottom at y=0, normalizes max height to targetHeight),
 * compresses textures to crisp WebP, and applies meshopt compression.
 */
export async function optimizeGlb(inPath, outPath, { targetHeight = 1.0, texSize = 512 } = {}) {
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
  });

  const doc = await io.read(inPath);
  const root = doc.getRoot();

  // Compute bounding box across all mesh POSITION accessors to center & normalize height
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const arr = pos.getArray();
      if (!arr) continue;
      for (let i = 0; i < arr.length; i += 3) {
        const x = arr[i], y = arr[i + 1], z = arr[i + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
  }

  const h = Math.max(0.001, maxY - minY);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const scale = targetHeight / h;

  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const arr = pos.getArray();
      if (!arr) continue;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = (arr[i] - cx) * scale;
        arr[i + 1] = (arr[i + 1] - minY) * scale;
        arr[i + 2] = (arr[i + 2] - cz) * scale;
      }
      pos.setArray(arr);
    }
  }

  // Ensure double-sided off & sensible metallic/roughness so PBR arcade lighting pops!
  for (const mat of root.listMaterials()) {
    mat.setRoughnessFactor(Math.min(0.62, Math.max(0.32, mat.getRoughnessFactor() || 0.48)));
    mat.setMetallicFactor(Math.max(0.28, mat.getMetallicFactor() || 0.35));
  }

  await doc.transform(
    dedup(),
    prune(),
    weld({ tolerance: 0.0005 }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [texSize, texSize],
      quality: 82,
    }),
    quantize(),
    reorder({ encoder: MeshoptEncoder })
  );

  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
    method: EXTMeshoptCompression.EncoderMethod.FILTER,
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await io.write(outPath, doc);
  return fs.statSync(outPath).size;
}

// CLI support: node tools/models/optimize-glb.mjs <in.glb> <out.glb>
if (process.argv[1] && process.argv[1].endsWith('optimize-glb.mjs') && process.argv[2] && process.argv[3]) {
  optimizeGlb(process.argv[2], process.argv[3])
    .then((bytes) => console.log(`Optimized ${process.argv[3]} (${Math.round(bytes / 1024)} KB)`))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
