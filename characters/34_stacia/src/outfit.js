// 本體與紅髮型態共用的衣服：無袖短上衣（整片露背）、雙排方摺荷葉、蝴蝶結、低腰深波浪裙、菱格褲襪、尖刺手套、厚底高跟靴。
import { body as B, colors as K } from './shape.js';
import { AX, WR, along, bodyF } from './body.js';
import { D2R, THREE, V, clamp, flat, mix, pchip, smooth, surf } from './lib.js';
import { nets } from './nets.js';
import { decal, outline } from './shape2d.js';
import { M, band, frill, legSkin, trim, trunkAt, wrap } from './cloth.js';
import { shadeMats } from './skin.js';

/** 蝴蝶結的摺痕，[離結多遠 0～1, 上下 −1～1]，照官方圖描；1＝畫面右那一翼、−1＝畫面左。dark 黑（白髮型態是青色）、mid 深一階的桃紅 */
const BOW = {
  ink: { dark: { 1: [[[0.2, -0.12, 1], [0.44, -0.44], [0.68, -0.62, 1], [0.73, -0.3, 1], [0.52, -0.1], [0.35, 0]], [[0.02, 0.06, 1], [0.3, 0.16], [0.62, 0.32, 1], [0.38, 0.6], [0.02, 0.66, 1]], [[0.9, -0.86, 1], [0.79, -0.46], [0.8, -0.16, 1], [0.9, -0.34, 1]], [[0.93, -0.18, 1], [0.8, 0.36, 1], [0.93, 0.84, 1]]], '-1': [[[0.12, -0.5, 1], [0.46, -0.58], [0.88, -0.56, 1], [0.7, 0.04, 1], [0.42, -0.26]], [[0.03, -0.18, 1], [0.48, 0.12, 1], [0.24, 0.26], [0.03, 0.36, 1]]] },
    mid: { 1: [[[0.02, -0.28, 1], [0.4, -0.14], [0.76, 0.14, 1], [0.56, 0.66], [0.02, 0.8, 1]]], '-1': [[[0.03, -0.42, 1], [0.34, -0.38], [0.66, 0.2, 1], [0.32, 0.42], [0.03, 0.5, 1]]] }, knot: [[-4.6, 2.5, 1], [5, 1.5, 1], [3.8, 11, 1], [-2.8, 11, 1]] },
  cyan: { dark: { 1: [[[0.04, -0.56, 1], [0.4, -0.66], [0.78, -0.68, 1], [0.38, -0.24], [0.04, -0.16, 1]], [[0.06, 0.24, 1], [0.38, 0.2], [0.72, 0.14, 1], [0.4, 0.54]], [[0.16, 0.66, 1], [0.58, 0.92, 1], [0.44, 0.6]]], '-1': [[[0.03, 0.04, 1], [0.22, -0.42], [0.68, -0.42, 1], [0.4, -0.1]], [[0.03, 0.44, 1], [0.3, 0.16], [0.58, 0.12, 1], [0.32, 0.42]], [[0.92, 0.06, 1], [0.95, 0.84, 1], [0.76, 0.8, 1]]] }, knot: [[-4, 4, 1], [5.4, 3, 1], [4.4, 11, 1], [-3, 11.5, 1]] } };
