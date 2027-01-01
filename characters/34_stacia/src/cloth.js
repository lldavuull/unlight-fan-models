// 衣服共用工具：把「角度、高度、離面距離」換成素體外面的點，以及荷葉邊、緞帶。
import { body as B, colors as K } from './shape.js';
import { bodyF } from './body.js';
import { D2R, V, catmull, cel, clamp, mix, pchip, smooth, spow, surf } from './lib.js';
export const M = Object.fromEntries(['black', 'ruffle', 'ribbon', 'sock', 'sockTop', 'boot', 'heel', 'dress', 'scissors', 'steel'].map((k) => [k, cel(K[k][0], K[k][1], K.ink, { t1: 0.1, t2: -0.5 })]));
M.dress = cel(K.dress[0], K.dress[1], K.ink, { t1: -0.16, t2: -3, back: 0 }); M.ribbonWhite = cel(K.ribbonWhite[0], K.ribbonWhite[1], K.ink, { t1: -0.1, t2: -3, back: 0 }); // 白髮型態不落黑影，影子一律是青色
M.dark = cel([22, 18, 25], [14, 11, 16], K.ink, { t1: 0.1, t2: -0.6 });
const all = [...B.neck.slice(0, -2), [97, 24, 22, -28], [101, 34, 29.5, -37.5], [114, 35.4, 30, -38], ...B.trunk.slice(1)], Y = all.map((r) => r[0]), [tw, tf, tb] = [1, 2, 3].map((k) => pchip(Y, all.map((r) => r[k])));
/** 上衣的胸前微微隆起；布料繃過去，不分兩邊描 */
const chest = (deg, y) => 7 * Math.exp(-(((y - 196) / 30) ** 2)) * Math.exp(-(((Math.abs(wrap(deg)) - 26) / 30) ** 2));
export const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
/** 軀幹外的點：deg 0＝正前、90＝畫面右、180＝正後 */
export const trunkAt = (deg, y, off = 0) => { const a = deg * D2R, s = Math.sin(a), c = Math.cos(a), m = (tf(y) + tb(y)) / 2, b = (tf(y) - tb(y)) / 2, w = tw(y), o = off + chest(deg, y); return [(w + o) * spow(s, 0.96), y, m + (b + o) * spow(c, 0.96)]; };
const limb = (P) => { const c = pchip(P.map((p) => p[1]), P.map((p) => p[0])), z = pchip(P.map((p) => p[1]), P.map((p) => p[2])); return (y) => [c(y), z(y)]; }, legC = limb(B.leg);
/** 腿外的點（s＝±1 左右）；deg 0＝正前、90＝外側 */
export const legAt = (s, deg, y, off = 0) => { const [cx, cz] = legC(y), a = deg * D2R, dx = Math.sin(a), dz = Math.cos(a); let lo = 0, hi = 90; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; bodyF(cx + dx * m, y, cz + dz * m) < 0 ? (lo = m) : (hi = m); } return [s * (cx + dx * (lo + off)), y, cz + dz * (lo + off)]; };
/** 同 legAt，但先把外形算成一張表再內插：整條腿的筒狀布料用 */
let table = null; const LY = [540, 1150, 6.1], LD = 5;
export const legSkin = (s, deg, y, off = 0) => { table ??= Array.from({ length: 101 }, (_, j) => { const yy = LY[0] + j * LY[2], [cx, cz] = legC(yy); return Array.from({ length: 72 }, (_, i) => { const p = legAt(1, i * LD, yy); return Math.hypot(p[0] - cx, p[2] - cz); }); });
  const f = clamp((y - LY[0]) / LY[2], 0, 99.999), j = Math.floor(f), g = ((((deg % 360) + 360) % 360) / LD), i = Math.floor(g) % 72, n = (i + 1) % 72, a = g - Math.floor(g), b = f - j, r = mix(mix(table[j][i], table[j][n], a), mix(table[j + 1][i], table[j + 1][n], a), b) + off, [cx, cz] = legC(y), t = deg * D2R; return [s * (cx + Math.sin(t) * r), y, cz + Math.cos(t) * r]; };
