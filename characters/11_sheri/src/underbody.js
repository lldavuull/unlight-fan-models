// 唯一統一的完整身體（頸、斜方肌與鎖骨、自然水滴胸型、纖細腰腹與腰背曲線、柔和骨盆臀線、自然手臂與無縫手腕、修長雙腿與真實赤腳）：
// 啟動時只建置外露皮膚段（頸部、領口開窗、背面露背開孔、膝蓋與小腿外露段）以維持極速開頁；
// 第一次開啟「隱藏衣服」時才以 ensureFullBody() 延遲建置完整無縫身體，對初始載入 0 負擔。
import { mix, smooth, clamp, pchip, catmull, cel, M, THREE, GROUND, D2R, root } from './lib.js';
import { nets, place, rod, smin, smax, len3, grad } from './nets.js';
import { decal, fillShape } from './decal.js';

// 頸部輪廓：[列, 半寬, 前 z, 後 z]
const NK = [
  [256, 24.0, 26.0, -24.0], [284, 25.6, 27.8, -26.8], [300, 26.8, 29.4, -28.6],
  [322, 27.0, 30.0, -29.8], [338, 29.0, 32.0, -31.8], [356, 40.5, 38.5, -36.5],
];
const [nw, nf, nb] = [1, 2, 3].map((k) => pchip(NK.map((q) => q[0]), NK.map((q) => q[k])));
const neckF = (x, r, z) => {
  const c = Math.min(358, Math.max(256, r)), a = nw(c), zf = nf(c), zb = nb(c);
  const m = (zf + zb) / 2, b = (zf - zb) / 2;
  const k = Math.hypot(x / a, (z - m) / b), d = (k - 1) * Math.min(a, b), er = Math.max(256 - r, r - 358);
  return Math.min(Math.max(d, er), 0) + Math.hypot(Math.max(d, 0), Math.max(er, 0));
};

// 軀幹輪廓：[列, 半寬, 前 z, 後 z]
const TR = [
  [344, 33.0, 33.0, -33.0], [356, 54.0, 40.5, -40.5], [368, 70.5, 47.0, -47.0], [382, 76.5, 52.0, -51.5],
  [398, 76.5, 56.5, -54.0], [420, 75.5, 61.5, -54.5], [446, 73.5, 63.0, -51.5], [474, 71.5, 58.0, -46.0],
  [505, 67.0, 54.5, -40.0], [545, 63.5, 52.0, -35.0], [578, 67.5, 53.5, -37.5], [612, 74.5, 55.0, -43.2],
  [648, 81.5, 54.5, -50.2], [685, 87.8, 52.5, -56.0], [722, 89.2, 49.5, -59.0], [750, 81.0, 44.5, -54.8],
  [770, 56.0, 31.0, -40.0], [782, 22.0, 14.0, -21.0],
];
const [tw, tf, tb] = [1, 2, 3].map((k) => pchip(TR.map((q) => q[0]), TR.map((q) => q[k])));

const trunk = (x, r, z) => {
  const c = Math.min(780, Math.max(344, r));
  const chestEase = 4.5 * smooth(12, 46, z) * smooth(376, 412, c) * (1 - smooth(455, 496, c));
  const backEase = 4.2 * smooth(-14, -44, z) * smooth(372, 405, c) * (1 - smooth(455, 492, c));
  const a = tw(c) + chestEase + backEase;
  const spine = z < 0 ? 2.4 * Math.exp(-((x / 10.5) ** 2)) * smooth(376, 410, r) * (1 - smooth(645, 705, r)) : 0;
  const scap = z < -18 ? -1.4 * Math.exp(-(((Math.abs(x) - 31) / 17) ** 2)) * Math.exp(-(((r - 420) / 28) ** 2)) : 0;
  const belly = z > 0 ? 1.6 * Math.exp(-((x / 38) ** 2)) * Math.exp(-(((r - 636) / 46) ** 2)) : 0;
  const zf = tf(c) + belly, zb = tb(c) + spine + scap;
  const m = (zf + zb) / 2, b = (zf - zb) / 2;
  const p = 2.04
    + 0.24 * smooth(360, 400, c) * (1 - smooth(468, 520, c)) * smooth(4, 36, z)
    + 0.28 * smooth(370, 405, c) * (1 - smooth(460, 496, c)) * smooth(-12, -40, z);
  const k = (Math.abs(x / a) ** p + Math.abs((z - m) / b) ** p) ** (1 / p);
  const d = (k - 1) * Math.min(a, b), er = Math.max(344 - r, r - 782);
  return Math.min(Math.max(d, er), 0) + Math.hypot(Math.max(d, 0), Math.max(er, 0));
};

