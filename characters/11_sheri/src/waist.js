import { surf, strap, ink, leaf, taper, profile, loft, tube, tubeS, solid, frame, T, normalAt, cel, flat, M, V, THREE, mix, clamp, smooth, pchip, catmull, D2R, GROUND, mirrorAt, root, tone, shadeArc } from './lib.js';
import { torso } from './torso.js'; import { buckle, onSurf } from './buckle.js'; import { dots } from './cover.js';
export const pep = profile([[596, 0, 83, 68, -47, 2.3], [614, 0, 91, 73, -54, 2.2], [634, 0, 100, 81, -66, 2.15], [655, 0, 108.5, 98, -90, 2.1], [680, 0, 115, 116, -110, 2.1], [710, 0, 124, 136, -128, 2.1]]);
const beltSeam = flat([74, 48, 70]), beltShadow = flat([58, 28, 84]), metalShine = flat([232, 232, 240]);
// ---------- 三條腰帶：貼身的皮帶，扣環、皮帶尾、壓線、扣孔、穿帶都沿著同一個曲面 ----------
for (const [r, h, pr, OFF] of [[513, 24, torso, 3.6], [564, 24, torso, 3.6], [614, 25, pep, 4.4]]) { // OFF：離身體的距離；內面要高過衣料，上下緣的描邊才看得到
  loft(pr, { name: 'belt', mat: M.belt, r0: r - h / 2, r1: r + h / 2, off: OFF, nv: 8, nu: 144, thick: 1.2, line: 1.1, bias: tone(shadeArc((v) => 64 + 9 * v, (v) => 215 + 5 * v), 0.05) });
  // 皮帶上下邊緣壓線（精緻的皮革滾邊）與落在紫衣上的細投影
  for (const dr of [-h / 2 + 2.4, h / 2 - 2.4]) loft(pr, { name: 'belt', mat: beltSeam, r0: r + dr - 0.45, r1: r + dr + 0.45, off: OFF + 0.32, nv: 1, nu: 144, line: 0 });
  loft(pr, { name: 'ink', mat: beltShadow, r0: r + h / 2 + 0.6, r1: r + h / 2 + 3.2, off: OFF - 1.65, nv: 1, nu: 144, line: 0 });
  // 扣孔（在扣環右側、穿帶之間的三顆細孔，附金屬邊環）
  dots(pr.at, [[22, r, 1.85, 1.85], [30, r, 1.85, 1.85], [38, r, 1.85, 1.85]], { off: OFF + 0.35, n: 10, mat: M.metal, name: 'hole' });
  dots(pr.at, [[22, r, 1.15, 1.15], [30, r, 1.15, 1.15], [38, r, 1.15, 1.15]], { off: OFF + 0.5, n: 10, mat: M.ink, name: 'hole' });
  const bend = (x, y) => { const q = r - y, hw = pr.f[1](q) + OFF, k = pr.f[4](q); return pr.at((Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / hw) ** (k / 2)))) / D2R, q, OFF); };
  const on = onSurf(bend, [0, r, 0]);
  const up = (d) => (x, y) => { const q = on(x, y); return { p: [q.p[0] + q.n.x * d, q.p[1] - q.n.y * d, q.p[2] + q.n.z * d], n: q.n }; };
  buckle(on(0, 0).p, on(0, 0).n, 44.8, 35, [0, 1, 0], { t: 6, on: up(0.4) });
  surf({ name: 'ink', mat: M.ink, nu: 24, nv: 2, line: 0, ref: [0, r, 0], S: (u, v) => up(-1.6 * smooth(-h / 2, -h / 2 - 1, -16 - 6 * v) + 0.3)((u - 0.5) * 44 + 0.8, -16 - 5.4 * v).p }); // 扣環落在下面的影子
  if (r < 540) { // 拉鍊頭：從束腰上緣露出來，下端壓在第一個扣環上，正面附金屬切面反光
    const zip = (y0, y1, w0, w1, z, d) => surf({ name: 'pin', mat: M.metal, nu: 6, nv: 4, thick: d, line: 1, ref: [0, r, 0], S: (u, v) => up(z)((u - 0.5) * mix(w0, w1, v), mix(y0, y1, v)).p });
    zip(34.4, 28.6, 5.6, 6, 1.6, 3); zip(29.6, 12.6, 9.4, 12.4, 6.6, 4.6);
    surf({ name: 'pin', mat: metalShine, nu: 4, nv: 4, line: 0, ref: [0, r, 0], S: (u, v) => up(6.95)(mix(-3.2, -1.0, u), mix(28.2, 16.5, v)).p });
    surf({ name: 'hole', mat: M.ink, nu: 14, nv: 2, line: 0, closed: true, S: (u, v) => { const a = u * Math.PI * 2, q = mix(0.002, 1, v); return up(6.75)(Math.cos(a) * 3 * q, 19 + Math.sin(a) * 1.5 * q).p; } });
    surf({ name: 'ink', mat: M.ink, nu: 8, nv: 2, line: 0, ref: [0, r, 0], S: (u, v) => up(0.3)(mix(-5.6, 6.8, u), mix(13, 7.6, v)).p }); // 拉鍊頭落在框內的影子
  }
  for (const t of [44, -44, 94, -94, 139, -139]) { const H = OFF + (t === 44 ? 3.9 : 2.5); strap(pr.at, [[t, r - h / 2 - 4], [t, r - h / 4], [t, r + h / 4], [t, r + h / 2 + 7]], 9, { mat: M.coat, off: H, thick: H + 0.5, n: 12, nu: 4, line: 1.1, name: 'loop', bias: tone(() => (t > 90 ? -0.35 : 0.35), 0.28) });
    strap(pr.at, [[t + 5.2, r - h / 2 - 1], [t + 5.2, r + h / 2 + 1]], 1.8, { mat: M.ink, off: OFF + 0.45, thick: 0, line: 0, n: 8, name: 'ink' }); } // 正面亮、側壁暗＋穿帶旁投影
}
