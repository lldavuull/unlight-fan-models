// 瀏海與鬢角：前面 7 束（寬窄不一）從帽沿底下長出來、貼著額頭垂到眼睛上緣，兩邊各再一束耳前的鬢髮。每一束都是獨立的立體髮片。
// 座標直接用「定型後」的位置（角度：離正前方幾度，正＝角色的左邊；列：往下；離中軸多遠），所以 fit.js 會跳過（userData.done）。
// 要調整：整片離額頭多遠改 SHELL；多蓬、每一束多厚改 PUFF；每一束的邊界、分岔的高低改 PART，髮尖改 LOCKS；鬢髮改 SIDE。
import { THREE, V, surf, lit, lamb, M, mix, clamp, smooth, pchip, catmull, table, D2R, LIGHT } from './lib.js';
import { strands, rng, point, rise, onSurf, toneOf } from './strands.js';
const EYE = 233.6, done = (m) => { m.userData.done = true; return m; };
/** 等距格點的曲面，兩個方向都用三次曲線接，面才順；a 方向以 0 為對稱軸 */
const sheet = (G, da, r0, dr) => { const c3 = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), nr = G.length - 1, na = G[0].length - 1;
  return (a, r) => { const x = clamp(Math.abs(a) / da, 0, na - 1e-6), y = clamp((r - r0) / dr, 0, nr - 1e-6), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, row = (q) => { const g = G[clamp(q, 0, nr)]; return c3(g[Math.abs(i - 1)], g[i], g[i + 1], g[Math.min(na, i + 2)], s); }; return c3(row(j - 1), row(j), row(j + 1), row(j + 2), t); }; };
/** 帽沿下緣：角度 → 列（荷葉邊底下那圈黑影到這裡為止，再下去看到的都是頭髮） */
const hat = pchip([0, 6, 12, 18, 24, 30, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70], [127.5, 127.7, 128.5, 129.9, 131.2, 134, 139, 142.5, 146, 151.5, 159.5, 169.5, 181, 188.5, 195, 200, 202.8, 204.7]);
/** 瀏海最外面離中軸多遠：每列 8、每欄 12 度。正中央照使用者在側面截圖畫的線，兩側從帽沿底下順順地收到眉尾 */
const SHELL = sheet([
  [76.5, 77, 79, 82, 86, 88, 88], // 126
  [85.6, 86, 87, 88, 89, 88.5, 87], // 134
  [93, 93, 92.8, 92, 91, 89, 86.5], // 142
  [99.2, 99, 97.8, 96, 94, 91, 88], // 150
  [103.6, 103, 101.2, 99, 96.8, 93.5, 90], // 158
  [106, 105.2, 103, 100.8, 98.8, 95.6, 91.8], // 166
  [106.7, 105.5, 103.2, 101.2, 99.6, 96.8, 92.8], // 174
  [106.4, 104.8, 102.4, 100.6, 99.4, 97, 93], // 182
  [105.3, 103.3, 100.6, 99, 98, 96, 92.4], // 190
  [103.5, 101.2, 98, 96.5, 95.8, 94, 90.8], // 198
  [101.6, 98.6, 95, 93.5, 93, 91.4, 88.6], // 206
  [99.8, 95.4, 91.8, 90.6, 90.2, 88.8, 86], // 214
  [98, 92, 88.8, 88.4, 88.2, 86.6, 83.4], // 222
  [96.4, 89.6, 86.6, 86.8, 86.8, 85, 81.4], // 230
  [95, 88, 85.4, 85.8, 85.8, 84, 80]], 12, 126, 8); // 238
