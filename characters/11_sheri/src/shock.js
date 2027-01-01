// 「異質者」的頭髮：每一束的位置、寬度、黑影都是照官方圖描出來再換成立體的，不是亂數排的。
// shock.json：每束 { n 名稱, k 種類（plume 馬尾、short 髮際線短髮、cheek 蓋到臉頰的）, c 顏色, f 朝向, tw 繞著髮束再轉幾度, r 描線從全長的幾成開始（前面是從髮圈接過來、官方圖看不到的那段）, p [[x, y, z, 半寬]…] 根→尖 }。
// 座標以兩眼中點為原點（x 角色左、y 上、z 前），已經是定型後的位置，所以 fit.js 會跳過（userData.done）。
// 要調整：髮束的走向與粗細改 shock.json 的 p；黑影改下面的 INK；顏色改 TONE。
import DATA from './shock.json';
import { THREE, root, surf, cel, M, mix, clamp, smooth, pchip, catmull, D2R } from './lib.js';
/** 「異質者」的髮際線：離正前方的角度 → 高度（以眼睛為 0，量自官方圖） */
export const HEM = pchip(...DATA.hem);
const EYE = 233.6, still = { value: new THREE.Vector3(0, 0, 0) }; // 不吃燈光：明暗全寫在 bias（> 0 亮、< 0 暗）
const tone = (a, b) => { const m = cel(a, b, [10, 9, 7], { t1: 0.055, t2: -0.5 }); m.uniforms.uLight = still; return m; };
const TONE = { lit: tone([217, 225, 137], [172, 180, 96]), mid: tone([188, 198, 110], [146, 155, 78]), dark: tone([156, 165, 81], [120, 128, 60]) }; TONE.under = tone([217, 225, 137], [188, 198, 110]); // under：底層髮束，髮根和前排一樣亮，往上才轉暗
/** 黑影：每塊是一串 [沿髮束的位置 0 根 1 尖, 橫向起, 橫向迄]（-1、1 為兩側邊緣），量自官方圖 */
const INK = {
  N1: [[[0.02, -1, 1], [0.14, -0.5, 1], [0.24, 0, 1], [0.32, 0.72, 1], [0.36, 1, 1]], [[0.6, 1, 1], [0.69, -0.3, 1], [0.78, -0.62, 1], [0.84, -0.7, 0.55], [0.9, -0.75, -0.2], [0.95, -0.8, -0.8]]],
  N2: [[[0, -0.9, 0.3], [0.06, -0.8, 0.2], [0.12, -0.75, -0.35], [0.17, -0.7, -0.7]], [[0.74, 1, 1], [0.84, 0.72, 1], [0.93, 0.45, 1], [0.99, 0.4, 1]]],
  N3: [[[0, -0.4, 0.9], [0.08, -0.55, 0.85], [0.17, -0.3, 0.75], [0.25, 0.3, 0.6], [0.29, 0.5, 0.5]], [[0.6, -0.86, -0.2], [0.64, -0.84, -0.12], [0.68, -0.77, -0.32], [0.72, -0.67, -0.5], [0.755, -0.58, -0.58]]],
  N4: [[[0, -1, 0.6], [0.1, -1, 0.1], [0.2, -1, -0.5], [0.33, -1, -0.8], [0.37, -1, -1]], [[0.52, -0.9, -0.9], [0.6, -0.86, -0.4], [0.68, -0.72, 0.15], [0.75, -0.25, 0.85], [0.82, 0.3, 1], [0.88, 0.72, 1], [0.93, 1, 1]]],
  N5: [[[0, -1, 1], [0.08, -1, 0.7], [0.18, -1, 0.35], [0.26, -1, -0.45], [0.36, -1, -0.8], [0.42, -1, -1]]],
  N6: [[[0, -1, 0.6], [0.06, -1, -0.4], [0.13, -1, -1]]],
  N7: [[[0, -1, 1], [0.1, -1, 0.2], [0.17, -0.7, 0.45], [0.25, -0.1, 1], [0.32, 0.6, 1], [0.36, 1, 1]], [[0.55, 0.7, 0.7], [0.62, 0.5, 0.88], [0.7, 0.24, 0.9], [0.75, -0.2, 0.88], [0.79, -0.62, 0.86], [0.86, -1, 0.8], [0.94, -1, 0.5], [1, -1, 0.3]]],
  F1: [[[0.03, -0.3, 0.9], [0.09, 0.2, 1], [0.12, 1, 1]], [[0.21, -0.35, -0.35], [0.27, -0.25, 0.25], [0.33, 0, 0.7], [0.4, 0.42, 0.85], [0.47, 0.72, 0.85], [0.5, 0.9, 0.9]]],
  F2: [[[0, -0.9, 1], [0.07, -0.7, 1], [0.12, 0, 1], [0.17, 1, 1]], [[0.62, -1, -1], [0.72, -1, -0.78], [0.8, -1, -0.74], [0.88, -1, -1]]],
  F3: [[[0, -1, 1], [0.15, -1, 1], [0.2, -0.6, 1], [0.27, -0.1, 1], [0.36, 0.45, 1], [0.45, 1, 1]], [[0.62, -1, -1], [0.72, -1, -0.68], [0.8, -1, -0.42], [0.87, -1, -0.5], [0.95, -1, -1]]],
  F4: [[[0, -1, 1], [0.08, -0.2, 1], [0.18, 0.4, 1], [0.28, 0.72, 1], [0.38, 1, 1]]],
  F5: [[[0, -1, 1], [0.1, 0.1, 1], [0.24, 0.65, 1], [0.4, 1, 1]]],
  F6: [[[0, -1, 1], [0.06, -1, 0.7], [0.12, -0.75, 0.3], [0.2, -0.6, -0.1], [0.28, -0.45, -0.45]]],
  F7: [[[0, -1, 1], [0.1, -1, 1], [0.15, -1, -0.4], [0.2, -1, -1]], [[0.7, -1, -1], [0.78, -1, 0.3], [0.86, -1, 1], [1, -1, 1]]],
  H2: [[[0.1, -1, 0.1], [0.24, -1, -0.35], [0.36, -1, -1]]],
  H7: [[[0.02, 0.2, 1], [0.14, 0.62, 1], [0.26, 1, 1]]],
  H12: [[[0, 0.35, 1], [0.16, 0.6, 1], [0.34, 1, 1]]],
  H13: [[[0, 0.3, 1], [0.18, 0.6, 1], [0.36, 1, 1]]],
  H15: [[[0.02, -1, -0.45], [0.2, -1, -0.68], [0.38, -1, -1]]],
  H17: [[[0.12, -1, -1], [0.22, -1, -0.62], [0.32, -1, -0.45], [0.42, -1, -1]]],
  H19: [[[0.04, 0.62, 0.62], [0.1, 0.1, 0.62], [0.16, -0.1, 0.5], [0.23, -0.4, 0.2], [0.33, -0.3, -0.3]]],
  H21a: [[[0.24, -1, -1], [0.34, -1, -0.55], [0.44, -1, -1]], [[0.42, 1, 1], [0.52, 0.58, 1], [0.62, 0.68, 1], [0.72, 1, 1]]],
  H21b: [[[0.08, 0.72, 0.72], [0.17, 0.42, 0.9], [0.26, 0.36, 0.95], [0.35, 0.15, 0.85], [0.42, 0.15, 0.6], [0.5, 0.15, 0.15]]],
  B: [[[0.05, 1, 1], [0.16, 0.5, 1], [0.3, 0.42, 1], [0.48, 0.7, 1], [0.6, 1, 1]]],
  H21c: [[[0.2, 1, 1], [0.32, 0.6, 1], [0.44, 0.68, 1], [0.55, 1, 1]]],
};
/** 暗綠的影子：同樣的格式（只在官方圖有畫的地方） */
const SHADE = {
  C1: [[[0.3, 1, 1], [0.5, 0.45, 1], [0.8, -0.35, 1], [1, 0, 1]]], C2: [[[0.1, 0.8, 1], [0.35, 0.5, 1], [0.7, -0.1, 1], [0.92, 0, 1], [1, 1, 1]]],
  N1: [[[0.36, 0.6, 1], [0.5, 0.35, 1], [0.6, 0.6, 1]]], N7: [[[0.36, 0.5, 1], [0.5, 0.35, 1], [0.62, 0.2, 1], [0.7, 0.6, 1]]], H19: [[[0.4, 0.55, 1], [0.6, 0.4, 1], [0.85, 0.6, 1], [0.95, 1, 1]]],
};
/** 短髮跟著哪一束動（骨頭總數上限 256）；三節骨的馬尾 */
const SHARE = { H8: 'H7', H10: 'H9', H11: 'H12', H14: 'H13', H13b: 'H13', H16: 'H15', H18c: 'H18', H21b: 'H21a', H21c: 'H21a', H9b: 'H6', H4: 'H3', B1: 'H9', B2: 'H9', B3: 'H12', K0: 'H12', K1: 'H13', K2: 'H13', K3: 'H15', K5: 'H19' }, LONG = new Set(['N1', 'N2', 'N3', 'N4', 'F1', 'F2', 'F3', 'F4']);
const SEP = Math.PI * 2;
/** 一束髮的形狀：f(v) 給中心、寬度方向 N、朝外方向 R、半寬 W、厚度 H */
function frame(L) {
  const c = catmull(L.p), F = new THREE.Vector3(...L.f), sx = L.m ? -1 : 1, V = new THREE.Vector3(DATA.view[0] * sx, DATA.view[1], DATA.view[2]), fat = { plume: 0.3, short: 0.28, cheek: 0.16 }[L.k];
  const long = L.p.slice(1).reduce((s, p, i) => s + Math.hypot(...[0, 1, 2].map((k) => p[k] - L.p[i][k])), 0), v0 = L.k === 'plume' ? 0 : Math.min(0.3, 6 / long); // 短髮的根部收圓：方方的根會凸出髮際線，額角看起來像鋸齒
  return (v) => {
    const q = c(v), a = c(Math.min(1, v + 2e-3)), b = c(Math.max(0, v - 2e-3)), T = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize();
    const e = c(Math.min(1, v + 0.24)), g = c(Math.max(0, v - 0.24)), D = new THREE.Vector3(e[0] - g[0], e[1] - g[1], e[2] - g[2]).normalize(), Q = F.clone().applyAxisAngle(D, (L.tw ?? 0) * D2R * smooth(0, 0.3, v)); // 寬度方向看整體走向，不看局部：髮束正對朝向豎起來的那一小段才不會扭轉
    const N = new THREE.Vector3().crossVectors(D, Q); N.addScaledVector(T, -N.dot(T)).normalize(); const R = new THREE.Vector3().crossVectors(N, T);
    const seen = Math.abs(R.dot(V)) / Math.max(0.35, Math.sqrt(Math.max(0, 1 - T.dot(V) ** 2))), W = (Math.max(0.12, q[3]) / clamp(seen, 0.62, 1)) * (v0 && v < v0 ? mix(0.2, 1, Math.sqrt(smooth(0, v0, v))) : 1); // 描線量的是官方角度看到的寬；髮片轉開時加寬，看起來才一樣寬
    return { p: q, N, R, W, H: fat * W + 0.35 * smooth(0, 0.15, 1 - v) };
  };
}
const put = (f, x, y) => [f.p[0] + f.N.x * x + f.R.x * y, EYE - (f.p[1] + f.N.y * x + f.R.y * y), f.p[2] + f.N.z * x + f.R.z * y];
/** 建出全部髮束（平常隱藏）；scalp(角度, 列, 外擴)：頭皮表面的建模座標；rowOf(高度)：換成建模的列 */
export function shock({ scalp, rowOf }) {
  const n0 = root.children.length, mark = (m, o) => { Object.assign(m.userData, o); return m; };
  for (const L of DATA.locks) {
    L.m = L.n.endsWith('m'); const id = L.m ? L.n.slice(0, -1) : L.n, key = 'BK'.includes(id[0]) ? 'B' : id, f = frame(L), plume = L.k === 'plume', under = L.k === 'short' && L.c === 'mid', S = (u, v) => { const g = f(v), a = u * SEP; return put(g, g.W * Math.cos(a), g.H * Math.sin(a)); };
    mark(surf({ name: 'shock', mat: TONE[under ? 'under' : L.c], nu: plume ? 28 : 20, nv: plume ? 72 : 40, closed: true, wind: true, line: plume ? 1.5 : 1.35, lineV: (v) => (plume ? mix(0.2, 1, smooth(0.02, 0.2, v)) : smooth(0.02, 0.12, v)) * mix(0.5, 1, smooth(0, 0.08, 1 - v)), bias: under ? (u, v) => clamp((0.2 + 0.2 * Math.sin(u * SEP) - v) * 5, -0.3, 0.3) : 0.3, S }), { done: true, lock: L.n, kind: L.k, host: true, bones: LONG.has(L.n) ? 3 : 2, share: (SHARE[id] ?? id) + (L.m ? 'm' : '') });
    for (const [set, mat, lift] of [[SHADE[key], null, 0.35], [INK[key], M.ink, 0.5]]) for (const w of set ?? []) for (const back of plume && mat ? [1, -1] : [1]) { // 馬尾的背面也要有黑影
      const V0 = w.map((q) => (q[0] > 0 ? mix(L.r ?? 0, 1, q[0]) : 0)), A = pchip(V0, w.map((q) => q[1])), B = pchip(V0, w.map((q) => q[2])), v0 = V0[0], v1 = V0.at(-1), e = L.m ? -1 : 1;
      mark(surf({ name: 'shock', mat: mat ?? M.hairShade, line: 0, nu: 10, nv: Math.max(12, Math.round((v1 - v0) * (plume ? 80 : 44))), ref: null, S: (s, t) => { const v = mix(v0, v1, t), g = f(v), k = clamp(mix(A(v), B(v), s), -1, 1) * e; return put(g, k * g.W, back * (g.H * Math.sqrt(1 - k * k) + lift * (1 - 0.7 * Math.abs(k) ** 6))); } }), { done: true, lock: L.n, kind: L.k });
    }
  }
  // 髮際線：沿著弧長走，垂直往頭頂方向量距離 d，太陽穴那段直的髮際線厚度才會一致
  const tooth = (x) => Math.abs(((x % 1) + 1) % 1 - 0.5) * 2, K = 1.31, E = []; { let l = 0, p; for (let t = -73; t <= 73; t += 0.5) { const q = [t, HEM(Math.min(88, Math.abs(t)))]; if (p) l += Math.hypot((q[0] - p[0]) * K, q[1] - p[1]); E.push([l, ...q]); p = q; } }
  const LEN = E.at(-1)[0], T = pchip(E.map((e) => e[0]), E.map((e) => e[1])), on = (l, d, off) => { const t = T(l), a = T(Math.max(0, l - 4)), b = T(Math.min(LEN, l + 4)), h = (x) => HEM(Math.min(88, Math.abs(x))), dx = (b - a) * K, dy = h(b) - h(a), n = Math.hypot(dx, dy) || 1; return scalp(t - (d * dy) / n / K, rowOf(h(t) + (d * dx) / n), off); };
  // 髮根之間全黑：從髮際線往上，跨過髮帶的荷葉邊；上緣收成一根根尖的。額角那一段從高一點的地方開始，斜看才不會在髮際線外露出黑點
  const G = DATA.shell, NL = G.length - 1, rows = G[0].map((_, j) => catmull(G.map((r) => r[j]))), ND = rows.length - 1;
  mark(surf({ name: 'shock', mat: M.ink, line: 0, nu: 190, nv: 14, S: (u, v) => { const x = Math.abs(rows[0](u)[0]), f = mix(2.2 * smooth(37, 44, x) * (1 - smooth(56, 62, x)), (1 - 0.3 * tooth(u * NL * 0.52 + 0.2)) * ND, v), j = Math.min(ND - 1, Math.floor(f)), a = rows[j](u), b = rows[j + 1](u), q = a.map((x, k) => mix(x, b[k], f - j)); return [q[0], EYE - q[1], q[2]]; } }), { done: true, lock: 'scalp', kind: 'scalp' });
  // 髮根：緊貼皮膚的一道綠，往上分成一根根尖的，黑縫因此是往下收尖的三角形
  mark(surf({ name: 'shock', mat: TONE.lit, line: 0, nu: 260, nv: 6, bias: 0.3, S: (u, v) => { const l = u * LEN, k = tooth(l / 8.4) ** 2.4; const c = Math.abs(T(l)); return on(l, mix(-1.6 - 1.3 * smooth(40, 50, c) * (1 - smooth(62, 71, c)), mix(3.8, 7, smooth(54, 62, c)) + (10 + 4 * Math.sin(l * 0.11)) * k, v), mix(3.2, 4.8, smooth(0, 0.6, v))); } }), { lock: 'scalp', kind: 'scalp' });
  const l = root.children.slice(n0); l.forEach((m) => { m.visible = false; m.userData.up = true; }); return l; // up：只有「異質者」才會出現的零件
}
