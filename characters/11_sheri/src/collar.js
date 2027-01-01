import { surf, strap, ink, leaf, taper, profile, loft, tube, tubeS, solid, frame, T, normalAt, cel, flat, M, V, THREE, mix, clamp, smooth, pchip, catmull, D2R, GROUND, mirrorAt, root, tone, lit } from './lib.js';
import { skull } from './skull.js';
import { torso } from './torso.js';
const wm = (o) => cel([243, 243, 246], [196, 190, 210], [18, 14, 24], { t1: 0.02, t2: -1.5, ...o }), collarMat = wm();
const inkC = Object.assign(M.ink.clone(), { polygonOffset: false });
// ---------- 領：立領（貼頸）＋左右各一片向外翻下的尖領片 ----------
const stand = profile([[300, 0, 34, 33, -35.5, 2], [318, 0, 34.5, 34.5, -37, 2], [345, 0, 42, 48, -43, 2.3], [365, 0, 48, 60, -47, 2.6]]);
const col = profile([[300, 0, 35, 34, -36, 2], [318, 0, 37, 37, -39, 2], [345, 0, 49, 52.5, -47, 2.35], [365, 0, 58, 63.5, -53, 2.7], [404, 0, 62, 78, -59, 2.6]]);
const top = pchip([0, 25, 60, 100, 180], [346, 330, 314, 306, 304]), fo = (t) => (t > 180 ? 360 - t : t);
surf({ name: 'collar', mat: collarMat, nu: 150, nv: 14, thick: 1.6, line: 1, ref: [0, 330, 0], bias: -0.75, S: (u, v) => { const t = mix(9.5, 350.5, u), r = top(fo(t)) + 0.6 + v * mix(2, 34, smooth(14, 75, fo(t))), k = smooth(12, 70, fo(t)), a = col.at(t, r, -1.6), b = stand.at(t, r, 1); return a.map((x, i) => mix(x, b[i], k)); } });
const TIP = [37, 403], edge = catmull([TIP, [47, 386], [60, 369.5], [78, 360], [110, 354], [145, 350.5], [180, 349.5]]); // 領片下緣：領尖 → 肩 → 後中
const eu = pchip([0, 0.3, 1], [0, 0.36, 1]);
// 垂到肩上的部分要躺在外套上：落進身體裡的點往上抬到布面之上
const inside = ([x, , z], r) => { if (r < 334) return false; const [cx, hw, zf, zb, k] = torso.f.map((g) => g(r)), a = (zf + zb) / 2, b = (zf - zb) / 2, m = 1.2; return (Math.abs(x - cx) / (hw * (1 - 0.07 * smooth(338, 362, r)) + m)) ** k + (Math.abs(z - a) / (b + m)) ** k < 1; };
const drape = (p) => { const g = 3.2; if (!inside(p, p[1] + g)) return p; let a = 333, b = p[1] + g; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; inside(p, c) ? (b = c) : (a = c); } return [p[0], a - g, p[2]]; };
// 內緣（喉前 → 領尖）照官方是一條直線：x 9 → 43，列 341 → 403
const fix = (v) => { const r = mix(top(8.5) - 0.4, TIP[1], v), [, hw, , , k] = col.f.map((g) => g(r)); return Math.asin(Math.min(1, ((9 + 34 * v) / hw) ** (k / 2))) / D2R - mix(8.5, TIP[0], v); };
export const leafAt = (u, v) => { const w = eu(u), e = edge(w), t0 = mix(8.5, 180, w ** 1.25), r0 = top(t0) - 0.4, r = mix(r0, e[1], v), t = mix(t0, e[0], v) + (w < 0.3 ? fix(v) * (1 - smooth(0, 0.3, w)) : 0), roll = 3.4 * Math.sqrt(1 - (1 - Math.min(1, v / 0.12)) ** 2); return drape(col.at(t, r, roll - 0.4 + 1.2 * v * v)); };
for (const s of [1, -1]) {
  const L = (u, v) => { const p = leafAt(u, v); return [p[0] * s, p[1], p[2]]; };
  const az = (u, v) => { const w = eu(u), t = mix(mix(8.5, 180, w ** 1.25), edge(w)[0], v); return s > 0 ? t : 360 - t; }, back = tone((u, v) => clamp(Math.max(100 + 6 * v - az(u, v), az(u, v) - 212 - 8 * v) / 14, -0.35, 0.35), 0.02); // 側後方的明暗界線直接指定，和外套同一側
  surf({ name: 'collar', mat: collarMat, nu: 110, nv: 40, thick: 2.2, line: 1.2, lineU: (u) => (u > 0.995 ? 0 : 1), ref: [0, 350, 0], S: L, bias: lit((u, v, n, inner) => (Math.abs(180 - az(u, v)) < 100 ? back(u, v, n, inner) : -0.9 * (1 - smooth(-0.07, 0.07, v - (0.3 - 0.24 * smooth(0, 0.3, u)) * (1 - smooth(0.75, 1, u) * 0.4))))) });
  // 領片邊緣壓線（離下緣與內緣約 4 單位的精緻車縫細線，不超出領片）
  const seamU = (u, v) => { const e = 0.008, p = L(u, v), n = V(L(Math.min(1, u + e), v)).sub(V(L(Math.max(0, u - e), v))).cross(V(L(u, Math.min(1, v + e))).sub(V(L(u, Math.max(0, v - e))))).normalize(); if (n.dot(V(p).sub(V([0, 350, 0]))) < 0) n.negate(); return [p[0] + n.x * 0.55, p[1] - n.y * 0.55, p[2] + n.z * 0.55]; };
  surf({ name: 'collar', mat: M.whiteShade, nu: 80, nv: 2, line: 0, ref: [0, 350, 0], S: (u, v) => seamU(mix(0.055, 0.96, u), 0.915 + (v - 0.5) * 0.014) });
  surf({ name: 'collar', mat: M.whiteShade, nu: 2, nv: 30, line: 0, ref: [0, 350, 0], S: (u, v) => seamU(0.052 + (u - 0.5) * 0.010, mix(0.14, 0.915, v)) });
}
// 領口：前面用一條窄白邊把立領接起來；底下的黑裡布填滿兩片領子之間，再沿著領片內緣往下收到領尖（官方每張都有這塊黑）
strap(stand.at, [[-17, 340.4], [-10, 342.2], [-5, 343.3], [-2, 344.4], [0, 344.9], [2, 344.4], [5, 343.3], [10, 342.2], [17, 340.4]], 2.6, { name: 'collar', mat: collarMat, off: (t) => mix(-1.5, 2.4, smooth(0.08, 0.26, Math.min(t, 1 - t))), thick: 0.8, line: 0.9, n: 72 });
const chest = (x, r) => { const [cx, hw, zf, zb, k] = torso.f.map((g) => g(r)), a = (zf + zb) / 2, b = (zf - zb) / 2; return a + b * Math.max(0, 1 - Math.min(1, Math.abs(x - cx) / hw) ** k) ** (1 / k); };
const inner = catmull([[0, 344], [0, 350], [0, 357], [0, 364], [0, 371], [3, 378], [9, 383], [17, 385.4], [24, 389], [31, 394], [37, 398.8], [42, 403]]); // 黑裡布的內緣（中線 → 骷髏下巴旁 → 領尖）
for (const s of [1, -1]) surf({ name: 'collar', mat: inkC, nu: 60, nv: 16, thick: 1, line: 0, ref: [0, 360, 0], S: (u, v) => {
  const e = leafAt(0.012, mix(0.065, 0.93, u)), q = inner(u), end = smooth(0.7, 1, u), z1 = mix(Math.max(chest(q[0], q[1]) + 1.4, mix(43, 62, smooth(343, 372, q[1])) * (1 - smooth(4, 12, q[0]))), e[2] - 2.6, end), k = v ** 0.9;
  return [s * mix(e[0] + 1.5 * (1 - end), mix(q[0], e[0] - 0.4, end ** 3), k), mix(e[1], q[1], k), mix(e[2] - mix(7, 2.6, smooth(0, 0.25, u)), z1, k)]; } });
skull([0, 371.5, 75.5], new THREE.Vector3(0, 0.3, 1), 40, { red: 1, tall: 1.06 }); // 略往上仰，正面看會矮一點，拉高補回來（官方高寬比 1.07）
