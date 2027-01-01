// R 卡上的其他衣服：冷淡（馬車裡的外出服）、眨眼（細肩帶睡裙）、忍痛（浴巾）、失神（蓋著毯子）、呼喊（黑衣）。
// 第一次選到那張卡才建。衣服是「身體的距離場往外推」做出來的，所以一定包住身體，也用同一套權重跟著骨架動；原本的衣服只是先藏起來。
import { THREE, root, cel, flat, M, GROUND, D2R, clamp, mix, smooth, pchip, catmull, surf, tube } from '../lib.js';
import { nets, place, smin, smax, len3, rod } from '../nets.js';
import { bodyF, EDGE, CLIP_BODY } from '../underbody.js';
import { zone } from '../fit.js';
import { bindGarment, bindLoose, bindHead } from '../rig_weights.js';

const C = (b, s, o = {}) => cel(b, s, o.deep ?? [18, 12, 26], { t1: 0.1, t2: -0.72, ...o });
const PAL = {
  coat: C([128, 84, 176], [84, 50, 128]), deep: C([84, 54, 122], [52, 32, 84]), blouse: C([226, 210, 232], [192, 174, 208], { t1: -0.12, t2: -1.6 }), blue: C([92, 84, 178], [58, 50, 128]), pink: C([206, 62, 138], [146, 34, 98]), yellow: C([240, 206, 62], [194, 150, 36]),
  slip: C([160, 112, 216], [116, 74, 172]), slipIn: C([118, 74, 172], [84, 50, 132]), band: C([246, 242, 236], [204, 198, 206]), towel: C([208, 202, 218], [158, 148, 180]), quilt: C([150, 106, 196], [108, 70, 158]), black: C([78, 74, 88], [44, 41, 54]), ash: C([176, 172, 184], [126, 122, 138]), choker: C([104, 66, 132], [70, 40, 96]), metal: M.metal ?? C([186, 185, 188], [120, 118, 126]),
};
const hairMat = cel([214, 222, 132], [168, 175, 95], [70, 74, 34], { t1: -0.02, t2: -0.9, grad: [[180, 189, 101], [146, 153, 78], 125, 420] });
const tag = (m, kind, role = 'base') => { m.userData.prop = { kind, role }; return m; };
const PT = (p) => new THREE.Vector3(p[0], GROUND - p[1], p[2]), DIR = (n) => new THREE.Vector3(n[0], -n[1], n[2]).normalize();
/** 距離場 → 一件布。fold(x,r,z)：衣褶的深淺（正的變暗） */
const cloth = (f, lo, hi, mat, { h = 2.9, name = 'garment', kind = 'velvet', fold, line = 1.15 } = {}) => tag(place(nets(f, lo, hi, h, 1.6, 2), PT, DIR, { name, mat, line, mirror: true, bias: fold ? (p) => -fold(...p) : undefined }), kind);
/** 直的長衣褶：繞著身體一道一道，越往下越深 */
const pleat = (n, r0, r1, k = 0.55) => (x, r, z) => { const a = Math.atan2(x, z); return k * smooth(r0, r1, r) * Math.max(0, Math.sin(a * n + 1.3 * Math.sin(r * 0.011 + a * 2)) - 0.35) * 1.5; };
const inArm = (x, r) => (r < 700 ? Math.abs(x) - EDGE(r) : -50);
const ell = (x, r, z, c, q) => (len3((x - c[0]) / q[0], (r - c[1]) / q[1], (z - c[2]) / q[2]) - 1) * Math.min(...q);
/** 裙：每一列是橢圓。rows：[列, 半寬, 前, 後]；wave：裙襬的波浪 */
const skirtF = (rows, wave = 0, n = 14) => { const X = rows.map((q) => q[0]), [w, a, b] = [1, 2, 3].map((k) => pchip(X, rows.map((q) => q[k]))), r0 = X[0], r1 = X.at(-1);
  return (x, r, z) => { const c = clamp(r, r0, r1), W = w(c), F = a(c), B = b(c), m = (F - B) / 2, d = (F + B) / 2, t = Math.atan2(x / W, (z - m) / d), v = wave * smooth(r0, r1, r) * Math.sin(t * n + 0.8 * Math.sin(t * 3)); return Math.max((len3(x / W, (z - m) / d, 0) - 1) * Math.min(W, d) * 0.92 - v, r - r1, r0 - r); }; };
