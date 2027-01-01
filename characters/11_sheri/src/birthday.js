// 生日展示場景（12/25）：第一次按「生日」才建模；全部放在獨立群組，不進 root、不計入 stats。
import { THREE, root, stats, surf, solid, tube, strap, cel, flat, M, T, V, GROUND, D2R, mix, smooth } from './lib.js';
import { skull } from './skull.js';
const PI = Math.PI, TAU = PI * 2, BG = new THREE.Color(52 / 255, 42 / 255, 74 / 255), C = {
  stage: cel([92, 74, 118], [62, 48, 84], [20, 12, 28], { t1: 0.1 }), stage2: cel([58, 44, 76], [40, 29, 54], [14, 8, 20], { t1: 0.1 }), floor: cel([44, 34, 62], [36, 27, 52]),
  drape: cel([92, 48, 124], [54, 27, 78], [16, 8, 24], { t1: 0.3, t2: -0.2 }), black: cel([52, 42, 62], [28, 21, 36], [10, 6, 14], { t1: 0.25 }), purple: cel([128, 72, 164], [88, 44, 120], [16, 8, 24], { t1: 0.1 }),
  back: cel([66, 40, 92], [44, 27, 64], [16, 8, 24], { t1: 0.3, t2: -0.9 }), icing: cel([246, 242, 248], [206, 196, 220], [60, 44, 74], { t1: 0.05, t2: -0.7 }), gold: cel([222, 188, 104], [164, 122, 62], [48, 28, 20], { t1: 0.15 }), tree: cel([66, 104, 88], [38, 66, 62], [12, 18, 24], { t1: 0.3, t2: -0.2 }),
  moon: flat([236, 226, 206]), crater: flat([220, 206, 190]), halo: flat([78, 62, 106]), flame: flat([255, 206, 92]), core: flat([255, 246, 206]), snow: cel([232, 230, 244], [188, 182, 212], [120, 110, 150]),
};
const at = (x, r, z, s = 1, rz = 0) => T(x, GROUND - r, z, s, s, s, rz), turn = (m, ry) => m.multiply(new THREE.Matrix4().makeRotationY(ry));
const put = (g, m, mat, line = 1, o = {}) => solid(g, m, { name: 'bd', mat, line, ...o });
const sheet = (o) => surf({ name: 'bd', line: 1, ...o });
/** 車削：rows = [半徑, row]，axis 在 (x,z) */
const lathe = (x, z, rows, mat, o = {}) => sheet({ nu: o.nu ?? 48, nv: rows.length - 1, closed: true, cap0: 1, cap1: 1, mat, ...o, S: (u, v) => { const f = v * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(f)), k = f - i, r = mix(rows[i][0], rows[i + 1][0], k), a = u * TAU; return [x + r * Math.sin(a), mix(rows[i][1], rows[i + 1][1], k), z + r * Math.cos(a)]; } });
const extr = (sh, d, seg = 6) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: seg });
const poly = (p) => new THREE.Shape(p.map((q) => new THREE.Vector2(q[0], q[1])));

