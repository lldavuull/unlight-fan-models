// 頭髮分束：馬尾每片主髮片一條 6 節骨鏈，瀏海 2 節、鬢髮 2 節、耳前髮 3 節。
// 關節位置直接取自定型後的網格（每一列截面的中心），黑色內面、墨線、細束都對到所屬髮片的同一列，權重完全相同。
import { smooth, GROUND, clamp } from './lib.js';
import { ID, addBone, SIDE } from './rig_bones.js';
import { alloc, setW } from './rig_weights.js';
import { zone } from './fit.js';
/** 骨鏈資訊：給飄動與碰撞用 { bones, kind, side, dir, k, w } */
export const CHAINS = [];
const P = (m) => m.geometry.attributes.position.array, cnt = (m) => m.geometry.attributes.position.count;
/** 從 uv 讀出規則網格的形狀：W 每列點數、nr 列數、layers 層數（有厚度的片有兩層）；髮束數量與格數改了也不受影響 */
const grid = (m) => { const u = m.geometry.attributes.uv.array, c = cnt(m); let W = 1; while (W < c && u[W * 2 + 1] === u[1]) W++; let j = W; while (j < c && u[j * 2 + 1] !== u[1]) j += W; return { W, nr: j / W, layers: c >= 2 * j ? 2 : 1, per: j }; };
/** 規則網格每列的中心；layers：有厚度的片有內外兩層 */
const line = (m, W, layers) => { const p = P(m), nr = cnt(m) / W / layers, C = []; for (let j = 0; j < nr; j++) { const c = [0, 0, 0]; let q = 0; for (let l = 0; l < layers; l++) for (let i = 0; i < W; i++) { const k = (l * nr * W + j * W + i) * 3; for (let a = 0; a < 3; a++) c[a] += p[k + a]; q++; } C.push([c[0] / q, GROUND - c[1] / q, c[2] / q]); } return C; };
const arcs = (C) => { const L = [0]; for (let i = 1; i < C.length; i++) L.push(L[i - 1] + Math.hypot(...C[i].map((v, k) => v - C[i - 1][k]))); return L; };
const at = (C, L, s) => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = clamp((s - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1); return C[i].map((v, k) => C[i - 1][k] + (v - C[i - 1][k]) * t); };
/** 沿線放關節；js：關節的弧長；band：每個關節兩側的漸變半寬 */
function chain(name, parent, C, js, band, info) { const L = arcs(C), len = L.at(-1), bones = js.map((s, i) => { const nm = name + (i + 1); addBone(nm, i ? name + i : parent, at(C, L, s), at(C, L, js[i + 1] ?? len)); return ID[nm]; });
  const W = L.map((s) => { const g = js.map((j, i) => smooth(j - band[i], j + band[i], s)), w = [[ID[parent], 1 - g[0]]]; let k = g[0]; for (let i = 0; i < js.length; i++) { const nx = i + 1 < js.length ? k * g[i + 1] : 0; w.push([bones[i], k - nx]); k = nx; } return w.filter((q) => q[1] > 1e-4); });
  const mid = at(C, L, len * 0.7), h = Math.hypot(mid[0], mid[2]) || 1; const c = { name, bones, parent: ID[parent], dir: [mid[0] / h, 0, mid[2] / h], ...info, W, C }; CHAINS.push(c); return c; }
/** 離 (x, y, z) 最近的點：[第幾個, 距離平方]。點多時先依高度排好，從同高度往上下找，高度差已經比目前最近的還遠就停；結果和一個個比完全相同（同距離取編號小的） */
const byY = new Map(), nearest = (tree, x, y, z) => { const n = tree.length / 3, far = (i) => (tree[i * 3] - x) ** 2 + (tree[i * 3 + 1] - y) ** 2 + (tree[i * 3 + 2] - z) ** 2; let b = 1e9, k = 0;
  if (n < 300) { for (let i = 0; i < n; i++) { const d = far(i); if (d < b) { b = d; k = i; } } return [k, b]; }
  let S = byY.get(tree); if (!S) { const o = Uint32Array.from({ length: n }, (_, i) => i).sort((p, q) => tree[p * 3 + 1] - tree[q * 3 + 1]); byY.set(tree, (S = { o, h: Float64Array.from(o, (i) => tree[i * 3 + 1]) })); }
  let l = 0, r = n; while (l < r) { const m = (l + r) >> 1; S.h[m] < y ? (l = m + 1) : (r = m); } let u = l; l--;
  while (l >= 0 || u < n) { const dl = l >= 0 ? (S.h[l] - y) ** 2 : Infinity, du = u < n ? (S.h[u] - y) ** 2 : Infinity; if (Math.min(dl, du) > b) break; const i = S.o[dl < du ? l-- : u++], d = far(i); if (d < b || (d === b && i < k)) { b = d; k = i; } }
  return [k, b]; };