// 自然水滴胸型
const B_SIN = Math.sin(11 * D2R), B_COS = Math.cos(11 * D2R);
const breastSide = (X, r, z, s) => {
  const lx = X * s - 38.5, lz = z - 53.5;
  const u = lx * B_COS - lz * B_SIN, w = lx * B_SIN + lz * B_COS;
  const dy0 = r - 458.5;
  const rx = u < 0 ? 40.5 : 42.0;
  const ry = dy0 < 0 ? 45.5 : 30.5;
  const rz = 34.5 + 3.0 * smooth(-18, 12, dy0);
  return (len3(u / rx, dy0 / ry, w / rz) - 1) * 28.5;
};

// 圓潤柔和臀型
const glute = (X, r, z) => {
  const x = Math.abs(X);
  return (len3((x - 37.5) / 45.0, (r - 732) / 57.0, (z + 29.0) / 36.5) - 1) * 36.0;
};

const clavicle = (x, r, z) => rod(x, r, z, [11, 376.5, 45.5, 1.9], [54, 370.5, 34.5, 1.5]);

/** 骨架關節（左側為 +x；右側鏡像）；身體與骨架共用同一份位置 */
export const JOINT = {
  hips: [0, 695, -2], spine: [0, 602, 2], chest: [0, 520, 4], upperChest: [0, 430, 0], neck: [0, 345, -2], head: [0, 285, -2],
  shoulder: [30, 366, -8], upperArm: [86, 384, -14], lowerArm: [152, 568, -26.5], hand: [227, 725, -26],
  upperLeg: [48, 728, -2], lowerLeg: [57, 1092, -1], foot: [55.5, 1385, -6], toes: [55, 1442, 56],
};

// 手臂平滑連續管狀 SDF
const ARM = [
  [66.0, 375.0, -11.5, 21.8, 22.8], [86.5, 386.0, -14.0, 24.0, 24.5], [97.5, 412.0, -16.6, 21.4, 22.0],
  [109.0, 444.0, -19.0, 20.0, 20.6], [119.2, 470.0, -20.9, 19.2, 20.0], [132.1, 515.0, -23.8, 19.0, 19.6],
  [145.5, 553.0, -26.4, 18.6, 19.2], [151.8, 568.0, -27.0, 18.4, 19.0], [167.5, 600.0, -26.4, 18.0, 18.8],
  [190.5, 642.6, -25.0, 16.5, 17.6], [197.5, 657.6, -25.2, 15.6, 16.8], [204.9, 674.4, -25.4, 14.4, 15.6],
];
const [axP, azP, arxP, arzP] = [0, 2, 3, 4].map((k) => pchip(ARM.map((q) => q[1]), ARM.map((q) => q[k])));
const armF = (x, r, z) => {
  let t = Math.min(675, Math.max(375, r));
  for (let i = 0; i < 2; i++) {
    const a = Math.max(375, t - 1), b = Math.min(675, t + 1), dn = b - a;
    const dx = (axP(b) - axP(a)) / dn, dz = (azP(b) - azP(a)) / dn;
    t = Math.min(675, Math.max(375, t + ((x - axP(t)) * dx + (r - t) + (z - azP(t)) * dz) / (1 + dx * dx + dz * dz)));
  }
  const rx = arxP(t), rz = arzP(t);
  return (Math.hypot((x - axP(t)) / rx, (r - t) / rx, (z - azP(t)) / rz) - 1) * Math.min(rx, rz);
};

