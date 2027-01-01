// 五官與表情。每個表情先算成一份「圖層清單」（平面外形＋顏色＋離面高度），
// 3D 模型把它貼到臉皮上，表情求解器（fit.js）把同一份清單投影到圖上比對：兩邊用的是同一組曲線。
import { brow, colors as K, eye, mouths, nose } from './shape.js';
import EXPR from './expressions.json';
import { THREE, clamp, emit, flat, mix, pchip, root, smooth, vertexColor } from './lib.js';
import { cut, decal, ellipse, outline } from './shape2d.js';
import { skinAt, skinZ, CHIN, rows } from './skin.js';
import { ear } from './shape.js';

/** 一個表情可以調的數字。單位都是模型單位；眼皮與眉的四個數依序是眼頭 → 眼尾，＋是往下 */
export const NEUTRAL = {
  up: [0, 0, 0, 0], lo: [0, 0, 0, 0],   // 上、下眼皮移動多少
  iris: 1, gaze: [0, 0],                // 虹膜大小；視線往畫面右、往下
  pupil: [1, 1, 0], glint: null,        // 瞳孔寬、高的倍率、往下移；反光位置 [x, y, 大小]（虹膜半徑為 1）
  lash: 1, tail: [0, 0], crease: 0,     // 上睫毛厚度倍率；眼尾往外、往下；雙眼皮線往下
  brow: [0, 0, 0, 0], browW: 1,         // 眉；眉的粗細倍率
  browLine: null,                       // 整條眉換成另一條線（畫面右那隻的 [x, y, 寬]…，左邊自動左右相反）
  closed: null,                         // 閉眼的樣子（shape.js 的 eye.closed）
};
/** 換成某個型態的眼睛：虹膜顏色、眼白壓暗、睫毛與眉的細節 */
let irisLayers = eye.iris.layers, dim = null, look = eye, browOf = brow, lookId = ''; export const setIris = (L, d = null, id = '') => { irisLayers = L; dim = d; lookId = id; look = { ...eye, ...eye.forms?.[id] }; browOf = { ...brow, ...brow.forms?.[id] }; }; // d＝[顏色, y]：這條線以上的眼白壓暗
const LX = eye.lids, cl = (x) => clamp(x, LX[0], LX[3]);
/** 眼皮位移：靠近上眼皮的點跟著 up 走，靠近下眼皮的跟著 lo 走，中間漸變 */
const lidWarp = (p) => { const up = pchip(LX, p.up), lo = pchip(LX, p.lo), [a, b] = eye.range; return (P) => P.map(([x, y]) => [x, y + mix(lo(cl(x)), up(cl(x)), clamp((b - y) / (b - a), -0.1, 1.1))]); };
const OPEN = outline(eye.opening), topAt = (() => { const n = OPEN.length; return (x) => { let y = 1e9; for (let i = 0; i < n; i++) { const [a, b] = OPEN[i], [c, d] = OPEN[(i + 1) % n]; if (a > x !== c > x) y = Math.min(y, b + ((x - a) / (c - a)) * (d - b)); } return y < 1e8 ? y : null; }; })();
const tailWarp = (p) => (P) => P.map(([x, y]) => { const q = smooth(LX[2], LX[3] + 4, x); return [x + p.tail[0] * q, y + p.tail[1] * q]; });
const lashWarp = (p) => (P) => (p.lash === 1 ? P : P.map(([x, y]) => { const t = topAt(clamp(x, LX[0] + 1, LX[3] - 1)); return [x, t !== null && y < t ? t + (y - t) * p.lash : y]; }));
const lashLift = (x, y) => 0.5 + 3.2 * smooth(LX[3] - 4, LX[3] + 3.2, Math.abs(x)) + 0.6 * smooth(eye.range[0] + 2, eye.range[0] - 6, y); // 睫毛愈往外愈翹

