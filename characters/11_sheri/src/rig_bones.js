// 骨架：VRM 1.0 humanoid 命名＋次要骨（馬尾、裙子）。座標為定型後的 [x, row, z]；角色左側＝+x。
// 所有骨頭的靜止旋轉都是零（軸向與世界座標一致），所以姿勢可以直接用世界軸的角度來寫。
import { GROUND, pchip } from './lib.js';
import { JOINT } from './underbody.js';
import { FIT } from './fit.js';
export const BONES = [], ID = {}; // { name, parent, p:[x,y,z]（y 向上）, tip:[x,y,z] }
const up = (q) => [q[0], GROUND - q[1], q[2]];
export const HUMAN = 52; // 前 52 根是 VRM humanoid
const add = (name, parent, q, tip) => { ID[name] = BONES.length; BONES.push({ name, parent: parent === null ? -1 : ID[parent], p: up(q), tip: tip && up(tip) }); };
export const SIDE = { left: 1, right: -1 }, cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------- 手指關節：與 hand.js 的 FG／TH 相同的算法，再套 fit.js 對手臂的內移（row>660 只有橫移） ----------
const O = [230, 725, -26], D = [0.438, 0.899, 0], N = [0.899, -0.438, 0], D2 = Math.PI / 180;
const inn = pchip([350, 440, 560, 660, 760], [0.8, 1, 0.9, 0.4, 0.1].map((v) => v * FIT.armIn));
const world = (p) => { const x = O[0] + D[0] * p[0] + N[0] * p[2], r = O[1] + D[1] * p[0] + N[1] * p[2]; return [x - inn(r), r, O[2] + p[1]]; };
const finger = (k, L, spread, bend) => { const P = [k]; let [x, y, z] = k; [0.46, 0.3, 0.24].forEach((q, i) => { const a = bend[i] * D2, b = spread * D2; x += L * q * Math.cos(a) * Math.cos(b); y += L * q * Math.sin(b); z -= L * q * Math.sin(a); P.push([x, y, z]); }); return P; };
const PH = ['Proximal', 'Intermediate', 'Distal'];
/** 左手（+x 側）；右手鏡像。P：三個關節＋指尖，r：半徑 */
export const FINGERS = [
  { name: 'Index', seg: PH, r: [6.2, 5.3, 4.5, 3.3], P: finger([67.5, 17.4, 0.6], 68.5, 3.8, [8, 17, 23]) }, { name: 'Middle', seg: PH, r: [6.3, 5.4, 4.6, 3.4], P: finger([71.5, 5.5, 1.8], 76.5, 0.5, [10, 20, 27]) },
  { name: 'Ring', seg: PH, r: [5.9, 5.1, 4.3, 3.2], P: finger([67.5, -6.5, 1.0], 70.5, -3.0, [14, 26, 34]) }, { name: 'Little', seg: PH, r: [5.3, 4.5, 3.8, 2.85], P: finger([60.2, -17.4, -1.1], 56.0, -7.2, [18, 31, 40]) },
  { name: 'Thumb', seg: ['Metacarpal', 'Proximal', 'Distal'], r: [8.6, 7.0, 5.6, 4.0], P: [[12, 10.8, -5.2], [37, 24.5, -11.2], [59, 31.2, -15.5], [79, 31.5, -19.5]] },
].map((f) => ({ ...f, P: f.P.map(world) }));

// ---------- 身體 ----------
const J = JOINT, CH = [['hips', null, 'spine'], ['spine', 'hips', 'chest'], ['chest', 'spine', 'upperChest'], ['upperChest', 'chest', 'neck'], ['neck', 'upperChest', 'head']];
for (const [n, p, t] of CH) add(n, p, J[n], J[t]);
add('head', 'neck', J.head, [0, 100, -2]);
for (const sd in SIDE) { const m = (q) => [q[0] * SIDE[sd], q[1], q[2]], A = [['Shoulder', 'upperChest', 'shoulder', 'upperArm'], ['UpperArm', sd + 'Shoulder', 'upperArm', 'lowerArm'], ['LowerArm', sd + 'UpperArm', 'lowerArm', 'hand']];
  for (const [n, p, j, t] of A) add(sd + n, p, m(J[j]), m(J[t]));
  add(sd + 'Hand', sd + 'LowerArm', m(J.hand), m(FINGERS[1].P[0]));
  for (const f of FINGERS) f.seg.forEach((g, i) => add(sd + f.name + g, i ? sd + f.name + f.seg[i - 1] : sd + 'Hand', m(f.P[i]), m(f.P[i + 1])));
  for (const [n, p, j, t] of [['UpperLeg', 'hips', 'upperLeg', 'lowerLeg'], ['LowerLeg', sd + 'UpperLeg', 'lowerLeg', 'foot'], ['Foot', sd + 'LowerLeg', 'foot', 'toes']]) add(sd + n, p, m(J[j]), m(J[t]));
  add(sd + 'Toes', sd + 'Foot', m(J.toes), m([55, 1446, 98])); }

// ---------- 裙子：8 條、每條 3 節；方位 0＝正前、逆時針往角色左側（+x） ----------
export const SK = { names: ['Front', 'FrontLeft', 'Left', 'BackLeft', 'Back', 'BackRight', 'Right', 'FrontRight'], rows: [678, 790, 890, 1000] };
const hw = pchip([678, 790, 890, 1000], [106, 202, 258, 290]), hf = pchip([678, 790, 890, 1000], [100, 170, 216, 250]), hb = pchip([678, 790, 890, 1000], [90, 160, 222, 252]);
export const skirtAt = (k, r) => { const a = (k * Math.PI) / 4, c = Math.cos(a); return [hw(r) * Math.sin(a), r, (c > 0 ? hf(r) : hb(r)) * c]; };
SK.names.forEach((n, k) => { for (let i = 0; i < 3; i++) add(`skirt${n}${i + 1}`, i ? `skirt${n}${i}` : 'hips', skirtAt(k, SK.rows[i]), skirtAt(k, SK.rows[i + 1])); });
/** 頭髮骨要看定型後的網格才知道位置，由 rig_hair.js 加進來 */
export const addBone = add;
