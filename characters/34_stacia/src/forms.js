// 三種型態，加上瀏海的左分、右分：每一組零件第一次用到才建，切走時只是藏起來。
import { colors as K, irises, styles } from './shape.js';
import { setIris } from './face.js';
import { buildFringe, buildHair } from './hair.js';
import { THREE, flat, root } from './lib.js';
import { rabbit } from './rabbit.js'; import { outfit } from './outfit.js'; import { dress } from './dress.js'; import { scissors } from './scissors.js';
import { cut, decal, outline } from './shape2d.js'; import { trunkAt } from './cloth.js'; import { headX, rows, setSkinShade, skinAt, under } from './skin.js';
/** 紅髮型態：上半張臉壓在陰影裡，邊界平平劃過眼睛、往兩側太陽穴略低。正面一片，兩側再各接一片到耳根 */
function shade() { const low = (x) => 4.4 + 7.4 * (x / 62) ** 2, mat = flat(K.skin[1], 0.4), Y = Array.from({ length: 48 }, (_, i) => -84 + (i * 106) / 47), edge = (y) => 0.84 * rows.W(y), range = (n, a, b) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const front = [...Y.map((y) => [-edge(y), y]), ...Y.slice().reverse().map((y) => [edge(y), y])]; decal(cut([[-90, -90], [90, -90], ...range(77, 80, -80).map((x) => [x, low(x)])], front), skinAt, { name: 'faceshade', mat, off: under, L: 2 });
  const zs = (y) => { const p = rows.SQUARE(y), s = rows.SIDE(y); return s + (rows.PLANE(y) - s) * (1 - 0.84 ** p) ** (1 / p); }, side = [...Y.map((y) => [-14, y]), ...Y.slice().reverse().map((y) => [zs(y) + 1.2, y])], drop = (z) => low(0.84 * rows.W(10)) + 0.14 * Math.max(0, 62 - z);
  for (const s of [1, -1]) { const q = (z, y) => new THREE.Vector3(s * headX(z, y), -y, z), at = (z, y) => { const n = q(z + 0.6, y).sub(q(z - 0.6, y)).cross(q(z, y - 0.6).sub(q(z, y + 0.6))).normalize(); if (n.x * s < 0) n.negate(); return { p: [s * headX(z, y), y, z], n }; };
    decal(cut([[-20, -90], [120, -90], ...range(40, 110, -20).map((z) => [z, drop(z)])], side), at, { name: 'faceshade', mat, off: 0.34, L: 2 }); } }
/** 白髮型態：下巴落在脖子上的紫影是斜切的，前面長、兩側短，側頸露出一塊亮的。[角度, 高度] */
function neckLit() { const k = 0.42, L = [[17, 104, 1], [34, 78], [52, 62], [74, 52], [100, 47], [128, 46, 1], [150, 60], [150, 104, 1]]; for (const s of [1, -1]) decal([outline({ area: L.map(([d, ...r]) => [s * d * k, ...r]) })], (x, y) => { const d = x / k, p = trunkAt(d, y), q = trunkAt(d, y, 3); return { p, n: new THREE.Vector3(q[0] - p[0], 0, q[2] - p[2]).normalize() }; }, { name: 'necklit', mat: flat(K.skin[0], 0.5), bind: 'body', off: 0.45, L: 2 }); }
const GROUPS = { hair_purple: () => buildHair('purple'), hair_red: () => { buildHair('red'); shade(); }, hair_white: () => { buildHair('white'); neckLit(); }, rabbit, outfit, scissors, dress };
/** 瀏海的開口在畫面哪一邊。官方圖兩邊都有，所以做成可以切換；右分是左分的鏡射，臉、衣服和後面的頭髮不變 */
export const PARTS = { 左分: { id: 'left', m: 1, from: 'L1、R1、P1（紫髮）、R3（白髮）' }, 右分: { id: 'right', m: -1, from: 'L2～L5（紫髮）、R4（白髮）' } };
/** 照官方圖描的表情，那張圖的開口在哪一邊；沒列到的表情不換邊 */
export const PART_OF = { 大笑: '左分', 注視: '左分', 微笑: '右分', 淺笑: '右分', 說話: '右分', 憂鬱: '右分' };
for (const f of ['purple', 'white']) for (const p of Object.values(PARTS)) GROUPS[`fringe_${f}_${p.id}`] = () => buildFringe(f, p.m);
export const FORMS = {
  紫髮兔耳: { id: 'purple', fringe: true, groups: ['hair_purple', 'rabbit', 'outfit'], face: '平靜' },
  紅髮戰鬥: { id: 'red', groups: ['hair_red', 'rabbit', 'outfit', 'scissors'], face: '狂笑', pose: '持剪', dim: [[190, 195, 200], 5] },
  白髮洋裝: { id: 'white', fringe: true, groups: ['hair_white', 'dress'], face: '注視' },
};
const made = {}; export let form = null, part = '左分';
/** 網址後面加 #red、#white 或型態名，就從那個型態開始；加 right 或「右分」換瀏海分邊；加 head 只做頭（量臉時開得快）。用逗號隔開，例如 #white,right */
const tags = typeof location === 'undefined' ? [] : decodeURIComponent(location.hash.slice(1)).split(/[,／]/), BODY = ['outfit', 'scissors', 'dress'];
export const headOnly = tags.includes('head'), startForm = Object.keys(FORMS).find((n) => tags.includes(n) || tags.includes(FORMS[n].id)) ?? Object.keys(FORMS)[0];
part = Object.keys(PARTS).find((p) => tags.includes(p) || tags.includes(PARTS[p].id)) ?? part;
/** 換型態和瀏海分邊，回傳這次新建的零件。分邊也可以直接寫在名稱後面：「白髮洋裝／右分」 */
export function setForm(full, side) { const [name, q] = full.split('／'), F = FORMS[name], fresh = []; if (!F) throw new Error('沒有這個型態：' + name);
  part = side ?? q ?? part; if (!PARTS[part]) throw new Error('沒有這種分邊：' + part); const groups = F.fringe ? [...F.groups, `fringe_${F.id}_${PARTS[part].id}`] : F.groups;
  for (const g of groups) if (!made[g] && !(headOnly && BODY.includes(g))) { const n = root.children.length; GROUPS[g](); made[g] = root.children.slice(n); fresh.push(...made[g]); }
  for (const g in made) made[g].forEach((m) => (m.visible = groups.includes(g))); setIris(irises[F.id], F.dim, F.id); setSkinShade(styles[F.id].colors.skinShade); form = name; return fresh; }
