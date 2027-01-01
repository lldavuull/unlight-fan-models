// 平常的雙馬尾：每邊 7 片寬髮片（LOCKS）＋4 束短的尖髮（LEAF），左右對稱。走向、寬度、黑影都照定稿圖和官方圖量的。
// 座標是定型後的位置（fit.js 會跳過）：x 往外、y 往下（兩眼中點為 0）、z 往前；w 半寬；a 朝向（0 正前、90 外側、180 正後、270 靠脖子）。
// up：根部翻過最高點時先朝上，再慢慢轉到 a（往後走的髮片一定要加，不然在最高點會整片翻面，摺出一塊鋸齒）。根部那一點要埋在髮圈裡（髮圈是圓盤：中心 98.9, -88.9, -18.6，半厚 3.5）。
// 要調整：走向和粗細改 p 的 [x, y, z, w, a]；黑影改 INK；暗綠影子和細線改 DIM；顏色改 TONE。改完跑 tools/hair/mea_tail.py 看數字。
import { THREE, root, surf, cel, M, mix, clamp, smooth, pchip, catmull, D2R, GROUND } from './lib.js';
import { strands, flipped, rng, point, rise } from './strands.js';
const EYE = 233.6, still = { value: new THREE.Vector3(0, 0, 0) }, G0 = 130, G1 = 372; // 顏色從馬尾根部到髮尾漸深
const tone = (a, b, c, d) => { const m = cel(a, b, [10, 9, 7], { t1: 0.055, t2: -0.5, grad: [c, d, G0, G1] }); m.uniforms.uLight = still; return m; };
const TONE = { lit: tone([214, 222, 132], [168, 175, 95], [180, 189, 101], [146, 153, 78]), dim: tone([178, 186, 104], [150, 158, 84], [148, 156, 80], [126, 134, 66]) };
export const inkIn = Object.assign(M.ink.clone(), { polygonOffset: false }), shadeIn = Object.assign(M.hairShade.clone(), { polygonOffset: false }); // 內面用：不往鏡頭拉近，才不會從髮片正面透出黑點
const DEEP = 0.55; // 內面的黑影到髮片的哪裡為止
/** INK、DIM 的每一塊：[沿髮片的位置 0 根 1 尖, 橫向起, 橫向迄]（-1 靠脖子／靠前的邊，1 靠外／靠後的邊） */
const LOCKS = [
  { n: 'side', p: [[99.2, -92.7, -21.2, 3.6, 80], [122, -104, -40, 8.5, 82], [147, -89, -56, 12.6, 80], [164, -52, -67, 15, 77], [170, -8, -71, 15.4, 72], [165, 36, -68, 14.4, 64], [151, 76, -59, 12, 56], [134, 104, -52, 8, 48], [118, 118, -49, 3.8, 42], [106, 120, -47, 0.3, 38]] }, // 側面最寬的一片
  { n: 'main', p: [[99, -88, -13, 4, 14], [114, -89, -22, 8.6, 16], [130, -66, -31, 12.4, 18], [138, -28, -37, 14.4, 20], [136, 14, -40, 14.6, 20], [127, 54, -40, 13.2, 16], [120, 90, -39, 10.8, 10], [124, 121, -39.5, 7.8, 4], [138, 142, -40, 4.2, 0], [155, 148, -41, 0.3, 0]] }, // 正面主髮片
  { n: 'outer', p: [[101, -92, -15, 3.5, 44], [121, -97, -24, 7.4, 44], [142, -78, -33, 10.2, 46], [155, -42, -39, 11.6, 48], [157, -2, -42, 11.2, 46], [149, 34, -42, 9.4, 40], [137, 62, -40, 6.4, 34], [126, 78, -38, 3.2, 30], [117, 84, -36, 0.3, 26]] }, // 正面外緣：鐮刀形，較短
  { n: 'inner', tone: 'dim', p: [[95.6, -84, -13.7, 3, -34], [100, -66, -24, 6.2, -30], [102, -34, -36, 8.6, -26], [98, 0, -45, 9, -22], [88, 34, -51, 8, -20], [76, 62, -54, 5.6, -24], [66, 80, -55, 2.8, -30], [60, 88, -56, 0.3, -36]] }, // 靠臉的內側，髮尖朝脖子
  { n: 'rearOut', up: 1, p: [[95.4, -93.2, -24.9, 3, 140], [120, -105, -56, 8, 138], [145, -85, -83, 11.2, 134], [159, -44, -99, 12.6, 130], [161, 2, -106, 12, 126], [151, 44, -104, 10, 122], [143, 80, -98, 7.4, 118], [146, 107, -95, 4, 114], [160, 122, -98, 0.3, 110]] }, // 後外側，較短
  { n: 'rear', up: 1, p: [[93.8, -92.5, -26.5, 3.2, 188], [106, -103, -62, 9, 186], [122, -79, -96, 12.8, 182], [131, -32, -116, 14.2, 178], [130, 18, -124, 14.4, 176], [121, 66, -123, 13, 174], [113, 108, -116, 10.6, 172], [114, 144, -108, 7.4, 170], [126, 170, -107, 4, 168], [143, 180, -114, 0.3, 166]] }, // 正後方，最長
  { n: 'rearIn', tone: 'dim', p: [[93.9, -88, -21.9, 3, 250], [94, -76, -50, 7.4, 250], [86, -42, -76, 10.4, 250], [82, 0, -92, 11.6, 250], [78, 42, -98, 10.4, 252], [78, 78, -96, 7.4, 254], [86, 104, -92, 4, 256], [96, 116, -90, 0.3, 258]] }, // 後內側
];
/** 短的尖髮：兩頭都尖，從大髮片之間的暗隙順滑伸出，不穿刺鄰近髮片表面；on：飄動時跟著第幾片大髮片（0 起算） */
const LEAF = [
  { n: 'leafIn', on: 1, tone: 'dim', p: [[112, 30, -46, 0.5, -10], [104, 56, -50, 4.6, -14], [98, 82, -52, 5.4, -18], [98, 106, -53, 3.6, -20], [106, 124, -54, 0.3, -22]] },
  { n: 'leafOut', on: 0, p: [[160, -30, -70, 0.5, 70], [172, -2, -73, 4.6, 66], [174, 28, -72, 5.8, 60], [167, 56, -68, 4.4, 54], [162, 78, -64, 2.4, 50], [166, 94, -62, 0.3, 46]] },
  { n: 'leafLow', on: 1, p: [[126, 70, -52, 0.5, 10], [121, 98, -55, 4.8, 8], [118, 126, -56, 4.8, 6], [123, 150, -56, 2.8, 4], [136, 164, -58, 0.3, 2]] },
  { n: 'leafRear', on: 5, p: [[140, 60, -106, 0.5, 150], [136, 90, -104, 4.8, 152], [130, 118, -100, 5, 154], [130, 142, -97, 3, 156], [138, 158, -95, 0.3, 158]] },
];
const INK = {
  main: [[[0, 0.3, 0.9], [0.1, 0.45, 0.88], [0.2, 0.6, 0.86], [0.3, 0.76, 0.84], [0.38, 0.84, 0.84]]],
  outer: [[[0, -1, -0.2], [0.12, -1, -0.45], [0.24, -1, -0.72], [0.36, -1, -1]]],
  side: [[[0, -0.6, 0.3], [0.1, -0.45, 0.2], [0.22, -0.2, 0.05], [0.34, 0, 0]]],
  rearOut: [[[0, 0, 1], [0.12, 0.3, 1], [0.24, 0.65, 1], [0.36, 1, 1]]],
  rear: [[[0, -0.7, 0.2], [0.12, -0.4, 0.1], [0.24, -0.2, 0], [0.36, -0.05, -0.05]]],
};
const DIM = {
  main: [[[0.26, -1, -1], [0.42, -1, -0.62], [0.6, -1, -0.45], [0.8, -1, -0.5], [0.94, -1, -1]]],
  side: [[[0.3, 1, 1], [0.44, 0.62, 1], [0.6, 0.45, 1], [0.78, 0.5, 1], [0.92, 1, 1]]],
  outer: [[[0.3, 1, 1], [0.44, 0.6, 1], [0.6, 0.42, 1], [0.78, 0.5, 1], [0.94, 1, 1]]], // 背光的那一側
  rearOut: [[[0.4, -1, -1], [0.54, -1, -0.58], [0.7, -1, -0.42], [0.85, -1, -0.55], [0.96, -1, -1]]],
  rear: [[[0.3, -1, -1], [0.46, -1, -0.6], [0.64, -1, -0.45], [0.82, -1, -0.6], [0.94, -1, -1]]],
};
/** 蓬鬆度：每一片的厚度是寬度的幾成（橫切面是橢圓；0.22 看起來像紙片） */
const PLUMP = 0.38;
const SEP = Math.PI * 2;
/** 一片髮的形狀：f(v) 給中心、寬度方向 N、朝外方向 R、半寬 W、厚度 H */
function frame(L) {
  const c = catmull(L.p);
  return (v) => {
    const q = c(v), a = c(Math.min(1, v + 2e-3)), b = c(Math.max(0, v - 2e-3)), T = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(), th = q[4] * D2R;
    const R = new THREE.Vector3(Math.sin(th), -(L.up ?? 0) * (1 - smooth(0.06, 0.4, v)), Math.cos(th)); R.addScaledVector(T, -R.dot(T)).normalize(); const W = Math.max(0.2, q[3]);
    return { p: q, N: new THREE.Vector3().crossVectors(T, R), R, W, H: mix(0.22, PLUMP, smooth(0.02, 0.2, v)) * W + 0.4 * smooth(0, 0.2, 1 - v) };
  };
}
/** 一片髮上的細髮絲：順著髮片往下鋪滿，長短粗細不一；約四成蓋過黑影（官方圖的黑影裡夾著幾道細細的亮線），其中一半平常也畫；髮尾往兩邊分岔成兩三個尖，外側再散出一兩根。
 *  t 沿髮絲 0～1；v 沿髮片；k 橫向 -1～1 */
