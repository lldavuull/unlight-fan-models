// 骨架：VRM 1.0 的人形骨名（含手指），加上頭髮、燕尾、領帶的骨鏈。座標和其他地方一樣（y 往下）。
import { HOME } from '../ball.js';
import { B, FINGERS } from '../body.js';
import { CHAINS } from '../hair.js';
import { catmull, clamp } from '../lib.js';
import { tailAt } from '../outfit/coat.js';
import { tieAt } from '../outfit/top.js';
export const J = B.joints, BONES = [], ID = {}, SIDES = { left: 1, right: -1 };
const bone = (name, parent, p, tip) => { ID[name] = BONES.length; BONES.push({ name, parent: parent === null ? -1 : ID[parent], p, tip }); return ID[name]; };
export const FN = ['Index', 'Middle', 'Ring', 'Little', 'Thumb'], SEG = (f) => (f === 4 ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']);
bone('hips', null, J.hips, J.spine); bone('spine', 'hips', J.spine, J.chest); bone('chest', 'spine', J.chest, J.upperChest); bone('upperChest', 'chest', J.upperChest, J.neck); bone('neck', 'upperChest', J.neck, J.head); bone('head', 'neck', J.head, [0, -100, -6]);
for (const s in SIDES) { const m = (p) => [p[0] * SIDES[s], p[1], p[2]];
  bone(s + 'Shoulder', 'upperChest', m(J.shoulder), m(J.upperArm)); bone(s + 'UpperArm', s + 'Shoulder', m(J.upperArm), m(J.lowerArm)); bone(s + 'LowerArm', s + 'UpperArm', m(J.lowerArm), m(J.hand)); bone(s + 'Hand', s + 'LowerArm', m(J.hand), m(J.handEnd));
  FINGERS.forEach((c, f) => { const o = f === 4 ? 0 : 1; SEG(f).forEach((g, i) => bone(s + FN[f] + g, i ? s + FN[f] + SEG(f)[i - 1] : s + 'Hand', m(c[i + o]), m(c[i + o + 1]))); });
  bone(s + 'UpperLeg', 'hips', m(J.upperLeg), m(J.lowerLeg)); bone(s + 'LowerLeg', s + 'UpperLeg', m(J.lowerLeg), m(J.foot)); bone(s + 'Foot', s + 'LowerLeg', m(J.foot), m(J.toes)); bone(s + 'Toes', s + 'Foot', m(J.toes), m(J.toesEnd)); }
export const BODY = BONES.length; // 前面這些是人形骨，後面都是會飄的骨鏈
/** 會飄的骨鏈：{ name, kind, ids, out 往外擺的方向 [x, z], k 編號 } */
export const LINKS = []; const chain = (name, kind, parent, pts, out, more) => { const l = Math.hypot(...out) || 1, ids = pts.slice(0, -1).map((p, i) => bone(`${name}_${i + 1}`, i ? `${name}_${i}` : parent, p, pts[i + 1])), c = { name, kind, ids, out: out.map((v) => v / l), k: LINKS.length, ...more }; LINKS.push(c); return c; };
/** 髮束：髮根一段跟著頭，其餘依長度分 2～3 節 */
export const HAIR = {}; for (const c of CHAINS) { const at = catmull(c.C), L = c.C.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - c.C[i][0], p[1] - c.C[i][1], p[2] - c.C[i][2]), 0), t0 = c.kind === 'bang' ? 0.45 : 0.38, n = clamp(Math.round((L * (1 - t0)) / 42), 2, 3), e = at(1);
  HAIR[c.name] = Object.assign(chain(`hair_${c.name}`, c.kind, 'head', Array.from({ length: n + 1 }, (_, i) => at(t0 + ((1 - t0) * i) / n)), [e[0], e[2]]), { t0, n }); }
/** 燕尾：左右、前後各一條，從腰下開始分四節 */
export const TAIL_Y = [474, 600, 732, 860, 968], TAILS = {};
for (const s in SIDES) for (const k of ['Front', 'Back']) { const P = TAIL_Y.map((y) => tailAt(k === 'Front', y)).map((p) => [p[0] * SIDES[s], p[1], p[2]]), e = P[3]; TAILS[s + k] = chain(`coat_${s}${k}`, 'coat', 'hips', P, [e[0], e[2]], { side: s, front: k === 'Front' }); }
export const TIE_Y = [124, 184, 250]; chain('tie', 'tie', 'upperChest', TIE_Y.map((y) => tieAt(0, y)), [0, 1]);
bone('ball', 'hips', HOME, [HOME[0], HOME[1] - 40, HOME[2]]); // 隨行球：位置由姿勢直接指定，不跟著骨盆轉
