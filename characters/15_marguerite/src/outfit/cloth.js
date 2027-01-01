// 衣服共用：材質、把圖案貼到曲面上、沿邊走的滾邊。
import { colors as K } from '../shape.js';
import { D2R, THREE, V, cel, flat, tube } from '../lib.js';
import { sheet } from '../shape2d.js';
const two = (c, o = {}) => cel(c[0], c[1], K.ink, { t1: 0.1, t2: -2, back: 0.3, ...o });
export const M = {
  skin: two(K.skin, { t1: 0.06 }), hand: two(K.skin, { t1: -0.02 }), coat: two(K.coat, { t1: 0.08, grad: [K.coatEnd[0], K.coatEnd[1], ...K.coatFade] }), trouser: two(K.trouser), glove: two(K.glove), shoe: two(K.shoe, { t1: 0.3 }),
  yoke: two(K.yoke, { t1: 0.02 }), collar: two(K.collar), navy: two(K.navy), orange: two(K.orange, { t1: -0.05 }), brass: two(K.brass), gem: two(K.gem), metal: two([[196, 194, 190], [120, 118, 116]]), steel: two([[150, 147, 142], [88, 86, 84]]),
};
export const F = { ink: flat(K.ink, 2), line: flat([30, 27, 28], 2), piping: flat(K.piping, 2), band: flat(K.band, 2), orange: flat(K.orange[0], 2), orangeDark: flat(K.orange[1], 2), chevron: flat(K.chevron, 2), lining: flat(K.lining), skinShade: flat(K.skin[1], 1), grey: flat([140, 136, 131], 2), coatShade: flat(K.coat[1], 1), yokeShade: flat(K.yoke[1], 1), brass: flat(K.brass[0], 2), steel: flat([74, 90, 116], 2) };
F.lining.polygonOffset = false;
/** 曲面函式 at(a, b) -> [x,y,z] 變成 decal 要的 { 位置, 法線 }；ref：法線要背對的軸 */
export const on = (at, ref = (p) => [0, p[1], 0], e = 0.4) => (a, b) => { const q = (i, j) => V(at(a + i, b + j)), p = at(a, b), n = q(e, 0).sub(q(-e, 0)).cross(q(0, e).sub(q(0, -e))).normalize(); if (n.dot(V(p).sub(V(ref(p)))) < 0) n.negate(); return { p, n }; };
/** 把一組圖形貼上去。shapes：{area}/{stroke}/點列 */
export const print = (shapes, at, mat, o = {}) => sheet(shapes, on(at, o.ref), { name: 'print', bind: 'body', mat, off: 0.5, L: 5, ...o });
/** 左右對稱地貼 */
export const both = (shapes, at, mat, o) => [1, -1].map((s) => print(shapes, (a, b) => { const p = at(a, b); return [s * p[0], p[1], p[2]]; }, mat, o));
/** 沿著一串點走的圓滾邊 */
export const piping = (pts, r, mat, o = {}) => tube(pts.map((p) => [...p, r, r]), { nu: 8, name: 'piping', bind: 'body', mat, line: 1, ...o });
export const mirror = (pts, s) => pts.map((p) => [s * p[0], ...p.slice(1)]);
export const deg = (x) => x * D2R;
export { THREE };
