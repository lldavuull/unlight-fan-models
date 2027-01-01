// 頭髮：髮套（頭頂到後腦）、瀏海、鬢髮、髮片（馬尾、長髮、呆毛都用這個）。
import { colors as K, hair as H, styles } from './shape.js';
import { D2R, THREE, V, catmull, cel, clamp, flat, mix, pchip, smooth, spow, surf, table, vertexColor } from './lib.js';
import { decal, outline, cut } from './shape2d.js';
import { rows, skinAt, under } from './skin.js';
const ink = flat(K.ink, 2), tooth = (x) => 0.5 + 0.5 * Math.sin(2 * Math.PI * x + 0.55 * Math.sin(2 * Math.PI * x));

// ---------- 髮套 ----------
const [cw, cf, cb] = table(H.cap.rows), [pf, pb] = H.cap.power, hemF = pchip(H.cap.hem.map((r) => r[0]), H.cap.hem.map((r) => r[1])), top = H.cap.rows[0][0];
/** 角度（0＝正前、90＝畫面右、180＝正後）、高度、往外推 -> 髮套表面 */
export const capAt = (deg, y, off = 0) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a), p = c > 0 ? pf : pb, w = cw(y), zc = (cf(y) + cb(y)) / 2, r = (cf(y) - cb(y)) / 2; return [(w + off) * spow(s, 2 / p), y, zc + (r + off) * spow(c, 2 / p)]; };
/** 正面看到的 (x, y) -> 髮套正面。x、y 保持不變，只往前推：圖上描到哪裡就在哪裡 */
export const onFront = (x, y, off = 0) => { y = Math.max(y, top + 2); const w = cw(y), zc = (cf(y) + cb(y)) / 2, r = (cf(y) - cb(y)) / 2, t = clamp(Math.abs(x) / w, 0, 0.995), z = r * (1 - t ** pf) ** (1 / pf), nx = t ** (pf - 1) / w, nz = (z / r) ** (pf - 1) / r; return [x, y, zc + z + off * Math.min(3, Math.hypot(nx, nz) / nz)]; };
/** 繞著前後軸定位：角度 deg（0＝頭頂、±90＝兩耳上方）、前後 z -> [x, y, z, 法線]。和 kit.py band 量髮帶用的是同一套座標，量到的數字可以直接填 */
const over = (deg, z, yc = -40) => {
  const a = deg * D2R, sx = Math.sin(a), sy = Math.cos(a), g = (x, y, q) => { const c = (cf(y) + cb(y)) / 2, r = (cf(y) - cb(y)) / 2, p = q > c ? pf : pb; return Math.abs(x / cw(y)) ** p + Math.abs((q - c) / r) ** p; }, inside = (r) => yc - r * sy >= top && g(r * sx, yc - r * sy, z) < 1;
  if (!inside(0.01)) return null; let lo = 0.01, hi = 400; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; inside(m) ? (lo = m) : (hi = m); }
  const x = lo * sx, y = yc - lo * sy, e = 0.2, n = [g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, Math.max(top, y - e), z), g(x, y, z + e) - g(x, y, z - e)], l = Math.hypot(...n) || 1; return [x, y, z, ...n.map((v) => v / l)];
};
/** 髮帶用：角度、前後 z、往外推 -> 髮套表面的點 */
export const overAt = (deg, z, off = 0) => { const p = over(deg, z); if (!p) throw new Error(`overAt：角度 ${deg}、z ${z} 不在髮套上`); return [p[0] + p[3] * off, p[1] + p[4] * off, p[2] + p[5] * off]; };
export const capGrid = (A, Z) => Z.map((z) => A.map((deg) => (over(deg, z) ?? [0, 0, 0, 0, 0, 0]).map((v) => +v.toFixed(3))));
const wrap = (d) => Math.abs((((d + 180) % 360) + 360) % 360 - 180), hemOf = (F, J = []) => (d) => { const a = wrap(d), e = ((d + 540) % 360) - 180; return F(a) + (H.cap.jag?.[1] ?? 0) * (tooth(a / (H.cap.jag?.[0] ?? 20) + 0.2) - 0.5) * smooth(60, 100, a) + J.reduce((q, [c, t, w]) => { const x = ((e - c) / w) * (c < 0 ? -1 : 1); return q + t * (x < 0 ? Math.max(0, 1 + x) ** 1.4 : Math.max(0, 1 - x / 0.34)); }, 0); }; // J：前緣零星的小尖 [角度, 長, 寬]
const fall = (v) => v ** 1.7, capG = (hem) => (off) => (u, v) => { const d = u * 360; return capAt(d, mix(top, hem(d), fall(v)), off); }; // 頭頂附近分得比較密，才會圓
// ---------- 瀏海：左緣、右緣各描一串點（髮根 → 髮尖），中間自動鋪滿 ----------
/** 折線 -> 依長度均勻走的平滑曲線 */
const along = (pts) => { const c = catmull(pts), n = 60, L = [0]; let a = c(0); for (let i = 1; i <= n; i++) { const b = c(i / n); L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); a = b; } return (t) => { const d = clamp(t, 0, 1) * L[n]; let i = 1; while (i < n && L[i] < d) i++; return c((i - 1 + (d - L[i - 1]) / (L[i] - L[i - 1] || 1)) / n); }; };
export const CHAINS = []; // 會飄的髮束：中線點列，骨架用。三種型態一次登記完，網格等切到那個型態才建
const RIB = [[0, 0.3], [0.1, 0.48], [0.28, 0.82], [0.5, 1], [0.74, 0.78], [0.88, 0.43], [0.95, 0.19], [1, 0.02]];
const stripe = (dark, a = 0.2, b = 0.6) => (u, v) => { if (!dark) return 0.3; const d = dark > 0 ? 1 - u : u; return clamp(5 * (d - Math.abs(dark) * smooth(a, b, v) * (1 - 0.35 * smooth(0.85, 1, v))), -1, 0.3); };
/** 只給髮根 [繞頭角度, 高度] 和髮尾時，中間自動彎成一條弧：a＝離開頭皮的方向、b＝髮尾的方向 */
const path = (L) => { if (L.p) return L.p; const A = capAt(L.root[0], L.root[1], -5), B = L.tip, len = Math.hypot(...A.map((v, k) => v - B[k])), unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, a = unit(L.a), b = unit(L.b), P = [A, A.map((v, k) => v + a[k] * len * 0.42), B.map((v, k) => v - b[k] * len * 0.36), B]; return Array.from({ length: 7 }, (_, i) => { const t = i / 6, w = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]; return [...[0, 1, 2].map((k) => w.reduce((q, c, j) => q + c * P[j][k], 0)), mix(L.th[0], L.th[1], t)]; }); };
/** 髮束上的影子：貼上去的尖長楔形。座標 [橫向 −1…1, 沿髮束 0…1]；m＝影子靠哪一邊，輪流換花樣。ink 深的、dim 淺的、line 細線。火焰髮用 INKS，垂下來的長髮用 LOCKS */
const INKS = [
  (m) => ({ ink: [[[0.99 * m, 0], [0.34 * m, 0], [0.42 * m, 0.16], [0.62 * m, 0.36], [0.99 * m, 0.62, 1]], [[-0.12 * m, 0.2, 1], [0.08 * m, 0.34], [0.06 * m, 0.5], [-0.14 * m, 0.72, 1], [-0.22 * m, 0.48], [-0.22 * m, 0.34]]], dim: [[[0.99 * m, 0], [0.16 * m, 0], [0.3 * m, 0.24], [0.56 * m, 0.48], [0.99 * m, 0.78, 1]]] }),
  (m) => ({ ink: [[[0.99 * m, 0.02], [0.5 * m, 0.02], [0.3 * m, 0.14, 1], [0.58 * m, 0.24], [0.74 * m, 0.44], [0.99 * m, 0.7, 1]], [[-0.99 * m, 0.36, 1], [-0.66 * m, 0.52], [-0.72 * m, 0.7], [-0.99 * m, 0.86, 1]]], dim: [[[-0.99 * m, 0.24, 1], [-0.5 * m, 0.5], [-0.6 * m, 0.74], [-0.99 * m, 0.94, 1]]] }),
  (m) => ({ ink: [[[0.99 * m, 0], [0.1 * m, 0], [0.2 * m, 0.12], [0.02 * m, 0.34, 1], [0.34 * m, 0.22], [0.52 * m, 0.34], [0.99 * m, 0.52, 1]], [[0.3 * m, 0.46, 1], [0.44 * m, 0.58], [0.34 * m, 0.82, 1], [0.24 * m, 0.62]]], dim: [[[0.99 * m, 0.3], [0.5 * m, 0.34], [0.64 * m, 0.56], [0.99 * m, 0.76, 1]]] }),
];
const LOCKS = [
  (m) => [[[[0.1 * m, 0.13, 1], [0.44 * m, 0.25], [0.64 * m, 0.38], [0.52 * m, 0.57, 1], [0.38 * m, 0.45], [0.24 * m, 0.66, 1], [0.08 * m, 0.43], [-0.02 * m, 0.27]], [[0.97 * m, 0.52, 1], [0.72 * m, 0.66], [0.62 * m, 0.8], [0.78 * m, 0.95, 1], [0.97 * m, 0.93]]], [[[-0.5 * m, 0.16], [-0.46 * m, 0.36], [-0.54 * m, 0.58]], [[-0.2 * m, 0.6], [-0.14 * m, 0.74], [-0.2 * m, 0.9]]]],
  (m) => [[[[0.97 * m, 0.1, 1], [0.68 * m, 0.2], [0.5 * m, 0.36], [0.68 * m, 0.56, 1], [0.78 * m, 0.45], [0.97 * m, 0.64, 1]], [[-0.32 * m, 0.44, 1], [-0.1 * m, 0.58], [-0.18 * m, 0.84, 1], [-0.36 * m, 0.64]]], [[[0.1 * m, 0.12], [0.02 * m, 0.3], [0.1 * m, 0.5]], [[0.46 * m, 0.62], [0.4 * m, 0.78], [0.5 * m, 0.92]]]],
  (m) => [[[[-0.44 * m, 0.1, 1], [-0.18 * m, 0.22], [-0.04 * m, 0.4], [-0.22 * m, 0.64, 1], [-0.34 * m, 0.46], [-0.58 * m, 0.58, 1], [-0.62 * m, 0.33]], [[0.97 * m, 0.6, 1], [0.64 * m, 0.74], [0.7 * m, 0.92, 1], [0.97 * m, 0.96]]], [[[0.4 * m, 0.14], [0.46 * m, 0.34], [0.38 * m, 0.54]], [[-0.66 * m, 0.66], [-0.56 * m, 0.8], [-0.62 * m, 0.92]]]],
];
/** 同一個形狀縮小，放進淺影中間當深影 */
const shrink = (P) => { const c = [0, 1].map((k) => P.reduce((a, p) => a + p[k], 0) / P.length); return P.map(([x, y, e]) => [c[0] + (x - c[0]) * 0.42, c[1] + (y - c[1]) * 0.74, e]); };
const mats = {}, INK2 = vertexColor(2);
/** 一束頭髮的影子合成一個零件。平面座標：橫向＝繞著截面的角度（邊緣彎得急，用角度分才不會被穿過）、縱向＝長度；背面那組往後挪 2000，淺影再挪 6000、細線再挪 12000 */
const ink2 = (L, i, S, C) => { const W = L.w, fire = L.inkSide !== undefined, len = L.p.reduce((a, q, k) => (k ? a + Math.hypot(q[0] - L.p[k - 1][0], q[1] - L.p[k - 1][1], q[2] - L.p[k - 1][2]) : 0), 0), rgb = (c) => c.map((v) => v / 255), tone = [C.hairDeep ?? K.ink, C.hair[1], K.ink].map(rgb);
  const vary = 0.84 + 0.3 * ((i * 0.618) % 1), [wedge, lines] = fire ? [] : LOCKS[i % LOCKS.length](i % 2 ? 1 : -1).map((G) => G.map((q) => q.map(([x, y, e]) => [x, y > 0.5 ? 1 - (1 - y) * vary : y * vary, e]))), { ink: A, dim: B } = fire ? INKS[i % INKS.length](L.inkSide) : C.noInk ? { ink: [], dim: wedge } : { ink: wedge.map(shrink), dim: wedge }, kind = (b) => Math.floor((b + 50) / 6000);
  const where = (b) => { const q = b - 6000 * kind(b), back = q > 1900; return [clamp((q - (back ? 2000 : 0)) / len, 0.002, 0.995), back]; };
  const at = (a, b) => { const [v, back] = where(b), u0 = (1 - clamp(a / W, -0.97, 0.97)) / 4, u = back ? 1 - u0 : u0, q = (x, y) => V(S(x, y)), n = q(u + 0.004, v).sub(q(u - 0.004, v)).cross(q(u, Math.min(0.999, v + 0.004)).sub(q(u, v - 0.002))).normalize(), c = q(0.5 * (back ? 1.5 : 0.5), v), o = q(back ? 0.25 : 0.75, v); if (n.dot(c.sub(o)) < 0) n.negate(); return { p: S(u, v), n }; };
  const put = (P, y) => P.map(([a, b]) => [(Math.asin(clamp(a / W, -1, 1)) / Math.PI) * 2 * W, clamp(b, 0, len) + y]), shapes = [[A, 0], [B, 6000]].flatMap(([G, z]) => (fire ? [0, 2000] : [0]).flatMap((y) => G.map((q) => put(outline({ area: q.map(([a, b, c]) => [a * W, b * len, c]) }), y + z)))).concat((lines ?? []).map((q) => put(outline({ stroke: q.map(([a, b], k) => [a * W, b * len, k === 1 ? 1.1 : 0.15]) }), 12000)));
  return decal(shapes, at, { name: 'hairink', mat: INK2, off: (a, b) => [0.9, 0.45, 0.7][kind(b)], L: 6, color: (a, b) => tone[kind(b)], uv: (a, b) => [0.5, 1 - where(b)[0]] }); }; // uv 的縱向＝在髮束上的位置，飄動時才會跟著同一節骨頭走
