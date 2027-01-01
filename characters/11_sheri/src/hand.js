// 袖口荷葉與手（由 arms.js 呼叫）
import { surf, solid, frame, strap, tubeS, M, V, THREE, mix, clamp, smooth, pchip, GROUND, flat, lamb, tone } from './lib.js';
import { nets, place, rod, smin, smax, len3, grad } from './nets.js';
import { decal, fillShape, paths, strokeShape } from './decal.js';
// ---------- 袖口荷葉 ----------
const cuff = [[175, 596, -27.5, 25, 24], [184, 620, -27.5, 32, 29], [193.5, 645, -27.5, 43.5, 37.5], [207, 683.5, -27.5, 60, 52], [220, 717.5, -27, 78, 69], [227, 735.0, -27, 88, 78]], cS = tubeS(cuff);
const mid = (v) => { const p = cS(0, v), q = cS(0.5, v); return p.map((x, i) => (x + q[i]) / 2); };
// 褶：[位置(圈), 深度, 墨線種類, 墨線寬]；官方一面只有三、四瓣，中間一瓣特別大。T＝上粗下細、H＝下緣粗、S＝下緣的短楔
const FOLD = [[0.125, 0.8, 'T', 9], [0.172, 0.45, 'S', 6], [0.345, 0.5, 'H', 11], [0.47, 0.4, 'S', 4], [0.6, 0.6, 'H', 9], [0.69, 0.35, 'S', 6], [0.83, 0.85, 'T', 10], [0.955, 0.8, 'H', 10]];
const lobe = (u) => { u -= Math.floor(u); const n = FOLD.length; let i = n - 1; for (let k = 0; k < n; k++) if (u >= FOLD[k][0]) i = k; if (u < FOLD[0][0]) i = n - 1;
  const A = FOLD[i], B = FOLD[(i + 1) % n], w = (B[0] - A[0] + 1) % 1, t = ((u - A[0] + 1) % 1) / w; return { t, w, dip: mix(A[1], B[1], smooth(0.3, 0.7, t)), i }; };
const SIDE = pchip([640, 660, 690, 720, 750, 780, 800], [132, 134, 145, 168, 189, 213, 227]); // 裙子側面的外緣：袖口內側不越過這條線
function rawAt(u, v) {
  u -= Math.floor(u); const f = lobe(u), e = smooth(0.3, 1, v), c = mid(v), b = Math.sin(Math.PI * f.t) ** mix(1.3, 0.6, f.dip), IN = Math.max(0, 1 - Math.abs(u - 0.55) / 0.27), p0 = cS(u, v), calm = Math.min(1 - 0.95 * smooth(0, 0.55, IN), smooth(3, 26, p0[0] - SIDE(p0[1]))), amp = calm * clamp(f.w / 0.1, 0.45, 1.2);
  const k = 1 + e * (0.13 * amp * b - 0.22 * calm * f.dip * (1 - b)), du = e * amp * (-0.012 * Math.sin(2 * Math.PI * f.t) + 0.012 * f.dip * b * Math.sin(f.i * 2.1)); // 切向擠一點，瓣緣才會往褶裡捲
  const p = cS(u + du, v), q = p.map((x, i) => c[i] + (x - c[i]) * k), dr = 15 * calm * v ** 3 * (amp * b * (0.6 + 0.3 * Math.sin(f.i * 1.7)) - 0.5 * f.dip * (1 - b) + 0.22 * Math.sin(u * 2 * Math.PI * 2 + 1)) - v ** 3 * (17 * smooth(0, 0.8, IN) + 10.5 * smooth(0.3, 0.4, u) * (1 - smooth(0.52, 0.7, u))); // 下緣：瓣尖垂得低，褶谷縮上去；貼裙子的一側往上收，正面才不會露出一小截折角
  q[0] += 0.42 * dr; q[1] += 0.9 * dr; const lim = SIDE(mix(p0[1], q[1], 0.7)), d = q[0] - lim; q[0] = lim + 0.5 * (d + Math.sqrt(d * d + 60)); return q;
}
/** 前面那一瓣收到貼裙子的平面時轉得太急，描邊會擠出黑塊：這一段取左右鄰點的平均，轉角變圓 */
function baseAt(u, v) {
  u -= Math.floor(u); const w = smooth(0.25, 0.285, u) * (1 - smooth(0.345, 0.38, u)) * smooth(0.45, 0.8, v); if (!w) return rawAt(u, v);
  const P = [-0.03, -0.02, -0.01, 0, 0.01, 0.02, 0.03].map((d) => rawAt(u + d, v)), K = [1, 2, 3, 4, 3, 2, 1]; return P[3].map((x, i) => mix(x, P.reduce((t, p, k) => t + p[i] * K[k], 0) / 16, w));
}
/** 下緣的小波浪（參考水銀燈的荷葉袖口）：三、四大瓣照舊，靠近邊緣才起伏；往兩側也推一點，浪的側邊才陡。貼裙子的一側不做。RUF：一圈幾道；RA 往外、RT 往兩側（超過 1.8 會自己疊到自己，壓線就斷）、RH 上下各幾單位 */
const RUF = 22, RA = 3.4, RT = 1.2, RH = 1.6, phase = (u) => RUF * u + 0.3 * Math.sin(6 * Math.PI * u + 1) + 0.16 * Math.sin(10 * Math.PI * u);
const flat01 = (u, v) => { const p = cS(u, v); return Math.min(1 - smooth(0, 0.55, Math.max(0, 1 - Math.abs(u - 0.55) / 0.27)), smooth(3, 26, p[0] - SIDE(p[1]))); };
const wave = (u, v) => { u -= Math.floor(u); const e = smooth(0.6, 1, v) ** 1.4 * flat01(u, v); return [e, 2 * Math.PI * phase(u)]; };
function cuffAt(u, v) { const q = baseAt(u, v); if (v < 0.6) return q; const [e, a] = wave(u, v); if (e < 1e-3) return q; const c = mid(v), p = cS(u, v), p2 = cS(u + 1e-3, v), r = V(p).sub(V(c)).normalize(), t = V(p2).sub(V(p)).normalize(), x = e * RA * Math.sin(a), y = -e * RT * Math.sin(2 * a), h = e * RH * Math.cos(a); // V 是 y 向上
  return [q[0] + r.x * x + t.x * y + 0.42 * h, q[1] - r.y * x - t.y * y + 0.9 * h, q[2] + r.z * x + t.z * y]; }
