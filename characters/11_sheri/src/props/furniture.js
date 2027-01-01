// 卡面上的座椅：L5 的深紫沙發、R1 馬車裡的紅皮長椅。都是自己用程式做的幾何，沒有用到官方圖。
// 座標：原點＝坐下去的地方（椅面上、屁股正下方），+y 向上、+z＝坐著的人面對的方向。單位和角色一樣。
import { THREE, mix, solid } from '../lib.js';
import { nets } from '../nets.js';
import { skin, stroke, cut } from './trace.js';
import { paint, plain, assemble } from './kit.js';
const S = {
  plum: paint('velvet', [80, 32, 68], [48, 15, 40], [16, 5, 17], { t1: 0.14, t2: -0.4, hi: [128, 66, 112] }), plumDark: paint('velvet', [50, 16, 42], [32, 10, 29], [11, 4, 13], { t1: 0.14, t2: -0.4, hi: [90, 42, 78] }),
  red: paint('leather', [122, 38, 48], [78, 20, 34], [24, 6, 14], { t1: 0.1, t2: -0.5, hi: [188, 92, 96] }), redDark: paint('leather', [84, 24, 34], [52, 14, 24], [18, 4, 10], { t1: 0.1, t2: -0.5, hi: [140, 62, 70] }),
  quilt: paint('velvet', [134, 88, 184], [98, 58, 150], [44, 24, 78], { t1: 0.5, t2: -0.5, hi: [176, 134, 214] }), quiltInk: plain([62, 36, 104], 'ink', 'velvet'),
  brass: paint('metal', [188, 158, 92], [122, 94, 50], [34, 24, 12], { t1: 0.1, t2: -0.5 }), wood: paint('leather', [74, 46, 38], [46, 28, 26], [16, 8, 8], { t1: 0.1, t2: -0.5, hi: [120, 84, 70] }), ink: plain([13, 6, 14], 'ink', 'leather'),
};
/** 圓角方塊（距離場）：c 中心、h 半邊長、r 圓角；tilt：上緣往後倒（每升高 1 往後幾） */
const box = (c, h, r, tilt = 0) => (x, y, z) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2] + tilt * (y - c[1])) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; };
const block = (f, c, h, mat, step = 7, pad = 34) => { const lo = c.map((v, i) => v - h[i] - pad), hi = c.map((v, i) => v + h[i] + pad), m = nets(f, lo, hi, step, 3, 2); skin(f, 0, 0, 0, { net: m, mat, name: 'part', line: 1.5 }); return m; };
const seam = (f, pts, w = 2.4) => stroke(f, pts.map((p) => [p, w]), { mat: S.ink, name: 'ink', k: 0.7, n: pts.length * 8 });
const disc = (p, r, h, mat) => { const g = new THREE.CylinderGeometry(r, r, h, 24); solid(g, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(...p), { mat, line: 1, name: 'part' }); };

/** L5：方方正正的單人沙發，尺寸由卡片上的邊線反推（鏡頭也是同一次算出來的，見 cardcam.js）。
 *  座標：原點＝椅面前緣、她右手邊那個扶手的內側；+x 往她左手邊的扶手、+y 向上、+z＝沙發的正面。她是側躺：背靠右扶手，腳跨過左扶手。
 *  w 兩個扶手之間、a 扶手寬、e 扶手比椅面凸出多少、ha 扶手高出椅面多少、hs 椅面離地、hb 椅背高出椅面多少、d 椅面深、b 椅背厚 */
