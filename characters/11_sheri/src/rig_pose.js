// 姿勢與頭髮飄動的計算：正向運動學、測試姿勢、髮束的波浪與球形碰撞（全部只跟時間有關，不看鏡頭）
import { THREE, GROUND, clamp, smooth } from './lib.js';
import { BONES, ID, SK } from './rig_bones.js';
import { CHAINS } from './rig_hair.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, D = Math.PI / 180;
const rot = (x, y, z, deg) => new Q4().setFromAxisAngle(new V3(x, y, z).normalize(), deg * D);
/** 讓往下垂的骨頭朝水平方向 (x,z) 擺出去 deg 度 */
const swing = (x, z, deg) => rot(-z, 0, x, deg);
const both = (n, x, y, z, deg) => ({ ['left' + n]: rot(x, y, z, deg), ['right' + n]: rot(x, -y, -z, deg) });
const skirtSwing = (f) => Object.fromEntries(SK.names.flatMap((n, k) => { const a = (k * Math.PI) / 4, g = f(a, n); return [1, 2, 3].map((i) => [`skirt${n}${i}`, swing(Math.sin(a), Math.cos(a), g[i - 1] ?? 0)]); }));
/** 測試姿勢：骨名 → 相對靜止姿勢的旋轉（世界軸） */
export const POSES = {
  異質者: () => ({ ground: true, hips: rot(1, 0, 0, -4), spine: rot(1, 0, 0, -8), chest: rot(1, 0, 0.1, -8), upperChest: rot(1, 0, 0, -4), neck: rot(1, 0, 0.5, -7), head: rot(1, 0.4, 0.8, -13), // 被往後震開：仰頭、上身後傾、雙手往後甩
    leftUpperArm: rot(1, 0, 0.75, 34), rightUpperArm: rot(1, 0, -1.1, 42), leftLowerArm: rot(1, 0, 0, -14), rightLowerArm: rot(1, 0, 0, -8), leftHand: rot(1, 0, 0.3, 16), rightHand: rot(1, 0, -0.3, 18),
    leftUpperLeg: rot(1, 0, -0.35, -14), leftLowerLeg: rot(1, 0, 0, 10), leftFoot: rot(1, 0, 0, 9), rightUpperLeg: rot(1, 0, -0.25, 16), rightLowerLeg: rot(1, 0, 0, 10), rightFoot: rot(1, 0, 0, -21), ...skirtSwing(() => [3, 4, 4]) }),
  歪頭: (d = 14) => ({ spine: rot(0, 0, 1, -2), chest: rot(0, 1, 0.3, -5), neck: rot(0, 0, 1, d * 0.4), head: rot(0.15, -0.25, 1, d * 0.6), ...both('UpperArm', 0, 0, 1, -4), rightLowerArm: rot(1, 0, 0, -22), leftLowerArm: rot(1, 0, 0, -10) }), // 官方圖幾乎都歪著頭
  手臂抬起: (d = 60) => ({ ...both('Shoulder', 0, 0, 1, d / 6), ...both('UpperArm', 0, 0, 1, (d * 5) / 6) }),
  手肘彎: (d = 75) => ({ ...both('UpperArm', 1, 0, 0, -10), ...both('LowerArm', -0.862, -0.507, 0, d) }),
  頭轉: (d = 35) => ({ neck: rot(0, 1, 0, d * 0.4), head: rot(0, 1, 0, d * 0.6) }),
  走路: (d = 16) => ({ ground: true, spine: rot(0, 1, 0, -2), chest: rot(0, 1, 0, -2), neck: rot(0, 1, 0, 2), head: rot(0, 1, 0, 2),
    leftUpperLeg: rot(1, 0, 0, -d), leftLowerLeg: rot(1, 0, 0, d * 0.4), leftFoot: rot(1, 0, 0, d * 0.6), rightUpperLeg: rot(1, 0, 0, d * 0.7), rightLowerLeg: rot(1, 0, 0, d), rightFoot: rot(1, 0, 0, -d * 0.7),
    leftUpperArm: rot(1, 0, 0.25, d * 0.8), rightUpperArm: rot(1, 0, 0.25, -d * 0.8), leftLowerArm: rot(1, 0, 0, -d * 0.4), rightLowerArm: rot(1, 0, 0, -d), ...skirtSwing((a) => { const f = Math.cos(a); return [1.5 * Math.abs(f), 1.5 * Math.abs(f), 1 * Math.abs(f)]; }) }),
};
// ---------- 正向運動學 ----------
export const FK = { q: [], R: [], P: [], M: null };
export function initFK() { const n = BONES.length; FK.M = new Float32Array(n * 12); BONES.forEach((b, i) => { FK.q[i] = new Q4(); FK.R[i] = new Q4(); FK.P[i] = new V3(...b.p); b.off = b.parent < 0 ? b.p : b.p.map((v, k) => v - BONES[b.parent].p[k]); }); }
const v = new V3(), m4 = new THREE.Matrix4();
const place = (i) => { const b = BONES[i]; v.set(...b.off); if (b.parent < 0) { FK.P[i].copy(v); FK.R[i].copy(FK.q[i]); } else { FK.P[i].copy(v.applyQuaternion(FK.R[b.parent])).add(FK.P[b.parent]); FK.R[i].multiplyQuaternions(FK.R[b.parent], FK.q[i]); } };
const matrix = (i) => { const e = m4.makeRotationFromQuaternion(FK.R[i]).elements, j = BONES[i].p, p = FK.P[i], o = i * 12, M = FK.M; for (let r = 0; r < 3; r++) { M[o + r * 4] = e[r]; M[o + r * 4 + 1] = e[r + 4]; M[o + r * 4 + 2] = e[r + 8]; M[o + r * 4 + 3] = p.getComponent(r) - (e[r] * j[0] + e[r + 4] * j[1] + e[r + 8] * j[2]); } };
export const move = (i, p, out = new V3()) => { const M = FK.M, o = i * 12; return out.set(M[o] * p[0] + M[o + 1] * p[1] + M[o + 2] * p[2] + M[o + 3], M[o + 4] * p[0] + M[o + 5] * p[1] + M[o + 6] * p[2] + M[o + 7], M[o + 8] * p[0] + M[o + 9] * p[1] + M[o + 10] * p[2] + M[o + 11]); };