/** 額頭皮膚離中軸多遠（同樣的列，每欄 6 度）：髮束的背面最多到這裡為止 */
const SKIN = sheet([
  [56.4, 56.4, 56.6, 56.9, 57.3, 57.7, 58.1, 58.3, 58.1, 57.4, 56, 53.6, 51], [74.8, 74.7, 74.4, 73.9, 73.1, 72.2, 71.1, 69.9, 68.6, 67.2, 66, 65, 63.1], [85.8, 85.6, 85.1, 84.2, 83.1, 81.8, 80.2, 78.5, 76.7, 75, 73.3, 71.5, 69.5],
  [92.6, 92.4, 91.8, 90.9, 89.7, 88.2, 86.5, 84.7, 82.8, 80.2, 77.1, 74.3, 71.9], [95.7, 95.3, 94.4, 92.9, 91.4, 89.6, 87.9, 86.3, 84.3, 81.9, 78.9, 75.9, 73.3], [97.3, 96.7, 95.4, 93.3, 91.4, 89.4, 87.7, 86.3, 84.9, 83, 80.4, 77.3, 74.7],
  [98.4, 97.5, 96, 93.6, 91.5, 89.2, 87.5, 86.1, 85, 83.8, 81.7, 78.7, 76], [98.5, 97.6, 96, 93.6, 91.3, 88.9, 87.1, 85.7, 85, 84.5, 82.8, 79.9, 77.1], [98.5, 97.5, 95.8, 93.1, 90.8, 88.4, 86.6, 85.4, 85, 85.1, 83.5, 80.5, 77.8],
  [98.2, 97.2, 95.3, 92.6, 90.3, 88.1, 86.5, 85.4, 85.1, 85.2, 83.5, 80.5, 77.9], [97.5, 96.2, 94.5, 92, 90, 88.1, 86.6, 85.6, 85.3, 85.4, 83.5, 80.5, 77.8], [96.8, 94, 89.8, 88.8, 88.4, 87.8, 87, 86, 85.6, 85.3, 83.4, 80.2, 77.5],
  [95, 91.4, 85.6, 83.3, 84.2, 84.5, 85.3, 85.7, 85.6, 85.4, 83.3, 79.9, 76.9], [93.1, 89.4, 83.3, 81.2, 82.4, 84.2, 84.1, 82.9, 84.5, 85.4, 83.2, 79.4, 76.3], [93.3, 89.5, 83.5, 81.2, 81.8, 82.8, 82.2, 82.5, 84.6, 85.2, 82.3, 78.2, 75.1]], 6, 126, 8);
/** 蓬鬆度：puff 整片瀏海往外鼓多少（中段最多，髮尖仍然貼著額頭）、belly 每一束最厚的地方有多厚（正面、兩側） */
const PUFF = { puff: 4.4, belly: [6, 8] };
const swell = pchip([126, 136, 146, 158, 172, 186, 200, 214, 226, 238], [0, 0.35, 0.75, 0.97, 1, 0.86, 0.56, 0.29, 0.15, 0.1]);
const shell = (t, r) => SHELL(t, r) + PUFF.puff * swell(r) * (1 - 0.45 * smooth(36, 72, Math.abs(t)));
/** 分岔：[帽沿處的角度, 分岔處的角度, 分岔的列]；第一個與最後一個是最外側的邊（蓋在鬢髮上） */
const PART = [[-57, -56.6, 184], [-29, -36.5, 170], [-10.5, -16, 175], [1.5, 3.4, 206], [8, 12, 192], [20.5, 28, 171], [30, 38.5, 181], [57, 56.6, 184]];
/** 每一束：髮尖 [x, 列]，左緣、右緣各 [肩, 尖]：從分岔走到髮尖時，剛開始與快到髮尖時往內收得多快（1＝直線；肩小＝先鼓著再收，尖小＝髮尖細長）。官方的髮尖都往臉的中間彎 */
const LOCKS = [[-63, 226.5, [0.5, 0.9], [0.05, 1.2]], [-28, 219, [0.02, 0.95], [0.1, 1.9]], [1, 226.5, [0.02, 0.95], [0.4, 1.5]], [10, 216.5, [0.4, 1.4], [0.2, 1]], [23.5, 220.5, [0.1, 1.8], [0.02, 0.95]], [44, 213, [0.1, 1.8], [0.1, 1]], [63, 226.5, [0.05, 1.2], [0.5, 0.9]]];
/** 平常的畫法：每一束的背光側（她的左邊）從哪裡開始變暗綠（橫向 -1～1，愈大愈窄；官方 3 號） */
const DIM = [0.74, 0.8, 0.66, 0.86, 0.74, 0.86, 0.72];
/** 每一道分界線從分岔往上畫多長 */
const LINE = [30, 38, 48, 62, 30, 44, 34, 30];
/** 束裡面的細線：[第幾束, 上端橫向, 下端橫向, 從第幾列, 到第幾列, 粗] */
const STROKE = [[2, -0.25, 0.1, 150, 194, 0.75], [0, 0.3, 0.3, 178, 212, 0.75], [6, -0.3, -0.3, 178, 212, 0.75]];
const MID = (LOCKS.length - 1) / 2; // 束數要是單數：最外側兩束都在上層
const turn = ([x, r]) => { let t = 0; for (let i = 0; i < 12; i++) t = Math.asin(clamp(x / shell(t, r), -1, 1)) / D2R; return t; };
const locks = LOCKS.map(([x, r1, pl, pr], i) => {
  const A = PART[i], B = PART[i + 1], tip = turn([x, r1]), edge = ([t0, t1, n], [p, q]) => (r) => { const t = mix(t0, t1, smooth(126, n, r)), u = clamp((r - n) / (r1 - n), 0, 1); return u ? mix(t, tip, u * ((u * u - 2 * u + 1) * p + (3 - 2 * u) * u + (u * u - u) * q)) : t; };
  return { i, tip, r1, l: edge(A, pl), r: edge(B, pr), nl: A[2], nr: B[2], n: Math.min(A[2], B[2]), top: i % 2 === 0, r0: Math.min(hat(Math.abs(A[0])), hat(Math.abs(B[0])), A[0] * B[0] < 0 ? hat(0) : 999) - 14 }; });
