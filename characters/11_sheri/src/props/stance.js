// 拿東西的姿勢：給手腕的位置和手掌的方向，反算肩、肘、腕要轉幾度；手指一節一節照著握的東西彎。
// 手的座標（左手為準，右手鏡像）：d＝指尖的方向、z＝往食指那一側、n＝手背的方向（手心是負的）。單位和設計圖一樣。
import { THREE, mix } from '../lib.js'; import { BONES, ID, FINGERS } from '../rig_bones.js'; import { makePose, poseDef } from '../cardpose.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, D = Math.PI / 180;
const at = (n) => new V3(...BONES[ID[n]].p), rv = (v) => { const l = Math.hypot(...v); return l ? new Q4().setFromAxisAngle(new V3(v[0] / l, v[1] / l, v[2] / l), l * D) : new Q4(); }, asQ = (v) => (!v ? new Q4() : v.isQuaternion ? v.clone() : rv(v));
const HD = [0.438, -0.899, 0], HN = [0.899, 0.438, 0];
const axes = (side) => { const m = side === 'left' ? 1 : -1; return { d: new V3(m * HD[0], HD[1], 0), n: new V3(m * HN[0], HN[1], 0), z: new V3(0, 0, 1), m }; };
/** 手的座標 [d, z, n] → 靜止姿勢裡的位置（或方向） */
export const handDir = (side, p) => { const a = axes(side); return new V3().addScaledVector(a.d, p[0]).addScaledVector(a.z, p[1]).addScaledVector(a.n, p[2]); };
export const handAt = (side, p) => at(side + 'MiddleProximal').sub(handDir(side, [71.5, 5.5, 1.8])).add(handDir(side, p));
/** 東西放在手裡的位置：at＝東西的原點在手的哪裡、axis＝它的 +y 往哪、face＝它的 +z 往哪（都是手的座標）；shift：沿著自己的 +y 推多少 */
export function gripMat(side, { at: p, axis, face, shift = 0 }) { const y = handDir(side, axis).normalize(), z = handDir(side, face).addScaledVector(y, -handDir(side, face).dot(y)).normalize(), x = new V3().crossVectors(y, z); return new M4().makeBasis(x, y, z).setPosition(handAt(side, p).addScaledVector(y, shift)); }
/** 轉軸用手的座標寫（左手），右手自動鏡像 */
const spin = (side, [d, z, n]) => { const v = handDir('left', [d, z, n]); return rv(side === 'left' ? [v.x, v.y, v.z] : [v.x, -v.y, -v.z]); };
/** 手指：{ Index: [近節, 中節, 遠節彎幾度, 往食指那邊張開幾度], …, Thumb: [[掌骨], [近節], [遠節]] }（拇指每節是繞 [d,z,n] 的旋轉） */
export function digits(side, F) { const P = {}; for (const f in F) { if (f === 'Thumb') { ['Metacarpal', 'Proximal', 'Distal'].forEach((s, i) => (P[side + f + s] = spin(side, F[f][i] ?? [0, 0, 0]))); continue; }
  const [a, b, c, w = 0] = F[f]; P[side + f + 'Proximal'] = spin(side, [0, 0, -w]).multiply(spin(side, [0, -a, 0])); P[side + f + 'Intermediate'] = spin(side, [0, -b, 0]); P[side + f + 'Distal'] = spin(side, [0, -c, 0]); } return P; }

