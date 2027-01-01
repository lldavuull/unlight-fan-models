// 脖子與素體。素體是穿在衣服裡的不透明人台：讓衣服有東西可以貼，也讓骨架有東西可以綁。
import { body as B, colors as K } from './shape.js';
import { V, catmull, flat, smooth, spow, surf, table } from './lib.js';
import { nets, rod, smin } from './nets.js';
import { decal, outline } from './shape2d.js';
import { bodyMat, shadeMats, skinMat } from './skin.js';
if (B) { const N = B.neck, [w, f, b] = table(N), y0 = N[0][0], y1 = N.at(-1)[0]; // 下巴落在脖子上的影子：邊界中間低、兩側高
  surf({ name: 'neck', bind: 'body', mat: skinMat, nu: 48, nv: 40, closed: true, line: 1.3, S: (u, v) => { const y = y0 + (y1 - y0) * v, a = u * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), m = (f(y) + b(y)) / 2; return [w(y) * spow(s, 0.95), y, m + (f(y) - m) * c]; }, bias: (u, v) => { const y = y0 + (y1 - y0) * v, c = Math.cos(u * 2 * Math.PI); return -1.5 * (1 - smooth(B.neckShadow - 1.5, B.neckShadow + 1.5, y - 9 * Math.max(0, c))); } }); }
const E = [[0, 0, 0, 0], [1, 0, 0, 0]], [tw, tf, tb] = table(B?.trunk ?? E), T0 = B?.trunk[0][0], T1 = B?.trunk.at(-1)[0];
const trunk = (x, y, z) => { const c = Math.min(T1 - 8, Math.max(T0 + 8, y)), a = tw(c), m = (tf(c) + tb(c)) / 2, b = (tf(c) - tb(c)) / 2, k = Math.hypot(x / a, (z - m) / b), d = (k - 1) * Math.min(a, b), e = Math.abs(y - c); return d > 0 ? Math.hypot(d, e) : Math.max(d, e - 14); };
const fine = (P) => { const c = catmull(P), n = (P.length - 1) * 3; return Array.from({ length: n + 1 }, (_, i) => c(i / n)); }, ARM = fine(B?.arm ?? E), LEG = fine(B?.leg ?? E), PALM = B?.hand.palm ?? E, FINGERS = B?.hand.fingers ?? [E], HY = Math.max(...PALM.map((p) => p[1]), ...FINGERS.flat().map((p) => p[1])) + 10;
const chain = (x, y, z, P, k) => { let d = 1e9; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (y < Math.min(a[1], b[1]) - 75 || y > Math.max(a[1], b[1]) + 75) continue; d = smin(d, rod(x, y, z, a, b), k); } return d; }; // 上下差太遠的骨段不必算
/** 素體的距離場：負值在身體裡面（檢查穿模時也用它） */
export function bodyF(X, y, z) { const x = Math.abs(X); let d = trunk(X, y, z);
  if (y < B.arm.at(-1)[1] + 60) d = smin(d, chain(x, y, z, ARM, 0.01), 12);
  if (y > PALM[0][1] - 40 && y < HY + 30 && x > PALM[0][0] - 60) { let h = chain(x, y, z, PALM, 3); for (const f of FINGERS) h = smin(h, chain(x, y, z, f, 1.5), 3); d = smin(d, h, 6); }
  if (y > B.leg[0][1] - 60) { let L = chain(x, y, z, LEG, 0.01); if (y > B.foot[0][0][1] - 40) for (const f of B.foot) L = smin(L, chain(x, y, z, f, 4), 13); d = smin(d, L, 18); }
  return d; }
