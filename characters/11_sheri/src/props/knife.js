// 飛刀：照官方技能圖〈飛刃雨〉的那一把。刀身中間一條稜，一半灰一半白；黃銅護手兩端往握把彎；刀根一顆長吻的白色獸骨；酒紅握把往後收細，尾端一顆小骷髏。
// 座標：原點＝握把正中，+y＝刀尖，x＝刀寬，z＝刀面的法線。全長約 311（真人尺寸 31 公分）。
import { THREE, surf, tube, solid, emit, pchip, mix, smooth, clamp, T, M } from '../lib.js';
import { Y, paint, plain, keep, assemble, facets } from './kit.js';
export const KNIFE = { tip: 257, base: 54, guard: 52, pommel: -55, len: 311 }; // 沿著刀的幾個位置，握刀、丟刀的程式要用
const S = { // 顏色：官方圖量到的
  grey: paint('metal', [200, 204, 206], [150, 152, 162], [40, 36, 48], { t1: -0.35, t2: -0.95, def: 'BLADE', grad: [[214, 217, 219], [164, 166, 174], Y(210), Y(60)] }), white: paint('metal', [242, 242, 241], [198, 198, 206], [60, 54, 68], { t1: -0.45, t2: -1.05, def: 'BLADE' }),
  hone: paint('metal', [252, 252, 253], [216, 217, 224], [70, 64, 78], { t1: -0.45, t2: -1.05 }), honeGrey: paint('metal', [226, 229, 231], [180, 183, 192], [60, 54, 68], { t1: -0.4, t2: -1 }),
  brass: paint('metal', [176, 158, 106], [120, 100, 62], [36, 26, 20], { t1: 0.06, t2: -0.62, hi: [244, 232, 184] }), brassIn: paint('metal', [146, 128, 84], [96, 78, 50], [30, 22, 18], { t1: 0.1, t2: -0.5, hi: [226, 210, 158] }),
  grip: paint('leather', [112, 50, 68], [70, 27, 42], [16, 8, 14], { t1: 0.16, t2: -0.16, hi: [196, 128, 146] }), bone: paint('white', [246, 243, 238], [198, 190, 184], [40, 32, 40], { t1: -0.12, t2: -0.85 }), hole: plain([14, 9, 16], 'ink', 'iron'), seam: plain([92, 82, 84], 'ink', 'iron'),
};
/** 刀寬（半邊）與刀厚（半邊）：t 0＝護手、1＝刀尖 */
const half = pchip([0, 0.1, 0.24, 0.45, 0.65, 0.8, 0.9, 0.96, 1], [18.6, 19.9, 21, 19.4, 15.6, 10.8, 6.6, 3.2, 0]), deep = pchip([0, 0.3, 0.7, 0.93, 1], [4.1, 3.9, 3, 1.6, 0]);
/** 刀身：中稜與磨薄的刃口都是真的折面，光打下來左右兩半自然一深一淺 */
function blade() {
  const n = 40, L = { grey: [], white: [], hone: [], honeGrey: [] }, at = (t) => { const w = half(t), h = deep(t), y = mix(KNIFE.base, KNIFE.tip, t), q = Math.max(0, w - Math.min(3.4, w * 0.42)); return { y, w, h, q, e: h * 0.34 }; };
  for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n);
    for (const z of [1, -1]) for (const x of [1, -1]) { const A = [0, a.y, z * a.h], B = [0, b.y, z * b.h], C = [x * a.q, a.y, z * a.e], D = [x * b.q, b.y, z * b.e], E = [x * a.w, a.y, 0], F = [x * b.w, b.y, 0], lit = x > 0, turn = (f) => (x * z > 0 ? f : f.reverse()); // 從正面看右半邊亮、左半邊灰；翻到背面也是同一邊亮
      L[lit ? 'white' : 'grey'].push(turn([A, C, D, B])); L[lit ? 'hone' : 'honeGrey'].push(turn([C, E, F, D])); } }
  const v = new THREE.Vector3(); // 每一條長面只有一個朝向，光才不會沿著刀身一格一格地跳
  for (const k in L) facets(L[k], { mat: S[k], line: k.startsWith('hone') ? 1.9 : 0, name: 'blade', nor: (p, n) => (k.startsWith('hone') ? v.set(Math.sign(n.x) * 0.42, 0.02, Math.sign(n.z) * 0.9) : v.set(Math.sign(n.x) * 0.2, 0.02, Math.sign(n.z) * 0.98)) }, emit);
}
/** 沿 y 的一圈圈：rows = [y, 半寬x, 半厚z, (超橢圓次數)] */
const turned = (rows, mat, o = {}) => { const f = [1, 2, 3].map((k) => pchip(rows.map((r) => r[0]), rows.map((r) => r[k] ?? 2))), y0 = rows[0][0], y1 = rows[rows.length - 1][0]; return surf({ name: 'part', nu: o.nu ?? 28, nv: o.nv ?? 14, closed: true, cap0: 1, cap1: 1, mat, line: o.line ?? 1.1, bias: o.bias, S: (u, v) => { const y = mix(y0, y1, v), a = u * Math.PI * 2, c = Math.sin(a), s = Math.cos(a), k = 2 / f[2](y); return [(o.x ?? 0) + f[0](y) * Math.sign(c) * Math.abs(c) ** k, Y(y), (o.z ?? 0) + f[1](y) * Math.sign(s) * Math.abs(s) ** k]; } }); };
/** 護手：一根彎的銅條，中間往刀尖拱，兩端往握把彎、變寬、切平 */
function guard() {
  const w = 31.5, y = (x) => KNIFE.guard + 2.4 - 5.2 * (Math.abs(x) / w) ** 2, hy = (x) => mix(5.2, 6.3, smooth(0.5, 0.95, Math.abs(x) / w)) * (1 - 0.18 * smooth(0.95, 1, Math.abs(x) / w)), hz = (x) => mix(7.4, 5.8, smooth(0, 1, Math.abs(x) / w));
  surf({ name: 'guard', nu: 26, nv: 48, closed: true, cap0: 1, cap1: 1, mat: S.brass, line: 1.2, S: (u, v) => { const x = mix(-w, w, v), a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 2 / 3.4, lean = (-5.2 * 1.3 * Math.sign(x) * (Math.abs(x) / w)) / w, Q = hy(x) * Math.sign(c) * Math.abs(c) ** k; return [x - Q * lean, Y(y(x) + Q), hz(x) * Math.sign(s) * Math.abs(s) ** k]; } });
  for (const s of [1, -1]) surf({ name: 'ink', nu: 3, nv: 1, closed: false, mat: S.brassIn, line: 0, S: (u, v) => [0, 0, 0].map(() => 0) && [s * (w - 5.2 + v * 1), Y(y(w - 5) + (u * 2 - 1) * 5), 6.5], ref: [0, Y(50), -50] }); // 兩端的一道刻線
}
/** 長吻的獸骨（狗或狐狸）：圓顱、往刀尖收窄的長吻、兩個大眼窩。m：放在哪裡；k：大小（長 31） */
function beast(m, k = 1) {
  const f = [1, 2].map((j) => pchip([0, 1.2, 4, 8, 12, 15.4, 18.5, 22, 26, 29.4, 31], [[0, 4.6, 7.6, 9, 8.6, 6.6, 4.7, 3.9, 3.5, 2.8, 0], [0, 3.2, 5.6, 6.9, 6.6, 5.2, 4, 3.3, 2.7, 1.9, 0]][j - 1])), P = (x, y, z) => { const v = new THREE.Vector3(x * k, y * k, z * k).applyMatrix4(m); return [v.x, Y(v.y), v.z]; };
  const top = (x, y) => { const w = f[0](y), h = f[1](y); return h * Math.sqrt(Math.max(0, 1 - (x / Math.max(w, 0.01)) ** 2)); };
  surf({ name: 'bone', nu: 32, nv: 40, closed: true, mat: S.bone, line: 1, ref: P(0, 12, -1), S: (u, v) => { const y = 31 * (v < 0.12 ? v * v * 4.2 + v * 0.5 : v), a = u * Math.PI * 2; return P(f[0](y) * Math.sin(a), y, f[1](y) * Math.cos(a) * (Math.cos(a) < 0 ? 0.35 : 1)); } });
  const spot = (cx, cy, a, b, rz, mat, off = 0.35) => surf({ name: 'hole', nu: 20, nv: 4, closed: true, mat, line: 0, ref: P(cx, cy, -20), S: (u, v) => { const q = u * Math.PI * 2, X = a * v * Math.cos(q), Z = b * v * Math.sin(q), x = cx + X * Math.cos(rz) - Z * Math.sin(rz), y = cy + X * Math.sin(rz) + Z * Math.cos(rz); return P(x, y, top(x, y) + off); } });
  for (const s of [1, -1]) { spot(s * 4.2, 8.2, 2.9, 3.6, s * 0.36, S.hole); spot(s * 1.1, 28, 0.5, 1.3, s * 0.2, S.hole); surf({ name: 'seam', nu: 1, nv: 10, mat: S.seam, line: 0, ref: P(0, 20, -20), S: (u, v) => { const y = mix(17.6, 27, v), x = s * (f[0](y) * 0.62) + (u - 0.5) * 0.42 * Math.sin(Math.PI * v); return P(x, y, top(x, y) + 0.3); } }); } // 眼窩、鼻孔、上顎的牙線
}
/** 握把尾端的小骷髏：圓頭、兩個洞、咬著銅環 */
function pommel() {
  turned([[-41.6, 6.7, 6.4], [-40.4, 7.8, 7.4], [-36.6, 7.6, 7.2], [-34.6, 6.9, 6.6]], S.brass, { nv: 8 });
  const c = [0, -47.6], R = 8.3, put = (x, y, z) => [x, Y(y), z];
  surf({ name: 'bone', nu: 32, nv: 22, closed: true, mat: S.bone, line: 1.1, ref: put(0, c[1], 0), S: (u, v) => { const a = u * Math.PI * 2, t = v * Math.PI, y = -Math.cos(t), r = Math.sin(t), jaw = smooth(0.25, 0.9, y); return put(R * r * Math.sin(a) * (1 - 0.3 * jaw), c[1] + R * y * 0.98, R * r * Math.cos(a) * (1 - 0.18 * jaw)); } });
  for (const z of [1, -1]) for (const s of [1, -1]) surf({ name: 'hole', nu: 18, nv: 4, closed: true, mat: S.hole, line: 0, ref: put(0, c[1], 0), S: (u, v) => { const q = u * Math.PI * 2, x = s * 3.1 + 1.75 * v * Math.cos(q), y = 0.6 + 2.4 * v * Math.sin(q), r = Math.sqrt(Math.max(0, 1 - (x / R) ** 2 - (y / R) ** 2)); return put(x * 1.01, c[1] + y, z * (R * r + 0.35)); } });
}
const build = () => {
  blade(); guard();
  for (const z of [0, 1]) beast(new THREE.Matrix4().makeTranslation(0, KNIFE.base + 1.5, z ? -3.4 : 3.4).multiply(new THREE.Matrix4().makeRotationY(z * Math.PI)));
  turned([[34, 10.4, 8.8, 3], [36.4, 11.6, 9.4, 3], [39.6, 11.8, 9.4, 3]], S.brassIn, { nv: 6 }); turned([[39.4, 14.6, 8.2, 3.6], [41, 15.6, 8.6, 3.6], [47, 15.8, 8.6, 3.6], [51.5, 14, 7.6, 3.6]], S.brass, { nv: 8 }); // 護手後面的兩階銅座
  turned([[-35, 6.3, 5.8, 2.5], [-20, 7.2, 6.5, 2.6], [4, 8.7, 7.4, 2.7], [35, 9.9, 8.2, 2.8]], S.grip, { nu: 72, nv: 26, line: 1.2, bias: (u, v) => { const q = (u * 2) % 1, w = 0.13 - 0.03 * v; return -1.6 * smooth(w, w - 0.012, Math.abs(q - 0.36)); } }); // 官方的畫法：握把一側一道黑影，最邊上留一線反光
  pommel();
};
// ---------- 綠血：刀尖往下蓋住一半，幾道長短不一地往護手流 ----------
const G = { blood: paint('patent', [120, 198, 40], [66, 142, 22], [24, 62, 10], { t1: 0.02, t2: -0.7, hi: [214, 250, 140], def: 'WET' }), wet: plain([226, 255, 158]) };
/** [橫向位置 -1～1, 半寬（單位）, 流到刀身的幾成] */
const RUN = [[-0.80, 1.9, 0.33], [-0.47, 2.5, 0.19], [-0.12, 1.7, 0.37], [0.24, 2.7, 0.13], [0.55, 1.8, 0.31], [0.83, 2.0, 0.22]], TOP = 0.5;
const skinAt = (x, t, s, up) => { const w = half(t), h = deep(t), a = Math.min(1, Math.abs(x) / Math.max(w, 0.01)); return [x, Y(mix(KNIFE.base, KNIFE.tip, t)), s * (mix(h, 0, a) + up)]; };
function blood() {
  for (const s of [1, -1]) {
    const rim = (q) => TOP + 0.018 * Math.sin(q * 7 + s) + 0.012 * Math.sin(q * 17 + 2 * s), ref = [0, Y(150), -s * 60];
    surf({ name: 'blood', nu: 48, nv: 40, mat: G.blood, line: 0.8, ref, smoothN: 1, bias: (u, v) => -1.1 * smooth(0.80, 0.94, u + 0.03 * Math.sin(v * 9)), S: (u, v) => { const q = u * 2 - 1, e = rim(q), t = Math.min(0.9995, mix(e, 1.004, v)), a = Math.abs(q), lip = smooth(0, 0.05, v); return skinAt(q * (half(t) + 0.55 * lip), t, s, (0.25 + 0.85 * lip) * (1 - a ** 8)); } });
    RUN.forEach(([c, w, end], i) => { const k = s > 0 ? 1 : -1, cx = c * k, e1 = s > 0 ? end : 0.12 + (((i * 5 + 2) % 6) / 6) * 0.26, wide = (v) => w * (v < 0.82 ? mix(1.15, 0.62, smooth(0, 0.5, v)) + 0.5 * smooth(0.5, 0.82, v) : 1.12 * Math.sqrt(Math.max(0, 1 - ((v - 0.82) / 0.18) ** 2)));
      surf({ name: 'blood', nu: 12, nv: 40, mat: G.blood, line: 0.8, ref, S: (u, v) => { const q = u * 2 - 1, t = mix(TOP + 0.035, e1, v), W = wide(v); return skinAt(cx * half(t) * 0.94 + q * W, t, s, 0.1 + (0.9 + 0.7 * smooth(0.5, 0.85, v)) * Math.sqrt(Math.max(0, 1 - q * q)) * Math.min(1, W / 1.2)); } });
      surf({ name: 'shine', nu: 2, nv: 10, mat: G.wet, line: 0, ref, S: (u, v) => { const t = mix(e1 + 0.075, e1 + 0.022, v), W = wide(0.9) * 0.24 * Math.sin(Math.PI * v); return skinAt(cx * half(t) * 0.94 - 0.42 * w * k + (u - 0.5) * 2 * W, t, s, 1.9); } }); }); // 每一滴上面一點反光
    for (const [x, t0, t1, w] of [[-0.55, 0.60, 0.86, 1.1], [-0.34, 0.565, 0.70, 0.7], [0.12, 0.72, 0.8, 0.5]]) surf({ name: 'shine', nu: 2, nv: 20, mat: G.wet, line: 0, ref, S: (u, v) => { const t = mix(t0, t1, v); return skinAt(s * x * half(t) + (u - 0.5) * 2 * w * Math.sin(Math.PI * v) ** 0.7, t, s, 1.35); } });
  }
}
/** 綠血的光暈：只在刀身外圍看得到，往外淡掉 */
export const AURA = { uT: { value: 0 }, uK: { value: 1 } };
const aura = () => { const m = keep(new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: AURA, vertexShader: 'varying vec3 vN,vV; varying float vy; void main(){ vy=position.y; vN=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); vV=projectionMatrix[3][3]>.5?vec3(0.,0.,-1.):p.xyz; gl_Position=projectionMatrix*p; }',
  fragmentShader: `uniform float uT,uK; varying vec3 vN,vV; varying float vy; void main(){ float k=abs(dot(normalize(vN),normalize(vV))), f=.5+.5*sin(vy*.09-uT*7.)*sin(vy*.043+uT*3.1); k=smoothstep(.0,.75,k)*(.62+.38*f)*smoothstep(${(KNIFE.base + 40).toFixed(1)},${(KNIFE.base + 120).toFixed(1)},vy); gl_FragColor=vec4(mix(vec3(.42,.80,.10),vec3(.86,1.,.52),k),k*.62*uK); }` }));
  surf({ name: 'aura', nu: 36, nv: 40, closed: true, mat: m, line: 0, S: (u, v) => { const t = mix(0.12, 1.09, v), a = u * Math.PI * 2, e = Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.595) ** 6)), w = (half(Math.min(1, t)) + 9) * e, h = (deep(Math.min(1, t)) + 9) * e; return [w * Math.sin(a), Y(mix(KNIFE.base, KNIFE.tip, t)), h * Math.cos(a)]; } }); };
let one = null, wet = null;
/** 一把飛刀（第一次才建，之後的共用同一份網格）。wetted：刀身沾了綠血 */
export const knife = (wetted = false) => { one ??= assemble(build, 'knife'); const g = one.clone(); if (wetted) { wet ??= assemble(() => { blood(); aura(); }, 'blood'); g.add(wet.clone()); } return g; };
