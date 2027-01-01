import { surf, strap, ink, leaf, taper, profile, loft, tube, tubeS, solid, frame, T, normalAt, cel, flat, M, V, THREE, mix, clamp, smooth, pchip, catmull, D2R, GROUND, mirrorAt, root, tone, lit, shadeArc, LIGHT, FAST } from './lib.js';
import { pep } from './waist.js'; import { cover, dots, ribbon } from './cover.js'; import { nets, place, rod, smin, len3 } from './nets.js';
import { sk, innF, outF, flare, sideA, sideB, backE, skAt, wrinkle, warp, PLEATS, PANEL, laceUp } from './skirtform.js'; import { FRILL } from './frill.js';
const black = Object.assign(M.ink.clone(), { polygonOffset: false }); // 不往前推的黑：用在會被別層布蓋住的地方，遠看才不會透到前面變成小黑點
const coatShade = flat([78, 37, 108]), skirtShade = flat([108, 70, 146]), beltSeam = flat([74, 48, 70]), metalShine = flat([232, 232, 240]), lace2 = cel([222, 219, 232], [182, 175, 200], [18, 14, 24], { t1: 0.02, t2: -0.62 });
// 尖褶：從 (t0,r0) 寬頭收到 (t1,r1) 尖端；w 為寬頭寬度（角度），bow 為彎度
const dart = (at, [t0, r0, t1, r1, w, bow = 0], o = {}) => cover(at, (u, v) => [mix(t0, t1, v) + bow * Math.sin(Math.PI * v) + (u - 0.5) * (w * (1 - v) ** 1.25 * (o.lens ? Math.sin((Math.PI / 2) * clamp(v * o.lens * 0.7, 0, 1)) ** 0.8 : 1) + (o.tip ?? 0.05)), mix(r0, r1, v)], { nu: 3, nv: 30, off: 1.1, ...o });
// 裙子一圈的明暗：她左後方那一段是背光面，界線往下略往後斜
const BACK = shadeArc((v) => 94 + 6 * v, (v) => 216 + 6 * v);
// ---------- 腰擺 ----------
// 正面：正中一道倒 V 開口，兩側收成尖角，再直直往腰側上升（官方每張都是尖角、直線邊）。背面照多妮妲：下緣幾乎平直，正中只有一個小缺口，底下就是皮帶
const hemB = (q) => (q < 4 ? mix(656, 675.5, q / 4) : mix(675.5, 668, smooth(20, 100, pep.at(q, 676)[0])));
const hemP = (t) => { const x = (a) => pep.at(a, 690)[0], k = x(t), c = x(12); return t > 90 ? hemB(180 - t) : t > 50 ? 668 : k < c ? mix(666, 706, k / c) : mix(706, 668, (k - c) / (x(50) - c)); };
const fold = (t) => (t > 180 ? 360 - t : t);
loft(pep, { name: 'peplum', mat: M.coat, nu: 180, nv: 14, r1: (t) => hemP(fold(t)), thick: 2.5, off: 2, bias: tone(shadeArc((v) => 80 + 5 * v, (v) => 216 + 6 * v), 0.28) });
// 腰擺下緣內縮車縫線
loft(pep, { name: 'fold', mat: coatShade, nu: 180, nv: 1, r0: (t) => hemP(fold(t)) - 5.2, r1: (t) => hemP(fold(t)) - 3.6, off: 2.38, line: 0 });
for (const s of [1, -1]) { const at = mirrorAt(pep.at, s), P = (a, o = {}) => dart(at, a, { off: 2.7, nu: 4, tip: 0.1, ...o }), sh = { mat: coatShade, off: 2.4, name: 'fold' }; // 褶影從腰帶底下出來，不蓋到腰帶、也不超出下緣；正面留白，墨影集中在腰側（照官方）
  P([62, 626, 60, 658, 26, 0], sh); P([69, 626, 66, 664, 22, 1]);
  P([128, 626, 131, 663, 8, 1.2]); P([111, 626, 112, 656, 5, 0.6]); }
strap(pep.at, [[180, 625], [180, 640], [180, 655]], 1, { mat: M.ink, off: 2.8, thick: 0, line: 0, name: 'ink' }); strap(pep.at, [[0, 632], [0, 648], [0, 664]], 5.5, { mat: M.metal, off: 3.5, thick: 1.5, line: 1, name: 'zip' });
// ---------- 內裙（底形、裙片的邊、每一道立體褶的位置都在 skirtform.js）----------
const EDGE = 0.2, soften = (f) => (u, v) => clamp(f(u, v), -EDGE, EDGE); // 亮面只留一點餘裕：褶的背光側才會自己進到暗部
/** 明暗的大界線照不含褶的底面定，褶的起伏再自己受光：ang(u, v) 是真正的角度 */
const onBase = (want, t1, ang, rowOf) => { const z = tone(want, t1), base = (t, r) => { const n = normalAt(sk.at, t, Math.min(r, 1010)); return n.x * Math.sin(t * D2R) + n.z * Math.cos(t * D2R) < 0 ? n.negate() : n; };
  return lit((u, v, n, inner) => { const t = ang(u, v); return z((((t / 360) % 1) + 1) % 1, v, inner ? n : base(t, rowOf(u, v)), inner); }); };
{ const W = warp(PLEATS); // 褶谷附近的面加密
  surf({ name: 'skirt', mat: M.skirt, nu: 760, nv: 44, closed: true, thick: 2.5, line: 1.5, S: (u, v) => skAt(W(u), mix(640, 892, v)), uv: (u, v) => [W(u) / 360, 1 - v], bias: onBase(soften(BACK), 0.2, (u) => W(u), (u, v) => mix(640, 892, v)) }); }
