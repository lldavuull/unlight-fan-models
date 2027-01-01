// 平面圖形：把「圖上讀到的點」變成平滑的外形，再貼到曲面上成為真正的網格（沒有貼圖）。
import polygonClipping from 'polygon-clipping';
import { THREE, emit, catmull, clamp, mix } from './lib.js';
/** 外形 {area:[[x,y],[x,y,1]…]}：依序繞一圈；第三個數寫 1 表示尖角，其餘自動平滑 */
function area(pts, step = 6) {
  const n = pts.length, corner = pts.map((p) => p[2] === 1), first = corner.indexOf(true), Q = [];
  if (first < 0) { const g = (i) => pts[((i % n) + n) % n]; for (let i = 0; i < n; i++) for (let j = 0; j < step; j++) { const s = j / step, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; Q.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * s * s + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * s * s * s))); } return Q; }
  let run = [pts[first]]; for (let i = 1; i <= n; i++) { const k = (first + i) % n; run.push(pts[k]); if (corner[k]) { const f = catmull(run.map((p) => p.slice(0, 2))), m = (run.length - 1) * step; for (let j = 0; j < m; j++) Q.push(f(j / m)); run = [pts[k]]; } }
  return Q;
}
/** 筆畫 {stroke:[[x,y,寬]…]}：中線加上每一點的寬度 */
function stroke(pts, step = 8) { const c = catmull(pts), m = (pts.length - 1) * step, A = [], B = [];
  for (let i = 0; i <= m; i++) { const t = i / m, [x, y, w] = c(t), a = c(Math.min(1, t + 1e-3)), b = c(Math.max(0, t - 1e-3)), dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1, h = Math.max(0.02, w) / 2; A.push([x - (dy / l) * h, y + (dx / l) * h]); B.unshift([x + (dy / l) * h, y - (dx / l) * h]); }
  return [...A, ...B]; }
export const ellipse = (x, y, a, b, n = 48) => Array.from({ length: n }, (_, i) => [x + a * Math.cos((i / n) * 2 * Math.PI), y + b * Math.sin((i / n) * 2 * Math.PI)]);
/** 任何一種圖形 -> 點列 */
export const outline = (s) => (s.area ? area(s.area) : s.stroke ? stroke(s.stroke) : s.ellipse ? ellipse(...s.ellipse) : s);
/** 兩個圖形的交集（虹膜只留在眼白範圍內、牙齒只留在嘴裡） */
export const cut = (A, B) => polygonClipping.intersection([A], [B]).map((p) => p[0].slice(0, -1));
/** 往外擴 d */
export const grow = (P, d) => { const n = P.length, A = Math.sign(P.reduce((a, [x, y], i) => { const [X, Y] = P[(i + 1) % n]; return a + x * Y - X * y; }, 0)); return P.map(([x, y], i) => { const [a, b] = P[(i + n - 1) % n], [c, e] = P[(i + 1) % n], dx = c - a, dy = e - b, l = Math.hypot(dx, dy) || 1; return [x + (A * d * dy) / l, y - (A * d * dx) / l]; }); };

const tidy = (P) => P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
/** 太長的邊對半切，貼到曲面上才會跟著彎；同一條邊兩側一起切，不會裂開 */
function refine(P, T, L) { P = P.map((p) => [...p]);
  for (let it = 0; it < 12; it++) { const M = new Map(), mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (M.has(k)) return M.get(k); const p = P[a], q = P[b]; let v = -1; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > L) { v = P.length; P.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); } M.set(k, v); return v; };
    const N = []; let split = false;
    for (const [a, b, c] of T) { const x = mid(a, b), y = mid(b, c), z = mid(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) { N.push([a, b, c]); continue; } split = true;
      if (n === 3) N.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
      else { let [A, B, C, X, Y, Z] = [a, b, c, x, y, z]; if (n === 1) { while (X < 0) [A, B, C, X, Y, Z] = [B, C, A, Y, Z, X]; N.push([A, X, C], [X, B, C]); } else { while (Z >= 0) [A, B, C, X, Y, Z] = [B, C, A, Y, Z, X]; N.push([X, B, Y], [A, X, Y], [A, Y, C]); } } }
    T = N; if (!split) break; }
  return [P, T]; }
/** 把平面圖形貼到曲面上。shapes：點列的陣列；at(a,b) -> { p:[x,y,z], n:法線 }；off：離面多高（數字或函式）；
 *  skirt：側壁往下接到這個深度，成為有厚度的實體；color(a,b)：頂點色 */
