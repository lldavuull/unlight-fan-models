// 姿勢：用「手掌、腳掌在哪裡」來描述，手肘和膝蓋由兩段式反向運動學算出來。這裡的向量都是 three 的方向（y 往上）。
import { HOME } from '../ball.js';
import { B } from '../body.js';
import { THREE, clamp, mix } from '../lib.js';
import { BODY, BONES, FN, ID, J, LINKS, SEG, SIDES } from './bones.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, D = Math.PI / 180, up = (p) => new V3(p[0], -p[1], p[2]);
export const rot = (x, y, z, deg) => new Q4().setFromAxisAngle(new V3(x, y, z).normalize(), deg * D);
/** 讓往下垂的骨頭朝水平方向 (x, z) 擺出去 deg 度 */
export const swing = (x, z, deg) => rot(-z, 0, x, deg);
const turn = (list) => (list ?? []).reduce((q, [x, y, z, d]) => q.multiply(rot(x, y, z, d)), new Q4());

// ---------- 正向運動學 ----------
const P0 = BONES.map((b) => up(b.p)), OFF = BONES.map((b, i) => (b.parent < 0 ? P0[i].clone() : P0[i].clone().sub(P0[b.parent])));
export const FK = { q: BONES.map(() => new Q4()), R: BONES.map(() => new Q4()), P: P0.map((p) => p.clone()), M: new Float32Array(BONES.length * 12) };
const v = new V3(), m4 = new THREE.Matrix4(), inv = (q) => q.clone().invert();
const place = (i, move) => { const p = BONES[i].parent; if (p < 0) { FK.P[i].copy(OFF[i]); if (move) FK.P[i].add(move); FK.R[i].copy(FK.q[i]); } else { FK.P[i].copy(v.copy(OFF[i]).applyQuaternion(FK.R[p])).add(FK.P[p]); FK.R[i].multiplyQuaternions(FK.R[p], FK.q[i]); } };
const matrix = (i) => { const e = m4.makeRotationFromQuaternion(FK.R[i]).elements, j = P0[i], p = FK.P[i], o = i * 12, M = FK.M; for (let r = 0; r < 3; r++) { M[o + r * 4] = e[r]; M[o + r * 4 + 1] = e[r + 4]; M[o + r * 4 + 2] = e[r + 8]; M[o + r * 4 + 3] = p.getComponent(r) - (e[r] * j.x + e[r + 4] * j.y + e[r + 8] * j.z); } };

// ---------- 反向運動學：上段、下段兩根骨頭，末端走到 t，中間關節往 pole 那邊彎 ----------
const basis = (f, h) => { const x = f.clone().normalize(), z = h.clone().addScaledVector(x, -h.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, new V3().crossVectors(z, x), z); };
const between = (f0, h0, f1, h1) => new Q4().setFromRotationMatrix(basis(f1, h1).multiply(basis(f0, h0).transpose()));
const ik = (a, b, c, t, pole, bend) => { const d1 = b.clone().sub(a), d2 = c.clone().sub(b), A = d1.length(), C = d2.length(), T = t.clone().sub(a), d = clamp(T.length(), Math.abs(A - C) + 1, (A + C) * 0.99995), u = T.normalize(), p = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), x = (A * A - C * C + d * d) / (2 * d), y = Math.sqrt(Math.max(0, A * A - x * x)), e = u.clone().multiplyScalar(x).addScaledVector(p, y), h = new V3().crossVectors(p, u), h0 = new V3().crossVectors(d1, bend); // bend：靜止時下段往哪邊折
  return [between(d1, h0, e, h), between(d2, h0, u.clone().multiplyScalar(d).sub(e), h)]; };