for (const s of [1, -1]) { const at = (t, r, o) => skAt(s * t, r, o); /* 裙面的起伏左右不對稱，要取真正的那一側 */ // 裙褶墨影：下緣往上收、上緣往下收的尖褶，旁邊帶一片淡影
  for (const d of [[9, 917, 13, 812, 3.2, -1], [20, 917, 18, 868, 4.4, 0.6], [-14, 917, -12, 838, 2.6, 0.5], [58, 917, 60, 850, 2.6, 0.8], [76, 917, 79, 800, 3.4, -1], [92, 917, 90, 872, 4, 0.5], [106, 917, 101, 815, 3, 1], [121, 917, 118, 862, 3.8, 0], [157, 917, 160, 850, 3, 0.8], [170, 917, 167, 800, 3.2, -0.8]]) {
    dart(at, [d[0] + d[4] * 0.8, 917, d[2] + 0.6, d[3] + 22, d[4] * 1.1, d[5]], { mat: skirtShade, off: 0.5, name: 'fold' }); dart(at, d); }
  { const peak = [[41, 860], [52, 826], [61, 852], [70, 818], [82, 860], [95, 830], [104, 856], [117, 822], [130, 850]], low = (t) => { let i = 0; while (i < peak.length - 2 && t > peak[i + 1][0]) i++; const [a, b] = [peak[i], peak[i + 1]], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), base = 806 + 5 * Math.sin(t * 0.13); return Math.max(mix(a[1], base, clamp(k * 1.7, 0, 1) ** 0.42), mix(b[1], base, clamp((1 - k) * 1.7, 0, 1) ** 0.42)); };
    cover(at, (u, v) => { const t = mix(44, 126, u); return [t, mix(672, low(t), v)]; }, { nu: 164, nv: 30, off: 0.9 }).userData.deep = ['.06', '.28', '.9']; } // 前後片之間從腰就開縫，裡面照不到光；下緣順著裙褶收成長短不一的尖。deep：精緻渲染時只把下緣暈開（fine.js）
  cover(at, (u, v) => { const r = mix(690, 853, v), e = innF(r), k = 0.93 - 0.93 * (1 - smooth(752, 836, r)) ** 2.2; return [mix(e * k, e + 1.6, u), r]; }, { nu: 4, nv: 60, off: 0.8 }); // 外裙片落在內裙上的影子：交叉處以上整片黑，往下收成貼著邊的一道
  cover(at, (u, v) => { const t = mix(136, 163, u), k = (t - 136) / 27, z = Math.abs(((k * 4 + 0.35) % 1) * 2 - 1); return [t, mix(690, 786 + [22, 8, 30, 12, 20][Math.floor(k * 4 + 0.35)] * (1 - z) ** 1.5 + 10 * Math.sin(k * 3), v)]; }, { nu: 60, nv: 16, off: 0.8 }).userData.deep = ['.06', '.28', '.9']; } // 側片與後片之間的縫也照不到光
cover(skAt, (u, v) => [-3.6 + 0.5 * Math.sin(5 * v) + (u - 0.5) * (0.5 + 1.1 * Math.abs(Math.sin(5.2 * v + 0.5))), mix(760, 853, v)], { nu: 3, nv: 40, off: 0.9 }); // 正中一道長褶
// 蕾絲帶：兩道扇形邊（有穿孔與細褶）夾一條橫稜織帶；跟著裙面的褶一起折。扇形的每一瓣都鼓起來，瓣與瓣之間收進去
const NL = 132, sc = (t) => Math.abs(Math.sin(t * D2R * NL / 2)), lift2 = (t, r, o = 0) => skAt(t, r, o + laceUp(t, r) + 1.5 * (sc(t) - 0.6) * (1 - smooth(853, 858, r) * (1 - smooth(876, 881, r)))); // 下緣的扇形搭在荷葉邊的收褶上
loft({ at: lift2, r0: 0, r1: 1 }, { name: 'lace', mat: M.white, nu: 1584, nv: 12, r0: (t) => 853 - 4.5 * sc(t) ** 0.7, r1: (t) => 881 + 4.5 * sc(t) ** 0.7, off: 3.6, thick: 1.6, line: 1 });
loft({ at: skAt, r0: 858.5, r1: 875.5 }, { name: 'lace', mat: lace2, nu: 1200, nv: 4, off: 5.2, thick: 1.6, line: 0.9 });
for (const r of [862.5, 871.5]) loft({ at: skAt, r0: r - 0.5, r1: r + 0.5 }, { name: 'ink', mat: M.ink, nu: 1200, nv: 1, off: 5.6, line: 0 });
{ const K = [], M2 = []; for (let i = 0; i < NL; i++) { const e = (i * 360) / NL; K.push([e, 854.6, 0.12, 2.6], [e, 879.6, 0.12, 2.6]); for (const m of [-0.25, 0.25]) M2.push([e + ((m + 0.5) * 360) / NL, 867, 0.26, 1.5]); } // 兩道荷葉邊的收褶線，中間是一排淡色織紋
  const on = (at, d) => (t, r, o = 0) => at(t, r, o + d); dots(on(lift2, 3.6), K, { off: 0.6, n: 4, mat: black }); dots(on(skAt, 5.2), M2, { off: 0.6, n: 4, mat: M.whiteShade, name: 'lacehole' }); } // 先跟蕾絲往同一個方向抬起再貼上去：直接沿法線推 5 px 的話，褶谷裡的會擠在一起
