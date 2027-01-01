// 細髮絲：貼著一束頭髮往下走的很多條細髮絲，合成一個網格（名稱 strand）。每條都是真的立體：中間鼓、兩頭收尖，離開髮片以後自己成一根。
// 只有函式，不建模；head.js、tails.js 呼叫。rig_hair.js 讓每一點跟著所屬髮片的同一列走。
// 平常的畫法只畫 both 的那些（分岔的髮尾、鬢角旁的細髮、蓋過黑影的亮絲），大塊依然乾淨；其餘貼著髮片的只在精緻渲染時畫（fine.js 切換 drawRange）。
// 描邊往後推了 push 個單位：貼著髮片的地方被髮片擋住，只有在輪廓上才露出來，和髮片自己的描邊接在一起。
import { emit, V, THREE, mix, clamp, smooth, GROUND, lamb, LIGHT } from './lib.js';
/** 固定種子的亂數：每次建出來都一樣 */
export const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 兩頭尖的寬度：頭 a 段內長出來，b 之後收尖 */
export const point = (a, b, p = 1) => (t) => smooth(-0.02, a, t) * (1 - clamp((t - b) / (1 - b), 0, 1) ** 1.6) ** p;
/** 離面多高：從髮片裡面鑽出來，才不會看到一截平平的頭 */
export const rise = (up, a = 0.12) => (t) => mix(-1, up, smooth(0, a, t));
/** list 每條：at(t)→{p,n}（中心的位置與朝外方向，y 向上的座標）、w 半寬、shape(t) 寬度比例、h 高寬比、n 段數、bias 亮暗（或 tone(t)：直接指定和底下髮片一樣的受光亮度）、free(t) 描邊粗細的比例（沒寫＝1）、both 平常的畫法也畫。o.still：材質不吃燈光 */
export function strands(list, o = {}) {
  const bothList = list.filter((q) => q.both);
  list = LIGHT ? bothList : [...bothList, ...list.filter((q) => !q.both)]; // 輕量模式只建平常也會畫的髮絲，平常用不到的精緻專用細絲不拖慢啟動
  if (!list.length) return null;
  const both = [0, 0];
  const pos = [], nor = [], out = [], bias = [], uv = [], idx = [], M = LIGHT ? 4 : 6, X = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3();
  list.forEach((q, id) => {
    const n = LIGHT ? Math.max(8, Math.round((q.n ?? 26) * 0.48)) : (q.n ?? 26), B = pos.length / 3, P = [], N = []; for (let j = 0; j <= n; j++) { const a = q.at(j / n); P.push(a.p); N.push(a.n); }
    for (let j = 0; j <= n; j++) {
      const t = j / n; T.copy(P[Math.min(n, j + 1)]).sub(P[Math.max(0, j - 1)]).normalize(); const nn = N[j].clone().addScaledVector(T, -N[j].dot(T)).normalize(); S.crossVectors(T, nn).normalize();
      const w = Math.max(0.02, q.w * q.shape(t)), h = Math.max(0.02, w * (q.h ?? 0.7)), f = q.free ? q.free(t) : 1, b = q.bias ?? 0, d = q.tone?.(t);
      for (let i = 0; i < M; i++) { const a = (i / M) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); X.copy(P[j]).addScaledVector(S, w * c).addScaledVector(nn, h * s); pos.push(X.x, X.y, X.z);
        X.set(0, 0, 0).addScaledVector(S, c / w).addScaledVector(nn, s / h).normalize(); nor.push(X.x, X.y, X.z); const k = f * smooth(0.02, 0.5, w); out.push(X.x * k, X.y * k, X.z * k); bias.push(d === undefined ? b : o.still ? d : d - lamb(new THREE.Vector3(nor.at(-3), nor.at(-2), nor.at(-1)))); uv.push(id * 3.37 + (0.5 - 0.5 * c) + (s < -0.01 ? 0.13 : 0), 1 - t); }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < M; i++) { const a = B + j * M + i, b = B + j * M + ((i + 1) % M), c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
    if (q.both) { both[0] = idx.length; both[1] = pos.length / 3; }
  });
  // 繞序和法線對一下
  if (idx.length >= 3) { const k0 = Math.min(idx.length - 3, M * 6 * 6) - (Math.min(idx.length - 3, M * 6 * 6) % 3), g = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]), [a, b, c] = idx.slice(k0, k0 + 3), n = g(b).sub(g(a)).cross(g(c).sub(g(a))); if (n.dot(new THREE.Vector3(nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2])) < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  const m = emit(pos, nor, out, bias, uv, idx, { name: 'strand', line: 1.05, push: 3, ...o }); if (list[0]?.tone && !o.still) m.userData.lit = true; return part(m, both);
}
/** userData.both＝平常也畫的部分有幾個索引、幾個頂點 */
const part = (m, both) => { m.userData.both = both; m.geometry.setDrawRange(0, both[0]); return m; };
/** 左右對稱、又不吃燈光的那一邊：直接把做好的翻過去，不必重算 */
export const flipped = (m, o = {}) => { if (!m) return null; const g = m.geometry.attributes, f = (a) => Array.from(a.array, (x, i) => (i % 3 ? x : -x)), k = Array.from(m.geometry.index.array); for (let i = 0; i < k.length; i += 3) [k[i + 1], k[i + 2]] = [k[i + 2], k[i + 1]];
  return part(emit(f(g.position), f(g.normal), f(g.aOut), Array.from(g.aBias.array), Array.from(g.uv.array), k, { name: 'strand', line: 1.05, push: 3, ...o }), m.userData.both); };
/** 曲面 at(a, b)→[x, 列, z] 上離面 d 的點與朝外的法線；e 是取斜率的步距，inner(a, b) 是「裡面」的參考點 */
export const onSurf = (at, inner, e = [2e-3, 2e-3]) => (a, b, d) => {
  const p = V(at(a, b)), n = V(at(a + e[0], b)).sub(V(at(a - e[0], b))).cross(V(at(a, b + e[1])).sub(V(at(a, b - e[1])))).normalize(), c = inner(a, b);
  if (n.x * (p.x - c[0]) + n.y * (p.y - (GROUND - c[1])) + n.z * (p.z - c[2]) < 0) n.negate(); return { p: p.addScaledVector(n, d), n }; };
/** 讀出一片髮在 (u, v) 的受光亮度（法線＋bias），髮絲拿去用，貼上去才和髮片同色；still：材質不吃燈光，明暗全在 bias */
export const toneOf = (m, still) => { const g = m.geometry.attributes, U = g.uv.array, N = g.normal.array, B = g.aBias.array; let W = 1; while (U[W * 2 + 1] === U[1]) W++; let h = 1; while ((h + 1) * W <= B.length && U[h * W * 2 + 1] < U[(h - 1) * W * 2 + 1]) h++;
  const at = (i, j) => { const k = j * W + i; return (still ? 0 : lamb({ x: N[k * 3], y: N[k * 3 + 1], z: N[k * 3 + 2] })) + B[k]; };
  return (u, v) => { const x = clamp(u, 0, 1) * (W - 1), y = clamp(v, 0, 1) * (h - 1), i = Math.min(W - 2, Math.floor(x)), j = Math.min(h - 2, Math.floor(y)), a = x - i, b = y - j; return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b); }; };
