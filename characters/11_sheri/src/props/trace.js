// 描圖工具：相機是從官方圖的對應點解出來的，把圖上的像素沿視線投到模型表面，畫在圖上哪裡，模型從同一個角度看就在哪裡。
// F(x,y,z)：距離場，外面為正；點都是 [x,y,z]，y 向上（配件自己的座標）。
import { emit, catmull, mix, smooth, clamp } from '../lib.js';
import { grad, nets } from '../nets.js';
const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export { dot, cross };
/** 橢球：c 中心、r 三個半徑 */
export const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.sqrt(a * a + b * b + d * d), g = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2); return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g; };
/** 一張官方圖的相機。az/el/roll 度、s 每像素幾單位、o 原點在圖上的像素、dist 透視時相機到原點那一層的距離（0＝正交）、c 主點 */
export function view({ az, el, roll = 0, s, o, dist = 0, c = o, p = [0, 0, 0] }) {
  const a = az * D, e = el * D, r = roll * D, z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x0 = [Math.cos(a), 0, -Math.sin(a)], y0 = cross(z, x0), x = add(x0.map((v) => v * Math.cos(r)), y0, Math.sin(r)), y = add(y0.map((v) => v * Math.cos(r)), x0, -Math.sin(r));
  const at = (u, v, h) => add(add(add(p, x, (u - o[0]) * s), y, -(v - o[1]) * s), z, h), eye = dist ? add(add(add(p, x, (c[0] - o[0]) * s), y, -(c[1] - o[1]) * s), z, dist) : null;
  return { x, y, z, s, eye, ray: (u, v) => (dist ? { o: eye, d: unit(add(at(u, v, 0), eye, -1)) } : { o: at(u, v, 3000), d: z.map((q) => -q) }),
    px: (q) => { const w = add(q, p, -1); if (!dist) return [o[0] + dot(w, x) / s, o[1] - dot(w, y) / s]; const g = add(q, eye, -1), k = dist / -dot(g, z); return [c[0] + (dot(g, x) * k) / s, c[1] - (dot(g, y) * k) / s]; } };
}
/** 沿射線走到表面；差一點沒碰到的，取最近的地方貼上去 */
export function hit(F, { o, d }, t0 = 0, t1 = 9000) { let t = t0, best = 1e9, bt = 0; for (let i = 0; i < 400 && t < t1; i++) { const p = add(o, d, t), f = F(...p); if (f < best) { best = f; bt = t; } if (f < 0.02) return p; t += Math.max(0.05, f * 0.85); } return snap(F, add(o, d, bt)); }
/** 把附近的點貼到表面 */
export function snap(F, p, n = 8) { for (let i = 0; i < n; i++) { const f = F(...p); if (Math.abs(f) < 0.01 || !(Math.abs(f) < 400)) break; /* 太大＝剛好落在橢球的中心，算式在那裡沒有意義 */ p = add(p, grad(F, ...p, 0.2), -f); } return p; }
/** 從裡面一點 c 往 d 方向，最外面的表面 */
export const outward = (F, c, d, R = 400) => hit(F, { o: add(c, d, R), d: d.map((v) => -v) }, 0, R);
/** 沿表面鋪一塊格子：at(u,v) → 表面上的點；k 浮起多少（可以是函式）。法線直接用距離場的，明暗和底下的皮一致 */
export function sheet(F, nu, nv, at, o) {
  const P = [], N = [], B = [], UV = [], I = [], W = nu + 1, k = o.k ?? 0.5, e = o.e ?? 0.6;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = o.closed && i === nu ? 0 : i / nu, v = j / nv, p = at(u, v), n = grad(F, ...p, e), q = add(p, n, typeof k === 'function' ? k(u, v) : k); P.push(...q); N.push(...n); B.push(typeof o.bias === 'function' ? o.bias(u, v, q, n) : o.bias ?? 0); UV.push(u, v); }
  let s = 0; const V = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; s += dot(cross(add(V(b), V(a), -1), add(V(c), V(a), -1)), [N[a * 3], N[a * 3 + 1], N[a * 3 + 2]]); I.push(a, b, d, a, d, c); }
  if (s < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  return emit(P, N, N, B, UV, I, { line: 0, ...o });
}
/** 畫在表面上的一筆：L＝[[點, 寬], …]（點已在表面附近），兩頭收尖或平頭 */
export function stroke(F, L, o) {
  const C = catmull(L.map(([p, w]) => [...p, w])), n = o.n ?? Math.max(4, Math.round(L.length * 4)), Q = []; for (let i = 0; i <= n; i++) { const [x, y, z, w] = C(i / n), p = snap(F, [x, y, z]); Q.push({ p, w: Math.max(0, w), n: grad(F, ...p, o.e ?? 0.6) }); }
  Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)].p, b = Q[Math.min(n, i + 1)].p; q.s = unit(cross(q.n, add(b, a, -1))); });
  return sheet(F, o.m ?? 2, n, (u, v) => { const q = Q[Math.round(v * n)]; return snap(F, add(q.p, q.s, (u - 0.5) * q.w), 4); }, { k: 0.4, ...o });
}
/** 圖上描的一筆：pts＝[[x, y, 寬（像素）], …] */
export const draw = (F, V, pts, o) => stroke(F, pts.map(([x, y, w]) => [hit(F, V.ray(x, y)), (w ?? 10) * V.s]), o);
/** 圖上描的一塊（從中心看得到整條邊的形狀）：b＝邊界像素，c＝中心，r0/r1 可以只取外圈 */
export function blob(F, V, b, o) { const E = catmull([...b, b[0]]), c = o.c ?? [0, 1].map((k) => b.reduce((s, p) => s + p[k], 0) / b.length), nu = o.nu ?? b.length * 5, nv = o.nv ?? 6; return sheet(F, nu, nv, (u, v) => { const e = E(u), r = 1 - v; return hit(F, V.ray(mix(c[0], e[0], r), mix(c[1], e[1], r))); }, { closed: true, ...o }); }
/** 距離場做成一整片皮。o.bias(p, n)：明暗；o.rim＝{ mat, w, at(p, n) } 或一串：at 是 1 的地方，輪廓裡面夾一線亮邊（w 是描邊粗細的幾倍），黑線往外讓開；o.hush(p)：是 1 的地方不描邊（凹進去的縫裡，描邊會冒出碎屑）；o.net：現成的網格 */
export function skin(F, lo, hi, h, o) {
  const m = o.net ?? nets(F, lo, hi, h, o.e ?? h * 0.8, o.sm ?? 1), P = m.P.flat(), N = m.N.flat(), B = m.P.map((p, i) => (o.bias ? o.bias(p, m.N[i]) : 0)), uv = new Array(m.P.length * 2).fill(0), R = o.rim ? [o.rim].flat() : [], K = R.map((r) => m.N.map((n, i) => r.w * r.at(m.P[i], n))), Q = m.P.map((p) => (o.hush ? 1 - o.hush(p) : 1)), out = (k) => m.N.flatMap((n, i) => n.map((v) => v * k(i) * Q[i]));
  R.forEach((r, j) => { const T = []; for (let i = 0; i < m.T.length; i += 3) if (K[j][m.T[i]] + K[j][m.T[i + 1]] + K[j][m.T[i + 2]] > 0) T.push(m.T[i], m.T[i + 1], m.T[i + 2]); if (T.length) emit(P, N, out((i) => K[j][i]), B, uv, T, { mat: r.mat, line: 0, name: 'rim' }); }); return emit(P, N, R.length || o.hush ? out((i) => 1 + Math.max(0, ...K.map((k) => k[i]))) : N, B, uv, [...m.T], o);
}
/** 從現成的網格 m 剪下 f＞0 的部分，浮起 k 貼回去：邊就是 f＝0 那條線，剪得整整齊齊，也不會和底下的皮互相穿插。o.wall：邊上往下補一道牆（布的厚度）用的材質，用黑的就是一條描邊。描邊的殼在剪開的地方要封口（那一圈小三角形在皮上沒有面積，只有描邊往外推的時候才立起來），不然從側面會透光 */
export function cut(m, f, k, o) {
  const v = m.P.map((p) => f(...p)), P = [], N = [], X = [], I = [], W = [], K = new Map(), O = [0, 0, 0], put = (key, p, n) => { let i = K.get(key); if (i === undefined) { K.set(key, (i = P.length)); P.push(add(p, n, k)); N.push(n); X.push(n); } return i; };
  const one = (a) => put(a, m.P[a], m.N[a]), two = (a, b) => { const [i, j] = a < b ? [a, b] : [b, a], t = v[i] / (v[i] - v[j]), g = (A) => [0, 1, 2].map((q) => mix(A[i][q], A[j][q], t)); return put(-(i * 1e6 + j) - 1, g(m.P), unit(g(m.N))); };
  for (let i = 0; i < m.T.length; i += 3) { const t = [m.T[i], m.T[i + 1], m.T[i + 2]]; if (t.every((a) => v[a] <= 0)) continue; const L = [], E = []; for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3]; if (v[a] > 0) L.push(one(a)); if (v[a] > 0 !== v[b] > 0) { const e = two(a, b); L.push(e); E[v[a] > 0 ? 0 : 1] = e; } } for (let q = 2; q < L.length; q++) I.push(L[0], L[q - 1], L[q]);
    if (o.line && o.wall && E.length === 2) { const [a, b] = E.map((e) => { P.push(P[e]); N.push(N[e]); X.push(O); return P.length - 1; }); I.push(a, b, E[1], a, E[1], E[0]); }
    if (o.wall && E.length === 2) { const [a, b] = E.map((e) => { P.push(add(P[e], N[e], -k - 0.3)); N.push(N[e]); X.push(O); return P.length - 1; }); W.push(E[0], E[1], a, E[1], b, a, E[0], a, E[1], E[1], a, b); } }
  const put2 = (T, q) => emit(P.flat(), N.flat(), X.flat(), new Array(P.length).fill(o.bias ?? 0), new Array(P.length * 2).fill(0), T, q); if (W.length) put2(W, { ...o, mat: o.wall, line: 0 }); return put2(I, { ...o, line: o.line ?? 0 });
}
/** 皮上 f＝0 的那條線（布的邊緣）：m＝nets 做好的網格，沿著三角形切出來、接成一圈、順過，再鋪成 w 寬的墨線 */
export function isoline(F, m, f, w, o) {
  const v = m.P.map((p) => f(...p)), K = new Map(), link = [], pts = [], at = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let i = K.get(k); if (i === undefined) { const t = v[a] / (v[a] - v[b]); K.set(k, (i = pts.length)); pts.push([0, 1, 2].map((q) => mix(m.P[a][q], m.P[b][q], t))); link.push([]); } return i; };
  for (let i = 0; i < m.T.length; i += 3) { const e = []; for (let k = 0; k < 3; k++) { const a = m.T[i + k], b = m.T[i + ((k + 1) % 3)]; if (v[a] < 0 !== v[b] < 0) e.push(at(a, b)); } if (e.length === 2) { link[e[0]].push(e[1]); link[e[1]].push(e[0]); } }
  const seen = new Array(pts.length).fill(false), out = [], ends = pts.map((_, i) => i).filter((i) => link[i].length === 1); for (const s of [...ends, ...pts.keys()]) { if (seen[s]) continue; const L = [s]; seen[s] = true; for (let i = s; ;) { const n = link[i].find((q) => !seen[q]); if (n === undefined) break; seen[n] = true; L.push(n); i = n; } if (L.length < (o.min ?? 16)) continue;
    let Q = L.map((i) => pts[i]); const loop = link[L[0]].includes(L[L.length - 1]), n = Q.length, g = (i) => (loop ? Q[(i + n) % n] : Q[clamp(i, 0, n - 1)]); for (let r = 0; r < (o.soft ?? 6); r++) Q = Q.map((_, i) => [0, 1, 2].map((k) => (g(i - 1)[k] + 2 * g(i)[k] + g(i + 1)[k]) / 4)); if (loop) Q.push(Q[0]);
    const step = Math.max(1, Math.floor(Q.length / 160)), R = Q.filter((_, i) => i % step === 0 || i === Q.length - 1).map((p) => { const q = snap(F, p, 5); return { p: q, n: grad(F, ...q, 0.8) }; }), c = R.length - 1; R.forEach((q, i) => { const a = i ? R[i - 1] : loop ? R[c - 1] : q, b = i < c ? R[i + 1] : loop ? R[1] : q; q.s = unit(cross(q.n, add(b.p, a.p, -1))); });
    out.push(sheet(F, 2, c, (u, t) => { const q = R[Math.round(t * c)]; return add(q.p, q.s, (u - 0.5) * w); }, { k: 0.4, name: 'ink', ...o })); }
  return out;
}
const LOCK = [[0, 1], [0.25, 0.95], [0.5, 0.74], [0.75, 0.42], [0.92, 0.15], [1, 0]], lock = (t) => { let i = 0; while (i < LOCK.length - 2 && t > LOCK[i + 1][0]) i++; const [a, u] = LOCK[i], [b, v] = LOCK[i + 1]; return mix(u, v, clamp((t - a) / (b - a), 0, 1)); };
/** 一撮毛：從 root 彎到 tip 的扁刺，根最寬、埋進皮裡，根部不描邊，看起來是從皮上長出來的。n 皮的法線、w 根的寬、o.lift 中段拱起多少、o.th 厚是寬的幾倍、o.side 往旁邊彎、o.sink 埋多深 */
export function tuft(root, tip, n, w, o) {
  const R = add(root, n, -(o.sink ?? w * 0.3)), c = add(add([0, 1, 2].map((k) => (R[k] + tip[k]) / 2), n, (o.lift ?? w * 0.22) * 2), unit(cross(add(tip, R, -1), n)), (o.side ?? 0) * 2), at = (t) => [0, 1, 2].map((k) => (1 - t) ** 2 * R[k] + 2 * t * (1 - t) * c[k] + t * t * tip[k]), nu = o.nu ?? 10, nv = o.nv ?? 12, P = [], N = [], O = [], I = [], W = nu + 1, th = o.th ?? 0.34;
  for (let j = 0; j <= nv; j++) { const t = 1 - (1 - j / nv) ** 1.15, p = at(t), T = unit(add(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01)), -1)), S = unit(cross(T, n)), U = unit(cross(S, T)), r = (lock(t) * w) / 2; for (let i = 0; i <= nu; i++) { const a = (i / nu) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), q = add(add(p, S, x * r), U, y * r * th); P.push(...q); const g = unit(add(add(add([0, 0, 0], S, x * th), U, y), T, 0.35 * (t > 0.6 ? 1 : 0))); N.push(...g); const l = smooth(0.02, 0.32, t); O.push(g[0] * l, g[1] * l, g[2] * l); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c2 = a + W, d = c2 + 1; I.push(a, d, b, a, c2, d); }
  return emit(P, N, O, new Array(P.length / 3).fill(o.bias ?? 0), new Array((P.length / 3) * 2).fill(0), I, o);
}
/** 一片毛束：a、t、b＝谷、尖、谷（立體點），輪廓就是照圖描的三角形；往尖的反方向埋進皮裡、根部不描邊，所以和皮連成一片，只看得到鋸齒狀的尖。
 *  F：貼著走的皮（沒有就是平的，要給 o.n 面朝哪邊）；o.lift 尖端翹起多少、o.th 厚是寬的幾倍、o.ext 根往後延伸多少、o.bend 兩邊往尖端收的弧度、o.sink 根埋多深 */
