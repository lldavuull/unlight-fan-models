import { surf, strap, ink, leaf, profile, loft, solid, frame, T, cel, flat, M, V, THREE, mix, clamp, smooth, D2R, GROUND, mirrorAt, tone, shadeArc, lit } from './lib.js';
import { buckle } from './buckle.js'; import { cover, dots, lift } from './cover.js';
// ---------- 腿、靴 ----------
const leg = profile([[960, 53, 33, 39, -37], [1000, 54.5, 30, 35, -34], [1050, 56, 28.5, 32, -32], [1090, 57, 28, 30.5, -32], [1118, 58.5, 28, 25, -36], [1160, 60, 30, 22, -45]]);
// [row, 中心x, 半寬, 前z, 後z, 次數]：小腿肚自然對齊腿部重力鉛垂線，腳踝收細，鞋頭圓而高
const bootP = profile([[1149, 60.5, 34, 26, -49, 2.1], [1172, 61, 34.5, 25, -53, 2.1], [1200, 60.8, 33.8, 23.5, -54, 2.1], [1235, 59.5, 30.5, 21, -50.5, 2.1], [1275, 58, 26.2, 18.5, -43.5, 2.1], [1310, 57, 23, 17, -38, 2.1], [1340, 56.5, 22, 17.5, -35.5, 2.1], [1362, 56, 22, 19.5, -36.5, 2.1], [1378, 55.5, 23.2, 27, -40, 2.1], [1392, 55.2, 25.5, 40, -44, 2.15], [1402, 55, 27.8, 56, -46.5, 2.2], [1409, 54.8, 29.4, 73, -48, 2.2], [1416, 54.6, 31.2, 88, -49, 2.25], [1425, 54.5, 33, 101, -49.5, 2.3], [1438, 54.5, 34.4, 109, -50, 2.3], [1456, 54.5, 34.8, 111, -50, 2.3]]);
const boot = { ...bootP, at: (t, r, o = 0) => { // 腳踝皺褶（一圈圈不等高的鼓起）＋足弓收腰
  const a = t * D2R, w = smooth(1352, 1368, r) * (1 - smooth(1385, 1404, r)), p = bootP.at(t, r, o + 1.5 * w * Math.sin((r + 5 * Math.cos(a) + 3 * Math.sin(2 * a)) * 0.36));
  const f = smooth(1400, 1435, r) * Math.exp(-(((p[2] - 2) / 30) ** 2)); p[0] = 54.5 + (p[0] - 54.5) * (1 - 0.1 * f); return p; } };
