// 雙馬尾根部的髮飾（由 head.js 在馬尾之後呼叫；零件名 cat / catface / horn 會被 fit.js 當成整顆平移，每顆第一個零件必須是 cat）
// 每側兩顆一樣的貓耳骷髏球（斜切大黑眼、小鼻洞、兩排方牙），串在髮圈上：一顆在髮圈前、臉朝前，一顆在髮圈後、臉朝後
// 官方圖上，臉朝鏡頭的看得到五官（4_ 靠鏡頭的一對、990104cd 她的左邊、70cffb31），背面朝鏡頭的是一大塊黑（4_ 另一側的一對、990104cd 她的右邊、a959db9c、多妮妲 chara_16）。黑的是球背面的陰影：外圈留一道灰邊、耳背也黑，不是空心的洞
import { frame, cel, lit, lamb, M, THREE, mix, smooth, GROUND, D2R } from './lib.js';
import { nets, place, rod, smin, len3, grad } from './nets.js';
import { decal, ellipse, fillShape, fillHoles, paths } from './decal.js';
const black = Object.assign(M.ink.clone(), { polygonOffsetFactor: 0, polygonOffsetUnits: -4 }), iron = cel([164, 162, 166], [126, 122, 131], [13, 10, 16], { t1: 0, t2: -0.72 }), shine = cel([214, 210, 222], [214, 210, 222], [214, 210, 222]);
// 單位球座標：x 右、y 上、z 朝臉前；半徑 1。耳：直邊、寬底、前後略扁的三角
const ear = (x, y, z) => rod(Math.abs(x), y, z * 1.2, [0.49, 0.6, 0, 0.31], [0.93, 1.15, 0, 0.066]) * 0.9;
const faceF = (x, y, z) => smin(len3(x, y / 0.97, z / 0.97) * 0.97 - 0.97, ear(x, y, z), 0.05);
const FACE = nets(faceF, [-1.3, -1.2, -1.2], [1.3, 1.4, 1.2], 0.042);
/** 背面的黑影，>0 在黑裡：球背一大塊（中心偏下，上緣灰邊寬、下緣連到輪廓），加兩隻耳朵的背面 */
const EAR = [[0.86, 1.07], [0.59, 0.94], [0.77, 0.77]], dark = ([x, y, z]) => { const a = Math.abs(x), cap = (-0.16 * y - 0.987 * z) / len3(x, y, z) - 0.25;
  return Math.max(cap, z > 0 ? -1 : Math.min(...EAR.map(([p, q], i) => { const [u, v] = EAR[(i + 1) % 3]; return ((v - q) * (a - p) - (u - p) * (y - q)) / Math.hypot(u - p, v - q); }).map((d) => -d))); };
function mount(p, n, R, tilt) { const F = frame(p, n).multiply(new THREE.Matrix4().makeRotationZ(tilt));
  return { R, pt: (q) => new THREE.Vector3(q[0] * R, q[1] * R, q[2] * R).applyMatrix4(F), dir: (q) => new THREE.Vector3(...q).transformDirection(F) }; }
