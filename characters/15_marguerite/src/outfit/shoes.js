// 黑色低跟淺口鞋、腳踝的黑帶和橘金色小墜子。
import { B, footF, limb, pair } from '../body.js';
import { THREE, V, mix, pchip, smooth, solid, surf } from '../lib.js';
import { rod } from '../nets.js';
import { M } from './cloth.js';
const G = B.ground, lip = pchip([-46, -38, -22, 0, 24, 48, 70], [1361, 1362.4, 1372, 1381, 1390.6, 1397, 1402]); // 鞋口的高度：後跟高、兩側低
const open = (x, y, z) => -Math.max(z - 64 + 0.05 * (x - 63.2) ** 2, y - lip(z)) * 0.7, floor = (x, y) => y - G; // open：鞋口挖掉的地方
const toe = limb(B.foot.toe), wide = B.foot.wide, round = (x, y, z) => { const c = 63.6, v = toe.out(c + (x - c) * wide, y, z), n = [v[0] * wide, v[1], v[2]], l = Math.hypot(...n) || 1; return [n.map((q) => q / l), smooth(4, 30, z)]; }, heel = limb(B.foot.heel), cup = (x, y, z) => [heel.out(x, y, z), smooth(-6, 8, -z)]; // 鞋尖的法線從腳的中心線往外算，明暗交界才平順
pair((x, y, z) => footF(x, y, z) - 2.4, [34, 1350, -50], [94, 1438, 114], 2.5, { name: 'shoe', mat: M.shoe, line: 1.3, soft: 1.8, smoothN: 5, rim: 2.4, normal: (x, y, z) => (z > 6 ? round : cup)(x, y, z), cuts: [open, floor] });
pair((x, y, z) => rod(x, y, z, [64, 1396, -27, 12], [64, 1440, -30, 8]), [46, 1390, -46], [82, 1438, -8], 2.1, { name: 'shoe', mat: M.shoe, line: 1.3, soft: 1.8, smoothN: 1, rim: 7, normal: (x, y, z) => { const a = x - 64, b = z + 27 + (y - 1396) / 15, l = Math.hypot(a, b) || 1; return [[a / l, 0.1, b / l], 0.95]; }, cuts: [floor, (x, y) => 1398 - y] });
for (const s of [1, -1]) {
  surf({ name: 'strap', bind: 'body', mat: M.shoe, nu: 36, nv: 6, closed: true, thick: 2, line: 1.2, S: (u, v) => { const a = u * 2 * Math.PI, y = mix(1319, 1329, v); return [s * (65.3 + 15.6 * Math.sin(a)), y, -10.6 + 15.6 * Math.cos(a)]; } });
  solid(new THREE.SphereGeometry(2, 14, 10), new THREE.Matrix4().setPosition(V([s * 65.2, 1331, 5.4])), { name: 'charm', bind: 'body', mat: M.brass, line: 0.8, smooth: true });
  solid(new THREE.SphereGeometry(2.9, 16, 12).scale(1, 1.75, 1), new THREE.Matrix4().setPosition(V([s * 65.2, 1337.6, 6.2])), { name: 'charm', bind: 'body', mat: M.orange, line: 0.9, smooth: true });
}
