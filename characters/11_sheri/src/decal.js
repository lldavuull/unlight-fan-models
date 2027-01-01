// 把平面圖形（SVG 路徑或點列）變成貼在曲面上的實體網格：三角化 -> 依長度細分 -> 逐點放到曲面上
import { THREE, GROUND, emit, cel, flat, LIGHT, FAST } from './lib.js';
const KEEP_SHARP = new Set(['head', 'nose', 'lip', 'brow', 'lash', 'pupil', 'glint', 'eyewhite', 'eyeshade', 'undereye', 'crease', 'mouthdark', 'teeth', 'tongue']);
/** 只處理 M/L/C 絕對座標；回傳每個子路徑的點列 */
export const paths = (s) => s.split(/(?=M)/).filter((t) => t.trim()).map((t) => {
  const n = t.match(/[MLC]|-?[\d.]+/g), P = []; let i = 0, m = ''; const g = (k) => { const a = n.slice(i, i + k).map(Number); i += k; return a; };
  while (i < n.length) { if (/[MLC]/.test(n[i])) m = n[i++];
    if (m === 'C') { const [a, b, c, d, e, f] = g(6), [x, y] = P[P.length - 1]; for (let j = 1; j <= 16; j++) { const q = j / 16, p = 1 - q; P.push([p * p * p * x + 3 * p * p * q * a + 3 * p * q * q * c + q * q * q * e, p * p * p * y + 3 * p * p * q * b + 3 * p * q * q * d + q * q * q * f]); } } else P.push(g(2)); }
  return P.filter((p, k) => { const q = P[(k + P.length - 1) % P.length]; return k === 0 || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3; }); });
export const ellipse = (x, y, a, b, n = 48) => Array.from({ length: n }, (_, i) => [x + a * Math.cos((i / n) * 2 * Math.PI), y + b * Math.sin((i / n) * 2 * Math.PI)]);
const tidy = (P) => { const Q = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; }); return Q; };
/** 點列 -> 三角形 */
export function fillShape(P0) { const P = tidy(P0), T = THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[1])), []); return { P, T: T.map((t) => [...t]) }; }
/** 同上，中間挖掉幾個洞（holes：點列的陣列） */
export function fillHoles(P0, holes) { const L = [P0, ...holes].map(tidy), [C, ...H] = L.map((P) => P.map((p) => new THREE.Vector2(p[0], p[1]))); return { P: L.flat(), T: THREE.ShapeUtils.triangulateShape(C, H).map((t) => [...t]) }; }
/** 點列 -> 大小均勻的三角形（邊長約 L）。大片布料用這個：fillShape 切出來又長又細，再對半切會多出幾十倍的面。做法：切耳朵 -> 翻邊成 Delaunay -> 太大的補中心點再翻邊 */
export function fillEven(P0, L) { if (FAST) L *= 2.0; else if (LIGHT) L *= 1.5; const { P, T } = fillShape(P0), E = new Map(), K = 2 ** 21, S = [], len = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  const area = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]), link = (i) => { const [a, b, c] = T[i]; for (const [x, y] of [[a, b], [b, c], [c, a]]) { E.set(x * K + y, i); S.push([x, y]); } };
  const inside = (a, b, c, d) => { const [A, B, C] = [a, b, c].map((i) => { const x = P[i][0] - P[d][0], y = P[i][1] - P[d][1]; return [x, y, x * x + y * y]; }); return A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]); }; // d 是否落在 abc 的外接圓內
  const flip = () => { while (S.length) { const [a, b] = S.pop(), i = E.get(a * K + b), j = E.get(b * K + a); if (i === undefined || j === undefined) continue; const c = T[i].find((v) => v !== a && v !== b), d = T[j].find((v) => v !== a && v !== b);
    if (inside(a, b, c, d) <= 1e-7 || area(a, d, c) <= 1e-6 || area(d, b, c) <= 1e-6) continue; E.delete(a * K + b); E.delete(b * K + a); T[i] = [a, d, c]; T[j] = [d, b, c]; link(i); link(j); } };
  T.forEach((t, i) => { if (area(...t) < 0) T[i] = [t[0], t[2], t[1]]; }); T.forEach((_, i) => link(i)); flip();
  for (let it = 0, cut = 1; cut && it < 16; it++) { cut = 0; for (let i = 0, n = T.length; i < n; i++) { const [a, b, c] = T[i]; if (Math.max(len(a, b), len(b, c), len(c, a)) < 1.5 * L || area(a, b, c) < 0.9 * L * L) continue; // area 是兩倍面積
      const v = P.length; P.push([0, 1].map((k) => (P[a][k] + P[b][k] + P[c][k]) / 3)); T[i] = [a, b, v]; T.push([b, c, v], [c, a, v]); link(i); link(T.length - 2); link(T.length - 1); cut++; } flip(); }
  return { P, T }; }