// ---------- 頭髮：碰撞球（跟著骨頭走） ----------
const BALL = [['head', 0, 190, 8, 88], ['head', 0, 245, 18, 74], ['head', 0, 288, 28, 46], ['neck', 0, 325, -2, 42], ['upperChest', 0, 372, -4, 60], ['upperChest', 44, 392, -16, 54], ['upperChest', -44, 392, -16, 54], ['upperChest', 0, 440, -10, 68]];
for (const s of [1, -1]) { const a = s > 0 ? 'left' : 'right'; BALL.push([a + 'Shoulder', s * 92, 385, -14, 56], [a + 'UpperArm', s * 112, 412, -16, 58], [a + 'UpperArm', s * 130, 460, -20, 48], [a + 'UpperArm', s * 144, 515, -23, 44], [a + 'LowerArm', s * 165, 585, -27, 46], [a + 'LowerArm', s * 190, 645, -27, 56], [a + 'LowerArm', s * 208, 686, -27, 74], [a + 'LowerArm', s * 224, 726, -27, 90], [a + 'LowerArm', s * 232, 750, -27, 92], [a + 'Hand', s * 258, 786, -26, 48]); }
/** 表情帶起的飄起程度 0..1（異質者：馬尾往外再直直豎起，瀏海掀開露出額頭） */
export const UP = { v: 0 }, FACE_UP = { 異質者: 1, 迎戰: 0.22, 大笑: 0.15, 警戒: 0.1, 呼喊: 0.3, 斥責: 0.15 };
const RISE = [50, 42, 32, 20, 12, 6], LIFT = [5, 5, 5, 4, 4, 4], AMP = [1.2, 2, 3.2, 4.5, 6, 7.5];
const wave = (c, i, t, T) => { const ph = c.k * 1.7 + (c.side < 0 ? 2.3 : 0), a = (2 * Math.PI * t) / T[0], b = (2 * Math.PI * t) / T[1];
  if (c.kind === 'tail') { const j = 0.85 + 0.3 * Math.abs(Math.sin(ph * 3.1)); return [(LIFT[i] + RISE[i] * UP.v) * j + AMP[i] * (Math.sin(a - 0.8 * i + ph) + 0.25 * Math.sin(b - 1.1 * i + 2 * ph)), 0.7 * AMP[i] * Math.sin(a - 0.8 * i + ph + 1.9)]; }
  if (c.kind === 'plume' || c.kind === 'short') { const g = 1 - smooth(0.55, 0.98, UP.v), q = c.kind === 'short' ? 4 : [1.6, 2.6, 3.8][i]; return [q * Math.sin(a * 1.5 - 0.9 * i + ph) - (c.kind === 'short' ? 38 : 26 - 6 * i) * g, 0.8 * q * Math.sin(b * 1.5 - 0.9 * i + 2 * ph)]; } // 換上來的瞬間還是低的，跟著 UP 甩上去
  const g = c.kind === 'bang' ? 3.2 : c.kind === 'side' ? 4.5 : 6, q = c.k * 0.5 + (c.side < 0 ? 1.3 : 0); return [g * (1 + Math.sin(a - 0.7 * i + q)) + UP.v ** 2 * (c.kind === 'bang' ? 40 : c.kind === 'side' ? 40 : 30), 0.6 * g * Math.sin(a - 0.7 * i + q + 1.7)]; }; // 只往外擺，不會碰到臉
