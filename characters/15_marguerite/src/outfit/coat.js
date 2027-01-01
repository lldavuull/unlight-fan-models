// 深灰外套：合身的上半截＋前後都開衩的長燕尾。左右各兩片（前片、後片），側邊裂開的地方夾一片橘色襯布。
import { B, ringAt, trunkAt } from '../body.js';
import { D2R, clamp, mix, pchip, quick, root, smooth, surf, table } from '../lib.js';
import { EDGE } from './top.js';
import { F, M, both, mirror, piping, print } from './cloth.js';
const first = root.children.length;
/** 外套每個高度的 [y, 半寬, 前 z, 後 z] */
const ROWS = [[226, 95.5, 69, -65], [255, 92, 75, -62], [290, 90, 76, -56.5], [325, 87, 71, -50.5], [360, 83, 66, -45.5], [400, 80.6, 63, -41.5], [430, 82.6, 63, -43], [470, 93, 67, -53], [510, 109, 71, -68], [550, 126, 75, -85], [600, 144, 80, -103], [680, 167, 89, -128], [780, 190, 99, -151], [880, 208, 108, -169], [1000, 224, 116, -184]];
const TB = table(ROWS).map((f) => quick(f, ROWS[0][0], ROWS.at(-1)[0]));
export const ring = ringAt(TB);
// 前襟、後衩的邊：高度 -> 角度
const XF = pchip([362, 370, 382, 400, 430, 470, 510, 560, 620, 700, 800, 900, 1000], [0, 7, 17, 30, 49, 69, 82, 93, 101, 109, 117, 123, 126]); // 前襟離中線多遠
const XB = pchip([372, 376, 384, 396, 412, 440, 480, 520, 580, 700, 850, 1000], [0, 16, 25, 34, 43, 56, 70, 81, 92, 106, 117, 124]); // 後衩離中線多遠
const SIDE = 91, GAP = pchip([610, 660, 720, 800, 880, 960], [0, 0.9, 2.8, 5.4, 7.8, 9.6]); // 側縫與裂開的寬度
const F1 = (y) => (y <= 362 ? 0 : ring.deg(XF(y), y)), B1 = (y) => (y <= 372 ? 180 : 180 - ring.deg(Math.max(15, XB(y)), y)), gap = (y) => (y <= 610 ? 0 : GAP(y));
const HF = pchip([0, 0.12, 0.35, 0.7, 1], [992, 968, 924, 880, 860]), HB = pchip([0, 0.3, 0.62, 0.9, 1], [850, 864, 898, 946, 972]); // 下襬：前後兩個尖角
const wave = (d, y) => smooth(560, 900, y) * (6 * Math.sin(d * 0.118 + 0.6) + 3 * Math.sin(d * 0.235 + 1.9)); // 燕尾的起伏
/** 外套表面：角度、高度、往外推 */
export const coatAt = (d, y, off = 0) => ring(d, y, off + wave(d, y));
/** 每一列的高度：上緣到腰平均分；前襟（362）、後衩（372）的起點剛好各有一列；腰以下到下襬平均分 */
const MID = [340, 348, 356, 362, 362.4, 367, 372, 372.3, 377, 383, 390, 398, 407, 417, 428, 440, 454, 470, 488, 508, 530, 555, 582, 610], TOPN = 20, LOWN = 30, NV = TOPN + MID.length - 1 + LOWN;
const yAt = (top, hem, v) => { const k = clamp(v, 0, 1) * NV, i = k - TOPN; if (i <= 0) return mix(top, MID[0], k / TOPN); if (i < MID.length - 1) { const j = Math.floor(i); return mix(MID[j], MID[j + 1], i - j); } return mix(MID.at(-1), hem, (i - MID.length + 1) / LOWN); };
const V0 = TOPN / NV, V1 = (TOPN + 6) / NV, V2 = (TOPN + MID.length - 1) / NV; // 腰以上、後衩起點、裂口起點
const at = { front: (u, v, off) => { const y = yAt(EDGE(u * SIDE), HF(u), v); return coatAt(mix(F1(y), SIDE - gap(y), u), y, off); }, back: (u, v, off) => { const y = yAt(EDGE(mix(SIDE, 180, u)), HB(u), v); return coatAt(mix(SIDE + gap(y), B1(y), u), y, off); } };
const flip = (s, p) => [s * p[0], p[1], p[2]];
for (const s of [1, -1]) for (const k of ['front', 'back']) {
  const o = { name: 'coat', bind: 'body', nu: 36, nv: NV };
  surf({ ...o, mat: M.coat, thick: 2, line: 1.35, lineUV: (u, v) => (k === 'front' ? (u > 0.99 && v < V2 ? 0 : u < 0.01 && v < V0 ? 0 : 1) : u < 0.01 && v < V2 ? 0 : u > 0.99 && v < V1 ? 0 : 1), S: (u, v) => flip(s, at[k](u, v, 0)) });
  surf({ ...o, name: 'lining', mat: F.lining, line: 0, nu: 24, nv: 50, S: (u, v) => flip(s, at[k](mix(0.012, 0.988, u), mix(V1, 0.992, v), -2.6)) });
}
// 側邊的橘色襯布
for (const s of [1, -1]) { const g = surf({ name: 'gusset', bind: 'body', mat: M.orange, nu: 12, nv: 40, thick: 1, line: 1.1, S: (u, v) => { const y = mix(616, 838, v), g = gap(y) + 2.2; return flip(s, coatAt(SIDE + mix(-g, g, u), y, -3.4 - 7 * smooth(640, 860, y) * Math.sin(u * Math.PI))); } }); g.userData.tag = s > 0 ? 'gussetL' : 'gussetR'; } // tag：姿勢可以指定要收起來的零件
// 後衩頂端的橘色墊布
surf({ name: 'gusset', bind: 'body', mat: M.orange, nu: 14, nv: 10, thick: 1, line: 1.1, S: (u, v) => trunkAt(180 + mix(-1, 1, u) * mix(13.5, 19, v), mix(366, 410, v), 1.4) });