// ---------- 字：扁頭筆的筆畫（筆尖固定斜角，直畫粗、斜畫細），字框 6×10 ----------
const GL = {
  H: [[.8, 10, .8, 0], [5.4, 10, 5.4, 0], [.8, 5.2, 5.4, 5.2]], A: [[3, 10, .3, 0], [3, 10, 5.8, 0], [1.2, 3.2, 4.8, 3.2]], P: [[.8, 10, .8, 0], [.8, 9.6, 4, 9.6, 5.4, 8.3, 5.4, 6.3, 4, 5, .8, 5]],
  Y: [[.3, 10, 3, 5, 3, 0], [5.8, 10, 3, 5]], B: [[.8, 10, .8, 0], [.8, 9.6, 3.8, 9.6, 5, 8.5, 5, 6.7, 3.8, 5.4, .8, 5.4], [3.8, 5.4, 5.5, 4, 5.5, 1.7, 4.1, .4, .8, .4]], I: [[3, 10, 3, 0], [1.7, 9.7, 4.3, 9.7], [1.7, .3, 4.3, .3]],
  R: [[.8, 10, .8, 0], [.8, 9.6, 4, 9.6, 5.4, 8.3, 5.4, 6.4, 4, 5.1, .8, 5.1], [3, 5.1, 5.8, 0]], T: [[.1, 9.6, 5.9, 9.6], [3, 9.6, 3, 0]], D: [[.8, 10, .8, 0], [.8, 9.6, 3.5, 9.6, 5.5, 7.6, 5.5, 2.4, 3.5, .4, .8, .4]],
  S: [[5.3, 8.3, 4, 9.6, 2.1, 9.6, .8, 8.3, .8, 6.7, 2, 5.5, 4.1, 4.6, 5.4, 3.4, 5.4, 1.7, 4.1, .4, 2, .4, .6, 1.7]], E: [[.8, 10, .8, 0], [.8, 9.6, 5.3, 9.6], [.8, 5.2, 4.6, 5.2], [.8, .4, 5.4, .4]],
  1: [[1.3, 8, 3, 9.7, 3, .3], [1.5, .3, 4.5, .3]], 2: [[.8, 8, 2.1, 9.6, 4, 9.6, 5.3, 8.3, 5.3, 6.7, .9, .5], [.9, .4, 5.5, .4]], 5: [[5.2, 9.6, 1, 9.6, 1, 5.6, 3.9, 5.9, 5.4, 4.5, 5.4, 1.8, 4, .4, 2.1, .4, .7, 1.5]], '.': [[3, .3, 3, .9]],
};
const hull = (p) => { p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (q) => { const h = []; for (const c of q) { while (h.length > 1) { const [a, b] = h.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break; h.pop(); } h.push(c); } h.pop(); return h; }; return [...half(p), ...half([...p].reverse())]; };
const NIB = [[.72, .42], [.58, .6], [-.72, -.42], [-.58, -.6]];
function glyph(ch, m, h, depth, mat) { const k = h / 10; 
  for (const s of GL[ch]) for (let i = 0; i + 3 < s.length; i += 2) { const p = []; for (const q of [[s[i], s[i + 1]], [s[i + 2], s[i + 3]]]) for (const n of NIB) p.push([(q[0] - 3 + n[0]) * k, (q[1] - 5 + n[1]) * k]);
    put(extr(poly(hull(p)), depth), m.clone(), mat, 0);} }

// ---------- 三角旗串 ----------
function flags(text, x0, dx, row, sag, z, w, h, mats, half) {
  const X = (i) => x0 + i * dx, R = (x) => row + sag * (1 - (x / half) ** 2);
  tube([-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map((t) => [t * half, R(t * half), z, 2.6, 2.6]), { name: 'bd', mat: C.gold, line: .9, nu: 8 });
  [...text].forEach((ch, i) => { const x = X(i), r = R(x), a = Math.atan2(R(x - 1) - R(x + 1), 2), m = at(x, r, z, 1, a);
    if (ch === ' ') return skull([x, r + 26, z + 8], new THREE.Vector3(0, 0, 1), 50, { mat: M.bone, red: 1 });
    const H = w / 2, sh = [[-H, 2], [H, 2], [H, -h * .72], [5, -h], [-5, -h], [-H, -h * .72]], mt = mats[i % mats.length];
    put(extr(poly(sh), 4), m.clone(), mt); const k = .88; put(extr(poly(sh.map(([a, b]) => [a * k, -h * .46 + (b + h * .46) * k])), 1.6), m.clone().multiply(T(0, 0, 3.4)), C.gold, 0); const k2 = .82; put(extr(poly(sh.map(([a, b]) => [a * k2, -h * .46 + (b + h * .46) * k2])), 1.6), m.clone().multiply(T(0, 0, 4.4)), mt, 0);
    glyph(ch, m.clone().multiply(T(0, -h * .42, 6)), h * .52, 4, C.icing); });
}

function star5(R, r, d) { const p = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? r : R; for (const e of i % 2 ? [0] : [-.05, .05]) p.push([q * Math.cos(a + e), q * Math.sin(a + e)]); } const g = extr(poly(p), d); return g.translate(0, 0, -d / 2); }
function flake(x, r, z, s) { for (let i = 0; i < 6; i++) { const m = at(x, r, z, s, i * PI / 3 + .2); const bar = (px, py, w, h, a) => put(new THREE.BoxGeometry(w, h, 4), m.clone().multiply(T(px, py, 0, 1, 1, 1, a)), C.snow, 0); bar(0, 13, 3.4, 26, 0); bar(4.6, 20, 3, 12, -.9); bar(-4.6, 20, 3, 12, .9); } }
function bat(x, r, z, s, a) { const q = [[0, 6], [3, 13], [6, 6], [14, 9], [30, 20], [52, 16], [44, 6], [40, -6], [31, -1], [23, -9], [14, -3], [5, -14]], p = [...q, ...q.slice(1).reverse().map(([a, b]) => [-a, b])]; put(extr(poly(p), 3), at(x, r, z, s, a), M.ink, 0); }