const ax = new V3(), n = new V3(), tip = new V3(), dq = new Q4(), qi = new Q4(), rc = new V3();
export const LIVE = [6.2, 4.3], LOOP = [4, 2];
/** 只在有姿勢或飄動時呼叫；amt=0 時只做碰撞（姿勢把肩膀轉過來時髮束讓開） */
function solveHair(t, amt, T) { let hits = 0;
  for (const c of CHAINS) c.bones.forEach((b, i) => { const [o, s] = amt ? wave(c, i, t, T) : [0, 0], [x, , z] = c.dir; FK.q[b].copy(swing(x, z, o * amt)).premultiply(swing(z, -x, s * amt)); if (c.kind === 'tail' && i < 3 && UP.v > 0.01) { const Rp = FK.R[BONES[b].parent]; FK.q[b].premultiply(new Q4().copy(Rp).invert().multiply(new Q4().slerp(new Q4().copy(FK.R[ID.head]).invert(), 0.36 * UP.v)).multiply(Rp)); } place(b); /* 仰頭時馬尾仍往正上方豎 */
    if (c.kind !== 'tail') return; const tp = BONES[b].tip, len = Math.hypot(...tp.map((q, k) => q - BONES[b].p[k]));
    for (let it = 0; it < 6; it++) for (const B of BALL) { const id = ID[B[0]], cR = [B[1], GROUND - B[2], B[3]]; move(id, cR, rc);
      for (const u of [0.6, 1.0]) {
        const ptR = [BONES[b].p[0] + (tp[0] - BONES[b].p[0]) * u, BONES[b].p[1] + (tp[1] - BONES[b].p[1]) * u, BONES[b].p[2] + (tp[2] - BONES[b].p[2]) * u];
        tip.set(...ptR).sub(v.set(...BONES[b].p)).applyQuaternion(FK.R[b]).add(FK.P[b]);
        const need = Math.min(B[4] + c.r, Math.hypot(...ptR.map((q, k) => q - cR[k]))), d = tip.distanceTo(rc); if (d >= need - 1e-3) continue; hits++;
        n.copy(tip).sub(rc).divideScalar(d || 1); tip.sub(FK.P[b]); ax.crossVectors(tip, n); const s2 = ax.length(); if (s2 < 1e-3) continue;
        const segLen = len * u; dq.setFromAxisAngle(ax.divideScalar(s2), Math.min(0.65, ((need - d) / Math.max(0.3, s2 / segLen)) / segLen)); FK.R[b].premultiply(dq); FK.q[b].copy(qi.copy(FK.R[BONES[b].parent]).invert().multiply(FK.R[b]));
      } } });
  return hits; }
/** pose：骨名→四元數（可為 null）；t：秒；amt：飄動量 0..1 */
export function solve(pose, t = 0, amt = 0, T = LIVE, soles = null) {
  const hair = CHAINS.length ? Math.min(...CHAINS.map((c) => c.bones[0]), ID.leftTailRoot) : BONES.length;
  const body = (dy) => { for (let i = 0; i < hair; i++) { const q = pose?.[BONES[i].name]; q ? FK.q[i].copy(q) : FK.q[i].identity(); place(i); } if (dy) for (let i = 0; i < hair; i++) FK.P[i].y += dy; for (let i = 0; i < hair; i++) matrix(i); };
  body(0); if (pose?.sit) { FK.dy = pose.sit - FK.P[ID.hips].y; body(FK.dy); } /* 坐在椅子上：骨盆的高度是固定的 */ else if (pose?.ground && soles?.length) { let lo = 1e9; for (const [id, p] of soles) for (let i = 0; i < p.length; i += 3) lo = Math.min(lo, move(id, [p[i], p[i + 1], p[i + 2]], v).y); for (const [n, p, r] of pose.touch ?? []) lo = Math.min(lo, move(ID[n], p, v).y - r); /* 坐、躺的姿勢：腳以外的地方先碰到地 */ FK.dy = -lo; body(-lo); } else FK.dy = 0;
  for (const s of ['left', 'right']) { const i = ID[s + 'TailRoot'], q = pose?.[s + 'TailRoot']; q ? FK.q[i].copy(q) : FK.q[i].identity(); place(i); }
  FK.hits = solveHair(t, amt, T); for (let i = hair; i < BONES.length; i++) matrix(i);
}
export { rot, swing };
