// 權重：同一個區域的身體、布料、墨線都用「同一個隨位置平滑變化的函式」，交界自然一致；硬物整件取一點的權重。
import { smooth, pchip, GROUND, clamp } from './lib.js';
import { ID, SIDE, FINGERS, SK, cap } from './rig_bones.js';
import { JOINT as J, EDGE as edge } from './underbody.js';
let n = 0; const bi = [], bw = []; const put = (id, w) => { if (w < 1e-4) return; for (let i = 0; i < n; i++) if (bi[i] === id) { bw[i] += w; return; } bi[n] = id; bw[n++] = w; };
const I = (k) => { if (!(k in ID)) throw new Error('沒有這根骨頭 ' + k); return ID[k]; };
const dot = (a, b, x, r, z) => (x - a[0]) * b[0] + (r - a[1]) * b[1] + (z - a[2]) * b[2], unit = (a, b) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); return d.map((v) => v / l); }, mean = (a, b) => unit([0, 0, 0], a.map((v, i) => v + b[i]));
const H = I('hips'), SP = I('spine'), CH = I('chest'), UC = I('upperChest'), NK = I('neck'), HD = I('head');
const L = {}; for (const s in SIDE) L[SIDE[s]] = Object.fromEntries(['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map((k) => [k, I(s + k)]).concat([['F', FINGERS.map((f) => f.seg.map((g) => I(s + f.name + g)))]]));
const SB = SK.names.map((k) => [1, 2, 3].map((i) => I(`skirt${k}${i}`)));

// ---------- 軀幹、頸 ----------
const row = (r, k) => { const a = smooth(395, 465, r), b = smooth(482, 554, r), c = smooth(556, 645, r); put(UC, k * (1 - a)); put(CH, k * a * (1 - b)); put(SP, k * b * (1 - c)); put(H, k * c); };
const torso = (x, r, z, k = 1) => { const a = Math.abs(x), s = 0.6 * smooth(35, 85, a) * (1 - smooth(395, 455, r)); put(L[x < 0 ? -1 : 1].Shoulder, k * s); row(r, k * (1 - s)); };
const neck = (x, r, z) => { const a = 1 - smooth(318, 352, r), h = 1 - smooth(268, 312, r); put(HD, a * h); put(NK, a * (1 - h)); torso(x, r, z, 1 - a); };
// ---------- 手臂、手 ----------
const U1 = unit(J.upperArm, J.lowerArm), U2 = unit(J.lowerArm, J.hand), EL = mean(U1, U2), WR = [0.438, 0.899, 0];
const FJ = FINGERS.map((f) => { const d = [0, 1, 2].map((i) => unit(f.P[i], f.P[i + 1])); return { P: f.P, r: f.r, c: [d[0], mean(d[0], d[1]), mean(d[1], d[2])], d }; });
const chainD = (F, x, r, z) => { let m = 1e9; for (let i = 0; i < 3; i++) { const a = F.P[i], b = F.P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), t = clamp(dot(a, F.d[i], x, r, z) / l, 0, 1); m = Math.min(m, Math.hypot(x - a[0] - (b[0] - a[0]) * t, r - a[1] - (b[1] - a[1]) * t, z - a[2] - (b[2] - a[2]) * t) - (F.r[i] + (F.r[i + 1] - F.r[i]) * t)); } return m; };
const hand = (B, x, r, z, k) => { let f = 0, m = 1e9; for (let i = 0; i < 5; i++) { const d = chainD(FJ[i], x, r, z); if (d < m) { m = d; f = i; } }
  const F = FJ[f], s0 = dot(F.P[0], F.c[0], x, r, z), s1 = dot(F.P[1], F.c[1], x, r, z), s2 = dot(F.P[2], F.c[2], x, r, z);
  const w = f === 4 ? smooth(-5, 29, s0) * (1 - smooth(5, 16, m)) : smooth(-7, 6, s0) * (1 - smooth(5, 13, m)), q = f === 4 ? 7.5 : 5, a = smooth(-q, q, s1), b = smooth(-q, q, s2);
  put(B.Hand, k * (1 - w)); put(B.F[f][0], k * w * (1 - a)); put(B.F[f][1], k * w * a * (1 - b)); put(B.F[f][2], k * w * a * b); };
/** m：這一點有多少屬於手臂（身體網格的腋下要漸變） */
const arm = (X, r, z, m = 1, wrist = true) => { const x = Math.abs(X), B = L[X < 0 ? -1 : 1], a = m * smooth(-14, 42, dot(J.upperArm, [0.6, 0.8, 0], x, r, z)), e = a > 0.999 ? smooth(-34, 34, dot(J.lowerArm, EL, x, r, z)) : 0, h = wrist && e > 0.999 ? smooth(-13, 13, dot(J.hand, WR, x, r, z)) : 0;
  if (a < 1) torso(X, r, z, 1 - a); put(B.UpperArm, a * (1 - e)); put(B.LowerArm, a * e * (1 - h)); if (h > 0) hand(B, x, r, z, a * e * h); };
const cuff = (x, r, z) => arm(x, r, z, 1, false);
// ---------- 腿 ----------
const leg = (x, r) => { const B = L[x < 0 ? -1 : 1], u = smooth(695, 800, r) * smooth(0, 10, Math.abs(x)), k = smooth(1062, 1134, r), f = smooth(1358, 1410, r); put(H, 1 - u); put(B.UpperLeg, u * (1 - k)); put(B.LowerLeg, u * k * (1 - f)); put(B.Foot, u * k * f); };
// ---------- 裙：hips → 第 1 → 2 → 3 節，方位在相鄰兩條之間漸變 ----------
const skirt = (x, r, z, K = 1) => { if (r < 652) return row(r, K); const a = ((Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8, k = Math.floor(a) % 8, f = a - Math.floor(a), l1 = smooth(654, 712, r), l2 = smooth(750, 836, r), l3 = smooth(846, 932, r);
  put(H, K * (1 - l1)); for (const [c, w] of [[SB[k], K * (1 - f)], [SB[(k + 1) % 8], K * f]]) { put(c[0], w * l1 * (1 - l2)); put(c[1], w * l1 * l2 * (1 - l3)); put(c[2], w * l1 * l2 * l3); } };
const ceil = (x, r, z) => { const w = smooth(0.3, 0.95, Math.hypot(x / 226, z / 185)); put(H, 1 - w); skirt(x, r, z, w); }; // 裙底的黑色頂蓋：中間跟著骨盆，外圈跟著裙子
// ---------- 內部身體：依位置判斷屬於軀幹、手臂或腿 ----------
const body = (x, r, z) => { if (r < 352) return neck(x, r, z); const a = Math.abs(x), zArm = 1 - smooth(4, 22, z) * smooth(390, 420, r) * (1 - smooth(485, 515, r)), w = 7.5 - 3 * smooth(395, 440, r), m = r < 850 ? smooth(-w, w, a - edge(r)) * zArm : 0; if (m > 0) arm(x, r, z, m); else if (r > 690) leg(x, r); else torso(x, r, z); };
const headF = () => put(HD, 1), foot = (x) => put(L[x < 0 ? -1 : 1].Foot, 1);

// ---------- 寫進陣列 ----------
export const store = (o, i) => { // 取最大的 4 根並正規化
  while (n > 4) { let m = 0; for (let k = 1; k < n; k++) if (bw[k] < bw[m]) m = k; n--; bi[m] = bi[n]; bw[m] = bw[n]; } let s = 0; for (let k = 0; k < n; k++) s += bw[k]; if (!s) o.bad++; for (let k = 0; k < 4; k++) { o.J[i * 4 + k] = k < n ? bi[k] : 0; o.W[i * 4 + k] = k < n ? bw[k] / s : 0; } n = 0; };
export const alloc = (m) => { const c = m.geometry.attributes.position.count; return { m, J: new Uint8Array(c * 4), W: new Float32Array(c * 4), bad: 0 }; };
export const setW = (o, i, pairs) => { for (const [a, b] of pairs) put(a, b); store(o, i); };
const soft = (m, f) => { const o = alloc(m), p = m.geometry.attributes.position.array; for (let i = 0, k = 0; i < p.length; i += 3, k++) { f(p[i], GROUND - p[i + 1], p[i + 2]); store(o, k); } return o; };
const center = (m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return [(b.min.x + b.max.x) / 2, GROUND - (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2]; };
const rigid = (m, f, c = center(m)) => { const o = alloc(m), k = o.W.length / 4; f(...c); store(o, 0); for (let i = 1; i < k; i++) { o.J.copyWithin(i * 4, 0, 4); o.W.copyWithin(i * 4, 0, 4); } return o; };
export const bindHead = (m) => rigid(m, headF);
export const bindBody = (m) => soft(m, body);
/** 其他衣服（props/costume.js）：上半身和身體一樣；裙子跟著大腿走，兩腿之間慢慢漸變，坐下時布會搭在腿上 */
const garment = (x, r, z) => { if (r < 690 || Math.abs(x) > edge(Math.min(r, 740)) + 6 && r < 700) return body(x, r, z); const u = smooth(690, 800, r), k = smooth(1040, 1150, r), s = smooth(-34, 34, x); put(H, 1 - u); for (const [B, w] of [[L[1], s], [L[-1], 1 - s]]) { put(B.UpperLeg, u * w * (1 - k)); put(B.LowerLeg, u * w * k); } };
export const bindGarment = (m) => soft(m, garment);
/** 放下來的長髮：上面跟著頭，下面繞著馬尾的根部往地面垂 */
export const bindLoose = (m) => { const a = ID.leftTailRoot, b = ID.rightTailRoot; return soft(m, (x, r) => { const k = smooth(215, 330, r), s = smooth(-60, 60, x); put(HD, 1 - k); put(a, k * s); put(b, k * (1 - s)); }); };
const HARD = new Set(['belt', 'hole', 'buckle', 'pin', 'strapend', 'loop', 'clasp', 'eyelet']);
/** ms：全部零件（建模順序）；idx：[nHead, arm0, arm1]；回傳每個零件的權重 */
export function weigh(ms, [nHead, arm0, arm1], hair) {
  const at = (nm, from) => { const i = ms.findIndex((m, k) => k >= from && m.name === nm); return i < 0 ? 1e9 : i; }, waist = at('belt', arm1), blo = at('bloomer', waist); let tip = null, eye = null;
  return ms.map((m, i) => { const k = m.name;
    if (i < nHead) return hair.get(m) ?? bindHead(m);
    if (k === 'body' || k === 'clothshadow') return soft(m, body);
    if (i < arm0) return k === 'neck' ? soft(m, neck) : ['skull', 'socket', 'teeth'].includes(k) ? rigid(m, torso, [0, 372, 75.5]) : soft(m, torso);
    if (i < arm1) return HARD.has(k) ? rigid(m, cuff) : soft(m, k === 'cuff' || k === 'sleeve' ? cuff : arm);
    if (i < waist) return k === 'sole' ? rigid(m, foot) : HARD.has(k) ? rigid(m, leg) : soft(m, leg);
    if (i < blo) { if (k === 'tipcap') tip = center(m); if (k === 'eyelet') eye = center(m); if (k === 'void') return soft(m, ceil); const c = center(m), r = c[1];
      if (k === 'key' || k === 'tipcap') return rigid(m, skirt, tip); if (eye && k === 'ink' && m.geometry.attributes.position.count === 42) return rigid(m, skirt, eye);
      if (r < 640 && ['hole', 'buckle', 'pin'].includes(k)) return rigid(m, row1, [0, r < 540 ? 513 : r < 590 ? 564 : 614, 0]); return (HARD.has(k) && k !== 'belt' && k !== 'loop') ? rigid(m, skirt) : soft(m, skirt); }
    return ['bow', 'knot'].includes(k) ? rigid(m, leg, [center(m)[0], 1035, 0]) : soft(m, leg); });
}
const row1 = (x, r) => row(r, 1);