/** 額頭上的髮影：每一束的外形往角色左下方偏一點（x、離兩眼中點往下）。兩側的髮束離皮膚比較遠，影子往臉中間收一點，側面看才不會和髮束分開 */
export const shadows = () => locks.map((L) => { const A = [], N = 30, X = (t, r) => clamp((shell(t, r) - 6 * smooth(22, 44, Math.abs(t))) * Math.sin(t * D2R), -69, 69); for (let i = 0; i <= N; i++) { const r = mix(L.n - 10, L.r1, i / N); A.unshift([X(L.l(r), r) + mix(1.2, 1.5, i / N), r + 1.6 - EYE]); A.push([X(L.r(r), r) + mix(1.8, 1.5, i / N), r + 1.6 - EYE]); } return A; });
let surface; // 髮片的面：帽沿底下藏在髮套裡，出了帽沿慢慢離開髮套、換成 SHELL
const setup = (capR) => surface ??= (() => { const C = sheet(Array.from({ length: 28 }, (_, j) => Array.from({ length: 20 }, (_, i) => capR(i * 4, 106 + j * 4 - EYE))), 4, 106, 4), q = (t, r) => r - hat(Math.abs(t));
  const lock = (t, r) => { const d = q(t, r), c = C(t, r); return mix(c + mix(-2.4, 0.15, smooth(-20, -13, d)) + 0.45 * smooth(-2, 2, d), shell(t, r), smooth(-1, 19, d)); };
  /** 髮套在瀏海底下的位置：髮片的內面再往裡 */
  const cap = (t, r) => { const c = C(t, r), k = smooth(-10, 9, q(t, r)) * (1 - smooth(55, 64, Math.abs(t))); return k <= 0 ? c : mix(c, Math.min(c, Math.max(SKIN(t, r) + 1, lock(t, r) - mix(...PUFF.belly, smooth(14, 40, Math.abs(t))) - 1.9)), k); }; return { C, q, lock, cap }; })();