/** 蝴蝶結：左右兩個環、中間的結、兩條垂下來的帶子 */
const bow = (at, s, mat, { tail = 1, yaw = 0, kind = 'taffeta', drop = 46 } = {}) => { const c = Math.cos(yaw), n = Math.sin(yaw), f = (X, R, Z) => { const dx = X - at[0], x = (dx * c - (Z - at[2]) * n) / s, z = (dx * n + (Z - at[2]) * c) / s, r = (R - at[1]) / s, a = Math.abs(x);
  const hh = 2.6 + 0.4 * a - 0.55 * Math.max(0, a - 22), loop = Math.max(Math.abs(r + 0.1 * a + 0.006 * a * a - 1.5) - hh, a - 29, Math.abs(z - 2 + 0.05 * a) - 2.6 - 1.2 * Math.sin(Math.min(1, a / 24) * Math.PI)) * 0.85, kn = ell(x, r, z, [0, 0, 4], [4.2, 4.8, 4.6]);
  const tl = tail ? Math.max(Math.abs(a - 4 - 0.17 * r) - (2.6 + 0.05 * r), Math.abs(z - 1) - 1.3, -r, r - drop * tail) : 1e3; return Math.min(loop, kn, tl) * s * 0.8; }, q = 34 * s;
  return tag(place(nets(f, [at[0] - q, at[1] - 16 * s, at[2] - q], [at[0] + q, at[1] + Math.max(16, drop * tail + 4) * s, at[2] + q], 1.1 * Math.max(1, s * 0.8), 1, 1), PT, DIR, { name: 'garment', mat, line: 0.95, mirror: true }), kind); };
/** 貼在身體外面 d 的點（從正面往後找），繫帶、扣子用 */
const onFront = (x, r, d) => { let z = 130; for (let i = 0; i < 60; i++) { const v = bodyF(x, r, z) - d; if (v < 0.05) break; z -= Math.max(0.3, v * 0.8); } return [x, r, z]; };
const cord = (pts, r, mat, kind = 'taffeta') => tag(tube(pts.map((p) => [...p, r, r]), { name: 'garment', mat, nu: 8, line: 0.8 }), kind);
/** 布邊：沿著身體外面 d 的地方繞一圈（top(角度)＝那一點的列），切口才平整。手臂的位置跳過，分成前後兩段 */
const rim = (top, d, r, mat, kind, a0 = 180) => { const ray = (a, row) => { const s = Math.sin(a), c = Math.cos(a); let k = 130; for (let i = 0; i < 70; i++) { const x = s * k, v = Math.max(bodyF(x, row, c * k) - d, Math.abs(x) - EDGE(row) + 3); if (v < 0.05) break; k -= Math.max(0.3, v * 0.7); } return [s * k, row, c * k]; }; const n = Math.round(a0 / 5), L = []; for (let i = -n; i <= n; i++) { const a = (i / n) * a0 * D2R; L.push(ray(a, top(a))); } return cord(L, r, mat, kind); };
/** 領口、衣襟的滾邊：正面一條線，pts：[x, 列] */
const edgeUp = (pts, d, r, mat, kind) => { const c = catmull(pts.map((p) => [...p, 0])); return cord(Array.from({ length: 26 }, (_, i) => { const q = c(i / 25); return onFront(q[0], q[1], d); }), r, mat, kind); };
/** 纏在手臂、小腿上的繃帶：一圈一圈有高低 */
const wraps = (list) => list.map(([side, r0, r1, leg]) => { const s = side === 'left' ? 1 : -1, x0 = leg ? 20 : 118, x1 = leg ? 100 : 232, f = (x, r, z) => { const a = x * s, k = (leg ? r : r * 0.9 + a * 0.44) + 0.12 * z, t = 0.5 + 0.5 * Math.sin((k / 17) * 2 * Math.PI); return Math.max(bodyF(x, r, z) - 1.8 - 1.5 * t, r0 - (leg ? r : r + 0 * a), r - r1, x0 - a); };
  return cloth(f, [s > 0 ? x0 : -x1, r0 - 4, -70], [s > 0 ? x1 : -x0, r1 + 4, 40], PAL.band, { h: 1.6, kind: 'white', line: 0.9, fold: (x, r, z) => { const k = (leg ? r : r * 0.9 + x * s * 0.44) + 0.12 * z, t = Math.sin((k / 17) * 2 * Math.PI); return 0.55 * Math.max(0, -t - 0.45) * 2; } }); });