// ---------- 圖案。front：正面看到的 (x, y)；side：[側縫往前後的距離, y]，1 單位＝模型 1 單位左右 ----------
const front = (x, y) => { const p = ring.front(x, y, 0); return y > 560 ? coatAt(ring.deg(x, y), y) : p; }, side = (x, y) => coatAt(SIDE + x / 1.62, y);
// 中線拉鍊與拉片
piping([248, 262, 280, 300, 320, 340, 358].map((y) => ring.front(0, y, 1)), 1.7, M.metal, { nv: 40 });
{ const Z = ring.front(0, 360, 0)[2], plate = (w, y0, y1, z, t) => surf({ name: 'zip', bind: 'body', mat: M.steel, nu: 10, nv: 12, thick: t, line: 1.1, S: (u, v) => { const y = mix(y0, y1, v); return [(2 * u - 1) * w(v), y, z - 0.05 * (y - y0)]; } });
  plate((v) => mix(3.4, 4.8, v) * (1 - 0.35 * smooth(0.8, 1, v)), 350, 362, Z + 5, 3); plate((v) => mix(3, 5.4, smooth(0, 0.5, v)) * (1 - 0.5 * smooth(0.84, 1, v)), 363, 389, Z + 5.4, 2);
  print([[[-2, 371], [2, 371], [2, 382], [-2, 382]]], (x, y) => [x, y, Z + 5.4 - 0.05 * (y - 363)], F.ink, { name: 'zip', off: 0.5 }); }
