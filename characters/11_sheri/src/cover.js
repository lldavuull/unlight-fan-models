// 下半身共用：貼著任意曲面的布片、小圓片、扁平緞帶（只有函式，不建模）
import { surf, emit, V, THREE, GROUND, normalAt, catmull, M } from './lib.js';
/** 曲面 at(a,b,外擴) 上某點，沿「朝外」的法線離面 d */
export const lift = (at, a, b, d) => { const p = V(at(a, b)), n = normalAt(at, a, b); if (n.dot(V(at(a, b, 1)).sub(p)) < 0) n.negate(); return { p: p.addScaledVector(n, d), n }; };
/** f(u,v)->[a,b]：把參數區塊鋪成貼面的布片；off 可為 (u,v)=>離面距離 */
export function cover(at, f, o = {}) { const off = typeof o.off === 'function' ? o.off : () => o.off ?? 0.8;
  const q = f(0.5, 0.5), a = lift(at, ...q, 0), r = a.p.clone().addScaledVector(a.n, -30);
  return surf({ nu: 6, nv: 16, thick: 0, line: 0, mat: M.ink, name: 'ink', ref: [r.x, GROUND - r.y, r.z], ...o, S: (u, v) => { const { p } = lift(at, ...f(u, v), off(u, v)); return [p.x, GROUND - p.y, p.z]; } }); }
/** 一次鋪很多個小橢圓：list=[[a,b,半徑a,半徑b],...]（參數座標） */
export function dots(at, list, o = {}) { const n = o.n ?? 8, pos = [], nor = [], idx = [], uv = [];
  for (const [a, b, ra, rb] of list) { const B = pos.length / 3, put = (x, y) => { const { p, n } = lift(at, x, y, o.off ?? 0.6); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(0, 0); };
    put(a, b); for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI; put(a + ra * Math.cos(t), b + rb * Math.sin(t)); } for (let i = 0; i < n; i++) idx.push(B, B + 1 + i, B + 1 + ((i + 1) % n)); }
  return emit(pos, nor, nor, Array(pos.length / 3).fill(0), uv, idx, { name: 'ink', mat: M.ink, line: 0, ...o }); }
/** 扁平緞帶：pts=[x,row,z,寬]；face(v)=>布面朝向 */
export function ribbon(pts, face, o = {}) { const c = catmull(pts), F = typeof face === 'function' ? face : () => face; const q = c(0.5), f = F(0.5);
  return surf({ nu: 4, nv: pts.length * 8, thick: 1.2, line: 0.9, ref: [q[0] - f[0] * 40, q[1] + f[1] * 40, q[2] - f[2] * 40], ...o, S: (u, v) => { const p = c(v), t = V(c(Math.min(1, v + 2e-3))).sub(V(c(Math.max(0, v - 2e-3)))).normalize(), w = new THREE.Vector3(...F(v)).cross(t).normalize(), k = 2 * u - 1, x = V(p).addScaledVector(w, (k * Math.max(1, p[3])) / 2); if (o.sag) x.addScaledVector(new THREE.Vector3(...F(v)).normalize(), -o.sag * k * k); return [x.x, GROUND - x.y, x.z]; } }); }