/** 到軀幹、到手臂（含手）的距離：判斷身體上的點該跟哪根骨頭 */
export const distTrunk = trunk, distArm = (x, y, z) => { let d = chain(x, y, z, ARM, 2); if (y > PALM[0][1] - 30) for (const f of [PALM, ...FINGERS]) d = Math.min(d, chain(x, y, z, f, 2)); return d; };
const reach = Math.max(...(B?.arm ?? E).map((p) => p[0] + p[3]), ...PALM.map((p) => p[0] + p[3]), ...FINGERS.flat().map((p) => p[0] + p[3])) + 9;
/** 手腕：切面的位置與前臂方向。素體只做到手腕，手另外做（手套，或白髮型態較細的手） */
export const WR = [205, 434, -25.5], AX = (() => { const d = [20, 34, 0.5], l = Math.hypot(...d); return d.map((v) => v / l); })(), along = (x, y, z) => (Math.abs(x) - WR[0]) * AX[0] + (y - WR[1]) * AX[1] + (z - WR[2]) * AX[2];
/** 手臂外的點：deg 0＝正前、90＝外側；y＝中線的高度 */
const armC = catmull(ARM); export const armAt = (s, deg, y, off = 0) => { let t = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (t + b) / 2; armC(m)[1] < y ? (t = m) : (b = m); } const c = armC(t), p = armC(Math.max(0, t - 0.01)), n = armC(Math.min(1, t + 0.01)), T = [0, 1, 2].map((i) => n[i] - p[i]), l = Math.hypot(...T), u = T.map((v) => v / l), O = [u[1], -u[0], 0], k = Math.hypot(...O), o = O.map((v) => v / k), F = [o[1] * u[2] - o[2] * u[1], o[2] * u[0] - o[0] * u[2], o[0] * u[1] - o[1] * u[0]], f = F[2] < 0 ? F.map((v) => -v) : F, a = (deg * Math.PI) / 180, d = [0, 1, 2].map((i) => f[i] * Math.cos(a) + o[i] * Math.sin(a));
  let lo = 0, hi = 60; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; bodyF(c[0] + d[0] * m, c[1] + d[1] * m, c[2] + d[2] * m) < 0 ? (lo = m) : (hi = m); } const r = lo + off; return [s * (c[0] + d[0] * r), c[1] + d[1] * r, c[2] + d[2] * r]; };
/** 腰到大腿根永遠蓋在衣服底下：素體在這一段縮進去一點，才不會從褲襪裡刺出來 */
const inner = (x, y, z) => Math.max(Math.abs(x) > 140 ? along(x, y, z) - 9 : -99, bodyF(x, y, z) + 3.6 * smooth(424, 444, y) * (1 - smooth(572, 590, y)) * (1 - smooth(106, 124, Math.abs(x))) + (Math.abs(x) > 140 ? 1.6 * smooth(2, 10, along(x, y, z)) : 0));
/** 手肘的影子：官方圖在肘窩與肘尖各畫一片細長的葉形 */
const ELBOW = [{ area: [[86, 308, 1], [97, 326], [99, 346], [92, 364, 1], [87, 346], [85, 326]] }, { area: [[-12, 326, 1], [0, 334], [5, 345, 1], [-4, 343]] }], CREASE = [{ stroke: [[86, 312, 0.1], [88, 334, 0.9], [90, 360, 0.1]] }, { stroke: [[-16, 322, 0.1], [-4, 332, 0.9], [8, 346, 0.1]] }];
export const buildBody = () => { nets(inner, [-reach, T0 - 12, -100], [reach, B.ground, 112], 3.4, { name: 'body', bind: 'body', mat: bodyMat, line: 1.2, soft: 10 }); const sh = flat(K.skin[1]); shadeMats.push({ m: sh, k: ['uB'] });
  for (const s of [1, -1]) { const k = 4, at = (x, y) => { const p = armAt(s, x * k, y), e = armAt(s, x * k, y, 1); return { p, n: V(e).sub(V(p)).normalize() }; }, sc = (q) => outline(Object.fromEntries(Object.entries(q).map(([n, L]) => [n, L.map(([d, ...r]) => [d / k, ...r])]))); decal(ELBOW.map(sc), at, { name: 'bodyshade', bind: 'body', mat: sh, off: 0.5, L: 2.5 }); decal(CREASE.map(sc), at, { name: 'bodyline', bind: 'body', mat: flat(K.ink), off: 0.7, L: 2.5 }); } };
export const joints = B?.joints, ground = B?.ground ?? 200;