// ---------- 蛋糕與桌 ----------
function drip(x, z, r, top, side, seed, mat = C.icing) { // 糖霜：頂面＋往下流的不規則邊
  const len = (u) => { const a = u * 13, i = Math.floor(a), k = a - Math.floor(a), L = [.55, .95, .4, .75, 1, .5, .85, .6, .35, .9, .5, 1, .45][(i + seed + 13) % 13]; return side * (.22 + .78 * L * Math.max(0, Math.sin(k * PI)) ** .6); };
  sheet({ nu: 156, nv: 12, closed: true, mat, ref: [x, top + 30, z], S: (u, v) => { const a = u * TAU, t = v * 12, L = len(u); let q, w; if (t < 2) { q = mix(.02, r - 6, t / 2); w = top - 7; } else if (t < 6) { const b = (t - 2) / 4 * PI / 2; q = r - 6 + 12 * Math.sin(b); w = top - 7 + 7 * (1 - Math.cos(b)); } else { const b = (t - 6) / 6; q = r + 6 - 5 * b ** 5; w = top + L * b; } return [x + q * Math.sin(a), w, z + q * Math.cos(a)]; } });
}
function candle(x, r, z, h, mat) { lathe(x, z, [[4.6, r - h], [4.6, r]], mat, { nu: 14, line: .9 }); for (let i = 0; i < 3; i++) put(new THREE.TorusGeometry(4.7, 1, 6, 14), at(x, r - h * (.25 + i * .25), z).multiply(new THREE.Matrix4().makeRotationX(PI / 2 + .3)), C.icing, 0);
  put(new THREE.CylinderGeometry(.9, .9, 7, 6), at(x, r - h - 3, z), M.ink, 0); const fl = (s, mt, y, dz) => lathe(x, z + dz, [[.5, y - 17 * s], [2.4 * s, y - 11 * s], [4.6 * s, y - 5 * s], [4 * s, y - 1 * s], [1.2 * s, y + 1.5 * s]], mt, { nu: 12, line: s > .9 ? .8 : 0 }); fl(1.15, C.flame, r - h - 5, 0); fl(.6, C.core, r - h - 5, 3.6); }
function cake(x, z) {
  const top = 1150, R = 118;
  lathe(x, z, [[20, 1290], [13, 1330], [22, 1352], [12, 1376], [12, 1420], [26, 1446], [62, 1476], [72, 1497]], C.black);
  lathe(x, z, [[R - 4, top - 5], [R, top - 2], [R, top + 3]], C.black, { nu: 72 });
  const cloth = (len, wave, mat, off, sc) => sheet({ nu: 192, nv: 14, closed: true, mat, thick: 0, S: (u, v) => { const a = u * TAU, d = smooth(0, 1, v), f = Math.cos(a * 12), q = R + 2 + off + d * (5 + wave * f), e = sc * Math.abs(Math.sin(a * 24)); return [x + q * Math.sin(a), top - 1 + v * (len + e), z + q * Math.cos(a)]; } });
  cloth(128, 8, C.icing, -3, 13); cloth(112, 8, C.black, 2.5, 9); 
  const ring = (row, q, mat, n, s) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; put(new THREE.SphereGeometry(s, 10, 8), at(x + q * Math.sin(a), row, z + q * Math.cos(a)), mat, .8, { smooth: 1 }); } };
  // 盤、兩層蛋糕
  lathe(x, z, [[112, top - 14], [116, top - 11], [106, top - 7], [40, top - 5]], M.metal, { nu: 64 });
  lathe(x, z, [[96, top - 100], [96, top - 14]], C.purple, { nu: 64 }); drip(x, z, 96, top - 100, 46, 0); ring(top - 19, 99, C.icing, 34, 8);
  lathe(x, z, [[63, top - 172], [63, top - 104]], C.black, { nu: 56 }); drip(x, z, 63, top - 172, 36, 5); ring(top - 111, 67, C.purple, 26, 7);
  for (const a of [-52, 0, 52]) { const s = Math.sin(a * D2R), c = Math.cos(a * D2R); skull([x + 98 * s, top - 45, z + 98 * c], new THREE.Vector3(s, 0, c), 34, { mat: M.bone, red: a === 0 }); }
  for (let i = 0; i < 6; i++) { const a = (i * 60 + 30) * D2R, b = [58, 100, 145, -145, -100, -58][i] * D2R; put(new THREE.SphereGeometry(6.5, 14, 10), at(x + 82 * Math.sin(a), top - 113, z + 82 * Math.cos(a)), M.red, .9, { smooth: 1 }); candle(x + 48 * Math.sin(b), top - 178, z + 48 * Math.cos(b), i % 2 ? 40 : 48, i % 2 ? M.red : C.purple); }
  skull([x, top - 204, z + 4], new THREE.Vector3(0, .05, 1), 54, { mat: M.bone, red: 1 }); 
}