export function blade(F, a, t, b, o = {}) {
  const m = add(a, b).map((v) => v / 2), e = o.ext ?? 0.35, E = add(m, t, -1).map((v) => v * e), vb = e / (1 + e), nu = o.nu ?? 10, nv = o.nv ?? 12, W = nu + 1, th = o.th ?? 0.3, lift = o.lift ?? 10, sink = o.sink ?? 6, bend = o.bend ?? 0.1, P = [], N = [], O = [], I = [];
  const len = Math.hypot(...add(t, m, -1)), side = unit(cross(add(b, a, -1), add(t, m, -1))), edge = (p, v) => { if (v < vb) return add(p, E, 1 - v / vb); const q = (v - vb) / (1 - vb); return add(add(p, add(t, p, -1), q), add(m, p, -1), bend * 4 * q * (1 - q) * (o.fat ? -1 : 1)); };
  for (let j = 0; j <= nv; j++) { const v = 1 - (1 - j / nv) ** 1.2, x = edge(a, v), y = edge(b, v); let c = add(x, y).map((k) => k / 2), n = o.n; const h = add(x, y, -1).map((k) => k / 2), r = Math.hypot(...h); if (F) { c = snap(F, c); n = grad(F, ...c, 4); }
    const k = mix(-sink, lift, smooth(0, 1, v)) + (F ? r * th * 0.4 : 0), H = add(h, n, -dot(h, n)), l = smooth(vb * 0.7, vb * 1.25, v), T = unit(add(t, m, -1)), s2 = unit(H); c = add(c, n, k);
    for (let i = 0; i <= nu; i++) { const g = (i / nu) * Math.PI * 2, x2 = Math.cos(g), y2 = Math.sin(g), q = add(add(c, H, x2), n, y2 * r * th), w = unit(add(add(add([0, 0, 0], s2, x2 * th * 1.6), n, y2), T, 0.3 * smooth(0.7, 1, v))), f = o.flat ?? 0.75; P.push(...q); N.push(...unit(add(w.map((z) => z * (1 - f)), n, f * (o.two ? Math.sign(y2 || 1) : 1)))); O.push(w[0] * l, w[1] * l, w[2] * l); } }
  let sg = 0; const V = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], OO = (i) => [O[i * 3], O[i * 3 + 1], O[i * 3 + 2]]; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * W + i, q = p + 1, c = p + W, d = c + 1; I.push(p, q, d, p, d, c); sg += dot(cross(add(V(q), V(p), -1), add(V(c), V(p), -1)), OO(c)); }
  if (sg < 0) for (let i = 0; i < I.length; i += 3) { const x = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = x; }
  const B = new Array(P.length / 3); for (let i = 0; i < B.length; i++) B[i] = typeof o.bias === 'function' ? o.bias([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]) : o.bias ?? 0;
  return emit(P, N, O, B, new Array(B.length * 2).fill(0), I, o);
}
export { mix, smooth };