// 胸下的大塊黑影：中間被拉鍊和公主線隔開
both([
  { area: [[4, 291, 1], [14, 287.4], [28, 284.4], [45.4, 282.6, 1], [45.4, 327.4, 1], [30, 327], [14, 324], [4.4, 318.6, 1]] },
  { area: [[48, 282.4, 1], [62, 284.6], [76, 290.6], [88.6, 302, 1], [84, 313], [72, 322.6], [60, 326.6], [48, 327.4, 1]] },
  { area: [[3.6, 333, 1], [16, 334], [34, 332, 1], [22, 338], [12, 347], [4.6, 364, 1]] },
], front, F.ink, { off: 0.5 });
// 公主線：胸側直直往下，再順著前襟走到下襬
both([{ stroke: [[46.8, 246, 0.9], [46.8, 282, 1], [46.8, 336, 1], [45, 366, 1], [46, 400, 1], [56, 440, 1.1], [71, 480, 1.1], [84, 520, 1.1], [96, 570, 1]] }], front, F.line, { off: 0.7 });
both([{ stroke: [[46.8, 283, 0.9], [46.8, 334, 0.9]] }], front, F.grey, { off: 0.9 });
// 弧長座標：在高度 y 從角度 d 起，沿布面走 s 個單位（＋往後）到幾度。圖案用它，才不會被傘狀的裙襬拉寬
const ARC = new Map(), arc = (y) => { const k = Math.round(y / 4) * 4; if (!ARC.has(k)) { const L = [0]; let a = ring(0, k); for (let d = 2; d <= 180; d += 2) { const b = ring(d, k); L.push(L.at(-1) + Math.hypot(b[0] - a[0], b[2] - a[2])); a = b; } ARC.set(k, L); } return ARC.get(k); };
const walk = (y, d, s) => { const L = arc(y), f = clamp(d, 0, 180) / 2, i = Math.min(89, Math.floor(f)), t = clamp(mix(L[i], L[i + 1], f - i) + s, 0, L[90]); let j = 0; while (j < 89 && L[j + 1] < t) j++; return 2 * (j + (t - L[j]) / (L[j + 1] - L[j] || 1)); };
const fore = (x, y) => coatAt(walk(y, F1(y), x), y), aft = (x, y) => coatAt(walk(y, B1(y), -x), y), slit = (x, y) => coatAt(walk(y, SIDE + Math.sign(x) * gap(y), x), y); // 從前襟、後衩、側縫的裂口量起
both([{ stroke: [[22, 556, 1], [27, 640, 1], [32, 740, 1], [35, 840, 1], [36, 926, 0.8]] }], fore, F.line, { off: 0.7 });
both([{ stroke: [[24, 470, 0.6], [30, 560, 1], [36, 700, 1], [40, 840, 1], [41, 915, 0.8]] }], aft, F.line, { off: 0.7 });
// 裂口兩側：淺灰長線從裂口頂端的方形轉折往下襬散開
const L1 = [{ stroke: [[3, 590, 1.9], [3, 600, 1.9]] }, [[3, 598], [13, 598], [13, 612], [23, 612], [23, 614.4], [10.6, 614.4], [10.6, 600.4], [3, 600.4]], [[1, 622], [8, 622], [8, 634], [18, 634], [18, 636.4], [5.6, 636.4], [5.6, 624.4], [1, 624.4]],
  { stroke: [[22, 613, 2], [25, 650, 2.1], [34, 710, 2.1], [50, 780, 2.1], [72, 850, 2], [84, 884, 1.6]] }, { stroke: [[17, 635, 2], [18, 680, 2.1], [24, 740, 2.1], [30, 776, 2.1]] }, [[28.6, 774], [38, 774], [38, 788], [35.6, 788], [35.6, 776.4], [28.6, 776.4]], { stroke: [[36.8, 787, 2], [44, 820, 2.1], [56, 862, 2], [63, 882, 1.6]] }, { stroke: [[2.6, 640, 1.6], [2.6, 700, 1.6], [2.6, 780, 1.6], [2.6, 848, 1.6]] }];
