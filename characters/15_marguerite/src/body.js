// 身體：軀幹曲面（衣服也貼著它長）、手臂、手、腿的距離場，以及「露在外面的皮膚」。衣服底下不建模，所以檔案裡沒有身體可以翻出來。
import { body as B } from './shape.js';
export { B };
import { D2R, THREE, catmull, clamp, emit, quick, smooth, spow, table } from './lib.js';
import { grid, rod, smin } from './nets.js';

// ---------- 軀幹 ----------
const T0 = B.trunk[0][0], T1 = B.trunk.at(-1)[0], P = B.power, [tw, tf, tb] = table(B.trunk).map((f) => quick(f, T0, T1));
/** 胸口隆起：左右各一個，上緩下急 */
export const bust = (x, y, [bx, by, rx, up, low, h] = B.bust) => { const t = (y - by) / (y < by ? up : low); if (t * t > 11) return 0; const k = Math.exp(-t * t) * h; return k * (Math.exp(-(((x - bx) / rx) ** 2)) + Math.exp(-(((x + bx) / rx) ** 2))); };
/** 一組 [半寬, 前, 後] 內插 -> (角度, y, 往外) 的曲面點。角度 0 正前、90 畫面右、180 正後。.front(x, y, 往外)＝正面看到的 (x, y) 落在曲面哪裡；.deg(x, y)＝那一點的角度 */
export const ringAt = ([w, f, b], p = P, lift = bust) => {
  const put = (s, c, y, off) => { const m = (f(y) + b(y)) / 2, r = (f(y) - b(y)) / 2, x = (w(y) + off) * spow(s, 2 / p), z = m + (r + off) * spow(c, 2 / p); return [x, y, z + (c > 0 && lift ? lift(x, y) * smooth(0, 0.35, c) : 0)]; };
  const at = (deg, y, off = 0) => put(Math.sin(deg * D2R), Math.cos(deg * D2R), y, off), sn = (x, y, off) => spow(clamp(x / (w(y) + off), -1, 1), p / 2);
  at.front = (x, y, off = 0) => { const s = sn(x, y, off); return put(s, Math.sqrt(Math.max(0, 1 - s * s)), y, off); };
  at.back = (x, y, off = 0) => { const s = sn(x, y, off); return put(s, -Math.sqrt(Math.max(0, 1 - s * s)), y, off); };
  at.deg = (x, y, off = 0) => Math.asin(sn(x, y, off)) / D2R; return at; };
export const trunkAt = ringAt([tw, tf, tb]);
export const trunkF = (x, y, z) => { const c = clamp(y, T0 + 2, T1 - 8), a = tw(c), m = (tf(c) + tb(c)) / 2, b = (tf(c) - tb(c)) / 2, q = z > m ? z - bust(x, c) * smooth(0, 0.35, (z - m) / b) : z, k = (Math.abs(x / a) ** P + Math.abs((q - m) / b) ** P) ** (1 / P), d = (k - 1) * Math.min(a, b), e = Math.abs(y - c); return d > 0 ? Math.hypot(d, e) : Math.max(d, e - 14); };