/** 第 k 道浪最凸（top＝1）或最凹（0）的位置 */
const crest = (k, top) => { let a = -0.2, b = 1.2; const g = k + (top ? 0.25 : 0.75); for (let i = 0; i < 40; i++) { const c = (a + b) / 2; phase(c) < g ? (a = c) : (b = c); } return (a + b) / 2; };
export function cuffs(s) {
  const at = (u, v) => { const p = cuffAt(u, clamp(v, 0, 1)); return [p[0] * s, p[1], p[2]]; }, ctr = (v) => { const c = mid(v); return [c[0] * s, c[1], c[2]]; };
  const want = (u, v) => { const f = lobe(u), w = clamp((f.t - (0.1 + 0.12 * v) * (0.55 + 0.45 * Math.sin(f.i * 2.3 + 1))) * 7, -0.35, 0.35); // 每瓣靠褶谷的一側是灰紫折影，另一側留白；貼裙子的一側全白
    const [e, a] = wave(u, v); return mix(w, 0.35, smooth(0.25, 0.16, Math.abs(u - 0.47)) * smooth(0.45, 0.7, v)) + 0.42 * e * Math.sin(a + 0.7); }; // 小波浪：凸的亮、凹的暗
  const black = Object.assign(M.ink.clone(), { polygonOffset: false }); // 不往前推的黑：布很薄，遠看才不會透到另一面
  const mCuff = surf({ name: 'cuff', mat: M.white, nu: 480, nv: 26, closed: true, thick: 0.6, line: 1.2, S: at, bias: tone(want, 0.02) }), [nu, nv] = mCuff.userData.grid, W = nu + 1, B = W * (nv + 1), g = mCuff.geometry, bi = g.attributes.aBias, no = g.attributes.normal;
  // 內裡（厚度的內層）：深處全黑，靠近開口轉灰紫；最後一列的法線沿用上一列，下緣明暗才不會跳
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const f = lobe(i / nu), v = j / nv, k = B + j * W + i; bi.setX(k, mix(-3, -0.25 - lamb(new THREE.Vector3().fromBufferAttribute(no, k)), smooth(0.4, 0.72, v + 0.22 * f.dip * (Math.sin(Math.PI * f.t) - 0.75))) - 1.6 * smooth(0.14, 0.04, Math.min(f.t, 1 - f.t)) * smooth(0.3, 0.8, f.dip) * smooth(0.19, 0.29, Math.abs(i / nu - 0.47)) - ((q) => 0.5 * q[0] * Math.sin(q[1] + 0.7))(wave(i / nu, v))); }
  for (const o of [0, B]) for (let i = 0; i <= nu; i++) { const a = o + nv * W + i, b = a - W; no.setXYZ(a, no.getX(b), no.getY(b), no.getZ(b)); }
  { const c = ctr(0.2), d = ctr(0.26), n = V(d).sub(V(c)); solid(new THREE.CircleGeometry(28.5, 32), frame(c, n), { name: 'cuff', mat: black, line: 0 }); } // 袖內深處封住，看不到袖管
  // 墨影：袖口正下方一圈鋸齒狀的黑（沿著褶往下拉成尖角），開衩外側那一邊比較厚；再加各道褶的長線
  const hem = (u) => { const d = (u - 0.1) * 360; return 0.42 - 0.35 * Math.max(0, 1 - Math.abs(d) / 22); };
  const peak = (u, c, w, h) => { const d = Math.abs(((u - c + 1.5) % 1) - 0.5); return h * Math.max(0, 1 - d / w) ** 1.25; };
  const low = (u) => { let m = 0; FOLD.forEach(([c, d, k]) => (m = Math.max(m, peak(u, c + 0.004, 0.03 + 0.012 * d, (k === 'T' ? 0.3 : 0.2) * d)))); for (let i = 0; i < 9; i++) m = Math.max(m, peak(u, i / 9 + 0.03, 0.026, 0.07 + 0.04 * Math.sin(i * 2.2))); return hem(u) + 0.03 + 0.045 * smooth(0.02, 0.06, u) * (1 - smooth(0.092, 0.1, u)) + m * (u > 0.075 && u < 0.115 ? 0.4 : 1); };
  const raise = (u, v, d) => { const e = 1e-3, p = at(u, v), vp = V(p), n = V(at(u + e, v)).sub(vp).cross(V(at(u, Math.min(1, v + e))).sub(vp)).normalize(), c = ctr(v); if (n.dot(vp.sub(V(c))) < 0) n.negate(); return [p[0] + n.x * d, p[1] - n.y * d, p[2] + n.z * d]; };
  surf({ name: 'cuff', mat: black, nu: 480, nv: 5, closed: true, line: 0, S: (u, v) => raise(u, mix(hem(u) - 0.05, low(u), v), 0.7) });
  const line = (P, w) => strap(at, P, (t) => Math.max(0.2, w(t)), { mat: black, name: 'cuff', line: 0, thick: 0, off: 0.75, nu: 6, n: 36, ref: (t) => ctr(mix(P[0][1], P[P.length - 1][1], t)) });
  for (const [i, [u, d, k, w]] of FOLD.entries()) { if (u > 0.4 && u < 0.6) continue; const q = 0.42 + 0.3 * d; // 貼裙子的一側壓平，不畫墨線：前後看都只剩一條細縫，線會擠成一團
    if (k === 'T') line([[u + 0.004, 0.45], [u + 0.002, 0.7], [u, 0.985]], (t) => mix(1.3, w, (1 - t) ** 2.2));
    else if (k === 'H') line([[u, i === 2 ? 0.9 : 0.99], [u + 0.004, 0.75], [u + 0.004, 0.48]], (t) => mix(0.9, w, (1 - t) ** 1.7) * (i === 2 ? smooth(-0.03, 0.14, t) : 1));
    else line([[u, 0.985], [u + 0.006, 0.86], [u + 0.014, 0.985 - 0.55 * q]], (t) => w * (1 - t) ** 0.8); }
  // 每道小波浪的凹處一條褶線，從下緣往上收尖，長短不一（以前是幾滴浮在布面上的短墨點）
  const long = (k, q) => 0.5 + 0.5 * Math.sin(k * 2.4 + q), near = (u) => FOLD.some(([c]) => Math.abs(((u - c + 1.5) % 1) - 0.5) < 0.016), side = (u) => u > 0.36 && u < 0.62;
  for (let k = 0; k < RUF; k++) { const u = crest(k, 0), l = long(k, 0.4); if (side(u) || near(u)) continue; line([[u, 0.985], [u + 0.003, mix(0.93, 0.88, l)], [u + 0.008, mix(0.86, 0.72, l)]], (t) => mix(1.5, 2.6, l) * (1 - t) ** 0.8); }
  // 內面：手舉起來時看到的那一面。褶線在往外鼓的地方，也是從下緣往裡收尖
  const inner = (u, v, d) => raise(u, v, -0.6 - d); // 0.6：布厚
  for (let k = 0; k < RUF; k++) { const u = crest(k, 1), l = long(k, 1.7); if (side(u)) continue; const v1 = mix(0.84, 0.6, l), w = mix(0.0032, 0.0056, l); surf({ name: 'cuff', mat: black, nu: 3, nv: 22, line: 0, ref: ctr(0.9), flip: true, S: (a, t) => inner(u + 0.004 * t + (a - 0.5) * w * Math.max(0.08, (1 - t) ** 0.8), mix(0.985, v1, t), 0.55) }); }
  // 白色喇叭袖口下緣細緻壓線（貼近下緣內縮約 5%，增添布料收邊細節）
  const cuffShade = Object.assign(M.whiteShade.clone(), { polygonOffset: false });
  surf({ name: 'cuff', mat: cuffShade, nu: 480, nv: 2, closed: true, line: 0, S: (u, v) => raise(u, 0.942 + (v - 0.5) * 0.014, 0.55) });
  surf({ name: 'cuff', mat: cuffShade, nu: 480, nv: 2, closed: true, line: 0, flip: true, S: (u, v) => inner(u, 0.942 + (v - 0.5) * 0.014, 0.5) }); // 內面的壓線
}
// ---------- 手：自然勻稱前臂 → 優雅橢圓手腕 → 飽滿微弧手掌 → 自然比例修長五指（與官方立繪及卡片比例一致） ----------
// 局部座標 [沿手方向, 寬(拇指側為正), 手背為正]；原點 x=0 就在手腕關節
const O = [230, 725, -26], D = [0.438, 0.899, 0], N = [0.899, -0.438, 0], toW = (p, s) => [s * (O[0] + D[0] * p[0] + N[0] * p[2]), O[1] + D[1] * p[0] + N[1] * p[2], O[2] + p[1]];
const D2 = Math.PI / 180, knuckle = [[67.5, 17.4, 0.6], [71.5, 5.5, 1.8], [67.5, -6.5, 1.0], [60.2, -17.4, -1.1]];
const finger = (k, L, spread, bend, r) => { const P = [[...k, r[0]]]; let [x, y, z] = k; [0.46, 0.3, 0.24].forEach((q, i) => { const a = bend[i] * D2, b = spread * D2; x += L * q * Math.cos(a) * Math.cos(b); y += L * q * Math.sin(b); z -= L * q * Math.sin(a); P.push([x, y, z, r[i + 1]]); }); return P; };
const FG = [
  finger(knuckle[0], 68.5, 3.8, [8, 17, 23], [6.2, 5.3, 4.5, 3.3]),
  finger(knuckle[1], 76.5, 0.5, [10, 20, 27], [6.3, 5.4, 4.6, 3.4]),
  finger(knuckle[2], 70.5, -3.0, [14, 26, 34], [5.9, 5.1, 4.3, 3.2]),
  finger(knuckle[3], 56.0, -7.2, [18, 31, 40], [5.3, 4.5, 3.8, 2.85]),
];
const TH = [[12, 10.8, -5.2, 8.6], [37, 24.5, -11.2, 7.0], [59, 31.2, -15.5, 5.6], [79, 31.5, -19.5, 4.0]];
const soft = (P) => [P[0], ...P.slice(1, -1).flatMap((c, i) => [[P[i], 0.26], [P[i + 2], 0.26]].map(([q, t]) => c.map((v, k) => mix(v, q[k], t)))), P[P.length - 1]]; // 切掉折角，指節彎得圓順
const chain = (x, y, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, rod(x, y, z, P[i], P[i + 1])); return d; };
const META = knuckle.map((k, i) => [[8, [6.2, 2.0, -2.2, -6.4][i], [-0.5, 0.2, 0.0, -0.7][i], 7.0], [k[0] - 3.0, k[1] * 0.98, k[2] - 0.9, 6.4]]);
const FS = FG.map((f) => soft(soft(f))), TS = soft(soft(TH));