const basis = (a, b) => { const x = a.clone().normalize(), y = b.clone().addScaledVector(x, -b.dot(x)).normalize(); return new M4().makeBasis(x, y, new V3().crossVectors(x, y)); }, turnTo = (A, B) => new Q4().setFromRotationMatrix(B.multiply(A.transpose()));
/** 手指擺好以後，每個關節在哪裡（靜止姿勢的座標）：{ Index: [根, 中, 遠, 尖], … } */
export function joints(side, F) { const q = digits(side, F), O = {}; for (const f of FINGERS) { let R = new Q4(); const P = f.seg.map((s) => at(side + f.name + s)), tip = new V3(...BONES[ID[side + f.name + 'Distal']].tip), out = [P[0].clone()]; f.seg.forEach((s, i) => { R = R.multiply(q[side + f.name + s] ?? new Q4()); out.push((i < 2 ? P[i + 1] : tip).clone().sub(P[i]).applyQuaternion(R).add(out[i])); }); O[f.name] = out; } return O; }
/** 手臂：wrist 手腕在哪裡（設計單位，y 向上，還沒算腳踩地的上下移動）、elbow 手肘往哪邊、dir 指尖朝哪、index 食指那一側朝哪；twist：手腕的扭轉有幾成由前臂分擔。改寫 B（骨名→旋轉） */
export function reach(B, side, { wrist, elbow, dir, index, twist = 0.55 }) {
  const fd = new V3(...dir).normalize(), fi = new V3(...index), back = side === 'left' ? new V3().crossVectors(fi, fd) : new V3().crossVectors(fd, fi);
  const R = new Q4(), p = at('hips'); let prev = 'hips'; R.multiply(asQ(B.hips)); for (const n of ['spine', 'chest', 'upperChest', side + 'Shoulder', side + 'UpperArm']) { p.add(at(n).sub(at(prev)).applyQuaternion(R)); if (!n.endsWith('UpperArm')) R.multiply(asQ(B[n])); prev = n; }
  const S0 = at(side + 'UpperArm'), E0 = at(side + 'LowerArm'), W0 = at(side + 'Hand'), u0 = E0.clone().sub(S0), l0 = W0.clone().sub(E0), a = u0.length(), b = l0.length(), W = new V3(...wrist), g = W.clone().sub(p), len = Math.min(a + b - 1.5, Math.max(Math.abs(a - b) + 20, g.length())); g.normalize();
  const k = (a * a - b * b + len * len) / (2 * len), h = Math.sqrt(Math.max(0, a * a - k * k)), pole = new V3(...elbow); pole.addScaledVector(g, -pole.dot(g)).normalize(); const u = g.clone().multiplyScalar(k).addScaledVector(pole, h), l = g.clone().multiplyScalar(len).sub(u);
  const hinge0 = new V3(side === 'left' ? -0.862 : -0.862, side === 'left' ? -0.507 : 0.507, 0), hinge = new V3().crossVectors(u, l).normalize(); // 手肘彎的軸：靜止時的，和擺好以後的
  const Ru = turnTo(basis(u0, hinge0), basis(u, hinge)), Rl = turnTo(basis(l0, hinge0), basis(l, hinge)), A = axes(side), Rh = turnTo(basis(A.d, A.n), basis(fd, back));
  const rel = Rl.clone().invert().multiply(Rh), ax = l0.clone().normalize(), tw = 2 * Math.atan2(rel.x * ax.x + rel.y * ax.y + rel.z * ax.z, rel.w), t = Math.atan2(Math.sin(tw), Math.cos(tw)); Rl.multiply(new Q4().setFromAxisAngle(ax, t * twist)); // 前臂跟著手腕轉一部分，手腕才不會擰成麻花
  B[side + 'UpperArm'] = R.clone().invert().multiply(Ru); B[side + 'LowerArm'] = Ru.clone().invert().multiply(Rl); B[side + 'Hand'] = Rl.clone().invert().multiply(Rh); return { short: Math.max(0, new V3(...wrist).distanceTo(p) - (a + b)), twist: (t * 180) / Math.PI, bend: Math.acos(Math.min(1, u.clone().normalize().dot(l.clone().normalize()))) / D };
}

