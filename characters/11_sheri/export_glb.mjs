// 離線匯出帶骨架與頭髮飄動動畫的 GLB（不需要瀏覽器）：node export_glb.mjs [輸出.glb] [--fast | --light | --hd]
import { build } from 'esbuild';
import { writeFileSync, unlinkSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';

const args = process.argv.slice(2);
const quality = args.includes('--hd') ? 'hd' : args.includes('--fast') ? 'fast' : 'light';
const out = resolve(args.find((a) => !a.startsWith('--')) || (quality === 'hd' ? 'sheri_rigged_hd.glb' : quality === 'fast' ? 'sheri_rigged_fast.glb' : 'sheri_rigged.glb'));
const src = resolve('src').replaceAll('\\', '/');
const code = `
import { THREE, root } from '${src}/lib.js';
import { nHead } from '${src}/head.js';
import { arm0, arm1 } from '${src}/body.js';
import '${src}/outfit.js';
import { fit } from '${src}/fit.js';
import { underbody } from '${src}/underbody.js';
import { setupRig } from '${src}/rig.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
fit(nHead, arm0, arm1);
underbody();
export const rig = setupRig({ cut: [nHead, arm0, arm1], btn() {} });
export { THREE, root, GLTFLoader };
`;

globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.__QUALITY = quality;
globalThis.__HD = quality === 'hd';
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => 0;
globalThis.FileReader = class {
  readAsArrayBuffer(b) {
    b.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend?.();
    });
  }
};

const r = await build({
  stdin: { contents: code, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  alias: { 'three/addons': './node_modules/three/examples/jsm' },
  plugins: [
    {
      name: 'one-three',
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({
          path: resolve('node_modules/three/build/three.module.js'),
        }));
      },
    },
  ],
});

const tmp = join(tmpdir(), `sheri_glb_${process.pid}.mjs`);
writeFileSync(tmp, r.outputFiles[0].text);
try {
  const { THREE, GLTFLoader } = await import(pathToFileURL(tmp).href);
  const x = await exportGLB(false);
  writeFileSync(out, Buffer.from(x.glb));

  const g = await new GLTFLoader().parseAsync(x.glb.slice(0), '');
  const sk = [];
  let bones = 0, werr = 0;
  g.scene.traverse((o) => {
    if (o.isSkinnedMesh) sk.push(o);
    if (o.isBone) bones++;
  });
  g.scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of sk) {
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox);
    const w = m.geometry.attributes.skinWeight;
    for (let i = 0; i < w.count; i++) {
      werr = Math.max(werr, Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1));
    }
  }
  console.log({
    out,
    MiB: +(x.bytes / 1048576).toFixed(2),
    tris: x.tris,
    verts: x.verts,
    meshes: x.meshes.length,
    bones,
    werr: +werr.toFixed(6),
    size: box.getSize(new THREE.Vector3()).toArray().map((q) => +q.toFixed(3)),
    anim: g.animations.map((a) => [a.name, a.duration, a.tracks.length]),
  });
} finally {
  try { unlinkSync(tmp); } catch {}
}
