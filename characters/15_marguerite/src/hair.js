// 頭髮：圓頂髮套＋瀏海＋臉旁長髮＋側面與後面的髮片。髮片之間留的縫會露出黑色內裏，就是原畫裡的大塊黑影。
import { colors as K, hair as H } from './shape.js';
import { D2R, THREE, catmull, cel, clamp, flat, mix, pchip, smooth, spow, surf, table } from './lib.js';
import { cut, sheet } from './shape2d.js';
import { rows, skinAt } from './skin.js';

const g = K.hairEnd ? [K.hairEnd[0], K.hairEnd[1], ...K.hairFade] : undefined;
/** 髮色不看光線：亮暗由程式沿著髮流寫死，交界才會是一道道尖長的影子 */
export const hairMat = cel(K.hair[0], K.hair[1], K.ink, { t1: 0, t2: -0.8, noLight: true, grad: g });
const inner = flat(K.hairInner); inner.polygonOffset = false;
const ink = flat(K.ink, 2);

// ---------- 髮套 ----------
const [cw, cf, cb] = table(H.cap.rows), [pf, pb] = H.cap.power, hemF = pchip(H.cap.hem.map((r) => r[0]), H.cap.hem.map((r) => r[1])), top = H.cap.rows[0][0];
/** 角度（0＝正前、90＝畫面右、180＝正後）、高度、往外推 -> 髮套表面 */
export const capAt = (deg, y, off = 0) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a), p = c > 0 ? pf : pb, w = cw(y), zc = (cf(y) + cb(y)) / 2, r = (cf(y) - cb(y)) / 2; return [(w + off) * spow(s, 2 / p), y, zc + (r + off) * spow(c, 2 / p)]; };
/** 正面看到的 (x, y) -> 髮套正面：x、y 不變，只往前推 */
export const onFront = (x, y, off = 0) => { y = Math.max(y, top + 2); const w = cw(y), zc = (cf(y) + cb(y)) / 2, r = (cf(y) - cb(y)) / 2, t = clamp(Math.abs(x) / w, 0, 0.995), z = r * (1 - t ** pf) ** (1 / pf), nx = t ** (pf - 1) / w, nz = (z / r) ** (pf - 1) / r; return [x, y, zc + z + off * Math.min(3, Math.hypot(nx, nz) / nz)]; };
const wrap = (d) => Math.abs((((d + 180) % 360) + 360) % 360 - 180);
const fall = (v) => v ** 1.7; // 頭頂附近分得比較密，才會圓
surf({ name: 'hair_cap', mat: hairMat, nu: 100, nv: 34, closed: true, thick: 2.2, thickV: (v) => mix(1, 0.25, smooth(0.7, 1, v)), line: 1.4, lineV: (v) => (v > 0.985 || v < 0.01 ? 0 : 1), S: (u, v) => { const d = u * 360; return capAt(d, mix(top, hemF(wrap(d)), fall(v))); }, bias: 0.3 });

// 黑色內裏：從耳前繞到腦後的半圈殼，髮片的縫和脖子旁邊看到的都是它
{ const A0 = 65, hem = pchip([65, 84, 110, 145, 180], [60, 72, 68, 56, 54]);
  surf({ name: 'hair_inner', mat: inner, nu: 72, nv: 26, line: 0, ref: [0, -20, 0], S: (u, v) => { const d = mix(A0, 360 - A0, u), w = wrap(d), y = mix(-100, hem(w), v); return capAt(d, y, -5.5 - 5 * smooth(0.5, 1, v) - 12 * (1 - smooth(A0, A0 + 27, w))); } }); } // 靠臉的一端往內收，才不會從臉旁的長髮前面穿出來

// ---------- 髮束共用 ----------
export const CHAINS = []; // 會飄的髮束：中線點列，骨架用
/** 折線 -> 依長度均勻走的平滑曲線；kx：第一個數換算成長度的倍率 */
const along = (pts, kx = 1) => { const c = catmull(pts), n = 60, L = [0]; let a = c(0); for (let i = 1; i <= n; i++) { const b = c(i / n); L.push(L[i - 1] + Math.hypot((b[0] - a[0]) * kx, b[1] - a[1])); a = b; } return (t) => { const d = clamp(t, 0, 1) * L[n]; let i = 1; while (i < n && L[i] < d) i++; return c((i - 1 + (d - L[i - 1]) / (L[i] - L[i - 1] || 1)) / n); }; };
/** 沿著髮束一側的暗面：dark 的絕對值＝佔幾成，正＝右側、負＝左側 */
const stripe = (dark, a = 0.2, b = 0.6) => (u, v) => { if (!dark) return 0.3; const d = dark > 0 ? 1 - u : u; return clamp(5 * (d - Math.abs(dark) * smooth(a, b, v) * (1 - 0.35 * smooth(0.85, 1, v))), -0.3, 0.3); };
/** 登記一束頭髮（骨架要知道全部的髮束），回傳「真的要用時才建面」的函式 */
const lock = (id, kind, o) => { CHAINS.push({ name: id, kind, C: Array.from({ length: 30 }, (_, k) => o.S(0.5, k / 29)) }); return () => { const m = surf({ name: 'bang', mat: hairMat, thick: 3, line: 1.35, ...o }); m.userData.chain = id; return m; }; };

