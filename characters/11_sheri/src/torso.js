import { surf, strap, ink, leaf, taper, profile, loft, tube, tubeS, solid, frame, T, normalAt, cel, flat, M, V, THREE, mix, clamp, smooth, pchip, catmull, D2R, GROUND, mirrorAt, root, tone } from './lib.js';
import { paths, fillEven, strokeShape, decal, over, flatOver, hex } from './decal.js'; import { cover, dots } from './cover.js';
// ---------- 軀幹服裝外殼（寬度取自正面、深度取自側面並修成自然束腰弧線；胸口與背面皆為真實開孔，直接露出統一身體 body，不再重複建皮膚） ----------
const torsoBase = profile([
  [334, 0, 36, 33, -36, 2.1], [345, 0, 60, 40, -42, 2.1], [356, 0, 82, 47, -48, 2.2], [370, 0, 90, 54, -54, 2.3],
  [390, 0, 93, 60.5, -58.5, 2.4], [420, 0, 98.5, 68.5, -59.5, 2.55], [446, 0, 102.5, 74.0, -56.5, 2.6],
  [468, 0, 97.5, 73.5, -52.5, 2.5], [486, 0, 87, 68.5, -47.5, 2.4], [504, 0, 79, 65.5, -43.5, 2.35],
  [526, 0, 73.5, 63.5, -40.5, 2.3], [548, 0, 71, 62.5, -38.5, 2.3], [575, 0, 74, 63.5, -40.5, 2.3],
  [600, 0, 81, 65.5, -46.0, 2.3], [630, 0, 89, 69.0, -54.0, 2.3], [660, 0, 91, 72.5, -60.0, 2.3],
]);
export const torso = {
  ...torsoBase,
  at: (th, r, off = 0) => {
    const p = torsoBase.at(th, r, off), c = Math.cos(th * D2R);
    if (c > 0 && r > 375 && r < 525) {
      const x = p[0], ax = Math.abs(x), side = Math.min(1, c * 1.45);
      // 垂直：上緣順滑、下緣圓潤填充進束腰；水平：左右對稱平滑雙峰（x=0 處 C∞ 平滑無折痕）、內側飽滿填滿、外峰自然微外展，中間收成緊緻胸溝（r>=474 歸零不干擾拉鍊頭）
      const vProf = r < 458 ? Math.exp(-(((r - 458) / 42) ** 2)) : Math.exp(-(((r - 458) / 31) ** 2.4));
      const lobe = (d) => (d < 0 ? Math.exp(-((-d / 46) ** 2)) : Math.exp(-((d / 36) ** 2)));
      const hProf = lobe(x - 52) + lobe(-x - 52);
      const vCleft = r < 442 ? Math.exp(-(((r - 442) / 26) ** 2)) : Math.exp(-(((r - 442) / 16) ** 2)) * smooth(474, 462, r);
      const cleft = -8.5 * Math.exp(-((x / 13) ** 2)) * vCleft;
      p[2] += side * (23.5 * hProf * vProf + cleft);
      p[0] += Math.sign(x) * side * 9.0 * hProf * vProf * smooth(12, 38, ax);
    }
    return p;
  },
};
const rowsV = [334, 660];
const CO = { t1: -0.1, t2: -0.75 }, clothC = (c, k) => { const v = hex(c); return over(cel(v, v.map((x, i) => x * [0.672, 0.627, 0.72][i]), [13, 7, 19], CO), k); };
// 胸衣頂緣與前襟開孔線：讓前身衣料外殼只包覆真正有布料的區域，胸口開窗直接露出統一身體
const neckRow = pchip([0, 11, 23, 39, 56, 71, 81, 86], [443.2, 441.2, 435.8, 429, 426, 428, 434.5, 441.5]);
const frontPts = paths('M486 20 L462 110 C410 198 362 285 344 378 C344 415 366 458 396 496')[0];
const frontTh = (r) => {
  const Y = 30 + 3 * (r - 330); let X = frontPts[0][0];
  if (Y >= frontPts.at(-1)[1]) X = frontPts.at(-1)[0];
  else for (let i = 0; i < frontPts.length - 1; i++) { const [x0, y0] = frontPts[i], [x1, y1] = frontPts[i + 1]; if (Y >= y0 && Y <= y1) { X = mix(x0, x1, (Y - y0) / (y1 - y0 || 1)); break; } }
  return Math.asin(Math.min(1, (Math.max(0, (603 - X) / 3) / torso.f[1](r)) ** (torso.f[4](r) / 2))) / D2R;
};
// 前身下半外殼（白胸衣頂緣 NECK 以下至束腰底 660 列，不含上方裸胸皮膚）
surf({
  name: 'torso_front', mat: clothC('#f3f3f6', 0), nu: 140, nv: 96, line: 1.4, ext: true, ref: [0, 540, 20],
  S: (u, v) => {
    const s = u * 2 - 1, th = 90 * Math.sign(s) * Math.abs(s) ** 1.45;
    const ax = Math.min(86, torso.f[1](440) * Math.abs(Math.sin(th * D2R)) ** (2 / torso.f[4](440)));
    return torso.at(th, mix(neckRow(ax) + 1.0, rowsV[1], v));
  },
});
// 白胸衣上緣內折布邊（緊貼花邊後方往內貼向身體，俯視也不留中空縫隙）
surf({
  name: 'torso_front', mat: clothC('#f3f3f6', 0), nu: 84, nv: 4, line: 0, ref: [0, 450, 0],
  S: (u, v) => {
    const x = mix(-84, 84, u), r = neckRow(Math.abs(x)) + 1.0;
    const th = (Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / torso.f[1](r)) ** (torso.f[4](r) / 2)))) / D2R;
    return torso.at(th, r + v * 1.4, mix(0.4, -3.2, v));
  },
});
// 左右紫色前襟立體外殼（具實體布厚 2.2 px，開襟邊緣服貼收向統一身體胸口）
for (const s of [1, -1]) {
  surf({
    name: 'jacket_side', mat: clothC('#743b96', 0), nu: 32, nv: 56, thick: 2.2, line: 1.4, ref: [0, 420, 0],
    S: (u, v) => {
      const r = mix(334, 496, v), t = mix(frontTh(r), 90, u);
      return torso.at(s * t, r, 0.25 * mix(1, -0.4, smooth(76, 90, t)));
    },
  });
}
{ // 上身前面的衣料：一片片貼著外殼的實體網格（座標＝正面上身 3x 裁切圖；裸胸與胸溝已改由統一身體 body 直接呈現）
  const PK = 1.5, prm = ([X, Y]) => { const x = (X - 603) / 3, r = clamp(330 + (Y - 30) / 3, ...rowsV), hw = torso.f[1](r), k = torso.f[4](r); return [Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / hw) ** (k / 2))) / D2R * PK, r]; };
  const dense = (P) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 9); return Array.from({ length: n }, (_, j) => [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]); });
  const at = (a, r) => { const t = a / PK, p = torso.at(t, r), e = 1.2, n = V(torso.at(t + e, r)).sub(V(torso.at(t - e, r))).cross(V(torso.at(t, r - e)).sub(V(torso.at(t, r + e)))).normalize(); if (n.z * Math.cos(t * D2R) + n.x * Math.sin(t * D2R) < 0) n.negate(); n.x *= smooth(0, 7, Math.abs(t)); n.normalize(); return { p, n }; };
  let k = 3; const mir = (P) => P.map(([x, y]) => [1206 - x, y]);
  const lift = (m) => Object.assign(m, { polygonOffsetFactor: -0.04 * k, polygonOffsetUnits: -k });
  const put = (sh, c) => { k++; decal(sh, at, { name: 'cloth', mat: lift(c === '#0b0710' ? flatOver(hex(c), k) : clothC(c, k)), off: ((o) => (a) => o * mix(1, 0.08, smooth(76, 90, Math.abs(a / PK))))(0.14 + 0.085 * k + (k > 6 ? 0.22 : 0)), L: 4.5 }); };
  const S = (s, c, w, two) => { const L = paths(s).flatMap((P) => (two ? [P, mir(P)] : [P])); if (c) put(L.map((P) => fillEven(dense(P).map(prm), 3)), c); if (w) put(L.map((P) => { const closed = /Z/.test(s); return strokeShape((closed ? dense(P) : dense(P).slice(0, Math.max(2, dense(P).length - Math.ceil(Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) / 9) + 1))).map(prm), w * 0.2, closed); }), '#0b0710'); };
  // 胸衣一帶直接用單位座標 [x, 列]（靠中線的地方，角度座標會把線條撐粗）
  const atX = (x, r) => at(Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / torso.f[1](r)) ** (torso.f[4](r) / 2))) / D2R * PK, r), step = (P, d) => P.flatMap((p, i) => { if (i === P.length - 1) return [p]; const q = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / d)); return Array.from({ length: n }, (_, j) => [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]); });
  const Q = (P, n = 8) => { const c = catmull(P), m = (P.length - 1) * n; return Array.from({ length: m + 1 }, (_, i) => c(i / m)); }, half = (P, n) => { const h = Q(P, n); return [...h, ...h.map(([x, r]) => [-x, r]).reverse().slice(1)]; };
  const halves = (P) => [1, -1].map((s) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], a = p[0] * s >= 0, b = q[0] * s >= 0; return [...(a ? [p] : []), ...(a !== b ? [[0, mix(p[1], q[1], p[0] / (p[0] - q[0]))]] : [])]; })).filter((P) => P.length > 2); // 胸口正中是一道折線，沿著它切開，三角形才不會跨過去露出底下那層
  const fill = (L, c) => { k++; const o0 = 0.24 + 0.095 * k; decal(L.flatMap(halves).map((P) => fillEven(step([...P, P[0]], 2.2).slice(0, -1), 2.2)), atX, { name: 'cloth', mat: lift(c === '#0b0710' ? flatOver(hex(c), k) : clothC(c, k)), off: (x, r) => o0 * mix(1, 0.04, smooth(0.84, 0.96, Math.abs(x) / torso.f[1](r))), L: 2.6 }); };
  // 兩端收尖的細線片（用於胸衣細褶等細節，直接回傳閉合輪廓點）
  const ribbonX = (P, w, n = 18) => {
    const c = catmull(P), L = [], R = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = c(Math.max(0, t - 0.03)), b = c(Math.min(1, t + 0.03)), q = c(t), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const hw = (typeof w === 'function' ? w(t) : w * Math.sin(Math.PI * t) ** 0.75) * 0.5;
      const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      L.push([q[0] + nx * hw, q[1] + ny * hw]); R.unshift([q[0] - nx * hw, q[1] - ny * hw]);
    }
    return [...L, ...R];
  };
  const mirX = (P) => P.map(([x, r]) => [-x, r]).reverse();

  // 胸衣：照官方 R1／R3 飽滿圓潤寬胸型；底角收在垂直開襟內側（±68），不會在腰側透出白塊
  const NECK = [[-86, 441.5], [-81, 434.5], [-71, 428], [-56, 426], [-39, 429], [-23, 435.8], [-11, 441.2], [0, 443.2]];
  const TOP = [[-69, 485.2], [-50, 482.2], [-25, 480.3], [0, 480]];
  const UNDER = [[-66, 486], [-74, 480], [-77.5, 473], [-76.5, 465.5], [-70, 459.8], [-58.5, 457.2], [-45, 457.8], [-31, 460.8], [-19, 464.8], [-9, 468.8], [0, 470.8]];
  const GREY = [[-68, 486], [-77, 479.5], [-81.5, 471], [-81, 462.5], [-74.5, 454.8], [-61.5, 450.8], [-46, 450.3], [-31.5, 452], [-19, 454.8], [-9, 456], [0, 456.4]];
  fill([[...half(NECK), [78, 466], [68, 490], [-68, 490], [-78, 466]]], '#f3f3f6');
  { // 灰紫陰影：原有下緣寬拱灰影＋左右罩杯上的直向抓褶淡影
    const gMid = ribbonX([[0.4, 443.5], [0.6, 454], [0.3, 466]], (t) => mix(4.6, 2.4, t), 12);
    const g1 = ribbonX([[19.5, 438.5], [17.5, 447.5], [14.5, 458]], (t) => 2.8 * Math.sin(Math.PI * t) ** 0.6, 12);
    const g2 = ribbonX([[38, 431.2], [36.5, 442.5], [33.5, 454]], (t) => 3.0 * Math.sin(Math.PI * t) ** 0.6, 12);
    const g3 = ribbonX([[56.5, 427.8], [57, 440.5], [54.5, 453.5]], (t) => 3.2 * Math.sin(Math.PI * t) ** 0.6, 12);
    const g4 = ribbonX([[72.5, 431], [75, 443.5], [74, 459]], (t) => 3.6 * Math.sin(Math.PI * t) ** 0.55, 12);
    fill([half(GREY), gMid, g1, mirX(g1), g2, mirX(g2), g3, mirX(g3), g4, mirX(g4)], '#c3bdd0');
  }
  fill([half(UNDER)], '#0b0710');
  { // 兩胸之間的黑褶＋橫褶＋胸衣白布細緻抓褶線
    const cFold1 = Q([[-21.5, 453.2], [-7.5, 454.2], [7.5, 453.8], [22.5, 452.6], [13, 458.2], [5.4, 463], [0.5, 465.4], [-4.4, 463], [-12, 458.4], [-21.5, 453.2]], 6);
    const cFold2 = [[-17.5, 445.6], [-5, 446.6], [7.5, 446.4], [21.5, 445.4], [18.5, 448.4], [22.5, 450.8], [9.6, 449.2], [-2.5, 447.9]];
    const seamC = ribbonX([[0, 443.4], [0, 445.0], [0, 446.2]], (t) => mix(0.65, 0.2, t), 8);
    const p1 = ribbonX([[20.5, 439.5], [19.0, 446.2], [17.0, 452.2]], (t) => 0.55 * Math.sin(Math.PI * t) ** 0.75, 10);
    const p2 = ribbonX([[39, 433.0], [37.8, 441.8], [35.6, 449.8]], (t) => 0.58 * Math.sin(Math.PI * t) ** 0.75, 10);
    const p3 = ribbonX([[57.5, 429.8], [58.2, 439.2], [56.2, 448.6]], (t) => 0.60 * Math.sin(Math.PI * t) ** 0.75, 10);
    const p4 = ribbonX([[73, 433.5], [75, 443.5], [73.5, 453.5]], (t) => 0.65 * Math.sin(Math.PI * t) ** 0.75, 10);
    // 領緣花邊根部細抓褶刻度
    const ticks = [-67, -49, -30, -12, 12, 30, 49, 67].map((x) => {
      const ax = Math.abs(x); let r = 443;
      for (let i = 0; i < NECK.length - 1; i++) { const [x0, y0] = NECK[i], [x1, y1] = NECK[i + 1]; if (-x0 >= ax && ax >= -x1) { r = mix(y0, y1, (-x0 - ax) / (-x0 + x1)); break; } }
      return ribbonX([[x, r + 0.8], [x * 0.99, r + 3.4]], (t) => 0.48 * (1 - t * 0.75), 6);
    });
    fill([cFold1, cFold2, seamC, p1, mirX(p1), p2, mirX(p2), p3, mirX(p3), p4, mirX(p4), ...ticks], '#0b0710');
  }
  { // 外套前襟（照官方側視與正視：從領下直順往下切入束腰上緣，側面呈筆直斜線與垂直下段，不往後彎鉤）＋束腰上緣
    const front = paths('M250 20 L486 20 L462 110 C410 198 362 285 344 378 C344 415 366 458 396 496')[0], top = Q(TOP).map(([x, r]) => [603 + 3 * x, 30 + 3 * (r - 330)]), edge = step(front.slice(1), 9);
    put([[...front.slice(0, -1), ...top, [603, 1200], [250, 1200]]].flatMap((P) => [P, mir(P)]).map((P) => fillEven(dense(P).map(prm), 3)), '#743b96');
    // 束腰深紫中間影（三階賽璐璐；胸側外襟保持乾淨直順，不畫彎鉤）
    S('M402 496 L422 496 L418 1060 L388 1060Z', '#4e256c', 0, 1);
    put([edge, mir(edge)].map((P) => strokeShape(P.map(prm), 1.6)), '#0b0710');
    // 外套前襟內側車線（沿直順開襟往外留在紫衣上）＋束腰公主線車縫（命名為 seam，精緻模式自動顯示虛線車縫）
    const seamIn = front.slice(1).map(([X, Y]) => [X - 11, Y]);
    const prinL = [[526, 488], [534, 580], [538, 690], [536, 820], [528, 960]];
    const crease = [[466, 616], [516, 612], [568, 614]];
    const crease2 = [[464, 766], [514, 762], [566, 765]];
    { k++; const offS = ((o) => (a) => o * mix(1, 0.08, smooth(76, 90, Math.abs(a / PK))))(0.14 + 0.085 * k + 0.22);
      decal([seamIn, mir(seamIn), prinL, mir(prinL)].map((P) => strokeShape(step(P, 9).map(prm), 0.72)), at, { name: 'seam', mat: lift(flatOver(hex('#0b0710'), k)), off: offS, L: 4.5 }); }
    put([crease, mir(crease), crease2, mir(crease2)].map((P) => strokeShape(step(P, 9).map(prm), 0.55)), '#0b0710');
  }
  { // 側腰墨影：上端接胸下陰影，往下收成一道弧形的折影
    const c1 = catmull([[62, 503], [54, 512], [58, 532], [57, 560], [61, 590], [58, 622], [62, 655]]), c2 = catmull([[74, 503], [86, 512], [79, 535], [77, 562], [81, 592], [76, 625], [70, 655]]), A = Array.from({ length: 41 }, (_, i) => i / 40), P = [...A.map(c1), ...A.map((t) => c2(1 - t))];
    put([1, -1].map((s) => fillEven(P.map(([t, r]) => [s * Math.min(90, t) * PK, r]), 3)), '#0b0710');
  }
  for (const s of ['M443 640 L443 690', 'M443 780 L443 840']) S(s, null, 5, 1);
  // 前中拉鍊：深色拉鍊帶外緣車線＋金屬鍊身＋交錯齒紋
  S('M593 484 L613 484 L613 1100 L593 1100Z', '#b4b2b8', 4.5);
  {
    const teeth = [];
    for (let r = 486; r < 656; r += 3.6) {
      const sgn = Math.round(r / 3.6) % 2 === 0 ? 1 : -1;
      teeth.push([[sgn * 0.2, r], [sgn * 2.5, r], [sgn * 2.5, r + 1.4], [sgn * 0.2, r + 1.4]]);
    }
    // 細拉鍊中心縫＋交錯金屬齒暗縫
    const zGap = [[-0.45, 484], [0.45, 484], [0.45, 658], [-0.45, 658]];
    const zSeamL = [[-5.6, 484], [-4.8, 484], [-4.8, 658], [-5.6, 658]];
    const zSeamR = [[4.8, 484], [5.6, 484], [5.6, 658], [4.8, 658]];
    k++; decal([zGap, zSeamL, zSeamR, ...teeth].map((P) => fillEven(P, 2.5)), atX, { name: 'cloth', mat: lift(flatOver(hex('#0b0710'), k)), off: 0.14 + 0.085 * k + 0.22, L: 3.8 });
  }
  // 胸口花邊：一條連續的扇形荷葉，根部壓在白布上緣，隨加寬胸圍擴至 17 瓣（每瓣寬維持官方約 9）
  const lace = cel([246, 246, 248], [196, 190, 210], [18, 14, 24], { t1: -0.5, t2: -1.4 }), full = half(NECK).filter((p) => Math.abs(p[0]) < 84.5).map(([x, r]) => prm([603 + 3 * x, 30 + 3 * (r - 330)]));
  const len = [0]; for (let i = 1; i < full.length; i++) len.push(len[i - 1] + Math.hypot((full[i][0] - full[i - 1][0]) / PK * 1.4, full[i][1] - full[i - 1][1]));
  const tot = len.at(-1), walk = (u) => { const d = clamp(u, 0, 1) * tot; let i = 1; while (i < full.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1]); return [mix(full[i - 1][0], full[i][0], t), mix(full[i - 1][1], full[i][1], t)]; }, N = 17;
  const lift3 = (q, d) => { const { p, n } = at(...q); return [p[0] + n.x * d, p[1] - n.y * d, p[2] + n.z * d]; };
  surf({ name: 'lace', mat: lace, nu: N * 24, nv: 8, thick: 0.7, line: 1, lineV: (v) => smooth(0.05, 0.4, v), ref: [0, 440, 0], S: (u, v) => {
    const q = walk(u), w = Math.abs(Math.sin(u * N * Math.PI)), h = 3 + 4.6 * w ** 0.5, up = (v * 1.06 - 0.24) * h; // 0.24 以下塞在白布前緣
    return lift3([q[0], q[1] - up], (0.25 + 0.75 * smooth(0.05, 0.4, v) + v * (0.3 + 0.5 * w) + 0.5 * Math.sin(Math.PI * v)) * smooth(0.012, 0.045, Math.min(u, 1 - u))); } }); // 兩端塞進前襟底下
  // 每個花邊扇瓣中央一顆細繡孔（近看更有蕾絲質感）
  const laceAt = (u, v, o = 0) => { const q = walk(u), w = Math.abs(Math.sin(u * N * Math.PI)), h = 3 + 4.6 * w ** 0.5, up = (v * 1.06 - 0.24) * h;
    return lift3([q[0], q[1] - up], (0.25 + 0.75 * smooth(0.05, 0.4, v) + v * (0.3 + 0.5 * w) + 0.5 * Math.sin(Math.PI * v)) * smooth(0.012, 0.045, Math.min(u, 1 - u)) + o); };
  const laceHoles = []; for (let i = 0; i < N; i++) laceHoles.push([(i + 0.5) / N, 0.58, 0.011, 0.14]);
  dots(laceAt, laceHoles, { off: 0.35, n: 8, mat: M.whiteShade, name: 'lacehole' });
}
// ---------- 背面：露背 ----------
// 雪莉沒有正背面的官方圖，構造照雙胞胎姊姊多妮妲的登場立繪和「異質者」：短外套只到肩胛上緣，底下露背，再來是胸衣的白邊和綁繩，最後才是束腰
const bx = (x, r) => 180 - (Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / torso.f[1](r)) ** (torso.f[4](r) / 2)))) / D2R, BK = (x, r, o = 0) => torso.at(bx(x, r), r, o), B = (t, r, o) => torso.at(180 + t, r, o); // BK：用 x（她的左邊為正）指定背面的位置
const HOLE = { top: (x) => 397 - 9 * (1 - (x / 62) ** 2), bot: 489.5, x0: 62, x1: 55 }; // 露背的範圍：上緣中間略高，下緣就是束腰上緣，兩側是公主線
{ // 外套背面：繞著露背的洞一圈圈往外鋪，洞口才是真的布邊、有厚度
  const { top, bot, x0, x1 } = HOLE, cut = [0, 0.32, 0.5, 0.82, 1], seg = (u) => { u = ((u % 1) + 1) % 1; let i = 0; while (u >= cut[i + 1]) i++; return [i, (u - cut[i]) / (cut[i + 1] - cut[i])]; };
  const inner = (i, k) => { const q = [[mix(x0, -x0, k), 0], [-mix(x0, x1, k), mix(top(x0), bot, k)], [mix(-x1, x1, k), bot], [mix(x1, x0, k), mix(bot, top(x0), k)]][i]; if (!i) q[1] = top(q[0]); return [bx(...q), q[1]]; }, outer = (i, k) => [[mix(90, 270, k), rowsV[0]], [270, mix(...rowsV, k)], [mix(270, 90, k), rowsV[1]], [90, mix(rowsV[1], rowsV[0], k)]][i];
  surf({ name: 'torso_back', mat: M.coat, nu: 220, nv: 26, line: 1.4, closed: true, thick: 2, ref: [0, 500, 20], S: (u, v) => { const [i, k] = seg(u), a = inner(i, k), b = outer(i, k), w = v ** 1.25; return torso.at(mix(a[0], b[0], w), mix(a[1], b[1], w)); } });
  // 露背開口周圍的細車縫線
  const trimTop = Array.from({ length: 17 }, (_, i) => { const x = mix(-x0 - 4, x0 + 4, i / 16); return [x, top(clamp(x, -x0, x0)) - 4.2]; });
  ink(BK, trimTop, 1.0, { p: 1, n: 32, off: 0.65 });
  for (const s of [1, -1]) ink(BK, [[s * (x0 + 4), top(x0) - 4], [s * (mix(x0, x1, 0.5) + 4), mix(top(x0), bot, 0.5)], [s * (x1 + 4), bot - 1]], 1.0, { p: 1, n: 24, off: 0.65 });
}
  // 露背開孔直接露出統一身體 body 的真實背部（原本的 backskin 已移除，外套上緣投影在 underbody.js 作為 clothshadow）
{ // 胸衣的後緣：白邊中間一個小缺口，金屬雞眼穿過交叉綁帶＋微垂繩尾＋布面細褶
  const C = (x, r, o = 0) => BK(x, r, o - 1.8), up = pchip([0, 4, 10, 22, 42, 66], [466.5, 463.4, 461.2, 460, 458.4, 456]), cord = cel([226, 222, 234], [196, 190, 210], [18, 14, 24], { t1: -0.5, t2: -1.4 });
  surf({ name: 'chemise', mat: M.white, nu: 60, nv: 6, thick: 0.8, line: 1.1, ref: [0, 475, 0], S: (u, v) => { const x = mix(66, -66, u); return C(x, mix(up(Math.abs(x)), 496, v)); }, bias: tone((u) => clamp((38 - mix(66, -66, u)) / 7, -0.35, 0.35), 0.02) });
  // 白布上緣滾邊細縫＋左右拉褶細線
  ink(C, [[0, 467], [0, 478], [0, 494]], 1.6, { p: 1, n: 20, off: 0.5 });
  for (const s of [1, -1]) {
    ink(C, [[s * 14, 471], [s * 26, 472.5], [s * 39, 470.5]], 0.75, { p: 1, n: 14, off: 0.45 });
    ink(C, [[s * 15, 482], [s * 28, 483.2], [s * 42, 481.5]], 0.75, { p: 1, n: 14, off: 0.45 });
  }
  const eyes = [[8.6, 469.6], [-8.6, 469.6], [8.6, 482.4], [-8.6, 482.4]];
  dots(C, eyes.map(([x, r]) => [x, r, 2.5, 2.5]), { off: 0.42, n: 12, mat: M.metal, name: 'eyelet' });
  dots(C, eyes.map(([x, r]) => [x, r, 1.35, 1.35]), { off: 0.56, n: 10 });
  for (const s of [1, -1]) {
    strap(C, [[-8.6 * s, 469.6], [0, 476], [8.6 * s, 482.4]], 2.5, { mat: cord, off: s > 0 ? 2.1 : 1.2, thick: 1, line: 0.9, n: 16, name: 'lacing' });
    strap(C, [[8.6 * s, 482.4], [5.4 * s, 486.8], [2.4 * s, 489.2]], 1.9, { mat: cord, off: 1.5, thick: 0.8, line: 0.75, n: 10, name: 'lacing' });
  }
}
ink(B, [[0, 345], [0, 366], [0, 387]], 1.8, { p: 1, n: 24 }); ink(B, [[0, 491], [0, 565], [0, 640]], 1.8, { p: 1, n: 40 });
{ const R = pchip([0, 14, 33, 50, 70, 91, 118, 146, 180], [480, 480.4, 482, 484.4, 487.2, 489, 488.6, 490, 491]); // 束腰上緣：一整圈的線，前面要高過疊著的衣料，側面、背面貼身
  surf({ name: 'ink', mat: M.ink, nu: 240, nv: 2, line: 0, closed: true, ref: [0, 485, 20], S: (u, v) => { const t = u * 360, a = Math.min(t, 360 - t); return torso.at(t, R(a) + (v - 0.5) * 1.9, mix(1.9, 0.6, smooth(75, 92, a))); } }); }
for (const s of [1, -1]) { ink(B, [[s * 34, 492], [s * 30, 560], [s * 34, 640]], 2, { p: 1, n: 40 }); ink(B, [[s * 68, 420], [s * 62, 500], [s * 66, 560]], 12, { p: 1, n: 40 }); ink(B, [[s * 10, 578], [s * 25, 572], [s * 42, 580]], 6); }