/** 蝴蝶結加兩條長帶；pos 是結的中心，W、H＝一邊蝶翼的長度與外緣半高。兩套衣服共用 */
export function bow(pos = [0, 124, 52], tails, W = 57, H = 27, mat = M.ribbon, inside) {
  const [X, Y, Z] = pos, white = mat !== M.ribbon, F = white ? BOW.cyan : BOW.ink, dark = flat(white ? K.ribbonWhite[1] : K.ink), mid = flat(K.ribbon[1], 0.5);
  for (const s of [1, -1]) {
    const S = (u, v) => { const a = u * 2 * Math.PI, w = mix(7, H, v ** 0.85), th = mix(3.6, 8.6, Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.1))) * (1 - 0.72 * smooth(0.82, 1, v)), fold = 2.1 * Math.cos(3 * a) * Math.sin(Math.PI * v), q = Math.sin(a); return [X + s * (3 + W * v - 4 * smooth(0.7, 1, v) * (1 - Math.abs(q))), Y + w * q + 3 * v, Z + 2 - 13 * v * v + (th + fold) * Math.cos(a)]; }; // 一個蝶翼：結這端窄、外端寬，中間鼓起，末端收平
    surf({ name: 'bow', mat, bind: 'torso', nu: 72, nv: 36, closed: true, line: 1.2, ref: [X + s * 30, Y, Z], S, bias: 0.12 });
    const Q = H / 1.5, at = (x, y) => { const g = (i, j) => S(Math.asin(clamp(y / Q + j, -0.995, 0.995)) / 2 / Math.PI, clamp(x / W + i, 0, 1)), n = V(g(0.01, 0)).sub(V(g(-0.01, 0))).cross(V(g(0, 0.02)).sub(V(g(0, -0.02)))).normalize(); if (n.z < 0) n.negate(); return { p: g(0, 0), n }; }, put = (L, m, off) => L && decal(L.map((q) => outline({ area: q.map(([v, k, c]) => [v * W, k * Q, c]) })), at, { name: 'bowfold', mat: m, bind: 'torso', off, L: 3 });
    put(F.mid?.[s], mid, 0.3); put(F.dark[s], dark, 0.55);
  }
  const KR = (v) => mix(12, 8.6, v), kz = (x, y) => { const v = Math.acos(clamp(-y / 14, -0.999, 0.999)) / Math.PI, k = Math.sin(Math.PI * v) ** 0.45; return Z + 5 + 8 * k * Math.sqrt(Math.max(0, 1 - (x / (KR(v) * k)) ** 2)); }; // 結：上寬下窄的圓角方塊
  surf({ name: 'bow', mat, bind: 'torso', nu: 40, nv: 28, closed: true, line: 1.2, S: (u, v) => { const a = u * 2 * Math.PI, k = Math.sin(Math.PI * clamp(v, 0.001, 0.999)) ** 0.45; return [X + KR(v) * k * Math.sin(a), Y + 1 - 14 * Math.cos(Math.PI * v), Z + 5 + 8 * k * Math.cos(a)]; }, bias: 0.12 });
  decal([outline({ area: F.knot })], (x, y) => ({ p: [X + x, Y + 1 + y, kz(x, y)], n: new THREE.Vector3(0, 0, 1) }), { name: 'bowfold', mat: dark, bind: 'torso', off: 0.6, L: 2.5 });
  for (const t of tails) band(t, { slant: 22, mat, inside, bias: (u, v) => (v < 0.03 ? -1.6 : v < 0.07 ? -0.35 : 0.1) });
}