// ---------- 披著的長髮：一束一束往下收尖，上面鑽進髮套裡 ----------
/** ends：[離正前方幾度, 髮尾的列, 半寬, 捲度]；side 兩邊都做 */
const loose = ({ len = 1, half = false, front: bangs = true } = {}) => { const L = [[58, 430, 13, 7], [70, 486, 17, -9], [84, 462, 17, 8], [100, 510, 21, -7], [117, 528, 22, 9], [134, 540, 23, -8], [151, 548, 23, 7], [168, 552, 23, -6], [92, 525, 15, 12], [126, 552, 16, -12], [160, 566, 16, 11]];
  L.forEach(([t, end, w, curl], i) => { for (const s of [1, -1]) { const a = t * D2R, sn = Math.sin(a), cs = Math.cos(a), front = t < 80; if (front && !bangs) continue; const e = 200 + (end - 200) * len + (s > 0 ? 0 : 12), z3 = front ? 44 : cs < -0.2 ? -66 : -58, x3 = front ? 58 : 92 * sn, d = i > 7 ? 5 : 0;
    const P = catmull([[s * 78 * sn, 176, cs > 0 ? 88 * cs : 78 * cs], [s * (86 + d) * sn, 214, cs > 0 ? 92 * cs : (82 + d) * cs], [s * (84 + d) * sn, 270, cs > 0 ? 80 * cs : (80 + d) * cs - 2], [s * mix(78 * sn, x3, 0.4), 330, mix((cs > 0 ? 70 : 80) * cs, z3, 0.55) - d], [s * x3, mix(330, e, 0.45), z3 - d], [s * (x3 + curl * 0.5), mix(330, e, 0.78), z3 - d - 3], [s * (x3 - curl), e, z3 - d + 4]]);
    const wid = (v) => w * smooth(-0.05, 0.16, v) * (1 - clamp((v - 0.55) / 0.45, 0, 1) ** 1.7) + 0.15, q = (v) => { const p = P(v), b = P(Math.min(1, v + 0.01)), c = P(Math.max(0, v - 0.01)), T = new THREE.Vector3(b[0] - c[0], b[1] - c[1], b[2] - c[2]).normalize(), N = new THREE.Vector3(p[0], 0, p[2] * 1.1); N.addScaledVector(T, -N.dot(T)).normalize(); return { p, N, R: new THREE.Vector3().crossVectors(T, N).normalize() }; };
    const m = surf({ name: 'looseHair', mat: hairMat, nu: 18, nv: 44, closed: true, line: 1.25, bias: (u, v) => 0.24 - 0.5 * Math.max(0, Math.sin((u * 6 + i * 0.37 + v * 0.8) * Math.PI) - 0.62) * 2 * smooth(0.06, 0.3, v) - 0.4 * smooth(0.35, 0.1, v) * (half ? 0.4 : 1), S: (u, v) => { const g = q(v), W = wid(v), H = Math.min(7.5, W * 0.42), A = u * 2 * Math.PI, x = W * Math.cos(A), y = H * Math.sin(A); return [g.p[0] + g.R.x * x + g.N.x * y, g.p[1] + g.R.y * x + g.N.y * y, g.p[2] + g.R.z * x + g.N.z * y]; } }); tag(m, 'hair').userData.loose = true; } }); };

