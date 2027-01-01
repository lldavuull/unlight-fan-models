import { surf, table, solid, frame, T, cel, flat, M, V, THREE, mix, clamp, smooth, D2R, GROUND } from './lib.js';
import { decal, fillShape, strokeShape, vcolMat } from './decal.js';
const on = (m) => Object.assign(m, { polygonOffset: false }), black = on(M.ink.clone()), glow = on(flat([92, 18, 32])), pupil = on(flat([186, 24, 36])), shine = on(vcolMat());
export const iron = cel([168, 166, 169], [128, 125, 132], [18, 14, 20], { t1: -0.3, t2: -0.95 });
// ---------- 骷髏扣：照官方圖描的比例（寬 39、高 42）：圓顱、往下急收、方下巴；眼窩是斜的杏仁形，沒有鼻子，兩道短齒縫 ----------
const TILT = 50 * D2R, EX = 9.1, EY = 4, EA = 9.6, EB = 4.5; // 眼窩：外端高內端低；中心、半長、半寬
/** 杏仁形：k 整體縮放；外端尖、內端圓 */
const almond = (s, k, n = 24) => { const P = []; for (let i = 0; i < 2 * n; i++) { const q = (i / n) * Math.PI, t = -Math.cos(q), h = (i < n ? 1 : -1) * EB * k * (1 - t) * (1 + t) ** 0.55 / 1.068, a = EA * k * t; P.push([s * (EX + a * Math.cos(TILT) - h * Math.sin(TILT)), EY + a * Math.sin(TILT) + h * Math.cos(TILT)]); } return P; };
const disc = (x, y, a, b, n = 28) => Array.from({ length: n }, (_, i) => [x + a * Math.cos((i / n) * 2 * Math.PI), y + b * Math.sin((i / n) * 2 * Math.PI)]);
export function skull(p, n, size, o = {}) { // size = 高度；局部座標 x 右、y 上、z 朝前（高 42）；tall：只拉高
  const k = size / 42, m = o.mat ?? iron, F = frame(p, n, o.up), out = (x, y, z) => { const w = new THREE.Vector3(x, y * (o.tall ?? 1), z).multiplyScalar(k).applyMatrix4(F); return [w.x, GROUND - w.y, w.z]; };
  // [離頭頂, 半寬, 前, 後]
  const f = table([[0, 0.8, 1, -1], [0.5, 5.2, 4.6, -4.2], [1.4, 8.8, 7.2, -6.6], [2.8, 12.2, 9.6, -8.8], [6.2, 15.9, 12.2, -10.8], [10.6, 18.6, 13.7, -12], [15, 19.6, 14.3, -12], [19.5, 19.1, 14.2, -11.8], [23.9, 17.3, 13.8, -10.8], [27.4, 14.9, 13.4, -9.4], [29.8, 12.9, 13.2, -8.2], [31.6, 12, 13.2, -7.4], [35, 11.3, 13, -7], [39, 10.8, 12.3, -6.6], [40.6, 10.4, 11.4, -6], [41.6, 9, 9.4, -4.6], [42, 6.4, 6.6, -2.4]]), K = 2.2;
  const dent = (x, y) => { const X = Math.abs(x) - EX, Y = y - EY, a = (X * Math.cos(TILT) + Y * Math.sin(TILT)) / EA, b = (-X * Math.sin(TILT) + Y * Math.cos(TILT)) / EB; return -2.6 * (1 - smooth(0.35, 1.15, Math.hypot(a, b))); };
  const front = (x, y) => { const r = clamp(21 - y, 0, 42), [w, a, b] = f.map((g) => g(r)); return (a + b) / 2 + ((a - b) / 2) * Math.max(0, 1 - Math.min(1, Math.abs(x) / w) ** K) ** (1 / K) + dent(x, y); };
  surf({ name: 'skull', mat: m, nu: 144, nv: 84, closed: true, cap1: 1, smoothN: 3, line: 1.6, bias: (u, v) => 0.9 * smooth(0.9, 0.97, v), S: (u, v) => { const r = 42 * (v < 0.1 ? v * v * 5 + v * 0.5 : v), [w, a, b] = f.map((g) => g(r)), q = u * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), x = w * Math.sign(s) * Math.abs(s) ** (2 / K), z = (a + b) / 2 + ((a - b) / 2) * Math.sign(c) * Math.abs(c) ** (2 / K), y = 21 - r; return out(x, y + 0.26 * smooth(34, 42, r) * (a - z), z + (c > 0 ? dent(x, y) * smooth(0, 0.3, c) : 0)); } }); // 下巴底面往後斜上，正面看不到底
  const at = (x, y) => { const e = 0.15, q = (a, b) => V(out(a, b, front(a, b))), n = q(x + e, y).sub(q(x - e, y)).cross(q(x, y + e).sub(q(x, y - e))).normalize(); return { p: out(x, y, front(x, y)), n }; };
  const put = (L, mat, off, name) => decal(L, at, { name, mat, off, L: 0.8 }), both = (g) => [1, -1].map(g);
  put(both((s) => fillShape(almond(s, 1))), black, 0.25, 'socket');
  if (o.red) { put(both((s) => fillShape(almond(s, 0.62))), glow, 0.45, 'socket'); put(both((s) => fillShape(disc(s * (EX - 0.7), EY - 0.8, 1.9, 1.9))), pupil, 0.65, 'socket'); }
  if (!o.mat) decal([fillShape(disc(-2.4, 13.2, 5.4, 4.4))], at, { name: 'socket', mat: shine, off: 0.16, L: 0.8, color: (x, y) => { const q = 1 - smooth(0.1, 1, Math.hypot((x + 2.4) / 5.4, (y - 13.2) / 4.4)); return [168, 166, 169].map((c, i) => mix(c, [226, 225, 229][i], q) / 255); } }); // 額頭的柔光
  put(both((s) => strokeTaper(Array.from({ length: 15 }, (_, i) => [s * mix(4.9, 4.3, i / 14), mix(-9.6, -18.4, i / 14)]), 1.7)), black, 0.25, 'teeth');
  if (o.horn) for (const [x, y, a] of [[-14, 13, 0.5], [14, 13, -0.5], [-5, 20, 0.15], [6, 20, -0.15], [-18, 2, 1.2], [18, 2, -1.2]]) solid(new THREE.ConeGeometry(3.6, 13, 8), F.clone().multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(T(x, y, -2, 1, 1, 1, a)), { mat: m, line: 1.2, name: 'horn' });
}
/** 兩端收細（但不收到零）的線 */
function strokeTaper(P, w) { const s = strokeShape(P, 1), n = P.length; s.P = s.P.map((q, i) => { const c = P[i >> 1], t = (i >> 1) / (n - 1), h = w * mix(0.3, 1, Math.sin(Math.PI * t) ** 0.6); return [c[0] + (q[0] - c[0]) * h, c[1] + (q[1] - c[1]) * h]; }); return s; }