// 雙腿平滑橢圓截面
const LP = [
  [684, 38.0, 29.0, 26.0, -34.0], [722, 43.5, 43.0, 41.5, -51.0], [758, 47.8, 46.2, 49.5, -58.5],
  [795, 49.2, 44.5, 49.5, -55.0], [840, 50.2, 41.2, 46.8, -49.0], [900, 51.2, 36.2, 42.5, -42.5],
  [965, 52.8, 31.4, 37.5, -36.0], [1020, 54.8, 28.6, 33.5, -32.5], [1060, 56.2, 27.4, 31.2, -31.0],
  [1092, 57.0, 27.2, 30.2, -30.5], [1128, 58.6, 26.8, 23.5, -35.5], [1168, 60.0, 28.0, 20.5, -43.5],
  [1205, 60.2, 27.6, 19.0, -46.0], [1255, 59.0, 23.8, 16.5, -40.5], [1310, 57.2, 18.6, 14.0, -32.5],
  [1355, 56.2, 16.0, 13.0, -27.5], [1392, 55.6, 15.0, 13.0, -25.0], [1426, 55.2, 13.8, 13.0, -23.5],
];
const [lxP, lwP, lfP, lbP] = [1, 2, 3, 4].map((k) => pchip(LP.map((q) => q[0]), LP.map((q) => q[k])));
const legF = (x, r, z) => {
  const c = Math.min(1426, Math.max(684, r)), cx = lxP(c), a = lwP(c), zf = lfP(c), zb = lbP(c);
  const patella = 1.6 * Math.exp(-(((r - 1088) / 14) ** 2)) * Math.exp(-(((x - cx) / 12) ** 2));
  const pop = -1.6 * Math.exp(-(((r - 1096) / 18) ** 2)) * Math.exp(-(((x - cx) / 16) ** 2));
  const zf1 = zf + patella, zb1 = zb - pop;
  const m = (zf1 + zb1) / 2, b = (zf1 - zb1) / 2;
  const k = Math.hypot((x - cx) / a, (z - m) / b), d = (k - 1) * Math.min(a, b), e = Math.abs(r - c);
  return d > 0 ? Math.hypot(d, e) : Math.max(d, e - 10);
};

// 真實平底自然赤腳 SDF
const fInP = pchip([-30, -14, 8, 32, 54, 70, 81], [-11.5, -13.2, -11.8, -14.0, -16.6, -15.4, -8.8]);
const fOutP = pchip([-30, -14, 8, 32, 54, 65, 76], [11.5, 13.2, 14.0, 16.0, 17.6, 15.8, 5.0]);
const fTopP = pchip([-30, -18, 4, 16, 28, 44, 60, 72, 82], [1422, 1396, 1395, 1411, 1417, 1425, 1435, 1440, 1445]);
const fFrontP = pchip([-17, -11, -4, 3, 10, 17.5], [76.5, 81.8, 80.5, 76.5, 71.2, 63.8]);
const footF = (x, r, z) => {
  const lx = x - 55.2, zc = clamp(z, -30, 82);
  const xi = fInP(zc), xo = fOutP(zc), xc = (xi + xo) / 2, rx = Math.max(3.5, (xo - xi) / 2);
  const arch = 3.2 * smooth(3, -11, lx) * Math.exp(-(((z - 12) / 16) ** 2));
  const rBot = 1451.8 - arch - 5.2 * smooth(-19, -30, z) - 2.4 * smooth(69, 82, z);
  const rTop = fTopP(zc) + 2.2 * smooth(-6, 14, lx) * smooth(10, 45, z);
  const rc = (rTop + rBot) / 2, rr = Math.max(3.5, (rBot - rTop) / 2);
  const px = (lx - xc) / rx, pr = (r - rc) / rr, exp = pr > 0 ? 3.0 : 2.1;
  let d = ((Math.abs(px) ** exp + Math.abs(pr) ** exp) ** (1 / exp) - 1) * Math.min(rx, rr);
  const zMax = fFrontP(clamp(lx, -17, 17.5)), zBack = -29.5 + 3.5 * ((lx / 14) ** 2);
  d = smax(smax(d, z - zMax, 5.2), zBack - z, 6.5);
  d = smin(d, len3((lx + 12.2) / 1.5, (r - 1392) / 5.2, (z + 4.0) / 5.2) * 1.5 - 1.5, 6.0);
  d = smin(d, len3((lx - 12.4) / 1.5, (r - 1398) / 5.2, (z + 8.5) / 5.2) * 1.5 - 1.5, 6.0);
  for (const [tx, tz, tr] of [[-11.0, 77.2, 5.4], [-4.4, 76.2, 4.4], [1.4, 72.8, 4.0], [6.8, 68.4, 3.7], [11.8, 63.0, 3.4]]) {
    d = smin(d, rod(lx, r, z, [tx, 1445.2, tz - 8, tr], [tx, 1446.3, tz, tr * 0.92]), 2.6);
  }
  return d;
};

