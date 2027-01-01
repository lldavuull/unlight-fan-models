// 五官與表情。每個表情先算成一份「圖層清單」（平面外形＋顏色＋離面高度），
// 3D 模型把它貼到臉皮上，表情求解器（fit.js）把同一份清單投影到圖上比對：兩邊用的是同一組曲線。
import { blush, brow, colors as K, eye, mouths, nose } from './shape.js';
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
  brow: [0, 0, 0, 0], closed: null,     // 眉；閉眼的樣子（shape.js 的 eye.closed）
  bags: 0, blush: 0,                    // 眼袋、臉紅：1＝有
};
const LX = eye.lids, cl = (x) => clamp(x, LX[0], LX[3]);
/** 眼皮位移：靠近上眼皮的點跟著 up 走，靠近下眼皮的跟著 lo 走，中間漸變 */
const lidWarp = (p) => { const up = pchip(LX, p.up), lo = pchip(LX, p.lo), [a, b] = eye.range; return (P) => P.map(([x, y]) => [x, y + mix(lo(cl(x)), up(cl(x)), clamp((b - y) / (b - a), -0.1, 1.1))]); };
const OPEN = outline(eye.opening), topAt = (() => { const n = OPEN.length; return (x) => { let y = 1e9; for (let i = 0; i < n; i++) { const [a, b] = OPEN[i], [c, d] = OPEN[(i + 1) % n]; if (a > x !== c > x) y = Math.min(y, b + ((x - a) / (c - a)) * (d - b)); } return y < 1e8 ? y : null; }; })();
const tailWarp = (p) => (P) => P.map(([x, y]) => { const q = smooth(LX[2], LX[3] + 4, x); return [x + p.tail[0] * q, y + p.tail[1] * q]; });
const lashWarp = (p) => (P) => (p.lash === 1 ? P : P.map(([x, y]) => { const t = topAt(clamp(x, LX[0] + 1, LX[3] - 1)); return [x, t !== null && y < t ? t + (y - t) * p.lash : y]; }));
const lashLift = (x, y) => 0.5 + 0.9 * smooth(LX[3] - 3, LX[3] + 8, Math.abs(x)) + 0.6 * smooth(eye.range[0] + 2, eye.range[0] - 6, y); // 睫毛愈往外愈翹

/** 一隻眼睛的圖層。side：1＝畫面右、−1＝畫面左。清單裡的 x 已經是畫面座標；within：只留下落在這個範圍裡的部分 */
export function eyeLayers(p, side) {
  const L = [], M = (P) => P.map(([x, y]) => [side * x, y]), add = (name, color, polys, off, more) => { polys = polys.filter((q) => q.length > 2); if (polys.length) L.push({ name, color, polys: polys.map(M), off, ...more }); };
  if (p.blush) { add('blush', blush.color, blush.area.map(outline), 0.08); add('blush', blush.line, blush.lines.map(outline), 0.14); }
  if (p.bags) { add('undereye', K.skin[1], eye.bags.map(outline), 0.14); add('undereye', K.ink, eye.bagLines.map(outline), 0.2); }
  if (p.closed) { const q = eye.closed[p.closed]; if (!q) throw new Error('shape.js 的 eye.closed 沒有這種閉眼：' + p.closed); add('lash', K.ink, q.lash.map(outline), lashLift, { skirt: -0.2 }); add('crease', K.ink, (q.crease ?? []).map(outline), 0.3); add('undereye', K.skin[1], (q.shade ?? []).map(outline), 0.2); return L; }
  const W = lidWarp(p), T = tailWarp(p), Q = (s) => W(T(outline(s))), hole = W(T(OPEN));
  add('white', K.white, [hole], 0.1);
  { const c = W(eye.shade); add('lidshade', K.lidshade, [[[c[0][0] - 9, -99], ...c, [c.at(-1)[0] + 9, -99]]], 0.16, { within: M(hole) }); }
  const [rx, ry] = eye.iris.r.map((r) => r * p.iris), cx = eye.iris.center[0] + side * p.gaze[0], cy = eye.iris.center[1] + p.gaze[1];
  eye.iris.layers.forEach((q, i) => { let [x, y, a, b] = q.at; if (q.name === 'pupil') { a *= p.pupil[0]; b *= p.pupil[1]; y += p.pupil[2] ?? 0; } if (q.name === 'glint' && q.main && p.glint) { [x, y] = p.glint; a *= p.glint[2] ?? 1; b *= p.glint[2] ?? 1; }
    add(q.name ?? 'iris', q.color, [ellipse(cx + side * x * rx, cy + y * ry, a * rx, b * ry, 64)], 0.22 + 0.05 * i, { within: M(hole), to: q.to, y0: cy - ry * 0.9, y1: cy + ry * 0.9 }); });
  add('lash', K.ink, eye.upper.map((s) => W(T(lashWarp(p)(outline(s))))), lashLift, { skirt: -0.2 });
  add('lash', K.ink, (eye.lower ?? []).map(Q), 0.45, { skirt: -0.2 });
  add('crease', K.ink, (eye.crease ?? []).map((s) => W(outline(s).map(([x, y]) => [x, y + p.crease]))), 0.3);
  add('undereye', K.skin[1], (eye.under ?? []).map(outline), 0.2);
  return L;
}
export function browLayers(p, side) { const f = pchip(LX, p.brow); return [{ name: 'brow', color: K.brow ?? K.ink, off: 0.4, polys: brow.shapes.map((s) => outline(s).map(([x, y]) => [side * x, y + f(cl(x))])) }]; }
/** 張嘴的外形：左右嘴角 [左x, 左y, 右x, 右y]、上緣在 1/5、1/2、4/5 處比嘴角連線高多少、下緣低多少 */
export const mouthArea = ({ corners: [x0, y0, x1, y1], up, down }) => { const at = (t, d) => [mix(x0, x1, t), mix(y0, y1, t) + d], T = [0.2, 0.5, 0.8]; return { area: [[x0, y0, 1], ...T.map((t, i) => at(t, -up[i])), [x1, y1, 1], ...[2, 1, 0].map((i) => at(T[i], down[i]))] }; };
export function mouthLayers(m) {
  const L = [], add = (name, color, polys, off, more) => { polys = polys.filter((q) => q.length > 2); if (polys.length) L.push({ name, color, polys, off, ...more }); };
  if (m.corners || m.open) { const P = outline(m.open ?? mouthArea(m)), X = P.map((q) => q[0]), Y = P.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), xm = (x0 + x1) / 2, wave = (f, bend) => Array.from({ length: 21 }, (_, i) => { const t = i / 10 - 1; return [xm + ((x1 - x0) / 2 + 2) * t, mix(y0, y1, f + bend * Math.abs(t) ** 3)]; });
    add('mouthdark', m.dark ?? K.mouth, [P], 0.1);
    if ((m.tongue ?? 9) < 1) add('tongue', K.tongue, [[...wave(m.tongue, 0.14), [x1 + 9, y1 + 9], [x0 - 9, y1 + 9]]], 0.34, { within: P });
    if (m.teeth > 0) add('teeth', K.teeth, [[[x0 - 9, y0 - 9], [x1 + 9, y0 - 9], ...wave(m.teeth, -(m.teethEnd ?? 0.15)).reverse()]], 0.54, { within: P });
    const n = P.length, w = m.rim ?? 0.9, ring = [...P, P[0]].map(([x, y]) => [x, y, w * (y < mix(y0, y1, 0.45) ? 1.25 : 0.8)]), C = []; for (let i = 0; i < n; i++) C.push(outline({ stroke: [ring[i], ring[i + 1]] })); add('lip', K.ink, C, 0.7); }
  add('lip', K.ink, (m.lines ?? []).map(outline), 0.72, { skirt: -0.3 }); add('noseshade', K.skin[1], (m.shade ?? []).map(outline), 0.2);
  return L;
}