// ---------- 禮物 ----------
function gift(x, base, z, w, h, d, ry, mat, rib, bow = true) {
  const F = turn(at(x, base, z), ry), b = (a, y, c, X, Y, Z, mt, l = 1) => put(new THREE.BoxGeometry(X, Y, Z), F.clone().multiply(T(a, y, c)), mt, l), lid = Math.min(26, h * .24);
  b(0, (h - lid) / 2, 0, w, h - lid, d, mat); b(0, h - lid / 2, 0, w + 9, lid, d + 9, mat); const t = w * .16;
  b(0, (h - lid) / 2, 0, t, h - lid - 1, d + 3, rib, .8); b(0, (h - lid) / 2, 0, w + 3, h - lid - 1, t, rib, .8); b(0, h - lid / 2 + .5, 0, t + 2, lid + 2, d + 12, rib, .8); b(0, h - lid / 2 + .5, 0, w + 12, lid + 2, t + 2, rib, .8);
  if (!bow) return; const P = (a, y, c) => { const q = new THREE.Vector3(a, y, c).applyMatrix4(F); return [q.x, GROUND - q.y, q.z]; }, L = w * .3, hw = w * .085;
  for (const s of [1, -1]) { // 蝴蝶結：兩個有厚度的圈＋兩條垂帶
    const c = new THREE.CatmullRomCurve3([[0, 3, 0], [.55, 13, 0], [1.05, 25, 0], [1.22, 15, 0], [.9, 5, 0], [.4, 3, 0], [0, 5, 0]].map((q) => new THREE.Vector3(q[0] * L * s, h + 1 + q[1] * w / 130, 0)));
    sheet({ nu: 2, nv: 36, thick: 2.4, mat: rib, line: .9, ref: P(.75 * L * s, h + 13 * w / 130, 0), S: (u, v) => { const q = c.getPoint(v), k = hw * (.45 + .75 * Math.sin(PI * v)); return P(q.x, q.y, (2 * u - 1) * k); } });
    sheet({ nu: 2, nv: 12, thick: 2.4, mat: rib, line: .9, ref: P(0, 0, 0), S: (u, v) => P(s * (4 + v * L * .8) + (2 * u - 1) * 3, h + 5 + 4 * Math.sin(v * 7) * (1 - v), hw * .5 + v * d * .36 + (2 * u - 1) * hw * .6) }); }
  put(new THREE.SphereGeometry(w * .075, 14, 10), F.clone().multiply(T(0, h + 7 * w / 130, 0, 1.1, .9, 1.2)), rib, .9, { smooth: 1 });
}