export function bodyF(X, r, z) {
  const x = Math.abs(X);
  let d = smin(trunk(X, r, z), neckF(X, r, z), 15);
  if (r > 352 && r < 402 && z > 14) {
    d = smin(d, clavicle(x, r, z), 6.5);
    d = smax(d, 3.2 - len3(X / 1.5, (r - 369) / 1.2, (z - 49) / 1.3), 4.8);
  }
  if (r > 386 && r < 516 && z > 10) {
    const bPair = smin(breastSide(X, r, z, 1), breastSide(X, r, z, -1), 5.5);
    d = smin(d, bPair, 19);
  }
  if (r > 630 && r < 825 && z < 8) {
    d = smin(d, glute(X, r, z), 21);
    if (z < -26 && r > 680 && r < 792) {
      d += 3.0 * Math.exp(-((X / 7.8) ** 2)) * smooth(682, 726, r) * (1 - smooth(768, 790, r));
    }
  }
  if (r < 720) d = smin(d, armF(x, r, z), mix(16, 5.5, smooth(388, 418, r)));
  if (r > 650) {
    const L = legF(x, r, z);
    d = smin(d, r > 1345 ? smin(L, footF(x, r, z), 12) : L, 18);
  }
  return d;
}

/** 身體外緣曲線：供骨架權重分配使用 */
export const EDGE = pchip([340, 368, 392, 412, 435, 465, 505, 600, 740], [35, 66, 77, 81, 84, 88, 94, 124, 160]);

// 啟動快速裁切範圍（涵蓋外露皮膚與隱藏外裙時燈籠褲下緣之大腿銜接）
const NX = [0, 10.2, 21.4, 36.3, 52.1, 66.0, 75.3, 80.0];
const NY = [443.2, 441.2, 435.8, 429.0, 426.0, 428.0, 434.5, 441.5];
const neckBottom = (a) => {
  if (a >= NX[7]) return NY[7];
  let i = 0;
  while (i < 6 && a > NX[i + 1]) i++;
  return NY[i] + (NY[i + 1] - NY[i]) * Math.min(1, (a - NX[i]) / (NX[i + 1] - NX[i]));
};
const keepBody = (x, r, z) => {
  const a = Math.abs(x);
  if (r <= 368 && a <= 64) return true;
  if (z > 6 && r > 368 && r <= neckBottom(a) + 14 && a <= 82) return true;
  if (z < -10 && r >= 374 && r <= 480 && a <= 68) return true;
  if (r >= 972 && r <= 1188) return true;
  return false;
};

