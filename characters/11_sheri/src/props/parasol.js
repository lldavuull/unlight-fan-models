// 陽傘：官方只在角色圖 R1 出現過收起來、靠在旁邊的樣子——藍紫色亮面彎把、銀色束環、淡紫傘布、靠把手那端三層打褶的荷葉邊、紫緞帶綁著白色小花邊。
// 撐開的樣子官方沒畫，照同一把傘推：八根傘骨，傘緣三層荷葉邊，內側看得到傘骨和撐桿。
// 座標：原點＝銀束環（把手和傘桿的交界），+y＝傘尖，把手往 -y。全長約 77 公分。
import { THREE, surf, tube, solid, pchip, mix, smooth, clamp, M } from '../lib.js';
import { Y, paint, plain, assemble } from './kit.js';
export const PARASOL = { grip: -46, top: -127, tip: 646, rim: 66, hub: 556, R: 428, H: 176 };
const PI = Math.PI, TAU = PI * 2, N = 8;
const S = {
  handle: paint('patent', [126, 106, 226], [78, 58, 172], [18, 10, 34], { t1: 0.06, t2: -0.34, hi: [206, 198, 255] }), silver: paint('metal', [206, 207, 211], [132, 130, 142], [34, 28, 40], { t1: 0.1, t2: -0.6 }), shaft: paint('metal', [150, 144, 168], [96, 88, 118], [26, 20, 34], { t1: 0.1, t2: -0.5 }),
  cloth: paint('taffeta', [160, 143, 220], [116, 96, 184], [36, 22, 62], { t1: 0.12, t2: -0.42, hi: [220, 210, 252] }), inner: paint('taffeta', [112, 92, 172], [82, 62, 138], [30, 18, 52], { t1: 0.1, t2: -0.6, hi: [160, 142, 214] }), frill: paint('taffeta', [168, 151, 226], [118, 98, 186], [36, 22, 62], { t1: 0.1, t2: -0.5, hi: [226, 217, 254] }),
  ribbon: paint('taffeta', [150, 90, 200], [104, 56, 152], [24, 12, 36], { t1: 0.05, t2: -0.5, hi: [212, 164, 244] }), lace: paint('white', [248, 244, 252], [200, 188, 216], [70, 58, 88], { t1: 0, t2: -0.7 }), ink: plain([13, 8, 18], 'ink', 'taffeta'),
};
const ring = (o) => surf({ name: 'part', closed: true, line: 1.1, ...o });
/** 車削：rows＝[半徑, y] */
const lathe = (rows, mat, o = {}) => ring({ nu: 28, nv: rows.length * 3, cap0: 1, cap1: 1, mat, ...o, S: (() => { const r = pchip(rows.map((_, i) => i), rows.map((q) => q[0])), y = pchip(rows.map((_, i) => i), rows.map((q) => q[1])), n = rows.length - 1; return (u, v) => [r(v * n) * Math.sin(u * TAU), Y(y(v * n)), r(v * n) * Math.cos(u * TAU)]; })() });
/** 彎把、束環、傘尖：兩種樣子共用 */
function stick(open, straight = false) {
  if (straight) lathe([[3.4, -98], [5.6, -95], [6.2, -84], [5.4, -80], [5.2, -40], [5.4, -6]], S.silver); else {
  const r = 16.6, P = [[0, 4], [0, -28], [0, -60], [0, -92]]; for (let i = 1; i <= 8; i++) { const a = (i / 8) * PI; P.push([-r + r * Math.cos(a), -110 + 0 - r * Math.sin(a) * 1.0 + 0]); } P.push([-2 * r - 0.6, -92], [-2 * r - 2.4, -74]);
  tube(P.map(([x, y], i) => { const k = i < 2 ? 5.1 : i > 11 ? 6.1 : 5.7; return [x, Y(y), 0, k, k]; }), { name: 'handle', mat: S.handle, line: 1.2, nu: 28, nv: 90, cap0: 1, cap1: 1, bias: (u, v) => { const q = Math.abs(((u - 0.92 + 1.5) % 1) - 0.5); return -1.4 * smooth(0.085, 0.07, q) * smooth(0.02, 0.05, v); } }); }
  lathe([[5.6, -8], [7.6, -6], [7.9, 0], [7.7, 6], [6, 9]], S.silver); lathe([[6.4, 9], [6.6, 13], [5, 15]], S.silver);
  lathe([[3.7, 12], [3.7, open ? 552 : 60]], S.shaft, { nu: 16, line: 0.9 });
  lathe([[8.6, 552], [9.6, 556], [8.8, 566], [5.4, 572], [4.6, 590], [5.6, 594], [4.2, 598], [2.7, 618], [1.6, 640], [0.4, 646]], S.silver, { nu: 24, nv: 44 });
}
/** 打褶的荷葉邊：at(u, v, 往外) 給位置；n 幾褶。褶是一面寬、一面折進去，所以下緣是一階一階的 */
const pleat = (x) => { const f = x - Math.floor(x); return f < 0.62 ? 0.5 - 0.5 * Math.cos((f / 0.62) * PI * 0.92) : 1 - smooth(0.62, 0.96, f); };
function closed() {
  stick(false);
  // 捲起來的傘布：八片一片壓一片，繞著傘桿斜斜地捲
  const R = pchip([66, 92, 150, 205, 226, 236, 250, 330, 440, 520, 556], [34, 41, 38, 27, 21.5, 21, 24, 29, 24, 14, 7]), turn = (y) => (y - 66) / 520 * 0.62, saw = (x) => { const f = x - Math.floor(x); return f < 0.86 ? f / 0.86 : 1 - (f - 0.86) / 0.14; };
  const at = (u, y, k = 0) => { const s = saw(u * N + turn(y) * N * 0.55), r = R(y) * (0.86 + 0.2 * s * smooth(556, 500, y)) + k, a = (u + 0.5) * TAU; return [r * Math.sin(a), Y(y), r * Math.cos(a)]; };
  ring({ nu: 192, nv: 56, mat: S.cloth, line: 1.2, S: (u, v) => at(u, mix(66, 556, v)) });
  for (let i = 0; i < N; i++) for (const [y0, y1, w] of [[196, 96, 2.6], [262, 470, 2.4]]) surf({ name: 'ink', nu: 2, nv: 28, mat: S.ink, line: 0, ref: [0, Y((y0 + y1) / 2), 0], S: (u, v) => { const y = mix(y0, y1, v), c = (i + 0.93 - turn(y) * N * 0.55) / N, W = (w * Math.sin(PI * v ** 0.8) ** 0.9) / R(y) / TAU; return at(c + (u - 0.5) * W * 1.6, y, 0.7); } }); // 一片壓一片的縫
  // 三層荷葉邊：往把手的方向一層比一層大
  [[150, 112, 40, 47, 11], [122, 82, 43, 53, 12], [92, 48, 40, 50, 12]].forEach(([y0, y1, r0, r1, n], t) => { const F = (u, v) => { const p = pleat(u * n + t * 0.37), e = smooth(0, 0.5, v), r = mix(r0 - 5, r1, v ** 0.8) + e * (p * 9 - 4), a = (u + 0.5) * TAU + e * 0.06 * Math.sin((u * n + t * 0.37) * TAU); return [r * Math.sin(a), Y(mix(y0, y1, v) + 5 * v * Math.sin(u * TAU * 3 + t * 2) - 5 * v * (1 - p)), r * Math.cos(a)]; };
    ring({ nu: n * 20, nv: 9, mat: S.frill, line: 1.2, thick: 1.4, S: F });
    for (let i = 0; i < n; i++) surf({ name: 'ink', nu: 2, nv: 12, mat: S.ink, line: 0, ref: [0, Y((y0 + y1) / 2), 0], S: (u, v) => { const c = (i + 0.98 - t * 0.37) / n, p = F(c + ((u - 0.5) * 0.24 * smooth(0, 1, v) ** 0.7) / n, 0.16 + 0.84 * v), k = 1 + 0.9 / Math.hypot(p[0], p[2]); return [p[0] * k, p[1], p[2] * k]; } }); });
  // 緞帶：綁住傘布，上下一圈白色小花邊
  ring({ nu: 48, nv: 6, mat: S.ribbon, line: 1.1, S: (u, v) => { const r = 24.6 + 1.6 * Math.sin(v * PI), a = (u + 0.5) * TAU; return [r * Math.sin(a), Y(mix(223, 241, v)), r * Math.cos(a)]; } });
  for (const [y, d] of [[224, -1], [240, 1]]) ring({ nu: 22 * 10, nv: 4, mat: S.lace, line: 1, thick: 1, S: (u, v) => { const w = Math.sin(u * TAU * 22), r = 25.2 + v * (4.5 + 2.6 * w), a = (u + 0.5) * TAU + 0.05 * v * Math.cos(u * TAU * 22); return [r * Math.sin(a), Y(y + d * v * (6.5 + 1.2 * w)), r * Math.cos(a)]; } });
  solid(new THREE.SphereGeometry(4.6, 18, 12), new THREE.Matrix4().makeTranslation(0, 232, 27), { mat: S.silver, line: 1, name: 'part', smooth: 1 });
}
/** 撐開的傘面：k 往外第幾根骨頭（可以是小數）、t 0 頂～1 傘緣 */
const rib = (() => { const P = [[0, 0]], n = 60; for (let i = 0; i < n; i++) { const a = mix(0.16, 1.06, (i / (n - 1)) ** 1.1), q = P[P.length - 1]; P.push([q[0] + Math.cos(a), q[1] - Math.sin(a)]); } const e = P[n], kx = PARASOL.R / e[0], ky = PARASOL.H / -e[1]; return [pchip(P.map((_, i) => i / n), P.map((q) => q[0] * kx)), pchip(P.map((_, i) => i / n), P.map((q) => q[1] * ky))]; })();
const HUB = 560;
const dome = (k, t, off = 0) => { const f = k - Math.floor(k), sag = 4 * f * (1 - f), a = (k / N) * TAU, r0 = rib[0](t), c = Math.cos(PI / N) / Math.cos((f - 0.5) * (TAU / N)), r = r0 * mix(1, mix(1, c, 0.95) - 0.03 * sag, smooth(0, 0.35, t)) + off * 0.55, y = HUB + rib[1](t) - 7 * sag * t * (1 - t) * 1.6 + 9 * sag * smooth(0.55, 1, t) + off * 0.8; return [r * Math.sin(a), Y(y), r * Math.cos(a)]; };
function opened(straight) {
  stick(true, straight === true);
  surf({ name: 'cloth', closed: true, nu: N * 20, nv: 34, mat: S.cloth, line: 1.2, ref: [0, Y(250), 0], bias: (u, v) => { const f = u * N - Math.floor(u * N); return -0.75 * smooth(0.20, 0.12, f - 0.06 * v) * smooth(0.06, 0.4, v); }, S: (u, v) => dome(u * N, 0.012 + 0.988 * v) }); // 每一片靠傘骨的一側有一道折影
  surf({ name: 'inner', closed: true, nu: N * 14, nv: 22, mat: S.inner, line: 0, flip: true, ref: [0, Y(250), 0], S: (u, v) => dome(u * N, 0.02 + 0.97 * v, -2.4) });
  // 三層荷葉邊：最外一層往下垂過傘緣
  [[0.70, 0.86, 17, 0], [0.83, 0.965, 16, 0.4], [0.945, 1, 15, 0.8]].forEach(([t0, t1, up, ph], q) => { const n = N * 9, hang = q === 2 ? 26 : 0, F = (u, v) => { const x = u * n + ph, p = pleat(x), e = smooth(0, 0.6, v), k = u * N + (e * 0.10 * Math.sin(x * TAU)) / 9, s = dome(k, mix(t0, t1, Math.min(1, v * (hang ? 1.6 : 1))), 2 + e * (4 + 9 * p)); if (hang) { const d = Math.max(0, v - 0.45) / 0.55; s[1] += hang * d + 3 * d * (1 - p); const r = Math.hypot(s[0], s[2]), g = 1 + (d * (5 + 7 * p)) / r; s[0] *= g; s[2] *= g; } return s; };
    surf({ name: 'frill', closed: true, nu: n * 12, nv: 8, mat: S.frill, line: 1.1, ref: [0, Y(200), 0], S: F });
    surf({ name: 'edge', closed: true, nu: n * 12, nv: 1, mat: S.ink, line: 0, ref: [0, Y(200), 0], S: (u, v) => { const p = F(u, 0.995), r = Math.hypot(p[0], p[2]), g = 1 + 0.5 / r; return [p[0] * g, p[1] - 0.4 + v * 1.7, p[2] * g]; } });
    for (let i = 0; i < n; i++) surf({ name: 'ink', nu: 1, nv: 7, mat: S.ink, line: 0, ref: [0, Y(200), 0], S: (u, v) => { const c = (i + 0.97 - ph) / n, p = F(c + ((u - 0.5) * 0.17 * v ** 0.9) / n, 0.24 + 0.76 * v), r = Math.hypot(p[0], p[2]), g = 1 + 1 / r; return [p[0] * g, p[1] - 0.9, p[2] * g]; } }); });
  for (let i = 0; i < N; i++) surf({ name: 'ink', nu: 2, nv: 40, mat: S.ink, line: 0, ref: [0, Y(200), 0], S: (u, v) => { const t = mix(0.05, 0.71, v), r = Math.max(30, rib[0](t)); return dome(i + ((u - 0.5) * (0.7 + 1.1 * Math.sin(PI * v)) * N) / TAU / r + 1e-4, t, 0.9); } }); // 傘面的接縫
  // 頂上一圈小荷葉、銀色傘骨與撐桿
  { const n = 14, F = (u, v) => { const p = pleat(u * n), r = 9 + v * (24 + 5 * p), a = (u + 0.5) * TAU; return [r * Math.sin(a), Y(HUB + 5 - 9 * v - 4 * v * v + 2.5 * p * v), r * Math.cos(a)]; }; surf({ name: 'frill', closed: true, nu: n * 12, nv: 6, mat: S.frill, line: 1.1, thick: 1.2, ref: [0, Y(500), 0], S: F }); }
  const run = 300, joint = 0.46; lathe([[7, run - 14], [8.6, run - 11], [8.6, run - 2], [11, run], [11, run + 5], [6.6, run + 8]], S.silver, { nu: 24, nv: 20 });
  for (let i = 0; i < N; i++) { const L = []; for (let j = 0; j <= 14; j++) { const p = dome(i, mix(0.02, 0.985, j / 14), -5); L.push([p[0], p[1], p[2], 1.7, 1.7]); } const e = L[14]; tube(L, { name: 'rib', mat: S.silver, line: 0.8, nu: 8, nv: 42, cap1: 1 }); const j = dome(i, joint, -7), a = (i / N) * TAU; tube([[9 * Math.sin(a), Y(run + 2), 9 * Math.cos(a), 1.7, 1.7], [(9 * Math.sin(a) + j[0]) / 2, (Y(run + 2) + j[1]) / 2, (9 * Math.cos(a) + j[2]) / 2, 1.7, 1.7], [j[0], j[1], j[2], 1.7, 1.7]], { name: 'rib', mat: S.silver, line: 0.8, nu: 8, nv: 6, cap0: 1, cap1: 1 }); solid(new THREE.SphereGeometry(3.6, 12, 8), new THREE.Matrix4().makeTranslation(e[0], 1497 - e[1], e[2]), { mat: S.silver, line: 0.8, smooth: 1, name: 'rib' }); }
}
const made = {};
/** 陽傘；open：撐開 */
export const parasol = (open = false) => (made[open] ??= assemble(open ? () => opened() : closed, open ? 'parasol_open' : 'parasol')).clone();
const dye = (k, kind, b, s, hi, o = {}) => paint(kind, b, s, [18, 8, 30], { t1: 0.1, t2: -0.5, hi, ...o });
/** L1、L2 卡上的是另一把：深紫傘布。L1 木頭色傘桿、直的銀色握把；L2 深褐色彎把 */
const DARK = { cloth: dye('c', 'taffeta', [92, 52, 134], [60, 30, 96], [150, 104, 192]), inner: dye('i', 'taffeta', [74, 40, 116], [40, 20, 70], [110, 70, 156]), frill: dye('f', 'taffeta', [96, 56, 140], [60, 30, 96], [156, 110, 198]), ribbon: dye('r', 'taffeta', [70, 36, 104], [44, 20, 70], [120, 80, 160]) };
const WOOD = dye('w', 'leather', [150, 108, 62], [100, 66, 38], [206, 164, 112]), BROWN = dye('b', 'patent', [84, 52, 72], [52, 30, 48], [160, 118, 144]);
const wear = (o, f) => () => { const was = { ...S }; Object.assign(S, o); try { f(); } finally { Object.assign(S, was); } };
export const parasolL1 = () => (made.L1 ??= assemble(wear({ ...DARK, shaft: WOOD }, () => opened(true)), 'parasol_open')).clone();
export const parasolL2 = () => (made.L2 ??= assemble(wear({ ...DARK, handle: BROWN }, closed), 'parasol')).clone();