function tree(x, z, k) { // 聖誕樹：四層鋸齒裙
  const B = 1497, y = (h) => B - h * k; lathe(x, z, [[13 * k, y(70)], [15 * k, y(20)]], M.belt, { nu: 16 }); lathe(x, z, [[40 * k, y(46)], [44 * k, y(40)], [32 * k, y(0)]], C.black, { nu: 32 });
  const L = [[70, 190, 128], [150, 262, 104], [226, 334, 80], [298, 408, 56]];
  L.forEach(([lo, hi, r], j) => { sheet({ nu: 144, nv: 10, closed: true, cap1: 0, mat: C.tree, S: (u, v) => { const a = u * TAU + j * .5, e = Math.abs(((u * 12) % 1) * 2 - 1), q = mix(3, r, v ** 1.1) * (1 - .13 * e * v), h = mix(hi, lo + 20 * e, v) - 7 * Math.sin(v * PI); return [x + q * k * Math.sin(a), y(h), z + q * k * Math.cos(a)]; } });
    sheet({ nu: 144, nv: 1, closed: true, mat: C.black, line: 0, S: (u, v) => { const a = u * TAU + j * .5, e = Math.abs(((u * 12) % 1) * 2 - 1), q = r * (1 - .13 * e) * (.985 - .75 * v); return [x + q * k * Math.sin(a), y(lo + 20 * e + 8 * v), z + q * k * Math.cos(a)]; } });
    const n = 9 - j; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + j * .7; put(new THREE.SphereGeometry(8.5 * k, 14, 10), at(x + r * .84 * k * Math.sin(a), y(lo + 24), z + r * .84 * k * Math.cos(a)), [M.red, C.gold, M.metal, C.purple][(i + j) % 4], .9, { smooth: 1 }); } });
  put(star5(30 * k, 13 * k, 9 * k), at(x, y(428), z), C.gold);
}

function curtain(s) { // 側幕：腰部束起
  const z0 = -250, S = (u, v) => { const row = mix(-420, 1575, v), t = smooth(-420, 900, row), b = smooth(930, 1560, row), pinch = row < 915 ? t ** 1.8 : 1 - .62 * b, w = mix(470, 120, pinch), inner = mix(610, 890, pinch), f = u * 9 * TAU; return [s * (inner + u * w), row, z0 + mix(26, 13, pinch) * Math.sin(f) + 7 * Math.sin(f * .5 + 1) + 20 * pinch * Math.sin(u * PI)]; };
  sheet({ nu: 180, nv: 40, mat: C.drape, thick: 3, ref: [s * 850, 600, -1500], S });
  sheet({ nu: 300, nv: 2, mat: C.back, ref: [s * 1600, 600, -1500], S: (u, v) => { const f = u * 21 * TAU; return [s * (960 + u * 1700), mix(-420, 1578, v), -310 + 24 * Math.sin(f) + 7 * Math.sin(f * .5 + 1)]; } }); // 橫式畫面兩側的暗色背幕
  const e = (a) => tube(Array.from({ length: 17 }, (_, i) => { const p = S(a, i / 16); return [p[0], p[1], p[2] + 5, 5, 5]; }), { name: 'bd', mat: C.gold, line: .9, nu: 8 }); e(0);
  lathe(s * 950, z0 + 8, [[66, 896], [72, 902], [72, 926], [66, 932]], C.gold, { nu: 40 }); skull([s * 950, 912, z0 + 82], new THREE.Vector3(0, 0, 1), 62, { mat: M.bone, red: 1 });
}
function pelmet() { // 上方垂幔
  tube([[-2750, -432, -170, 13, 13], [0, -432, -170, 13, 13], [2750, -432, -170, 13, 13]], { name: 'bd', mat: C.black, nu: 16 });
  for (let i = -6; i <= 6; i++) { const cx = i * 420, W = 214, S = (u, v) => { const k = 2 * u - 1, q = (1 - k * k); return [cx + k * W, -436 + 26 * q * v ** .5 + v * (34 + 78 * q), -160 + 15 * Math.sin(v * 5 * PI) * (.35 + .65 * q) + 22 * q * v]; };
    sheet({ nu: 26, nv: 30, mat: C.drape, thick: 3, ref: [cx, -380, -1500], S }); tube(Array.from({ length: 13 }, (_, j) => { const p = S(j / 12, 1); return [...p.slice(0, 2), p[2] + 3, 5, 5]; }), { name: 'bd', mat: C.gold, line: .9, nu: 8 }); }
  for (const x of [-2310, -1890, -1470, -1050, -630, -210, 210, 630, 1050, 1470, 1890, 2310]) lathe(x, -141, [[4, -440], [15, -430], [17, -412], [9, -398], [13, -390], [17, -340], [15, -336]], C.gold, { nu: 20 });
}