/** 為延遲建立的「異質者」髮束補建骨鏈與權重（可於啟動後動態呼叫） */
export function shockRig(ms, out = new Map()) {
  const byRow = (m, W, layers, w) => { const o = alloc(m), nr = cnt(m) / W / layers; for (let i = 0; i < cnt(m); i++) setW(o, i, w[Math.floor((i % (W * nr)) / W)]); out.set(m, o); };
  const follow = (m, host) => { const o = alloc(m), p = P(m), h = P(host.m); for (let i = 0; i < cnt(m); i++) { const [k] = nearest(h, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); setW(o, i, host.w[Math.floor((k % host.per) / host.W)]); } out.set(m, o); };
  let sh = null, ns = 0; const G = {};
  for (const m of ms) { const d = m.userData; if (m.name !== 'shock' || d.kind === 'cheek' || d.kind === 'scalp') continue; if (!d.host) { follow(m, sh); continue; }
    const { W, per } = grid(m), C = line(m, W, 1), L = arcs(C), len = L.at(-1), side = C[0][0] < 0 ? -1 : 1; let w;
    if (d.kind === 'plume') { const js = (d.bones === 3 ? [0.1, 0.38, 0.66] : [0.12, 0.5]).map((t) => t * len); w = chain(`shock${d.lock}_`, 'head', C, js, js.map((_, i) => (i ? 0.14 : 0.09) * len), { kind: 'plume', side, k: ++ns, r: 3 }).W; }
    else { const c = (G[d.share] ??= chain(`shock${d.share}_`, 'head', C, [0.12 * len], [0.1 * len], { kind: 'short', side, k: ++ns, r: 3 })), b = c.bones[0]; w = L.map((s) => { const k = smooth(0.02 * len, 0.55 * len, s); return [[ID.head, 1 - k], [b, k]].filter((q) => q[1] > 1e-4); }); }
    sh = { m, W, per, w, C }; byRow(m, W, 1, w); }
  byY.clear();
  return out;
}