const welt = cel([118, 104, 124], [74, 62, 82], [16, 10, 20], { t1: 0.1, t2: -0.6 }), gloss = flat([156, 104, 188]), shade = flat([78, 37, 108]), beltSeam = flat([74, 48, 70]), metalShine = flat([232, 232, 240]);
for (const s of [1, -1]) {
  // 膝蓋皮膚與膝線由統一身體 body 直接提供；此處僅保留穿衣時的燈籠褲荷葉邊投影（隱藏衣服時會隨衣物一起隱藏）
  cover(mirrorAt(leg.at, s), (u, v) => [360 * u - 180, mix(1052, 1075 + 2 * Math.cos(2 * D2R * (360 * u - 180)), v)], { mat: M.skinShade, nu: 60, nv: 3, off: 0.65, name: 'clothshadow' });
  const bA = mirrorAt(boot.at, s);
  // 靴身：鞋面那段列距加密
  const rv = (v) => (v < 0.62 ? mix(1149, 1392, v / 0.62) : mix(1392, 1456, (v - 0.62) / 0.38));
  surf({ name: 'boot', mat: M.coat, nu: 72, nv: 88, closed: true, thick: 3, S: (u, v) => bA(u * 360, rv(v)) });
  // 前襟：兩道縫線的凸片，頂端高出靴口、圓角
  const wF = (r) => 25 * (1 - 0.3 * smooth(1360, 1400, r));
  cover(bA, (u, v) => { const k = 2 * u - 1, r = mix(1143 + 5 * Math.abs(k) ** 5, 1398 - 3 * k * k, v); return [k * wF(r), r]; }, { name: 'boot', mat: M.coat, nu: 12, nv: 90, thick: 2.2, line: 1, off: 2 });
  for (const m of [1, -1]) cover(bA, (u, v) => { const r = mix(1153, 1352, v); return [m * (wF(r) - 5) + (u - 0.5) * 1.6, r]; }, { nu: 1, nv: 70, off: 2.5 });
  // 拉鍊：上段是閉合縫，下段露出金屬齒與拉頭
  cover(bA, (u, v) => [(u - 0.5) * 2.4, mix(1150, 1306, v)], { nu: 1, nv: 50, off: 2.5 });
  cover(bA, (u, v) => [(u - 0.5) * 15 * (0.6 + 0.4 * Math.sin(Math.PI * v) ** 0.3), mix(1304, 1396, v)], { nu: 2, nv: 60, off: 2.5 });
  strap(bA, [[0, 1306], [0, 1350], [0, 1378], [0, 1394]], (t) => 3 + 1.3 * (Math.floor(t * 34) % 2), { mat: M.metal, off: 3.6, thick: 1, line: 0, n: 136, name: 'zip' });
  cover(bA, (u, v) => { const k = 2 * u - 1; return [k * (8.5 - 4 * Math.sin(Math.PI * v)), mix(1308, 1325, v)]; }, { mat: M.metal, nu: 4, nv: 10, off: 5.2, thick: 1.6, line: 0.9, name: 'zip' });
  cover(bA, (u, v) => [mix(-4.6, -1.8, u), mix(1310, 1322, v)], { mat: metalShine, nu: 2, nv: 4, off: 5.55, name: 'zip' });
  // 靴身墨影：背光側與後側的長條折影，腳踝皺褶的尖影
  const band = (t0, w, a, b, mat = M.ink) => cover(bA, (u, v) => [t0 + 6 * Math.sin(v * 5) * 0.5 + (u - 0.5) * w * Math.min(1, 7 * v, 7 * (1 - v)) ** 0.8 * (0.75 + 0.25 * Math.sin(v * 9 + t0)), mix(a, b, v)], { nu: 6, nv: 70, mat, off: 0.7 });
  band(-74, 24, 1153, 1340); band(-128, 16, 1160, 1326); band(122, 22, 1158, 1330); band(s > 0 ? 62 : -58, 9, 1200, 1232, shade);
  const tick = (t0, r0, t1, r1, w) => cover(bA, (u, v) => { const k = (u - 0.5) * w * (1 - v) ** 0.8 * Math.min(1, 0.25 + 6 * v); return [mix(t0, t1, v), mix(r0, r1, v) + k + 3 * Math.sin(Math.PI * v)]; }, { nu: 2, nv: 20, off: 0.7 });
  for (const [a, r, b, q, w] of [[112, 1367, 48, 1374, 6], [100, 1383, 58, 1392, 7], [-112, 1364, -50, 1371, 6], [-104, 1381, -56, 1391, 7], [160, 1370, 118, 1378, 5], [-160, 1376, -124, 1385, 5], [30, 1378, 64, 1386, 4], [-30, 1380, -66, 1387, 4]]) tick(a, r, b, q, w);
  for (const [t0, t1, w] of [[-140, -128, 17], [142, 132, 15]]) cover(bA, (u, v) => [mix(t0, t1, v) + (u - 0.5) * (w * (1 - v) ** 1.2 + 0.4), mix(1452, 1400, v)], { nu: 4, nv: 24, off: 0.7 });
  // 鞋頭：接縫、亮面、下緣黑影
  const seam = (v, d) => { const r = mix(1405.5, 1453, v ** 1.3), [, , zf, zb, k] = bootP.f.map((g) => g(r)), z = 57 + 9 * v - 4 * Math.sin(Math.PI * v) + d; return [Math.acos(clamp((z - (zf + zb) / 2) / ((zf - zb) / 2), 0, 1) ** (k / 2)) / D2R, r]; };
  for (const [d, w] of [[0, 1.5], [4, 0.7]]) cover(bA, (u, v) => { const m = Math.abs(2 * v - 1), q = seam(m, d + (u - 0.5) * w); return [q[0] * Math.sign(2 * v - 1), q[1]]; }, { nu: 1, nv: 80, off: 0.7 });
  cover(bA, (u, v) => { const k = 2 * u - 1, h = (1 - k ** 6) ** 0.7; return [k * 42, mix(1454.6 - 15 * h - 0.5, 1454.6, v)]; }, { nu: 48, nv: 10, off: 0.6 }); // 官方：鞋頭下緣一大塊黑
  cover(bA, (u, v) => [mix(-46, -14, v), 1425 - 3 * Math.sin(Math.PI * v) + (u - 0.5) * 4 * Math.sin(Math.PI * v) ** 0.7], { mat: gloss, nu: 2, nv: 20, off: 0.6, name: 'gloss' });
  cover(bA, (u, v) => [180 + (u - 0.5) * 2.2, mix(1156, 1448, v)], { nu: 1, nv: 70, off: 0.6 }); // 後縫
  // 四條皮帶（加皮革上下壓線與金屬雞眼孔）
  for (const [r, k] of [[1184, 1], [1237, 0.95], [1289, 0.9], [1347, 0.85]]) {
    loft({ at: bootP.at }, { sx: s, name: 'bootstrap', mat: M.belt, r0: r - 9, r1: r + 9, off: 5, nu: 72, nv: 4, thick: 3.6, line: 1.2 });
    for (const dr of [-6.8, 6.8]) loft({ at: bootP.at }, { sx: s, name: 'fold', mat: beltSeam, r0: r + dr - 0.45, r1: r + dr + 0.45, off: 5.28, nu: 72, nv: 1, line: 0 });
    const P = mirrorAt(bootP.at, s), p = P(0, r, 6.6); buckle(p, new THREE.Vector3(0, 0, 1), 27 * k, 26 * k, [0, 1, 0], { t: 4 });
    // 帶尾：穿過扣環後貼著靴面收成尖端，外加一個帶環與金屬雞眼
    cover(P, (u, v) => { const q = 2 * u - 1, h = 7.6 * Math.min(1, (0.12 + (1 - v) * 5.5) ** 0.75); return [mix(17, 84, v), r + q * h]; }, { mat: M.belt, name: 'strapend', nu: 4, nv: 24, off: 7.4, thick: 2.2, line: 1.1 });
    cover(P, (u, v) => [mix(50, 59, u), mix(r - 11, r + 11, v)], { mat: M.belt, name: 'loop', nu: 4, nv: 6, off: 9, thick: 3, line: 1 });
    dots(P, [[66, r, 2.5, 1.65], [73, r, 2.5, 1.65], [44, r, 2.5, 1.65]], { off: 7.9, n: 10, mat: M.metal, name: 'hole' });
    dots(P, [[66, r, 1.5, 1.0], [73, r, 1.5, 1.0], [44, r, 1.5, 1.0]], { off: 8.15, n: 8 });
  }
  // 厚底：沿條、防水台、前掌與鞋跟分塊
  const plan = (t, o) => bA(t, 1456, o), ring = (rs, o) => surf({ nu: 88, nv: rs.length - 1, closed: true, line: 1.1, name: 'sole', mat: M.sole, ...o, S: (u, v) => { const f = v * (rs.length - 1), i = Math.min(rs.length - 2, Math.floor(f)), g = f - i, [r, e] = [0, 1].map((k) => mix(rs[i][k], rs[i + 1][k], g)); const p = plan(u * 360, e); p[1] = r; if (o.clip) p[2] = o.clip(p[2], v); return p; } });
  ring([[1451, 1.2], [1453, 2.6], [1457, 2.6], [1459, 1.4]], { mat: welt, cap0: 1, line: 1 });
  ring([[1457.5, 1.6], [1463, 1.9], [1472, 1.6]], { cap0: 1, cap1: 1 });
  ring([[1471, 1.6], [1478, 1.9], [1486, 2], [1494, 1.8], [1497, 0.8]], { cap0: 1, cap1: 1, clip: (z, v) => Math.max(z, 3 + 13 * v ** 0.6) });
  ring([[1471, 1.6], [1478, 1.4], [1486, 1.4], [1494, 1.4], [1497, 0.6]], { cap0: 1, cap1: 1, clip: (z, v) => Math.min(z, -4 - 9 * v ** 0.5) });
  ring([[1489, 2.5], [1490.4, 2.5]], { mat: welt, line: 0, clip: (z) => Math.max(z, 14.5) });
  cover((t, r, o = 0) => { const p = plan(t, 2.1 + o); p[1] = r; return p; }, (u, v) => { const k = 2 * u - 1, e = 1.2 * Math.abs(k) ** 8; return [k * 52, mix(1462.5 + e, 1486.5 - e, v)]; }, { nu: 60, nv: 4, off: 0.7 }); // 厚底正面整塊黑，四邊留一圈灰
}