/** 一隻眼睛的圖層。side：1＝畫面右、−1＝畫面左。清單裡的 x 已經是畫面座標；within：只留下落在這個範圍裡的部分 */
export function eyeLayers(p, side) {
  const L = [], M = (P) => P.map(([x, y]) => [side * x, y]), add = (name, color, polys, off, more) => { polys = polys.filter((q) => q.length > 2); if (polys.length) L.push({ name, color, polys: polys.map(M), off, ...more }); };
  if (p.closed) { const q = eye.closed[p.closed]; if (!q) throw new Error('shape.js 的 eye.closed 沒有這種閉眼：' + p.closed); add('lash', K.ink, q.lash.map(outline), lashLift, { skirt: -0.2 }); add('crease', K.ink, (q.crease ?? []).map(outline), 0.3); if (look.under?.length) add('undereye', K.bag, (q.shade ?? []).map(outline), 0.2); return L; }
  const W = lidWarp(p), T = tailWarp(p), Q = (s) => W(T(outline(s))), hole = W(T(OPEN));
  if (look.fade) add('white', look.fade[0], [hole], 0.1, { to: K.white, y0: look.fade[1], y1: look.fade[2] }); else add('white', K.white, [hole], 0.1);
  if (!dim && !look.fade) { const c = W(eye.shade); add('lidshade', K.lidshade, [[[c[0][0] - 9, -99], ...c, [c.at(-1)[0] + 9, -99]]], 0.16, { within: M(hole) }); }
  if (dim) add('lidshade', dim[0], [[[0, -99], [99, -99], [99, dim[1]], [0, dim[1]]]], 0.13, { within: M(hole) });
  const [rx, ry] = eye.iris.r.map((r) => r * p.iris), cx = eye.iris.center[0] + side * p.gaze[0], cy = eye.iris.center[1] + p.gaze[1];
  irisLayers.forEach((q, i) => { let [x, y, a, b] = q.at; if (q.name === 'pupil') { a *= p.pupil[0]; b *= p.pupil[1]; y += p.pupil[2] ?? 0; } if (q.name === 'glint' && q.main && p.glint) { [x, y] = p.glint; a *= p.glint[2] ?? 1; b *= p.glint[2] ?? 1; }
    add(q.name ?? 'iris', q.color, [ellipse(cx + side * x * rx, cy + y * ry, a * rx, b * ry, 64)], 0.22 + 0.05 * i, { within: M(hole), to: q.to, y0: cy - ry * 0.9, y1: cy + ry * 0.9 }); });
  const fold = (s) => W(outline(s).map(([x, y]) => [x, y + p.crease]));
  if (look.tint) add('tint', look.tint.color, look.tint.shapes.map(fold), 0.2);
  add('lash', K.ink, look.upper.map((s) => W(T(lashWarp(p)(outline(s))))), lashLift, { skirt: -0.2 });
  if (look.sheen) add('sheen', look.sheen.color, look.sheen.lines.map((s) => W(lashWarp(p)(outline(s)))), (x, y) => lashLift(x, y) + 0.12);
  add('lash', K.ink, (look.lower ?? []).map(Q), 0.45, { skirt: -0.2 });
  add('crease', K.ink, (look.crease ?? []).map(fold), 0.3);
  add('undereye', K.bag, (look.under ?? []).map(outline), 0.2);
  return L;
}
export function browLayers(p, side) { const f = pchip(LX, p.brow), B = browOf, color = B.color ?? K.ink, M = (L) => L.map((s) => outline(s.stroke ? { stroke: s.stroke.map(([x, y, w]) => [x, y, w * p.browW]) } : s).map(([x, y]) => [side * x, y + f(cl(x))]));
  if (p.browLine) return [{ name: 'brow', color, off: 0.4, polys: [outline({ stroke: p.browLine }).map(([x, y]) => [side * x, y])] }];
  return [...(B.fill ? [{ name: 'browfill', color: B.fill.color, off: 0.26, polys: M(B.fill.shapes) }] : []), { name: 'brow', color, off: 0.4, polys: M(B.shapes) }]; }