/** matOf：零件原本的材質。精緻渲染開著時，零件身上掛的是另一套材質，不能拿來判斷 */
export function hairRig(ms, nHead, matOf = (m) => m.material) {
  const lit = (m) => !!matOf(m).uniforms.uT; // 髮色片吃明暗；黑色內面與黑影片是純色
  const out = new Map(), byRow = (m, W, layers, w) => { const o = alloc(m), nr = cnt(m) / W / layers; for (let i = 0; i < cnt(m); i++) setW(o, i, w[Math.floor((i % (W * nr)) / W)]); out.set(m, o); };
  /** 貼在髮片上的零件：每個頂點找髮片上最近的點，用那一列的權重 */
  const follow = (m, host) => { const o = alloc(m), p = P(m), h = P(host.m); for (let i = 0; i < cnt(m); i++) { const [k] = nearest(h, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); setW(o, i, host.w[Math.floor((k % host.per) / host.W)]); } out.set(m, o); };
  // ---------- 馬尾 ----------
  const T = ms.slice(zone.tail[0], zone.tail[1]);
  for (const sd in SIDE) { const mine = T.filter((m) => Math.sign(P(m)[0]) === SIDE[sd]), tie = mine.find((m) => m.name === 'tie'), root = sd + 'TailRoot'; tie.geometry.computeBoundingBox(); const b = tie.geometry.boundingBox;
    addBone(root, 'head', [(b.min.x + b.max.x) / 2, GROUND - (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2], [SIDE[sd] * 118, 150, -30]);
    const big = [], rest = []; let host = null; const nrMax = Math.max(...mine.filter((m) => m.name === 'tail' && lit(m)).map((m) => grid(m).nr)); // 主髮片的列數最多，細束較少
    for (const m of mine) { if (m.name === 'part' || m.name === 'strand') { follow(m, host); continue; } if (m.name !== 'tail') continue; const { W, nr, per } = grid(m);
      if (!lit(m)) { host && nr === host.nr && !host.inner ? (byRow(m, W, 1, host.w), (host.inner = true)) : rest.push(m); continue; } // 黑色內面：與外面同一列
      const C = line(m, W, 1); if (nr === nrMax) { const len = arcs(C).at(-1), q = (len - 14) / 6, js = [0, 1, 2, 3, 4, 5].map((i) => 14 + q * i), k = big.length;
        const ch = chain(`${sd}Tail${k + 1}_`, root, C, js, js.map((_, i) => (i ? q * 0.48 : 14)), { kind: 'tail', side: SIDE[sd], k, r: 15 }); host = { m, W, nr, per, w: ch.W, C }; big.push(host); byRow(m, W, 1, ch.W); }
      else { let best = m.userData.on === undefined ? null : { d: -1, h: big[m.userData.on] }; for (const h of big) { const t = h.C.flat(), d = C.slice(0, 20).reduce((s, q) => s + Math.sqrt(nearest(t, ...q)[1]), 0) / 20; if (!best || d < best.d) best = { d, h }; } // 細束：指定的主髮片，沒指定就找最近的
        const tree = best.h.C.flat(); let last = 0; const w = C.map((q) => { last = Math.max(last, nearest(tree, ...q)[0]); return best.h.w[last]; }); host = { m, W, nr, per, w }; byRow(m, W, 1, w); } }
    for (const m of rest) { const c = new Array(3).fill(0), p = P(m); let low = 0; for (let i = 0; i < cnt(m); i++) low = Math.max(low, GROUND - p[i * 3 + 1]); if (low <= 190) continue; for (let i = 0; i < p.length; i++) c[i % 3] += p[i] / cnt(m);
      follow(m, big.map((h) => [nearest(h.C.flat(), c[0], GROUND - c[1], c[2])[1], h]).sort((a, b) => a[0] - b[0])[0][1]); } // 根部深處的黑影跟著最近的主髮片；其餘留在 head
  }
  // ---------- 瀏海、鬢髮、耳前髮 ----------
  const H = ms.slice(0, zone.tail[0]), hosts = [], bang = H.filter((m) => m.name === 'bang'), ct = {};
  for (const m of bang) { if (!lit(m)) continue; if (m.userData.join) { follow(m, hosts.at(-1)); continue; } const { W, layers, per } = grid(m), C = line(m, W, layers), len = arcs(C).at(-1), e = C.at(-1), s = e[0] < 0 ? -1 : 1, sd = s > 0 ? 'left' : 'right';
    const kind = Math.atan2(Math.abs(e[0]), e[2]) < 1.05 ? 'bang' : e[1] > 252 ? 'ear' : 'side', js = (kind === 'ear' ? [0.38, 0.6, 0.8] : [0.46, 0.74]).map((t) => t * len), id = kind === 'bang' ? 'bang' : sd + (kind === 'ear' ? 'EarLock' : 'SideLock'), k = (ct[id] = (ct[id] ?? 0) + 1); // 依髮尾方位與長度分類
    const ch = chain(`${id}${k}_`, 'head', C, js, js.map(() => (kind === 'ear' ? 0.1 : 0.13) * len), { kind, side: s, k, r: 3 }); hosts.push({ m, W, per, w: ch.W, C }); byRow(m, W, layers, ch.W); }
  // ---------- 「異質者」的髮束（若已建立則一併配骨；平常延遲到 shockRig） ----------
  shockRig(H, out);
  H.forEach((m, i) => { if (m.name !== 'strand' || m.userData.still) return; const h = hosts.filter((q) => H.indexOf(q.m) < i).at(-1); if (h) follow(m, h); }); // 細髮絲跟著排在它前面的那一束
  const pick = (m) => { const p = P(m), q = hosts.map(() => 0), st = Math.max(1, Math.floor(cnt(m) / 40)); for (let i = 0; i < cnt(m); i += st) { let b = 1e9, w = 0; hosts.forEach((h, k) => { const d = nearest(P(h.m), p[i * 3], p[i * 3 + 1], p[i * 3 + 2])[1]; if (d < b) { b = d; w = k; } }); q[w]++; } return hosts[q.indexOf(Math.max(...q))]; };
  for (const m of bang) if (!out.has(m)) follow(m, pick(m));
  for (const m of H) if (m.userData.sway) follow(m, pick(m)); // 髮束上與髮束間的墨線
  byY.clear(); return out;
}
