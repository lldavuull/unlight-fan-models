// 羅布殭屍犬（平常的樣子）：她抱著的布偶。照兩張官方圖描的：角色圖 R2（從牠右後上方看，放大 7 倍）和技能圖〈巨大黑犬〉（從正面看，放大 8 倍）。
// 兩張圖的對應點一起解出相機和立體位置，誤差不到 1.5 單位；V2、V3 就是那兩台相機，下面凡是用 V2、V3 的座標都是圖上的像素。
// 頭、身體、手腳是同一片皮（距離場），補丁、縫線、黑斑再貼上去。座標：原點＝肚子上緣，y 向上，+z＝牠的前面，+x＝牠的左邊。從頭頂到屁股約 30 公分。
import { THREE, surf, catmull, pchip, mix, smooth, GROUND } from '../lib.js';
import { smin, smax, rod, grad, nets } from '../nets.js';
import { Y, paint, plain, assemble } from './kit.js';
import { ell, view, hit, snap, outward, sheet, stroke, draw, blob, skin, cut, isoline, add, dot, unit } from './trace.js';
const PI = Math.PI, TAU = PI * 2, V = THREE.Vector3, P3 = (p) => [p[0], Y(p[1]), p[2]];
const V2 = view({ az: -121, el: 23.7, roll: -2.6, s: 0.1905, o: [533.7, 1174] }), V3 = view({ az: 16.9, el: 28.8, roll: -5.3, s: 0.1879, o: [531.7, 1509.2] });
const S = {
  hood: paint('taffeta', [70, 88, 124], [46, 58, 88], [10, 14, 20], { t1: -0.05, t2: -0.6, hi: [122, 146, 188], grain: 0.1 }), strap: paint('leather', [46, 48, 66], [28, 28, 42], [8, 8, 14], { t1: 0.05, t2: -0.5, hi: [110, 112, 134] }), stud: paint('metal', [150, 150, 164], [90, 88, 104], [24, 22, 30], { t1: 0.1, t2: -0.5 }),  body: paint('white', [111, 186, 155], [78, 132, 104], [8, 12, 10], { t1: -0.20, t2: -0.345, hi: [172, 226, 200], grain: 0.1 }), light: paint('white', [168, 227, 186], [113, 186, 156], [30, 54, 44], { t1: -0.12, t2: -0.9, hi: [214, 250, 224], grain: 0.1 }),
  shade: plain([78, 132, 104]), blue: paint('white', [111, 163, 186], [78, 116, 125], [10, 16, 20], { t1: -0.24, t2: -0.6, hi: [168, 206, 226], grain: 0.1 }), blueShade: plain([78, 116, 125]), eye: paint('white', [240, 239, 240], [196, 193, 204], [70, 64, 80], { t1: -0.34, t2: -0.95, grain: 0 }),
  noseShade: plain([74, 69, 65]), nose: paint('white', [102, 94, 94], [74, 69, 65], [18, 14, 18], { t1: 0.12, t2: -0.6, hi: [160, 150, 152], grain: 0 }), black: plain([9, 6, 11], 'ink', 'iron'), mouth: paint('white', [96, 47, 101], [70, 32, 76], [24, 10, 28], { t1: -0.1, t2: -0.8, grain: 0 }), tongue: paint('patent', [136, 66, 150], [104, 46, 118], [36, 14, 44], { t1: -0.05, t2: -0.8, hi: [214, 156, 228] }),
  drool: paint('patent', [177, 172, 69], [140, 134, 48], [80, 74, 22], { t1: 0, t2: -0.9, hi: [226, 220, 120] }), tooth: paint('white', [248, 246, 242], [206, 202, 208], [80, 70, 80], { t1: -0.2, t2: -0.9, grain: 0 }),
};
// ---------- 皮：一個距離場 ----------
/** 吻部有兩種：兩張官方圖畫得不一樣，抱著的照角色圖 R2（held）、放狗的照技能圖（open），各用圖上的輪廓解。c 中間一顆、l 左右兩瓣（最後一個數：歪多少弧度）、n 鼻子（t 傾斜）、m 嘴巴往上凹到哪裡、k 腮幫子（決定嘴角在哪裡）、j 垂下來的臉頰、g 嘴角 */
const SHAPE = { held: { c: [[0, 160.2, 86], [46.6, 30.1, 31.7]], l: [[[-26.5, 150.3, 69.4], [25.5, 22.2, 24.7], 0], [[26.5, 150.3, 69.4], [25.5, 22.2, 24.7], 0]], n: { c: [0, 182.3, 98], r: [29.6, 12.4, 25.8], t: 0.29 }, m: [[0, 113, 90], [24, 28, 40]], k: [[34, 118, 32], [28, 31, 32]], j: [[35.1, 88.5, 31], [17.7, 17, 23.9]], g: [[30, 118.5, 65.3], [8, 15, 11.5]] },
  open: { c: [[0, 161.9, 72.6], [43.6, 23.1, 28.4]], l: [[[-34.8, 142.5, 78], [21.6, 15.9, 25.2], 0.42], [[24.7, 146, 78], [32.1, 22.8, 25.4], -0.09]], n: { c: [0, 180.9, 97.4], r: [24.2, 13.8, 23.8], t: -0.17 }, m: [[0, 113, 90], [23, 33, 40]], k: [[34, 109, 34], [28, 31, 33]] } };