/** 張嘴的外形：左右嘴角 [左x, 左y, 右x, 右y]、上緣在 1/5、1/2、4/5 處比嘴角連線高多少、下緣低多少 */
export const mouthArea = ({ corners: [x0, y0, x1, y1], up, down }) => { const at = (t, d) => [mix(x0, x1, t), mix(y0, y1, t) + d], T = [0.2, 0.5, 0.8]; return { area: [[x0, y0, 1], ...T.map((t, i) => at(t, -up[i])), [x1, y1, 1], ...[2, 1, 0].map((i) => at(T[i], down[i]))] }; };
export function mouthLayers(m) {
  const L = [], add = (name, color, polys, off, more) => { polys = polys.filter((q) => q.length > 2); if (polys.length) L.push({ name, color, polys, off, ...more }); };
  if (m.corners || m.open) { const P = outline(m.open ?? mouthArea(m)), n = P.length, X = P.map((q) => q[0]), Y = P.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const at = (x) => { let a = 1e9, b = -1e9; x = clamp(x, x0 + 0.2, x1 - 0.2); for (let i = 0; i < n; i++) { const [p, q] = P[i], [r, s] = P[(i + 1) % n]; if (p > x !== r > x) { const y = q + ((x - p) / (r - p)) * (s - q); a = Math.min(a, y); b = Math.max(b, y); } } return [a, b]; }; // 這個 x 的上唇、下唇
    const along = ([a, b], f) => Array.from({ length: 25 }, (_, i) => { const t = i / 24, x = mix(x0, x1, mix(a, b, t)), [u, d] = at(x); return [x, f(u, d, Math.abs(2 * t - 1))]; });
    add('mouthdark', m.dark ?? K.mouth, [P], 0.26);
    if ((m.tongue ?? 9) < 1) { const r = m.tongueX ?? [0, 1]; add('tongue', K.tongue, [[...along(r, (u, d, t) => mix(u, d, m.tongue + (1.05 - m.tongue) * t ** 6)), ...along(r, (u, d) => d + 3).reverse()]], 0.42, { within: P }); }
    if (m.teeth > 0) { const r = m.teethX ?? [0, 1]; add('teeth', K.teeth, m.teeth >= 1 ? [P] : [[...along(r, (u) => u - 3), ...along(r, (u, d, t) => mix(u, d, m.teeth * (1 - t ** 3))).reverse()]], 0.58, { within: P }); }
    const w = m.rim ?? 0.9, R = P.reduce((k, q, i) => (q[0] > P[k][0] ? i : k), 0), edge = (A, k) => outline({ step: 3, stroke: A.map(([x, y], i) => [x, y, w * k * Math.max(0.3, Math.sin(Math.PI * clamp(i / (A.length - 1), 0, 1)) ** 0.5)]) }); // 唇線：上緣粗、下緣細，到嘴角收尖
    add('lip', K.ink, [edge(P.slice(0, R + 1), 1.4), edge([...P.slice(R), P[0]], 0.95)], 0.84); }
  add('lip', K.ink, (m.lines ?? []).map(outline), m.corners ? 0.84 : 0.34, { skirt: -0.3 }); add('noseshade', K.skin[1], (m.shade ?? []).map(outline), 0.2); if (look.halo) add('halo', look.halo, (m.halo ?? []).map(outline), 0.2);
  return L;
}