// 前臂 → 自然橢圓手腕（寬大於厚、腕部自然收腰，尺側手背帶出細微腕骨輪廓；上段與 underbody.js 無縫對齊）
const WR_X = [-88, -54, -26, -8, 0, 12];
const wrYc = pchip(WR_X, [1.0, 0.6, 0.2, 0.0, 0.0, 0.0]);
const wrZc = pchip(WR_X, [7.6, 4.6, 1.9, 0.4, 0.2, 0.0]);
const wrRy = pchip(WR_X, [17.6, 15.6, 13.8, 12.8, 13.2, 15.6]);
const wrRz = pchip(WR_X, [16.6, 14.4, 11.8, 10.2, 10.0, 9.8]);
const wristF = (x, y, z) => {
  const cx = clamp(x, -88, 12), yc = wrYc(cx), zc = wrZc(cx), ry = wrRy(cx), rz = wrRz(cx);
  const k = Math.hypot((y - yc) / ry, (z - zc) / rz), d = (k - 1) * Math.min(ry, rz);
  const ex = Math.max(-88 - x, x - 12);
  return Math.min(Math.max(d, ex), 0) + Math.hypot(Math.max(d, 0), Math.max(ex, 0));
};

function handF(x, y, z) {
  // 1. 自然橢圓前臂與手腕 + 尺骨莖突微隆（小指側手腕背面的細微骨點）
  let p = wristF(x, y, z);
  p = smin(p, len3((x + 6.0) / 5.0, (y + 9.4) / 3.2, (z - 4.8) / 3.0) * 3.0 - 3.0, 5.2);
  // 2. 略扁弧形掌骨（從腕後 x=8 優雅展開至微弧指關節線）
  let palmCore = 1e9;
  for (const m of META) palmCore = smin(palmCore, rod(x, y, z * 1.12, m[0], m[1]), 7.4);
  p = smin(p, palmCore, 8.2);
  // 3. 手背四顆細微指骨關節隆起（MCP 骨節感）
  for (const k of knuckle) p = smin(p, len3((x - (k[0] - 1.8)) / 5.4, (y - k[1]) / 4.6, (z - (k[2] + 1.8)) / 3.9) * 3.9 - 3.9, 4.6);
  // 4. 柔和大小魚際（從手腕之後自然展開，不生硬）＋虎口蹼面
  p = smin(p, rod(x, y, z, [12, -9.8, -2.0, 6.6], [52, -16.2, -2.8, 5.7]), 6.4); // 小魚際
  p = smin(p, rod(x, y, z, [13, 8.2, -5.0, 7.8], [43, 17.6, -8.2, 6.8]), 7.0); // 大魚際
  p = smin(p, rod(x, y, z, [30, 19.2, -7.5, 4.2], [52, 16.0, -2.2, 3.8]), 5.2); // 虎口薄蹼
  // 5. 掌心微凹與掌側腕橫紋微收（柔和不挖深）
  p = smax(p, 17.4 - len3((x - 42) * 0.50, (y + 0.6) * 0.72, z + 26.0), 6.8);
  p = smax(p, 1.7 - len3((x + 1.8) / 6.2, y / 13.5, (z + 10.6) / 3.8) * 3.8, 5.5);
  // 6. 自然修長四指＋自然弧度拇指（關節與指縫圓角收俐落，不浮腫）
  let d = 1e9;
  for (const f of FS) { const q = chain(x, y, z, f); d = Math.min(d, smin(p, q, 3.9)); }
  return Math.min(d, smin(p, chain(x, y, z, TS), 6.4));
}
const HAND = nets(handF, [-88, -42, -68], [156, 48, 28], 1.05, 2, 4);
/** 從外側沿 dir 射到手的表面 */
const cast = (p, dir) => { let t = 0, q = p, best = 1e9, bq = p; for (let i = 0; i < 60 && t < 60; i++) { q = [p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t]; const d = handF(...q); if (d < best) { best = d; bq = q; } if (d < 0.01) break; t += d * 0.8; }
  for (let i = 0; i < 4 && best > 0.01; i++) { const g = grad(handF, ...bq); bq = bq.map((x, k) => x - g[k] * best); best = handF(...bq); } return bq; }; // 射線從指縫穿過時改取最近的皮膚
