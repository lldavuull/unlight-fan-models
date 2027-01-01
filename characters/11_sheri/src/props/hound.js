// 巨大黑犬：羅布殭屍犬的本體，放出來咬人。照官方技能圖〈巨大黑犬〉描的——頭在 houndhead.js，身體在 houndbody.js。
// 這裡把零件裝起來，留下會動的關節：頭（在項圈裡轉）、下顎、尾巴、呼吸。腿踩在地上不動；撲出去的時候整隻一起移。
import { THREE } from '../lib.js'; import { assemble } from './kit.js';
import { skull, jaw, web, HINGE, OPEN } from './houndhead.js'; import { body, legs, tail, H0, RH, TAIL } from './houndbody.js';
const M4 = THREE.Matrix4, D = Math.PI / 180, NECK = [0, -10, -95]; // 頭在項圈裡轉的中心（頭座標）
/** 官方圖裡牠的頭大約是雪莉的兩倍大；模型照圖的比例描，放到她旁邊要再乘這個倍數 */
export const HOUND = { scale: 1.25, open: OPEN };
export function hound() {
  const G = new THREE.Group(), P = {}, E = new THREE.Euler(), put = (n, make, parent = G) => { const g = (P[n] = assemble(make, n)); g.matrixAutoUpdate = false; parent.add(g); return g; }; G.name = 'hound';
  put('body', body); put('legs', legs); put('tail', tail); const head = (P.head = new THREE.Group()); head.matrixAutoUpdate = false; G.add(head); put('skull', skull, head); put('jaw', jaw, head); put('web', web, head);
  const HB = new M4().set(...RH[0], H0[0], ...RH[1], H0[1], ...RH[2], H0[2], 0, 0, 0, 1), about = (p, m) => new M4().makeTranslation(...p).multiply(m).multiply(new M4().makeTranslation(-p[0], -p[1], -p[2])), rot = (x = 0, y = 0, z = 0) => new M4().makeRotationFromEuler(E.set(x * D, y * D, z * D, 'YXZ')), set = (g, m) => { g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; };
  /** o.jaw 嘴張開幾度（OPEN＝官方圖）、o.head [點頭, 往左轉, 歪頭]（度）、o.tail [上下, 左右]、o.breath -1～1 */
  const pose = (o = {}) => { const h = o.head ?? [0, 0, 0], t = o.tail ?? [0, 0], b = o.breath ?? 0, a = o.jaw ?? OPEN, u = [0.15, 0.989], d0 = [-Math.sin(OPEN * D), Math.cos(OPEN * D)], d1 = [-Math.sin(a * D), Math.cos(a * D)], k = 1 / (u[0] * d0[1] - u[1] * d0[0]);
    set(P.body, about([0, 520, 0], new M4().makeScale(1 + 0.010 * b, 1 + 0.008 * b, 1))); set(P.tail, about(TAIL, rot(t[0], t[1]))); set(head, new M4().makeTranslation(0, 2.2 * b, 0).multiply(HB).multiply(about(NECK, rot(h[0], h[1], h[2])))); set(P.jaw, about(HINGE, rot(a - OPEN)));
    set(P.web, about(HINGE, new M4().set(1, 0, 0, 0, 0, (u[0] * d0[1] - d1[0] * u[1]) * k, (-u[0] * d0[0] + d1[0] * u[0]) * k, 0, 0, (u[1] * d0[1] - d1[1] * u[1]) * k, (-u[1] * d0[0] + d1[1] * u[0]) * k, 0, 0, 0, 0, 1))); }; // 蹼：上唇那邊不動，下唇那邊跟著下顎
  pose(); return { G, parts: P, pose };
}
