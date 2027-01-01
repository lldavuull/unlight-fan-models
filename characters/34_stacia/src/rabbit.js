// 黑色髮帶與兩片直挺的兔耳：有稜角的寬葉形，最寬的地方折成一個角，尖端銳利。畫面左那片正面亮，右那片轉過來露出黑色內面。
import { overAt } from './hair.js';
import { M } from './cloth.js';
import { THREE, clamp, frame, mix, pchip, smooth, solid, surf } from './lib.js';
/** 髮帶前緣、後緣的 z（依角度，0＝頭頂、±90＝耳上），從官方圖量到的平均 */
const FZ = pchip([0, 15, 30, 45, 60, 75, 90, 104], [55, 54, 50, 42, 32, 20, 9, 1]), BZ = pchip([0, 30, 60, 90, 104], [38, 33, 16, -4, -10]);
/** 折線：轉角保持俐落 */
const poly = (P) => (v) => { let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]]; return mix(a[1], b[1], clamp((v - a[0]) / (b[0] - a[0]), 0, 1)); };
/** 耳朵：root 根部、dir 長軸、side 寬度方向、L 長度、左右兩側的半寬折線、fold 對折深度、dark 哪些地方落黑 */
const EARS = [
  { deg: -17, lean: -0.1, yaw: 12, L: 200, l: [[0, 4], [0.22, 16], [0.45, 30], [0.72, 17.5], [1, 0.2]], r: [[0, 4], [0.28, 15], [0.6, 30], [0.82, 16], [1, 0.2]], fold: 0.16, dark: (u, v) => clamp(14 * (Math.abs(u - 0.5) - 0.2 * (1 - v / 0.34)), -1.6, 0.1) },
  { deg: 29, lean: 0.06, yaw: -34, L: 196, l: [[0, 4], [0.24, 13], [0.5, 25], [0.76, 15], [1, 0.2]], r: [[0, 4], [0.24, 16], [0.47, 29], [0.74, 16], [1, 0.2]], fold: 0.3, dark: (u, v) => clamp(14 * (u - 0.84 - 0.1 * v), -1.6, 0.1) }];
export function rabbit() {
  surf({ name: 'headband', mat: M.black, nu: 100, nv: 8, thick: 2.2, line: 1.2, ref: [0, -40, 0], S: (u, v) => { const a = mix(-104, 104, u), q = Math.abs(a) / 104; return overAt(a, mix(FZ(Math.abs(a)), BZ(Math.abs(a)), v), 3.2 - 4.6 * smooth(0.86, 1, q)); } });
  const K0 = overAt(0, 48, 5.5);
  solid(new THREE.SphereGeometry(1, 20, 14), frame(K0, new THREE.Vector3(0, 0.6, 1)).multiply(new THREE.Matrix4().makeScale(10, 7, 7)), { name: 'rabbit', mat: M.black, line: 1.2, smooth: true });
  for (const e of EARS) {
    const Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (-e.deg * Math.PI) / 180).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (e.yaw * Math.PI) / 180)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), e.lean)), l = poly(e.l), r = poly(e.r);
    surf({ name: 'rabbit', mat: M.black, nu: 40, nv: 96, thick: 1.8, line: 1.25, ref: [0, -180, -600], S: (u, v) => { const k = 2 * u - 1, w = k < 0 ? k * l(v) : k * r(v), q = new THREE.Vector3(w, e.L * v, -e.fold * Math.abs(w) - 9 * v * v).applyQuaternion(Q); return [K0[0] + q.x, K0[1] - 2 - q.y, K0[2] + q.z]; }, bias: e.dark }); }
}