function build() {
  // 圓台：頂面＝row 1497
  lathe(0, 0, [[602, 1497], [610, 1500], [610, 1506], [600, 1509], [600, 1546], [606, 1549], [606, 1553]], C.stage, { nu: 144 }); lathe(0, 0, [[668, 1553], [674, 1556], [674, 1582]], C.stage2, { nu: 144 });
  for (const [r, w] of [[560, 5], [546, 2.5]]) sheet({ nu: 160, nv: 1, closed: true, mat: C.gold, line: 0, ref: [0, 2500, 0], S: (u, v) => [(r + v * w) * Math.sin(u * TAU), 1496.4, (r + v * w) * Math.cos(u * TAU)] });
  sheet({ nu: 96, nv: 1, closed: true, mat: C.floor, line: 0, ref: [0, 2500, 0], S: (u, v) => [mix(500, 4200, v) * Math.sin(u * TAU), 1583, mix(500, 1600, v) * Math.cos(u * TAU)] });
  // 圓台正面的日期與鉚釘
  [...'12.25'].forEach((c, i) => { const a = (i - 2) * 4.1 * D2R; glyph(c, turn(at(600 * Math.sin(a), 1528, 600 * Math.cos(a)), a), 28, 4, C.gold); });
  for (let i = 0; i < 40; i++) { const d = i * 9 - 180; if (Math.abs(d) < 14) continue; const a = d * D2R; put(new THREE.OctahedronGeometry(8), turn(at(601 * Math.sin(a), 1528, 601 * Math.cos(a)), a).multiply(T(0, 0, 0, .8, 1.2, .5)), C.gold, .8); }
  // 月亮、蝙蝠（只有正面，背面看不擋人）
  const n0 = root.children.length, disc = (x, r, z, R, m) => put(new THREE.CircleGeometry(R, 96), at(x, r, z), m, 0); disc(0, 455, -440, 488, C.halo); disc(0, 455, -432, 432, C.moon); for (const [x, r, R] of [[-300, 330, 52], [-215, 250, 26], [300, 560, 58], [285, 235, 34], [-320, 600, 34], [215, 735, 40], [-200, 745, 46]]) disc(x, r, -426, R, C.crater);
  root.children.slice(n0).forEach((m) => { const k = m.material.clone(); k.side = THREE.FrontSide; k.polygonOffset = false; m.material = k; });
  bat(-330, 440, -400, 1.25, .25); bat(-420, 250, -400, .8, -.2); bat(375, 390, -400, 1.05, -.25); bat(300, 640, -400, .7, .2);
  curtain(1); curtain(-1); pelmet();
  flags('HAPPY BIRTHDAY', -468, 72, -322, 88, -125, 64, 98, [C.purple, C.black, M.red], 650); flags('SHERI', -200, 100, -222, 112, -150, 88, 122, [M.red, C.black, C.purple, C.black, M.red], 640);
  cake(478, -30);
  tree(-478, -150, 1.12); gift(-452, 1497, 95, 150, 128, 140, .32, C.purple, M.red, false); gift(-462, 1369, 92, 104, 84, 100, -.25, C.black, C.gold); gift(-378, 1497, 228, 104, 80, 100, -.3, M.red, C.icing); gift(400, 1497, 190, 92, 70, 92, .4, C.black, M.red);
  // 吊掛的星與雪花（固定位置）
  const ST = [[-545, 130, 30], [545, 60, 34], [-600, 500, 26], [600, 440, 24], [-655, 800, 20], [660, 790, 26]], SN = [[-560, 330, 1.5], [470, 235, 1.35], [610, 690, 1.5], [-540, 850, 1.15], [545, 640, .95], [-450, 60, .95], [-690, 1010, 1.3], [700, 960, 1.2], [640, 220, .8], [-560, 660, .8]];
  ST.forEach(([x, r, R], i) => { put(star5(R, R * .45, 7), at(x, r, -300, 1, (i % 3 - 1) * .16), i % 2 ? M.metal : C.gold); put(new THREE.BoxGeometry(1.6, r + 430 - R, 1.6), at(x, (r - 430 - R) / 2, -300), C.gold, 0); });
  SN.forEach(([x, r, s], i) => flake(x, r, -160 - (i % 3) * 60, s));
}