function clipAndMerge(parts) {
  const P = [], N = [], T = [];
  for (const m of parts) {
    const keep = m.P.map(([x, r, z]) => keepBody(x, r, z));
    const map = new Int32Array(m.P.length).fill(-1);
    const use = (i) => {
      if (map[i] < 0) { map[i] = P.length; P.push(m.P[i]); N.push(m.N[i]); }
      return map[i];
    };
    for (let i = 0; i < m.T.length; i += 3) {
      const a = m.T[i], b = m.T[i + 1], c = m.T[i + 2];
      if (keep[a] && keep[b] && keep[c]) T.push(use(a), use(b), use(c));
    }
  }
  return { P, N, T };
}

// ---------- 貼合身體表面的賽璐璐陰影與細線 ----------
const cast = (p, dir) => {
  let t = 0, q = p, best = 1e9, bq = p;
  for (let i = 0; i < 76 && t < 170; i++) {
    q = [p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t];
    const d = bodyF(...q);
    if (d < best) { best = d; bq = q; }
    if (d < 0.02) break;
    t += Math.max(0.25, d * 0.8);
  }
  for (let i = 0; i < 5 && Math.abs(best) > 0.02; i++) {
    const g = grad(bodyF, ...bq, 0.12);
    bq = bq.map((x, k) => x - g[k] * best);
    best = bodyF(...bq);
  }
  return bq;
};

const lens = (P, w, n = 22) => {
  const L = [], R = [], c = catmull(P);
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = c(Math.max(0, t - 0.04)), b = c(Math.min(1, t + 0.04)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = c(t);
    const h = (typeof w === 'function' ? w(t) : w * Math.max(0.08, Math.sin(Math.PI * t ** 0.8))) * 0.5;
    L.push([q[0] - ((b[1] - a[1]) / l) * h, q[1] + ((b[0] - a[0]) / l) * h]);
    R.unshift([q[0] + ((b[1] - a[1]) / l) * h, q[1] - ((b[0] - a[0]) / l) * h]);
  }
  return fillShape([...L, ...R]);
};
const mir = (P) => P.map(([x, y]) => [-x, y]);

const jawShadow = pchip([0, 40, 65, 85, 180], [328, 319, 303, 280, 262]);
const neckEnd = pchip([0, 30, 65, 110, 180], [351, 343, 327, 317, 315]);
const bodySkin = cel([252, 240, 226], [224, 191, 163], [10, 7, 10], { t1: 0, t2: -2.2 });
const dirN = (g) => new THREE.Vector3(g[0], -g[1], g[2]).normalize();
const front = (x, r) => { const q = cast([x, r, 120], [0, 0, -1]); return { p: q, n: dirN(grad(bodyF, ...q, 0.8)) }; };
const back = (x, r) => { const q = cast([x, r, -110], [0, 0, 1]); return { p: q, n: dirN(grad(bodyF, ...q, 0.8)) }; };
const put = (shapes, at, mat, off = 0.45, L = 2.8, name = 'body') => decal(shapes, at, { name, mat, off, L });

const makeSkin = (m) => place(
  m,
  (p) => new THREE.Vector3(p[0], GROUND - p[1], p[2]),
  (n) => new THREE.Vector3(n[0], -n[1], n[2]).normalize(),
  {
    name: 'body', mat: bodySkin, line: 1.12, mirror: true,
    bias: (p) => {
      const r = p[1];
      if (r >= 364) return 0;
      const t = Math.abs(Math.atan2(p[0], p[2]) / D2R), l = jawShadow(t), ne = neckEnd(t);
      return -4 * (1 - smooth(l - 6, l + 6, r)) - 1.25 * (1 - smooth(ne - 4, ne + 10, r));
    },
  },
);

export const CLIP_BODY = [];
let fullBuilt = false;

