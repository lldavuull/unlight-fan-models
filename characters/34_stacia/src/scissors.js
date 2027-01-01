// 紅色大剪刀：拆成兩半，左右手各一支。握環、銀色內圈、捲勾、長刃。
import { M } from './cloth.js';
import { THREE, catmull, clamp, solid, surf, tube } from './lib.js';
const HAND = [250, 522, -22];
export function scissors() {
  for (const s of [1, -1]) { const bind = s > 0 ? 'leftHand' : 'rightHand', m = new THREE.Matrix4().makeTranslation(s * HAND[0], -HAND[1], HAND[2] + 4).multiply(new THREE.Matrix4().makeRotationX(-0.32)).multiply(new THREE.Matrix4().makeRotationZ(s * 0.1)).multiply(new THREE.Matrix4().makeScale(s, 1, 1));
    const P = (q) => { const v = new THREE.Vector3(q[0], -q[1], q[2]).applyMatrix4(m); return [v.x, -v.y, v.z]; }, o = { bind, line: 1.2, name: 'scissors' }, T = (pts, mat, x = {}) => { const g = tubeIn(P, pts); return surf({ ...o, mat, nu: 16, nv: pts.length * 8, closed: true, S: g, ...x }); };
    const ringP = (R, r, n = 15) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * 2 * Math.PI; return [30 + Math.sin(a) * R * 0.86, -26 - Math.cos(a) * R, 0, r * (1 + 0.28 * Math.sin(a * 1.5) ** 2), r]; });
    T(ringP(38, 6.4), M.scissors); T(ringP(30.5, 2.6), M.steel, { line: 0.8 });                       // 握環
    T([[-2, -104, 0, 0.2, 0.2], [-2, -80, 0, 3.6, 3.2], [-1, -58, 0, 6.5, 5.5]], M.scissors); T([[-1, -60, 0, 5.4, 4.8], [-1, -52, 0, 5.4, 4.8]], M.steel); // 頂端的尖與銀環
    T([[-1, -54, 0, 7, 6], [0, -20, 0, 7.5, 6], [0, 20, 0, 7, 5.6], [-3, 54, 0, 8.5, 6], [-5, 84, 0, 9, 6]], M.scissors); // 握柄
    T([[-4, 40, 0, 4, 3.6], [14, 46, 0, 4, 3.6], [24, 58, 0, 3.6, 3.4], [20, 70, 0, 3.2, 3], [11, 67, 0, 2.8, 2.6], [13, 60, 0, 1.6, 1.6]], M.scissors, { line: 1 }); // 捲勾
    solid(new THREE.CylinderGeometry(6, 6, 16, 20), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(-5, -92, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))), { ...o, mat: M.steel });
    surf({ ...o, mat: M.scissors, nu: 28, nv: 50, closed: true, S: (u, v) => { const a = u * 2 * Math.PI, w = 13.5 * (1 - v ** 3) * (1 - 0.3 * v) * (v < 0.05 ? 0.6 + 8 * v : 1) + 0.1, c = Math.cos(a), d = Math.sin(a); return P([-5 + 7 * v + c * w, 84 + 400 * v, Math.sign(d) * Math.abs(d) ** 1.5 * w * 0.34]); }, bias: (u) => clamp(9 * (Math.cos(u * 2 * Math.PI) + 0.25), -0.9, 0.3) }); // 長刃，四稜
  }
}
const tubeIn = (P, pts) => { const c = catmull(pts); return (u, v) => { const p = c(v), a = c(Math.min(1, v + 1e-3)), b = c(Math.max(0, v - 1e-3)), tx = a[0] - b[0], ty = a[1] - b[1], l = Math.hypot(tx, ty) || 1, k = u * 2 * Math.PI, n = Math.cos(k) * Math.max(0.05, p[3]), d = Math.sin(k) * Math.max(0.05, p[4]); return P([p[0] - (ty / l) * n, p[1] + (tx / l) * n, p[2] + d]); }; };