// ---------- 四肢的距離場（x 取絕對值，左右共用） ----------
/** 沿曲線的圓棒。先用粗段找最近的一段，再到那附近的細段上精算：又快又沒有接頭的凸起。.out(x,y,z)＝從中心線往外的方向，當法線用最平滑 */
export const limb = (rows, n = 5) => { const c = catmull(rows), N = rows.length - 1, fine = Array.from({ length: N * n + 1 }, (_, i) => c(i / (N * n)));
  const near = (x, y, z) => { let d = 1e9, k = 0; for (let i = 0; i < N; i++) { const q = rod(x, y, z, rows[i], rows[i + 1]); if (q < d) { d = q; k = i; } } return [d, k]; };
  const f = (x, y, z) => { let [d, k] = near(x, y, z); if (d > 24) return d - 1; d = 1e9; for (let i = Math.max(0, k * n - 3); i < Math.min(N * n, k * n + n + 3); i++) d = Math.min(d, rod(x, y, z, fine[i], fine[i + 1])); return d; };
  f.out = (x, y, z) => { const k = near(x, y, z)[1], g = (t) => { const q = c(t); return (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; }; let a = Math.max(0, (k - 1) / N), b = Math.min(1, (k + 2) / N); for (let i = 0; i < 26; i++) { const p = a + (b - a) * 0.382, q = a + (b - a) * 0.618; g(p) < g(q) ? (b = q) : (a = p); } const q = c((a + b) / 2), v = [x - q[0], y - q[1], z - q[2]], l = Math.hypot(...v) || 1; return v.map((w) => w / l); };
  return f; };
const H = B.hand, len = Math.hypot(...H.along), D = H.along.map((v) => v / len), NP = [-D[1], D[0], 0]; // D 往指尖、NP 往手心、z 往拇指側
/** 手的座標 [往指尖, 往拇指側, 往手心] <-> 世界座標 */
export const handP = ([d, a, n, r]) => [H.wrist[0] + D[0] * d + NP[0] * n, H.wrist[1] + D[1] * d + NP[1] * n, H.wrist[2] + a, r];
export const handQ = (x, y, z) => { const p = [x - H.wrist[0], y - H.wrist[1]]; return [p[0] * D[0] + p[1] * D[1], z - H.wrist[2], p[0] * NP[0] + p[1] * NP[1]]; };
export const FINGERS = H.fingers.map((f) => f.map(handP));
const seg = (x, y, z, L, a, b, k) => { let d = 1e9; for (let i = a; i < b; i++) d = smin(d, rod(x, y, z, L[i], L[i + 1]), k); return d; };
export const armF = limb(B.arm), legF = limb(B.leg);
export const palmF = (x, y, z) => { let d = seg(x, y, z, FINGERS[0], 0, 1, 1); for (let i = 1; i < 4; i++) d = smin(d, seg(x, y, z, FINGERS[i], 0, 1, 1), 7); return smin(d, seg(x, y, z, FINGERS[4], 0, 1, 1), 9); };
/** 手掌、手指交界的縫有多深（0＝不在縫裡） */
export const creaseF = (x, y, z) => { let a = 1e9; for (let i = 0; i < 5; i++) a = Math.min(a, seg(x, y, z, FINGERS[i], 0, FINGERS[i].length - 1, 1.2)); return Math.max(0, a - handF(x, y, z)); };
export const fingerF = (x, y, z, i) => seg(x, y, z, FINGERS[i], 1, FINGERS[i].length - 1, 1.2);
export const handF = (x, y, z) => { let h = palmF(x, y, z); for (let i = 0; i < 5; i++) h = smin(h, fingerF(x, y, z, i), i === 4 ? 5 : 2.4); return h; };
/** 手上一點從最近的手指（或手掌）中心線往外的方向 */
const FL = FINGERS.map((r) => limb(r, 2)); export const handOut = (x, y, z) => { let d = 1e9, k = 0; FL.forEach((f, i) => { const v = f(x, y, z); if (v < d) { d = v; k = i; } }); return FL[k].out(x, y, z); };
export const footF = (x, y, z) => { const c = 63.6, w = smooth(1352, 1384, y), X = c + (x - c) * (1 - (1 - B.foot.wide) * w); return smin(seg(X, y, z, B.foot.toe, 0, 3, 6), seg(X, y, z, B.foot.heel, 0, 1, 1), 14); };
export const shoulderF = (x, y, z) => smin(trunkF(x, y, z), armF(Math.abs(x), y, z), 11);
export const distTrunk = trunkF, distArm = (x, y, z) => { let d = armF(x, y, z); if (y > H.wrist[1] - 30) d = Math.min(d, handF(x, y, z)); return d; };

// ---------- 距離場 -> 左右一對網格 ----------
const gradOf = (q, p, e = 0.05) => { const v = [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return q(...a) - q(...b); }), l = Math.hypot(...v) || 1; return [v.map((x) => x / l), l / 2 / e || 1]; };
/** 沿著 c = 0 把網格裁開，只留 c < 0 的一側。切口上的點記下朝外的方向，之後長出一圈厚度 */
function trim(g, c, f) { const { P, N, G } = g, v = P.map((p) => c(...p)), E = new Map(), R = [];
  const cross = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; if (E.has(k)) return E.get(k); let [i, o] = v[a] <= 0 ? [a, b] : [b, a], s = 0, t = 1; const at = (q) => P[i].map((x, m) => x + (P[o][m] - x) * q); for (let n = 0; n < 12; n++) { const m = (s + t) / 2; c(...at(m)) <= 0 ? (s = m) : (t = m); }
    const q = at(s); for (let n = 0; n < 3; n++) for (const h of [f, c]) { const d = h(...q), [w, l] = gradOf(h, q); for (let m = 0; m < 3; m++) q[m] -= (w[m] * d) / l; }
    const n = N[i].map((x, m) => x + (N[o][m] - x) * s), nl = Math.hypot(...n) || 1, u = n.map((x) => x / nl), w = gradOf(c, q)[0], d = w[0] * u[0] + w[1] * u[1] + w[2] * u[2], z = w.map((x, m) => x - u[m] * d), zl = Math.hypot(...z) || 1; E.set(k, P.length); P.push(q); N.push(u); G.push(z.map((x) => x / zl)); return P.length - 1; };
  for (let i = 0; i < g.T.length; i += 3) { let t = [g.T[i], g.T[i + 1], g.T[i + 2]]; const n = t.filter((k) => v[k] > 0).length; if (n === 3) continue; if (!n) { R.push(...t); continue; } while (n === 1 ? v[t[0]] <= 0 : v[t[0]] > 0) t = [t[1], t[2], t[0]]; const x = cross(t[0], t[1]), y = cross(t[0], t[2]); n === 1 ? R.push(x, t[1], t[2], x, t[2], y) : R.push(t[0], x, y); }
  g.T = R; }