export const SOFA = { w: 490, a: 146, e: 39, ha: 109, hs: 182, hb: 206, d: 427, b: 83 };
function sofaBuild() {
  const { w, a, e, ha, hs, hb, d, b } = SOFA, put = (lo, hi, r, mat, step = 8) => { const c = lo.map((v, i) => (v + hi[i]) / 2), h = lo.map((v, i) => (hi[i] - v) / 2), f = box(c, h, r); block(f, c, h, mat, step, 20); return f; };
  const back = put([-a + 4, -hs + 6, -d - b], [w + a - 4, hb, -d], 16, S.plum, 9);
  seam(back, [[w / 2, 4, -d], [w / 2, hb - 20, -d]], 2);
  const seat = put([-10, -96, -d - 10], [w + 10, 0, 0], 13, S.plum), base = put([-10, -hs, -d - 10], [w + 10, -92, -5], 6, S.plumDark, 9); void base;
  seam(seat, [[14, -13, 0], [w / 2, -14, 0], [w - 14, -13, 0]], 1.8);
  for (const x of [-a, w]) { const f = put([x, -hs, -d - 6], [x + a, ha, e], 11, S.plum); seam(f, [[x + 12, ha - 12, e], [x + 12, -hs + 14, e], [x + a - 12, -hs + 14, e], [x + a - 12, ha - 12, e]], 1.8); } // 扶手：正面一圈縫線
}
/** R1：馬車的紅皮長椅。椅背拉扣，扣子陷進去，菱形的摺線 */
function benchBuild(floor) {
  const W = [-330, 660], mid = (W[0] + W[1]) / 2, half = (W[1] - W[0]) / 2, D0 = -128, D1 = 190, PX = 150, PY = 118, zb = D0 - 40;
  const B = []; for (let j = 0; j < 4; j++) for (let i = -4; i <= 4; i++) { const x = mid + (i + (j % 2 ? 0.5 : 0)) * PX, y = 62 + j * PY; if (Math.abs(x - mid) < half - 30) B.push([x, y]); }
  const c = [mid, 210, zb], h = [half, 222, 40], base = box(c, h, 24, 0.06);
  const tuft = (x, y) => { let k = 0; for (const [a, b] of B) { const d = ((x - a) / 34) ** 2 + ((y - b) / 34) ** 2; if (d < 9) k += Math.exp(-d); } return 17 * k; };
  const f = (x, y, z) => base(x, y, z) + (z > zb ? tuft(x, y) : 0) * 0.9;
  block(f, c, h, S.red, 7, 50);
  const front = (x, y) => [x, y, zb + 40 - 0.06 * (y - 210) + 2];
  for (const [x, y] of B) for (const [dx, dy] of [[PX / 2, PY], [-PX / 2, PY]]) { const X = x + dx, Y2 = y + dy; if (!B.some(([a, b]) => Math.hypot(a - X, b - Y2) < 4)) continue; seam(f, [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => front(mix(x, X, t), mix(y, Y2, t))), 2.2); }
  for (const [x, y] of B) { const z = front(x, y)[2] - 15; disc([x, y, z], 15, 7, S.redDark); disc([x, y, z + 5], 4.4, 5, S.brass); }
  { const q = [mid, -36, (D0 + D1) / 2], g = [half, 36, (D1 - D0) / 2], s = box(q, g, 22); block(s, q, g, S.red, 7); seam(s, [[W[0] + 20, -50, D1], [mid, -50, D1], [W[1] - 20, -50, D1]], 2.6); } // 椅面
  { const hh = (floor - 72) / 2, q = [mid, -72 - hh, (D0 + D1) / 2 - 14], g = [half - 8, hh, (D1 - D0) / 2 - 14], s = box(q, g, 6), m = block(s, q, g, S.redDark, 8);
    cut(m, (x, y, z) => Math.min(y + 72 + 26 + 7 * Math.abs(Math.sin(x / 13)), z - (D1 - 40)), 2.4, { mat: S.ink, name: 'ink' }); } // 椅面下緣一排小波浪
  { const q = [mid, 446, zb - 20], g = [half + 14, 15, 50]; block(box(q, g, 9), q, g, S.wood, 7); } // 椅背上的木框
}
/** R5 失神：鋪在地上的紫色床單，從中間往外散開的長摺 */
function sheetBuild() {
  const wave = (x, z) => { const a = Math.atan2(x, z - 500), d = Math.hypot(x, z - 500); return 6 * Math.min(1, d / 320) * Math.sin(a * 9 + 1.6 * Math.sin(a * 4 + d * 0.004)); }, f = (x, y, z) => Math.max((y - 16 - wave(x, z)) * 0.85, -60 - y, Math.abs(x) - 1100, Math.abs(z - 300) - 1300);
  block(f, [0, -18, 300], [1100, 46, 1300], S.quilt, 15, 20);
  for (let i = 0; i < 13; i++) { const a = (i * 2 * Math.PI) / 13 + 0.2, n = 5, r0 = 300 + 90 * (i % 3), r1 = r0 + 260 + 120 * (i % 2); stroke(f, Array.from({ length: n }, (_, k) => { const t = k / (n - 1), r = mix(r0, r1, t), b = a + 0.06 * Math.sin(t * 4); return [[r * Math.sin(b), 30, 500 + r * Math.cos(b)], 9 * Math.sin(Math.PI * (0.08 + 0.84 * t))]; }), { mat: S.quiltInk, name: 'ink', k: 0.7, n: 30 }); }
}
const made = {};
/** floor：椅面離地多高 */
export const sofa = () => (made.sofa ??= assemble(sofaBuild, 'sofa')).clone();
export const sheet = () => (made.sheet ??= assemble(sheetBuild, 'sheet')).clone();
export const bench = (floor) => (made.bench ??= assemble(() => benchBuild(floor), 'bench')).clone();