const HF = new V3(B.hand.along[0], -B.hand.along[1], B.hand.along[2]).normalize(), HN = new V3(HF.y, -HF.x, 0); // 手靜止時：指尖方向、手心方向（畫面右側那隻）
/** 繞著軸 f 的那一份旋轉 */
const twistOf = (q, f) => { const d = q.x * f.x + q.y * f.y + q.z * f.z, a = 2 * Math.atan2(d, q.w); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
/** 手指：每一指三節各彎幾度；spread 往兩側張開；thumb [往手心, 往食指] */
const HANDS = { 放鬆: { curl: [[6, 10, 6], [10, 14, 8], [14, 18, 10], [18, 22, 12]], thumb: [6, 4] }, 伸直: { curl: [[-6, -6, -4], [-5, -6, -4], [-5, -6, -4], [-4, -6, -4]], thumb: [0, 0] }, 握拳: { curl: [[62, 84, 50], [68, 86, 52], [72, 86, 52], [74, 84, 50]], thumb: [34, 30] }, 輕握: { curl: [[40, 62, 34], [50, 66, 38], [56, 68, 40], [60, 68, 40]], thumb: [24, 20] },
  垂指: { curl: [[2, 8, 6], [26, 20, 10], [38, 22, 12], [20, 18, 10]], thumb: [14, 10], spread: [6, 0, -2, -8] }, 指天: { curl: [[-12, -4, -2], [34, 46, 24], [52, 58, 30], [58, 60, 32]], thumb: [12, 6], spread: [4, 0, 0, 0] }, 張開: { curl: [[-8, 4, 2], [-4, 6, 4], [-2, 8, 4], [0, 8, 6]], thumb: [-12, -8], spread: [9, 2, -4, -12] } };
const hand = (s, name, out) => { const k = SIDES[s], o = typeof name === 'string' ? HANDS[name] : name; o.curl.forEach((c, f) => c.forEach((d, i) => { const q = rot(0.1, -0.25 * k, -k, d); if (!i && o.spread) q.premultiply(rot(HN.x * k, HN.y, 0, o.spread[f] * k)); out[s + FN[f] + SEG(f)[i]] = q; }));
  const [a, b] = o.thumb; out[s + 'ThumbMetacarpal'] = rot(HF.x * k, HF.y, 0, a * k).multiply(rot(HN.x * k, HN.y, 0, -b * k * 0.6)); out[s + 'ThumbProximal'] = rot(HF.x * k, HF.y, 0, a * 0.7 * k).multiply(rot(HN.x * k, HN.y, 0, -b * k)); out[s + 'ThumbDistal'] = rot(0.1, -0.25 * k, -k, b); };
const ANKLE = -J.foot[1], LEG = [J.upperLeg, J.lowerLeg, J.foot];
/**
 * 把姿勢的描述變成每根骨頭的旋轉。
 * hips／spine／chest／upperChest／neck／head：一串 [軸x, 軸y, 軸z, 角度]；move：骨盆水平位移 [x, z]
 * left／right：手。shoulder 肩膀轉多少；to 手腕位置、elbow 手肘朝哪邊、dir 指尖方向、palm 手心方向——x 都是「往身體外側」，所以左右可以共用同一組數字；at：'chest'＝跟著胸口、'hips'＝跟著骨盆；fingers 手指的樣子
 * tails：燕尾 { leftFront／leftBack／rightFront／rightBack: 每一節 [往哪邊 x, z, 幾度] }；hide：要收起來的零件（userData.tag）；ball：隨行球 [x, y, z, 轉向, 低頭]
 * feet.left／right：[往外, 往前, 腳尖外轉幾度, 離地, 腳尖往下幾度]；stretch：比較直的那隻腳伸直多少
 */
export function make(o) { const q = {}, [bx, by, bz, yaw = 0, nod = 0] = o.ball ?? [...HOME, 24], out = { q, ball: { p: up([bx, by, bz]), q: rot(0, 1, 0, yaw).multiply(rot(1, 0, 0, nod)) }, tails: o.tails ?? {}, hide: o.hide ?? [], move: new V3(o.move?.[0] ?? 0, 0, o.move?.[1] ?? 0) }; for (const k of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']) if (o[k]) q[k] = turn(o[k]);
  const hp = P0[0].clone().add(out.move), hr = q.hips ?? new Q4(), feet = { left: [J.foot[0], J.foot[2], 0], right: [J.foot[0], J.foot[2], 0], ...o.feet }, goal = (s) => { const [x, z, , lift = 0, tip = 0] = feet[s], y = (feet[s][2] ?? 0) * SIDES[s], toe = J.toes[2] - J.foot[2], t = tip * D; return new V3(x * SIDES[s], ANKLE + lift + Math.sin(t) * toe * 0.9, z + (1 - Math.cos(t)) * toe * Math.cos(y * D)); };
  const jt = (s, p) => new V3(p[0] * SIDES[s], -p[1], p[2]), reach = (s, dy) => { const a = jt(s, LEG[0]).sub(P0[0]).applyQuaternion(hr).add(hp); a.y += dy; return a.distanceTo(goal(s)) / (jt(s, LEG[0]).distanceTo(jt(s, LEG[1])) + jt(s, LEG[1]).distanceTo(jt(s, LEG[2]))); };
  let lo = -700, hi = 60; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; Math.max(reach('left', m), reach('right', m)) > (o.stretch ?? 0.9995) ? (hi = m) : (lo = m); } hp.y += lo - (o.sink ?? 0); out.move.y = lo - (o.sink ?? 0); // 骨盆的高度：讓比較直的那隻腳剛好踩到地
  for (const s in SIDES) { const k = SIDES[s], [, , yaw = 0, , tip = 0] = feet[s], a = jt(s, LEG[0]), T = goal(s).sub(hp).applyQuaternion(inv(hr)).add(P0[0]), y = rot(0, 1, 0, yaw * k), pole = new V3(0.12 * k, 0, 1).applyQuaternion(y).applyQuaternion(inv(hr)), [u, l] = ik(a, jt(s, LEG[1]), jt(s, LEG[2]), T, pole, new V3(0, 0, -1));
    q[s + 'UpperLeg'] = u; q[s + 'LowerLeg'] = inv(u).multiply(l); q[s + 'Foot'] = inv(hr.clone().multiply(l)).multiply(y).multiply(rot(1, 0, 0, tip)); if (tip) q[s + 'Toes'] = rot(1, 0, 0, -tip); }
  for (const s in SIDES) { const k = SIDES[s], a = o[s]; if (!a) continue; const m = (p) => new V3(p[0] * k, p[1], p[2]), sh = turn((a.shoulder ?? []).map(([x, y, z, d]) => [x, y * k, z * k, d])); q[s + 'Shoulder'] = sh; if (a.fingers) hand(s, a.fingers, q); if (!a.to) continue;
    // 目標換到肩膀的座標裡
    let T = jt(s, a.to), R = new Q4(); if (a.at === 'hips' || a.at === 'world') { const c = ['hips', 'spine', 'chest', 'upperChest']; let r = new Q4(), p = hp.clone(); c.forEach((n, i) => { if (i) p.add(P0[ID[n]].clone().sub(P0[ID[c[i - 1]]]).applyQuaternion(r)); r.multiply(q[n] ?? new Q4()); }); const from = a.at === 'hips' ? T.sub(P0[0]).applyQuaternion(hr).add(hp) : T; R = inv(r); if (a.at === 'hips') R.multiply(hr); T = from.sub(p).applyQuaternion(inv(r)).add(P0[ID.upperChest]); }
    const S0 = jt(s, J.shoulder), si = inv(sh), dirTo = (p) => m(p).applyQuaternion(R).applyQuaternion(si); T.sub(S0).applyQuaternion(si).add(S0);
    const [u, l] = ik(jt(s, J.upperArm), jt(s, J.lowerArm), jt(s, J.hand), T, dirTo(a.elbow ?? [0.4, -0.4, -1]), new V3(0, 0, 1)), fore = jt(s, J.hand).sub(jt(s, J.lowerArm)).normalize(); let h = new Q4(), low = l;
    if (a.dir) { h = between(HF.clone().setX(HF.x * k), HN.clone().setX(HN.x * k), dirTo(a.dir), dirTo(a.palm)); const rel = inv(l).multiply(h), tw = twistOf(rel, fore) * 0.6; low = l.clone().multiply(new Q4().setFromAxisAngle(fore, tw)); h = inv(low).multiply(h); } else if (a.twist) low = l.clone().multiply(new Q4().setFromAxisAngle(fore, a.twist * k * D)); // 手腕的扭轉分六成給前臂
    q[s + 'UpperArm'] = u; q[s + 'LowerArm'] = inv(u).multiply(low); q[s + 'Hand'] = h; }
  return out; }

// ---------- 姿勢 ----------
// 立繪、月光（技能一）、思索（L2）、遮額（L5）照官方圖擺；自然、走路是自設；站立＝建模用的直立姿勢
const SPEC = {
  站立: null,
  自然: { move: [13, 0], hips: [[0, 0, 1, -3], [0, 1, 0, 5]], spine: [[0, 0, 1, 2.4]], chest: [[0, 0, 1, 1.6], [0, 1, 0, -3]], upperChest: [[0, 0, 1, 1]], neck: [[0, 0, 1, -2], [0, 1, 0, -2]], head: [[0, 0, 1, -3], [1, 0, 0, 2]], feet: { left: [60, -14, 9], right: [84, 20, 17] },
    left: { to: [196, 545, 8], elbow: [0.35, 0, -1], dir: [0.12, -0.98, 0.14], palm: [-0.94, -0.1, -0.3], fingers: '放鬆' }, right: { to: [186, 545, 14], elbow: [0.35, 0, -1], dir: [0.06, -0.97, 0.24], palm: [-0.94, -0.1, -0.3], fingers: '放鬆' } },
  立繪: { move: [-14, 0], hips: [[0, 0, 1, 4], [0, 1, 0, -36]], spine: [[0, 0, 1, 7], [1, 0, 0, -8]], chest: [[0, 0, 1, -7], [0, 1, 0, 4], [1, 0, 0, -6]], upperChest: [[0, 0, 1, -3], [0, 1, 0, 2]], neck: [[1, 0, 0, 6], [0, 0, 1, -2], [0, 1, 0, 22]], head: [[0, 0, 1, -1], [0, 1, 0, 28], [1, 0, 0, 10]], feet: { left: [112, 4, 8], right: [372, 40, 40] },
    left: { at: 'world', shoulder: [[0, 0, 1, 18]], to: [243, 296, 150], elbow: [1, 0.25, -0.5], dir: [-0.62, -0.72, 0.3], palm: [-0.5, -0.1, -0.85], fingers: '垂指' }, right: { at: 'world', to: [192, 362, 70], elbow: [-0.9, -0.8, -1], dir: [0.7, 0.62, 0.35], palm: [-0.35, 0.3, 0.88], fingers: '指天' }, ball: [-327, 171, 70, -24, 4], hide: ['gussetR'],
    tails: { leftFront: [[1, 0.3, 26], [1, 0.1, 6], [1, 0, 4], [1, 0, 4]], leftBack: [[1, -0.3, 47], [-1, 0, 2], [-1, 0, 8], [-1, 0, 16]], rightFront: [[-1, 0.2, 31], [1, 0, 4], [1, 0, 26], [1, 0, 28]], rightBack: [[0.4, -0.9, 5], [0, -1, 2], [0, -1, 2], [0, -1, 2]] } },
  月光: { move: [6, 0], hips: [[0, 0, 1, 5], [0, 1, 0, -10]], spine: [[0, 0, 1, 7], [1, 0, 0, -6]], chest: [[0, 0, 1, 7], [1, 0, 0, -6], [0, 1, 0, -6]], upperChest: [[0, 0, 1, 3]], neck: [[0, 0, 1, -6], [0, 1, 0, 8]], head: [[0, 0, 1, -7], [0, 1, 0, 10], [1, 0, 0, 3]], feet: { left: [70, 8, 14], right: [116, -12, 24] }, ball: [232, 424, 70, -26, 6],
    left: { shoulder: [[0, 0, 1, 30]], to: [112, -238, 10], elbow: [1, 0, 0.3], dir: [-0.9, 0.42, 0.15], palm: [0.25, 0.85, 0.3], fingers: '張開' }, right: { to: [300, 424, 6], elbow: [0.2, -0.3, -1], dir: [0.5, -0.86, 0.1], palm: [-0.6, -0.5, -0.6], fingers: '張開' },
    tails: { leftFront: [[1, 0.1, 18], [1, 0, 14], [1, 0, 6], [-1, 0, 6]], leftBack: [[1, -0.5, 26], [1, -0.2, 14], [1, 0, 4], [-1, 0, 8]], rightFront: [[-1, -0.2, 18], [-1, 0, 12], [-1, 0, 8], [1, 0, 16]], rightBack: [[-1, -0.7, 18], [-1, -0.4, 10], [-1, 0, 4], [-1, 0, 2]] } },
  思索: { move: [-10, 0], hips: [[0, 0, 1, 3], [0, 1, 0, -12]], spine: [[0, 1, 0, -4]], chest: [[0, 1, 0, -8], [1, 0, 0, 2]], upperChest: [[0, 0, 1, -2]], neck: [[1, 0, 0, 6], [0, 1, 0, -4]], head: [[1, 0, 0, 7], [0, 1, 0, -10], [0, 0, 1, 3]], feet: { left: [88, 18, 16], right: [60, -12, 10] },
    left: { at: 'hips', to: [126, 486, 4], elbow: [1, 0.1, -0.55], dir: [-0.3, -0.72, -0.62], palm: [-0.95, 0.1, 0.3], fingers: '輕握' }, right: { shoulder: [[0, 0, 1, 4]], to: [50, 152, 112], elbow: [0.4, -1, 0], dir: [-0.38, 0.92, 0.02], palm: [-0.7, -0.3, -0.66], fingers: '握拳' } },
  遮額: { move: [8, 0], hips: [[0, 0, 1, -3], [0, 1, 0, 4]], spine: [[0, 0, 1, 3]], chest: [[0, 0, 1, 3], [1, 0, 0, -2]], neck: [[1, 0, 0, 6], [0, 0, 1, 3]], head: [[1, 0, 0, 8], [0, 0, 1, 5], [0, 1, 0, -6]], feet: { left: [66, -10, 10], right: [92, 18, 18] },
    left: { shoulder: [[0, 0, 1, 16]], to: [50, -74, 128], elbow: [1, 0.3, 0.35], dir: [-1, 0.12, 0.05], palm: [0, -0.1, -1], fingers: '伸直' }, right: { to: [232, 500, 34], elbow: [0.5, 0, -1], dir: [0.3, -0.9, 0.3], palm: [-0.8, -0.35, -0.4], fingers: '張開' } },
  走路: { hips: [[0, 1, 0, 5], [0, 0, 1, 1.5]], chest: [[0, 1, 0, -7]], head: [[0, 1, 0, 2]], feet: { left: [46, -96, 3, 34, 34], right: [48, 74, 3] },
    left: { to: [196, 528, 92], elbow: [0.3, 0, -1], dir: [0, -0.94, 0.34], palm: [-0.97, 0, -0.2], fingers: '放鬆' }, right: { to: [204, 530, -74], elbow: [0.3, 0, -1], dir: [0.1, -0.97, -0.2], palm: [-0.95, 0, -0.3], fingers: '放鬆' } },
};
export const names = Object.keys(SPEC); const built = {};
export const pose = (n) => (n && SPEC[n] ? (built[n] ??= make(SPEC[n])) : null);
export const define = (n, o) => { SPEC[n] = o; delete built[n]; if (!names.includes(n)) names.push(n); }; // 調姿勢時用

// ---------- 飄動：頭髮、燕尾、領帶。只往外擺，不會撞進身體 ----------
export const LIVE = [6.2, 4.3], LOOP = [4, 2]; // LOOP：匯出用，首尾接得起來
const wave = (c, i, t, T) => { const a = (2 * Math.PI * t) / T[0], b = (2 * Math.PI * t) / T[1];
  if (c.kind === 'coat') { const g = [1.2, 1.7, 2.3, 3][i], q = (c.side === 'left' ? 0 : 1.1) + (c.front ? 0 : 0.7); return [g * (1 + Math.sin(a - 0.75 * i + q) + 0.25 * Math.sin(b - i + q)), 0.55 * g * Math.sin(a - 0.75 * i + q + 1.8)]; }
  if (c.kind === 'tie') return [0.9 * (1 + Math.sin(a - 0.8 * i)), 0.8 * Math.sin(a - 0.8 * i + 1.3)];
  const g = c.kind === 'bang' ? 1.6 : 2, q = c.k * 0.4; return [g * (1.05 + Math.sin(a - 0.7 * i + q) + 0.2 * Math.sin(b - i + 2 * q)), 0.45 * g * Math.sin(a - 0.7 * i + q + 1.8)]; };
/** 大腿往前（後）抬時，前（後）片燕尾要讓開 */
const give = (c) => { if (c.kind !== 'coat') return null; const k = SIDES[c.side], d = new V3(0, -1, 0).applyQuaternion(FK.q[ID[c.side + 'UpperLeg']]), f = Math.atan2(d.z, -d.y) / D, l = Math.atan2(d.x * k, -d.y) / D; return swing(0, 1, 0.85 * (c.front ? Math.max(0, f) : Math.min(0, f))).multiply(swing(k, 0, 0.7 * Math.max(0, l))); };
const REST = { p: up(HOME), q: new Q4() };
/** 算出每根骨頭的矩陣。cur：{ q, move, tails }（null＝站立）；t 秒、amt 飄動量 0..1、T 週期 */
export function solve(cur, t = 0, amt = 0, T = LIVE) {
  for (let i = 0; i < BODY; i++) { const q = cur?.q[BONES[i].name]; q ? FK.q[i].copy(q) : FK.q[i].identity(); place(i, cur?.move); }
  for (const c of LINKS) { const [x, z] = c.out, g = cur ? give(c) : null, e = cur?.tails[c.name.replace('coat_', '')]; c.ids.forEach((id, i) => { const [o, s] = amt ? wave(c, i, t, T) : [0, 0], q = FK.q[id].copy(swing(x, z, o * amt)).premultiply(swing(z, -x, s * amt)); if (!i && g) q.premultiply(g); if (e?.[i]) q.premultiply(swing(...e[i])); place(id); }); }
  { const b = ID.ball, c = cur?.ball ?? REST; FK.P[b].copy(c.p); FK.P[b].y += amt * 6 * Math.sin((2 * Math.PI * t) / (T[0] / 2)); FK.R[b].copy(c.q); FK.q[b].identity(); }
  for (let i = 0; i < BONES.length; i++) matrix(i); }
/** 球繞著身體走，不從身上穿過去 */
const orbit = (a, b, k) => { const A = Math.atan2(a.x, a.z), d = Math.atan2(b.x, b.z) - A, t = A + (Math.abs(d) > Math.PI ? d - Math.sign(d) * 2 * Math.PI : d) * k, r = mix(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), k); return new V3(r * Math.sin(t), mix(a.y, b.y, k), r * Math.cos(t)); };
/** 兩個姿勢之間的過渡，k＝0..1 */
export function blend(a, b, k) { if (k >= 1) return b; if (k <= 0) return a; const q = {}, I = new Q4(), A = a ?? { q: {}, tails: {}, move: new V3() }, Z = b ?? { q: {}, tails: {}, move: new V3() }; for (const n of new Set([...Object.keys(A.q), ...Object.keys(Z.q)])) q[n] = (A.q[n] ?? I).clone().slerp(Z.q[n] ?? I, k);
  const L = {}; for (const n of new Set([...Object.keys(A.tails), ...Object.keys(Z.tails)])) L[n] = [0, 1, 2, 3].map((i) => { const x = A.tails[n]?.[i] ?? [Z.tails[n]?.[i]?.[0] ?? 0, Z.tails[n]?.[i]?.[1] ?? 1, 0], y = Z.tails[n]?.[i] ?? [x[0], x[1], 0]; return [mix(x[0], y[0], k), mix(x[1], y[1], k) || 1e-3, mix(x[2], y[2], k)]; });
  const s = A.ball ?? REST, e = Z.ball ?? REST; return { q, tails: L, ball: { p: orbit(s.p, e.p, k), q: s.q.clone().slerp(e.q, k) }, move: A.move.clone().lerp(Z.move, k) }; }
/** 呼吸：胸口微微起伏，肩膀、頭跟著動一點 */
export const breathe = (cur, t, amt) => { const a = (2 * Math.PI * t) / 4.6, s = Math.sin(a) * amt, b = { ball: cur?.ball, q: { ...(cur?.q ?? {}) }, tails: cur?.tails ?? {}, move: (cur?.move ?? new V3()).clone() }, add = (n, q) => (b.q[n] = (b.q[n] ?? new Q4()).clone().premultiply(q)); add('chest', rot(1, 0, 0, -0.55 * s)); add('upperChest', rot(1, 0, 0, -0.45 * s)); add('neck', rot(1, 0, 0, 0.5 * s)); add('head', rot(1, 0, 0.3, 0.45 * Math.sin(a - 0.5) * amt)); add('leftShoulder', rot(0, 0, 1, 0.9 * s)); add('rightShoulder', rot(0, 0, 1, -0.9 * s)); return b; };