const lobe = ([c, r, a]) => { const k = Math.cos(a), s = Math.sin(a), O = [0, 0, 0]; return (x, y, z) => ell((x - c[0]) * k + (y - c[1]) * s, (y - c[1]) * k - (x - c[0]) * s, z - c[2], O, r); };
const muzzleOf = ({ c: [c, cr], l, m: [m, mr] }) => { const [a, b] = l.map(lobe); return (x, y, z) => smin(smax(ell(x, y, z, c, cr), -ell(x, y, z, m, mr), 3), Math.min(a(x, y, z), b(x, y, z)), 5); };
const SK = [[0, 128, 8], [61, 60, 54], [0, 147, 50], [45, 31, 38], [41, 156, 34], [14, 19, 18]];
const skullOf = ({ k: [k, kr], j: [j, jr] = [], g: [g, gr] = [], m: [m, mr] }) => (x, y, z) => { const X = Math.abs(x);
  let d = smin(ell(x, y, z, SK[0], SK[1]), ell(X, y, z, k, kr), 18); if (j) d = smin(smin(d, ell(X, y, z, j, jr), 7), ell(X, y, z, g, gr), 14); // 頭殼、腮幫子
  return smax(smin(d, ell(x, y, z, SK[2], SK[3]), 14), -ell(x, y, z, m, mr), 3); }; // 鼻樑（比頭頂和吻部都低，所以從後面看有個凹口）；嘴巴凹進去
const headOf = (K, off) => { const mz = muzzleOf(K), s0 = skullOf(K), sk = off ? (x, y, z) => smax(s0(x, y, z), off(x, y, z), 9) : s0; return (x, y, z) => smin(smin(sk(x, y, z), mz(x, y, z), 5), ell(Math.abs(x), y, z, SK[4], SK[5]), 6); }; // 眼睛底下鼓起來的一圈。off：頭殼從哪裡切掉（放狗時嘴張開，臉頰底下沒有下巴）
const muzzle = muzzleOf(SHAPE.held), head = headOf(SHAPE.held);
const TR = [[0, -9, -25], [68, 96, 67], [0, -53, -3.8], [70.1, 56.7, 36.4], [0, 40, 2], [45, 46, 42], [0, 82, -18], [43, 50, 38]];
const trunk = (x, y, z) => smin(smin(smin(ell(x, y, z, TR[0], TR[1]), ell(x, y, z, TR[2], TR[3]), 10.6), ell(x, y, z, TR[4], TR[5]), 22), ell(x, y, z, TR[6], TR[7]), 16); // 身體、肚子（坐在她手臂上，底下又寬又平）、胸口、後頸：頭和背是連成一塊的
const AR = [[[36, 43.5, 7.5, 16.5], [45.5, 33.8, 23.4, 16.5]], [[46, 33, 12, 16.5], [45, 12.6, 41.3, 15]], [[45, 12.6, 41.3, 15], [45, 9.8, 52.5, 13.3]], [[45, 9.8, 52.5, 13.3], [45, 7.3, 59.5, 11.2]]], PAW = [[45, 2.9, 65.8], [11.4, 11.4, 11.4]];
const LG = [[[42, -40, 20, 14.5], [44, -45, 34.6, 14.5]], [[44, -45, 34.6, 14.5], [44, -86.3, 56.2, 10.5]], [[44, -86.3, 56.2, 10.5], [44, -95, 70, 9]]], FOOT = [[44, -97.7, 79.3], [12.5, 12, 11.6]];
const limbs = (x, y, z) => { const X = Math.abs(x); // 離得遠的那幾根不必算（FAR 只要比「碰得到」大就好）
  const arm = y < -45 ? FAR : smin(Math.min(rod(X, y, z, ...AR[0]), rod(X, y, z, ...AR[1]), rod(X, y, z, ...AR[2]), rod(X, y, z, ...AR[3])), ell(X, y, z, ...PAW), 2); // 手掌底下有一個小凹口
  const leg = y > 12 ? FAR : smin(smin(smin(rod(X, y, z, ...LG[0]), rod(X, y, z, ...LG[1]), 4), rod(X, y, z, ...LG[2]), 3), ell(X, y, z, ...FOOT), 2);
  return Math.min(smin(arm, leg, 3), y > -45 ? FAR : tail(x, y, z)); };