/** 髮套在 (x, y, z) 要水平縮成幾倍，才會收到瀏海底下（1＝不動） */
export const sink = (capR) => (x, y, z) => { const F = setup(capR), t = Math.atan2(x, z) / D2R, r = y + EYE; if (Math.abs(t) > 64 || r < 110 || r > 226) return 1; const c = F.C(t, r), g = F.cap(t, r); return g < c ? g / c : 1; };
/** 髮束的橫切面繞一圈：前 64% 是外面（格子密一點），其餘是裡面；k 橫向 -1～1 */
const HALF = 0.64, ring = (u) => { const o = u < HALF, a = o ? (u / HALF) * Math.PI : Math.PI * (1 + (u - HALF) / (1 - HALF)); return [-Math.cos(a), o]; };
/** 平常的畫法，明暗界線直接指定：want(k, 外面?, v)＝0 的地方是界線，正＝亮、負＝暗綠。要連續，邊界才不會有鋸齒 */
const paint = (want) => lit((u, v, n) => { const [k, o] = ring(u), w = want(k, o, v); return (w > 0.3 ? Math.min(1.4, 0.3 + 3 * (w - 0.3)) : Math.max(-0.35, w)) - lamb(n) - 0.04; });
/** 描邊：背面只往旁邊、少往裡推，才不會埋進皮膚或底下那一束而斷掉。k 橫向、f：這一點的描邊粗細；e：髮尖收掉多少；across(q)：這一點的橫向（水平面上的單位向量 x, z） */
const edge = (m, f, across) => { const g = m.geometry.attributes, O = g.aOut, N = g.normal, U = g.uv; for (let q = 0; q < O.count; q++) { const u = U.getX(q), [k, o] = ring(u), v = 1 - U.getY(q), [w, e] = f(k, v), [cx, cz] = across(k, v);
  if (Math.abs(k) > 0.99999) { N.setXYZ(q, k * cx, 0, k * cz); O.setXYZ(q, k * cx, 0, k * cz); } // 兩緣：正對旁邊（一圈的頭尾在這裡相接，直接算會歪掉）
  const x = O.getX(q), z = O.getZ(q), a = (x * cx + z * cz) * (1 - e), b = (z * cx - x * cz) * (1 - e) * (o ? 1 : 0.45); O.setXYZ(q, (a * cx - b * cz) * w, (O.getY(q) * (o ? 1 : 0.6) - 0.9 * e) * w, (a * cz + b * cx) * w); } return m; };
const at3 = (t, r, d) => [d * Math.sin(t * D2R), r, d * Math.cos(t * D2R)];

