// 骨架：VRM 1.0 的人形骨名（含手指），加上依髮束自動產生的髮骨。權重依「位置」計算，所以改了身形、髮型不必重刷。
// 有姿勢或飄動時才動頂點；放開就完全還原。匯出的 GLB 是單色無光照材質，附 4 秒循環的頭髮飄動。
import { body as B, name as NAME } from './shape.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { distArm, distTrunk } from './body.js';
import { CHAINS } from './hair.js';
import { THREE, catmull, clamp, root, smooth } from './lib.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

// ---------- 骨頭：座標同其他地方（y 往下） ----------
export const BONES = [], ID = {}; const bone = (name, parent, p) => { ID[name] = BONES.length; BONES.push({ name, parent: parent === null ? -1 : ID[parent], p }); };
const J = B?.joints, SIDES = { left: 1, right: -1 }, FN = ['Index', 'Middle', 'Ring', 'Little', 'Thumb'], SEG = (f) => (f === 4 ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']);
if (!B) bone('head', null, [0, 51, -2]);
else {
  bone('hips', null, J.hips); bone('spine', 'hips', J.spine); bone('chest', 'spine', J.chest); bone('upperChest', 'chest', J.upperChest); bone('neck', 'upperChest', J.neck); bone('head', 'neck', J.head);
  for (const s in SIDES) { const m = (p) => [p[0] * SIDES[s], p[1], p[2]]; bone(s + 'Shoulder', 'upperChest', m(J.shoulder)); bone(s + 'UpperArm', s + 'Shoulder', m(J.upperArm)); bone(s + 'LowerArm', s + 'UpperArm', m(J.lowerArm)); bone(s + 'Hand', s + 'LowerArm', m(J.hand));
    B.hand.fingers.forEach((c, f) => SEG(f).forEach((g, i) => bone(s + FN[f] + g, i ? s + FN[f] + SEG(f)[i - 1] : s + 'Hand', m(c[i + (f === 4 ? 0 : 1)]))));
    bone(s + 'UpperLeg', 'hips', m(J.upperLeg)); bone(s + 'LowerLeg', s + 'UpperLeg', m(J.lowerLeg)); bone(s + 'Foot', s + 'LowerLeg', m(J.foot)); bone(s + 'Toes', s + 'Foot', m(J.toes)); }
}
/** 髮束：髮根一段跟著頭，其餘依長度分 2～6 節 */
const HAIR = {}; for (const [k, c] of CHAINS.entries()) { const at = catmull(c.C), L = c.C.slice(1).reduce((a, p, i) => a + Math.hypot(...sub(p, c.C[i])), 0), t0 = { bang: 0.45, side: 0.2, tail: 0.05 }[c.kind] ?? 0.2, n = clamp(Math.round((L * (1 - t0)) / 30), 2, 6), ids = [];
  for (let i = 0; i < n; i++) { bone(`hair_${c.name}_${i + 1}`, i ? `hair_${c.name}_${i}` : 'head', at(t0 + ((1 - t0) * i) / n)); ids.push(BONES.length - 1); } const e = at(1), o = unit([e[0], 0, e[2]]); HAIR[c.name] = { ...c, k, t0, n, ids, out: o }; }

// ---------- 權重 ----------
let w = {}; const put = (b, v) => { if (v > 1e-4) { if (!(b in ID)) throw new Error('沒有這根骨頭：' + b); w[ID[b]] = (w[ID[b]] ?? 0) + v; } };
const plane = (joint, a, b) => { const d = unit(sub(b, a)); return (p) => dot(sub(p, joint), d); }, mean = (a, b, c) => { const d = unit(unit(sub(b, a)).map((v, i) => v + unit(sub(c, b))[i])); return (p) => dot(sub(p, b), d); };
const PL = B && { shoulder: plane(J.upperArm, J.shoulder, J.upperArm), elbow: mean(J.upperArm, J.lowerArm, J.hand), wrist: plane(J.hand, J.lowerArm, J.hand) };
const spineW = (y, k) => { let rest = k; for (const [b, r] of [['head', 14], ['neck', 14], ['upperChest', 34], ['chest', 34], ['spine', 34]]) { const up = 1 - smooth(J[b][1] - r, J[b][1] + r, y); put(b, rest * up); rest *= 1 - up; } put('hips', rest); };
const fingerW = (s, p, k) => { let best = [1e9]; B.hand.fingers.forEach((c, f) => { for (let i = 0; i + 1 < c.length; i++) { const a = c[i].slice(0, 3), d = sub(c[i + 1].slice(0, 3), a), t = clamp(dot(sub(p, a), d) / dot(d, d), 0, 1), q = Math.hypot(...sub(p, a.map((v, j) => v + d[j] * t))) - (c[i][3] + (c[i + 1][3] - c[i][3]) * t); if (q < best[0]) best = [q, f]; } });
  const f = best[1], c = B.hand.fingers[f].map((q) => q.slice(0, 3)), o = f === 4 ? 0 : 1, at = (i) => dot(sub(p, c[o + i]), unit(sub(c[o + i + 1], c[Math.max(0, o + i - 1)]))), g = smooth(-5, 6, at(0)) * (1 - smooth(4, 11, best[0])), a = smooth(-4, 4, at(1)), b = smooth(-4, 4, at(2)), S = SEG(f); put(s + 'Hand', k * (1 - g)); put(s + FN[f] + S[0], k * g * (1 - a)); put(s + FN[f] + S[1], k * g * a * (1 - b)); put(s + FN[f] + S[2], k * g * a * b); };
/** 身體、衣服上任何一點的權重（p 用 y 往下的座標） */
export function bodyW(p, arms = true, cloth = false) { w = {}; const [x, y, z] = p;
  if (cloth) { const l = 0.72 * smooth(J.upperLeg[1] - 10, J.upperLeg[1] + 210, y), t = smooth(-62, 62, x); if (l > 0) { put('hips', 1 - l); put('leftUpperLeg', l * t); put('rightUpperLeg', l * (1 - t)); return w; } } // 裙子、長緞帶：左右腿平滑過渡，才不會從中間裂開
  const s = x < 0 ? 'right' : 'left', q = [Math.abs(x), y, z], m = arms && y > J.upperArm[1] - 40 && y < J.handEnd[1] + 90 ? smooth(-5, 5, distTrunk(x, y, z) - distArm(q[0], y, z)) : 0, a = m * smooth(-16, 34, PL.shoulder(q)), e = a > 0.99 ? smooth(-30, 30, PL.elbow(q)) : 0, h = e > 0.99 ? smooth(-12, 12, PL.wrist(q)) : 0;
  if (a < 1) { const k = 1 - a, legs = smooth(J.upperLeg[1] - 8, J.upperLeg[1] + 74, y) * smooth(0, 10, q[0]); if (legs > 0 && m < 0.5) { const n = smooth(J.lowerLeg[1] - 36, J.lowerLeg[1] + 36, y), f = smooth(J.foot[1] - 28, J.foot[1] + 16, y), t = f * smooth(J.toes[2] - 12, J.toes[2] + 12, z); put('hips', k * (1 - legs)); put(s + 'UpperLeg', k * legs * (1 - n)); put(s + 'LowerLeg', k * legs * n * (1 - f)); put(s + 'Foot', k * legs * n * (f - t)); put(s + 'Toes', k * legs * n * t); }
    else { const c = 0.6 * smooth(J.shoulder[0], J.upperArm[0], q[0]) * (1 - smooth(J.upperArm[1] + 40, J.upperArm[1] + 100, y)) * smooth(J.neck[1] - 6, J.neck[1] + 14, y); put(s + 'Shoulder', k * c); spineW(y, k * (1 - c)); } }
  put(s + 'UpperArm', a * (1 - e)); put(s + 'LowerArm', a * e * (1 - h)); if (h > 0) fingerW(s, q, a * e * h); return w; }
const hairW = (H, t) => { w = {}; const s = ((t - H.t0) / (1 - H.t0)) * H.n; if (s <= -0.4) return (put('head', 1), w); const name = (i) => (i < 0 ? 'head' : BONES[H.ids[Math.min(i, H.n - 1)]].name), i = Math.round(s), f = smooth(i - 0.4, i + 0.4, s); put(name(i - 1), 1 - f); put(name(i), f); return w; };
const binds = new Map(); export const stat = { bad: 0 };
/** 幫還沒綁過的零件算權重。表情是用到才建模的，所以每次動作前都要跑一次 */
export function bindAll() { for (const m of root.children) { if (!m.isMesh || binds.has(m)) continue; const g = m.geometry.attributes, n = g.position.count, o = { m, n, P: g.position.array.slice(), N: g.normal.array.slice(), O: g.aOut?.array.slice(), J: new Uint16Array(n * 4), W: new Float32Array(n * 4), hair: false }, H = HAIR[m.userData.chain], kind = m.userData.bind; o.hair = !!H;
    for (let i = 0; i < n; i++) { if (H) hairW(H, 1 - g.uv.getY(i)); else if (B && (kind === 'body' || kind === 'torso' || kind === 'cloth')) bodyW([o.P[i * 3], -o.P[i * 3 + 1], o.P[i * 3 + 2]], kind === 'body', kind === 'cloth'); else { w = {}; put(kind in ID ? kind : 'head', 1); } // 最多留 4 根，總和 1
      const L = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, q) => a + q[1], 0); if (!s) stat.bad++; L.forEach(([b, v], k) => { o.J[i * 4 + k] = +b; o.W[i * 4 + k] = v / s; }); }
    binds.set(m, o); } return [...binds.values()]; }