export function underbody() {
  const start = root.children.length;
  const m = clipAndMerge([
    nets(bodyF, [-86, 250, -70], [86, 488, 100], 2.4, 2.2, 6),
    nets(bodyF, [-98, 968, -54], [98, 1192, 46], 2.4, 2.2, 6),
  ]);
  const skin = makeSkin(m);

  const cleavSh = [[0.2, 426], [2.0, 435], [4.4, 443], [3.6, 450], [0, 453], [-3.4, 450], [-4.2, 443], [-1.8, 435], [-0.4, 427]];
  const clavShL = [[12, 381], [26, 378], [42, 374], [52, 372], [42, 379], [26, 383], [12, 385]];
  const kneeShL = [[48, 1100], [57, 1104], [66, 1100], [63, 1109], [57, 1112], [51, 1109]];
  put([fillShape(cleavSh), fillShape(clavShL), fillShape(mir(clavShL)), fillShape(kneeShL), fillShape(mir(kneeShL))], front, M.skinShade, 0.42, 2.8);

  const clavLineL = [[16, 381.2], [29, 378.0], [44, 374.2]];
  const kneeInL = [[45.5, 1089], [47.5, 1099], [46.5, 1108]], kneeOutL = [[69.5, 1086], [67.5, 1097], [68.5, 1107]];
  put([
    lens([[0, 453], [0.2, 444], [0.3, 435], [0.18, 426]], (t) => mix(0.85, 0.16, t ** 0.85)),
    lens(clavLineL, 0.62), lens(mir(clavLineL), 0.62),
    lens(kneeInL, 0.72), lens(mir(kneeInL), 0.72),
    lens(kneeOutL, 0.72), lens(mir(kneeOutL), 0.72),
  ], front, M.ink, 0.56, 2.6);

  const spineSh = [[0, 396], [3.6, 428], [3.2, 462], [2.4, 474], [0, 476], [-2.4, 474], [-3.0, 462], [-3.4, 428]];
  const scapShL = [[20, 400], [28, 414], [30, 432], [25, 444], [21, 433], [22, 416]];
  put([fillShape(spineSh), fillShape(scapShL), fillShape(mir(scapShL))], back, M.skinShade, 0.45, 2.8);

  const scapLineL = [[21, 402], [27.5, 416], [29, 430], [24.5, 442]];
  put([lens([[0, 404], [0, 440], [0, 474]], 0.65, 16), lens(scapLineL, 0.7), lens(mir(scapLineL), 0.7)], back, M.ink, 0.60, 2.6);

  for (let i = start; i < root.children.length; i++) CLIP_BODY.push(root.children[i]);

  // 服裝投影（穿衣時顯示、隱藏衣服時自動隱藏，不列入 CLIP_BODY）
  const collarSh = [[-45, 342], [45, 342], [28, 374], [-28, 374]];
  const backTopSh = [[-60, 384], [60, 384], [60, 404], [30, 402], [0, 396], [-30, 402], [-60, 404]];
  put([fillShape(collarSh)], front, M.skinShade, 0.48, 3.0, 'clothshadow');
  put([fillShape(backTopSh)], back, M.skinShade, 0.48, 3.0, 'clothshadow');

  return [skin];
}