const nail = flat([252, 232, 220]), nailRim = flat([214, 178, 156]), lens = (P, w) => { const L = [], R = [], n = P.length - 1; const c = (t) => { const f = t * n, i = Math.min(n - 1, Math.floor(f)), s = f - i; return [mix(P[i][0], P[i + 1][0], s), mix(P[i][1], P[i + 1][1], s)]; };
  for (let i = 0; i <= 16; i++) { const t = i / 16, a = c(Math.max(0, t - 0.06)), b = c(Math.min(1, t + 0.06)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = c(t), h = (w * Math.max(0.12, Math.sin(Math.PI * t ** 0.8))) / 2; L.push([q[0] - ((b[1] - a[1]) / l) * h, q[1] + ((b[0] - a[0]) / l) * h]); R.unshift([q[0] + ((b[1] - a[1]) / l) * h, q[1] - ((b[0] - a[0]) / l) * h]); } return fillShape([...L, ...R]); };
export function hand(s) {
  const dir = (n) => new THREE.Vector3(s * (D[0] * n[0] + N[0] * n[2]), -(D[1] * n[0] + N[1] * n[2]), n[1]).normalize();
  place(HAND, (p) => V(toW(p, s)), dir, { name: 'palm', mat: M.skin, line: 1.05, mirror: s > 0 });
  const hit = (p, d) => { const q = cast(p, d); return { p: toW(q, s), n: dir(grad(handF, ...q)) }; };
  const put = (shapes, at, mat, off = 0.16, L = 2) => decal(shapes, at, { name: 'finger', mat, off, L });
  const back = (x, y) => hit([x, y, 30], [0, 0, -1]), palm = (x, y) => hit([x, y, -34], [0, 0, 1]);
  // 指節座標：a 沿末節、b 橫向；沿該節自己的手背方向投影
  const seg = (P, i, side, up) => { const A = P[i], B = P[i + 1], u = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), L = u.length(); u.normalize(); const n = new THREE.Vector3(...up).addScaledVector(u, -u.dot(new THREE.Vector3(...up))).normalize(), w = new THREE.Vector3().crossVectors(n, u);
    return (a, b) => { const c = [0, 1, 2].map((k) => A[k] + u.getComponent(k) * a * L + w.getComponent(k) * b + side * n.getComponent(k) * 14); return hit(c, [-side * n.x, -side * n.y, -side * n.z]); }; };
  const nailShape = (r, L, a0) => { const P = []; for (let i = 0; i <= 20; i++) { const t = (i / 20) * Math.PI; P.push([a0 + Math.sin(t) ** 0.72 * 5.6 / L, -Math.cos(t) * r]); } P.push([a0 - 1.6 / L, r * 0.7], [a0 - 2.2 / L, 0], [a0 - 1.6 / L, -r * 0.7]); return P; };
  [[...FG.map((P) => [P, 2, [0, 0, 1]])], [[TH, 2, [0.1, 0.75, 0.66]]]].flat().forEach(([P, i, up], f) => {
    const L = Math.hypot(...[0, 1, 2].map((k) => P[i + 1][k] - P[i][k])), at = seg(P, i, 1, up), sh = nailShape(f === 4 ? 2.65 : f === 3 ? 1.80 : 2.20, L, 1 - 2.6 / L);
    const scaled = (a, b) => at(a / 10, b), S = sh.map(([a, b]) => [a * 10, b]); put([fillShape(S)], scaled, nail, 0.14, 1.2);
    const rim = [...S, S[0]].map(([a, b]) => [(a / 10) * L, b]); put([strokeShape(rim.slice(0, -1), 0.24, true)], (a, b) => at(a / L, b), nailRim, 0.22, 1.4);
    if (f < 4) { const j = seg(P, 1, 1, up), l1 = Math.hypot(...[0, 1, 2].map((k) => P[2][k] - P[1][k])); put([lens([[0.25, -2.1], [1.0, 0], [0.25, 2.1]], 0.50)], (a, b) => j(a / l1, b), M.ink, 0.18); }
  });
  // 手背：精巧簡潔的指縫短線（不砍進手背中央）；掌側：腕橫紋、虎口線、掌紋與淡陰影
  for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) { const y = (knuckle[a][1] + knuckle[b][1]) / 2, x = Math.min(knuckle[a][0], knuckle[b][0]); put([lens([[x + 7.5, y * 1.03], [x + 0.6, y], [x - 5.5 - 1.8 * (a === 1), y * 0.96]], 0.85)], back, M.ink); put([lens([[x + 7.5, y * 1.03], [x + 3.6, y], [x - 0.6, y * 0.99]], 0.80)], palm, M.ink); }
  put([fillShape(paths('M15 -2.5 C24 5 37 9 52 10 C57 4 57 -9 50 -15 C38 -14 26 -10 15 -2.5Z')[0])], palm, M.skinShade, 0.13, 1.8);
  put([lens([[57, 16.8], [44.5, 11.2], [31, 4.7], [16, 2.5]], 0.85), lens([[57, 14.3], [51, 4.3], [48.5, -7.5], [51, -15]], 0.72), lens([[-2.0, -7.2], [0.6, 0], [-1.5, 7.0]], 0.65)], palm, M.ink, 0.22);
}