// ---------- 上衣 ----------
const HEM = (d) => 237 - 24 * Math.exp(-((d / 24) ** 2));                     // 下襬：正中央往上開成 Λ
const edge = (L) => pchip(L.map((r) => r[0]), L.map((r) => r[1]));
const ARMHOLE = edge([[100, 70], [110, 74], [121, 71], [135, 61], [150, 56], [165, 59], [180, 68], [193, 80], [204, 92], [250, 92]]); // 前片的側邊（角度）：肩頸 → 深袖攏 → 腋下的 V 形缺口
const BACK0 = edge([[100, 150], [112, 152], [130, 146], [150, 135], [170, 121], [190, 105], [204, 92], [250, 92]]), BACK1 = edge([[100, 172], [112, 170], [130, 163], [150, 157], [180, 151], [205, 148], [250, 148]]); // 後片：腋下往上收到頸後；BACK1 是露背開口的邊
const RING = edge([[0, 101], [40, 91], [90, 68], [135, 59], [180, 57]]), ringAt = (a, k = 1, dy = 0) => { const r = a * D2R; return [50 * k * Math.sin(r), RING(Math.abs(wrap(a))) + dy, -6 + 41 * k * Math.cos(r)]; }; // 領圈：離開脖子，前面低、後面高
/** 前片的黑影，[角度, 高度]：蝴蝶結與緞帶下方的楔形、胸下緣往外收的月牙形；左右不對稱，照官方圖 */
const TOPFOLD = [[[-5, 120, 1], [5, 120, 1], [5.4, 180], [6, 198], [0, 210, 1], [-6, 198], [-5.4, 180]], [[-50, 138, 1], [-39, 160], [-31, 184], [-35, 209, 1], [-14, 209, 1], [-15, 172], [-28, 150]], [[-72, 168, 1], [-66, 190], [-52, 202], [-38, 209, 1], [-58, 208], [-72, 204, 1]], [[14, 146, 1], [25, 164], [36, 184], [44, 203], [48, 209, 1], [14, 209, 1], [13, 176]], [[74, 166, 1], [67, 186], [58, 197], [44, 209, 1], [60, 208], [75, 204, 1]]];
function top() {
  const P = (o) => surf({ name: 'top', mat: M.black, bind: 'torso', thick: 1.8, line: 1.2, ref: [0, 180, 0], ...o }), Y = (v, d) => mix(100, HEM(d), v);
  P({ nu: 80, nv: 44, S: (u, v) => { const y = mix(100, 238, v), d = ARMHOLE(y) * (2 * u - 1), q = Math.min(y, HEM(d)); return trunkAt(d, q, 3.4); }, bias: 0.06 }); // 前片
  { const k = 1.2, at = (x, y) => { const d = x / k, p = trunkAt(d, y, 3.4), t = V(trunkAt(d + 0.5, y, 3.4)).sub(V(trunkAt(d - 0.5, y, 3.4))), h = V(trunkAt(d, y - 0.5, 3.4)).sub(V(trunkAt(d, y + 0.5, 3.4))), n = t.cross(h).normalize(); return { p, n }; }; decal(TOPFOLD.map((L) => outline({ area: L.map(([d, ...r]) => [d * k, ...r]) })), at, { name: 'topfold', mat: flat(K.ink), bind: 'torso', off: 0.5, L: 3 }); } // 前片的黑影
  for (const s of [1, -1]) P({ nu: 20, nv: 44, S: (u, v) => { const y = mix(102, 236, v), a = BACK0(y), b = BACK1(y); return trunkAt(s * mix(a, b, u), y, 3.5); }, bias: (u, v) => clamp(0.2 * (200 - mix(102, 236, v)), -1.5, 0.06) });
  surf({ name: 'top', mat: M.black, bind: 'torso', nu: 72, nv: 8, closed: true, thick: 1.6, line: 1.1, S: (u, v) => { const a = u * 360, p = trunkAt(a, 112, 2.8), q = ringAt(a, 0.97, 2); return p.map((m, i) => mix(m, q[i], v)); } }); // 立領的裡布
  surf({ name: 'ribbon', mat: M.ribbon, bind: 'torso', nu: 72, nv: 4, closed: true, thick: 1, line: 0.9, S: (u, v) => { const a = u * 360; return ringAt(a, 1.04, mix(11.5, 17.5, v)); } }); // 領子下的桃紅細帶
  frill({ P: (t) => ringAt(t * 360, 1, 12), N: (t) => { const a = t * 2 * Math.PI; return [Math.sin(a), 0, Math.cos(a)]; }, h: 23, n: 13 }); // 領口
  const D = edge([[0, 6.8], [0.26, 7.8], [0.32, 12], [0.38, 20], [0.43, 30], [0.48, 42], [1, 180]]), H = edge([[0, 122], [0.26, 192], [0.32, 203], [0.38, 212], [0.43, 219], [0.48, 222], [1, 223]]); // 門襟往下，到底沿著 Λ 形的邊轉彎，再順著下襬繞到背後
  for (const s of [1, -1]) trim({ P: (t) => trunkAt(s * D(t), H(t), 3.6), N: (t) => { const p = trunkAt(s * D(t), H(t), 0), q = trunkAt(s * D(t), H(t), 6); return q.map((v, i) => v - p[i]); }, h: (t) => mix(8.6, 14.5, smooth(0.25, 0.42, t)), n: 25, holes: (t) => 0.9 - 0.75 * smooth(0.26, 0.45, t), ref: [0, 180, 0] });
}