export function decal(shapes, at, o) {
  const pos = [], nor = [], idx = [], col = [], uv = [], off = typeof o.off === 'function' ? o.off : () => o.off ?? 0.25;
  for (const s of shapes) { const Q = tidy(s); if (Q.length < 3) continue;
    const [P, T] = refine(Q, THREE.ShapeUtils.triangulateShape(Q.map((p) => new THREE.Vector2(p[0], p[1])), []).map((t) => [...t]), o.L ?? 2), B = pos.length / 3, F = P.map((p) => at(p[0], p[1]));
    const put = (i, d) => { const { p, n } = F[i]; pos.push(p[0] + n.x * d, -p[1] + n.y * d, p[2] + n.z * d); nor.push(n.x, n.y, n.z); uv.push(P[i][0] / 100, -P[i][1] / 100); if (o.color) col.push(...o.color(P[i][0], P[i][1])); };
    P.forEach((p, i) => put(i, off(p[0], p[1]))); const E = new Map();
    for (const [a, b, c] of T) { const A = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); if (Math.abs(A) < 1e-9) continue; const q = A < 0 ? [a, b, c] : [a, c, b]; idx.push(...q.map((i) => i + B)); for (let i = 0; i < 3; i++) { const x = q[i], y = q[(i + 1) % 3], k = y + '_' + x; E.has(k) ? E.delete(k) : E.set(x + '_' + y, [x, y]); } }
    if (o.skirt !== undefined) { const D = new Map(), low = (i) => { if (!D.has(i)) { D.set(i, pos.length / 3); put(i, typeof o.skirt === 'function' ? o.skirt(P[i][0], P[i][1]) : o.skirt); } return D.get(i); }; for (const [a, b] of E.values()) { const c = low(a), d = low(b); idx.push(a + B, c, b + B, b + B, c, d); } } }
  if (!idx.length) return null;
  const m = emit(pos, nor, nor, Array(pos.length / 3).fill(0), uv, idx, { name: o.name, mat: o.mat, line: 0, bind: o.bind });
  if (o.color) m.geometry.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); return m; }
/** 用一條直線把多邊形切掉一側（軸 k 的 v；sg＝1 留大的、-1 留小的） */
const clip = (P, k, v, sg) => { const R = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], p = (a[k] - v) * sg, q = (b[k] - v) * sg; if (p >= 0) R.push(a); if (p > 0 !== q > 0 && p !== 0 && q !== 0) { const t = p / (p - q), c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; c[k] = v; R.push(c); } } return R; };
/** 衣服、頭髮上的圖案：線條做成長條帶、色塊切成邊長 L 的小格再貼到曲面上。點數比 decal 少很多；at、off 同 decal */
export function sheet(shapes, at, o) {
  const pos = [], nor = [], idx = [], uv = [], L = o.L ?? 5, off = o.off ?? 0.5;
  const put = (a, b) => { const { p, n } = at(a, b); pos.push(p[0] + n.x * off, -p[1] + n.y * off, p[2] + n.z * off); nor.push(n.x, n.y, n.z); uv.push(a / 100, -b / 100); return pos.length / 3 - 1; };
  for (const s of shapes) {
    if (s.stroke) { const P = s.stroke, c = catmull(P), m = P.length - 1, T = [0]; for (let i = 0; i < m; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), k = Math.max(m === 1 ? 1 : d < 2 ? 1 : 3, Math.ceil(d / L)); for (let j = 1; j <= k; j++) T.push((i + j / k) / m); }
      let q = null; for (const t of T) { const [x, y, w] = c(t), a = c(Math.min(1, t + 1e-3)), b = c(Math.max(0, t - 1e-3)), dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1, h = Math.max(0.05, w) / 2, r = [put(x - (dy / l) * h, y + (dx / l) * h), put(x + (dy / l) * h, y - (dx / l) * h)]; if (q) idx.push(q[0], r[0], q[1], q[1], r[0], r[1]); q = r; } continue; }
    const Q = tidy(s.area ? area(s.area, 4) : outline(s)); if (Q.length < 3) continue; const M = new Map(), id = (p) => { const k = Math.round(p[0] * 500) + '_' + Math.round(p[1] * 500); if (!M.has(k)) M.set(k, put(p[0], p[1])); return M.get(k); }, X = Q.map((p) => p[0]);
    for (let i = Math.floor(Math.min(...X) / L); i * L < Math.max(...X); i++) { const C = clip(clip(Q, 0, i * L, 1), 0, (i + 1) * L, -1); if (C.length < 3) continue; const Y = C.map((p) => p[1]);
      for (let j = Math.floor(Math.min(...Y) / L); j * L < Math.max(...Y); j++) { const D = tidy(clip(clip(C, 1, j * L, 1), 1, (j + 1) * L, -1)); if (D.length < 3) continue;
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(D.map((p) => new THREE.Vector2(p[0], p[1])), [])) { const A = (D[b][0] - D[a][0]) * (D[c][1] - D[a][1]) - (D[b][1] - D[a][1]) * (D[c][0] - D[a][0]); if (Math.abs(A) < 1e-7) continue; A < 0 ? idx.push(id(D[a]), id(D[b]), id(D[c])) : idx.push(id(D[a]), id(D[c]), id(D[b])); } } } }
  return idx.length ? emit(pos, nor, nor, Array(pos.length / 3).fill(0), uv, idx, { name: o.name, mat: o.mat, line: 0, bind: o.bind }) : null; }
export { clamp, mix };