// ---------- 瀏海與臉旁的長髮。兩種型態（forms.js）：m＝1 右分、-1 左分，形狀左右鏡射 ----------
const RIM = (v) => 0.6 * smooth(0.1, 0.3, v) * (1 - smooth(0.5, 0.66, v)) + smooth(0.8, 0.93, v); // 最外側的外緣：上段細線，最寬的地方斷開，髮尖再畫；整條畫滿會像貼上去的一片
const front = (m) => { const out = [], shadow = [], over = [], tag = m > 0 ? '' : '_l', turn = (S) => (m > 0 ? S : (u, v) => { const p = S(u, v); return [-p[0], p[1], p[2]]; });
  // 瀏海：左緣、右緣各描一串點（髮根 → 髮尖），中間自動鋪滿
  H.fringe.forEach((L, i) => {
    const l = along(L.l), r = along(L.r), lift = L.lift ?? 3, off = (u, v) => mix(-2.4, lift, smooth(0, 0.35, v)) + 2.4 * (1 - (2 * u - 1) ** 2) * smooth(0, 0.35, v) * (1 - smooth(0.65, 1, v)) - 1.6 * smooth(0.6, 1, v), at = (u, v) => { const a = l(v), b = r(v); return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; };
    out.push(lock(`bang${i + 1}${tag}`, 'bang', { nu: 12, nv: 46, thickV: (v) => 1 - 0.97 * smooth(0.6, 1, v), lineUV: (u, v) => (u > 0.01 && u < 0.99 ? 1 : !i && u < 0.5 ? RIM(v) : smooth(0.12, 0.34, v)), S: turn((u, v) => onFront(...at(u, v), off(u, v))), bias: i || m > 0 ? stripe(L.dark * m) : stripe(-0.09, 0.4, 0.75) })); // 暗面固定在畫面右側，不跟著鏡射
    over.push((x, y) => { let d = 1e9, h = 0; for (let k = 0; k <= 80; k++) { const v = k / 80, a = l(v), b = r(v), X = b[0] - a[0], Y = b[1] - a[1], u = clamp(((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y || 1), 0, 1), q = Math.hypot(a[0] + X * u - x, a[1] + Y * u - y); if (q < d) { d = q; h = off(u, v); } } return d < 2.5 ? h : 0; }); // 這一束在 (x, y) 離髮套多高
    const e = Array.from({ length: 30 }, (_, k) => k / 29); shadow.push([...e.map((v) => at(0, v)), ...e.reverse().map((v) => at(1, v))].map(([x, y]) => [m * x + 1.4, y + 4]));
  });
  // 瀏海落在額頭上的影子、髮絲線（貼著最上面那一束走，轉頭時才不會飄到輪廓外）
  const Y = Array.from({ length: 30 }, (_, i) => mix(-104, 20, i / 29)), face = [...Y.map((y) => [-rows.W(y) + 1.5, y]), ...Y.reverse().map((y) => [rows.W(y) - 1.5, y])]; out.push(() => sheet(shadow.flatMap((s) => cut(s, face)), skinAt, { name: 'hairshadow', mat: flat(K.skin[1], 0.5), off: 0.16, L: 2 }));
  for (const s of H.lines ?? []) out.push(() => sheet([{ stroke: s.stroke.map(([x, y, w]) => [m * x, y, w]) }], (x, y) => ({ p: onFront(x, y, 0.8 + Math.max(...over.map((f) => f(m * x, y)))), n: new THREE.Vector3(0, 0, 1) }), { name: 'ink', mat: ink, off: 0, L: 3 }));
  // 臉旁的長髮：直接寫立體座標
  (H.side ?? []).forEach((L, i) => { const f = table(L.rows), y0 = L.rows[0][0], y1 = L.rows.at(-1)[0], s = L.only;
    const S = (u, v) => { const y = mix(y0, y1, v), [xf, zf, xr, zr, h] = f.map((q) => q(y)), kb = L.hug ? 1 - smooth(-10, 36, y) : 0, cb = capAt(75.5, y, -1.6), xb = mix(xr, cb[0], kb), zb = mix(zr, cb[2], kb), dx = xb - xf, dz = zb - zf, l = Math.hypot(dx, dz) || 1, q = h * 4 * u * (1 - u); const x = xf + dx * u - (dz / l) * q, k = 1 - smooth(0, 0.24, v), c = onFront(x, y, -3.5); return [s * x, y, mix(zf + dz * u + (dx / l) * q, c[2], k)]; };
    out.push(lock(`side${i + 1}${s > 0 ? 'L' : 'R'}${tag}`, 'side', { nu: 12, nv: 48, thickV: (v) => 1 - 0.97 * smooth(0.62, 1, v), lineUV: (u, v) => (u > 0.01 && u < 0.99 ? 1 : smooth(0.14, 0.28, v)), S: turn(S), bias: stripe(L.dark, 0.1, 0.4) })); });
  return out; };
const plan = { 1: front(1), [-1]: front(-1) }, sets = {}; let part = 0;
export const parted = () => part;
/** 換分線：1 右分、-1 左分。第一次用到才建，回傳新建的零件 */
export function setPart(m) { const fresh = []; if (!sets[m]) fresh.push(...(sets[m] = plan[m].map((f) => f()).filter(Boolean))); for (const k in sets) for (const x of sets[k]) x.visible = +k === m; part = m; return fresh; }

// ---------- 側面與後面的髮片：沿髮套表面走，兩側鏡射 ----------
const panel = (id, L, s) => { const l = along(L.l, 1.95), r = along(L.r, 1.95), lift = L.lift ?? 2, off = (u, v, d, y) => { const h = hemF(wrap(d)); return mix(-2.6, 0.3, smooth(h - 20, h - 5, y)) + (lift - 0.3) * smooth(h - 4, h + 44, y) + 1.8 * (1 - (2 * u - 1) ** 2) * smooth(h, h + 54, y) * (1 - smooth(0.7, 1, v)) - 1.5 * smooth(0.6, 1, v); };
  const S = (u, v) => { const a = l(v), b = r(v), d = mix(a[0], b[0], u), y = mix(a[1], b[1], u), p = capAt(d, y, off(u, v, d, y)); return [s * p[0], p[1], p[2]]; };
  lock(id, 'side', { nu: 10, nv: 46, ref: [0, -10, 0], thickV: (v) => 1 - 0.97 * smooth(0.62, 1, v), lineUV: (u, v) => (u > 0.01 && u < 0.99 ? 1 : smooth(0.36, 0.6, v)), S, bias: stripe(L.dark, 0.4, 0.74) })(); };
(H.panels ?? []).forEach((L, i) => { for (const s of [1, -1]) panel(`lock${i + 1}${s > 0 ? 'L' : 'R'}`, L, s); });

// ---------- 髮絲：中線 [x, y, z, 朝向角度]（0＝正前、90＝外側、180＝正後）、半寬 w ----------
const RIB = [[0, 0.3], [0.1, 0.48], [0.28, 0.82], [0.5, 1], [0.74, 0.78], [0.88, 0.43], [0.95, 0.19], [1, 0.02]];
(H.strands ?? []).forEach((L, i) => { const n = L.p.length - 1, wf = pchip((L.shape ?? RIB).map((q) => q[0]), (L.shape ?? RIB).map((q) => q[1])), c = catmull(L.p.map((q, k) => [...q, L.w * wf(k / n)]));
  const S = (s) => (u, v) => { const q = c(v), a = c(Math.min(1, v + 1e-3)), b = c(Math.max(0, v - 1e-3)), t = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(), th = q[3] * D2R, R = new THREE.Vector3(Math.sin(th), 0, Math.cos(th)); R.addScaledVector(t, -R.dot(t)).normalize();
    const w = Math.max(0.3, q[4]), N = new THREE.Vector3().crossVectors(t, R), f = u * 2 * Math.PI, x = w * Math.cos(f), y = ((L.thick ?? 0.24) * w + 0.4 * (1 - v)) * Math.sin(f); return [s * (q[0] + N.x * x + R.x * y), q[1] + N.y * x + R.y * y, q[2] + N.z * x + R.z * y]; };
  for (const s of L.both === false ? [L.side ?? 1] : [1, -1]) { const id = `strand${i + 1}${L.both === false ? '' : s > 0 ? 'L' : 'R'}`; lock(id, 'tail', { name: 'tail', thick: 0, nu: 14, nv: 60, closed: true, line: 1.2, lineV: (v) => mix(0.25, 1, smooth(0, 0.1, 1 - v)), S: S(s), bias: L.dark ? -0.3 : 0.3 })(); } });