/** 延遲建置完整無縫身體（第一次按「隱藏衣服」才執行，對開頁速度零負擔） */
export function ensureFullBody() {
  if (fullBuilt) return [];
  fullBuilt = true;
  const start = root.children.length;
  const m = nets(bodyF, [-236, 250, -90], [236, 1460, 112], 2.4, 2.2, 6);
  makeSkin(m);

  const underBustL = [[8, 473], [23, 482], [40, 486], [55, 482], [65, 473], [59, 485], [43, 491], [24, 488], [9, 478]];
  const cleavSh = [[0.2, 426], [2.0, 435], [4.8, 444], [5.8, 453], [3.2, 462], [0, 466], [-3.0, 462], [-5.5, 453], [-4.4, 443], [-1.8, 435], [-0.4, 427]];
  const clavShL = [[12, 381], [26, 378], [42, 374], [52, 372], [42, 379], [26, 383], [12, 385]];
  const navelSh = [[0, 604], [2.4, 609], [1.8, 615], [0, 617], [-2.0, 614], [-2.4, 609]];
  const kneeShL = [[48, 1100], [57, 1104], [66, 1100], [63, 1109], [57, 1112], [51, 1109]];
  put([
    fillShape(underBustL), fillShape(mir(underBustL)),
    fillShape(cleavSh),
    fillShape(clavShL), fillShape(mir(clavShL)),
    fillShape(navelSh),
    fillShape(kneeShL), fillShape(mir(kneeShL)),
  ], front, M.skinShade, 0.42, 2.8);

  const clavLineL = [[16, 381.2], [29, 378.0], [44, 374.2]];
  const bustLineL = [[11, 476], [26, 483], [43, 486], [56, 480], [62, 472]];
  const kneeInL = [[45.5, 1089], [47.5, 1099], [46.5, 1108]], kneeOutL = [[69.5, 1086], [67.5, 1097], [68.5, 1107]];
  put([
    lens([[0, 464], [0.2, 450], [0.3, 436], [0.18, 426]], (t) => mix(1.0, 0.16, t ** 0.85)),
    lens(clavLineL, 0.62), lens(mir(clavLineL), 0.62),
    lens(bustLineL, 0.56), lens(mir(bustLineL), 0.56),
    lens([[0, 606.5], [0.2, 610], [0, 613]], 0.72, 10),
    lens(kneeInL, 0.72), lens(mir(kneeInL), 0.72),
    lens(kneeOutL, 0.72), lens(mir(kneeOutL), 0.72),
  ], front, M.ink, 0.56, 2.6);

  const topFoot = (x, z) => { const q = cast([x, 1418, z], [0, 1, 0]); return { p: q, n: dirN(grad(bodyF, ...q, 0.8)) }; };
  const toeLines = [[47.6, 70.5, 47.2, 80.0], [53.7, 68.5, 53.5, 77.5], [59.3, 65.5, 59.3, 73.2], [64.5, 61.5, 64.6, 68.0]];
  put([
    ...toeLines.map(([x0, z0, x1, z1]) => lens([[x0, z0], [(x0 + x1) / 2, (z0 + z1) / 2], [x1, z1]], 0.58, 10)),
    ...toeLines.map(([x0, z0, x1, z1]) => lens([[-x0, z0], [-(x0 + x1) / 2, (z0 + z1) / 2], [-x1, z1]], 0.58, 10)),
  ], topFoot, M.ink, 0.36, 1.8);

  const spineSh = [[0, 396], [3.6, 430], [3.2, 488], [3.8, 555], [4.0, 618], [0, 632], [-3.8, 616], [-3.2, 555], [-3.0, 488], [-3.4, 430]];
  const scapShL = [[20, 400], [28, 414], [30, 432], [25, 444], [21, 433], [22, 416]];
  const dimpleL = [[17, 650], [20.5, 653], [18, 657.5], [14.5, 654]];
  const gluteShL = [[5, 766], [22, 774], [41, 774], [57, 767], [49, 780], [31, 785], [12, 780]];
  put([
    fillShape(spineSh), fillShape(scapShL), fillShape(mir(scapShL)),
    fillShape(dimpleL), fillShape(mir(dimpleL)),
    fillShape(gluteShL), fillShape(mir(gluteShL)),
  ], back, M.skinShade, 0.45, 2.8);

  const scapLineL = [[21, 402], [27.5, 416], [29, 430], [24.5, 442]];
  const gluteLineL = [[7, 770], [23, 777], [40, 777], [53, 770]];
  put([
    lens([[0, 404], [0, 468], [0, 540]], 0.65, 20),
    lens(scapLineL, 0.7), lens(mir(scapLineL), 0.7),
    lens(gluteLineL, 0.8), lens(mir(gluteLineL), 0.8),
  ], back, M.ink, 0.60, 2.6);

  // 隱藏原本的裁切身體段，無縫替換為完整身體
  for (const cm of CLIP_BODY) {
    cm.visible = false;
    cm.userData.replaced = true;
    cm.traverse((c) => c.layers.disable(0));
  }
  const added = root.children.slice(start);
  for (const am of added) am.userData.fullBody = true;
  return added;
}
