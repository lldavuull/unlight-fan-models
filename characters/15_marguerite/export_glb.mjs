// 離線匯出帶骨架與飄動動畫的 GLB（不需要瀏覽器）：node export_glb.mjs [left] [right] [--no-ball] [--face=表情名]
// 不指定型態就左分、右分都匯出，存成 marguerite_left.glb、marguerite_right.glb。--no-ball 不含隨行球
// 匯出後會自己讀回來檢查：權重總和、骨頭數、尺寸、動畫。
import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), ball = !args.includes('--no-ball'), face = args.find((a) => a.startsWith('--face='))?.slice(7), want = args.filter((a) => !a.startsWith('--'));
const odd = args.find((a) => a.startsWith('--') && a !== '--no-ball' && !a.startsWith('--face=')); if (odd) { console.error(`沒有 ${odd} 這個選項。可以用：left、right、--no-ball、--face=表情名`); process.exit(1); }
const code = `
import { THREE } from './src/lib.js';
import * as face from './src/face.js';
import './src/ears.js'; import './src/neck.js'; import { showBall } from './src/ball.js';
import './src/outfit/top.js'; import './src/outfit/skin.js'; import './src/outfit/coat.js'; import './src/outfit/trousers.js'; import './src/outfit/gloves.js'; import './src/outfit/shoes.js';
import { FORMS, setForm } from './src/forms.js';
import { rig } from './src/rig/index.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { THREE, FORMS, GLTFLoader, face, rig, setForm, showBall };
`;

// GLTFExporter 需要瀏覽器的 FileReader，這裡補一個最小的
globalThis.self = globalThis;
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
};

const r = await build({
  absWorkingDir: here, stdin: { contents: code, resolveDir: here }, bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.json': 'json' },
  alias: { 'three/addons': './node_modules/three/examples/jsm' },
  plugins: [{ name: 'one-three', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: resolve(here, 'node_modules/three/build/three.module.js') })); } }],
});
const dir = mkdtempSync(join(tmpdir(), 'marguerite_glb_')), tmp = join(dir, 'm.mjs');
writeFileSync(tmp, r.outputFiles[0].text);
try {
  const { THREE, FORMS, GLTFLoader, face: F, rig, setForm, showBall } = await import(pathToFileURL(tmp).href);
  const names = Object.keys(F.expressions), ids = Object.values(FORMS).map((f) => f.id), miss = want.find((w) => !ids.includes(w));
  if (miss) throw new Error(`沒有「${miss}」這個型態。可以用：${ids.join('、')}`);
  if (face && !names.includes(face)) throw new Error(`沒有「${face}」這個表情。可以用：${names.join('、')}`);
  F.setFace(face ?? names[0]); showBall(ball);
  for (const [name, { id }] of Object.entries(FORMS)) {
    if (want.length && !want.includes(id)) continue;
    const t0 = Date.now(), out = resolve(`marguerite_${id}.glb`); setForm(name, F.current);
    const x = await rig.glb();
    writeFileSync(out, Buffer.from(x.glb));

    const g = await new GLTFLoader().parseAsync(x.glb.slice(0), ''), skins = new Set(), box = new THREE.Box3(), v = new THREE.Vector3(), bad = [];
    let bones = 0, sum = 0, meshes = 0; g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (o.isBone) bones++;
      if (!o.isSkinnedMesh) return;
      meshes++; skins.add(o.skeleton); const { position: p, skinWeight: w } = o.geometry.attributes;
      for (let i = 0; i < p.count; i++) { box.expandByPoint(o.applyBoneTransform(i, v.fromBufferAttribute(p, i))); sum = Math.max(sum, Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1)); }
    });
    if (rig.stat.bad) bad.push(`${rig.stat.bad} 個頂點沒有綁到骨頭`);
    if (sum > 1e-4) bad.push(`權重總和差了 ${sum}`);
    if (bones !== x.bones) bad.push(`骨頭數 ${bones}，應該是 ${x.bones}`);
    if (Math.abs(box.min.y) > 0.01) bad.push(`鞋底不在地面：${box.min.y}`);
    for (const a of g.animations) for (const t of a.tracks) for (let k = 0, n = t.values.length; k < 4; k++) if (Math.abs(t.values[k] - t.values[n - 4 + k]) > 1e-4) { bad.push(`動畫 ${a.name} 接不起來`); break; }
    console.log(name, { 檔案: out, MiB: +(x.glb.byteLength / 1048576).toFixed(2), 三角面: x.tris, 頂點: x.verts, 網格: meshes, 骨頭: bones, 骨架: skins.size, 尺寸公尺: box.getSize(new THREE.Vector3()).toArray().map((q) => +q.toFixed(3)), 動畫: g.animations.map((a) => `${a.name} ${a.duration} 秒`), 秒: +((Date.now() - t0) / 1000).toFixed(1) });
    if (bad.length) { console.error('檢查沒過：\n' + bad.join('\n')); process.exitCode = 1; } else console.log('檢查通過');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
