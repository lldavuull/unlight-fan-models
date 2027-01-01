// 上身：白背心（肩襠）、大領子、橘領帶、腋下露出來的深藍內層。
import { shoulderF, trunkAt } from '../body.js';
import { D2R, THREE, catmull, clamp, frame, mix, pchip, root, smooth, solid, surf } from '../lib.js';
import { F, M, both, mirror, on, piping, print } from './cloth.js';

/** 沿法線推到離皮膚至少 d 的地方：肩膀和手臂接起來的圓角不會穿出背心 */
export const above = (p, d) => { const q = [...p]; for (let i = 0; i < 4; i++) { const v = shoulderF(...q); if (v >= d) break; const e = 0.5, g = [0, 1, 2].map((k) => { const a = [...q], b = [...q]; a[k] += e; b[k] -= e; return shoulderF(...a) - shoulderF(...b); }), l = Math.hypot(...g) || 1; for (let k = 0; k < 3; k++) q[k] += (g[k] / l) * (d - v); } return q; };
// 袖襱：高度 -> 布料蓋到中線外多遠（前、後）；換算成角度就是 HOLE_F、HOLE_B
const OFF = 2.6, TOPY = 134.6, XF = pchip([130, 134, 142, 154, 170, 188, 206, 224, 240, 254], [72, 71.6, 70.4, 69.4, 68.6, 69, 70.6, 74, 79, 85]), XB = pchip([130, 134, 146, 164, 186, 206, 224, 240], [72, 71.8, 72.4, 73.4, 74.6, 76.4, 79.4, 83]);
export const HOLE_F = (y) => trunkAt.deg(XF(y), y, OFF), HOLE_B = (y) => 180 - trunkAt.deg(XB(y), y, OFF);
/** 背心下緣＝外套上緣：角度 -> 高度。90 度附近是腋下的 V 形缺口 */
export const EDGE = pchip([0, 25, 46, 64, 72, 90, 108, 118, 140, 180], [247, 241, 243, 252, 266, 303, 262, 236, 229, 231]);
export const yokeAt = (d, y, off = OFF) => above(trunkAt(d, y, off), off);
const ys = (v, end) => (v < 0.5 ? pchip([0, 0.1, 0.3, 0.5], [112, 122, 136, 156])(v) : mix(156, end, (v - 0.5) * 2)); // 肩線附近分得比較密
surf({ name: 'yoke', bind: 'body', mat: M.yoke, nu: 54, nv: 46, thick: 1.6, line: 1.2, S: (u, v) => { const s = 2 * u - 1, y = ys(v, EDGE(Math.abs(s) * 66) + 3); return yokeAt(s * HOLE_F(y), y); } });
surf({ name: 'yoke', bind: 'body', mat: M.yoke, nu: 54, nv: 42, thick: 1.6, line: 1.2, S: (u, v) => { const s = 2 * u - 1, y = ys(v, EDGE(180 - Math.abs(s) * 62) + 3); return yokeAt(180 - s * (180 - HOLE_B(y)), y); } });
// 滾邊：肩膀 → 前袖襱 → 腋下 V 形缺口 → 後袖襱 → 肩膀，繞一圈
{ const P = [yokeAt(90, TOPY - 1, 3.4), ...[138, 146, 158, 172, 188, 204, 220, 236, 248].map((y) => yokeAt(HOLE_F(y), y, 3.4)), ...[70, 76, 83, 90, 97, 104, 111].map((d) => trunkAt(d, EDGE(d), 5)), ...[236, 226, 214, 198, 182, 166, 152, 142].map((y) => yokeAt(HOLE_B(y), y, 3.4))], n = P.length, c = (t) => { const f = (((t % 1) + 1) % 1) * n, i = Math.floor(f), s = f - i, [a, b, d, e] = [-1, 0, 1, 2].map((k) => P[(i + k + n) % n]); return b.map((_, k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * s * s + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * s * s * s)); };
  for (const s of [1, -1]) surf({ name: 'piping', bind: 'body', mat: M.metal, nu: 8, nv: 120, closed: true, line: 1, lineV: (v) => 1, S: (u, v) => { const p = c(v), a = c(v + 1e-3), b = c(v - 1e-3), t = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(), o = new THREE.Vector3(p[0], 0, p[2] + 6).normalize(), x = new THREE.Vector3().crossVectors(t, o).normalize(), y = new THREE.Vector3().crossVectors(x, t), g = u * 2 * Math.PI, q = new THREE.Vector3(...p).addScaledVector(x, 2 * Math.cos(g)).addScaledVector(y, 1.7 * Math.sin(g)); return [s * q.x, q.y, q.z]; } }); }