function hairs(L, f, big, seed, mat) {
  const R = rng(seed), list = [], Wm = Math.max(...L.p.map((q) => q[3])), e = f(1), T1 = new THREE.Vector3().crossVectors(e.R, e.N), n = Math.round((2 * Wm) / (big ? 2.7 : 3)), r = (a, b) => mix(a, b, R());
  const len = (() => { let l = 0; for (let i = 0; i < 40; i++) { const a = f(i / 40).p, b = f((i + 1) / 40).p; l += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } return l; })();
  const on = (v, k, up, dx = 0, dr = 0) => { const g = f(clamp(v, 0, 1)), c = Math.sqrt(Math.max(0.02, 1 - k * k)), x = k * g.W + dx, y = g.H * c + up + dr, o = Math.max(0, v - 1) * len, p = [g.p[0] + g.N.x * x + g.R.x * y + T1.x * o, g.p[1] + g.N.y * x + g.R.y * y + T1.y * o, g.p[2] + g.N.z * x + g.R.z * y + T1.z * o], q = new THREE.Vector3().addScaledVector(g.N, k / g.W).addScaledVector(g.R, c / g.H).normalize();
    return { p: new THREE.Vector3(p[0], GROUND - EYE - p[1], p[2]), n: new THREE.Vector3(q.x, -q.y, q.z) }; };
  for (let i = 0; i < n; i++) { // 鋪在髮片上的。暗綠離面 0.35、黑影 0.55：要嘛整條蓋過去，要嘛完全壓在底下，卡在中間會變成一點一點的
    const k0 = clamp(mix(-0.93, 0.93, (i + 0.5 + r(-0.35, 0.35)) / n), -0.95, 0.95), k1 = clamp(k0 + r(-0.16, 0.16), -0.95, 0.95), v0 = big ? r(0.11, 0.3) : r(0.02, 0.16), v1 = r(0.74, 1.0), w = r(0.4, 1.2) * (big ? 1 : 0.8), both = R() < 0.2, up = rise(both || R() < 0.25 ? 0.56 : Math.min(0.02, 0.26 - 0.62 * w)), ph = r(0, 6.3), am = r(0.02, 0.06);
    list.push({ n: 34, w, h: 0.62, both, shape: point(0.16, 0.5), bias: 0.3, at: (t) => { const v = mix(v0, v1, t); return on(v, clamp(mix(k0, k1, t) + am * Math.sin(ph + 5 * t), -0.96, 0.96), up(t)); } }); }
  for (const [q, a] of big ? [[-1, r(4.2, 6.4)], [1, r(3.6, 5.8)]] : [[R() < 0.5 ? -1 : 1, r(2.8, 4.4)]]) { // 髮尾分岔：貼著髮片下來，靠近尖端微往外分出不刺入鄰片
    const k0 = q * r(0.45, 0.8), v0 = r(0.3, 0.45), v1 = r(0.9, 1.04), lv = r(0.62, 0.78), w = r(1.7, 2.3) * (big ? 1 : 0.7), dr = r(0.2, 2.2);
    list.push({ n: 34, w, h: 0.6, shape: point(0.25, 0.42), bias: 0.3, both: 1, free: () => 0.7, at: (t) => { const v = mix(v0, v1, t), z = smooth(lv, 1.08, v) ** 1.4; return on(v, mix(k0, q * 0.86, smooth(v0, lv, v)), 0.1, q * a * z, dr * z); } }); }
  for (const q of big ? [-1, 1] : []) { // 外側散開的一兩根：從側邊出去，繞一道淺淺的弧再收回來
    if (R() < 0.62) continue; const v0 = r(0.1, 0.3), v1 = r(0.72, 0.97), a = r(2.6, 4.6), w = r(0.32, 0.5), dr = r(-1, 1.5);
    list.push({ n: 34, w, h: 0.8, shape: point(0.12, 0.5), bias: 0.3, both: 1, at: (t) => { const z = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.02)) ** 1.2; return on(mix(v0, v1, t), q * 0.92, 0.1, q * a * z, dr * z); } }); }
  const m = strands(list, { mat }); if (m) Object.assign(m.userData, { done: true, on: L.on }); return m;
}
/** 建出兩邊的馬尾（名稱 tail＝髮片、part＝貼在髮片上的黑影、strand＝細髮絲；rig_hair.js 靠名稱和列數分配骨頭） */
export function tails() {
  const put = (s, f, x, y) => [s * (f.p[0] + f.N.x * x + f.R.x * y), EYE + f.p[1] + f.N.y * x + f.R.y * y, f.p[2] + f.N.z * x + f.R.z * y], add = (o, on) => Object.assign(surf(o).userData, { done: true, on });
  const done = new Map(); for (const s of [1, -1]) {
    for (const [L, big] of [...LOCKS.map((l) => [l, 1]), ...LEAF.map((l) => [l, 0])]) {
      const f = frame(L), nv = big ? 90 : 50;
      add({ name: 'tail', mat: TONE[L.tone ?? 'lit'], nu: big ? 24 : 14, nv, closed: true, wind: s < 0, line: big ? 1.5 : 1.3, lineV: (v) => mix(0.4, 1, smooth(0, 0.1, 1 - v)) * (big ? mix(0.15, 1, smooth(0, L.p[2][2] < -75 ? 0.36 : 0.14, v)) : smooth(0.02, 0.25, v)), bias: 0.3, S: (u, v) => { const g = f(v), a = u * SEP; return put(s, g, g.W * Math.cos(a), g.H * Math.sin(a)); } }, L.on);
      const back = (w, up) => (u, v) => { const t = Math.min(v, 0.999), g = f(t), k = mix(-0.86, 0.86, u) * w(t); return put(s, g, k * g.W, -(g.H * Math.sqrt(1 - k * k) + up * smooth(0, 0.1, 1 - v))); };
      add({ name: 'tail', mat: shadeIn, nu: big ? 12 : 6, nv, line: 0, S: back(() => 1, 0.4) }); // 內面：深綠，兩側留一道亮邊
      if (big) add({ name: 'part', mat: inkIn, nu: 12, nv: 60, line: 0, S: ((q) => (u, v) => q(u, v * DEEP))(back((v) => 0.02 + 0.98 * smooth(0, 1, (DEEP - v) / 0.42), 0.75)) }); // 黑只留在根部，往下收尖
      for (const [set, mat, lift] of [[DIM[L.n], M.hairShade, 0.35], [INK[L.n], M.ink, 0.55]]) for (const w of set ?? []) {
        const V0 = w.map((q) => q[0]), A = pchip(V0, w.map((q) => q[1])), B = pchip(V0, w.map((q) => q[2])), v0 = V0[0], v1 = V0.at(-1);
        add({ name: 'part', mat, line: 0, nu: 10, nv: Math.max(12, Math.round((v1 - v0) * 80)), S: (q, t) => { const v = mix(v0, v1, t), g = f(v), k = clamp(mix(A(v), B(v), q), -1, 1); return put(s, g, k * g.W, g.H * Math.sqrt(1 - k * k) + lift * (1 - 0.7 * Math.abs(k) ** 6)); } });
      }
      { const mat = TONE[L.tone ?? 'lit'], m = done.get(L); if (m) { const fm = flipped(m, { mat }); if (fm) Object.assign(fm.userData, m.userData); } else { const nm = hairs(L, f, big, 11 + done.size, mat); if (nm) done.set(L, nm); } } // 右邊直接翻過去
    }
    // 髮片之間的深處：整塊黑，往下分成尖的
    const C = catmull([[99, -88, -20, 9], [114, -90, -40, 9], [128, -62, -58, 10], [130, -20, -68, 9], [124, 20, -72, 6.5], [118, 48, -72, 0.3]]);
    add({ name: 'tail', mat: inkIn, nu: 20, nv: 40, closed: true, line: 0, S: (u, v) => { const q = C(v), a = u * SEP; return [s * (q[0] + q[3] * Math.cos(a)), EYE + q[1], q[2] + 1.25 * q[3] * Math.sin(a)]; } });
  }
}
