// 手臂三段依序由 arms.js 呼叫；這裡是泡泡袖＋袖子，以及臂帶
import { surf, strap, ink, leaf, taper, profile, loft, tube, tubeS, solid, frame, T, normalAt, cel, flat, M, V, THREE, mix, clamp, smooth, pchip, catmull, D2R, GROUND, mirrorAt, root } from './lib.js';
import { buckle, onSurf } from './buckle.js'; import { decal, fillEven } from './decal.js'; import { fitArm, fitTrunk } from './fit.js'; import { torso } from './torso.js';
// 泡泡袖：一圈圈截面 [中心x, row, z, 半徑, 前後半徑, 傾角]，傾角由肩（朝外）轉到袖口（朝下），圈與圈不會互相交叉
// 外形照官方：上段斜直往外，六成高的地方最寬、帶一點角，再急收進臂帶；手臂細、袖口往外張開
const puff = catmull([[70, 369, -10, 15, 30, 74], [90, 361, -11, 30, 42, 60], [101, 378, -13, 39, 49, 44], [111, 400, -16, 46, 54.5, 29], [120, 424, -19, 51.5, 57.5, 18], [127, 442, -20, 50, 54, 13], [132, 457, -20.5, 40.5, 44.5, 13], [136, 470, -21, 27.2, 28.4, 13]]);
const arm = [[136, 470, -21, 27.0, 28.2], [146, 508, -23.5, 26.4, 27.4], [157, 542, -26, 26.8, 27.6], [166, 568, -27.5, 29.2, 29.6], [175, 594, -27.5, 34.8, 32.8], [184, 620, -27.5, 43.2, 37.6], [193.5, 645, -27.5, 51.5, 43.0]];
const coatShade = flat([78, 37, 108]), beltSeam = flat([74, 48, 70]);
// 泡泡袖皺褶：肩縫 N0 道、袖口 N1 道；谷線是尖的、鼓起的地方是圓的。ph 讓間距不平均
const N0 = 7, N1 = 8, ph0 = (u) => u * N0 + 0.3 * Math.sin(u * Math.PI * 4 + 1), ph1 = (u) => u * N1 + 0.35 * Math.sin(u * Math.PI * 6 + 0.4);
const inv = (f, k) => { let a = -0.5, b = 1.5; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; f(c) < k ? (a = c) : (b = c); } return (a + b) / 2; };
const long = (k, q) => 0.5 + 0.5 * Math.sin(k * 2.4 + q); // 每道皺褶長短不一
/** 一頭寬、一頭尖的墨色折影（尖端留一點寬度） */
const wedge = (at, P, w, ref, o = {}) => strap(at, P, (t) => w * Math.max(0.05, (1 - t) ** 0.85 * (o.soft ? smooth(-0.1, 0.3, t) * 1.3 : smooth(-0.25, 0.12, t))), { mat: M.ink, line: 0, thick: 0, off: 0.5, n: 26, nu: 4, ref, name: 'fold', ...o });
export function sleeve(s) {
  const pAt = (u, v) => { const c = puff(clamp(v, 0, 1)), f = c[5] * D2R, e = u * Math.PI * 2, a = Math.abs(Math.sin(Math.PI * ph0(u))) ** 0.8 - 0.6, b = Math.abs(Math.sin(Math.PI * ph1(u))) ** 0.8 - 0.6;
    const g = 1 + 0.085 * a * smooth(0.02, 0.16, v) * (1 - smooth(0.2, 0.56, v)) + 0.11 * b * smooth(0.56, 0.84, v) * (1 - 0.65 * smooth(0.88, 1, v)), r = c[3] * Math.cos(e) * g; return [s * (c[0] + r * Math.cos(f)), c[1] - r * Math.sin(f), c[2] + c[4] * Math.sin(e) * g]; };
  surf({ name: 'puff', mat: M.coat, nu: 90, nv: 42, closed: true, line: 1.2, S: pAt, bias: (u, v) => -0.8 * smooth(0.82, 0.95, v) });
  const pr = [s * 118, 415, -17];
  // 墨影：官方在下面四分之一是一大片鋸齒狀的黑，中間留幾道斜的紫色亮帶；上段加三階深紫褶影與少數粗短墨折
  const patch = (at, P, SU = 280, SV = 118, pr = [s * 118, 415, -17], mat = M.ink, off = 0.7) => { const c = [...P, P[0]].map(([a, b]) => [a * SU, b * SV]), D = c.slice(1).flatMap((q, i) => { const o = c[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 3)); return Array.from({ length: n }, (_, j) => [mix(o[0], q[0], j / n), mix(o[1], q[1], j / n)]); }), on = onSurf((x, y) => at(x / SU, y / SV), pr);
    decal([fillEven(D, 3)], on, { name: 'fold', mat, off, L: 4.5 }); };
  for (let k = 0; k < N1; k++) { const a = inv(ph1, k), w = inv(ph1, k + 1) - a, l = long(k, 0.6), g = (x, v) => [a + x * w, v]; // 每兩道褶之間一片：一側高、一側低
    patch(pAt, [g(0.08, 0.99), g(0.05, 0.84), g(0.02, mix(0.72, 0.66, l)), g(0.1, mix(0.665, 0.6, l)), g(0.3, mix(0.7, 0.65, l)), g(0.52, mix(0.735, 0.67, l)), g(0.66, mix(0.77, 0.72, l)), g(0.8, mix(0.76, 0.73, l)), g(0.84, 0.83), g(0.94, 0.99)]);
    // 鋸齒黑影上方銜接一層深紫中間影，讓泡泡袖褶皺更立體
    wedge(pAt, [[a + 0.14 * w, mix(0.66, 0.60, l)], [a + 0.18 * w, mix(0.55, 0.48, l)], [a + 0.22 * w, mix(0.45, 0.36, l)]], mix(6, 10, l), pr, { mat: coatShade, soft: 1, off: 0.48 }); }
  for (let k = 0; k < N0; k++) { const u = inv(ph0, k), l = long(k, 2);
    wedge(pAt, [[u + 0.012, 0.1], [u + 0.018, mix(0.22, 0.30, l)], [u + 0.026, mix(0.36, 0.54, l)]], mix(9, 15, l), pr, { mat: coatShade, soft: 1, off: 0.52 });
    wedge(pAt, [[u, 0.1], [u + 0.006, mix(0.2, 0.26, l)], [u + 0.014, mix(0.32, 0.5, l)]], mix(7, 13, l), pr, { soft: 1, off: 1 }); }
  // 背面的袖襱接縫（官方背面畫得很清楚）：泡泡袖和衣身相交的那條線。兩者各自定型之後才會交在那裡，所以先套定型再解
  { const F = (u, v) => { const p = fitArm(...pAt(u, v)), [x0, hw, zf, zb, k] = torso.f.map((f) => f(p[1])); return Math.abs((p[0] / fitTrunk(p[1]) - x0) / hw) ** k + Math.abs((p[2] - (zf + zb) / 2) / ((zf - zb) / 2)) ** k - 1; }, P = [];
    for (let i = 0; i <= 28; i++) { const v = mix(0.16, 0.86, i / 28); let a = 0.5, b = 0.95; if (F(a, v) > 0 || F(b, v) < 0) continue; for (let j = 0; j < 30; j++) { const c = (a + b) / 2; F(c, v) < 0 ? (a = c) : (b = c); } P.push([b + 0.004, v]); }
    if (P.length > 6) strap(pAt, P, (t) => 1.9 * Math.min(1, 0.2 + 6 * t, 0.2 + 6 * (1 - t)), { mat: M.ink, line: 0, thick: 0, off: 0.7, n: 60, ref: pr, name: 'fold' }); }
  // 袖口 V 形開衩在外側偏前
  const aS = tubeS(arm);
  const sH = (u) => { const d = Math.abs((((u - 0.10) * 360 + 540) % 360) - 180); return 1 - 0.27 * Math.max(0, 1 - d / 22); };
  surf({ name: 'sleeve', mat: M.coat, nu: 72, nv: 48, closed: true, thick: 2, line: 1.2, S: (u, v) => { const p = aS(u, v * sH(u)); return [p[0] * s, p[1], p[2]]; } });
  const aAt = (a, b) => { const p = aS(a, b); return [p[0] * s, p[1], p[2]]; }, ar = [s * 160, 560, -27];
  // 袖管下緣 V 形開衩滾邊壓線（沿袖口往上 5% 的細緻車縫）＋臂帶緊貼下緣的細投影
  { const hem = Array.from({ length: 73 }, (_, i) => [i / 72, sH(i / 72) * 0.945]);
    strap(aAt, hem, 1.35, { mat: coatShade, line: 0, thick: 0, off: 0.45, n: 72, nu: 2, ref: ar, name: 'fold' });
    const bandSh = Array.from({ length: 49 }, (_, i) => [i / 48, 0.116]);
    strap(aAt, bandSh, 3.2, { mat: M.ink, line: 0, thick: 0, off: 0.55, n: 48, nu: 2, ref: ar, name: 'fold' }); }
  // 墨影：臂帶下方內側的長楔、手肘的斜折、手肘到袖口沿內側加寬的一長條，並補三階深紫過渡影
  for (const [P, w] of [
    [[[0.36, 0.08], [0.375, 0.2], [0.4, 0.36]], 13], [[[0.17, 0.08], [0.18, 0.15], [0.185, 0.22]], 6], [[[0.86, 0.08], [0.85, 0.2], [0.82, 0.3]], 8], [[[0.64, 0.08], [0.65, 0.2], [0.67, 0.32]], 11],
    [[[0.03, 0.55], [0.1, 0.51], [0.2, 0.46]], 10], [[[0.44, 0.44], [0.36, 0.48], [0.27, 0.53]], 10], [[[0.06, 0.45], [0.11, 0.425], [0.16, 0.4]], 5], [[[0.53, 0.42], [0.63, 0.45], [0.76, 0.52]], 11], [[[0.53, 0.5], [0.61, 0.54], [0.68, 0.61]], 8],
    [[[0.24, 0.58], [0.22, 0.72], [0.19, 0.84]], 5.5], [[[0.92, 0.56], [0.94, 0.70], [0.95, 0.83]], 6],
    ]) wedge(aAt, P, w, ar);
  for (const [P, w] of [
    [[[0.39, 0.12], [0.41, 0.25], [0.44, 0.42]], 16], [[[0.67, 0.12], [0.69, 0.24], [0.71, 0.38]], 14],
    [[[0.05, 0.59], [0.13, 0.54], [0.23, 0.49]], 12], [[[0.46, 0.48], [0.38, 0.52], [0.29, 0.57]], 11],
    ]) wedge(aAt, P, w, ar, { mat: coatShade, off: 0.38 });
  for (const P of [[[0.385, 0.985], [0.475, 0.985], [0.452, 0.8], [0.432, 0.64], [0.4, 0.48], [0.403, 0.64], [0.396, 0.8]], [[0.575, 0.985], [0.64, 0.985], [0.622, 0.82], [0.575, 0.6], [0.592, 0.82]], [[0.775, 0.985], [0.83, 0.985], [0.805, 0.86], [0.75, 0.7], [0.778, 0.86]]]) patch(aAt, P, 200, 190, ar);
}
export function armBand(s) {
  // 臂帶：扣環沿著帶子的弧面＋上下皮革壓線＋扣環旁穿帶環、帶尾與細扣孔（參考多妮妲近照）
  const bS = tubeS([[135.5, 465, -21, 28.8, 30.0], [145.5, 500, -23, 28.0, 29.2]]), B = (u, v) => { const p = bS(u, v); return [p[0] * s, p[1], p[2]]; };
  surf({ name: 'armbelt', mat: M.belt, nu: 72, nv: 6, closed: true, thick: 2.4, line: 1.1, S: (u, v) => B(u, mix(0.12, 0.88, v)) });
  const c = [s * 140.5, 482, -22], u0 = Math.abs(bS(0, 0.5)[0]) > Math.abs(bS(0.5, 0.5)[0]) ? 0 : 0.5, on = onSurf((x, y) => B(u0 + (s * x) / 176, 0.5 - y / 36), c);
  const up = (d) => (x, y) => { const q = on(x, y); return { p: [q.p[0] + q.n.x * d, q.p[1] - q.n.y * d, q.p[2] + q.n.z * d], n: q.n }; };
  // 臂帶上下滾邊壓線
  for (const v0 of [0.22, 0.78]) strap(B, Array.from({ length: 49 }, (_, i) => [i / 48, v0]), 1.1, { mat: beltSeam, line: 0, thick: 0, off: 0.35, n: 48, nu: 2, ref: c, name: 'fold' });
  // 帶尾壓層＋皮帶小定環＋三顆扣孔
  surf({ name: 'strapend', mat: M.belt, nu: 16, nv: 6, thick: 1.4, line: 0.9, ref: c, S: (u, v) => { const x = mix(10, 44, u), taperH = 10.5 * Math.min(1, (0.18 + (1 - u) * 5.2) ** 0.75); return up(1.6)(x, (v - 0.5) * 2 * taperH).p; } });
  surf({ name: 'loop', mat: M.belt, nu: 4, nv: 8, thick: 2.0, line: 0.9, ref: c, S: (u, v) => up(2.7)(mix(19, 24.5, u), mix(-13.8, 13.8, v)).p });
  for (const hx of [29, 35.5]) {
    surf({ name: 'hole', mat: M.ink, nu: 10, nv: 2, closed: true, line: 0, ref: c, S: (u, v) => { const a = u * Math.PI * 2, q = mix(0.05, 1, v); return up(1.95)(hx + Math.cos(a) * 1.4 * q, Math.sin(a) * 1.4 * q).p; } });
  }
  buckle(on(0, 0).p, on(0, 0).n, 27, 32, [0, 1, 0], { t: 4.8, on: up(0.4) });
}