const hit = (B, f, o, d) => { let t = 0; for (let i = 0; i < 60; i++) { const e = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (e < 1e-3) break; t += e * 0.8; } const q = o.map((v, i) => v + d[i] * t), w = B.pt(q); return { p: [w.x, GROUND - w.y, w.z], n: B.dir(grad(f, ...q, 0.02)) }; };
// 臉：畫在球面上，座標是角度（右、下），0 為正中
const both = (P) => P.flatMap((p) => [p, p.map(([a, b]) => [-a, b])]), run = (f, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => f(mix(a, b, i / n)));
const EYE = both(paths('M8 5 L55 -26 C62 -13 56 6 39 12 C24 17 11 14 8 5Z')), NOSE = paths('M-7 13 C-4 10 4 10 7 13 C6 17 3 20 0 20 C-3 20 -6 17 -7 13Z');
// 嘴：整張是一塊黑，牙齒是挖出來的格子，線和線本來就是同一塊，轉角不會有縫。a 左右角度、k 上唇 0 → 下唇 1；shift：從橫線 k 往下移開 h 度，gap：從直線往旁邊移開 h 度
const GRIN = 60, LIP = 1.3, MID = 1, row = (a, k) => mix(25 - 19 * (a / GRIN) ** 2, 53 - 28 * (a / GRIN) ** 2, k), pt = (a, k) => [a * (1 - 0.08 * k), row(a, k)], gap = (a, k, h) => h / Math.cos(row(a, k) * D2R), shift = (a, k, h) => k + h * Math.hypot(1, (2 * a / GRIN ** 2) * mix(19, 28, k)) / (28 - 9 * (a / GRIN) ** 2);
const tooth = (a0, a1, k0, k1, h0, h1) => Array.from({ length: 32 }, (_, i) => { const t = (i / 32) * 2 * Math.PI, e = (x) => 0.5 + 0.5 * Math.sign(x) * Math.abs(x) ** 0.2, u = e(Math.cos(t)), v = e(Math.sin(t)), k = mix(k0, k1, v), a = mix(a0 + gap(a0, k, 1), a1 - gap(a1, k, 1), u); return pt(a, mix(shift(a, k0, h0), shift(a, k1, -h1), v)); }); // 圓角的格子
const W = GRIN + 1, MOUTH = fillHoles([...run((a) => pt(a, shift(a, 0, -LIP)), -W, W), pt(GRIN + 7, 0), pt(W, shift(W, 0, LIP)), ...run((a) => pt(a, shift(a, 1, LIP)), W, -W), pt(-W, shift(W, 0, LIP)), pt(-GRIN - 7, 0)],
  [-60, -45, -30, -15, 0, 15, 30, 45].flatMap((a) => [tooth(a, a + 15, 0, 0.56, LIP, MID), tooth(a, a + 15, 0.56, 1, MID, LIP)]));
function catBall(B, A) { // 明暗跟著球走，不跟著世界的光：臉都是亮的（照前面那顆 A 受光的樣子）、背面都是暗的
  const T1 = 0, T2 = -0.72, tint = lit((q, n) => { const N = B.dir(n), r = len3(...q), m = q.map((v) => v / r); // 界線照球面的方向算（前後以最寬處為界），不照耳朵的折面；兩側的差拉大，耳根法線急轉才推不動它
    const w = Math.min(Math.max(-0.35, Math.min(5 * (lamb(A.dir(m)) - T1), 12 * m[2])), T2 - 5 * dark(q)); return Math.max(-1.2, Math.min(1.2, w)) - mix(lamb(N, 0), lamb(N), smooth(-0.62, -0.4, w)); });
  place(FACE, B.pt, B.dir, { name: 'cat', mat: iron, line: 1.1, bias: tint });
  const at = (a, b) => { const u = a * D2R, v = -b * D2R, d = [Math.cos(v) * Math.sin(u), Math.sin(v), Math.cos(v) * Math.cos(u)]; return hit(B, faceF, d.map((x) => x * 1.5), d.map((x) => -x)); }, put = (P, mat, off) => decal(P, at, { name: 'catface', mat, off: off * B.R, L: 5 });
  put([...EYE, ...NOSE].map(fillShape), black, 0.014); put([MOUTH], black, 0.014); put([fillShape(ellipse(-9, -38, 8.5, 8, 32))], shine, 0.012);
}
export function ornaments() {
  for (const s of [1, -1]) {
    const V = (x, y, z) => new THREE.Vector3(s * x, y, z), A = mount([s * 117, 121, -4], V(0.62, 0.08, 0.78), 15.8, s * -0.1), B = mount([s * 107.6, 107.8, -34.7], V(0.42, 0.1, -0.9), 15.4, s * 0.12);
    catBall(A, A); catBall(B, A);
  }
}