// ---------- 姿勢 ----------
const D = Math.PI / 180, R = (x, y, z, deg) => new Q4().setFromAxisAngle(new V3(x, y, z).normalize(), deg * D), both = (n, x, y, z, d) => ({ ['left' + n]: R(x, y, z, d), ['right' + n]: R(x, -y, -z, d) });
/** 測試姿勢：骨名 -> 旋轉（世界軸、y 往上）。ground：讓腳底貼回地面 */
export const POSES = { 歪頭: (d = 14) => ({ neck: R(0, 0, 1, d * 0.4), head: R(0.15, -0.25, 1, d * 0.6) }), 頭轉: (d = 35) => ({ neck: R(0, 1, 0, d * 0.4), head: R(0, 1, 0, d * 0.6) }), ...(B ? { 手臂抬起: (d = 60) => ({ ...both('Shoulder', 0, 0, 1, d / 6), ...both('UpperArm', 0, 0, 1, (d * 5) / 6) }), 手肘彎: (d = 75) => ({ ...both('UpperArm', 1, 0, 0, -10), ...both('LowerArm', -0.862, -0.507, 0, d) }), 握拳: (d = 60) => Object.assign({}, ...FN.slice(0, 4).flatMap((f) => SEG(0).map((g) => both(f + g, 0.1, -0.25, -1, d)))),
  持剪: (d = 24) => Object.assign({ head: R(0.1, -0.2, 1, 8) }, both('Shoulder', 0, 0, 1, 4), both('UpperArm', 0, 0, 1, d), both('LowerArm', -0.9, -0.2, 0.3, 16), ...FN.slice(0, 4).flatMap((f) => SEG(0).map((g) => both(f + g, 0.1, -0.25, -1, 68)))),
  走路: (d = 18) => ({ ground: true, leftUpperLeg: R(1, 0, 0, -d), leftLowerLeg: R(1, 0, 0, d * 0.4), leftFoot: R(1, 0, 0, d * 0.6), rightUpperLeg: R(1, 0, 0, d * 0.7), rightLowerLeg: R(1, 0, 0, d), rightFoot: R(1, 0, 0, -d * 0.7), leftUpperArm: R(1, 0, 0.25, d * 0.8), rightUpperArm: R(1, 0, 0.25, -d * 0.8), leftLowerArm: R(1, 0, 0, -d * 0.4), rightLowerArm: R(1, 0, 0, -d) }) } : {}) };