// ---------- 低腰裙：貼身腰片、側後方的蓬片、外層黑、內層紫邊，都是 Ω 形的深波浪 ----------
const cosd = (d) => Math.cos(d * D2R), WAIST = (d) => 318 + 60 * Math.max(0, cosd(d)) ** 1.5 + 4 * Math.max(0, -cosd(d)), YOKE = (d) => WAIST(d) + 12 + 13 * Math.abs(Math.sin(d * D2R));
/** 波浪裙片：一個個往外鼓的拱筒，拱筒之間是往下收的谷。n 幾個波、y 裙襬平均高度、A 谷比拱低多少（一半）、R 半徑、a 拱往外凸多少（一半）、b、e 讓裙襬繞成 Ω 形、s 谷的起點角度 */
const wavy = (o) => (u, v) => {
  const d = mix(o.d0 ?? 0, o.d1 ?? 360, u), p = ((d - (o.s ?? 0)) / 360) * o.n * 2 * Math.PI, c = Math.cos(p), m = (1 + c) / 2, t = o.d0 === undefined ? 1 : smooth(0, 0.07, u) * (1 - smooth(0.93, 1, u)), dd = d + (57.3 / o.n) * smooth(0.3, 1, v) * t * (o.b * Math.sin(2 * p) - o.e * Math.sin(p)), a = dd * D2R, r = d * D2R;
  const y0 = o.y0(dd), q = trunkAt(dd, y0, 2.4), R = o.R - o.a * c + 4 * Math.sin(2 * r + o.n), g = Math.sin((v * Math.PI) / 2) ** mix(0.66, 0.95, m) * mix(0.16, 1, t), yh = mix(y0 + 5, o.y + o.A * c * (1 + 0.12 * Math.sin(3 * r + 1)) + 5 * Math.sin(2 * r + 0.6 * o.n), t);
  return [mix(q[0], Math.sin(a) * R, g), mix(y0, yh, v ** mix(2.1, 1.1, m)) - o.up * t * (1 - m) * Math.sin(Math.PI * v) ** 1.3, mix(q[2], Math.cos(a) * R * 0.85 - 8, g)]; };
const phase = (o, u) => { const p = ((mix(o.d0 ?? 0, o.d1 ?? 360, u) - (o.s ?? 0)) / 360) * o.n; return Math.abs(p - Math.round(p)) * 2 * Math.PI; }; // 0＝谷底、π＝拱頂
function skirt() {
  const out = { n: 9, y: 452, A: 35, R: 155, a: 18, b: 0.92, e: 0.62, up: 9, y0: YOKE }, inn = { ...out, y: 476, A: 36, R: 147, up: 3, y0: (d) => YOKE(d) + 4 }, puff = { n: 7, d0: 26, d1: 334, s: 25.7, y: 384, A: 17, R: 140, a: 20, b: 0.7, e: 0.4, up: 20, y0: (d) => WAIST(d) + 8 };
  const piece = (o, mat, nu, bias, inside, x = {}) => surf({ name: 'skirt', mat, bind: 'cloth', nu, nv: 30, closed: o.d0 === undefined, thick: 2, line: 1.2, S: wavy(o), smoothN: 1, bias, inside, ref: [0, 330, 0], ...x });
  surf({ name: 'skirt', mat: M.black, bind: 'cloth', nu: 120, nv: 8, closed: true, thick: 1.6, line: 1.2, S: (u, v) => { const d = u * 360; return trunkAt(d, mix(WAIST(d), YOKE(d) + 5, v), 3.2); }, bias: 0.06 }); // 腰片
  const ink = (o) => (u, v) => { const p = phase(o, u), valley = 3.2 * (p - 1.25 * smooth(0.12, 0.62, v)), low = 20 * (v - 0.87 - 0.05 * p * p), leaf = 6 * (Math.abs(p - 2.15) - 0.3 * Math.sin(Math.PI * clamp((v - 0.26) / 0.46, 0, 1))); return clamp(Math.min(Math.max(valley, low), leaf), -1.6, 0.12); }; // 谷裡是黑的、谷底露一彎灰，拱面上各有一道葉形的黑摺
  const hem = (w, top) => (u, v) => clamp(30 * (v - 1 + w), -1.8, top);
  piece(out, M.black, 324, ink(out), hem(0.03, 0.12)); piece(puff, M.black, 252, ink(puff), hem(0.03, 0.12));
  piece(inn, M.ruffle, 324, (u, v) => clamp(24 * (v - 0.93 + 0.1 * smooth(0.5, 1, Math.cos(phase(inn, u)))), -1.8, 0.14), hem(0.07, 0.14), { name: 'skirt_hem' });
  surf({ name: 'skirt_in', mat: M.dark, bind: 'cloth', nu: 120, nv: 12, closed: true, line: 0, S: (u, v) => { const d = u * 360, y = mix(385, 478, v), q = trunkAt(d, y, 3.5 + 20 * smooth(0, 1, v)); return q; } }); // 裡面的黑
  const at = (x, y) => { const e = 0.6, a = (q) => trunkAt(Math.asin(clamp(q / 64, -0.98, 0.98)) / D2R, y, 0), p = a(x), m = a(x - e), n = a(x + e); return { p, n: new THREE.Vector3(-(n[2] - m[2]), 0, n[0] - m[0]).normalize() }; }, skin = flat(K.skin[1]); shadeMats.push({ m: skin, k: ['uB'] });
  const mark = (L, mat, off) => decal(L.map(outline), at, { name: 'navel', bind: 'torso', mat, off, L: 2 });
  mark([{ area: [[0.6, 292, 1], [-3.4, 304], [-5.4, 314], [-3.6, 324], [0.4, 332, 1], [1, 314]] }, ...[1, -1].map((s) => ({ area: [[s * 66, 262, 1], [s * 57, 270], [s * 51, 288], [s * 48, 304, 1], [s * 55, 292], [s * 64, 284, 1]] })), ...[1, -1].map((s) => ({ area: [[s * 50, 330, 1], [s * 44, 338], [s * 40, 352, 1], [s * 48, 346]] }))], skin, 1.1);
  mark([{ stroke: [[0.9, 266, 0.2], [0.6, 288, 0.8], [0.9, 308, 1.6], [0.8, 322, 1.2], [0.6, 331, 0.1]] }], flat(K.ink), 1.4);
}