const back2 = (L) => L.map((s) => (s.stroke ? { stroke: s.stroke.map(([x, y, w]) => [-x, y, w]) } : s.map(([x, y]) => [-x, y])));
both(L1, slit, F.piping, { off: 0.8 }); both(back2(L1), slit, F.piping, { off: 0.8 });
// 前襟下襬：橘色直角、灰帶、菱形、雞眼
both([[[24, 796], [33.6, 796], [33.6, 861], [0.6, 851], [0.6, 840], [24, 847]], [[12.5, 888], [22, 908], [12.5, 930], [3.5, 908]]], fore, F.orange, { off: 0.9 });
both([[[0.6, 856], [33.6, 866.4], [58, 868], [58, 873.6], [33, 872], [0.6, 861.6]], [[38, 790], [43.4, 790], [43.4, 866], [38, 866]], { stroke: [[3, 872, 2.6], [14, 888, 2.6], [30, 922, 2.6], [34, 930, 1.6]] }, { stroke: [[32, 876, 2.6], [20, 890, 2.6], [3, 922, 2.6]] }], fore, F.band, { off: 0.8 });
both([[[12.5, 896.4], [18, 908], [12.5, 921], [7.4, 908]]], fore, F.ink, { off: 1.1 });
both([[[13, 900], [16, 908], [13, 917], [10, 908]]], fore, F.coatShade, { off: 1.4 });
const eyelet = (x, y) => ({ stroke: Array.from({ length: 21 }, (_, i) => [x + 3 * Math.cos(i * 0.314), y + 3 * Math.sin(i * 0.314), 1.5]) });
both([eyelet(9, 950), { stroke: [[9, 954, 1.5], [9, 962, 1.5]] }], fore, F.piping, { off: 0.9 }); both([eyelet(10, 930), { stroke: [[10, 934, 1.5], [10, 942, 1.5]] }], aft, F.piping, { off: 0.9 });
// 後片下襬：橘色直角與灰帶
both([[[0.6, 826], [28, 838], [28, 790], [37.6, 790], [37.6, 851], [0.6, 837]]], aft, F.orange, { off: 0.9 });
both([[[0.6, 843], [37.6, 857], [62, 858], [62, 863.4], [37, 862.4], [0.6, 848.4]], [[42, 786], [47, 786], [47, 856], [42, 856]]], aft, F.band, { off: 0.8 });
// 側縫的淺灰雙線：腋下缺口 → 腰 → 裂口上方的裝飾
const arm = (y) => EDGE(y); both([
  { stroke: [[-2.6, 303, 1.7], [-2.6, 402, 1.7], [-6, 412, 1.7], [-6, 424, 1.7], [-3, 434, 1.7], [-3, 590, 1.7]] }, { stroke: [[2.8, 303, 1.7], [2.8, 398, 1.7], [-0.6, 408, 1.7], [-0.6, 420, 1.7], [2.6, 430, 1.7], [2.6, 590, 1.7]] },
], side, F.piping, { off: 0.7 });
// 腰側的尖銳黑摺
both([{ area: [[-8, 366, 1], [-16, 392], [-30, 424, 1], [-14, 418], [-8, 404, 1]] }, { area: [[8, 372, 1], [13, 394], [24, 414, 1], [10, 410, 1]] }, { area: [[-22, 440, 1], [-2, 446], [24, 452, 1], [4, 462], [-10, 456]] }], side, F.ink, { off: 0.5 });
// 背面中線與肩胛下的黑摺
const back = (x, y) => ring.back(x, y, 0);
print([{ stroke: [[0, 234, 1], [0, 300, 1.1], [0, 366, 1.1]] }], back, F.line, { off: 0.7 });
both([{ stroke: [[52, 240, 0.8], [47, 290, 1.1], [43, 340, 1.1], [47, 374, 0.3]] }], back, F.line, { off: 0.6 });
both([{ area: [[78, 330, 1], [66, 352], [48, 368, 1], [64, 366], [76, 356, 1]] }, { area: [[80, 372, 1], [72, 392], [60, 404, 1], [72, 402], [81, 392, 1]] }, { area: [[78, 246, 1], [70, 262], [66, 292, 1], [74, 276], [82, 262, 1]] }], back, F.ink, { off: 0.6 });

// ---------- 骨架用 ----------
/** 外套上的一點在幾度（0 正前、90 側縫、180 正後） */
export const coatDeg = (x, y, z) => { const [w, f, b] = TB.map((q) => q(y)), c = (z - (f + b) / 2) / ((f - b) / 2); return Math.atan2((Math.abs(x) / w) ** 1.125, Math.sign(c) * Math.abs(c) ** 1.125) / D2R; };
/** 燕尾骨鏈經過的點：前片或後片在高度 y 的正中間（畫面右側那一半） */
export const tailAt = (front, y) => coatAt(front ? (F1(y) + SIDE - gap(y)) / 2 : (SIDE + gap(y) + B1(y)) / 2, y, -1);
for (const m of root.children.slice(first)) m.userData.sway = 'coat'; // 這個檔案做的零件，腰以下都跟著燕尾擺