export const FK = { q: BONES.map(() => new Q4()), R: BONES.map(() => new Q4()), P: BONES.map(() => new V3()), M: BONES.map(() => new THREE.Matrix4()), dy: 0 }; const up = (p) => new V3(p[0], -p[1], p[2]), v = new V3(), m4 = new THREE.Matrix4();
/** 髮束只往頭的外側擺，不會撞進臉裡。t 秒、amt 幅度、T 週期（匯出用整數倍，首尾才接得起來） */
const wave = (H, i, t, T) => { const a = (2 * Math.PI * t) / T[0], b = (2 * Math.PI * t) / T[1], ph = H.k * 1.7, g = { bang: 2.4, side: 3, tail: 1.6 + 1.1 * i }[H.kind] ?? 2; return [g * (1.05 + Math.sin(a - 0.7 * i + ph) + 0.2 * Math.sin(b - i + 2 * ph)), 0.5 * g * Math.sin(a - 0.7 * i + ph + 1.8)]; };
export function solve(pose, t = 0, amt = 0, T = [6.2, 4.3]) {
  for (const q of FK.q) q.identity(); for (const k in pose ?? {}) if (k in ID) FK.q[ID[k]].copy(pose[k]);
  if (amt) for (const H of Object.values(HAIR)) H.ids.forEach((id, i) => { const [o, s] = wave(H, i, t, T), [x, , z] = H.out; FK.q[id].copy(R(-z, 0, x, o * amt)).premultiply(R(x, 0, z, s * amt)); });
  { const h = new Q4(); for (let i = ID.head, l = []; ; i = BONES[i].parent) { l.unshift(i); if (BONES[i].parent < 0) { for (const k of l) h.multiply(FK.q[k]); break; } } const tw = new Q4(0, h.y, 0, h.w); // 垂下來的長髮：頭歪了，髮束仍然往下垂；轉頭則跟著轉。分三節慢慢彎，火焰髮不受影響
    if (Math.abs(h.x) + Math.abs(h.z) > 1e-4 && tw.lengthSq() > 1e-6) { const q = new Q4().slerp(h.clone().invert().multiply(tw.normalize()), 0.9 / 3); for (const H of Object.values(HAIR)) if (H.hang) for (const id of H.ids.slice(0, 3)) FK.q[id].premultiply(q); } }
  const run = (dy) => BONES.forEach((b, i) => { if (b.parent < 0) { FK.P[i].copy(up(b.p)); FK.P[i].y += dy; FK.R[i].copy(FK.q[i]); } else { v.copy(up(b.p)).sub(up(BONES[b.parent].p)).applyQuaternion(FK.R[b.parent]); FK.P[i].copy(FK.P[b.parent]).add(v); FK.R[i].multiplyQuaternions(FK.R[b.parent], FK.q[i]); } FK.M[i].makeRotationFromQuaternion(FK.R[i]).setPosition(FK.P[i]).multiply(m4.makeTranslation(up(b.p).negate())); });
  run((FK.dy = 0)); if (pose?.ground && B) { const low = (s) => Math.min(...['Foot', 'Toes'].map((k) => { const i = ID[s + k], p = up(k === 'Toes' ? J.toesEnd : J.foot); p.x *= SIDES[s]; p.y = -B.ground; return p.applyMatrix4(FK.M[i]).y; })); run((FK.dy = -B.ground - Math.min(low('left'), low('right')))); } }
