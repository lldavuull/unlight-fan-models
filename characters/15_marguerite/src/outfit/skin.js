// 露在外面的皮膚：肩膀與手臂、手、腰腹、小腿到腳背。被衣服蓋住的地方不建，檔案裡也沒有。
import { B, armF, creaseF, footF, handF, handOut, handQ, legF, pair, shoulderF, trunkAt, trunkF } from '../body.js';
import { D2R, mix, smooth, surf, table } from '../lib.js';
import { smin } from '../nets.js';
import { HOLE_B, HOLE_F } from './top.js';
import { F, M, both, on, print } from './cloth.js';
const [tw, tf, tb] = table(B.trunk);
/** 軀幹上的點在幾度 */
export const degOf = (x, y, z) => { const m = (tf(y) + tb(y)) / 2, r = (tf(y) - tb(y)) / 2, a = Math.abs(x) / tw(y), c = (z - m) / r; return Math.atan2(a ** 1.125, Math.sign(c) * Math.abs(c) ** 1.125) / D2R; };
export const CUFF = { p: [209, 444, -33], d: [0.50, 0.866, 0.02] }; // 手套口：手臂上的一點與手臂方向
const along = (x, y, z) => (x - CUFF.p[0]) * CUFF.d[0] + (y - CUFF.p[1]) * CUFF.d[1] + (z - CUFF.p[2]) * CUFF.d[2];
// 肩膀＋手臂（到手套口為止）
const U0 = B.joints.upperArm, UD = (() => { const d = U0.map((v, i) => v - B.joints.shoulder[i]), l = Math.hypot(...d); return d.map((v) => v / l); })(), fold = ([x, y, z]) => { const d = (x - U0[0]) * UD[0] + (y - U0[1]) * UD[1] + (z - U0[2]) * UD[2]; return 0.55 * smooth(-44, -8, d) * (1 - smooth(34, 78, d)) * smooth(168, 196, y); }; // 腋下會折起來的一圈刻意加亮，舉手時陰影邊才不會碎掉
pair(shoulderF, [28, 116, -78], [236, 478, 52], 4, { name: 'arm', mat: M.skin, line: 1.3, lineBack: 2, soft: 2.4, smoothN: 5, bias: fold, normal: (x, y, z) => [armF.out(x, y, z), smooth(6, 26, trunkF(x, y, z) - armF(x, y, z))], keep: ([x, y, z]) => { if (along(x, y, z) > 8) return false; if (armF(x, y, z) < trunkF(x, y, z) - 5) return true; if (y > 268) return false; const d = degOf(x, y, z); return d > HOLE_F(y) - 9 && d < HOLE_B(y) + 9; } });
// 手
pair((x, y, z) => smin(handF(x, y, z), armF(x, y, z), 6), [232, 512, -62], [326, 668, 16], 1.8, { name: 'hand', mat: M.hand, line: 1.05, soft: 1.2, smoothN: 4, lineAt: (x, y, z) => 1 - 0.9 * smooth(0.5, 2, creaseF(x, y, z)), normal: (x, y, z) => [handOut(x, y, z), 0.75 * smooth(58, 78, handQ(x, y, z)[0])], keep: ([, y]) => y > 526 });
// 腰腹：前後兩個開口看得到
surf({ name: 'belly', bind: 'body', mat: M.skin, nu: 84, nv: 36, closed: true, line: 1.2, bias: (u) => -0.5 * smooth(0.3, 0.1, Math.cos(u * 2 * Math.PI) + 0.5), S: (u, v) => { const y = mix(362, 590, v), a = u * 360, c = Math.cos(a * D2R), s = Math.abs(Math.sin(a * D2R)), p = trunkAt(a, y); const g = Math.exp(-((p[0] / 7) ** 2)) * smooth(380, 420, y) * (1 - smooth(478, 520, y)); // 中線淺溝
  p[2] += c > 0 ? -1.8 * g : 1.2 * Math.exp(-((p[0] / 6) ** 2)) * (1 - smooth(440, 490, y)); return p; } });
// 小腿、腳踝、腳背
pair((x, y, z) => smin(legF(x, y, z), footF(x, y, z), 8), [36, 1152, -50], [94, 1436, 112], 3.2, { name: 'leg', mat: M.skin, line: 1.2, soft: 2.4, smoothN: 5, normal: (x, y, z) => [legF.out(x, y, z), 1 - smooth(1290, 1330, y)], keep: ([, y, z]) => y > 1160 && y < (z > 66 ? 0 : 1412) });
// 腹部的線與影
const belly = (x, y) => trunkAt.front(x, y);
print([{ stroke: [[0.6, 408, 0.2], [0, 430, 1.3], [0.4, 452, 0.9], [0.2, 468, 0.2]] }, { stroke: [[-1.8, 480, 0.3], [-0.6, 486, 2.2], [1.6, 491, 0.4]] }], belly, F.ink, { off: 0.5 });
both([{ stroke: [[30, 512, 0.2], [25, 526, 1], [18, 540, 0.2]] }], belly, F.ink, { off: 0.5 });
both([{ area: [[3, 408, 1], [6, 430], [5, 452], [1.2, 474, 1], [0.6, 440]] }, { area: [[34, 506, 1], [31, 522], [20, 543, 1], [25, 527]] }, { area: [[46, 404, 1], [52, 440], [60, 480], [70, 520], [76, 580, 1], [104, 580, 1], [90, 520], [80, 470], [74, 430], [72, 404, 1]] }], belly, F.skinShade, { off: 0.3 });
// 後腰：脊椎線與影
const loin = (x, y) => trunkAt.back(x, y);
print([{ stroke: [[0, 404, 1], [0.5, 440, 1.4], [0, 474, 0.2]] }], (x, y) => { const p = loin(x, y); p[2] += 1; return p; }, F.ink, { off: 0.6 });
