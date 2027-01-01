// 距離場 → 一體成形的網格（surface nets）。身體、手、圓滾滾的髮飾用：零件之間是真的連在一起，不是互插。
import { emit } from './lib.js';
export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** 兩端半徑不同的圓棒：a、b = [x, y, z, 半徑] */
export const rod = (x, y, z, a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.min(1, Math.max(0, (px * X + py * Y + pz * Z) / (X * X + Y * Y + Z * Z || 1))); return len3(px - X * t, py - Y * t, pz - Z * t) - (a[3] + (b[3] - a[3]) * t); };
const grad = (f, x, y, z, e) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
/** f(x,y,z) 的零等值面 -> { P 頂點, N 法線, T 三角形 }；lo、hi 範圍，h 格距（座標和其他地方相同：y 往下） */
export function grid(f, lo, hi, h, soft) {
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), [a, b, c] = n, F = new Float32Array(a * b * c), id = (i, j, k) => i + a * (j + b * k), far = h * B * 1.75, e = soft ?? h * 0.6;
  for (let k = 0; k < c; k += B) for (let j = 0; j < b; j += B) for (let i = 0; i < a; i += B) { const d = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), skip = Math.abs(d) > far; // 離表面太遠的大格整格略過
    for (let r = k; r < Math.min(c, k + B); r++) for (let q = j; q < Math.min(b, j + B); q++) for (let p = i; p < Math.min(a, i + B); p++) F[id(p, q, r)] = skip ? d : f(lo[0] + p * h, lo[1] + q * h, lo[2] + r * h); }
  const cell = new Int32Array(a * b * c).fill(-1), P = [], N = [], T = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = []; for (let i = 0; i < 8; i++) for (const q of [1, 2, 4]) if (!(i & q)) E.push([i, i | q]);
  for (let k = 0; k < c - 1; k++) for (let j = 0; j < b - 1; j++) for (let i = 0; i < a - 1; i++) { const v = C.map((q) => F[id(i + q[0], j + q[1], k + q[2])]); let m = 0; for (const x of v) if (x < 0) m++; if (!m || m === 8) continue;
    const s = [0, 0, 0]; let w = 0; for (const [p, q] of E) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); for (let m = 0; m < 3; m++) s[m] += C[p][m] + (C[q][m] - C[p][m]) * t; w++; }
    let p = [lo[0] + (i + s[0] / w) * h, lo[1] + (j + s[1] / w) * h, lo[2] + (k + s[2] / w) * h]; for (let r = 0; r < 2; r++) { const q = grad(f, ...p, 0.05), d = Math.max(-h * 0.5, Math.min(h * 0.5, f(...p))); p = p.map((x, m) => x - q[m] * d); }
    cell[id(i, j, k)] = P.length; P.push(p); N.push(grad(f, ...p, e)); }
  const tri = (p, q, r) => { const A = P[p], X = P[q], Y = P[r], u = X.map((v, i) => v - A[i]), v = Y.map((w, i) => w - A[i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; let d = 0; for (const m of [p, q, r]) for (let k = 0; k < 3; k++) d += x[k] * N[m][k]; d > 0 ? T.push(p, r, q) : T.push(p, q, r); }; // y 往下，繞序要反過來
  const O = [1, a, a * b]; for (let k = 1; k < c - 1; k++) for (let j = 1; j < b - 1; j++) for (let i = 1; i < a - 1; i++) { const z = id(i, j, k); for (let m = 0; m < 3; m++) if (F[z] < 0 !== F[z + O[m]] < 0) { const u = O[(m + 1) % 3], v = O[(m + 2) % 3], q = [cell[z], cell[z - u], cell[z - u - v], cell[z - v]]; if (q.some((x) => x < 0)) continue; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } }
  return { P, N, T };
}
/** 同上，直接放進場景 */
export function nets(f, lo, hi, h, o) { const { P, N, T } = grid(f, lo, hi, h, o.soft), pos = P.flatMap((p) => [p[0], -p[1], p[2]]), nor = N.flatMap((p) => [p[0], -p[1], p[2]]); return emit(pos, nor, nor, P.map((p, i) => o.bias?.(p, N[i]) ?? 0), new Array(P.length * 2).fill(0), T, o); }