const sq = (x, p = 0.55) => spow(Math.sin(x), p), sub = (a, b) => a.map((v, i) => v - b[i]), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** 荷葉邊：沿著 edge(t) 走，寬度方向 D(t)（預設由 normal 與路徑算出），n 摺。flare＝外緣往外翻多少 */
export function ruffle(o) {
  const { edge, normal, h, n, amp = 4, flare = 3, closed = false, name = 'ruffle', mat = M.ruffle, both = false } = o;
  return surf({ name, mat, bind: 'torso', nu: o.nu ?? Math.min(420, n * 12), nv: 7, closed, thick: 1.1, line: o.line ?? 1, ref: o.ref, S: (u, v) => {
    const e = edge(u), q = 2e-3, t = unit(sub(edge(closed ? u + q : Math.min(1, u + q)), edge(closed ? u - q : Math.max(0, u - q)))), N = unit(normal(u, e)), D = o.down ? o.down(u) : unit(cross(t, N)), k = both ? Math.abs(2 * v - 1) : v, w = sq(u * n * 2 * Math.PI);
    const r = (o.off ?? 1.5) + amp * 0.5 * (1 + w) * mix(0.35, 1, k) + flare * k * k, d = h * (both ? v - 0.5 : v) + 1.5 * k * Math.sin(u * n * 2 * Math.PI + 1.2), sh = amp * 0.5 * Math.sin(u * n * 4 * Math.PI) * k;
    return [0, 1, 2].map((i) => e[i] + N[i] * r + D[i] * d + t[i] * sh); },
    bias: (u) => clamp(3 * (Math.sin(u * n * 2 * Math.PI) + 0.3), -0.75, 0.1) });
}
/** 雙側方摺滾邊：中線 P(t)、表面法線 N(t)。中間車縫處連成一條，兩側的方摺交錯、大小不一，摺與摺之間是黑色的 V 缺口。h(t)＝一側的寬度、n＝一側幾摺、holes(t)＝0～1 摺與摺之間翻開成黑縫的機會 */
export function trim({ P, N, h, n, amp = 4.2, flare = 1.5, holes = () => 0, ref }) {
  const q = 2e-3, k = (t) => clamp(t, 0, 1), C = 2 * Math.PI, rnd = (i, s) => { const r = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return r - Math.floor(r); };
  const at = (u, v) => { const c = 2 * v - 1, s = c < 0 ? -1 : 1, f = u * n + 0.2 * Math.sin(C * 3 * u + 1 + s) + 0.13 * Math.sin(C * 5 * u + 2.4 * s) + (s > 0 ? 0 : 0.5), i = Math.floor(f), x = f - i; return { s, w: Math.abs(c), x, i, d: Math.min(x, 1 - x) }; };
  surf({ name: 'ruffle', mat: M.ruffle, bind: 'torso', nu: n * 20, nv: 14, thick: 1.2, line: 1, ref, S: (u, v) => {
    const a = at(u, v), up = smooth(0, 0.14, a.d), z = rnd(a.i, a.s), e = P(k(u)), t = unit(sub(P(k(u + q)), P(k(u - q)))), m = unit(N(k(u))), D = unit(cross(m, t));
    const r = 1.2 + amp * (0.7 + 0.5 * z) * up * smooth(0.22, 0.75, a.w) + flare * a.w * a.w, d = a.s * h(k(u)) * a.w * (0.74 + up * (0.14 + 0.28 * z)), sh = (a.x - 0.5) * 3.4 * a.w * up;
    return [0, 1, 2].map((i) => e[i] + m[i] * r + D[i] * d + t[i] * sh); },
    bias: (u, v) => { const a = at(u, v), y = a.x > 0.5 ? a.x - 1 : a.x, j = a.x > 0.5 ? a.i + 1 : a.i, z = rnd(j + 7, a.s), notch = 15 * (a.d - 0.17 * smooth(0.3, 1, a.w)) - 0.3, slit = z < holes(u) ? 9 * (Math.abs(y - (z * 31 % 1 - 0.5) * 0.3) - 0.3 * (1 - Math.abs(a.w - 0.46) / 0.4)) - 0.3 : 1; return clamp(Math.min(notch, slit, y < 0 && a.d < 0.2 ? -0.38 : 0.4), -1.7, 0.4); } });
}
/** 翻折的荷葉邊：一條帶子來回繞成 Ω 形的環，從上面看是蛇形線。下緣縫在 P(t) 上，上緣往外翻；N(t) 朝外，h 帶寬，n 幾個環，A 環凸出多少（一半），b、e 環脖子收多緊 */
export function frill({ P, N, h, n, A = 6.8, b = 1.15, e = 0.45, flare = 6.5, lean = 0.3, ref }) {
  const q = 2e-3, C = 2 * Math.PI, jit = (u) => u * n + 0.16 * Math.sin(C * 3 * u + 0.8) + 0.1 * Math.sin(C * 5 * u + 2), W = (u) => 1 + 0.14 * Math.sin(C * 4 * u + 1.3) + 0.1 * Math.sin(C * 7 * u); // 每個環的寬窄、大小略有不同
  const at = (u) => { const f = jit(u) * C; return [Math.cos(f), Math.sin(f), Math.sin(2 * f)]; };
  surf({ name: 'ruffle', mat: M.ruffle, bind: 'torso', nu: n * 30, nv: 10, closed: true, thick: 1.1, line: 1, ref, S: (u, v) => {
    const t = unit(sub(P(u + q), P(u - q))), m = unit(N(u)), D = unit(cross(m, t)), sD = D[1] > 0 ? -1 : 1, [c, s, s2] = at(u), g = mix(0.42, 1, smooth(0, 0.7, v)) * W(u), L = Math.hypot(...sub(P(u + q), P(u - q))) / (2 * q) / C / n;
    const r = 1.6 + A * (c + 0.55) * g + flare * v * v * (0.6 + 0.4 * c), d = h * v * (1 - lean * v * smooth(0.1, 1, c)), x = L * g * (b * s2 + e * s), p = P(u);
    return [0, 1, 2].map((i) => p[i] + m[i] * r + D[i] * sD * d + t[i] * x); },
    bias: (u, v) => { const [c, s] = at(u); return clamp(Math.min(5 * (c + 0.3 + 1.05 * v), Math.max(-0.42, 3.4 * (c + 0.12 + 0.3 * s))), -1.7, 0.5); }, // 谷底：下緣一個黑色的 V，往上是深一階的紫
    inside: (u, v) => { const [c] = at(u); return v < 0.42 - 0.16 * c ? -1.7 : -0.42; } });
}
/** 緞帶：中線 p＝[x, y, z, 半寬, 轉角]（轉角 0＝面向正前方） */
export function band(p, o = {}) { const c = catmull(p), dir = o.across; return surf({ name: 'ribbon', mat: M.ribbon, bind: 'cloth', nu: 6, nv: p.length * 9, thick: 1.3, line: 1.1, ref: [0, 300, -200], ...o, S: (u, v) => {
  const q = c(v), a = c(Math.min(1, v + 1e-3)), b = c(Math.max(0, v - 1e-3)), t = unit(sub(a.slice(0, 3), b.slice(0, 3))), g = (q[4] ?? 0) * D2R, W = dir ?? [Math.cos(g), 0, -Math.sin(g)], d = W[0] * t[0] + W[1] * t[1] + W[2] * t[2], x = unit(W.map((m, i) => m - t[i] * d)), k = (2 * u - 1) * q[3], tip = o.tip ? o.tip * smooth(0.9, 1, v) * (1 - Math.abs(2 * u - 1)) : o.slant ? o.slant * smooth(0.88, 1, v) * (u - 0.5) : 0;
  return [0, 1, 2].map((i) => q[i] + x[i] * k - t[i] * tip); } }); }
export { D2R, V, catmull, cel, clamp, mix, pchip, smooth, spow };
