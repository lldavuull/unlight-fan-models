// 距離場 → 一體成形的網格（surface nets）。手與髮飾用：指根、耳根都是真的連在一起，不是零件互插
import { THREE, emit, LIGHT, FAST } from './lib.js';
export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
/** 兩端半徑不同的圓棒 */
export const rod = (x, y, z, a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * X + py * Y + pz * Z) / (X * X + Y * Y + Z * Z))); return len3(px - X * t, py - Y * t, pz - Z * t) - (a[3] + (b[3] - a[3]) * t); };
export const grad = (f, x, y, z, e = 0.05) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l]; };
/** f(x,y,z) 的零等值面；lo/hi 範圍、h 格距 → { P, N, T } */
export function nets(f, lo, hi, h, e = h * 0.6, sm = 0) { // e：取法線的步距，大一點明暗界線較平順
  if (FAST) h *= 2.02; else if (LIGHT) h *= 1.72;
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), [a, b, c] = n, F = new Float32Array(a * b * c).fill(1e3), id = (i, j, k) => i + a * (j + b * k);
  // 先看大格中心，離表面太遠的整格略過
  const far = h * B * 1.75;
  for (let k = 0; k < c; k += B) for (let j = 0; j < b; j += B) for (let i = 0; i < a; i += B) {
    const d = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), skip = Math.abs(d) > far;
    for (let r = k; r < Math.min(c, k + B); r++) for (let q = j; q < Math.min(b, j + B); q++) for (let p = i; p < Math.min(a, i + B); p++) F[id(p, q, r)] = skip ? d : f(lo[0] + p * h, lo[1] + q * h, lo[2] + r * h); }
  const cell = new Int32Array(a * b * c).fill(-1), P = [], N = [], T = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = []; for (let i = 0; i < 8; i++) for (const q of [1, 2, 4]) if (!(i & q)) E.push([i, i | q]);
  const G = C.map((o) => id(...o)), [g1, g2, g3, g4, g5, g6, g7] = G.slice(1);
  for (let k = 0; k < c - 1; k++) for (let j = 0; j < b - 1; j++) for (let i = 0; i < a - 1; i++) {
    const z = id(i, j, k), n0 = F[z] < 0; if (F[z + g1] < 0 === n0 && F[z + g2] < 0 === n0 && F[z + g3] < 0 === n0 && F[z + g4] < 0 === n0 && F[z + g5] < 0 === n0 && F[z + g6] < 0 === n0 && F[z + g7] < 0 === n0) continue; // 八個角同側：沒有表面
    const v = G.map((o) => F[z + o]);
    let s = [0, 0, 0], w = 0; for (const [p, q] of E) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); for (let m = 0; m < 3; m++) s[m] += C[p][m] + (C[q][m] - C[p][m]) * t; w++; }
    let p = [lo[0] + (i + s[0] / w) * h, lo[1] + (j + s[1] / w) * h, lo[2] + (k + s[2] / w) * h]; for (let r = 0; r < 2; r++) { const g = grad(f, ...p), d = Math.max(-h * 0.5, Math.min(h * 0.5, f(...p))); p = p.map((x, e) => x - g[e] * d); }
    cell[id(i, j, k)] = P.length; P.push(p); N.push(grad(f, ...p, e)); }
  const tri = (p, q, r) => { const A = P[p], X = P[q], Y = P[r], u = [X[0] - A[0], X[1] - A[1], X[2] - A[2]], v = [Y[0] - A[0], Y[1] - A[1], Y[2] - A[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; let d = 0; for (const m of [p, q, r]) for (let e = 0; e < 3; e++) d += x[e] * N[m][e]; d < 0 ? T.push(p, r, q) : T.push(p, q, r); };
  const O = [1, a, a * b]; for (let k = 1; k < c - 1; k++) for (let j = 1; j < b - 1; j++) for (let i = 1; i < a - 1; i++) { const z = id(i, j, k); for (let e = 0; e < 3; e++) if (F[z] < 0 !== F[z + O[e]] < 0) {
    const u = O[(e + 1) % 3], v = O[(e + 2) % 3], q = [cell[z], cell[z - u], cell[z - u - v], cell[z - v]]; if (q.some((x) => x < 0)) continue; const D = (a, b) => len3(P[a][0] - P[b][0], P[a][1] - P[b][1], P[a][2] - P[b][2]); if (D(q[0], q[2]) <= D(q[1], q[3])) { tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } else { tri(q[0], q[1], q[3]); tri(q[1], q[2], q[3]); } // 取短對角線，輪廓才平順
    } }
  const smN = FAST ? Math.min(sm, 2) : LIGHT ? Math.min(sm, 3) : sm;
  for (let q = 0; q < smN; q++) { const A = N.map((n) => [...n]); for (let t = 0; t < T.length; t += 3) for (let u = 0; u < 3; u++) for (let m = 0; m < 3; m++) A[T[t + u]][m] += 0.5 * (N[T[t + (u + 1) % 3]][m] + N[T[t + (u + 2) % 3]][m]); A.forEach((n, i) => { const l = Math.hypot(...n) || 1; N[i] = n.map((x) => x / l); }); } // 鄰點平均，明暗界線不起波浪
  return { P, N, T };
}
/** 放到世界：pt(p)->Vector3（模型座標，y 向上）、dir(n)->Vector3；mirror 表示座標框是左手系，三角形要翻面 */
export function place(m, pt, dir, o) {
  const pos = [], nor = [], bias = [], idx = o.mirror ? m.T.map((_, i, T) => T[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]) : [...m.T];
  m.P.forEach((p, i) => { const v = pt(p), n = dir(m.N[i]); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); bias.push(o.bias ? o.bias(p, m.N[i]) : 0); });
  return emit(pos, nor, nor, bias, new Array(m.P.length * 2).fill(0), idx, o);
}
export { THREE };