/** 髮色不看光線：亮暗由程式沿著髮流寫死，交界才會是一道道尖長的影子 */
const matOf = (form) => mats[form] ??= (() => { const C = styles[form].colors, inner = flat(C.hairInner); inner.polygonOffset = false;
  return { hairMat: cel(C.hair[0], C.hair[1], K.ink, { t1: 0, t2: C.noInk ? -3 : -0.62, noLight: true, grad: C.hairEnd ? [C.hairEnd[0], C.hairEnd[1], ...C.hairFade] : undefined }), inner }; })();
/** 一種型態的整頭頭髮。draw＝false 只登記骨鏈 */
export function buildHair(form, draw = true) {
const T = styles[form], id0 = form, hem = hemOf(T.hem ? pchip(T.hem.map((r) => r[0]), T.hem.map((r) => r[1])) : hemF, T.frontJag), capS = capG(hem), { hairMat, inner } = matOf(form);
if (draw) surf({ name: 'hair_cap', mat: hairMat, nu: T.capDark ? 240 : 320, nv: T.capDark ? 36 : 72, closed: true, thick: 2.6, line: 1.4, S: capS(0), bias: (u, v) => { if (T.capDark) { const d = u * 360, y = mix(top, hem(d), fall(v)), q = hem(d) - y; return clamp(0.06 * (9 + 15 * tooth(d / 17) * tooth(d / 7.3 + 0.4) - q), -0.3 - 0.6 * tooth(d / 19 + 0.15 * Math.sin(9 * v)) ** 2, 0.3); } const a = wrap(u * 360), n = H.cap.flow ?? 22, len = (0.1 + 0.34 * tooth(a / n + 0.3) + 0.16 * tooth(a / (n * 0.43) + 0.1)) * smooth(38, 72, a) * (T.shade ?? 1); return clamp(3 * (1 - fall(v) - len), -1, 0.3); } });
if (draw) surf({ name: 'hair_inner', mat: inner, nu: 320, nv: 32, closed: true, line: 0, S: capS(-2.9) });

// ---------- 鬢髮：直接填立體座標 [y, 前緣x, 前緣z, 後緣x, 後緣z, 鼓起] ----------
(T.side ?? []).forEach((L, i) => { const f = table(L.rows), y0 = L.rows[0][0], y1 = L.rows.at(-1)[0];
  for (const s of L.only ? [L.only] : [1, -1]) { const S = (u, v) => { const y = mix(y0, y1, v), [xf, zf, xb, zb, h] = f.map((q) => q(y)), dx = xb - xf, dz = zb - zf, l = Math.hypot(dx, dz) || 1, q = h * 4 * u * (1 - u); return [s * (xf + dx * u - (dz / l) * q), y, zf + dz * u + (dx / l) * q]; };
    const mesh = draw && surf({ name: 'bang', mat: hairMat, nu: 14, nv: 60, thick: 3, thickV: (v) => 1 - 0.97 * smooth(0.62, 1, v), line: 1.35, lineV: (v) => smooth(0.05, 0.25, v), S, bias: stripe(L.dark, 0.1, 0.4) });
    if (draw) mesh.userData.chain = `${id0}_side${i + 1}${s > 0 ? 'L' : 'R'}`; else CHAINS.push({ form, name: `${id0}_side${i + 1}${s > 0 ? 'L' : 'R'}`, kind: 'side', C: Array.from({ length: 30 }, (_, k) => S(0.5, k / 29)) }); } });

// ---------- 髮片：中線 [x, y, z, 朝向角度]（0＝正前、90＝外側、180＝正後）、半寬 w ----------
(T.strands ?? []).forEach((L0, i) => { const L = { ...L0, p: path(L0) }, n = L.p.length - 1, wf = pchip((L.shape ?? RIB).map((q) => q[0]), (L.shape ?? RIB).map((q) => q[1])), c = catmull(L.p.map((q, k) => [...q, L.w * wf(k / n)])), seed = i * 0.37;
  const S = (s, e) => (u, v) => { const q = c(v), a = c(Math.min(1, v + 1e-3)), b = c(Math.max(0, v - 1e-3)), t = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(), th = q[3] * D2R, e0 = L.tilt ?? 0, R = new THREE.Vector3(Math.sin(th) * (1 - e0), e0, Math.cos(th) * (1 - e0)).normalize(); R.addScaledVector(t, -R.dot(t)).normalize();
    const w = Math.max(0.3, q[4]), N = new THREE.Vector3().crossVectors(t, R), f = u * 2 * Math.PI, x = (w + (e ? 0.2 : 0)) * Math.cos(f), y = ((L.thick ?? 0.24) * w + 0.4 * (1 - v) + e) * Math.sin(f); return [s * (q[0] + N.x * x + R.x * y), q[1] + N.y * x + R.y * y, q[2] + N.z * x + R.z * y]; };
  const fire = L.inkSide !== undefined, pair = fire ? L.both === true : L.both !== false;
  for (const s of pair ? [1, -1] : [1]) { const id = `${id0}_strand${i + 1}${!pair ? '' : s > 0 ? 'L' : 'R'}`, mesh = draw && surf({ name: 'tail', mat: hairMat, nu: fire ? 20 : 24, nv: fire ? 56 : 80, closed: true, line: 1.4, lineV: (v) => mix(0.25, 1, smooth(0, 0.1, 1 - v)) * (fire ? smooth(0, 0.1, v) : smooth(0.06, 0.24, v)), S: S(s, 0), bias: 0.3 });
    if (draw) mesh.userData.chain = id; if (draw) ink2(L, i, S(s, 0), T.colors).userData.chain = id; if (draw && !fire && L.inner !== false) surf({ name: 'tail_inner', mat: inner, nu: 12, nv: 80, line: 0, S: (u, v) => S(s, 0.45)(mix(0.49, 1.01, u), Math.min(v, 0.999)) }).userData.chain = id; // 內面整片深色
    if (!draw) CHAINS.push({ form, name: id, kind: 'tail', hang: !fire, C: Array.from({ length: 40 }, (_, k) => { const q = c(k / 39); return [s * q[0], q[1], q[2]]; }) }); } });
}
/** 瀏海。shape.js 填的是左分（開口在畫面左），m＝-1 時左右鏡射成右分。官方圖兩邊都有，見 forms.js */
const neg = (P) => P.map(([x, ...r]) => [-x, ...r]), turn = (q) => { const k = q.area ? 'area' : 'stroke'; return { ...q, [k]: q.on === undefined ? neg(q[k]) : q[k].map(([u, ...r]) => [1 - u, ...r]) }; };
const mirrored = (T) => ({ ...T, fringe: T.fringe.map((L) => ({ ...L, l: neg(L.r), r: neg(L.l), dark: -L.dark, curl: L.curl && [-L.curl[0], ...L.curl.slice(1)], flip: true })), wedges: T.wedges?.map(turn), lines: T.lines?.map(turn) });
export function buildFringe(form, m = 1, draw = true) {
const T = m < 0 ? mirrored(styles[form]) : styles[form], id0 = form + (m < 0 ? 'R' : 'L'), { hairMat } = matOf(form), shadow = [], SP = [], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
T.fringe.forEach((L, i) => { // curl＝[左右, 前後, 從哪裡開始]：先貼著髮套鋪，髮尾再往臉收
  const l = along(L.l), r = along(L.r), lift = L.lift ?? 3, [cx, cz, c0 = 0.4] = L.curl ?? [0, 0], off = (u, v) => mix(-2.4, lift, smooth(0, 0.35, v)) + 2.6 * (1 - (2 * u - 1) ** 2) * smooth(0, 0.35, v) * (1 - smooth(0.65, 1, v)) - 1.6 * smooth(0.6, 1, v), at = (u, v) => { const a = l(v), b = r(v); return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; };
  const pos = (u, v) => { const p = onFront(...at(u, v), off(u, v)), k = smooth(c0, 1.15, v) / smooth(c0, 1.15, 1); return [p[0] + cx * k, p[1], p[2] + cz * k]; }; SP.push({ at, pos });
  const mesh = draw && surf({ name: 'bang', mat: hairMat, nu: 14, nv: 56, thick: 3.2, thickV: (v) => 1 - 0.97 * smooth(0.6, 1, v), line: 1.35, lineV: (v) => smooth(0.08, 0.3, v), S: pos, bias: stripe(L.dark) });
  const e = Array.from({ length: 30 }, (_, k) => k / 29); const half = (side, v) => { const [x, y] = pos(side, v); if (!L.cast) return [x, y]; const k = smooth(...L.cast, y), c = pos(L.flip ? (side ? 0.28 : 0.04) : side ? 0.96 : 0.72, v); return [mix(x, c[0], k), y]; }, far = L.cast ? e.filter((v) => at(0, v)[1] < L.cast[1]) : e; shadow.push([...far.map((v) => half(0, v)), ...far.slice().reverse().map((v) => half(1, v))].map(([x, y]) => [x + 1.4, y + 3.4])); // cast：影子在這兩個高度之間收尖
  if (draw) mesh.userData.chain = `${id0}_bang${i + 1}`; else CHAINS.push({ form, name: `${id0}_bang${i + 1}`, kind: 'bang', C: e.map((v) => pos(0.5, v)) });
});
if (!draw) return SP;
/** 貼在瀏海上的影子、髮絲，飄動時跟著那一束走。點填正面看到的 [x, y]；或寫 on＝第幾束（0 起算），點改填 [橫向 0～1, 沿髮束 0～1] */
const stick = (s, o) => { const P = s.area ?? s.stroke, find = (i, x, y) => { let b = [1e9]; for (let k = 0; k <= 80; k++) { const v = k / 80, p = SP[i].at(0, v), q = SP[i].at(1, v), u = clamp((x - p[0]) / (q[0] - p[0] || 1), 0, 1), d = Math.hypot(mix(p[0], q[0], u) - x, mix(p[1], q[1], u) - y); if (d < b[0]) b = [d, u, v]; } return b; };
  const i = s.on ?? SP.map((_, k) => [find(k, ...P[P.length >> 1])[0], k]).reduce((a, b) => (b[0] < a[0] + 1.5 ? b : a))[1], S = SP[i].pos, wide = (v) => Math.max(1, dist(S(0, v), S(1, v))), len = Array.from({ length: 24 }, (_, k) => dist(S(0.5, k / 24), S(0.5, (k + 1) / 24))).reduce((a, b) => a + b); // 攤平成真實的寬和長再畫，側面看線才不會被拉寬
  const Q = P.map(([a, b, ...r]) => { const [u, v] = s.on === undefined ? find(i, a, b).slice(1) : [a, b]; return [(u - 0.5) * wide(v), v * len, ...r]; }), q = (u, v) => V(S(clamp(u, 0, 1), clamp(v, 0, 1)));
  const g = decal([outline(s.area ? { area: Q } : { stroke: Q })], (a, b) => { const v = clamp(b / len, 0.002, 0.998), u = clamp(a / wide(v) + 0.5, 0.01, 0.99), p = S(u, v), n = q(u + 0.01, v).sub(q(u - 0.01, v)).cross(q(u, v + 0.01).sub(q(u, v - 0.01))).normalize(); if (n.x * p[0] + n.z * p[2] < 0) n.negate(); return { p, n }; }, { L: 2, uv: (_, b) => [0.5, 1 - b / len], ...o }); if (g) g.userData.chain = `${id0}_bang${i + 1}`; };
if (T.shadow !== false) { const Y = Array.from({ length: 30 }, (_, i) => mix(-98, 60, i / 29)), face = [...Y.map((y) => [-rows.W(y) + 1.5, y]), ...Y.reverse().map((y) => [rows.W(y) - 1.5, y])]; decal(shadow.flatMap((s) => cut(s, face)), skinAt, { name: 'hairshadow', mat: flat(T.colors.skinShade ?? K.skin[1], 0.4), off: under, L: 2.2, union: true }); } // 瀏海落在額頭上的影子
if (T.wedges) { const mat = flat(T.colors.hair[1], 2); for (const s of T.wedges) stick(s, { name: 'hairink', mat, off: 0.6 }); }
for (const s of T.lines ?? []) stick(s, { name: 'ink', mat: ink, off: 0.7 });
return SP;
}
for (const f in styles) { if (styles[f].fringe.length) for (const m of [1, -1]) buildFringe(f, m, false); buildHair(f, false); }
