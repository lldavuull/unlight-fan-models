// 髮帶外緣的荷葉邊：一整條布沿髮帶繞一圈，摺成一個一個圓鼓鼓的布捲，根部收緊、開口往下收。
// 要調整：一摺多寬改 PF（前緣）、PB（後緣）；鼓多高改 HI；開口收多少改 DROOP；布捲往兩邊擠出去多少改 BULGE；邊緣圓弧多深改 SCALLOP；布捲之間的摺溝多寬改 GAP。
import { THREE, root, surf, M, mix, clamp, smooth, pchip, D2R, LIGHT, FAST } from './lib.js';
const LEN = 16.5, M0 = 2400, PF = pchip([0, 28, 50, 70, 90], [31, 30, 26, 21, 19.5]), PB = pchip([0, 35, 62, 90], [29, 27, 22, 19.5]); // 正中大、兩端密
const HI = (p) => 4.5 + 0.26 * p, BULGE = 0.26, SCALLOP = 0.46, DROOP = 0.6, GAP = 0.085, STEP = FAST ? 6 : LIGHT ? 10 : 32; // STEP：每一摺切幾格
/** 一摺裡的位置 0～1 → [往兩邊的位置 -0.5～0.5, 拱起的比例 0～1]：半個橢圓，摺溝磨圓一點 */
const E = 0.2, puff = (t) => { if (t <= GAP || t >= 1 - GAP) return [t - 0.5, 0]; const f = (Math.PI * (t - GAP)) / (1 - 2 * GAP), n = Math.sin(f); return [(GAP - 0.5) * Math.cos(f) * (1 + BULGE * n), (Math.sqrt(n * n + E * E) - E) / (Math.sqrt(1 + E * E) - E)]; };
/** h：髮帶的曲面 band(角度, 前後, 離髮套多高)、半寬 bw0、每度多長 unit、兩端圓弧 AE／AR、參考軸 BR、馬尾根部鼓起 rise。回傳 build(press)：press 1＝前排壓平在髮帶底下（異質者） */
export function headfrill(h) {
  const { band, bw0, unit, rise, AE, AR, BR } = h, Q = [], per = (A, e) => mix(PB(Math.abs(A)), PF(Math.abs(A)), (e + 1) / 2);
  const edge = (w) => { const q = w % 4; // 由正面中央出發：前緣右半 -> 右端圓弧 -> 後緣 -> 左端圓弧 -> 前緣左半
    if (q < 0.5) return [q * 2 * AE, 1, 90]; if (q < 1.5) { const t = 90 - (q - 0.5) * 180; return [AE + AR * Math.cos(t * D2R), Math.sin(t * D2R), t]; }
    if (q < 2.5) return [AE - (q - 1.5) * 2 * AE, -1, -90]; if (q < 3.5) { const t = -90 + (q - 2.5) * 180; return [-AE - AR * Math.cos(t * D2R), Math.sin(t * D2R), 180 - t]; } return [-AE + (q - 3.5) * 2 * AE, 1, 90]; };
  let L = 0, p0; for (let i = 0; i <= M0; i++) { const [A, e, g] = edge(Math.min((i / M0) * 4, 3.99999)), D = e * bw0(A); if (p0) L += Math.hypot((A - p0[0]) * unit((A + p0[0]) / 2, D), D - p0[1]) / per(A, e); p0 = [A, D]; Q.push([L, A, D, Math.cos(g * D2R), Math.sin(g * D2R), per(A, e)]); } // L：累積摺數
  const N = Math.round(L);
  const at = (u) => { const l = (((u % 1) + 1) % 1) * L; let i = 0, j = M0; while (j - i > 1) { const m = (i + j) >> 1; Q[m][0] <= l ? (i = m) : (j = m); } const t = (l - Q[i][0]) / (Q[j][0] - Q[i][0] || 1); return Q[i].map((v, k) => mix(v, Q[j][k], t)); };
  const low = (A) => mix(2.6, 5.4, smooth(42, 74, Math.abs(A)));
  return (press) => {
    const n0 = root.children.length, pos = (u, v, f) => {
      const [, A, D, ca, sa, p] = at(u), i = Math.floor(N * u + 1e-9), t = N * u - i, [x, q] = puff(t), g = press * smooth(-0.3, 0.7, sa), k = smooth(0, 0.36, v), open = 1 - DROOP * smooth(0.42, 1.06, v) ** 1.4, hi = 1 + 0.1 * Math.sin(5.3 * i + 1);
      const out = mix(v * (LEN + 3) * (1 - SCALLOP + (SCALLOP + 0.05 * Math.sin(3.1 * i + 2)) * q) - 3, 2 * v - 3, g), ds = (p * (x - t + 0.5) + 1.3 * Math.sin(2.3 * i) * q * v) * k * (1 - g), D1 = D + out * sa - ds * ca;
      const up = mix(low(A) + HI(p) * hi * q * k * open + 0.8 * v, low(A) - 1.5, g), A1 = A + (out * ca + ds * sa) / unit(A, D1), l = low(A) + (D < 0 ? rise(band(A1, D1, 0), smooth(0.1, 0.55, v)) : 0); return band(A1, D1, f(up + l - low(A), l)); };
    // 布捲開口裡的那面黑牆。上緣沿著布面的法線往裡面縮 1.35（布厚 1.1，再留一點點），下緣往格子中間收。法線用兩個切線的外積，側壁才不會翻到外面
    const wall = Array.from({ length: N * STEP }, (_, i) => { const u = i / (N * STEP), V0 = 12 / 14, c = (Math.floor(i / STEP) + 0.5) / N, P = (a, b) => new THREE.Vector3(...pos(u + a, V0 + b, (up) => up)), e = 0.005 / N;
      const n = P(e, 0).sub(P(-e, 0)).cross(P(0, 0.01).sub(P(0, -0.01))).setLength(-1.35); const q = puff((i % STEP) / STEP)[1]; return [pos(mix(u, c, 0.35), V0, (up, lo) => mix(up - 1.4, lo - 2.4, q ** 0.6)), P(0, 0).add(n).toArray()]; });
    surf({ name: 'headfrill', mat: M.white, nu: N * STEP, nv: FAST ? 5 : LIGHT ? 8 : 16, exact: true, closed: true, thick: 1.1, line: 1.15, ref: BR, bias: (u, v, n, inner) => (inner ? -3 : 0), S: (u, v) => pos(u, v, (up) => up) }); // 布的裡面一律是影子，摺溝裡才不會露出白色碎片
    surf({ name: 'frillshadow', mat: Object.assign(M.ink.clone(), { polygonOffset: false }), line: 0, nu: N * STEP, nv: 1, exact: true, closed: true, ref: BR, S: (u, v) => { const x = (((u % 1) + 1) % 1) * wall.length, i = Math.floor(x), p = wall[i], q = wall[(i + 1) % wall.length]; return [0, 1, 2].map((k) => mix(mix(p[0][k], q[0][k], x - i), mix(p[1][k], q[1][k], x - i), v)); } }); // 不可用深度偏移，否則側看時會透到布的前面
    surf({ name: 'frillshadow', mat: M.ink, line: 0, nu: N * (FAST ? 6 : LIGHT ? 10 : 20), nv: FAST ? 1 : LIGHT ? 2 : 4, exact: true, closed: true, ref: BR, S: (u, v) => pos(u, 0.9 * v, (up, lo) => lo - 2.2) }); // 布底下的黑影
    surf({ name: 'frillshadow', mat: M.ink, line: 0, nu: N * STEP, nv: 1, exact: true, closed: true, ref: BR, S: (u, v) => { const p = wall[Math.floor((((u % 1) + 1) % 1) * wall.length + 1e-6) % wall.length][0], q = pos(u, 0.9, (up, lo) => lo - 2.2); return p.map((a, k) => mix(a, q[k], v)); } }); // 黑牆的下緣接到黑影的外緣，兩端轉彎的地方才不會漏出背景
    for (let i = 0; i < N; i++) surf({ name: 'ink', mat: M.ink, line: 0, nu: 4, nv: 18, ref: BR, S: (a, b) => pos((i + (a - 0.5) * 2.1 * GAP * mix(1, 0.12, smooth(0, 1, b))) / N, mix(0.05, 0.78, b), (up) => up + 0.4) }); // 摺溝的墨線：從根部往外收尖
    const R = (k) => { const x = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); }; // 固定的亂數
    for (let i = 0; i < N; i++) for (const e of [-1, 1]) { const c = e * mix(0.1, 0.2, R(i * 2 + e)), l = mix(0.3, 0.46, R(i * 3 + 7 * e)); surf({ name: 'ink', mat: M.ink, line: 0, nu: 3, nv: 14, ref: BR, S: (a, b) => pos((i + 0.5 + c * (1 + 0.35 * b) + (a - 0.5) * 0.034 * (1 - b) ** 0.8) / N, mix(0.12, l, b), (up) => up + 0.45) }); } // 布捲上的收褶線
    // 開口那一面：沿著圓弧邊一道壓線，再從邊緣往上收兩道細褶（參考水銀燈髮帶的花邊），正面看才像布，不像一顆顆白石頭
    surf({ name: 'headfrill', mat: Object.assign(M.whiteShade.clone(), { polygonOffset: false }), line: 0, nu: N * STEP, nv: 1, exact: true, closed: true, ref: BR, S: (u, b) => pos(u, 0.85 + (b - 0.5) * 0.034, (up) => up + 0.4) });
    for (let i = 0; i < N; i++) for (const e of [-1, 1]) { const c = e * mix(0.13, 0.24, R(i * 5 + e)), l = mix(0.74, 0.6, R(i * 7 + 3 * e)); surf({ name: 'ink', mat: M.ink, line: 0, nu: 3, nv: 12, ref: BR, S: (a, b) => pos((i + 0.5 + c * (1 - 0.25 * b) + (a - 0.5) * 0.024 * (1 - b) ** 0.8) / N, mix(0.985, l, b), (up) => up + 0.5) }); }
    return root.children.slice(n0); };
}