// ---------- 褲襪、靴子、手套：素體外面再包一層 ----------
const TOP = (d) => 573 - 30 * Math.abs(cosd(d)) ** 1.4, BOOT = (d) => { const f = cosd(d); return 872 + 32 * smooth(0.1, 1, f) - 10 * smooth(0.2, 1, -f); }; // 黑與灰的交界：腿正面拱上去、兩側低；靴口：正前方往下開一個 V
function legs() {
  nets((x, y, z) => Math.max(bodyF(x, y, z) - 1.9 - 5 * Math.exp(-(((y - 540) / 20) ** 2) - (x / 24) ** 2), 400 + (1 - Math.min(1, Math.abs(x) / 60)) * 20 - y, y - 590), [-112, 396, -75], [112, 600, 75], 3.4, { name: 'tights', bind: 'torso', mat: M.dark, line: 1.1, soft: 5 });
  const tube = (s, mat, y0, y1, off, nv, name = 'tights', line = 1.1) => surf({ name, mat, bind: 'torso', nu: 72, nv, closed: true, line, smoothN: 1, S: (u, v) => { const d = u * 360; return legSkin(s, d, mix(y0(d), y1(d), v), off); } });
  for (const s of [1, -1]) { tube(s, M.sockTop, TOP, (d) => TOP(d) + 15, 3.3, 4, 'tights', 0.9); tube(s, M.sock, (d) => TOP(d) + 11, () => 916, 2.9, 44, 'tights', 1.1); tube(s, M.boot, BOOT, () => 1124, 4.6, 36, 'boot', 1.2); }
  nets((x, y, z) => Math.max(bodyF(x, y, z) - 4, 1118 - y), [-96, 1108, -62], [96, 1232, 104], 2.9, { name: 'boot', bind: 'torso', mat: M.boot, line: 1.2, soft: 9 });
  shoe(M.boot, M.heel);
  const line = flat(K.ink), rim = flat([52, 48, 50]), fill = flat(K.diamond);
  for (const s of [1, -1]) {
    surf({ name: 'bootline', mat: line, bind: 'torso', nu: 48, nv: 1, closed: true, line: 0, S: (u, v) => legSkin(s, u * 360, 1121 + v * 1.6, 5) }); // 腳踝的分線
    for (let i = 0; i < 7; i++) { const c = 606 + i * 42, w = mix(14, 10.5, i / 6), R = mix(36, 27, i / 6), h = 21, at = (x, y) => { const d = 72 + x / R / D2R, p = legSkin(1, d, y, 2.9), q = legSkin(1, d, y, 3.9), e = new THREE.Vector3(s * (q[0] - p[0]), 0, q[2] - p[2]).normalize(); return { p: [s * p[0], y, p[2]], n: e }; }, dia = (k) => [[0, c - h * k], [w * k, c - 4 * k], [0, c + h * k], [-w * k, c + 4 * k]];
      decal([dia(1)], at, { name: 'diamond', bind: 'torso', mat: rim, off: 0.4, L: 4 }); decal([dia(0.88)], at, { name: 'diamond', bind: 'torso', mat: fill, off: 0.75, L: 4 }); } } // 外側一排菱格，尖角相接
}
/** 厚底與細跟 */
export function shoe(mat, sole) { const W = pchip([-14, 0, 22, 50, 76, 92, 97], [6, 11, 14, 18.4, 16, 8, 0.5]);
  for (const s of [1, -1]) {
    surf({ name: 'sole', mat: sole, bind: 'torso', nu: 48, nv: 12, closed: true, line: 1.1, S: (u, v) => { const a = u * 2 * Math.PI, k = Math.sin(Math.PI * v) ** 0.35 * 1, z = mix(41, 41 + 55 * Math.cos(a), k), w = W(z) ; const lift = 24 * smooth(40, -14, z), y0 = 1205 - lift, y1 = 1232 - 14 * smooth(36, -14, z); return [s * (57.5 + Math.sin(a) * w * k), mix(y0, y1, v), z]; } });
    surf({ name: 'sole', mat: sole, bind: 'torso', nu: 20, nv: 14, closed: true, line: 1.1, S: (u, v) => { const a = u * 2 * Math.PI, r = (v > 0.999 ? 0.02 : 1) * mix(13, 4.6, smooth(0, 0.55, v)); return [s * (58.5 + r * 0.9 * Math.sin(a)), mix(1166, 1232, v), -30 - 3 * v + r * Math.cos(a)]; } });
  } }
