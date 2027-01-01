// 權重：每個頂點跟著哪幾根骨頭動。全部依「位置」算，改了身形或衣服不必重刷。
import { FINGERS, distArm, trunkF } from '../body.js';
import { clamp, mix, smooth } from '../lib.js';
import { coatDeg } from '../outfit/coat.js';
import { BONES, FN, HAIR, ID, J, SEG, TAILS, TAIL_Y, TIE_Y } from './bones.js';
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
let w = {}; const put = (b, v) => { if (v > 1e-4) { const i = typeof b === 'number' ? b : ID[b]; if (i === undefined) throw new Error('沒有這根骨頭：' + b); w[i] = (w[i] ?? 0) + v; } };
const plane = (joint, a, b) => { const d = unit(sub(b, a)); return (p) => dot(sub(p, joint), d); }, mean = (a, b, c) => { const d = unit(unit(sub(b, a)).map((v, i) => v + unit(sub(c, b))[i])); return (p) => dot(sub(p, b), d); };
const PL = { shoulder: plane(J.upperArm, J.shoulder, J.upperArm), elbow: mean(J.upperArm, J.lowerArm, J.hand), wrist: plane(J.hand, J.lowerArm, J.hand) };
const SPINE = [['head', 14], ['neck', 14], ['upperChest', 34], ['chest', 34], ['spine', 34]];
const spineW = (y, k) => { let rest = k; for (const [b, r] of SPINE) { const up = 1 - smooth(J[b][1] - r, J[b][1] + r, y); put(b, rest * up); rest *= 1 - up; if (rest < 1e-4) return; } put('hips', rest); };
const FC = FINGERS.map((c, f) => { const q = c.map((p) => p.slice(0, 3)), o = f === 4 ? 0 : 1; return { q, r: c.map((p) => p[3]), o, N: [0, 1, 2].map((i) => unit(sub(q[o + i + 1], q[Math.max(0, o + i - 1)]))) }; });
const fingerW = (s, p, k) => { let d = 1e9, f = 0; FC.forEach((c, n) => { for (let i = 0; i + 1 < c.q.length; i++) { const a = c.q[i], e = sub(c.q[i + 1], a), t = clamp(dot(sub(p, a), e) / dot(e, e), 0, 1), v = Math.hypot(p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t, p[2] - a[2] - e[2] * t) - (c.r[i] + (c.r[i + 1] - c.r[i]) * t); if (v < d) { d = v; f = n; } } });
  const c = FC[f], at = (i) => dot(sub(p, c.q[c.o + i]), c.N[i]), th = f === 4, g = (th ? smooth(-10, 26, at(0)) : smooth(-5, 6, at(0))) * (1 - smooth(4, 11, d)), r = th ? 8 : 4, a = smooth(-r, r, at(1)), b = smooth(-4, 4, at(2)), S = SEG(f); put(s + 'Hand', k * (1 - g)); put(s + FN[f] + S[0], k * g * (1 - a)); put(s + FN[f] + S[1], k * g * a * (1 - b)); put(s + FN[f] + S[2], k * g * a * b); };