// 正面 (x, y) -> 背心表面
const front = (x, y) => above(trunkAt.front(x, y, OFF), OFF);
// 肩膀的弧形褶線、按扣
both([
  { stroke: [[43, 161, 0.4], [44, 172, 1.1], [47.6, 181, 1.1], [51, 187, 0.3]] }, { stroke: [[48.4, 159.4, 0.4], [49.4, 170, 1.1], [53.4, 178.6, 1.1], [58, 184.6, 0.3]] }, { stroke: [[53.8, 157.8, 0.4], [55, 167, 1.1], [59, 174.6, 1.1], [63.6, 180, 0.3]] }, { stroke: [[59.2, 156.2, 0.4], [60.4, 163.4, 1.1], [63.6, 169, 1.1], [67, 173, 0.3]] },
  { stroke: [[38, 163, 0.3], [52, 157.6, 1.3], [68, 154, 0.5]] },
], front, F.line, { off: 0.6 });
const ring = (x, y, r, w, n = 28) => ({ stroke: Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), w]) }), SX = 56, SY = 197;
both([ring(SX, SY, 9.6, 1.2)], front, F.line, { off: 0.7 });
for (const s of [1, -1]) { const { p, n } = on(front)(SX, SY), q = [s * p[0], p[1], p[2]], m = n.clone(); m.x *= s; const at = frame(q, m);
  solid(new THREE.CylinderGeometry(5.4, 5.8, 2.6, 28).rotateX(Math.PI / 2), at, { name: 'snap', bind: 'body', mat: M.brass, line: 1 }); solid(new THREE.TorusGeometry(2.9, 0.75, 8, 24).translate(0, 0, 1.5), at, { name: 'snap', bind: 'body', mat: M.brass, line: 0.6, smooth: true }); }
// 條碼：兩邊各做一份，一次只顯示一份（1 畫面右、-1 畫面左）
const bars = (s) => print([[0, 1.6], [2.4, 0.9], [4.2, 2], [7.4, 0.8], [9.2, 1.4], [11.8, 2.2], [15, 0.8], [17, 1.5], [19.6, 0.9]].map(([x, w]) => [[s * (x + 26), 213], [s * (x + 26 + w), 213], [s * (x + 26 + w), 221.6], [s * (x + 26), 221.6]]), front, F.ink, { off: 0.6 });
const CODE = new Map([1, -1].map((s) => [s, bars(s)])); export const setCode = (s) => CODE.forEach((m, k) => (m.visible = k === s)); setCode(1);
// 中線
print([{ stroke: [[0, 130, 1], [0, 170, 1.1], [0, 246, 1.1]] }], front, F.line, { off: 0.6 });

// ---------- 深藍內層：腋下的缺口和拉鍊底下看得到 ----------
{ const top = pchip([0, 44, 58, 74, 94, 118, 130, 180], [350, 350, 240, 243, 249, 252, 340, 352]), bot = pchip([0, 60, 120, 150, 180], [403, 402, 398, 372, 366]);
  surf({ name: 'inner', bind: 'body', mat: M.navy, nu: 110, nv: 20, closed: true, thick: 1, line: 1, S: (u, v) => { const d = ((u * 360 + 180) % 360) - 180, a = Math.abs(d); return above(trunkAt(d, mix(top(a), bot(a), v), 1.5), 1.5); } });
  const side = (x, y) => trunkAt(91 + x / 1.62, y, 1.5); both([{ stroke: [[2, 250, 0.9], [1, 300, 1]] }], side, F.line, { off: 1.2 }); }

