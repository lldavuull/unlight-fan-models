// 離線匯出帶骨架與頭髮飄動動畫的 GLB（不需要瀏覽器），並檢查權重、姿勢還原、載回後的形狀。
// 用法：node export_glb.mjs [purple|red|white ...] [--check]   不指定型態就三種都匯出；--check 只檢查不存檔
import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), dry = args.includes('--check'), want = args.filter((a) => !a.startsWith('--'));
const code = `
import { buildBody } from './body.js'; import './ears.js'; import * as face from './face.js';
import { FORMS, setForm } from './forms.js'; import { rig, stat, METER } from './rig.js'; import { THREE, root } from './lib.js'; import { body } from './shape.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
buildBody(); export { FORMS, GLTFLoader, METER, THREE, body, face, rig, root, setForm, stat };`;
globalThis.window = globalThis.self = globalThis;
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };

const out = await build({ absWorkingDir: here, stdin: { contents: code, resolveDir: join(here, 'src') }, bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.json': 'json' }, alias: { 'three/addons': './node_modules/three/examples/jsm' },
  plugins: [{ name: 'one-three', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: resolve(here, 'node_modules/three/build/three.module.js') })); } }] });
const dir = mkdtempSync(join(tmpdir(), 'stacia_glb_')), tmp = join(dir, 'm.mjs'); writeFileSync(tmp, out.outputFiles[0].text);
let fail = 0; const say = (ok, name, info) => { if (!ok) fail++; console.log(`  ${ok ? '✔' : '✘'} ${name}：${info}`); };
try {
  const { FORMS, GLTFLoader, METER, THREE, body, face, rig, root, setForm, stat } = await import(pathToFileURL(tmp).href);
  const ids = Object.values(FORMS).map((f) => f.id); for (const w of want) if (!ids.includes(w)) throw new Error(`沒有型態 ${w}，可用：${ids.join(' ')}`);
  for (const e of Object.keys(face.expressions)) face.setFace(e); // 每個表情都要建得出來
  for (const [name, F] of Object.entries(FORMS)) {
    if (want.length && !want.includes(F.id)) continue; console.log(name);
    setForm(name); face.setFace(F.face); const L = rig.bindAll().filter((o) => o.m.visible);
    let nan = 0, e = 0; for (const o of L) { for (const v of o.P) if (!Number.isFinite(v)) nan++; for (let i = 0; i < o.W.length; i += 4) e = Math.max(e, Math.abs(o.W[i] + o.W[i + 1] + o.W[i + 2] + o.W[i + 3] - 1)); }
    say(!nan && !stat.bad && e < 1e-5, '網格與權重', `${L.length} 個零件，壞座標 ${nan}，沒綁到的頂點 ${stat.bad}，權重總和誤差 ${e.toExponential(0)}`);
    let d = 0, bad = 0; for (const p in rig.POSES) { rig.setPose(p); for (const o of L) for (const v of o.m.geometry.attributes.position.array) if (!Number.isFinite(v)) bad++; } rig.setPose(null);
    for (const o of L) { const a = o.m.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - o.P[i])); } say(!bad && d === 0, '姿勢還原', `${Object.keys(rig.POSES).length} 個姿勢，最大差 ${d}`);
    const x = await rig.glb(), g = await new GLTFLoader().parseAsync(x.glb.slice(0), ''), sk = []; g.scene.traverse((o) => o.isSkinnedMesh && sk.push(o)); g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3(); for (const m of sk) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
    let worst = 0; const src = L.find((o) => o.m.name === 'body'), m = sk.find((q) => q.name.startsWith('body_')), v = new THREE.Vector3(), a = src.m.geometry.attributes.position;
    for (const p in rig.POSES) { rig.setPose(p); rig.BONES.forEach((b, i) => { const o = g.scene.getObjectByName(b.name); if (!o) return; o.quaternion.copy(rig.FK.q[i]); if (b.parent < 0) o.position.y = (-b.p[1] + body.ground + rig.FK.dy) * METER; }); g.scene.updateMatrixWorld(true);
      for (let i = 0; i < a.count; i += 11) { m.getVertexPosition(i, v); worst = Math.max(worst, Math.hypot(v.x / METER - a.getX(i), v.y / METER - body.ground - a.getY(i), v.z / METER - a.getZ(i))); } } rig.setPose(null);
    say(worst < 0.05, 'GLB 載回', `${(x.glb.byteLength / 1048576).toFixed(1)} MiB、${x.tris} 面、${x.bones} 骨、${sk.length} 個網格、總高 ${(box.max.y - box.min.y).toFixed(2)} m、最低點 ${box.min.y.toFixed(3)} m、動畫 ${g.animations.map((q) => `${q.name} ${q.duration} 秒`).join('、')}；姿勢最大差 ${worst.toFixed(3)} 單位`);
    if (!dry) { const f = resolve(`stacia_${F.id}.glb`); writeFileSync(f, Buffer.from(x.glb)); console.log('  已存', f); }
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(fail ? `有 ${fail} 項沒過` : '全部通過'); process.exitCode = fail ? 1 : 0;