/** 身體、衣服上任何一點，總共 K 份 */
function body(p, K = 1) { const [x, y, z] = p, s = x < 0 ? 'right' : 'left', q = [Math.abs(x), y, z], near = q[0] > 52 && y > J.upperArm[1] - 40 && y < J.handEnd[1] + 90, m = near ? smooth(-5, 5, trunkF(q[0], y, z) - distArm(q[0], y, z)) : 0, a = m * smooth(-16, 34, PL.shoulder(q)), e = a > 0.99 ? smooth(-30, 30, PL.elbow(q)) : 0, h = e > 0.99 ? smooth(-12, 12, PL.wrist(q)) : 0;
  if (a < 1) { const k = K * (1 - a), legs = m < 0.5 ? smooth(J.upperLeg[1] - 8, J.upperLeg[1] + 74, y) * smooth(0, mix(38, 8, smooth(656, 764, y)), q[0]) : 0; // 胯下左右腿的交接放寬，張腿時才平順
   
    if (legs > 0) { const n = smooth(J.lowerLeg[1] - 36, J.lowerLeg[1] + 36, y), f = smooth(J.foot[1] - 28, J.foot[1] + 16, y), t = f * smooth(J.toes[2] - 12, J.toes[2] + 12, z); put('hips', k * (1 - legs)); put(s + 'UpperLeg', k * legs * (1 - n)); put(s + 'LowerLeg', k * legs * n * (1 - f)); put(s + 'Foot', k * legs * n * (f - t)); put(s + 'Toes', k * legs * n * t); }
    else { const c = 0.6 * smooth(J.shoulder[0], J.upperArm[0], q[0]) * (1 - smooth(J.upperArm[1] + 40, J.upperArm[1] + 100, y)) * smooth(J.neck[1] - 6, J.neck[1] + 14, y); put(s + 'Shoulder', k * c); spineW(y, k * (1 - c)); } }
  put(s + 'UpperArm', K * a * (1 - e)); put(s + 'LowerArm', K * a * e * (1 - h)); if (h > 0) fingerW(s, q, K * a * e * h); }
/** 沿著骨鏈往下：在高度 y 時各節佔多少 */
const down = (ids, Y, y, k, r) => { let rest = k; for (let i = ids.length - 1; i > 0; i--) { const f = smooth(Y[i] - r, Y[i] + r, y); put(ids[i], rest * f); rest *= 1 - f; } put(ids[0], rest); };
/** 外套：腰以上跟身體，腰以下跟燕尾的骨鏈。前片、後片在側縫還連著的地方各佔一半，裂開之後才分家 */
function coat(p) { const [x, y, z] = p, k = smooth(446, 520, y); if (k < 1) body(p, 1 - k); if (k <= 0) return; const s = x < 0 ? 'right' : 'left', W = mix(20, 2, smooth(600, 800, y)), f = 1 - smooth(-W, W, coatDeg(x, y, z) - 91); down(TAILS[s + 'Front'].ids, TAIL_Y, y, k * f, 40); down(TAILS[s + 'Back'].ids, TAIL_Y, y, k * (1 - f), 40); }
function tie(p) { const k = smooth(120, 138, p[1]); if (k < 1) body(p, 1 - k); if (k > 0) down([ID.tie_1, ID.tie_2], TIE_Y, p[1], k, 18); }
/** 髮束：t＝從髮根到髮尾 0..1 */
function hair(H, t) { const s = ((t - H.t0) / (1 - H.t0)) * H.n; if (s <= -0.4) return put('head', 1); const b = (i) => (i < 0 ? ID.head : H.ids[Math.min(i, H.n - 1)]), i = Math.round(s), f = smooth(i - 0.4, i + 0.4, s); put(b(i - 1), 1 - f); put(b(i), f); }
export const stat = { bad: 0 };
/** 一個零件的權重：最多四根骨頭，總和 1 -> { J 骨頭編號, W 權重 } */
export function weigh(m) { const g = m.geometry.attributes, n = g.position.count, P = g.position.array, u = m.userData, H = HAIR[u.chain], o = { J: new Uint8Array(n * 4), W: new Float32Array(n * 4) }; if (BONES.length > 255) throw new Error('骨頭超過 255 根');
  if (!H && u.bind !== 'body') { const b = ID[u.bind] ?? ID.head; for (let i = 0; i < n; i++) { o.J[i * 4] = b; o.W[i * 4] = 1; } return o; }
  for (let i = 0; i < n; i++) { w = {}; const p = [P[i * 3], -P[i * 3 + 1], P[i * 3 + 2]]; H ? hair(H, 1 - g.uv.getY(i)) : u.sway === 'coat' ? coat(p) : u.sway === 'tie' ? tie(p) : body(p);
    const L = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, q) => a + q[1], 0); if (!(s > 0)) stat.bad++; L.forEach(([b, v], k) => { o.J[i * 4 + k] = +b; o.W[i * 4 + k] = v / s; }); }
  return o; }
