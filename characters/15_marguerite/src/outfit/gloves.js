// 無指手套：前臂一截、手腕黑色束帶、手背一片，手心和手指露出來。指根兩個指環，其中一個鑲綠寶石。
import { B, FINGERS, armF, handP, handQ, pair, palmF } from '../body.js';
import { THREE, V, catmull, frame, mix, pchip, smooth, solid, surf, table } from '../lib.js';
import { smin } from '../nets.js';
import { CUFF } from './skin.js';
import { F, M, on, print } from './cloth.js';
const A = catmull(B.arm), N = B.arm.length - 1;
/** 繞手臂：t＝沿手臂 0~1，a＝角度（0 手背朝外的方向＝前方）、off 往外 */
const T = (t) => { const a = A(Math.max(0, t - 0.004)), b = A(Math.min(1, t + 0.004)); return V(b).sub(V(a)).normalize(); };
export const armAt = (a, t, off = 0) => { const p = A(t), d = T(t), f = new THREE.Vector3(0, 0, 1), z = f.addScaledVector(d, -f.dot(d)).normalize(), x = new THREE.Vector3().crossVectors(d, z).negate(), r = p[3] + off, q = V(p).addScaledVector(z, r * Math.cos(a)).addScaledVector(x, r * Math.sin(a)); return [q.x, -q.y, q.z]; };
const t0 = 8.16 / N, t1 = 9.94 / N; // 手套口 → 手腕
const sides = (fn) => { for (const s of [1, -1]) fn(s, (p) => [s * p[0], p[1], p[2]]); };
sides((s, m) => {
  surf({ name: 'glove', bind: 'body', mat: M.glove, nu: 40, nv: 34, closed: true, thick: 1.6, line: 1.3, S: (u, v) => m(armAt(u * 2 * Math.PI, mix(t0, t1, v), 2.2 + 0.7 * (1 - smooth(0, 0.1, v)))) });
  for (const [v, w, o] of [[0.012, 1.6, 3.4], [0.085, 1.1, 2.9]]) surf({ name: 'piping', bind: 'body', mat: M.metal, nu: 40, nv: 8, closed: true, line: 0.9, S: (u, k) => { const t = mix(t0, t1, v), q = k * 2 * Math.PI, L = 92; return m(armAt(u * 2 * Math.PI, t + (w * Math.cos(q)) / (L * N) * 1.6, o + w * Math.sin(q) * 0.7)); } });
  surf({ name: 'strap', bind: 'body', mat: M.shoe, nu: 40, nv: 10, closed: true, thick: 3, line: 1.3, S: (u, v) => m(armAt(u * 2 * Math.PI, mix(9.5 / N, 10.04 / N, v), 4.6 + 0.8 * Math.sin(v * Math.PI))) });
  // 手套口外側的渦卷
  const at = (x, y) => m(armAt(Math.PI / 2 + x / 21, t0 + (t1 - t0) * 0.05 + y / (52 * N), 3.1)), sp = Array.from({ length: 30 }, (_, i) => { const a = i * 0.42, r = 1 + i * 0.23; return [r * Math.cos(a), 4 + r * Math.sin(a), 1.5]; });
  print([{ stroke: sp }], at, F.piping, { off: 0.5, L: 1.6, ref: () => m([232, 444, -33].map((v, i) => [204, 452, -33][i])) });
});
// 手背那一片：手掌往外 1.6，只留手背側（手心露出來）；指根沿著關節切齊
const knuckle = (a) => 60 - 0.018 * (a - 4) ** 2; // 手套蓋到指根前
const Q = (f) => (x, y, z) => f(...handQ(x, y, z));
pair((x, y, z) => smin(palmF(x, y, z), armF(x, y, z), 6) - 1.6, [226, 510, -62], [312, 600, 16], 1.8, { name: 'glove', mat: M.glove, line: 1.1, soft: 1.2, smoothN: 2, cuts: [Q((d, a) => (d - knuckle(a)) * 0.9), Q((d, a, n) => (n - mix(24, 4.5, smooth(4, 22, d))) * 0.7), Q((d) => -4 - d), Q((d, a) => a - 20 - 0.5 * Math.max(0, 30 - d))] });
// 指環：食指的鑲綠寶石，中指一圈素的
const band = (i, a, b, mat, off) => sides((s, m) => { const c = catmull(FINGERS[i]); surf({ name: 'ring', bind: (s > 0 ? 'left' : 'right') + ['Index', 'Middle'][i] + 'Proximal', mat, nu: 26, nv: 6, closed: true, thick: 1.2, line: 0.9, S: (u, v) => { const t = mix(a, b, v), p = c(t), q = c(t + 0.01), d = V(q).sub(V(p)).normalize(), f = new THREE.Vector3(0, 0, 1), z = f.addScaledVector(d, -f.dot(d)).normalize(), x = new THREE.Vector3().crossVectors(d, z), g = u * 2 * Math.PI, r = p[3] + off, o = V(p).addScaledVector(z, r * Math.cos(g)).addScaledVector(x, r * Math.sin(g)); return m([o.x, -o.y, o.z]); } }); });
band(0, 0.34, 0.4, M.glove, 1.2); band(1, 0.37, 0.43, M.glove, 1.2);
sides((s, m) => { const q = FINGERS[0], p = handP([77, 20.6, -8.8, 0]), n = new THREE.Vector3(s * 0.84, 0.48, 0.1).normalize(); solid(new THREE.SphereGeometry(2.7, 16, 12).scale(1, 1.3, 0.6), frame(m(p), n), { name: 'gem', bind: (s > 0 ? 'left' : 'right') + 'IndexProximal', mat: M.gem, line: 0.8, smooth: true }); });