function gloves() {
  const X = [AX[1], -AX[0], 0], Z = [0, 0, 1];
  for (const s of [1, -1]) { const lo = s > 0 ? 176 : -300, hi = s > 0 ? 300 : -176;
    nets((x, y, z) => Math.max(bodyF(x, y, z) - 1.5, -along(x, y, z)), [lo, 420, -70], [hi, 618, 24], 2.3, { name: 'glove', bind: 'body', mat: M.black, line: 1, soft: 2.4 });
    for (let i = 0; i < 6; i++) { const a0 = ((i + 0.25) / 6) * 2 * Math.PI, L = [42, 34, 40, 36, 43, 35][i]; // 手套口：六片往手肘方向張開的葉形尖刺
      surf({ name: 'glove', mat: M.black, bind: 'body', nu: 10, nv: 24, thick: 1.2, line: 1, ref: [s * WR[0], WR[1], WR[2]], S: (u, v) => { const k = 2 * u - 1, w = 0.58 * (v < 0.3 ? mix(0.85, 1, v / 0.3) : 1 - ((v - 0.3) / 0.7) ** 1.3), a = a0 + k * w, r = mix(11.4, 22, smooth(0, 1, v)) + 2.6 * (1 - k * k) * (1 - v), c = Math.cos(a) * r, d = Math.sin(a) * r, h = L * v - 6; return [0, 1, 2].map((q) => (q ? 1 : s) * (WR[q] - AX[q] * h + X[q] * c + Z[q] * d)); }, bias: (u, v) => (u > 0.56 + 0.3 * v ? -0.5 : 0.06) }); } }
}
export function outfit() { top(); skirt(); legs(); gloves();
  bow([0, 127, 56], [[[-5, 131, 58, 6, 0], [-20, 166, 74, 9, -16], [-34, 220, 80, 13, -14], [-42, 296, 84, 15.0, 4], [-48, 384, 128, 17.6, 12], [-56, 462, 168, 18.0, 4], [-62, 560, 184, 18.5, -12], [-76, 655, 178, 18.5, -26], [-98, 740, 162, 17.6, -12], [-112, 812, 164, 16.7, 12]], [[5, 131, 58, 6, 0], [24, 166, 74, 9, 18], [41, 220, 80, 13, 14], [52, 296, 84, 15.0, -6], [62, 384, 128, 17.6, -12], [76, 462, 166, 18.0, -2], [88, 550, 180, 18.5, 16], [108, 636, 168, 18.5, 26], [136, 706, 154, 17.6, 8], [156, 770, 160, 16.7, -14]]]); }