// ---------- 每一套 ----------
const torsoOnly = (x, r, z, off, top) => smax(bodyF(x, r, z) - off, Math.max(top - r, inArm(x, r) + 3), 2);
const WEAR = {
  冷淡() { // 紫色短外套、荷葉高領、襯衫、藍蝴蝶結、深色長裙
    const cut = (x, r, z) => Math.max(Math.min(pchipW(r) - Math.abs(x), z + 4), 352 - r), pchipW = pchip([350, 380, 470, 540, 610, 690, 770], [15, 34, 40, 27, 17, 24, 46]);
    const sleeve = (x, r) => smooth(-2, 10, inArm(x, r)), off = (x, r) => mix(5.5 + 24 * smooth(640, 765, r) ** 1.3, 6.2 + 5.5 * smooth(372, 392, r) * (1 - smooth(420, 470, r)) + 4 * smooth(600, 662, r), sleeve(x, r)) + 6 * Math.exp(-((inArm(x, r) / 15) ** 2)) * smooth(374, 392, r) * (1 - smooth(470, 510, r));
    cloth((x, r, z) => smax(bodyF(x, r, z) - off(x, r), Math.max(cut(x, r, z), sleeve(x, r) > 0.5 ? r - 664 : r - 768, 356 - r), 7), [-236, 350, -100], [236, 774, 116], PAL.coat, { h: 2, fold: (x, r, z) => (Math.abs(x) > EDGE(Math.min(r, 700)) ? 0.5 * Math.max(0, Math.sin(r * 0.085 + z * 0.09 + x * 0.05) - 0.55) * 2 : pleat(9, 600, 740, 0.5)(x, r, z)) });
    cloth((x, r, z) => Math.max(torsoOnly(x, r, z, 2.6, 358), r - 505), [-70, 354, -60], [70, 509, 110], PAL.blouse, { kind: 'white', fold: (x, r) => (Math.abs(Math.abs(x) - 13) < 3.5 || Math.abs(Math.abs(x) - 24) < 2.5 ? 0.45 * (0.5 + 0.5 * Math.sin(r * 0.8)) : 0) });
    cloth((x, r, z) => Math.max(torsoOnly(x, r, z, 3, 490), r - 706), [-104, 486, -80], [104, 710, 110], PAL.deep);
    for (const s of [1, -1]) edgeUp([[15, 356], [34, 382], [40, 470], [27, 540], [17, 610], [21, 666]].map(([x, r]) => [s * x, r]), 5.5, 2.6, PAL.coat, 'velvet');
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const r = 536 + i * 23; cord([0, 0.33, 0.66, 1].map((t) => onFront(s * mix(-15, 15, t), r + 23 * t, 5.5)), 2, PAL.coat); } // 腰前的交叉繫帶
    const nf = (r0, r1, d) => (x, r, z) => { const a = Math.atan2(x, z); return Math.max(bodyF(x, r, z) - d - 3.2 * Math.sin(a * 11) * smooth(r1, r0, r) - 7 * smooth(r1, r0, r), r0 - r, r - r1); }; // 荷葉高領
    cloth(nf(326, 362, 3), [-66, 322, -70], [66, 366, 66], PAL.coat, { h: 2.2, fold: (x, r, z) => 0.6 * Math.max(0, Math.sin(Math.atan2(x, z) * 11 + 2.6)) });
    bow([0, 366, 62], 0.95, PAL.pink, { drop: 62 }); bow([0, 500, 92], 1.7, PAL.blue, { tail: 0 });
    for (const s of [1, -1]) cloth((x, r, z) => Math.max(bodyF(x, r, z) - 10 - 3 * Math.sin(Math.atan2(z + 26, x * s - 200) * 9), 655 - r, r - 677, 120 - x * s), [s > 0 ? 150 : -240, 650, -70], [s > 0 ? 240 : -150, 681, 24], PAL.blouse, { h: 2.2, kind: 'white' }); // 袖口的白荷葉
    cloth(skirtF([[640, 92, 62, 62], [700, 112, 72, 78], [780, 130, 84, 84], [900, 138, 86, 78], [1092, 142, 84, 74], [1260, 156, 96, 88]], 4), [-170, 636, -100], [170, 1264, 108], PAL.deep, { h: 3.4, fold: pleat(11, 720, 900, 0.7) });
    loose({ len: 0.86, half: true }); tag(bow([-58, 196, -84], 1.5, PAL.yellow, { yaw: -2.6, drop: 34 }), 'taffeta').userData.onHead = true; tag(bow([58, 196, -84], 1.5, PAL.yellow, { yaw: 2.6, drop: 34 }), 'taffeta').userData.onHead = true;
  },
  眨眼() { // 細肩帶睡裙、前臂和左小腿的繃帶、赤腳
    const sk = skirtF([[600, 76, 54, 54], [700, 106, 70, 72], [800, 132, 88, 86], [905, 158, 104, 100]], 6, 11), body = (x, r, z) => torsoOnly(x, r, z, 3.4, 430 + (z < 0 ? 14 : 0) - 5 * smooth(20, 48, Math.abs(x)));
    cloth((x, r, z) => Math.max(smin(Math.max(body(x, r, z), r - 780), sk(x, r, z), 16), r - 903), [-174, 420, -112], [174, 908, 116], PAL.slip, { h: 3.2, fold: pleat(8, 500, 720, 0.75) });
    cloth((x, r, z) => { const a = Math.atan2(x, z), w = 7 + 4.5 * Math.sin(a * 13), top = 424 + (z < 0 ? 14 : 0); return Math.max(bodyF(x, r, z) - 4 - w * smooth(top, top + 34, r), top - r, r - (top + 36 + 3 * Math.sin(a * 13)), inArm(x, r) - 1); }, [-108, 418, -84], [108, 484, 116], PAL.slip, { h: 2.3, fold: (x, r, z) => 0.7 * Math.max(0, Math.sin(Math.atan2(x, z) * 13 + 2.8)) }); // 胸前的荷葉
    cloth((x, r, z) => { const g = skirtF([[872, 150, 99, 95], [930, 166, 110, 106]], 5, 19)(x, r, z); return g; }, [-194, 868, -132], [194, 934, 136], PAL.slip, { h: 3, fold: (x, r, z) => 0.7 * Math.max(0, Math.sin(Math.atan2(x, z) * 19 + 2.4)) });
    cloth((x, r, z) => smax(Math.max(bodyF(x, r, z) - 2.2, r - 446, 350 - r), Math.abs(Math.abs(x) - 47) - 3.4, 1), [-54, 346, -60], [54, 448, 70], PAL.slipIn, { h: 1.8, line: 0.9 }); // 肩帶
    rim((a) => 425 + (Math.cos(a) < 0 ? 14 : 0), 4.5, 1.7, PAL.slip, 'velvet');
    wraps([['left', 585, 672], ['right', 585, 672], ['left', 1185, 1345, true]]); loose();
  },
  忍痛() { const sk = skirtF([[600, 78, 56, 56], [700, 108, 70, 72], [800, 122, 80, 82], [880, 128, 84, 84]], 3, 7); // 浴巾
    cloth((x, r, z) => smin(Math.max(torsoOnly(x, r, z, 5.5, 436), r - 780), sk(x, r, z), 18), [-144, 430, -104], [144, 886, 112], PAL.towel, { h: 3, kind: 'white', fold: (x, r, z) => 0.6 * Math.max(0, Math.sin(x * 0.05 + r * 0.035 + z * 0.03) - 0.5) * 2 }); rim(() => 437, 4, 2.4, PAL.towel, 'white'); loose({ front: false }); },
  失神() { const sk = skirtF([[600, 92, 60, 60], [760, 134, 82, 74], [1100, 158, 84, 74], [1440, 168, 88, 76]], 7, 9); // 毯子蓋到鎖骨下面
    cloth((x, r, z) => smin(Math.max(torsoOnly(x, r, z, 9 + 2.5 * Math.sin(x * 0.07 + r * 0.03), 408), r - 780), sk(x, r, z), 24), [-184, 402, -108], [184, 1446, 122], PAL.quilt, { h: 3.8, fold: (x, r, z) => 0.7 * Math.max(0, Math.sin(x * 0.045 - r * 0.028 + 1.5 * Math.sin(r * 0.012)) - 0.45) * 2 });
    rim(() => 409, 9, 3, PAL.quilt, 'velvet'); wraps([['left', 560, 640], ['right', 560, 640]]); loose({ len: 0.9 }); },
  呼喊() { // 黑色長袖、灰袖口、寬領口、腰封三顆扣，馬尾用紫緞帶綁
    const neck = pchip([350, 384, 424, 436], [26, 44, 50, 20]), sl = (x, r) => smooth(-2, 10, inArm(x, r));
    cloth((x, r, z) => smax(bodyF(x, r, z) - mix(5, 6.5 + 5 * smooth(372, 392, r) * (1 - smooth(420, 470, r)), sl(x, r)) -  6 * Math.exp(-((inArm(x, r) / 15) ** 2)) * smooth(374, 392, r) * (1 - smooth(470, 510, r)), Math.max(sl(x, r) > 0.5 ? r - 632 : r - 700, 360 - r, r < 436 ? Math.min(neck(r) - Math.abs(x), z + 2) : -9), 7), [-236, 356, -90], [236, 704, 112], PAL.black, { h: 2, fold: (x, r, z) => (Math.abs(x) > EDGE(Math.min(r, 700)) ? 0.5 * Math.max(0, Math.sin(r * 0.085 + z * 0.09) - 0.5) * 2 : 0.35 * Math.max(0, Math.sin(r * 0.06 + x * 0.05) - 0.6) * 2) });
    cloth((x, r, z) => Math.max(torsoOnly(x, r, z, 8.5, 524), r - 612), [-106, 520, -80], [106, 616, 112], PAL.black, { kind: 'leather' });
    for (const x of [-16, 0, 16]) { const p = onFront(x, 560, 10); tag(place(nets((X, R, Z) => ell(X, R, Z, p, [5, 5, 3.4]), [p[0] - 7, p[1] - 7, p[2] - 6], [p[0] + 7, p[1] + 7, p[2] + 6], 1, 0.6), PT, DIR, { name: 'garment', mat: PAL.metal, line: 0.9, mirror: true }), 'metal'); }
    for (const s of [1, -1]) cloth((x, r, z) => Math.max(bodyF(x, r, z) - 8 - 13 * smooth(626, 676, r), 626 - r, r - 680, 110 - x * s), [s > 0 ? 130 : -256, 622, -84], [s > 0 ? 256 : -130, 684, 36], PAL.ash, { h: 2.6, kind: 'white', fold: (x, r, z) => 0.6 * Math.max(0, Math.sin(Math.atan2(z + 26, x * s - 196) * 7)) });
    cloth(skirtF([[640, 92, 62, 62], [720, 116, 76, 78], [860, 136, 86, 82], [1092, 148, 86, 80], [1240, 160, 96, 88]], 5), [-174, 636, -104], [174, 1244, 108], PAL.black, { h: 3.6, fold: pleat(10, 720, 900, 0.6) });
    edgeUp([[-27, 362], [-45, 388], [-50, 420], [-28, 437], [0, 440], [28, 437], [50, 420], [45, 388], [27, 362]], 5, 2.6, PAL.black, 'velvet');
    bow([0, 372, 62], 0.8, PAL.choker, { drop: 40 }); cloth((x, r, z) => Math.max(bodyF(x, r, z) - 2.4, 352 - r, r - 366), [-70, 348, -60], [70, 370, 66], PAL.choker, { h: 2, line: 0.9 });
    for (const s of [1, -1]) tag(bow([s * 96, 146, -26], 1.15, PAL.choker, { yaw: s * 1.25, drop: 60 }), 'taffeta').userData.onHead = true;
  },
};
/** 哪幾套是放下頭髮的（馬尾、髮飾、髮帶都收起來）；其餘只收髮飾 */
const LOOSE = new Set(['冷淡', '眨眼', '忍痛', '失神']), SKIN = new Set(['palm', 'finger']), COVERED = new Set(['冷淡', '呼喊']); // COVERED：衣服蓋住手臂和腿，用平常那副裁掉的身體就好，關節彎的時候皮膚才不會從布裡穿出來