let moved = false;
function skin(o) { const g = o.m.geometry.attributes, M = FK.M.map((q) => q.elements), put3 = (S, A, k) => { if (!S) return; for (let i = 0; i < o.n; i++) { const x = S[i * 3], y = S[i * 3 + 1], z = S[i * 3 + 2]; let a = 0, b = 0, c = 0; for (let q = 0; q < 4; q++) { const f = o.W[i * 4 + q]; if (!f) continue; const e = M[o.J[i * 4 + q]]; a += f * (e[0] * x + e[4] * y + e[8] * z + k * e[12]); b += f * (e[1] * x + e[5] * y + e[9] * z + k * e[13]); c += f * (e[2] * x + e[6] * y + e[10] * z + k * e[14]); } A.array[i * 3] = a; A.array[i * 3 + 1] = b; A.array[i * 3 + 2] = c; } A.needsUpdate = true; }; put3(o.P, g.position, 1); put3(o.N, g.normal, 0); put3(o.O, g.aOut, 0); }
let pose = null, drift = 0, poseName = null;
export const rig = {
  BONES, FK, POSES, bindAll, solve,
  /** 擺姿勢（null＝還原） */
  setPose(n, deg) { poseName = n; pose = n ? (typeof n === 'string' ? POSES[n](deg) : n) : null; this.apply(0); }, get pose() { return poseName; },
  drift(on) { drift = on ? 1 : 0; if (!on) this.apply(0); }, get drifting() { return !!drift; },
  apply(t, only = false) { if (!pose && !drift) { if (moved) for (const o of binds.values()) for (const [k, S] of [['position', o.P], ['normal', o.N], ['aOut', o.O]]) if (S) { o.m.geometry.attributes[k].array.set(S); o.m.geometry.attributes[k].needsUpdate = true; } moved = false; return; }
    const L = bindAll(); solve(pose, t, drift); for (const o of L) if (o.m.visible && (!only || o.hair)) skin(o); moved = true; },
  /** 換表情時新出現的零件也要跟上目前的姿勢 */
  refresh() { if (pose) this.apply(0); },
  tick(t) { if (drift) this.apply(t, true); },
  glb: buildGLB,
};

