// 匯出：帶骨架與權重的 GLB。依顏色合併、無光照材質、公尺、不含描邊；附 4 秒循環的飄動動畫。
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { B } from '../body.js';
import { THREE, lamb, smooth } from '../lib.js';
import { BODY, BONES as ALL, LINKS } from './bones.js';
import { FK, LOOP, solve } from './pose.js';
const KEYS = 48, TOP = 140, lin = (c) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const HEEL = 32; // 鞋跟墊高多少
export const METER = 1.64 / (B.ground - HEEL + TOP); // 身高 164 公分（不含鞋跟）；連鞋跟約 1.67 公尺
const VCOL = { uB: { value: new THREE.Vector3(1, 1, 1) } }, uni = (o) => (o.mat.uniforms?.uB ? o.mat.uniforms : VCOL); // VCOL：虹膜用的是每個頂點自己的顏色
const level = (T, d, e) => (e < T.y ? 2 : d < T.x ? 1 : 0); // 0 亮、1 暗、2 黑
const tint = (u, l, y) => { const c = (v, i) => v.value.getComponent(i), g = u.uR ? smooth(u.uR.value.x, u.uR.value.y, y) : 0; return [0, 1, 2].map((i) => (!u.uT ? c(u.uB, i) : l === 2 ? c(u.uD, i) : l ? c(u.uS, i) + (c(u.uGs, i) - c(u.uS, i)) * g : c(u.uB, i) + (c(u.uG, i) - c(u.uB, i)) * g)); };
/** 沿著明暗界線把多邊形切成兩邊；只靠頂點色內插，界線會糊成鋸齒。mid(a, b, t) 給出邊上的新頂點 */
const cut = (poly, f, th, mid) => { const hi = [], lo = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], p = a[f] >= th; (p ? hi : lo).push(a); if (p !== b[f] >= th) { const m = mid(a, b, (th - a[f]) / (b[f] - a[f]), f); hi.push(m); lo.push(m); } }); return [hi, lo]; };
export async function buildGLB(binds) {
  const S = METER, H = B.ground, up = (p) => [p[0], -p[1], p[2]], scene = new THREE.Scene(), used = new Set([...ALL.keys()].filter((i) => i < BODY)); scene.name = 'Marguerite';
  for (const o of binds) o.W.forEach((w, k) => { for (let i = w > 0 ? o.J[k] : -1; i >= 0 && !used.has(i); i = ALL[i].parent) used.add(i); }); // 人形骨全留；頭髮、燕尾等只留有零件跟著動的
  const keep = [...ALL.keys()].filter((i) => used.has(i)), id = new Map(keep.map((i, k) => [i, k])), BONES = keep.map((i) => ({ ...ALL[i], parent: ALL[i].parent < 0 ? -1 : id.get(ALL[i].parent) })), re = (j) => Array.from(j, (i) => id.get(i) ?? 0);
  const bones = BONES.map((b) => Object.assign(new THREE.Bone(), { name: b.name }));
  BONES.forEach((b, i) => { const p = up(b.p), q = b.parent < 0 ? [0, -H, 0] : up(BONES[b.parent].p); bones[i].position.set(...p.map((v, k) => (v - q[k]) * S)); (b.parent < 0 ? scene : bones[b.parent]).add(bones[i]); }); scene.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), G = new Map(), light = (u, n, k) => lamb(n, u.uLight.value, k, 0.3); // 照網頁預設的固定光線烘
  for (const o of binds) { const u = uni(o), hex = [0, 1, 2].map((i) => Math.round(u.uB.value.getComponent(i) * 255).toString(16).padStart(2, '0')).join(''), key = hex + (u.uR && u.uG.value.distanceTo(u.uB.value) > 0.01 ? 'g' : u === VCOL ? 'v' : ''); if (!G.has(key)) G.set(key, { u, name: `${o.m.name}_${hex}`, l: [] }); G.get(key).l.push(o); }
  let tris = 0, verts = 0; const parts = [], nv = new THREE.Vector3();
  for (const g of G.values()) { const P = [], N = [], J = [], W = [], C = [], ix = []; let solidC = true; const base = [0, 1, 2].map((i) => Math.max(lin(g.u.uB.value.getComponent(i)), 1e-4));
    const color = (col) => { for (let a = 0; a < 3; a++) { const f = Math.min(1, lin(col[a]) / base[a]); C.push(Math.round(f * 65535)); if (f < 0.995) solidC = false; } C.push(65535); };
    const weights = (j, w) => { const k = W.length; let s = 0, m = 0; for (let a = 0; a < 4; a++) { const q = Math.round((w[a] ?? 0) * 65535); W.push(q); s += q; if (q > W[k + m]) m = a; J.push(q ? j[a] : 0); } W[k + m] += 65535 - s; };
    for (const o of g.l) { const a = o.m.geometry.attributes, u = uni(o), T = u.uT?.value, bk = u.uBk?.value ?? 1, c = a.position.count, q = a.position.array, r = a.normal.array, vc = a.aCol?.array, tri = o.m.geometry.index?.array, b = P.length / 3, Dv = new Float32Array(c), Ev = new Float32Array(c), L = new Uint8Array(c);
      for (let i = 0; i < c; i++) { nv.fromArray(r, i * 3); if (nv.lengthSq() < 1e-9) nv.set(0, 0, 1); nv.normalize(); P.push(q[i * 3] * S, (q[i * 3 + 1] + H) * S, q[i * 3 + 2] * S); N.push(nv.x, nv.y, nv.z);
        weights(re(o.J.subarray(i * 4, i * 4 + 4)), o.W.subarray(i * 4, i * 4 + 4)); if (T) { const s = a.aBias.getX(i); Dv[i] = light(u, nv, bk) + s; Ev[i] = light(u, nv, 0) + s; L[i] = level(T, Dv[i], Ev[i]); }
        color(u === VCOL ? [vc[i * 3], vc[i * 3 + 1], vc[i * 3 + 2]] : tint(u, L[i], q[i * 3 + 1])); }
      const at = (i) => ({ i, d: Dv[i], e: Ev[i], p: P.slice((b + i) * 3, (b + i) * 3 + 3), n: N.slice((b + i) * 3, (b + i) * 3 + 3), w: new Map([0, 1, 2, 3].filter((k) => W[(b + i) * 4 + k]).map((k) => [J[(b + i) * 4 + k], W[(b + i) * 4 + k] / 65535])) }), edge = new Map(), mix = (x, y, t) => x.map((v, k) => v + (y[k] - v) * t);
      const mid = (x, y, t, f) => { if (x.i > y.i) [x, y, t] = [y, x, 1 - t]; const key = x.i >= 0 ? `${x.i},${y.i},${f}` : null; if (key && edge.has(key)) return edge.get(key); const w = new Map(); for (const [z, k] of [[x, 1 - t], [y, t]]) for (const [j, v] of z.w) w.set(j, (w.get(j) ?? 0) + v * k); // 相鄰的三角形共用同一個新頂點，動起來不會裂開
        const z = { i: -1, d: x.d + (y.d - x.d) * t, e: x.e + (y.e - x.e) * t, p: mix(x.p, y.p, t), n: mix(x.n, y.n, t), w, out: [] }; if (key) edge.set(key, z); return z; };
      const put = (z, l) => { if (z.i >= 0) return z.i + b; if (z.out[l] === undefined) { z.out[l] = P.length / 3; P.push(...z.p); const k = Math.hypot(...z.n) || 1; N.push(...z.n.map((v) => v / k)); const w = [...z.w].sort((x, y) => y[1] - x[1]).slice(0, 4), s = w.reduce((x, y) => x + y[1], 0); weights(w.map((x) => x[0]), w.map((x) => x[1] / s)); color(tint(u, l, z.p[1] / S - H)); } return z.out[l]; };
      const n = tri ? tri.length : c; for (let i = 0; i < n; i += 3) { const [x, y, z] = tri ? [tri[i], tri[i + 1], tri[i + 2]] : [i, i + 1, i + 2]; if (L[x] === L[y] && L[y] === L[z]) { ix.push(x + b, y + b, z + b); continue; }
        const [rest, dark] = cut([at(x), at(y), at(z)], 'e', T.y, mid), [hi, lo] = cut(rest, 'd', T.x, mid); [hi, lo, dark].forEach((f, l) => { for (let k = 2; k < f.length; k++) ix.push(put(f[0], l), put(f[k - 1], l), put(f[k], l)); }); } }
    const n = P.length / 3, q = new THREE.BufferGeometry(), A = (a, s, z) => new THREE.BufferAttribute(a, s, z); q.setAttribute('position', A(new Float32Array(P), 3)); q.setAttribute('normal', A(new Float32Array(N), 3)); q.setAttribute('skinIndex', A(new Uint8Array(J), 4)); q.setAttribute('skinWeight', A(new Uint16Array(W), 4, true)); if (!solidC) q.setAttribute('color', A(new Uint16Array(C), 4, true)); q.setIndex(A(new Uint32Array(ix), 1));
    const m = new THREE.SkinnedMesh(q, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: !solidC })); m.material.color.setRGB(...base); m.material.name = m.name = g.name; m.bind(skel, new THREE.Matrix4()); scene.add(m); tris += ix.length / 3; verts += n; parts.push(g.name); }
  // 飄動：4 秒、首尾相同
  const ids = LINKS.flatMap((c) => c.ids).filter((i) => id.has(i)), tm = Array.from({ length: KEYS + 1 }, (_, i) => (i * LOOP[0]) / KEYS), val = ids.map(() => []); for (let f = 0; f <= KEYS; f++) { solve(null, tm[f % KEYS], 1, LOOP); ids.forEach((b, i) => val[i].push(...FK.q[b].toArray())); }
  const clip = new THREE.AnimationClip('HairDrift', LOOP[0], ids.map((b, i) => new THREE.QuaternionKeyframeTrack(ALL[b].name + '.quaternion', tm, val[i])));
  const ex = new GLTFExporter(), rest = []; ex.register((w) => ({ beforeParse() { const l = w.skins; l.push = function (o) { this.length ? rest.push(o) : (this[0] = o); return this.length; }; }, afterParse() { for (const o of rest) w.json.nodes[w.nodeMap.get(o)].skin = 0; } })); // 所有網格共用同一副骨架
  const glb = await ex.parseAsync(scene, { binary: true, animations: [clip], onlyVisible: true });
  return { glb, tris, verts, bones: bones.length, meshes: parts.length };
}
