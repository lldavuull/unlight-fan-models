// 耳朵：每個高度一圈封閉截面，前緣與內側埋進頭部。耳內的線與影用側面圖的座標 [z, y] 描。
import { colors as K, ear } from './shape.js';
import { THREE, flat, mix, smooth, surf, table } from './lib.js';
import { decal, outline } from './shape2d.js';
import { headX, shadeMats, skinMat } from './skin.js';
const shadeMat = flat(K.skin[1]), inkMat = flat(K.ink), matOf = (c) => (c === K.ink ? inkMat : shadeMat); shadeMats.push({ m: shadeMat, k: ['uB'] });
const R = ear.rows, Y0 = R[0][0], Y1 = R.at(-1)[0], [zf, zb, xo] = table(R);
const ring = (y) => { const v = (y - Y0) / (Y1 - Y0), q = Math.sqrt(Math.max(0, 1 - Math.abs(2 * v - 1) ** 7)), k = smooth(0, 0.2, v) * (1 - smooth(0.82, 1, v)), a = zf(y), b = zb(y), c = (a + b) / 2, xa = headX(a, y) - 0.6, xr = xo(y), in0 = Math.min(headX(c, y), xr) - 3, W = (t, d) => [mix(xa, xr, t) + d * k, mix(a, b, t)];
  return [[xa, a], W(0.22, 2.2), W(0.55, -2), W(0.84, 1.4), [xr, b], [xr - 2.4 * (0.4 + 0.6 * k), b - 0.6 * k], [in0, c], [xa - 5, mix(a, c, 0.5)]].map(([x, z]) => [mix(in0, x, q), mix(c, z, q)]); };
const S = (u, v) => { const y = mix(Y0, Y1, v), P = ring(y), n = 8, f = (((u % 1) + 1) % 1) * n, i = Math.floor(f), t = f - i, g = (j) => P[(j + n) % n], c = (q) => { const [A, B, C, D] = [g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q]]; return 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); }; return [c(0), y, c(1)]; };
/** 側面圖上的 (z, y) -> 耳朵外側表面 */
const onEar = (z, y) => { y = Math.min(Y1 - 0.6, Math.max(Y0 + 0.6, y)); const v = (y - Y0) / (Y1 - Y0); let a = 0, b = 4; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; S(m / 8, v)[2] > z ? (a = m) : (b = m); } return S(a / 8, v); };
for (const s of [1, -1]) {
  surf({ name: 'ear', S: (u, v) => { const p = S(u, v); return [p[0] * s, p[1], p[2]]; }, nu: 72, nv: 60, closed: true, mat: skinMat, line: 1.2, smoothN: 2, bias: 0.15 });
  const at = (z, y) => { const q = (i, j) => new THREE.Vector3(...onEar(z + i, y + j)), p = q(0, 0), n = q(0.5, 0).sub(q(-0.5, 0)).cross(q(0, 0.5).sub(q(0, -0.5))).normalize(); if (n.x < 0) n.negate(); return { p: [p.x * s, p.y, p.z], n: new THREE.Vector3(n.x * s, -n.y, n.z) }; };
  for (const [list, c, off] of [[ear.shade, K.skin[1], 0.35], [ear.ink, K.ink, 0.6]]) if (list?.length) decal(list.map(outline), at, { name: 'earink', mat: matOf(c), off, L: 1 });
}