/** capR：髮套表面離中軸多遠；hem：髮套下緣在哪一列（分岔的黑影要蓋到那裡，縫裡才不會露出髮套） */
export function bangs({ capR, hem: capHem }) {
  const F = setup(capR);
  /** 每一束的橫切面：中間鼓、兩緣圓圓地收下去，背面大致是平的；愈往髮尖愈細愈薄。k 橫向 -1～1；out、inn：外面、背面比 lock 低多少。下層（單數）整片低一點，從鄰束底下伸出來 */
  const tuck = (L, n, r) => (L.top ? 0 : 1.1 * (1 - smooth(n - 12, n - 1, r)) + 1.3 * (1 - smooth(n - 34, n - 14, r))); // 下層的邊緣平平地往鄰束底下多伸一點，斜看時縫才不會打開
  const span = (L, r) => [L.l(r) - tuck(L, L.nl, r), L.r(r) + tuck(L, L.nr, r)];
  const slim = (L, r) => 1 - Math.exp(-(L.r(r) - L.l(r)) * D2R * 50 / 4.2); // 細的地方跟著變薄
  const full = (t) => mix(...PUFF.belly, smooth(14, 40, Math.abs(t)));
  const arch = (k) => Math.sqrt(Math.max(0, 1 - Math.min(1, k * k)));
  const round = (L, k, r) => { if (L.top) return arch(k); const n = k < 0 ? L.nl : L.nr; return mix(1 - 0.55 * k * k, arch(k), smooth(n - 15, n + 3, r)); }; // 下層在分岔以上平順地滑進上層底下，不另外收成圓邊，不然斜看會多一條線
  const least = (a, b) => (a * b) / Math.max(1e-6, (a ** 4 + b ** 4) ** 0.25); // 取小的，交接處是圓的
  const room = (t, r) => Math.max(0.5, F.lock(t, r) - SKIN(t, r) - 1.2); // 到額頭還有多少空間
  /** 下層整片低一點：兩緣要比上層的邊緣再低 0.8，上層的描邊才看得到；往髮尖慢慢回到同一層 */
  const low = (L, t, r) => { if (L.top) return 0; const T = least(full(t), room(t, r)), B = least(full(t) * slim(L, r), Math.max(0.4, (room(t, r) - T - 0.8) / 0.45)); return (T + 0.8 - 0.55 * B) * (1 - 0.7 * smooth(Math.max(L.nl, L.nr) - 4, L.r1 - 4, r)) * mix(0.2, 1, smooth(-2, 14, F.q(t, r))); };
  const belly = (L, t, r) => smooth(-2, 16, F.q(t, r)) * least(full(t) * slim(L, r), Math.max(0.5, room(t, r) - low(L, t, r)));
  const lean = (L, k, r) => (k * (L.i - MID) === Math.abs(k) * MID ? mix(0.35, 1, smooth(199, 212, r)) : 1); // 最外側兩束靠耳朵的那一邊蓋在鬢髮上，邊緣收得淺
  const out = (L, t, r, k) => low(L, t, r) + belly(L, t, r) * lean(L, k, r) * (1 - round(L, k, r));
  const inn = (L, t, r, k) => Math.max(out(L, t, r, k) + 0.02, low(L, t, r) + belly(L, t, r) * mix(lean(L, -1, r), lean(L, 1, r), (k + 1) / 2) + 0.02 + 0.5 * arch(k) * slim(L, r));
  const side = (L, t, r) => { const a = L.l(r), b = L.r(r); return clamp((2 * t - a - b) / Math.max(b - a, 1e-4), -1, 1); };
  const onLock = (L, t, r) => F.lock(t, r) - out(L, t, r, side(L, t, r));
  for (const L of locks) { const row = (v) => mix(L.r0, L.r1, v);
    const LIT = paint((k, o, v) => { const r = row(v), [a, b] = span(L, r); return o ? 2.2 * (mix(1.25, DIM[L.i], smooth(L.n - 26, L.n + 6, r)) - side(L, mix(a, b, (k + 1) / 2), r)) : mix(0.3, -0.35, smooth(L.n - 24, L.n - 10, r)); }); // 平常的畫法：正面全亮，只有背光的那一側（她的左邊）和裡面是暗綠
    const m = done(surf({ name: 'bang', mat: M.hair, nu: 24, nv: 58, closed: true, line: 1.35, bias: LIT,
      S: (u, v) => { const r = row(v), [k, o] = ring(u), [a, b] = span(L, r), t = mix(a, b, (k + 1) / 2); return at3(t, r, F.lock(t, r) - (o ? out : inn)(L, t, r, side(L, t, r))); } }));
    edge(m, (k, v) => { const r = row(v), q = F.q(mix(L.l(r), L.r(r), (k + 1) / 2), r), n = k < 0 ? L.nl : L.nr, seam = 1.15 * smooth(n - LINE[k < 0 ? L.i : L.i + 1], n - 2, r) ** 0.8 * mix(1, 0.87, smooth(n, n + 12, r)) * smooth(0, 9, q);
      return [mix(smooth(-1, 8, q), seam, smooth(0.5, 0.85, Math.abs(k))), smooth(L.r1 - 5, L.r1, r)]; }, (k, v) => { const r = row(v), t = mix(L.l(r), L.r(r), (k + 1) / 2) * D2R; return [Math.cos(t), -Math.sin(t)]; }); // 兩緣是相鄰兩束的分界線：從上面細細地起，到分岔最粗；中間是側面看的外輪廓，整條一樣粗；髮尖收成一點
    if (!LIGHT) hairs(L, m);
  }
  /** 兩束之間墊在底下的黑影：斜看時縫裡是黑的，分岔的尖角也填滿，到看得到底下為止。eA、eB 左右兩束相鄰的邊（列→角度）、dA、dB 各自比 lock 低多少（貼在那一束的背面）；整片一定要在髮套前面，不然縫裡會透出一點髮色；under：最多只能到哪裡（髮束的表面後面），不然窄的那一束上會冒出小黑點 */
  const seam = ({ n, len, eA, eB, dA, dB = dA, wA = 1.3, wB = 1.3, under = () => 1e9 }) => { let end = n; while (end < n + 26 && eB(end) - eA(end) < 1.5) end += 0.25;
    const foot = (u) => Math.max(end + 5 * Math.abs(2 * u - 1) ** 1.6, capHem(Math.abs(mix(eA(end) - 0.7, eB(end) + 0.7, u)) + 2.5) + 2); // 中間比兩邊短 5；再往下蓋過髮套的斜邊（定型後的髮際線比 capHem 低一點）
    done(surf({ name: 'ink', mat: M.ink, line: 0, thick: 0, nu: 10, nv: 40, S: (u, v) => { const r = mix(n - len, foot(u), v), w = (q) => mix(q, 0.72, smooth(n - 10, n + 4, r)), t = mix(eA(r) - w(wA), eB(r) + w(wB), u); return at3(t, r, Math.max(SKIN(t, r) + 0.35, Math.min(under(t, r), Math.max(r > n - 8 ? F.cap(t, r) + 0.3 : 0, F.lock(t, r) - mix(dA(t, r), dB(t, r), u))))); } })); };
  const hem = (L, t, r) => low(L, t, r) + belly(L, t, r);
  for (let i = 0; i < 2 * MID; i++) { const A = locks[i], B = locks[i + 1], n = A.nr, d = (L) => (t, r) => hem(L, t, r) + 0.55 + 1.4 * (1 - smooth(n - 13, n - 3, r)) + 2 * (1 - smooth(10, 26, F.q(t, r))); seam({ n, len: 36, eA: A.r, eB: B.l, dA: d(A), dB: d(B), wA: A.top ? 4.6 : 1.3, wB: B.top ? 4.6 : 1.3, under: (t, r) => Math.min(...[A, B].map((L) => (t > L.l(r) && t < L.r(r) ? onLock(L, t, r) - 0.6 : 1e9))) }); } // 上層底下多墊一截，從側面看進縫裡才不會看到皮膚
  /** 貼著髮束的細線：u 在束內的位置（-1～1），從 r0 列畫到 r1 列 */
  const stroke = (L, k0, k1, r0, r1, w) => { const T = (v) => { const r = mix(r0, r1, v), a = L.l(r), b = L.r(r); return [mix(a, b, (mix(k0, k1, v) + 1) / 2), r]; };
    done(surf({ name: 'ink', mat: M.ink, line: 0, thick: 0, nu: 2, nv: 30, S: (u, v) => { const [t, r] = T(v), h = (u - 0.5) * w * Math.sin(Math.PI * v ** 0.75) ** 0.8; const d = onLock(L, t, r); return at3(t + h / d / D2R, r, d + 0.3); } })); };
  for (const [i, k0, k1, r0, r1, w] of STROKE) stroke(locks[i], k0, k1, r0, r1, w);
  sides(F, seam);
  /** 細髮絲（只在精緻渲染時畫）：順著髮束平行往下，不岔開 */
  function hairs(L, m) { const R = rng(31 + L.i), rr = (a, b) => mix(a, b, R()), tone = toneOf(m), list = [], w = (L.r(170) - L.l(170)) * 1.7, n = Math.max(4, Math.round(w / 3.2)), on = onSurf((t, r) => at3(t, r, onLock(L, t, r)), (t, r) => [0, r, 0], [0.1, 0.1]);
    for (let i = 0; i < n; i++) { const u0 = clamp((i + 0.5 + rr(-0.28, 0.28)) / n, 0.05, 0.95), du = rr(-0.025, 0.025), h = hat(Math.min(69, Math.abs(mix(L.l(150), L.r(150), u0)))), a = h - 1 + rr(0, i % 3 ? 6 : 26), b = L.r1 - rr(3, 26), up = rise(rr(-0.18, 0.08), 0.08), U = (t) => u0 + du * t, Y = (t) => mix(a, b, t);
      if (b - a > 14) list.push({ n: 36, w: rr(0.35, 0.85), h: 0.6, shape: point(0.08, 0.55), tone: (t) => tone(Math.acos(1 - 2 * U(t)) / Math.PI * HALF, (Y(t) - L.r0) / (L.r1 - L.r0)), at: (t) => { const r = Y(t); return on(mix(L.l(r), L.r(r), U(t)), r, up(t)); } }); }
    const sm = strands(list, { mat: M.hair }); if (sm) done(sm); }
}
// ---------- 耳前的鬢髮 ----------
/** [離兩眼中點往下, 前緣 x, 前緣 z, 後緣 x, 後緣 z, 鼓起]：前面一大束（官方 1 號、4 號），後面再一小束，往耳朵那邊補寬（官方 3 號、大笑、呼喊的鬢角都寬到耳朵前面）。上段的前緣伸到最外側那束瀏海底下 */
const SIDE = [
  [[-92, 61, 60.5, 67, 28, 1], [-78, 65.8, 55.5, 73.2, 26, 2], [-60, 69.6, 56.8, 82.6, 23.4, 4.6], [-45, 71, 55.6, 84.2, 22.4, 6.4], [-36, 71.2, 53.8, 84, 22.6, 7], [-28, 72.6, 50.9, 83.4, 23.2, 7.4], [-20, 73.2, 49.4, 82.4, 24.4, 7.6], [-12, 72.6, 49.8, 80.6, 26.6, 7.6], [0, 71.2, 50.9, 77.7, 31, 6.8], [13, 69.1, 50.5, 73.2, 37.4, 4.4], [20, 67.1, 49.7, 70.4, 41.6, 2.6], [27.5, 64.6, 48.8, 64.6, 48.8, 0]],
[[-74, 68, 34, 74, 19, 1], [-60, 75, 33.4, 82.8, 17, 2.2], [-45, 76, 33, 84, 16.2, 2.8], [-32, 76, 32.8, 83.2, 16.4, 3], [-20, 75.2, 33, 80, 18, 3.4], [-10, 74, 33.6, 77, 20.8, 3.6], [0, 73, 34.4, 74.8, 24.4, 3.1], [8, 72.2, 33.6, 73.6, 27.6, 1.9], [14.6, 72, 30.6, 72, 30.6, 0]]];
const BAND = pchip([-52, -40, -26, -10, 4, 14], [-0.05, 0.12, 0.25, 0.27, 0.15, -0.05]); // 前緣暗面的寬度，兩頭收尖（官方 1 號）
function sides(F, seam) {
  for (const m of [1, -1]) { const piece = SIDE.map((rows, i) => { const f = table(rows), y0 = rows[0][0], y1 = rows.at(-1)[0], y = (v) => mix(y0, y1, v), at = (q) => clamp((q - y0) / (y1 - y0), 0, 1);
      /** k 橫向 -1 前緣～1 後緣；o：外面還是裡面 */
      const P = (k, o, v) => { const Y = y(v), [xl, zl, xr, zr, h] = f.map((q) => q(Y)), dx = xr - xl, dz = zr - zl, l = Math.hypot(dx, dz) || 1, u = (k + 1) / 2, c = Math.sqrt(Math.max(0, 1 - k * k)), pt = (q) => [xl + dx * u - (dz / l) * q, zl + dz * u + (dx / l) * q], [X, Z] = pt(h * c), cap = F.cap(Math.atan2(X, Z) / D2R, Y + EYE) / Math.hypot(X, Z), e = 1 + Math.max(0, cap + mix(-0.04, 0.02, smooth(-66, -50, Y)) - 1) * smooth(-22, -42, Y) * smooth(0.02, 0.3, u), [x, z] = o ? [X, Z] : pt(-0.5 * c * smooth(0, 3, h)); return [m * x * e, Y + EYE, z * e]; };
      const want = i ? (k, Y) => 2 * (k - mix(-0.2, 0.45, smooth(-34, 6, Y))) : (k, Y) => Math.min(5 * ((k + 1) / 2 - BAND(Y)), 2.2 * (mix(1.3, 0.8, smooth(-30, 2, Y)) - k)), dir = (k, v) => { const Y = y(v), [xl, zl, xr, zr] = f.map((q) => q(Y)), l = Math.hypot(xr - xl, zr - zl) || 1; return l < 0.05 ? [m * 0.26, -0.966] : [(m * (xr - xl)) / l, (zr - zl) / l]; };
      const mesh = edge(done(surf({ name: 'bang', mat: M.hair, nu: 24, nv: 60, closed: true, line: 1.35, bias: paint((k, o, v) => (o ? want(k, y(v)) : -0.35)), S: (u, v) => { const [k, o] = ring(u); return P(k, o, v); } })), (k, v) => [smooth(-44, -32, y(v)), smooth(y1 - 5, y1, y(v))], dir);
      if (i) mesh.userData.join = true; return { P, at, mesh, y }; });
    const [A] = piece;
    // 前三分之一的那道線（官方 3 號）：從中段往下，順著前緣收到髮尖附近
    { const T = (v) => { const Y = mix(-19, 14, v); return [mix(-0.26, -0.2, v), Y]; }, on = onSurf((k, Y) => A.P(clamp(k, -1, 1), true, A.at(Y)), () => [0, 230, 0], [0.03, 0.2]); done(surf({ name: 'ink', mat: M.ink, line: 0, thick: 0, nu: 2, nv: 30, S: (u, v) => { const [k, Y] = T(v), a = on(k, Y, 0.3).p, b = on(k + 0.05, Y, 0.3).p, w = (u - 0.5) * 0.85 * Math.sin(Math.PI * v ** 0.75) ** 0.8, q = b.sub(a).normalize().multiplyScalar(w).add(a); return [q.x, 1497 - q.y, q.z]; } })); }
    { const front = (r) => { const [x, , z] = A.P(-1, true, A.at(r - EYE)); return Math.atan2(x, z) / D2R; }, L = locks[m > 0 ? 2 * MID : 0], back = m > 0 ? L.r : L.l; let n = 190; while (n < 215 && m * (front(n) - back(n)) < 0) n += 0.25; // n：鬢髮的前緣從最外側那束瀏海底下露出來的地方
      seam({ n, len: 14, eA: m > 0 ? back : front, eB: m > 0 ? front : back, dA: (t, r) => F.lock(t, r) - 86.2 }); }
    // 細髮絲，再加一根落在臉頰和耳朵之間的（官方圖鬢角旁邊的細線）
    const R = rng(72), r = (a, b) => mix(a, b, R()), list = [];
    piece.forEach(({ P, mesh }, j) => { const hue = toneOf(mesh), on = onSurf((k, v) => P(clamp(k, -1, 1), true, clamp(v, 0, 1)), () => [0, 230, 0], [0.03, 0.004]), n = j ? 3 : 7; for (let i = 0; i < n; i++) { const k0 = clamp(((i + 0.5 + r(-0.3, 0.3)) / n) * 2 - 1, j ? -0.2 : -0.86, 0.86), k1 = clamp(k0 + r(-0.1, 0.1), -0.86, 0.86), v0 = r(0.02, 0.2), v1 = r(0.8, 0.97), up = rise(r(-0.05, 0.2)), K = (t) => mix(k0, k1, t), W = (t) => mix(v0, v1, t); list.push({ n: 34, w: r(0.35, 0.95), h: 0.62, shape: point(0.12, 0.5), tone: (t) => hue(Math.acos(-K(t)) / Math.PI * HALF, W(t)), at: (t) => on(K(t), W(t), up(t)) }); } });
    const hue = toneOf(A.mesh), wisp = (pts, w) => { const c = catmull(pts); list.push({ n: 36, w, h: 0.7, shape: point(0.2, 0.45), tone: (t) => hue(0.4, 0.45 + 0.4 * t), both: 1, at: (t) => { const [q, x, z] = c(t); return { p: V([m * x, q + EYE, z]), n: new THREE.Vector3(m * 0.85, 0, 0.5).normalize() }; } }); };
    wisp([[-58, 82, 24], [-38, 83.6, 17.6], [-18, 81.6, 17], [2, 77.8, 21.4], [18, 74.4, 27], [30, 71.8, 31.6]], 0.8);
    const sm = strands(list, { mat: M.hair }); if (sm) done(sm);
  } }