/** cut：nHead；ready()：確保完整身體已經建好；adopt(網格)：接上畫風與檢視；refresh()：可見的零件變了 */
export function setupCostume({ rig, nHead, ready, adopt, refresh }) {
  const made = {}, nBase = root.children.length; let cur = null, bare = false, hid = [], clip = [];
  const show = (m, on) => { m.userData.replaced = !on; m.visible = on; };
  const build = (k) => { const n0 = root.children.length; WEAR[k](); const ms = root.children.slice(n0); for (const m of ms) { m.userData.costume = true; if (!m.userData.loose && !m.userData.onHead) m.userData.fullBody = true; } rig.adoptCostume(ms, (m) => (m.userData.loose ? bindLoose(m) : m.userData.onHead ? bindHead(m) : bindGarment(m))); adopt(ms); return ms; };
  const api = {
    /** 隱藏衣服的時候要看到完整的身體，不能用裁掉的那副 */
    bare(on) { if (bare === on) return; bare = on; const k = cur; if (k && COVERED.has(k)) { api.set(null); api.set(k); } },
    has: (k) => k in WEAR, built: (k) => !(k in WEAR) || k in made, get current() { return cur; },
    set(k) { k = k in WEAR ? k : null; if (k === cur) return; if (cur) { made[cur].forEach((m) => show(m, false)); hid.forEach((m) => { m.userData.replaced = false; }); hid = []; clip.forEach((m) => { m.userData.replaced = true; m.visible = false; }); clip = []; }
      cur = k; if (k) { const cover = COVERED.has(k) && !bare; if (!cover) ready(); (made[k] ??= build(k)).forEach((m) => show(m, true)); const loose = LOOSE.has(k);
        if (cover) for (const m of CLIP_BODY) if (m.userData.replaced) { m.userData.replaced = false; m.visible = true; clip.push(m); }
        root.children.forEach((m, i) => { if (!m.isMesh || m.userData.replaced || m.userData.costume) return; if (m.name === 'body') { if (cover && !CLIP_BODY.includes(m)) { m.userData.replaced = true; hid.push(m); } return; } if (i >= nBase) return; const hide = i >= nHead ? !SKIN.has(m.name) : m.name === 'earstrap' || (loose && i >= 95 && ['ink', 'strand'].includes(m.name)) || (i >= zone.tail[0] && (loose || i >= zone.tail[1] || ['cat', 'catface', 'horn'].includes(m.name))); if (hide) { m.userData.replaced = true; hid.push(m); } }); }
      refresh(); },
  };
  return api;
}