/** 同材質合併成一個網格，場景只多幾十個繪製呼叫 */
function merge(list, G) {
  const B = new Map(); for (const m of list) { const l = m.children.find((c) => c.name.endsWith('_line'))?.material, k = m.material.uuid + (l?.uuid ?? ''); B.has(k) || B.set(k, { m: m.material, l, g: [] }); B.get(k).g.push(m.geometry); }
  for (const { m, l, g } of B.values()) { const o = new THREE.BufferGeometry(), idx = []; let b = 0; for (const q of g) { const n = q.attributes.position.count; if (q.index) for (const i of q.index.array) idx.push(i + b); else for (let i = 0; i < n; i++) idx.push(i + b); b += n; }
    for (const [a, s] of [['position', 3], ['normal', 3], ['aOut', 3], ['aBias', 1], ['uv', 2]]) { const A = new Float32Array(b * s); let p = 0; for (const q of g) { A.set(q.attributes[a].array, p); p += q.attributes[a].array.length; } o.setAttribute(a, new THREE.BufferAttribute(A, s)); }
    o.setIndex(idx); g.forEach((q) => q.dispose()); const e = new THREE.Mesh(o, m); G.tris += idx.length / 3; if (l) e.add(new THREE.Mesh(o, l)); G.add(e); }
}

/** api: { scene, cam, ctl }；回傳切換函式。畫面切過去時用 fitView() 依畫面比例算距離 */
export function setupBirthday({ scene, cam, ctl }) {
  let G = null, on = false, old = null; const $ = (id) => document.getElementById(id);
  const make = () => { G = new THREE.Group(); G.tris = 0; const n = root.children.length, st = { ...stats }; try { build(); } finally { const l = root.children.slice(n); l.forEach((m) => root.remove(m)); Object.assign(stats, st); merge(l, G); }
    G.updateMatrixWorld = function () { root.updateMatrix(); this.matrix.copy(root.matrix); this.matrixAutoUpdate = false; this.matrixWorldNeedsUpdate = true; THREE.Group.prototype.updateMatrixWorld.call(this, true); }; }; // 跟著 root 的縮放與位移（window.shot 會暫時改它）
  const fitView = () => { // 直式與橫式都放得下「旗串頂～圓台底」，並讓開底部按鈕列
    const H = innerHeight, bar = Math.min(H * .3, H - $('bar').getBoundingClientRect().top), use = (H - bar - 8) / H, t = 2 * Math.tan(cam.fov * PI / 360), top = 19, bot = -1.9, c = (top + bot) / 2, d = Math.max((top - bot) / t / use, 12.1 / t / cam.aspect) + 1.5, e = 4 * D2R, y = c + root.position.y - (bar / 2 / H) * d * t;
    ctl.target.set(0, y, 0); cam.position.set(0, y + d * Math.sin(e), d * Math.cos(e)); ctl.update(); };
  ctl.addEventListener('change', () => { if (!on) return; const n = Math.max(.4, cam.position.distanceTo(ctl.target) - 32); if (Math.abs(n - cam.near) > .01) { cam.near = n; cam.updateProjectionMatrix(); } }); // 遠鏡頭提高近平面，薄件才不會閃點
  addEventListener('resize', () => on && fitView());
  return (v = !on) => { if (v === on) return on; on = v; if (on) { if (!G) make(); old = { near: cam.near, p: cam.position.clone(), t: ctl.target.clone(), bg: scene.background.clone(), shut: $('panel').classList.contains('shut') }; scene.add(G); scene.background.copy(BG); $('panel').classList.add('shut'); fitView(); }
    else { scene.remove(G); if (scene.background.equals(BG)) scene.background.copy(old.bg); $('panel').classList.toggle('shut', old.shut); ctl.target.copy(old.t); cam.position.copy(old.p); cam.near = old.near; cam.updateProjectionMatrix(); ctl.update(); }
    window.birthdayInfo = { tris: G.tris, draws: G.children.length }; return on; };
}