const FAR = 60, TAIL = [[0, -96, -31.5, 14], [0, -117, -34, 12.5], [0, -123.5, -38, 9.5], [0, -127.8, -45.5, 5], [0, -129.6, -55.5, 0.8]], tail = (x, y, z) => { let d = 1e9; for (let i = 1; i < TAIL.length; i++) d = Math.min(d, rod(x, y, z, TAIL[i - 1], TAIL[i])); return d; };
const F0 = (x, y, z) => (y < 12 ? trunk(x, y, z) : y > 178 ? head(x, y, z) : smin(head(x, y, z), trunk(x, y, z), 12));
const F = (x, y, z) => (y > 92 ? F0(x, y, z) : smin(F0(x, y, z), limbs(x, y, z), 7)), EL = [[34, 150, -14], [50, 197, -26]]; // 左耳：底、尖
/** 球：c 中心、r 半徑（三個）、q 轉向 */
const ball = (c, r, mat, o = {}) => surf({ name: 'part', nu: o.nu ?? 40, nv: o.nv ?? 26, closed: true, mat, line: o.line ?? 1.3, ref: P3(c), bias: o.bias, S: (u, v) => { const t = v * PI, a = u * TAU, s = Math.sin(t), p = new V(s * Math.sin(a) * r[0], Math.cos(t) * r[1], s * Math.cos(a) * r[2]); if (o.q) p.applyQuaternion(o.q); return [c[0] + p.x, Y(c[1] + p.y), c[2] + p.z]; } });
const ink = (V, pts, o) => draw(F, V, pts, { mat: S.black, name: 'ink', ...o });
/** 耳朵：葉子形的一片布，正面黑、留一圈邊。c 底的中間、tip 尖、f 開口朝哪邊（從正前方往外幾度）、W 半寬、edge 邊留多寬、high 黑的畫到多高、fat 1＝兩側比較鼓、bias 同 surf（1.2＝不要影子）、open 1＝底部開口：黑的畫到底，底下不描邊 */
function ear(c, tip, f, W, mat, side, edge = 4.3, high = 0.86, fat = 0, bias = 0, open = 0) {
  const C = new V(...c), up = new V(...tip).sub(C), H = up.length(); up.normalize(); const n = new V(side * Math.sin(f), 0, Math.cos(f)); n.addScaledVector(up, -n.dot(up)).normalize(); const b = new V().crossVectors(up, n);
  const w0 = pchip([-0.21, -0.2, -0.16, -0.08, 0.04, 0.3, 0.6, 0.82, 0.93, 0.98, 1], [0, 0.32, 0.66, 0.92, 1, 0.84, 0.56, 0.29, 0.155, 0.075, 0]), w = (t) => W * (fat && t > 0.04 ? mix(w0(t), Math.sqrt(Math.max(0, 1 - ((t - 0.04) / 0.96) ** 1.9)), fat) : w0(t)), D = (t) => 13 * Math.max(0, 1 - t) ** 0.7 + 2.2, at = (s, t, k) => { const v = C.clone().addScaledVector(up, t * H).addScaledVector(b, s * w(t)).addScaledVector(n, k); return P3([v.x, v.y, v.z]); };
  /** 正面的剖面：中間凹、一圈鼓起來的邊，快到尖端就平了。dip 凹的深淺、half 凹的地方半寬；lip(q, t)：q −1～1 橫過去 → [橫向, 厚]，轉折剛好落在網格的線上（每 1/14 一條），邊才不會有鋸齒 */
  const rise = (t) => smooth(-0.06, 0.14, t), dip = (t) => smooth(edge + 1, edge + 5, w(t)), E = (t) => edge * (open ? smooth(-0.13, 0.07, t) : 1) + 1e-3, r = (t) => 1 - E(t) / Math.max(E(t) + 1.4, w(t)), half = (t) => Math.max(0, r(t) - 1.5 / Math.max(3, w(t))), low = (t) => mix(-1.7, 1.7 - 3.4 * dip(t), rise(t));
  const lip = (q, t) => { const c = Math.min(14, Math.abs(q) * 14), x = c < 10 ? (c / 10) * half(t) : c < 11 ? mix(half(t), r(t), c - 10) : mix(r(t), 1, (c - 11) / 3), out = Math.sqrt(Math.max(0, 1 - (Math.max(0, c - 11) / 3) ** 2)); return [Math.sign(q) * mix(c / 14, x, dip(t)), (c < 10 ? low(t) : mix(low(t), mix(-1.7, 1.7, rise(t)), Math.min(1, c - 10))) * out]; };
  surf({ name: 'ear', nu: 56, nv: 40, closed: true, mat, line: 1.4, bias, lineV: open ? (v) => smooth(-0.03, 0.05, mix(-0.21, 1, (1 - Math.cos(PI * v)) / 2)) : undefined, S: (u, v) => { const t = mix(-0.21, 1, (1 - Math.cos(PI * v)) / 2), a = u * TAU, k = Math.cos(a), s = Math.sin(a); if (k < 0) return at(s, t, D(t) * k); const [x, h] = lip(Math.asin(s) / (PI / 2), t); return at(x, t, h); } });
  surf({ name: 'ink', nu: 24, nv: 30, mat: S.black, line: 0, ref: P3([c[0] - n.x * 80, c[1], c[2] - n.z * 80]), S: (u, v) => { const t = mix(-0.2, high, (1 - Math.cos(PI * v)) / 2), h = half(t); return at(mix(-h + (open ? 0.08 + 0.2 * (1 - t) ** 2 : 0) * Math.min(1, h * 2), h, u) * (v > 0.86 ? Math.sqrt(Math.max(0, 1 - ((v - 0.86) / 0.14) ** 2)) : 1), t, low(t) + 0.35); } });
}
/** 眼睛：[中心, 半徑, 瞳孔的方向, 瞳孔多大, 在圖上歪幾度, 瞳孔高是寬的幾倍]。held 抱著的時候照角色圖 R2；open 放狗的時候照技能圖（戴著頭套，兩眼靠近一點、扁一點） */
const EYES = { held: [[[-54.9, 155.5, 35.6], [16.3, 16.6, 16.3], [-0.89, 0.43, 0.10], 0.205, 0, 0.84], [[53, 158, 37], [16.3, 16.4, 16.3], [0.673, 0.632, 0.386], 0.2]],
  open: [[[-50.4, 153, 35.6], [13.6, 15.5, 14], [-0.89, 0.43, 0.10], 0.24], [[53.4, 159.4, 35.5], [13, 16, 13], [0.76, 0.52, 0.39], 0.27, 30]] };
/** 球露出來的那條邊畫一圈黑線：從球的正面往外找，碰到皮的地方就是邊。w：線多粗；back：z 比這個小的那一段不畫 */
function rim(F, c, r, n, w, mat = S.black, q, back = -1e9) { const A = new V(...n).normalize(), a1 = new V(0, 1, 0).addScaledVector(A, -A.y).normalize(), a2 = A.clone().cross(a1), R = Math.min(...r), at = (u, g, k = 0) => { const d = A.clone().multiplyScalar(Math.cos(g)).addScaledVector(a1, Math.sin(g) * Math.cos(u * TAU)).addScaledVector(a2, Math.sin(g) * Math.sin(u * TAU)); d.set(d.x * (r[0] + k), d.y * (r[1] + k), d.z * (r[2] + k)); if (q) d.applyQuaternion(q); return [c[0] + d.x, c[1] + d.y, c[2] + d.z]; };
  const G = Array.from({ length: 96 }, (_, i) => { let g = 0.05; while (g < 2.6 && F(...at(i / 96, g)) > 0) g += 0.03; let a = g - 0.03, b = g; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; F(...at(i / 96, m)) > 0 ? (a = m) : (b = m); } return a; }), S1 = G.map((_, i) => [-2, -1, 0, 1, 2].reduce((t, k) => t + G[(i + k + 96) % 96], 0) / 5);
  return surf({ name: 'ink', nu: 96, nv: 3, closed: true, mat, line: 0, ref: P3(c), S: (u, v) => { const g = S1[Math.round(u * 96) % 96], k = smooth(back, back + 6, at(u, g)[2]); return P3(at(u, g + (mix(-w, 0.5, v) * k) / R, 0.22 * k)); } }); }
