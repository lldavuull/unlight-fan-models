// 頭：臉皮曲面。每一列（同一個 y）由量到的數字決定：半寬、中線深度、最寬處的深度、後緣深度、方圓程度。
import { head as H, hair, colors as K } from './shape.js';
import { THREE, D2R, V, cel, clamp, mix, pchip, smooth, spow, surf, table } from './lib.js';
const cap = hair?.cap && table(hair.cap.rows);
export const TOP = Math.max(H.jaw[0][0], cap ? hair.cap.rows[0][0] + 4 : -1e3), CHIN = H.jaw.at(-1)[0];
/** 頭頂和下巴的高度由 jaw 決定，其他幾條線的兩端自動拉到一樣高（眼睛附近不動）：改臉長時只要重描 jaw 和 profile */
const fitted = (rows) => { const a = rows[0][0], b = rows.at(-1)[0]; return rows.map(([y, v]) => [y > 20 ? 20 + ((y - 20) * (CHIN - 20)) / (b - 20) : y < -20 ? -20 + ((y + 20) * (TOP + 20)) / (a + 20) : y, v]); };
const f = (rows) => pchip(rows.map((r) => r[0]), rows.map((r) => r[1])), g = (rows) => f(fitted(rows));
/** 頭髮底下的頭皮一定要比髮套小：改了 hair.cap 也不會有頭皮穿出來。前面和兩側只管髮際線以上，後面管到後頸的髮際線 */
const nape = cap ? hair.cap.hem.at(-1)[1] : 0;
const tuck = (F, i) => (y) => { const v = F(y), [a, b] = i === 2 ? [nape - 15, nape] : [-60, -45]; if (!cap || y > b) return v; const c = cap[i](y), lim = i === 2 ? Math.max(v, c + 5) : Math.min(v, Math.max(1, c - 5)); return mix(lim, v, smooth(a, b, y)); };
const W = tuck(g(H.jaw), 0), PROFILE = tuck(g(H.profile), 1), PLANE = tuck(g(H.plane), 1), RIDGE = f(H.ridge), SIDE = g(H.side), BACK = tuck(g(H.back), 2), SQUARE = g(H.square), SOCK = f(H.socket.depth);
const socket = (x, y) => SOCK(Math.abs(x)) * smooth(H.socket.rows[0], H.socket.rows[1], y) * (1 - smooth(H.socket.rows[2], H.socket.rows[3], y));
/** 臉皮正面在 (x, y) 的深度 z */
export const skinZ = (x, y) => { const w = W(y), t = clamp(Math.abs(x) / w, 0, 1), p = SQUARE(y), s = SIDE(y), pl = PLANE(y), b = clamp(Math.abs(x) / RIDGE(y), 0, 1); return s + (pl - s) * (1 - t ** p) ** (1 / p) + (PROFILE(y) - pl) * (1 - b * b) ** 2 - socket(x, y); };
/** 頭側面在 (z, y) 的寬度 x（耳朵、鬢髮要貼著頭側時用） */
export const headX = (z, y) => { const w = W(y), s = SIDE(y); if (z < s) return w * Math.sqrt(Math.max(0, 1 - ((s - z) / (s - BACK(y))) ** 2)); const p = SQUARE(y); return w * Math.max(0, 1 - clamp((z - s) / (PLANE(y) - s), 0, 1) ** p) ** (1 / p); };
const headS = (u, v) => { const y = mix(TOP, CHIN, 1 - (1 - v) ** 1.25), a = u * 360 * D2R, s = Math.sin(a), c = Math.cos(a), w = W(y); if (c < 0) return [w * s, y, SIDE(y) + (SIDE(y) - BACK(y)) * c]; const x = w * spow(s, 2 / SQUARE(y)); return [x, y, skinZ(x, y)]; };
export const skinMat = cel(K.skin[0], K.skin[1], [16, 10, 12], { t1: -0.29, t2: -2, back: 0.3 }); // 臉幾乎全亮，只有下巴底會進暗面
/** 素體與露出來的手 */
export const bodyMat = cel(K.suit[0], K.suit[1], K.ink, { t1: 0.05, t2: -0.7 });
/** 皮膚的影子色：白髮型態改成紫色。m 材質、k 要換的顏色、lift 改色時整體加亮多少（影子面積變小） */
export const shadeMats = [{ m: skinMat, k: ['uS', 'uGs'], lift: 0.2 }, { m: bodyMat, k: ['uS', 'uGs'], lift: 0.8 }];
export const setSkinShade = (c) => shadeMats.forEach(({ m, k, lift }) => { k.forEach((q) => m.uniforms[q].value.set(...(c ?? K.skin[1]).map((v) => v / 255))); if (lift) m.uniforms.uLift.value = c ? lift : 0; });
surf({ name: 'head', S: headS, nu: 200, nv: 170, closed: true, mat: skinMat, line: 1.3, smoothN: 90, tipDown: 60 });
/** 臉皮上一點的位置與法線：五官都貼在這上面 */
export const skinAt = (x, y) => { const e = 1.2, n = V([x + e, y, skinZ(x + e, y)]).sub(V([x - e, y, skinZ(x - e, y)])).cross(V([x, y - e, skinZ(x, y - e)]).sub(V([x, y + e, skinZ(x, y + e)]))).normalize(); if (n.z < 0) n.negate(); return { p: [x, y, skinZ(x, y)], n }; };
/** 臉上的影子離皮膚多高：貼得很低，才不會蓋到眼白；鼻樑和臉側彎得急，那裡墊高一點 */
export const under = (x, y) => 0.06 + 0.3 * Math.exp(-((x / 9) ** 2)) + 0.22 * smooth(46, 64, Math.abs(x));
export const rows = { W, PROFILE, PLANE, SIDE, BACK, SQUARE };