/** 看著 to（設計座標）：不管身體怎麼轉，臉都正對著它，轉頭的角度由脖子分擔一部分。roll：頭歪幾度。改寫 B 的 neck、head */
export function gaze(B, to, roll = 0) { const R = new Q4(), p = at('hips'); let prev = 'hips'; R.multiply(asQ(B.hips)); for (const n of ['spine', 'chest', 'upperChest', 'neck']) { p.add(at(n).sub(at(prev)).applyQuaternion(R)); if (n !== 'neck') R.multiply(asQ(B[n])); prev = n; }
  const z = new V3(...to).sub(p).sub(new V3(0, 110, 0)).normalize(), x = new V3(0, 1, 0).cross(z).normalize(), W = new Q4().setFromRotationMatrix(new M4().makeBasis(x, new V3().crossVectors(z, x), z)).multiply(new Q4().setFromAxisAngle(new V3(0, 0, 1), roll * D)); // 眼睛大約在脖子根部上面 110
  const rel = R.invert().multiply(W); B.neck = new Q4().slerp(rel, 0.38); B.head = B.neck.clone().invert().multiply(rel); return B; }

// ---------- 握法 ----------
/** 拳握（刀、傘柄）：柄橫在四指彎起來的圈裡，從食指那一側出去 */
export const FIST = { fingers: { Index: [50, 78, 34], Middle: [56, 76, 34], Ring: [60, 74, 34], Little: [64, 70, 32], Thumb: [[0, 0, 0], [0, -20, 0], [0, -30, 0]] }, at: [64, 1, -21] };
/** 指縫夾刀：四根手指張開，每個縫夾一把 */
const SPREAD = { Index: [16, 18, 8, 17], Middle: [10, 14, 6, 5.5], Ring: [12, 16, 8, -6], Little: [18, 20, 10, -18], Thumb: [[0, 0, 0], [0, -10, 0], [0, -14, 0]] };
/** 四根手指的縫各夾一把：每把刀的位置（跟著手的骨頭）。roll：刀面轉幾度，護手才會像百葉窗一樣錯開 */
export function clawMats(side, F = SPREAD, { roll = 34, out = 4 } = {}) { const J = joints(side, F), n = handDir(side, [0, 0, 1]), mid = (a, b, k = 0.5) => a.clone().lerp(b, k), L = [];
  for (const [A, B] of [['Thumb', 'Index'], ['Index', 'Middle'], ['Middle', 'Ring'], ['Ring', 'Little']]) { const th = A === 'Thumb', a = th ? mid(J.Thumb[2], J.Thumb[3], 0.6) : mid(J[A][1], J[A][2], 0.8), b = mid(J[B][1], J[B][2], 0.8), pin = mid(a, b), root0 = th ? mid(J.Thumb[1], J.Index[0], 0.45).addScaledVector(n, -6) : mid(J[A][0], J[B][0]).addScaledVector(n, -15), y = pin.clone().sub(root0).normalize(), side1 = b.clone().sub(a).normalize(), z = n.clone().multiplyScalar(Math.cos(roll * D)).addScaledVector(side1, Math.sin(roll * D)); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new V3().crossVectors(y, z); L.push(new M4().makeBasis(x, y, z).setPosition(pin.addScaledVector(y, out))); }
  return L; }
export { SPREAD };

/** 做出一個姿勢：base 從哪個角度表改起（沒寫＝自然站姿）；bones 再蓋過哪些；look、roll：眼睛看著哪裡、頭歪幾度（見 gaze）；left、right：{ arm: reach 的參數, fingers }；armClear：手臂避障模式（'none' 供精準握持配件） */
export function stance({ base, bones = {}, left, right, hair, tail, look, roll, armClear }) { const d = poseDef(base), B = { ...d.bones, ...bones }, F = { ...d.fingers }, info = {}; for (const [s, h] of [['left', left], ['right', right]]) if (h) { if (h.arm) info[s] = reach(B, s, h.arm); if (h.fingers) F[s] = Array.isArray(h.fingers) ? h.fingers : digits(s, h.fingers); }
  if (look) gaze(B, look, roll);
  const P = makePose({ ...d, bones: B, fingers: F, hair: hair ?? d.hair, tail: tail ?? d.tail, armClear: armClear ?? d.armClear }); P.info = info; return P; }
export { mix };
