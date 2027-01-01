// 低腰七分褲：骨盆和兩條褲管是一體的距離場。前中有 V 形缺口，褲腳一圈淺灰帶。
import { limb, march, normalAt, pair, trunkF } from '../body.js';
import { THREE, catmull, clamp, mix, smooth, surf } from '../lib.js';
import { smin } from '../nets.js';
import { F, M, print } from './cloth.js';
const LEG = [[55, 572, -7, 54.5], [59.5, 645, -3, 53.5], [63, 752, 0, 48], [65, 868, -1, 42], [66, 965, -4, 37.6], [66.6, 1014, -7, 36], [68, 1072, -13, 34.8], [69, 1126, -18.4, 33.8], [69.4, 1172, -20.6, 33]];
const c = catmull(LEG), L = limb(LEG), HEM = 1170;
const legs = L;
/** 褲頭的高度：前低後高，正前方有 V 形缺口 */
export const waist = (x, z) => 541 + 15 * clamp(z / 60, -1, 1), NOTCH = [14, 29]; // 缺口的半寬與深
const open = (X, y, z) => { const x = Math.abs(X); return smin(Math.max(trunkF(x, y, z) - 3.6, y - 668), legs(x, y, z), 20); };
const top = (x, y, z) => waist(x, z) - y, notch = (x, y, z) => (z < 10 ? -20 : (NOTCH[1] * (1 - Math.abs(x) / NOTCH[0]) + waist(x, z) - y) * 0.43), hem = (x, y) => y - HEM;
pair(open, [-128, 518, -92], [128, 1178, 78], 4.6, { name: 'trouser', mat: M.trouser, line: 1.35, soft: 4, smoothN: 3, rim: 3.4, sides: [1],
  lineAt: (x, y, z) => 1 - 0.95 * Math.max(smooth(624, 640, y) * (1 - smooth(690, 712, y)) * (1 - smooth(56, 74, Math.abs(x))) * smooth(16, 26, Math.abs(z)), smooth(-10, -24, z) * (1 - smooth(10, 20, Math.abs(x))) * smooth(556, 580, y) * (1 - smooth(690, 712, y))), // 胯部凹下去的接縫不描邊
  normal: (x, y, z) => { const v = [x / 12100, 0, (z + 6) / 5000], l = Math.hypot(...v) || 1; return [v.map((q) => q / l), Math.max(1 - smooth(600, 664, y), 1 - smooth(20, 52, Math.hypot(x * 1.1, (y - 676) * 0.8)))]; }, cuts: [(x, y, z) => Math.max(top(x, y, z), notch(x, y, z)), hem] });