/** 距離場 f 的表面放進場景，左右各一份。cuts：拿來裁的面（正的一側裁掉），切口長出 rim 厚的邊；lineAt(x, y, z)：描邊的比例；keep(p)：這個頂點要不要留（三角形三個點都不留才刪掉） */
export function pair(f, lo, hi, h, o) {
  const g = grid(f, lo, hi, h, o.soft); let { P: L, T, N } = g;
  for (let k = 0; k < (o.smoothN ?? 0); k++) { const A = N.map((n) => [...n]); for (let i = 0; i < T.length; i += 3) for (let j = 0; j < 3; j++) { const a = T[i + j], b = T[i + ((j + 1) % 3)]; for (let m = 0; m < 3; m++) { A[a][m] += N[b][m]; A[b][m] += N[a][m]; } } N = A.map((n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }); } // 沿網格的邊把法線抹平，明暗交界才會是一條乾淨的線
  if (o.normal) N = N.map((n, i) => { const [m, w] = o.normal(...L[i]); if (!w) return n; const v = n.map((q, k) => q + (m[k] - q) * w), l = Math.hypot(...v) || 1; return v.map((q) => q / l); });
  const q = { P: L, N, T, G: L.map(() => null) }; for (const c of o.cuts ?? []) trim(q, c, f); T = q.T; const G = q.G, U = N.map((n, i) => (G[i] ? n.map((x, m) => x + G[i][m]) : n));
  if (o.cuts) { const M = new Map(); for (let i = 0; i < T.length; i += 3) for (let j = 0; j < 3; j++) { const a = T[i + j], b = T[i + ((j + 1) % 3)], k = b * 1e7 + a; M.has(k) ? M.delete(k) : M.set(a * 1e7 + b, [a, b]); } // 只被一個三角形用到的邊＝切口
    const D = new Map(), dup = (i) => { if (!D.has(i)) { const z = G[i], n = N[i], a = L.length; for (const t of [0, o.rim ?? 1.6]) { L.push(L[i].map((x, m) => x - n[m] * t)); N.push(z); U.push(t ? z : z.map((x, m) => x + n[m])); } D.set(i, a); } return D.get(i); };
    for (const [a, b] of M.values()) if (G[a] && G[b]) { const x = dup(a), y = dup(b); T.push(x, x + 1, y, y, x + 1, y + 1); } }
  if (o.keep) { const k = L.map(o.keep), R = []; for (let i = 0; i < T.length; i += 3) if (k[T[i]] || k[T[i + 1]] || k[T[i + 2]]) R.push(T[i], T[i + 1], T[i + 2]); T = R; }
  const id = new Map(), use = []; for (const t of T) if (!id.has(t)) { id.set(t, use.length); use.push(t); } // 刪掉沒用到的點：藏起來的部分不會留在檔案裡
  return (o.sides ?? [1, -1]).map((s) => { const pos = [], nor = [], out = [], ix = []; for (const i of use) { const [x, y, z] = L[i], n = N[i], u = U[i], l = (Math.hypot(...u) || 1) / (o.lineAt?.(x, y, z) ?? 1); pos.push(s * x, -y, z); nor.push(s * n[0], -n[1], n[2]); out.push((s * u[0]) / l, -u[1] / l, u[2] / l); } for (let i = 0; i < T.length; i += 3) { const a = id.get(T[i]), b = id.get(T[i + 1]), c = id.get(T[i + 2]); s > 0 ? ix.push(a, b, c) : ix.push(a, c, b); }
    return emit(pos, nor, out, use.map((i) => o.bias?.(L[i], N[i]) ?? 0), new Array(use.length * 2).fill(0), ix, { bind: 'body', ...o }); });
}
/** 從 p 沿 d 方向走到距離場 f = 0 的地方（圖案要貼在一體成形的零件上時用）；從旁邊擦過去的，就近貼到表面上 */
export const march = (f, p, d, max = 420) => { let t = 0, best = 1e9, tb = 0; const at = (t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; for (let i = 0; i < 90 && t < max; i++) { const v = f(...at(t)); if (v < best) { best = v; tb = t; } if (v < 0.02) break; t += Math.max(v, 0.05) * 0.92; }
  let q = at(tb); if (best > 0.05) for (let i = 0; i < 6; i++) { const v = f(...q), n = normalAt(f, q); q = [q[0] - n.x * v, q[1] + n.y * v, q[2] - n.z * v]; } return q; };
export const normalAt = (f, p, e = 0.6) => { const g = [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return f(...a) - f(...b); }); return new THREE.Vector3(g[0], -g[1], g[2]).normalize(); };