// 荷葉邊：真的布。形狀是布料模擬算出來的（tools/cloth/frill.py → frill.js）：一圈約 40 道褶，裙面每一道長褶都接到荷葉邊的谷
const cloth = ({ nu, nv, d }) => { const a = new Int16Array(Uint8Array.from(atob(d), (c) => c.charCodeAt(0)).buffer), W = [0, 0, 0, 0], X = [0, 0, 0, 0], cub = (w, t) => { const p = t * t, q = p * t; w[0] = -0.5 * t + p - 0.5 * q; w[1] = 1 - 2.5 * p + 1.5 * q; w[2] = 0.5 * t + 2 * p - 1.5 * q; w[3] = -0.5 * p + 0.5 * q; };
  const S = (u, v) => { const x = (((u % 1) + 1) % 1) * nu, y = clamp(v, 0, 1) * nv, i = Math.floor(x), j = Math.min(nv - 1, Math.floor(y)); cub(X, x - i); cub(W, y - j); let p = 0, q = 0, r = 0;
    for (let b = 0; b < 4; b++) { const J = j + b - 1, e = J < 0 ? 0 : J > nv ? nv : J, g = J < 0 ? 1 : J > nv ? -1 : 0; for (let c = 0; c < 4; c++) { const I = (i + c - 1 + nu) % nu, w = W[b] * X[c], k = (e * nu + I) * 3; let l = a[k], m = a[k + 1], n = a[k + 2]; if (g) { const f = ((e + g) * nu + I) * 3; l = 2 * l - a[f]; m = 2 * m - a[f + 1]; n = 2 * n - a[f + 2]; } p += w * l; q += w * m; r += w * n; } } return [p * 0.02, 940 + q * 0.02, r * 0.02]; };
  const e = 0.35 / nu, N = (u, v) => { const g = 0.2 / nv, A = S(u - e, v), B = S(u + e, v), C = S(u, v - g), D = S(u, v + g), x = [B[0] - A[0], A[1] - B[1], B[2] - A[2]], y = [D[0] - C[0], C[1] - D[1], D[2] - C[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1; return n.map((c) => -c / l); };
  return { nu, nv, S, /** 離布面 o 的點（角度換成布上的位置 0～360） */ at: (deg, v, o = 0) => { const p = S(deg / 360, v); if (!o) return p; const n = N(deg / 360, v); return [p[0] + n[0] * o, p[1] - n[1] * o, p[2] + n[2] * o]; } }; };
const angOf = (p) => { const [, w, f, b, k] = sk.f.map((g) => g(Math.min(p[1], 1012))); const Z = (f + b) / 2, s = p[0] / w, c = (p[2] - Z) / ((f - b) / 2); return Math.atan2(Math.sign(s) * Math.abs(s) ** (k / 2), Math.sign(c) * Math.abs(c) ** (k / 2)) / D2R; };
function frill(data, { name, mat, t1, nv, want, line }) {
  const F = cloth(data), { S } = F, nu = Math.round(F.nu * (FAST ? 0.36 : LIGHT ? 0.55 : 1)), nvS = Math.round(nv * (FAST ? 0.42 : LIGHT ? 0.6 : 1)), A = new Float32Array((nu + 1) * (nvS + 1)), O = new Float32Array(A.length), NA = 720, G = new Float32Array(NA * (nvS + 1)).fill(-99); // 每一點離底形多遠，和同一高度附近最外面的布比：差愈多，表示愈陷在褶谷裡
  for (let j = 0; j <= nvS; j++) for (let i = 0; i <= nu; i++) { const p = S(i / nu, j / nvS), k = j * (nu + 1) + i, t = angOf(p), q = sk.at(t, Math.min(p[1], 1012)), o = Math.hypot(p[0], p[2]) - Math.hypot(q[0], q[2]); A[k] = t; O[k] = o; const g = j * NA + (((Math.round(t * 2) % NA) + NA) % NA); G[g] = Math.max(G[g], o); }
  const deep = new Float32Array(A.length); for (let j = 0; j <= nvS; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, g = Math.round(A[k] * 2); let m = 0; for (const d of [-9, -6, -3, 0, 3, 6, 9]) m = Math.max(m, G[j * NA + ((((g + d) % NA) + NA) % NA)] - Math.abs(d) * 0.5); deep[k] = smooth(5, 13, m - O[k]); }
  for (let q = 0; q < (FAST ? 4 : LIGHT ? 6 : 10); q++) { const a = deep.slice(); for (let j = 0; j <= nvS; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, W = nu + 1; deep[k] = (2 * a[k] + a[i ? k - 1 : k + nu - 1] + a[i < nu ? k + 1 : k - nu + 1] + a[j ? k - W : k] + a[j < nvS ? k + W : k]) / 6; } }
  const ix = (u, v) => Math.round(v * nvS) * (nu + 1) + Math.round(u * nu), z = onBase(soften(BACK), t1, (u, v) => A[ix(u, v)], (u, v) => S(u, v)[1]);
  surf({ name, mat, nu, nv: nvS, exact: true, closed: true, thick: 1.6, line, S, bias: lit((u, v, n, inner) => z(u, v, n, inner) - (inner ? 0 : want * deep[ix(u, v)])) }); return F.at; }
const hem1 = frill(FRILL[0], { name: 'ruffle1', mat: M.skirt, t1: 0.2, nv: 26, want: 1.25, line: 1.2 });
const hem2 = frill(FRILL[1], { name: 'ruffle2', mat: M.white, t1: 0.02, nv: 18, want: 0.9, line: 1.2 });
{ const H = []; for (let i = 0; i < 190; i++) H.push([((i + 0.5) * 360) / 190, 0.94, 0.11, 0.018]); dots(hem2, H, { off: 0.6, n: 6, mat: M.whiteShade, name: 'lacehole' }); }
// ---------- 裙底：完整淡紫襯裙內面一路延伸到腰際（移除遮擋的黑蓋），可從下方看清裙底與完整燈籠褲，並隨光線仰角與底部補光亮起 ----------
const petti = cel([210, 202, 220], [176, 166, 192], [110, 98, 126], { t1: -0.08, t2: -0.88, grad: [[176, 166, 192], [146, 136, 164], 978, 700] });
const pettiFold = cel([160, 148, 178], [130, 118, 148], [88, 78, 104], { t1: -0.08, t2: -0.88 });
const inAt = (t, r, o = 0) => sk.at(t, r, -14.4 - o), CEIL = 684; // 延伸至腰際，不再在 846 列用黑蓋封死
{
  loft({ at: (t, r, o) => sk.at(t, r, o - 13), r0: CEIL, r1: 977 }, { name: 'petticoat', mat: petti, nu: 240, nv: 20, thick: 1.4, line: 1, bias: 0.24 });
  const F = 18, at = (i) => ((i + 0.28 * Math.sin(i * 2.4)) * 360) / F, H = (i) => [44, 72, 34, 58, 80, 38, 52][((i % F) + F) % 7]; // 襯裙內面細褶（淡紫影＋細墨線，不再整塊塗黑）
  const D = (a, o = {}) => dart(inAt, a, { mat: pettiFold, name: 'petticoat', off: 0.55, nu: 3, nv: 24, ...o });
  const DL = (a, o = {}) => dart(inAt, a, { mat: black, name: 'petticoat', off: 0.72, nu: 2, nv: 22, ...o });
  for (let i = 0; i < F; i++) {
    const t = at(i), b = 1.2 * Math.sin(i * 3.1), r0 = 720 + (i % 4) * 28, r1 = Math.min(972, r0 + 130 + H(i));
    D([t, r0, t + b, r1, 4.2 + (i % 3) * 0.9, b * 0.4]);
    DL([t, r0 + 14, t + b * 0.9, Math.min(968, r1 - 12), 1.35 + (i % 2) * 0.35, b * 0.35], { lens: 4 });
    if (i % 2) DL([t + 9.5, 976, t + 9.5 - b * 0.5, 938 - (i % 4) * 8, 1.4, 0.2]);
  }
  const N = 58, inner = (t, v, o = 0) => hem2(t, v, -2.1 - o), z = (r) => (r - 946) / 59; // 接縫底下的細褶
  for (let i = 0; i < N; i++) { const t = ((i + 0.35 * Math.sin(i * 1.7)) * 360) / N; dart(inner, [t, z(961), t + 0.5 * Math.sin(i * 2.3), z(983 + 6 * Math.abs(Math.sin(i * 1.3))), 1.5 + 0.5 * Math.sin(i * 2.9)], { mat: black, off: 0.5, nu: 2, nv: 10 }); }
  // 僅在腰際最頂端（684 列）緊貼燈籠褲腰身收口，避免往上透出空洞
  surf({ name: 'petticoat', mat: petti, nu: 96, nv: 4, closed: true, line: 0, bias: 0.15, S: (u, v) => { const p = sk.at(u * 360, CEIL + 2, -13), k = mix(1, 0.72, v); return [p[0] * k, CEIL + 2 - 4 * v, (p[2] + 4) * k - 4]; } }); }
// ---------- 外裙五片尖擺：前 2、側 2、後 1 ----------
const panOff = (t, r) => flare(r) + wrinkle(clamp((Math.abs(t) - innF(r)) / (outF(r) - innF(r)), 0, 1), r, 2.4, 0.12);
const pan = (t, r, o = 0) => sk.at(t, r, o + panOff(t, r));
export const tips = [];
/** 一片裙尾：kind 是 front／side／back（邊的角度、立體褶都在 skirtform.js 的 PANEL）；want 明暗。回傳 U(0～1, 列, 離面) */
function tail(kind, o) {
  const { A, B, at } = PANEL[kind], rel = at(o.s ?? 1), U = (u, r, d = 0) => { const p = sk.at(mix(A(r), B(r), u), r, d + rel(u, r)); return o.s < 0 ? [-p[0], p[1], p[2]] : p; };
  const zone = tone((u, v) => o.want(u, mix(642, 983, v)), 0.28), flatN = (u, v) => { const r = mix(642, 983, v), t = mix(A(r), B(r), u), n = normalAt(sk.at, t, r); if (n.x * Math.sin(t * D2R) + n.z * Math.cos(t * D2R) < 0) n.negate(); if (o.s < 0) n.x = -n.x; return n; };
  surf({ name: 'panel', mat: M.coat, nu: o.nu ?? 104, nv: 84, thick: 2.5, S: (u, v) => U(u, mix(642, 983, v)), bias: lit((u, v, n, inner) => zone(u, v, inner ? n : flatN(u, v), inner)) });
  // 裙片兩側內縮精緻車縫滾邊（從腰側一路收進金屬包頭）
  for (const ue of [0.042, 0.958]) cover(U, (u, v) => [ue + (u - 0.5) * 0.014, mix(668, 964, v)], { mat: coatShade, name: 'fold', nu: 1, nv: 40, off: 0.45 });
  o.dark?.(U, (a, k = {}) => dart(U, a, { nu: 4, nv: 44, tip: 0.012, lens: 4, ...k }));
  cover(U, (u, v) => { const r = mix(966, 986, v) + (1 - v) * 2 * Math.sin(Math.PI * u), w = Math.max((B(r) - A(r)) * 1.05, o.cap ?? 1.5) / (B(r) - A(r)); return [0.5 + (u - 0.5) * w, r]; }, { mat: M.metal, name: 'tipcap', nu: 8, nv: 14, off: 1.2, thick: 4.8, line: 1 }); // 尖端金屬包頭
  cover(U, (u, v) => [0.5 + (u - 0.5) * 0.34, mix(969, 980, v)], { mat: metalShine, name: 'tipcap', nu: 2, nv: 6, off: 1.55 });
  cover(U, (u, v) => [u, mix(970.5, 971.5, v)], { nu: 6, nv: 1, off: 1.6 });
  const tp = U(0.5, 983); tips.push(tp); charm(tp); return U;
}
const sh = { mat: coatShade, off: 0.5, name: 'fold' };
/** 裙尾下半那一大塊黑：四周留一圈布的顏色，上緣是長短不一的尖（官方多妮妲的背面、側面都這樣畫） */
const blot = (U, top, r1, o = {}) => { const n = top.length - 1, L = (u) => { const x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i, [p, q] = [top[i], top[i + 1]]; return [mix(p[0], q[0], k), q[1] < p[1] ? mix(p[1], q[1], k ** 1.6) : mix(q[1], p[1], (1 - k) ** 1.6)]; };
  cover(U, (u, v) => { const [x, r] = L(u), k = 2 * u - 1; return [mix(x, 0.5 + (x - 0.5) * (o.end ?? 0.8), v ** 1.5), mix(r, r1 - 24 * Math.abs(k) ** 2.4 + 7 * k, v)]; }, { nu: n * 8, nv: 30, off: 0.9, ...o }); };
for (const s of [1, -1]) { // 前兩片整片亮。官方的前片很乾淨：只有一道黑影沿著外緣，外側留一圈紫邊；她的右側多一個尖
  tail('front', { s, want: () => 0.35, dark: (U, E) => { E([0.8, 700, 0.945, 800, 0.36, 0], sh); E([0.855, 698, 0.968, 812, 0.21, 0]); if (s < 0) E([0.79, 712, 0.735, 774, 0.13, -0.01]); } });
}
for (const s of [1, -1]) // 側片：她的左邊整片暗、右邊整片亮
  tail('side', { s, want: () => (s > 0 ? -0.35 : 0.35), dark: (U, E) => {
    if (s < 0) { E([0.3, 676, 0.34, 822, 0.26, 0.02], sh); E([0.62, 676, 0.56, 800, 0.2, -0.02], sh); }
    E([0.27, 676, 0.31, 790, 0.17, 0.02], { tip: 0.003 }); E([0.55, 676, 0.51, 742, 0.08, -0.01], { tip: 0.003 });
    blot(U, s > 0 ? [[0.14, 858], [0.2, 818], [0.27, 848], [0.36, 800], [0.44, 836], [0.55, 812], [0.63, 846], [0.76, 806], [0.86, 842]] : [[0.42, 884], [0.5, 836], [0.56, 868], [0.66, 816], [0.73, 856], [0.8, 822], [0.87, 850]], 956); } });
{ const edge = pchip([642, 700, 768, 850, 983], [0.9, 0.87, 0.8, 0.7, 0.55]); // 後片：右邊外側受光，交界收成一條順的褶線
  tail('back', { nu: 140, cap: 1.5, want: (u, r) => clamp((u - edge(r)) * 5, -0.35, 0.35), dark: (U, E) => {
    E([0.2, 694, 0.235, 790, 0.06, 0.01], { tip: 0.002 }); E([0.8, 694, 0.775, 772, 0.05, -0.01], { tip: 0.002 });
    blot(U, [[0.12, 872], [0.2, 846], [0.27, 858], [0.4, 834], [0.47, 848], [0.6, 818], [0.67, 832], [0.8, 800], [0.88, 826]], 955); } });
  for (const m of [1, -1]) cover((t, r, o = 0) => sk.at(t, r, flare(r) + o), (u, v) => { const r = mix(692, 757, v); return [180 + m * (backE(r) + 0.75 * u), r]; }, { nu: 1, nv: 30, off: 0.5 }); } // 後片壓在側片上的那段邊：斜著看也要有線
for (const s of [1, -1]) cover(mirrorAt(pan, s), (u, v) => { const t = 12 * v, k = mix(-2, 4.8, u); return [Math.max(0, t - 0.33 * k), hemP(t) + 0.6 * k]; }, { nu: 3, nv: 24, off: 0.8 }); // 短裙片開口落在外裙片上的影子
// ---------- 交叉皮帶（貼外裙）----------
for (const s of [1, -1]) {
  const at = mirrorAt(pan, s), pts = [[140.5, 679.5], [115, 674], [90, 669.5], [68.6, 671.4], [45.1, 683.6], [33, 693.2], [20.7, 706], [10.9, 718.8], [0, 738], [-7.3, 755.0], [-14.5, 773.8]], lay = s > 0 ? 4.2 : 0, pt = catmull(pts), ix = (k) => k * (pts.length - 1) - (pts.length - 10); // ix：前面那幾個點的編號，和後面多接幾點無關
  const bOff = (k) => 3.2 + 2.6 * smooth(118, 138, pt(k)[0]) + lay * smooth(5.2, 6.5, ix(k)) * (1 - 0.7 * smooth(7.4, 8.7, ix(k)));
  strap(at, pts, 21, { mat: M.belt, off: bOff, thick: 2.6, line: 1.3, n: 116, name: 'hipbelt', bias: tone((u, v) => (s < 0 ? 0.35 : clamp((64 - pt(v)[0]) / 14, -0.35, 0.35)), 0.05) });
  // 交叉皮帶兩側皮革壓線＋皮帶扣孔（靠近尾端金屬夾）＋交叉處下方細投影
  for (const d of [-7.8, 7.8]) {
    const pEdge = Array.from({ length: 40 }, (_, i) => { const k = i / 39, q = pt(k), q1 = pt(Math.min(1, k + 0.01)), q0 = pt(Math.max(0, k - 0.01)), dt = q1[0] - q0[0], dr = q1[1] - q0[1], l = Math.hypot(dt * 2.2, dr) || 1; return [q[0] - (dr / l) * d * 0.38, q[1] + ((dt * 2.2) / l) * d]; });
    strap(at, pEdge, 1.1, { mat: beltSeam, off: (k) => bOff(k) + 0.32, thick: 0, line: 0, n: 60, name: 'fold' });
  }
  for (const hk of [0.87, 0.915, 0.955]) { const q = pt(hk), ho = bOff(hk);
    dots(at, [[q[0], q[1], 0.95, 1.85]], { off: ho + 0.36, n: 10, mat: M.metal, name: 'hole' });
    dots(at, [[q[0], q[1], 0.55, 1.1]], { off: ho + 0.52, n: 10, mat: M.ink, name: 'hole' }); }
  if (s < 0) cover(at, (u, v) => { const q = pt(mix(0.75, 0.86, v)); return [q[0] + (u - 0.5) * 4.5, q[1] + (u - 0.5) * 20]; }, { mat: M.ink, name: 'ink', nu: 3, nv: 10, off: 3.65 }); // 上層皮帶壓在下層皮帶的投影
  strap(at, [[31.6, 677], [33, 693.4], [33.6, 710]], 11, { mat: M.coat, off: 5.8, thick: 2.6, line: 1.1, name: 'loop' });
  strap(at, [[28.8, 679], [30.2, 695], [30.8, 709.5]], 2.5, { mat: M.ink, off: 3.6, thick: 0, line: 0, name: 'ink' });
  // 尾端金屬夾：套頭、細頸、盾形舌片＋鉚釘與金屬反光
  const hi = 3.2 + lay * 0.3, q = V(at(-14.7, 774.4, hi - 1.6)), n = normalAt(at, -16.2, 777.8); if (n.z < 0) n.negate(); const dir = V(at(-18.8, 786.8)).sub(V(at(-10.7, 764.4))).normalize(), F = frame([q.x, GROUND - q.y, q.z], n, [dir.x, dir.y, dir.z]);
  const sh = new THREE.Shape(); sh.moveTo(-12, -5); sh.lineTo(12, -5); sh.lineTo(12, 4); sh.lineTo(5, 5); sh.lineTo(5, 9); sh.lineTo(10, 10); sh.bezierCurveTo(11, 20, 6, 25, 0, 28); sh.bezierCurveTo(-6, 25, -11, 20, -10, 10); sh.lineTo(-5, 9); sh.lineTo(-5, 5); sh.lineTo(-12, 4);
  const ho = new THREE.Path(); ho.absellipse(0, 17, 3.4, 3.4, 0, Math.PI * 2, true); sh.holes.push(ho);
  solid(new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 1, curveSegments: 10 }), F, { mat: M.metal, line: 1.1, name: 'clasp' });
  solid(new THREE.BoxGeometry(26, 3, 1.6), F.clone().multiply(T(0, -2.5, 3.6)), { mat: M.metal, line: 0.8, name: 'clasp' });
  for (const rx of [-7.2, 7.2]) solid(new THREE.CylinderGeometry(1.5, 1.5, 1.4, 10).rotateX(Math.PI / 2), F.clone().multiply(T(rx, 0.5, 3.3)), { mat: metalShine, line: 0.6, name: 'clasp' });
  solid(new THREE.BoxGeometry(3.2, 10, 0.4), F.clone().multiply(T(-4.8, 16, 3.25)), { mat: metalShine, line: 0, name: 'clasp' });
}
// 皮帶繞過背後的那一段（下緣從腰擺底下露出來），接頭壓在帶環底下
strap(pan, [[138.5, 679.2], [160, 681.4], [180, 682], [200, 681.4], [221.5, 679.2]], 21, { mat: M.belt, off: 5.8, thick: 2.4, line: 1.3, n: 60, name: 'hipband', bias: tone((u, v) => clamp((mix(138.5, 221.5, v) - 216) / 14, -0.35, 0.35), 0.05) });
cover(pan, (u, v) => [180 + (u - 0.5) * 15, mix(650, 684, v)], { mat: M.belt, name: 'hipband', off: 6.2, bias: tone(() => -0.35, 0.05) }); // 腰擺缺口裡看得到的也是皮帶
for (const s of [1, -1]) strap(mirrorAt(pan, s), [[140, 663], [140, 679.4], [140, 696]], 11, { mat: M.coat, off: 8.4, thick: 5, line: 1.1, name: 'loop', bias: tone(() => (s > 0 ? -0.35 : 0.35), 0.28) });
// 紅色綁帶：從裙片底下穿出來，鬆鬆地交叉（官方每張都沒有釦眼）；下面跟著一道細影。每邊兩處：前片與側片之間、側片與後片之間
const GAPS = [[(r) => outF(r) - 3, (r) => sideA(r) + 3, [[757, 742, 0, 3], [783, 798, 0, 6], [817, 770, 2, 5], [826, 838, 0, 8], [849, 804, 2, 8]]], [(r) => sideB(r) - 3, (r) => 182 - backE(r), [[790, 774, 0, 3], [776, 796, 2, 3], [834, 812, 0, 6], [814, 838, 2, 6]]]];
for (const s of [1, -1]) for (const [A, B, list] of GAPS) for (const [a, b, h, sag] of list) { // [前面那片邊緣的列, 後面那片邊緣的列, 疊高, 下垂]
  const lay = (d) => (t, r, o = 0) => sk.at(s * t, r, o + d + 3.6 * smooth(765, 830, r)), P = (dr) => Array.from({ length: 11 }, (_, i) => { const k = i / 10; return [mix(A(a), B(b), k), mix(a, b, k) + sag * Math.sin(Math.PI * k) + dr]; });
  strap((t, r, o = 0) => skAt(s * t, r, o), P(5), 1.3, { mat: M.ink, off: 1, thick: 0, line: 0, n: 160, name: 'ink' }); // 影子貼著裙面走，不會被褶的稜蓋斷
  strap(lay(3 + h), P(0), 4, { mat: M.red, off: 0, thick: 1.6, line: 1, n: 48, bias: 0.55, name: 'lacing' });
}
// ---------- 十字架吊飾：一個圓環穿過包頭，下面直接接十字架（官方五張都一樣，沒有鑰匙的齒）----------
function charm(p) {
  const F = frame([p[0], p[1] + 6, p[2]], new THREE.Vector3(p[0], 0, p[2]).normalize()), A = (g, m, k) => solid(g, F.clone().multiply(m), { mat: M.metal, line: 1, name: 'key', smooth: k });
  A(new THREE.TorusGeometry(7.2, 1.5, 8, 26), T(0, -2.4, 0), 1);
  const c = new THREE.Shape(), w = 1.75, W = 11.4, y0 = -10, y1 = -47.5, yb = -21; // 十字：y0 上端、y1 下端、yb 橫桿中心
  [[-w, y0], [w, y0], [w, yb + w], [W, yb + w], [W, yb - w], [w, yb - w], [w, y1], [-w, y1], [-w, yb - w], [-W, yb - w], [-W, yb + w], [-w, yb + w]].forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
  A(new THREE.ExtrudeGeometry(c, { depth: 2, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.6, bevelSegments: 1 }), T(0, 0, -1));
  solid(new THREE.BoxGeometry(1.1, 26, 0.35), F.clone().multiply(T(-0.55, -27, 1.65)), { mat: metalShine, line: 0, name: 'key' });
}
// ---------- 燈籠褲 + 蝴蝶結 ----------
// 完整的淡玫瑰灰南瓜燈籠褲：上方骨盆臀部完整包覆並無縫銜接雙腿褲管，隨光線自然受光（由下往上看不會是一片死黑）
const rose = cel([208, 188, 198], [176, 152, 166], [112, 90, 104], { t1: -0.05, t2: -0.85, grad: [[192, 170, 182], [160, 136, 150], 1015, 720] }), roseShade = cel([174, 150, 164], [146, 122, 138], [96, 76, 90], { t1: -0.05, t2: -0.85 }), kneeIn = cel([126, 106, 118], [92, 74, 86], [56, 44, 54], { t1: -0.1, t2: -0.9 });
const bl = profile([[800, 56, 51, 52, -59], [860, 60, 55, 56, -56], [920, 64, 58, 59, -54], [975, 65, 59, 60, -52], [1000, 63.5, 56, 56, -49], [1014, 61, 48, 48, -44], [1024, 59.5, 37, 38, -39], [1030, 58.5, 32.5, 34, -35], [1043, 58.5, 32.5, 34, -35], [1055, 59, 38, 40, -40], [1070, 59.5, 44, 45, -45]].map((r) => [...r, 2.05]));
{ // 燈籠褲上方褲腰與骨盆臀部（上緣收進束腰內 650 列、前後皆貼合纖細束腰與圓潤臀型不穿模，並無縫銜接兩側褲管）
  const BP = [[646, 90, 62, -64], [676, 98, 67, -77], [710, 106, 70, -86], [750, 110, 67, -86], [786, 102, 58, -73], [812, 85, 42, -52]];
  const [bw, bf, bb] = [1, 2, 3].map((k) => pchip(BP.map((q) => q[0]), BP.map((q) => q[k])));
  const seatF = (X, r, z) => {
    const x = Math.abs(X), c = clamp(r, 648, 810), ang = Math.atan2(X, z);
    const rip = 1.7 * Math.sin(14 * ang) * smooth(654, 710, r) * (1 - smooth(778, 815, r));
    const a = bw(c) + rip, zf = bf(c) + rip * 0.7, zb = bb(c) - rip * 0.7, m = (zf + zb) / 2, b = (zf - zb) / 2;
    const k = Math.hypot(X / a, (z - m) / b), d0 = (k - 1) * Math.min(a, b), e = Math.abs(r - c);
    let d = d0 > 0 ? Math.hypot(d0, e) : Math.max(d0, e - 12);
    // 無縫銜接兩側燈籠褲管上段（r 755..845），後側留足大腿後側與走路擺腿間隙
    const legTop = rod(x, r, z, [50, 760, -4.5, 53], [59, 845, -3.5, 56.5]);
    return smin(d, legTop, 16);
  };
  const sm = nets(seatF, [-128, 642, -104], [128, 852, 96], 3.2, 2.6, 4);
  place(sm, (p) => new THREE.Vector3(p[0], GROUND - p[1], p[2]), (n) => new THREE.Vector3(n[0], -n[1], n[2]).normalize(), { name: 'bloomer', mat: rose, line: 0.9, mirror: true, bias: () => 0.18 });
}
for (const s of [1, -1]) {
  const at = mirrorAt(bl.at, s), ph = (t) => 14 * t * D2R + 0.7 * Math.sin(3 * t * D2R + 1), sz = (t) => 0.8 + 0.25 * Math.sin(t * D2R * 4 + 2);
  // 褲管：鼓起的布，愈近束帶褶子愈密；依實際光照與底部補光著色
  const up = (t, r, o = 0) => at(t, r, o + 2.2 * smooth(985, 1014, r) * (1 - smooth(1020, 1030, r)) * Math.sin(t * D2R * 17) + 1.5 * smooth(870, 930, r) * (1 - smooth(990, 1018, r)) * Math.sin(t * D2R * 5 + 0.8 + s));
  surf({ name: 'bloomer', mat: rose, nu: 180, nv: 46, closed: true, thick: 2, line: 1.1, bias: 0.2, S: (u, v) => up(u * 360, mix(806, 1034, v)) });
  // 皺褶：四面各兩道斜線往束帶收攏、一道閉合長褶與束帶上緣細褶（保留柔和布紋，不再用黑塊蓋滿上段）
  const D = (a, o = {}) => dart(up, a, { mat: black, nu: 3, nv: 34, ...o }), S = (a, o = {}) => dart(up, a, { mat: roseShade, name: 'fold', off: 0.6, nu: 3, nv: 34, ...o });
  for (const [a, r, b, w, k] of [[-46, 868, -6, 3.6, 3], [35, 868, 11, 3.4, -3], [70, 868, 88, 2.8, 2], [120, 868, 100, 3.2, -2], [151, 868, 178, 3.6, 3], [220, 868, 192, 3.4, -3], [247, 868, 264, 2.8, 2], [300, 868, 276, 3.2, -2]]) { S([a + 4 * Math.sign(b - a), r + 8, b + 3 * Math.sign(b - a), 1024, 9, k], { lens: 3 }); D([a, r, b, 1027, w, k], {}); }
  for (const [t, r, l] of [[-6, 940, 62], [96, 955, 48], [184, 938, 62], [272, 958, 46]]) D([t, r, t + 4, r + l, 4.6, 0.6], { lens: 3 });
  for (let i = 0; i < 17; i++) { const t = ((i + 0.25) * 360) / 17; D([t, 1031, t + 2 * Math.sin(i * 3), 1014 - 6 * Math.abs(Math.sin(i * 1.9)), 4.2 + 1.8 * Math.sin(i * 2.7)], { nv: 14 }); }
  // 束帶以下的荷葉邊：與裙襬同樣的 S 形褶
  const fr = (t, v, o = 0) => { const p = ph(t), k = Math.sin(p) * sz(t), w = smooth(0, 0.9, v); return at(t - (w * 0.45 * Math.sin(2 * p)) / 14 / D2R, mix(1040, 1068, v) + 2.6 * w * k, 0.6 + o + 4.2 * w * k + 2 * w); };
  surf({ name: 'bloomer', mat: rose, nu: 336, nv: 14, closed: true, thick: 1.5, line: 1.1, bias: 0.2, S: (u, v) => fr(u * 360, v) });
  let j = Math.ceil((ph(0) + Math.PI / 2) / (2 * Math.PI)), c = 0; for (let d = 0; d < 360; d += 0.2) if (ph(d) < 2 * Math.PI * j - Math.PI / 2 && ph(d + 0.2) >= 2 * Math.PI * j - Math.PI / 2) { j++; const l = [0.9, 0.6, 0.78][c++ % 3], w = [7.2, 5, 6.4][c % 3]; cover(fr, (u, v) => [d + (u - 0.5) * (w * (1 - v) ** 0.9 + 0.2), mix(0.16, l, v)], { nu: 3, nv: 10, off: 0.6 }); }
  surf({ name: 'bloomer', mat: kneeIn, nu: 112, nv: 4, closed: true, line: 0, bias: 0.15, S: (u, v) => { const t = u * 360, a = fr(t, 0.86, -2.4), b = at(t, 1034, -2.6); return [mix(a[0], b[0], v), mix(a[1], 1052, v), mix(a[2], b[2], v)]; } }); // 荷葉邊內裡柔和暗玫瑰色，底部補光時看得出層次
  // 白色束帶，紅緞帶一段一段穿過（官方一圈約九段、正中留白）
  loft(bl, { sx: s, name: 'ribbon', mat: M.white, r0: 1029.5, r1: 1044, off: 2.4, nv: 2, nu: 72, thick: 2, line: 1 });
  for (let i = 0; i < 9; i++) { const t = 20 + i * 40; cover(at, (u, v) => [t + (u - 0.5) * 25, 1036.8 + (v - 0.5) * 4.6], { mat: M.red, name: 'ribbon', nu: 8, nv: 2, thick: 1, line: 0.8, off: (u) => 2.4 + 1.2 * Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.5 }); }
  // 蝴蝶結：官方是細繩打的結，兩個長圈、兩條尾巴
  const X = 58.5 + 36, Z = -1, R = (p, w0, face, o) => ribbon(p.map(([z, r, x, w]) => [s * (X + x), r, Z + z, w ?? w0]), face, { mat: M.red, name: 'bow', thick: 2, ...o });
  for (const m of [1, -1]) {
    if (m > 0) R([[1, 1037, 1], [8, 1030, 7], [18, 1031, 12], [27, 1043, 15], [27, 1058, 16], [19, 1062, 14], [9, 1051, 9], [1, 1039, 3]], 3, [s, 0.25, 0.3], {}); else R([[-1, 1037, 1], [-6, 1030, 9], [-13, 1029, 19], [-19, 1040, 29], [-19, 1055, 31], [-14, 1061, 24], [-7, 1051, 12], [-1, 1039, 3]], 3, [s * 0.75, 0.25, 0.65], {});
    R([[m * 1, 1038, 3], [m * 5, 1052, m > 0 ? 9 : 13], [m * 10, 1068, m > 0 ? 14 : 21], [m * 9, 1084, m > 0 ? 15 : 22], [m * 14, m > 0 ? 1107 : 1097, m > 0 ? 16 : 25]], 3.2, (v) => [s, 0.2, 0.5 * m * Math.sin(v * 6)], {});
  }
  solid(new THREE.SphereGeometry(1, 14, 10), T(s * (X + 3), GROUND - 1038, Z, 3, 4, 3.8), { mat: M.red, line: 0.9, name: 'knot', smooth: 1 });
}