/** 放狗的時候鼻子裡面黑的一塊（技能圖上的像素） */
const HOLE = [[218, 915], [222, 896], [240, 884], [300, 878], [370, 882], [405, 893], [418, 915], [412, 940], [398, 960], [375, 980], [340, 995], [310, 997], [280, 988], [255, 970], [235, 945]];
/** 前面兩瓣顏色淡的那一塊，上緣在技能圖上的位置（像素）：x → y */
const PALE = pchip([60, 82, 110, 150, 205, 300, 440, 470, 500, 530, 560, 595, 615, 635, 670], [1022, 1012, 985, 962, 942, 936, 946, 953, 968, 990, 1000, 998, 980, 962, 945]);
/** 尖牙：p 牙根的中間、up 往牙床裡多埋多少、h 多長（負的往下長）、r 多粗、tilt 牙尖往前多少。core：牙裡的黑（技能圖那種畫法）、e 小＝牙尖鈍 */
function fang(p, up, h, r, tilt, core, e = 0.8) {
  const at = (a, t, k = 0) => { const R = Math.max(0, r * (1 - t) ** e + k); return P3([p[0] + R * Math.cos(a), p[1] + up + (h - up) * t, p[2] + R * Math.sin(a) + tilt * t]); };
  surf({ name: 'tooth', nu: 20, nv: 12, closed: true, mat: S.tooth, line: 1.2, S: (u, v) => at(u * TAU, v) });
  if (core) { const a0 = Math.atan2(V3.z[2], V3.z[0]), k = (a, v) => mix(a, 0.12, v ** 1.2); surf({ name: 'ink', nu: 8, nv: 10, mat: S.black, line: 0, ref: P3([p[0], p[1], p[2] - 60]), S: (u, v) => at(a0 - Math.asin(mix(k(-0.30, v), k(0.74, v), u)), mix(0, 0.68, v), 0.25) }); } // 左邊留一道寬的白邊、右邊窄
}
/** 臉：眼睛、鼻子、人中、兩瓣上的黑斑。F：整隻的皮、m：它的網格；how：held 抱著（照 R2）、open 放狗（照技能圖） */
function face(F, m, how = 'held') {
  const K = SHAPE[how], muzzle = muzzleOf(K), head = headOf(K), N = K.n, nose = (x, y, z) => { const c = Math.cos(N.t), s = Math.sin(N.t), q = y - N.c[1], a = z - N.c[2]; return ell(x, q * c + a * s, a * c - q * s, [0, 0, 0], N.r); };
  // ---------- 眼睛：兩顆鼓出來的白球，瞳孔很小，各看各的 ----------
  for (const [c, r, d, k0, tilt = 0, tall = 1.15] of EYES[how]) { const Q = new THREE.Quaternion().setFromAxisAngle(new V(...V3.z), (tilt * PI) / 180), I = Q.clone().invert(); ball(c, r, S.eye, { line: 1.4, q: Q, bias: how === 'held' ? 1.2 : 0 }); rim(F, c, r, new V(Math.sign(c[0]) * 0.75, 0.28, 0.6).applyQuaternion(I).toArray(), 1.5, S.black, Q); const n = new V(...d).normalize(), a = new V(0, 1, 0).cross(n).normalize(), b = n.clone().cross(a); surf({ name: 'pupil', nu: 24, nv: 4, closed: true, mat: S.black, line: 0, ref: P3(c), S: (u, v) => { const k = k0 * v, p = n.clone().multiplyScalar(Math.sqrt(1 - k * k)).addScaledVector(a, k * Math.cos(u * TAU)).addScaledVector(b, k * tall * Math.sin(u * TAU)).applyQuaternion(I), g = p.set(p.x * (r[0] + 0.4), p.y * (r[1] + 0.4), p.z * (r[2] + 0.4)).applyQuaternion(Q); return [c[0] + g.x, Y(c[1] + g.y), c[2] + g.z]; } }); }
  // ---------- 鼻子：灰的一圈、裡面黑；人中、兩瓣上的黑斑 ----------
  const NQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(N.t, 0, 0)); ball(N.c, N.r, S.nose, { line: 1.4, nu: 56, nv: 36, q: NQ, bias: how === 'held' ? 1.2 : 0 }); rim(F, N.c, N.r, [0, 0.1, 1], 1.1, S.black, NQ, how === 'held' ? 92 : undefined);
  if (how === 'open') blob(nose, V3, HOLE, { mat: S.black, name: 'ink', k: 0.45, nu: 64, nv: 10 });
  if (how === 'held') for (const k of [1, -1]) { const side = [[916, 198], [924, 180], [944, 168], [970, 162], [992, 160], [1012, 166], [1026, 179], [1034, 196], [1039, 217], [1038, 244], [1018, 248], [998, 242], [968, 233], [938, 222]]; if (k === 1) { draw(F, V2, [[836, 189, 3], [860, 198, 7], [890, 206, 8], [920, 213, 8], [950, 219, 8], [985, 227, 7]], { mat: S.black, name: 'ink', k: 0.7 }); blob(nose, V2, [[875, 212], [879, 175], [890, 160], [912, 153], [940, 150], [966, 150], [990, 154], [968, 161], [944, 169], [927, 180], [921, 218]], { mat: S.noseShade, name: 'shade', k: 0.35, nu: 44, nv: 6 }); blob(nose, V2, side, { mat: S.black, name: 'ink', k: 0.45, nu: 56, nv: 8 }); } else { const E = catmull([...side, side[0]]), c = [985, 200]; sheet((x, y, z) => nose(-x, y, z), 40, 7, (u, v) => { const e = E(u), p = hit(nose, V2.ray(mix(c[0], e[0], 1 - v), mix(c[1], e[1], 1 - v))); return [-p[0], p[1], p[2]]; }, { closed: true, mat: S.black, name: 'ink', k: 0.45 }); } }
  { const sk = skullOf(K), lit = (x0, y, z) => { const x = how === 'held' ? -Math.abs(x0) : x0, q = V3.px([x, y, z]); return Math.min((q[1] - PALE(Math.min(670, Math.max(60, q[0])))) * V3.s, sk(x, y, z) - muzzle(x, y, z) - 1.5, ell(x, y, z, ...K.m) + 1.2, z - 58, how === 'held' ? Math.min(-18 * (dot(grad(F, x, y, z, 2), V2.z) + 0.2), 25 - Math.abs(x)) : 99); }; // 前面兩瓣顏色淡：上緣照技能圖描；抱著的時候左右對稱，角色圖看得到的那一側是整片綠的
    cut(m, lit, 0.45, { mat: S.light, name: 'light', line: 1.4 }); }
  draw(F, V3, [[308, 990, 46], [308, 1012, 34], [309, 1036, 28], [308, 1058, 36], [306, 1078, 52]], { mat: S.black, name: 'ink', k: 0.9 });
  // 每瓣一塊黑斑。放狗：照技能圖描；抱著：左右對稱
  if (how === 'open') { for (const b of [[[108, 1096], [117, 1080], [140, 1070], [170, 1066], [200, 1066], [218, 1073], [216, 1090], [200, 1110], [178, 1126], [150, 1132], [125, 1126], [111, 1112]], [[358, 1074], [370, 1058], [400, 1050], [440, 1054], [470, 1068], [492, 1090], [502, 1114], [499, 1137], [482, 1146], [455, 1141], [425, 1124], [390, 1102], [368, 1088]]]) blob(F, V3, b, { mat: S.black, name: 'ink', k: 0.9 }); return; }
  for (const s of [1, -1]) { const c = K.l[s < 0 ? 0 : 1][0], A = new V(-s * 0.15, -0.04, 0.98).normalize(), a1 = new V(1, 0, 0).addScaledVector(A, -A.x).normalize(), a2 = A.clone().cross(a1), t = -s * 0.24;
    sheet(F, 44, 7, (u, v) => { const g = u * TAU, r = 1 - v, e = 0.25 * Math.cos(g) * r, k = 0.175 * Math.sin(g) * r, q = A.clone().addScaledVector(a1, e * Math.cos(t) - k * Math.sin(t)).addScaledVector(a2, e * Math.sin(t) + k * Math.cos(t)).normalize(); return snap(F, outward(muzzle, c, [q.x, q.y, q.z], 60)); }, { closed: true, mat: S.black, name: 'ink', k: 0.9 }); }
}
function build(o = {}) {
  const m = nets(F, [-88, -140, -100], [88, 206, 134], 2.6, 5, 4); skin(F, 0, 0, 0, { net: m, mat: S.body, name: 'part', line: 1.4, bias: () => 1.2 }); // 皮不自己算明暗，影子照角色圖一塊一塊貼
  // ---------- 影子：光從上面來，肚子往下先深綠、再黑，貼著底緣留一線反光。三條邊都照角色圖描，換算成橢球法線的一次式（值＝離邊幾個放大像素） ----------
  { const nB = (x, y, z) => unit([x / 4624, (y + 9) / 9216, (z + 25) / 4489]), glow = (a, b, c) => -14.5 - 93 * a + 59.4 * b - 34 * c, C5 = Math.cos(1.4), S5 = Math.sin(1.4);
    const under = (k, A, B, C) => { const one = (a, b, c) => Math.min(k + A * a + B * b + C * c, glow(a, b, c)); return (x, y, z) => { const [a, b, c] = nB(x, y, z); return Math.min(Math.max(one(a, b, c), one(-(a * C5 + c * S5), b, c * C5 - a * S5)), limbs(x, y, z) - F0(x, y, z) - 1); }; }; // 另一側圖上看不到：鏡射過去，再往前轉開 80 度，從背後看才只有一道
    cut(m, under(-85.3, 52.1, -397, -15.1), 0.4, { mat: S.shade, name: 'shade' }); cut(m, under(-101.9, 32, -305.3, -10.9), 0.6, { mat: S.black, name: 'ink' });
    const pair = (b, o) => { blob(F, V2, b, o); const E = catmull([...b, b[0]]), c = [0, 1].map((k) => b.reduce((t, p) => t + p[k], 0) / b.length); sheet((x, y, z) => F(-x, y, z), b.length * 5, 6, (u, v) => { const e = E(u), p = hit(F, V2.ray(mix(c[0], e[0], 1 - v), mix(c[1], e[1], 1 - v))); return [-p[0], p[1], p[2]]; }, { closed: true, ...o }); }; // 兩隻手一樣
    pair([[562, 1049], [600, 1060], [640, 1076], [668, 1094], [700, 1120], [740, 1148], [780, 1175], [803, 1197], [762, 1200], [720, 1186], [680, 1162], [645, 1139], [615, 1118], [590, 1097], [572, 1075]], { mat: S.shade, name: 'shade', k: 0.4 });
    ink(V2, [[984, 1549, 6], [986, 1572, 10], [980, 1596, 5]], { k: 0.6 }); // 腳背上的一道
    pair([[925, 1190], [942, 1181], [962, 1184], [981, 1194], [975, 1208], [955, 1208], [938, 1201]], { mat: S.shade, name: 'shade', k: 0.4 });
    blob(F, V2, [[366, 1737], [364, 1765], [367, 1795], [380, 1804], [400, 1811], [421, 1819], [430, 1832], [452, 1826], [476, 1800], [490, 1768], [492, 1737], [430, 1738]], { mat: S.black, name: 'ink', k: 0.5 }); }
  // ---------- 右邊的藍布：從右眼到後腦、下巴，沿邊一圈黑線 ----------
  const C0 = [0, 128, 8], on = (a) => a.map(([x, y]) => hit(F, V2.ray(x, y)));
  const edge = [...on([[642, 372], [585, 372], [520, 384], [470, 404], [415, 452], [372, 525], [352, 610], [357, 678], [382, 756], [424, 824], [482, 872], [545, 902], [615, 914]]), [-33, 70, 28], [-30, 72, 40], [-27, 79, 51], [-27, 91, 60], [-29, 103, 74], ...on([[922, 604], [913, 582], [906, 556], [888, 540], [840, 500], [738, 402], [690, 382]])], E = catmull([...edge, edge[0]]);
  const c0 = [-1, 0.03, 0.02], dir = (u, r) => { const e = add(E(u), C0, -1), l = Math.hypot(...e); return snap(F, outward(F0, C0, [0, 1, 2].map((k) => mix(c0[k], e[k] / l, r)))); };
  sheet(F, 132, 20, (u, v) => dir(u, 1 - v), { closed: true, mat: S.blue, name: 'patch', k: 0.5, line: 1.4, bias: 1.2 });
  { const n = edge.length, a = edge.length - 5 - 7, L = (i0, i1) => Array.from({ length: 121 }, (_, i) => [dir((mix(i0, i1, i / 120) / n) % 1, 1), 2.1]); stroke(F, L(a + 3, n + a - 1), { mat: S.black, name: 'ink', n: 240, k: 0.62 }); } // 沿邊的黑線；脖子那一段兩邊都是藍的，不畫
  { const low = pchip([560, 600, 650, 690, 716, 732, 748, 775, 800], [908, 914, 920, 916, 906, 916, 931, 956, 960]), f = (x, y, z) => { const q = V2.px([x, y, z]), v = smooth(-0.1, 0.15, dot(grad(F, x, y, z, 1), V2.z)); return Math.min(mix(y - 60, (low(Math.min(800, Math.max(560, q[0]))) - q[1]) * V2.s, v), -x - 6, 92 - y, (q[0] - 585) * V2.s); }; // 藍布一直蓋到脖子前面
    cut(m, f, 0.5, { mat: S.blue, name: 'patch', line: 1.4, bias: 1.2 }); ink(V2, [[538, 899, 11], [565, 907, 11], [592, 913, 11], [620, 919, 11], [650, 921, 11], [690, 916, 11], [716, 906, 12], [732, 916, 13], [748, 931, 13], [764, 946, 11]], { k: 0.8 }); ink(V2, [[684, 857, 5], [697, 860, 10], [710, 862, 11], [722, 863, 10]], { k: 0.9 }); draw(head, V2, [[708, 863, 9], [724, 864, 12], [742, 861, 11]], { mat: S.black, name: 'ink', k: 1.1 }); }
  for (const [a, b, c, d] of [[645, 410, 655, 342], [700, 422, 725, 360], [465, 385, 486, 426], [395, 435, 437, 480], [345, 522, 397, 540], [330, 592, 382, 597], [332, 685, 380, 663], [350, 775, 410, 742], [403, 852, 447, 803], [470, 900, 492, 848], [533, 930, 556, 875], [613, 940, 628, 880], [693, 888, 698, 946]]) ink(V2, [[a, b, 9], [(a + c) / 2, (b + d) / 2, 11], [c, d, 9]], { k: 1.1 });
  blob(F, V2, [[470, 600], [540, 592], [640, 590], [705, 560], [706, 640], [690, 688], [640, 690], [560, 668], [505, 638]], { mat: S.blueShade, name: 'shade', k: 0.75 }); // 耳朵落在布上的影子
  // ---------- 耳朵 ----------
  ear(EL[0], EL[1], 0.44, 26, o.dress ? S.hood : S.body, 1, 4.3, 0.86, 0, 1.2); ink(V2, [[313, 420, 4], [325, 393, 8], [336, 370, 8], [348, 350, 4]], { k: 1.4 }); ear([-57, 150, -21.5], [-55, 199, -12], 1.93, 27.5, o.dress ? S.hood : S.blue, -1, 4.3, 0.83, 0, 1.2, 1); ink(V2, [[434, 593, 4], [470, 604, 9], [510, 614, 12], [560, 624, 14], [600, 627, 14], [640, 620, 12], [676, 604, 7]], { k: 1.6 });
  face(F, m);
  ink(V2, [[858, 592, 6], [872, 578, 34], [890, 558, 30], [906, 546, 8]], { k: 1 });
  // ---------- 嘴 ----------
  ball([0, 112, 64], [32, 27.5, 32], S.mouth, { line: 0 });
  const JC = Math.cos(-0.03), JS = Math.sin(-0.03), J0 = [0, 15, 28], J1 = [28, 12.5, 40.5], J2 = [0, 1, 25], J3 = [34, 13.5, 45], J4 = [0, 7.5, 52], J5 = [31, 8.7, 18], pit = (x, y, z) => ell(x, (y - 84.5) * JC - (z - 48) * JS, (z - 48) * JC + (y - 84.5) * JS, J0, J1);
  // ---------- 舌頭：扁的一條，照圖上的中線彎下去；黃口水蓋在上面，一灘在舌根，一灘從舌尖往下滴，邊都照圖描 ----------
  const TC = catmull([[102.6, 86, 9], [103, 97, 14], [103, 110, 16.5], [101.6, 123.4, 17.5], [97.4, 136, 16], [92, 142, 13.5], [86.5, 146.3, 9], [83, 148, 4]]), TP = Array.from({ length: 21 }, (_, i) => TC(i / 20)), TL = TP.slice(1).map(([y1, z1, w1], i) => { const [y0, z0, w0] = TP[i], l = Math.hypot(y1 - y0, z1 - z0); return [y0, z0, w0, (y1 - y0) / l, (z1 - z0) / l, l, w1 - w0]; });
  let up = 0; // 剛剛算的那一點，舌頭表面有多朝向角色圖的鏡頭（−1～1）
  const lick = (x, y, z) => { if (Math.abs(x) > 30 || y < 68 || z < 70 || y > 128) return 12; let b = 1e9, h = 0, w = 1, e = 0, a = 0, c = 1; for (const [y0, z0, w0, ty, tz, l, dw] of TL) { const p = y - y0, q = z - z0, s = p * ty + q * tz, t = s < 0 ? 0 : s > l ? l : s, u = p - ty * t, v = q - tz * t, d = u * u + v * v; if (d < b) { b = d; w = w0 + (dw * t) / l; h = u * tz - v * ty; e = u * ty + v * tz; a = ty; c = tz; } }
    const H = 10.2 * Math.min(1, w / 13), X = x / w, Y = h / H, Z = e / H, k = Math.sqrt(X * X + Y * Y + Z * Z), nx = X / w, ny = Y / H, nz = Z / H, g = Math.sqrt(nx * nx + ny * ny + nz * nz); if (g < 1e-6) return -Math.min(w, H); up = (nx * V2.z[0] + (ny * c + nz * a) * V2.z[1] + (nz * c - ny * a) * V2.z[2]) / g; return (k * (k - 1)) / g; };
  const jaw = (x, y, z) => { const v = (y - 84.5) * JC - (z - 48) * JS, w = (z - 48) * JC + (y - 84.5) * JS; return smax(smax(smin(ell(x, v, w, J2, J3), ell(x, v, w, J4, J5), 5), -pit(x, y, z), 3), 0.4 - lick(x, y, z), 2); }, JM = nets(jaw, [-40, 58, 20], [40, 112, 132], 1.8, 3.5, 5); // 下巴：照角色圖，平平往前伸，前唇被舌頭壓出一道凹槽
  const inner = (x, y, z) => 1.3 - pit(x, y, z);
  skin(jaw, 0, 0, 0, { net: JM, mat: S.body, name: 'part', line: 1.3, bias: () => 1.2 }); cut(JM, inner, 0.25, { mat: S.mouth, name: 'mouth', bias: 0.4 }); isoline(jaw, { ...JM, T: JM.T.filter((_, i, T) => JM.P[T[i - (i % 3)]][2] < 97) }, inner, 1.5, { mat: S.black, k: 0.6 }); // 嘴裡塗深紫，嘴唇描黑線到尖牙為止
  blob(jaw, V2, [[1010, 602], [1022, 588], [1044, 582], [1060, 592], [1063, 614], [1056, 638], [1043, 655], [1022, 642], [1004, 634], [1010, 618]], { mat: S.shade, name: 'shade', k: 0.4 });
  const TM = nets(lick, [-20, 66, 72], [20, 118, 162], 1.7, 1.6, 2); skin(lick, 0, 0, 0, { net: TM, mat: S.tongue, name: 'tongue', line: 1.4, bias: () => 1.2, hush: (p) => 1 - smooth(98, 102, p[2]) }); cut(TM, (x, y, z) => 101.5 - z, 0.3, { mat: S.mouth, name: 'mouth', bias: 0.4 }); // 舌根在吻部的影子裡
  const side = (V, L) => { const n = L.length; return (x, y) => { let b = 1e9, c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, ay] = L[i], [bx, by] = L[j], ex = bx - ax, ey = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); b = Math.min(b, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * ex) c = !c; } return (c ? b : -b) * V.s; }; };
  const POOL = side(V2, [[976, 528], [980, 508], [994, 488], [1000, 440], [1064, 440], [1057, 470], [1054, 490], [1060, 506], [1070, 521], [1060, 535], [1040, 541], [1020, 545], [1000, 543], [986, 537]]), DRIP = side(V2, [[1104, 440], [1106, 467], [1124, 477], [1142, 494], [1160, 520], [1177, 550], [1182, 570], [1175, 587], [1166, 600], [1156, 612], [1146, 640], [1140, 760], [1300, 760], [1300, 440]]);
  const DL = catmull([[0, 85, 151, 8.6], [0, 78.3, 153.5, 8.3], [0, 69.7, 154.6, 6.5], [0, 63, 155, 4.2], [0, 59.9, 154.8, 2.6]]), L = Array.from({ length: 13 }, (_, i) => DL(i / 12)), drop = (x, y, z) => { let d = 1e9; for (let i = 1; i < L.length; i++) d = Math.min(d, rod(x, y, z, L[i - 1], L[i])); return d; };
  const rag = (x, y, z, d) => { const p = V2.px([x, y, z]), u = up; return Math.min(Math.max(POOL(p[0], p[1]) + 1.4, DRIP(p[0], p[1])), Math.max(14 * (u + 0.42), 3 - d)); }; // 口水蓋到哪裡：離邊多遠（裡面為正）
  const wet = (x, y, z) => { const d = drop(x, y, z), t = lick(x, y, z) - 1.2 - 3.6 * smooth(133, 150, z); return smin(t > 9 ? t : smax(t, -rag(x, y, z, d), 1.6), d, 5); };
  const W0 = nets(wet, [-22, 54, 88], [22, 120, 166], 1.35, 1.2, 2), of = (f) => { const ok = W0.P.map((p) => f(lick(...p), drop(...p))); return { ...W0, T: W0.T.filter((_, i, T) => { const j = i - (i % 3); return ok[T[j]] || ok[T[j + 1]] || ok[T[j + 2]]; }) }; }, WM = of((t, d) => t > -0.4 || d < 3); skin(wet, 0, 0, 0, { net: WM, mat: S.drool, name: 'tongue', line: 1.3, bias: () => 1.2 }); isoline(wet, of((t, d) => t > 0.3 && d > 4), (x, y, z) => (lick(x, y, z), rag(x, y, z, drop(x, y, z)) - 0.8), 1.7, { mat: S.black, k: 0.35, soft: 14, min: 24 });
  for (const s of [1, -1]) { fang(hit(muzzle, { o: [s * 20.5, 60, 87], d: [0, 1, 0] }), 3, -10, 6, 3); const c = [s * 20.5, 97, 94.7]; fang(c, -4, 10.4, 5.2, -1.8, 0, 0.55); stroke(jaw, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [[c[0] + 5.8 * Math.cos(a), c[1], c[2] + 5.8 * Math.sin(a)], 1.4]; }), { mat: S.black, name: 'ink', n: 40, k: 0.7 }); }
  // ---------- 身體的縫線：脖子一圈、肩膀一圈 ----------
  ink(V2, [[232, 850, 9], [262, 875, 9], [292, 904, 9], [328, 950, 9], [350, 992, 9], [372, 1040, 9]]); for (const [a, b, c, d] of [[258, 927, 320, 876], [303, 966, 356, 932]]) ink(V2, [[a, b, 9], [(a + c) / 2, (b + d) / 2, 11], [c, d, 9]], { k: 0.8 });
  ink(V2, [[803, 968, 9], [780, 1026, 9], [742, 1070, 10], [690, 1112, 10], [640, 1134, 8]], { k: 0.8 }); for (const [a, b, c, d] of [[757, 1008, 803, 1037], [714, 1052, 754, 1089], [671, 1094, 704, 1136]]) ink(V2, [[a, b, 12], [(a + c) / 2, (b + d) / 2, 16], [c, d, 12]], { k: 1.1 });
  if (o.dress) dress(m);
}
/** 深藍頭套＋背心＋皮帶（立繪、L3、巨大黑犬的打扮；R2 是沒穿的樣子）。布是從皮剪下來再浮起來的一層，貼著身體、邊緣乾淨 */
function dress(m) {
  const eye = (x, y, z) => Math.min(...EYES.held.map(([c, q]) => ell(x, y, z, c, q.map((v) => v + 4.5)))), neck = 84;
  const hood = (x, y, z) => Math.min(muzzle(x, y, z) - 2.5, eye(x, y, z), y - neck - 0.42 * Math.max(0, z - 10), 46 - z + Math.max(0, y - 150) * 1.1 - 0.25 * Math.abs(x)); // 露出吻部、眼睛一圈、臉頰下面
  const vest = (x, y, z) => Math.min(neck - 3 - y, y + 52 + 0.18 * z, limbs(x, y, z) - 4, 30);
  const o = { name: 'cloth', line: 1.4, wall: S.black, bias: 0.1 };
  cut(m, hood, 2.6, { ...o, mat: S.hood }); cut(m, vest, 2.6, { ...o, mat: S.hood });
  const ring = (y, w, tilt = 0) => stroke(F, Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; return [outward(F0, [0, y, -14], [Math.sin(a), tilt * Math.cos(a), Math.cos(a)], 200), w]; }), { mat: S.strap, name: 'belt', k: 4.4, n: 128, line: 1.2 });
  ring(74, 12); ring(18, 11, -0.1);
  const line = (pts, w, k = 4.6) => stroke(F, pts.map((p) => [outward(F0, [0, p[1], -14], unit([p[0], 0, p[2]]), 200), w]), { mat: S.strap, name: 'belt', k, n: 40, line: 1.2 });
  for (const s of [1, -1]) line([[s * 0.5, 74, 1], [s * 0.38, 50, 1], [s * 0.3, 18, 1], [s * 0.28, -20, 1], [s * 0.26, -46, 1]], 9);
  const stud = (x, y, z) => { const p = outward(F0, [0, y, -14], unit([x, 0, z]), 200), n = grad(F, ...p, 1); solidBall(add(p, n, 5.4), 3); };
  for (const s of [1, -1]) { for (const y of [56, 34, 2, -24]) stud(s * 0.33, y, 1); for (const a of [0.9, 1.7, 2.5]) { stud(s * Math.sin(a), 74, Math.cos(a)); stud(s * Math.sin(a), 18, Math.cos(a)); } }
  // 頭套中間的縫線、額頭到鼻樑
  stroke(F, Array.from({ length: 15 }, (_, i) => { const a = mix(0.42, 2.7, i / 14); return [outward(head, [0, 128, 8], [0, Math.sin(a), Math.cos(a)], 200), 2]; }), { mat: S.black, name: 'ink', k: 3.1, n: 60 });
}
const solidBall = (p, r) => ball(p, [r, r, r], S.stud, { nu: 12, nv: 8, line: 0.8 });
const openMuzzle = muzzleOf(SHAPE.open), openHead = headOf(SHAPE.open, (x, y, z) => Math.max((90.4 - y + 0.557 * (z - 30)) / 1.145, (107 - y + 2 * (z - 58)) / 2.236));
export { S as ROBU, V3 as VR, openHead as robuHead, openMuzzle as robuMuzzle, ear as robuEar, ball as robuBall, face as robuFace, EYES as robuEyes, fang as robuFang, SHAPE as robuShape };
const one = {};
/** 布偶的表面離多遠（負的＝裡面）：算手指怎麼貼上去用 */
export const robuField = F;
/** 羅布（布偶） */
export const robu = (dressed = false) => (one[dressed] ??= assemble(() => build({ dress: dressed }), 'robu')).clone(); // dressed：戴頭套、穿背心
