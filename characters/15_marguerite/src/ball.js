// 隨行球：立繪和技能「月光」裡浮在身邊的黃褐色機械球。兩顆綠眼睛、額頭和兩側的白色圓孔、上蓋的接縫、下巴的黑色鏡頭。
// 圖案用「以某個方向為中心的平面座標」描（單位同模型），貼到球面上才不會歪；正前方＝兩眼中間。
import { colors as K } from './shape.js';
import { D2R, THREE, cel, flat, mix, root, smooth, surf } from './lib.js';
import { ellipse, sheet } from './shape2d.js';
export const HOME = [-236, 72, 46], R = 66;
const first = root.children.length, mat = { shell: cel([184, 168, 118], [140, 124, 78], K.ink, { t1: 0.02, t2: -2, back: 0.3 }), ...Object.fromEntries(Object.entries({ ink: K.ink, white: [226, 219, 205], green: [47, 203, 56], dark: [18, 96, 30], pale: [161, 246, 164], brass: [176, 160, 110], gloss: [222, 207, 163] }).map(([k, c]) => [k, flat(c, 2)])) };
const dirOf = (az, el) => new THREE.Vector3(Math.sin(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R), Math.cos(az * D2R) * Math.cos(el * D2R)), at = (d, r) => ({ p: [HOME[0] + d.x * r, HOME[1] - d.y * r, HOME[2] + d.z * r], n: d.clone() });
surf({ name: 'ball', mat: mat.shell, bind: 'ball', nu: 56, nv: 32, closed: true, line: 1.5, ref: HOME, S: (u, v) => at(dirOf(u * 360, mix(90, -90, v)), R).p });
/** 以方向 (az, el) 為中心的平面 (x 右, y 下) -> 球面；dome：中央鼓起多少、多大範圍 */
const on = (az, el, dome = 0, size = 18) => { const n = dirOf(az, el), X = dirOf(az + 90, 0), Y = new THREE.Vector3().crossVectors(X, n).negate(); return (x, y) => { const r = Math.hypot(x, y), a = r / R, d = n.clone().multiplyScalar(Math.cos(a)); if (r > 1e-6) d.addScaledVector(X, (x / r) * Math.sin(a)).addScaledVector(Y, (-y / r) * Math.sin(a)); return at(d, R + dome * (1 - smooth(0, size, r))); }; };
const around = (az, el) => at(dirOf(az, el), R); let layer = 0;
const put = (f, k, shapes, L = 5) => sheet(shapes, f, { name: 'ballprint', bind: 'ball', mat: mat[k], off: 0.35 + 0.16 * (layer++ % 8), L });
const arc = (x, y, r, a, b, w, n = 16) => ({ stroke: Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n) * D2R; return [x + r * Math.cos(t), y + r * Math.sin(t), w * (i === 0 || i === n ? 0.3 : 1)]; }) });
// 上蓋、底盤的接縫（直接用經緯度）
const ringAt = (el, w, wob = 0) => ({ stroke: Array.from({ length: 49 }, (_, i) => [i * 7.5, el + wob * Math.sin(i * 0.9), w]) });
put(around, 'ink', [ringAt(37, 1.3, 0.4), ringAt(-66, 1.2)], 8); layer = 0;
// 眼睛：往右上偏的黑影、綠色鏡片、圈、瞳孔、反光
for (const s of [1, -1]) { const f = on(s * 46, -9, 2.6, 21); layer = 0;
  put(f, 'ink', [ellipse(s * 2.4, -2.6, 20.6, 20.6, 40)]); put(f, 'brass', [{ area: [[s * 20, 2, 1], [s * 17, 13], [s * 6, 20.4], [-s * 6, 19.4, 1], [s * 6, 17.6], [s * 15, 10]] }]); put(f, 'green', [ellipse(0, 0, 16.6, 17, 40)]);
  put(f, 'dark', [{ area: [[-10.4, 6, 1], [0, 8.4], [10.4, 6, 1], [7, 13], [0, 15], [-7, 13]] }]); put(f, 'ink', [arc(0, 0.6, 11.4, -36, 210, 1.3), ellipse(0, 0.6, 3.6, 3.8, 24)]); put(f, 'pale', [ellipse(6.4, -2.4, 5.4, 5.8, 24)]); }
// 白色圓孔：額頭、兩側、背後
for (const [az, el] of [[0, 17], [92, 18], [-92, 18], [180, 17]]) { const f = on(az, el); layer = 0; put(f, 'ink', [ellipse(0, 0, 9.8, 9.8, 32)]); put(f, 'white', [ellipse(0, 0, 6, 6, 24)]); }
// 下巴：黑色面板、鏡頭
{ const f = on(0, -40); layer = 0; put(f, 'ink', [{ area: [[-24, -15, 1], [-10, -20], [8, -20], [24, -14, 1], [29, 2], [25, 19, 1], [10, 24], [-10, 24], [-25, 19, 1], [-29, 2]] }]); put(f, 'white', [arc(0, 6, 6.6, 0, 360, 1.5, 24)]); put(f, 'brass', [arc(0, 6, 11.4, 30, 150, 2)]); }
// 背面的下方：散熱孔
{ const f = on(180, -36); layer = 0; put(f, 'ink', [-12, -4, 4, 12].map((x) => ({ stroke: [[x, -9, 2.6], [x, 9, 2.6]] }))); }
// 上蓋邊的小孔、刮痕、頭頂的光澤
for (const [az, r] of [[58, 5], [-64, 5], [140, 4.4], [-148, 4.4]]) { const f = on(az, 40); layer = 0; put(f, 'ink', [ellipse(0, 0, r * 1.35, r, 20)]); put(f, 'brass', [ellipse(r * 0.4, r * 0.1, r * 0.42, r * 0.5, 12)]); }
layer = 0; put(on(-34, 22), 'ink', [arc(0, 0, 5.4, 170, 330, 1.2), arc(8, 9, 2.6, 200, 470, 0.9)]); put(on(24, 16), 'ink', [{ stroke: [[-4, -10, 0.8], [-2, -3, 1], [4, -1, 1], [7, 6, 0.3]] }]); put(on(38, -50), 'ink', [arc(0, 0, 6, 190, 350, 1.3)]); put(on(-38, -50), 'ink', [arc(0, 0, 6, 190, 350, 1.3)]); put(on(22, 56), 'ink', [{ stroke: [[-16, 5, 0.3], [-8, 2, 1], [-4, -4, 1], [5, -5, 0.9], [14, -9, 0.2]] }]);
put(on(10, 36), 'gloss', [ellipse(0, 0, 10.4, 9.6, 28)]);
export const parts = root.children.slice(first);
/** 開關配件 */
export const showBall = (v) => parts.forEach((m) => (m.visible = v));