// ---------- 領子：立領翻下來的兩片大尖領 ----------
const T = catmull([[7, 108.5, 31], [17, 102, 27.4], [27, 96, 13], [30.6, 93, -8], [23.6, 92.6, -31], [0, 93.4, -41]]), E = catmull([[34, 163, 50], [45.4, 152, 42], [56.5, 138, 23], [57.6, 129.4, -10], [41, 126, -43], [0, 127, -54.6]]);
for (const s of [1, -1]) {
  const S = (u, v) => { const k = u ** 1.15, a = T(k), b = E(k), m = Math.sin(v * Math.PI) * (3 + 3 * smooth(0, 0.3, u)), p = a.map((q, i) => mix(q, b[i], v)), l = Math.hypot(p[0], p[2] + 8) || 1; return [s * (p[0] + (p[0] / l) * m), p[1] - m * 0.5, p[2] + ((p[2] + 8) / l) * m]; };
  surf({ name: 'collar', bind: 'body', mat: M.collar, nu: 48, nv: 20, thick: 2, line: 1.4, S });
  const pin = on(S, () => [0, 120, -8], 0.01)(0.1, 0.84); solid(new THREE.CylinderGeometry(1.5, 1.5, 1, 14).rotateX(Math.PI / 2), frame(pin.p, pin.n), { name: 'snap', bind: 'body', mat: M.brass, line: 0.6 }); // 領尖的小釦
}
surf({ name: 'collar', bind: 'body', mat: M.collar, nu: 60, nv: 8, closed: true, thick: 1.6, line: 0, S: (u, v) => { const a = u * 2 * Math.PI, f = Math.max(0, Math.cos(a)), y = mix(98 + 15 * f ** 2, 130, v), q = smooth(96, 130, y); return [Math.sin(a) * mix(28, 32, q), y, -6.6 + Math.cos(a) * mix(33, 35, q)]; } }); // 立領
// ---------- 領帶 ----------
const TY = [104, 112, 124, 130, 160, 200, 236], hw = pchip(TY, [9.5, 9.6, 6.6, 6.8, 10.6, 15, 19]), tz = (y) => { const q = trunkAt.front(0, y, 0)[2]; return Math.max(q + 6.5, mix(43, 62, smooth(118, 200, y))); };
export const tieAt = (x, y, off = 0) => [x, y, tz(y) + off - 0.012 * x * x];
surf({ name: 'tie', bind: 'body', mat: M.orange, nu: 12, nv: 44, thick: 2.4, line: 1.3, S: (u, v) => { const s = 2 * u - 1, y = mix(122, 238 + 12 * (1 - Math.abs(s)), v); return tieAt(s * hw(y), y); } });
const knot = (x, y, off = 0) => { const v = (y - 105) / 21; return [x, y, 45.5 + 3.4 * Math.sin(clamp(v, 0, 1) * Math.PI) - 0.034 * x * x + off]; };
surf({ name: 'tie', bind: 'body', mat: M.orange, nu: 14, nv: 14, thick: 5, line: 1.4, S: (u, v) => { const s = 2 * u - 1, y = mix(105, 126, v); return knot(s * mix(10.6, 6.6, smooth(0, 1, v)), y + 1.6 * (1 - s * s) * (v - 0.5) * 2); } });
const CH = (y) => [[-hw(y) - 0.1, y], [0, y + 10], [hw(y) + 0.1, y], [hw(y + 8.4) + 0.1, y + 8.4], [0, y + 18.4], [-hw(y + 8.4) - 0.1, y + 8.4]], tp = { name: 'tieprint', off: 0.5 };
print([CH(209)], tieAt, F.chevron, tp);
print([{ area: [[2.4, 128, 1], [6.6, 128, 1], [10.4, 160], [14.8, 200], [18.6, 234, 1], [15, 222], [9, 170]] }], tieAt, F.orangeDark, { ...tp, off: 0.35 });
print([{ stroke: [[-7.4, 127.6, 1.6], [-3, 129.6, 2.6], [3, 129.6, 2.6], [7.4, 127.6, 1.6]] }, { stroke: [[1.6, 131, 1.4], [3.2, 140, 1], [4, 152, 0.1]] }], tieAt, F.ink, tp);
print([{ stroke: [[5.4, 106.6, 0.3], [3.4, 114, 1.3], [1.2, 121, 0.3]] }, { stroke: [[-7.6, 108, 0.2], [-4, 112, 1], [-3, 117, 0.2]] }], knot, F.ink, tp);
print([{ area: [[6.8, 106, 1], [10.2, 106, 1], [8.6, 116], [6.2, 124, 1], [4.6, 120]] }], knot, F.orangeDark, { ...tp, off: 0.35 });
for (const m of root.children) if (m.name === 'tie' || m.name === 'tieprint') m.userData.sway = 'tie'; // 領結以下跟著領帶的骨鏈
