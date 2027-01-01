import { surf, strap, ink, leaf, taper, profile, loft, tube, tubeS, solid, frame, T, normalAt, cel, flat, M, V, THREE, mix, clamp, smooth, pchip, catmull, D2R, GROUND, mirrorAt, root } from './lib.js';
/** 曲面上的局部座標：on(x,y) -> { p:[x,row,z], n:Vector3 }；沒給就用平面 */
const flatOn = (p, n, up) => { const F = frame(p, n, up), m = n.clone().normalize(); return (x, y) => { const w = new THREE.Vector3(x, y, 0).applyMatrix4(F); return { p: [w.x, GROUND - w.y, w.z], n: m }; }; };
const lift = (on) => (x, y, z) => { const { p, n } = on(x, y); return [p[0] + n.x * z, p[1] - n.y * z, p[2] + n.z * z]; };
/** 由曲面函式 f(x,y)->[x,row,z] 做出 on；c 為朝內的參考點 */
export const onSurf = (f, c) => (x, y) => { const e = 0.5, p = f(x, y), n = V(f(x + e, y)).sub(V(f(x - e, y))).cross(V(f(x, y + e)).sub(V(f(x, y - e)))).normalize(); if (n.dot(V(p).sub(V(c))) < 0) n.negate(); return { p, n }; };
const metalShine = flat([232, 232, 240]);
export function buckle(p, n, w, h, up, o = {}) {
  const t = o.t ?? 5.5, L = lift(o.on ?? flatOn(p, n, up)), k = Math.min(1, w / 40), D = o.depth ?? mix(3, 4.2, k), z0 = o.on ? 0.2 : -0.6; // D：框的厚度
  const X = (w - t) / 2, Y = (h - t) / 2, r = Math.min(3.2, t * 0.7), P = []; // 框的中心線：小圓角矩形
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (const a of [0, 18, 36, 54, 72, 90]) { const q = (a0 + a) * D2R; P.push([sx * (X - r) + r * Math.cos(q), sy * (Y - r) + r * Math.sin(q), Math.cos(q), Math.sin(q)]); }
  const R = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], m = i % 6 === 5 ? 5 : 1; for (let j = 0; j < m; j++) R.push(a.map((x, c) => mix(x, b[c], j / m))); }); R.push(R[0]);
  const N = R.length - 1, path = (v) => { const f = clamp(v, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return R[i].map((x, c) => mix(x, R[i + 1][c], f - i)); };
  const bar = (u, g) => { const a = u * Math.PI * 2, e = (x) => Math.sign(x) * Math.abs(x) ** 0.5; return [e(Math.cos(a)) * (t / 2) * g, z0 + D / 2 + e(Math.sin(a)) * (D / 2) * g]; }; // 方中帶圓的斷面
  surf({ name: 'buckle', mat: M.metal, nu: 12, nv: N, closed: true, line: 1, S: (u, v) => { const [x, y, a, b] = path(v), [d, z] = bar(u, 1); return L(x + a * d, y + b * d, z); } });
  // 金屬框左上角高光（賽璐璐切面反光，讓扣環更有立體金屬感）
  surf({ name: 'pin', mat: metalShine, nu: 4, nv: 16, line: 0, S: (u, v) => { const [x, y, a, b] = path(mix(0.2, 0.44, v)), w2 = t * 0.22 * Math.sin(Math.PI * v) ** 0.5; return L(x + a * (u - 0.5) * w2 * 2, y + b * (u - 0.5) * w2 * 2, z0 + D + 0.25); } });
  // 扣針：官方只畫一小截，圓頭壓在左框內緣
  const px = w * 0.21, py = h * 0.1, c = catmull([[-X - t * 0.34, 0.62], [-X - t * 0.1, 0.92], [-X + px * 0.35, 0.96], [-X + px * 0.7, 1.05], [-X + px * 0.94, 0.8], [-X + px, 0.3]]);
  surf({ name: 'pin', mat: M.metal, nu: 16, nv: 14, closed: true, cap0: 1, cap1: 1, line: 1, S: (u, v) => { const [x, g] = c(v), a = u * Math.PI * 2; return L(x, Math.cos(a) * py * g, z0 + D * 0.85 + Math.sin(a) * D * 0.5 * g); } });
}