/** 線條 -> 有寬度的帶子（轉角用平均法線） */
export function strokeShape(P0, w, closed) { const P = tidy(P0), n = P.length, Q = [], T = [], h = w / 2;
  if (closed === undefined) closed = false;
  for (let i = 0; i < n; i++) { const a = P[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], c = P[i]; let u = [c[0] - a[0], c[1] - a[1]], v = [b[0] - c[0], b[1] - c[1]]; const U = Math.hypot(...u) || 1, W = Math.hypot(...v) || 1;
    let d = [u[0] / U + v[0] / W, u[1] / U + v[1] / W]; const D = Math.hypot(...d) || 1; d = [d[0] / D, d[1] / D]; const k = Math.min(1.8, 2 / Math.max(D, 0.6)) * (U === 1 && u[0] === 0 ? 1 : 1); Q.push([c[0] - d[1] * h * k, c[1] + d[0] * h * k], [c[0] + d[1] * h * k, c[1] - d[0] * h * k]); }
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = 2 * i, b = 2 * ((i + 1) % n); T.push([a, a + 1, b], [a + 1, b + 1, b]); } return { P: Q, T }; }
/** 太長的邊對半切，直到都短於 L；同一條邊兩側一起切，不會裂開 */
export function refine({ P, T }, L) { P = P.map((p) => [...p]);
  for (let it = 0; it < 12; it++) { const M = new Map(), mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; const g = M.get(k); if (g !== undefined) return g; const p = P[a], q = P[b]; let v = -1; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > L) { v = P.length; P.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); } M.set(k, v); return v; };
    const N = []; let cut = false;
    for (const [a, b, c] of T) { const x = mid(a, b), y = mid(b, c), z = mid(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) { N.push([a, b, c]); continue; } cut = true;
      if (n === 3) N.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
      else { let [A, B, C, X, Y, Z] = [a, b, c, x, y, z]; if (n === 1) { while (X < 0) [A, B, C, X, Y, Z] = [B, C, A, Y, Z, X]; N.push([A, X, C], [X, B, C]); } else { while (Z >= 0) [A, B, C, X, Y, Z] = [B, C, A, Y, Z, X]; N.push([X, B, Y], [A, X, Y], [A, Y, C]); } } }
    T = N; if (!cut) break; }
  return { P, T }; }
/** at(a,b) -> { p:[x,row,z], n:Vector3 }。shapes 為圖形陣列（座標已是曲面參數）。off：離面距離（數字或函式）；skirt：側壁往下接到這個深度，成為有厚度的實體 */
export function decal(shapes, at, o) { const pos = [], nor = [], idx = [], col = [], uv = [], off = typeof o.off === 'function' ? o.off : () => o.off ?? 0.25, scaleL = !LIGHT || KEEP_SHARP.has(o.name) ? 1 : o.name === 'iris' ? (FAST ? 4.0 : 3.2) : o.name === 'hairshadow' ? (FAST ? 3.0 : 2.4) : (FAST ? 2.3 : 1.75), stepL = (o.L ?? 2) * scaleL;
  for (const s of shapes) { const { P, T } = refine(s, stepL), B = pos.length / 3, F = P.map((p) => at(p[0], p[1]));
    const put = (i, d) => { const { p, n } = F[i]; pos.push(p[0] + n.x * d, GROUND - p[1] + n.y * d, p[2] + n.z * d); nor.push(n.x, n.y, n.z); uv.push(P[i][0] / 100, -P[i][1] / 100); if (o.color) col.push(...o.color(P[i][0], P[i][1])); };
    P.forEach((p, i) => put(i, off(p[0], p[1])));
    const E = new Map(); for (const t of T) { const [a, b, c] = t, A = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); if (Math.abs(A) < 1e-9) continue; const q = A < 0 ? [a, b, c] : [a, c, b]; idx.push(q[0] + B, q[1] + B, q[2] + B); if (o.skirt !== undefined) for (let i = 0; i < 3; i++) { const x = q[i], y = q[(i + 1) % 3], k = y + '_' + x; E.has(k) ? E.delete(k) : E.set(x + '_' + y, [x, y]); } }
    if (o.skirt !== undefined) { const D = new Map(), low = (i) => { if (!D.has(i)) { D.set(i, pos.length / 3); put(i, typeof o.skirt === 'function' ? o.skirt(P[i][0], P[i][1]) : o.skirt); } return D.get(i); }; for (const [a, b] of E.values()) { const c = low(a), d = low(b); idx.push(a + B, c, b + B, b + B, c, d); } } }
  const m = emit(pos, nor, nor, Array(pos.length / 3).fill(0), uv, idx, { name: o.name, mat: o.mat, line: o.line ?? 0 });
  if (o.color) m.geometry.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); m.renderOrder = 0; return m; }
/** 疊在別的面上的顏色：polygonOffset 讓遠看也不會閃 */
export const over = (m, k = 1) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -2 * k });
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const flatOver = (c, k = 1) => over(flat(c), k);
export const vcolMat = (k = 1) => over(new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 aCol; varying vec3 vC; void main(){ vC=aCol; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' }), k);
export { cel };