// ---------- GLB ----------
const lin = (c) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), KEYS = 48, LOOP = [4, 2]; export const METER = 1.55 / (B ? B.ground + 131 : 800); // 頭頂到地面＝1.55 公尺，想改身高改這裡
/** 沒有光照時的顏色：刻意寫死的暗面與髮色漸層烘進頂點色 */
const shade = (u, bias, y) => { const c = (k) => [u[k].value.x, u[k].value.y, u[k].value.z], mixc = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t); if (!u.uT) return c('uB'); const g = smooth(u.uR.value.x, u.uR.value.y, y), d = 0.45 + bias, [t1, t2] = [u.uT.value.x, u.uT.value.y]; return mixc(mixc(mixc(c('uB'), c('uG'), g), mixc(c('uS'), c('uGs'), g), 1 - smooth(t1 - 0.04, t1 + 0.04, d)), c('uD'), 1 - smooth(t2 - 0.04, t2 + 0.04, d)); };
export async function buildGLB() {
  const S = METER, H0 = B ? B.ground : 0, scene = new THREE.Scene(), all = bindAll().filter((o) => o.m.visible), live = new Set(), keep = (i) => { while (i >= 0 && !live.has(i)) { live.add(i); i = BONES[i].parent; } };
  BONES.forEach((b, i) => { if (!b.name.startsWith('hair_')) keep(i); }); for (const o of all) for (let i = 0; i < o.J.length; i++) if (o.W[i]) keep(o.J[i]);
  const order = [...live].sort((a, b) => a - b), at = new Map(order.map((i, k) => [i, k])), bones = BONES.map((b) => Object.assign(new THREE.Bone(), { name: b.name })); scene.name = NAME; // 腳底＝y 0
  BONES.forEach((b, i) => { if (!live.has(i)) return; const p = up(b.p); if (b.parent < 0) p.y += H0; else p.sub(up(BONES[b.parent].p)); bones[i].position.copy(p.multiplyScalar(S)); (b.parent < 0 ? scene : bones[b.parent]).add(bones[i]); }); scene.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(order.map((i) => bones[i])), G = new Map(); for (const o of all) { const u = o.m.material.uniforms, hex = u.uB ? [u.uB.value.x, u.uB.value.y, u.uB.value.z].map((q) => Math.round(q * 255).toString(16).padStart(2, '0')).join('') : 'vcolor', key = o.m.name + hex; if (!G.has(key)) G.set(key, { name: `${o.m.name}_${hex}`, l: [] }); G.get(key).l.push(o); }
  let tris = 0, verts = 0; for (const { name, l } of G.values()) { const n = l.reduce((a, o) => a + o.n, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), Ji = new Uint16Array(n * 4), W = new Uint16Array(n * 4), C = new Uint16Array(n * 4), ix = []; let b = 0;
    for (const o of l) { const a = o.m.geometry.attributes, u = o.m.material.uniforms, id = o.m.geometry.index?.array; for (let i = 0; i < o.n; i++) { const k = b + i, q = new V3().fromArray(o.N, i * 3); if (q.lengthSq() < 1e-9) q.set(0, 0, 1); q.normalize().toArray(N, k * 3); P[k * 3] = o.P[i * 3] * S; P[k * 3 + 1] = (o.P[i * 3 + 1] + H0) * S; P[k * 3 + 2] = o.P[i * 3 + 2] * S;
        let s = 0, m = 0; for (let j = 0; j < 4; j++) { const f = Math.round(o.W[i * 4 + j] * 65535); W[k * 4 + j] = f; s += f; if (f > W[k * 4 + m]) m = j; Ji[k * 4 + j] = f ? at.get(o.J[i * 4 + j]) : 0; } W[k * 4 + m] += 65535 - s;
        const c = a.aCol ? [a.aCol.getX(i), a.aCol.getY(i), a.aCol.getZ(i)] : shade(u, a.aBias?.getX(i) ?? 0, o.P[i * 3 + 1]); for (let j = 0; j < 3; j++) C[k * 4 + j] = Math.round(clamp(lin(c[j]), 0, 1) * 65535); C[k * 4 + 3] = 65535; }
      if (id) for (const i of id) ix.push(i + b); else for (let i = 0; i < o.n; i++) ix.push(b + i); b += o.n; }
    const g = new THREE.BufferGeometry(), A = (a, z, norm) => new THREE.BufferAttribute(a, z, norm); g.setAttribute('position', A(P, 3)); g.setAttribute('normal', A(N, 3)); g.setAttribute('skinIndex', A(Ji, 4)); g.setAttribute('skinWeight', A(W, 4, true)); g.setAttribute('color', A(C, 4, true)); g.setIndex(A(new Uint32Array(ix), 1));
    const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true })); m.name = m.material.name = name; m.bind(skel, new THREE.Matrix4()); scene.add(m); tris += ix.length / 3; verts += n; }
  const ids = Object.values(HAIR).flatMap((h) => h.ids).filter((i) => live.has(i)), tm = Array.from({ length: KEYS + 1 }, (_, i) => (i * LOOP[0]) / KEYS), val = ids.map(() => []); for (let f = 0; f <= KEYS; f++) { solve(null, tm[f % KEYS], 1, LOOP); ids.forEach((b, i) => val[i].push(...FK.q[b].toArray())); } solve(pose);
  const clips = ids.length ? [new THREE.AnimationClip('HairDrift', LOOP[0], ids.map((b, i) => new THREE.QuaternionKeyframeTrack(BONES[b].name + '.quaternion', tm, val[i])))] : [];
  const ex = new GLTFExporter(), rest = []; ex.register((x) => ({ beforeParse() { const l = x.skins; l.push = function (o) { this.length ? rest.push(o) : (this[0] = o); return this.length; }; }, afterParse() { for (const o of rest) x.json.nodes[x.nodeMap.get(o)].skin = 0; } })); // 所有網格共用同一副骨架
  return { glb: await ex.parseAsync(scene, { binary: true, animations: clips, onlyVisible: true }), tris, verts, bones: order.length, meshes: G.size };
}