// 正面、背面、外側看到的位置 -> 褲子表面
const from = (o, d) => (a, b) => { const p = march(open, o(a, b), d); return { p, n: normalAt(open, p, 1.5) }; };
import { sheet } from '../shape2d.js';
const stick = (shapes, f, mat, o = {}) => sheet(shapes, f, { name: 'print', bind: 'body', mat, off: 0.9, L: 5, ...o });
const F0 = from((x, y) => [x, y, 190], [0, 0, -1]), B0 = from((x, y) => [x, y, -190], [0, 0, 1]), SR = from((z, y) => [230, y, z], [-1, 0, 0]), SL = from((z, y) => [-230, y, z], [1, 0, 0]);
const mir = (L) => L.map((s) => ({ ...(s.area ? { area: s.area.map(([x, y, k]) => [-x, y, k]) } : { stroke: s.stroke.map(([x, y, w]) => [-x, y, w]) }) })), two = (L) => [...L, ...mir(L)];
// 褲頭、門襟、燙線
stick([{ stroke: [[0, 574, 0.9], [0, 592, 1.2], [0, 611, 0.3]] }, ...two([{ stroke: [[9, 574.6, 0.6], [30, 574, 1.1], [64, 572, 1.1], [92, 564, 0.3]] }, { stroke: [[62, 576, 0.3], [62, 650, 1.1], [63, 760, 1.1], [65, 890, 1.1], [66, 1010, 1.1], [68, 1150, 1]] }])], F0, F.line);
// 鼠蹊與大腿內側的黑影
stick(two([{ area: [[7, 641, 1], [24, 626], [46, 613], [76, 603, 1], [52, 627], [34, 641], [20, 652, 1], [12, 648]] }, { area: [[88, 590, 1], [98, 620], [104, 660, 1], [94, 630]] }, { area: [[34, 972, 1], [44, 988], [60, 996, 1], [46, 1000], [36, 994]] }]), F0, F.ink);
// 背面：褲頭、臀線、燙線
stick([{ stroke: [[0, 530, 0.9], [0, 590, 1.1], [0, 622, 1.2], [0, 642, 0.3]] }, ...two([{ stroke: [[2, 541, 0.9], [50, 543, 0.9], [92, 547, 0.5]] }, { stroke: [[62, 560, 0.3], [63, 700, 1], [66, 900, 1], [67, 1020, 1], [69, 1150, 0.9]] }, { stroke: [[6, 668, 0.3], [26, 676, 1.4], [52, 672, 0.3]] }])], B0, F.line);
stick(two([{ area: [[36, 972, 1], [52, 984], [74, 980, 1], [58, 994], [42, 988]] }]), B0, F.ink);
stick([{ stroke: [[-90, 548.6, 1], [-50, 546.4, 1.9], [0, 545.4, 1.9], [50, 546.4, 1.9], [90, 548.6, 1]] }], B0, F.orange, { off: 0.9 }); // 後腰的橘色細線
// 大腿內側一路往下收尖的黑影：繞著褲管畫（角度：0 正前、-90 內側、-180 正後）
const cl = catmull(LEG), legAt = (a, y) => { let u = 0, v = 1; for (let i = 0; i < 24; i++) { const m = (u + v) / 2; cl(m)[1] < y ? (u = m) : (v = m); } const q = cl((u + v) / 2), d = (a * Math.PI) / 180, n = [Math.sin(d), 0, Math.cos(d)]; let r = q[3]; for (let i = 0; i < 4; i++) r -= open(q[0] + n[0] * r, y, q[2] + n[2] * r); return [q[0] + n[0] * r, y, q[2] + n[2] * r, n]; };
for (const m of [1, -1]) sheet([{ area: [[-128, 684, 1], [-112, 690], [-90, 694], [-76, 699], [-65, 712, 1], [-58, 730], [-60, 800], [-72, 870], [-88, 930, 1], [-96, 880], [-112, 810], [-124, 740]] }, { area: [[-62, 712, 1], [-50, 738], [-41, 782, 1], [-56, 756]] }], (a, y) => { const q = legAt(a, y); return { p: [m * q[0], q[1], q[2]], n: new THREE.Vector3(m * q[3][0], 0, q[3][2]) }; }, { name: 'print', bind: 'body', mat: F.ink, off: 0.6, L: 7 });
// 胯側的交叉綁帶
for (const f of [SR, SL]) { const Y = [568, 592, 616, 640, 664], W = (y) => mix(11, 7.4, (y - 560) / 110);
  stick([{ area: [[-W(560) - 2, 556, 1], [W(560) + 2, 553, 1], [W(620) + 2, 620], [W(676), 676, 1], [-W(676), 676, 1], [-W(620) - 2, 620]] }], f, F.ink, { off: 0.5 });
  stick(Y.slice(0, 4).flatMap((y, i) => [{ stroke: [[-W(y), y, 2.6], [W(Y[i + 1]), Y[i + 1], 2.6]] }, { stroke: [[W(y), y, 2.6], [-W(Y[i + 1]), Y[i + 1], 2.6]] }]), f, F.steel, { off: 0.8 });
  stick([-1, 1].map((s) => ({ stroke: [[s * (W(560) + 3), 553, 1.8], [s * (W(620) + 3), 620, 1.8], [s * (W(676) + 1), 680, 1.8], [s * (W(676) + 1), 760, 1.2], [s * (W(676) - 1), 900, 1], [s * (W(676) - 2), 1145, 1]] })), f, F.grey, { off: 1 }); }
// 褲腳的淺灰帶
for (const s of [1, -1]) surf({ name: 'hem', bind: 'body', mat: F.band, nu: 48, nv: 3, closed: true, line: 0, S: (u, v) => { const y = mix(1146, 1156.5, v), t = (y - 1126) / (1172 - 1126), q = [mix(69, 69.4, t), mix(-18.4, -20.6, t), mix(33.8, 33, t) + 0.8], a = u * 2 * Math.PI; return [s * (q[0] + q[2] * Math.sin(a)), y, q[1] + q[2] * Math.cos(a)]; } });
// 後腰側的小圓釦
export const buttonAt = [SR, SL].map((f) => f(-46, 552));