// ---------- 貼到臉上 ----------
const mats = new Map(), matOf = (c, k, skirt = false) => { const id = c + '|' + k + '|' + !!skirt; if (!mats.has(id)) { const m = flat(c, k); if (skirt) { m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -6 * k; } mats.set(id, m); } return mats.get(id); }; // 睫毛不用斜率位移：側壁幾乎正對視線時會被推到瀏海前面
const put = (layers) => layers.map((q, i) => { const g = q.to, t = (y) => smooth(q.y0, q.y1, y); return decal(q.within ? q.polys.flatMap((a) => cut(q.within, a)) : q.polys, skinAt, { name: q.name, off: q.off, skirt: q.skirt, L: /mouth|tongue|teeth/.test(q.name) ? 1 : 1.4, mat: g ? vertexColor(1 + i) : matOf(q.color, 1 + i, q.name === 'lash'), color: g && ((x, y) => q.color.map((c, k) => mix(c, g[k], t(y)) / 255)) }); }).filter(Boolean);
put([{ name: 'noseshade', color: K.skin[1], polys: (nose.shade ?? []).map(outline), off: 0.18 }, { name: 'nose', color: K.ink, polys: (nose.lines ?? []).map(outline), off: 0.34 }].filter((q) => q.polys.length));
if (nose.fin) { // 斜看的鼻線：立在鼻樑正中央的一片薄片。正面看是側邊（看不到），愈斜看愈明顯，側面併進輪廓。純粹是形狀，不隨視角改變
  const { y: [a, b], h } = nose.fin, H = pchip(h.map((q) => q[0]), h.map((q) => q[1])), n = 32, pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = i / n, y = mix(a, b, t), N = skinAt(0, y).n, l = Math.hypot(N.y, N.z); for (const d of [-1.2, H(t)]) { pos.push(0, -y + (N.y / l) * d, skinZ(0, y) + (N.z / l) * d); nor.push(1, 0, 0); uv.push(t, d); } if (i < n) { const k = 2 * i; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const m = flat(K.ink); m.polygonOffset = false; emit(pos, nor, nor, Array(pos.length / 3).fill(0), uv, idx, { name: 'nose', mat: m, line: 0 }); }

export const expressions = { ...EXPR };
/** 表情名稱或數字 -> 左右眼、眉、嘴各自的完整設定 */
export function resolve(e) { const o = typeof e === 'string' ? expressions[e] : e; if (!o) throw new Error('沒有這個表情：' + e); const { left, right, mouth, ...both } = o; return { right: { ...NEUTRAL, ...both, ...right }, left: { ...NEUTRAL, ...both, ...left }, mouth: mouth ?? Object.keys(mouths)[0] }; }
const built = new Map(); export let current = null;
/** 換表情：第一次用到才建模。回傳新建的零件，讓檢視模式與骨架接手 */
export function setFace(e) {
  const r = resolve(e), fresh = [], on = new Set(), use = (key, make) => { if (!built.has(key)) { const ms = put(make()); built.set(key, ms); fresh.push(...ms); } built.get(key).forEach((m) => on.add(m)); };
  for (const [side, s] of [['right', 1], ['left', -1]]) { const { brow: b, browW: bw, browLine: bl, ...q } = r[side]; use('eye' + s + lookId + irisLayers[1].color + JSON.stringify(q), () => eyeLayers(r[side], s)); use('brow' + s + lookId + JSON.stringify([bw, b, bl]), () => browLayers(r[side], s)); }
  const m = typeof r.mouth === 'string' ? mouths[r.mouth] : r.mouth; if (!m) throw new Error('shape.js 的 mouths 沒有這種嘴：' + r.mouth); use('mouth' + (m.halo ? lookId : '') + JSON.stringify(m), () => mouthLayers(m));
  for (const ms of built.values()) for (const x of ms) x.visible = on.has(x); current = e; return fresh;
}
/** 模型自己的五官位置 [x, y, z]：解姿勢時的初值與比較對象 */
export const landmarks = () => { const X = OPEN.map((p) => p[0]), pick = (v) => OPEN[X.indexOf(v)], [ix, iy] = pick(Math.min(...X)), [ox, oy] = pick(Math.max(...X)), on = (x, y) => [x, y, skinZ(x, y)]; let ny = 0; for (let y = 10; y < 50; y += 0.25) if (rows.PROFILE(y) > rows.PROFILE(ny || 10)) ny = y;
  const m0 = resolve(Object.keys(expressions)[0]).mouth, m = typeof m0 === 'string' ? mouths[m0] : m0, s = m.lines?.[0].stroke, my = s ? s[s.length >> 1][1] : (m.corners ? (m.corners[1] + m.corners[3]) / 2 : 54), E = ear.rows, eb = E.reduce((a, r) => (r[2] < a[2] ? r : a)), side = (r) => [r[3], r[0], (r[1] + r[2]) / 2];
  return { eyeIn: on(ix, iy), eyeOut: on(ox, oy), nose: on(0, ny), mouth: on(0, my), chin: [0, CHIN, skinZ(0, CHIN - 0.4)], earTop: side(E[0]), earLobe: side(E.at(-1)), earBack: [eb[3], eb[0], eb[2]] }; };
export { root, THREE };