// ---------- 貼到臉上 ----------
const mats = new Map(), matOf = (c, k) => { const id = c + '|' + k; if (!mats.has(id)) mats.set(id, flat(c, k)); return mats.get(id); };
const put = (layers) => layers.map((q, i) => { const g = q.to, t = (y) => smooth(q.y0, q.y1, y); return decal(q.within ? q.polys.flatMap((a) => cut(q.within, a)) : q.polys, skinAt, { name: q.name, off: q.off, skirt: q.skirt, L: q.name === 'lash' ? 1.8 : 2.4, mat: g ? vertexColor(1 + i) : matOf(q.color, 1 + i), color: g && ((x, y) => q.color.map((c, k) => mix(c, g[k], t(y)) / 255)) }); }).filter(Boolean);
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
  for (const [side, s] of [['right', 1], ['left', -1]]) { const { brow: b, ...q } = r[side]; use('eye' + s + JSON.stringify(q), () => eyeLayers(r[side], s)); use('brow' + s + JSON.stringify(b), () => browLayers(r[side], s)); }
  const m = typeof r.mouth === 'string' ? mouths[r.mouth] : r.mouth; if (!m) throw new Error('shape.js 的 mouths 沒有這種嘴：' + r.mouth); use('mouth' + JSON.stringify(m), () => mouthLayers(m));
  for (const ms of built.values()) for (const x of ms) x.visible = on.has(x); current = e; return fresh;
}
/** 模型自己的五官位置 [x, y, z]：解姿勢時的初值與比較對象 */
export const landmarks = () => { const X = OPEN.map((p) => p[0]), pick = (v) => OPEN[X.indexOf(v)], [ix, iy] = pick(Math.min(...X)), [ox, oy] = pick(Math.max(...X)), on = (x, y) => [x, y, skinZ(x, y)]; let ny = 0; for (let y = 10; y < 50; y += 0.25) if (rows.PROFILE(y) > rows.PROFILE(ny || 10)) ny = y;
  const m0 = resolve(Object.keys(expressions)[0]).mouth, m = typeof m0 === 'string' ? mouths[m0] : m0, s = m.lines?.[0].stroke, my = s ? s[s.length >> 1][1] : (m.corners ? (m.corners[1] + m.corners[3]) / 2 : 54), E = ear.rows, eb = E.reduce((a, r) => (r[2] < a[2] ? r : a)), side = (r) => [r[3], r[0], (r[1] + r[2]) / 2];
  return { eyeIn: on(ix, iy), eyeOut: on(ox, oy), nose: on(0, ny), mouth: on(0, my), chin: [0, CHIN, skinZ(0, CHIN - 0.4)], earTop: side(E[0]), earLobe: side(E.at(-1)), earBack: [eb[3], eb[0], eb[2]] }; };
export { root, THREE };
