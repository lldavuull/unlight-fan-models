// 匯出：帶骨架與權重的 GLB。依基本色合併、unlit、公尺、不含描邊；附 4 秒循環的頭髮飄動動畫。
import { THREE, GROUND, smooth, lamb } from './lib.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { BONES } from './rig_bones.js'; import { FK, solve, LOOP } from './rig_pose.js'; import { CHAINS } from './rig_hair.js';
const lin = (c) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), KEYS = 60;
export const METER = 1.55 / (GROUND - 86); // 頭頂（髮頂，row 86）到地面＝1.55 m
/** lineOn 的線：色碼固定、寬度在 shader 裡才撐開，匯出時把寬度烘進頂點 */
const LINE = { uB: { value: new THREE.Vector3(0.035, 0.02, 0.05) } }, VCOL = { uB: { value: new THREE.Vector3(1, 1, 1) } }, uni = (o) => (o.mat.uniforms.uB ? o.mat.uniforms : o.m.geometry.attributes.aCol ? VCOL : LINE); // VCOL：虹膜等本來就用頂點色的零件
/** GLB 沒有光照，明暗要先烘進去。脖子以下（real）照網頁預設的固定光線算，前後左右和網頁看到的一樣；頭髮和臉是 aBias（刻意寫死的暗面、黑影）加上固定亮度。回傳 [明暗用, 深影用]，和網頁的 d、e 相同 */
const nv = new THREE.Vector3(), light = (real, n, k) => (real ? [lamb(nv.fromArray(n, k)), lamb(nv, 0)] : [0.45, 0.45]);
const level = (T, d, e) => (e < T.y ? 2 : d < T.x ? 1 : 0); // 0 亮、1 暗、2 黑
const tint = (u, l, y) => { const c = (v, i) => v.value.getComponent(i), g = u.uR ? smooth(u.uR.value.x, u.uR.value.y, y) : 0; return [0, 1, 2].map((i) => (!u.uT ? c(u.uB, i) : l === 2 ? c(u.uD, i) : l ? c(u.uS, i) + (c(u.uGs, i) - c(u.uS, i)) * g : c(u.uB, i) + (c(u.uG, i) - c(u.uB, i)) * g)); };
/** 沿著明暗界線把多邊形切成兩邊；只靠頂點色內插，界線會糊成一格一格的鋸齒。mid(a, b, t) 給出邊上的新頂點 */
const cut = (poly, f, th, mid) => { const hi = [], lo = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], p = a[f] >= th; (p ? hi : lo).push(a); if (p !== b[f] >= th) { const m = mid(a, b, (th - a[f]) / (b[f] - a[f]), f); hi.push(m); lo.push(m); } }); return [hi, lo]; };
export async function buildGLB(binds) {
  const S = METER, scene = new THREE.Scene(); scene.name = 'Sheri'; const bones = BONES.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
  BONES.forEach((b, i) => { bones[i].position.set(...(b.parent < 0 ? b.p : b.p.map((v, k) => v - BONES[b.parent].p[k])).map((v) => v * S)); (b.parent < 0 ? scene : bones[b.parent]).add(bones[i]); }); scene.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), G = new Map(), wear = binds.findIndex((o) => o.m.name === 'torso_front' || o.m.name === 'jacket_side'); binds.forEach((o, i) => { o.real = i >= wear || o.m.userData.lit; });
  for (const o of binds) { if (!o.m.visible || o.m.userData.both?.[0] === 0) continue; const u = uni(o), hex = [0, 1, 2].map((i) => Math.round(u.uB.value.getComponent(i) * 255).toString(16).padStart(2, '0')).join(''), key = (o.m.name === 'body' ? 'body' : '') + hex + (u.uR && u.uG.value.distanceTo(u.uB.value) > 0.01 ? 'g' : u === VCOL ? 'v' : ''); if (!G.has(key)) G.set(key, { hex, u, name: `${o.m.name}_${hex}`, l: [] }); G.get(key).l.push(o); }
  let tris = 0, verts = 0; const parts = [];
  for (const g of G.values()) { const P = [], N = [], J = [], W = [], C = [], ix = []; let plain = true; const base = [0, 1, 2].map((i) => Math.max(lin(g.u.uB.value.getComponent(i)), 1e-4));
    const color = (col) => { for (let a = 0; a < 3; a++) { const f = Math.min(1, lin(col[a]) / base[a]); C.push(Math.round(f * 65535)); if (f < 0.995) plain = false; } C.push(65535); };
    const weights = (j, w) => { const k = W.length; let s = 0, m = 0; for (let a = 0; a < 4; a++) { const q = Math.round((w[a] ?? 0) * 65535); W.push(q); s += q; if (q > W[k + m]) m = a; J.push(q ? j[a] : 0); } W[k + m] += 65535 - s; };
    for (const o of g.l) { const both = o.m.userData.both /* 細髮絲只匯出平常也畫的那些 */, c = both?.[1] ?? o.W.length / 4, u = uni(o), T = u.uT?.value, fat = u === LINE ? o.mat.uniforms.w.value * 0.6 : 0, bias = o.m.geometry.attributes.aBias?.array, vc = o.m.geometry.attributes.aCol?.array, id = o.m.geometry.index?.array, q = o.P, r = o.N, b = P.length / 3, D = new Float32Array(c), E = new Float32Array(c), L = new Uint8Array(c);
      for (let i = 0; i < c; i++) { const l = Math.hypot(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]); for (let a = 0; a < 3; a++) { P.push((q[i * 3 + a] + (fat ? o.O[i * 3 + a] * fat : 0)) * S); N.push(l > 1e-6 ? r[i * 3 + a] / l : a === 2 ? 1 : 0); }
        weights(o.J.subarray(i * 4, i * 4 + 4), o.W.subarray(i * 4, i * 4 + 4)); if (T) { const e = light(o.real, N, (b + i) * 3), s = bias ? bias[i] : 0; D[i] = e[0] + s; E[i] = e[1] + s; L[i] = level(T, D[i], E[i]); }
        color(u === VCOL ? vc.slice(i * 3, i * 3 + 3) : tint(u, L[i], q[i * 3 + 1])); }
      const at = (i) => ({ i, d: D[i], e: E[i], p: P.slice((b + i) * 3, (b + i) * 3 + 3), n: N.slice((b + i) * 3, (b + i) * 3 + 3), w: new Map([0, 1, 2, 3].filter((a) => W[(b + i) * 4 + a]).map((a) => [J[(b + i) * 4 + a], W[(b + i) * 4 + a] / 65535])) }), edge = new Map(), mix = (x, y, t) => x.map((v, a) => v + (y[a] - v) * t);
      const mid = (x, y, t, f) => { if (x.i > y.i) [x, y, t] = [y, x, 1 - t]; const key = x.i >= 0 ? `${x.i},${y.i},${f}` : null; if (key && edge.has(key)) return edge.get(key); const w = new Map(); for (const [z, k] of [[x, 1 - t], [y, t]]) for (const [j, v] of z.w) w.set(j, (w.get(j) ?? 0) + v * k); // 相鄰的三角形共用同一個新頂點，動起來不會裂開
        const z = { i: -1, d: x.d + (y.d - x.d) * t, e: x.e + (y.e - x.e) * t, p: mix(x.p, y.p, t), n: mix(x.n, y.n, t), w, out: [] }; if (key) edge.set(key, z); return z; };
      const put = (z, l) => { if (z.i >= 0) return z.i + b; if (z.out[l] === undefined) { z.out[l] = P.length / 3; P.push(...z.p); const k = Math.hypot(...z.n) || 1; N.push(...z.n.map((v) => v / k)); const w = [...z.w].sort((x, y) => y[1] - x[1]).slice(0, 4), s = w.reduce((x, y) => x + y[1], 0); weights(w.map((x) => x[0]), w.map((x) => x[1] / s)); color(tint(u, l, z.p[1] / S)); } return z.out[l]; };
      const n = id ? both?.[0] ?? id.length : c; for (let i = 0; i < n; i += 3) { const [x, y, z] = id ? [id[i], id[i + 1], id[i + 2]] : [i, i + 1, i + 2]; if (L[x] === L[y] && L[y] === L[z]) { ix.push(x + b, y + b, z + b); continue; }
        const [rest, dark] = cut([at(x), at(y), at(z)], 'e', T.y, mid), [hi, lo] = cut(rest, 'd', T.x, mid); [hi, lo, dark].forEach((f, l) => { for (let k = 2; k < f.length; k++) ix.push(put(f[0], l), put(f[k - 1], l), put(f[k], l)); }); } }
    const n = P.length / 3, q = new THREE.BufferGeometry(), A = (a, s, z) => new THREE.BufferAttribute(a, s, z); q.setAttribute('position', A(new Float32Array(P), 3)); q.setAttribute('normal', A(new Float32Array(N), 3)); q.setAttribute('skinIndex', A(new Uint8Array(J), 4)); q.setAttribute('skinWeight', A(new Uint16Array(W), 4, true)); if (!plain) q.setAttribute('color', A(new Uint16Array(C), 4, true)); q.setIndex(A(new Uint32Array(ix), 1));
    const m = new THREE.SkinnedMesh(q, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: !plain })); m.material.color.setRGB(...base); m.material.name = m.name = g.name; m.bind(skel, new THREE.Matrix4()); scene.add(m); tris += ix.length / 3; verts += n; parts.push(g.name); }
  // 頭髮飄動：4 秒、首尾相同
  const ids = CHAINS.flatMap((c) => c.bones), tm = Array.from({ length: KEYS + 1 }, (_, i) => (i * LOOP[0]) / KEYS), val = ids.map(() => []); for (let f = 0; f <= KEYS; f++) { solve(null, tm[f % KEYS], 1, LOOP); ids.forEach((b, i) => val[i].push(...FK.q[b].toArray())); }
  const clip = new THREE.AnimationClip('HairDrift', LOOP[0], ids.map((b, i) => new THREE.QuaternionKeyframeTrack(BONES[b].name + '.quaternion', tm, val[i])));
  const ex = new GLTFExporter(), rest = []; ex.register((w) => ({ beforeParse() { const l = w.skins; l.push = function (o) { this.length ? rest.push(o) : (this[0] = o); return this.length; }; }, afterParse() { for (const o of rest) w.json.nodes[w.nodeMap.get(o)].skin = 0; } })); // 所有網格共用同一副 skin
  const glb = await ex.parseAsync(scene, { binary: true, animations: [clip], onlyVisible: true });
  return { glb, tris, verts, bones: bones.length, meshes: parts };
}
