// 共用工具：座標、內插、材質、建面。
// 座標：原點＝兩眼中點（內外眼角的正中間），x 往畫面右、y 往下、z 往臉的前方。
// 單位：每隻眼睛的中點固定在 x = ±38。圖上量到多少，這裡就填多少，中間沒有任何換算。
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;
export { THREE };
export const D2R = Math.PI / 180;
/** 本專案座標 [x, y 往下, z] -> three 的向量（y 往上） */
export const V = (p) => new THREE.Vector3(p[0], -p[1], p[2]);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
export const root = new THREE.Group();

/** 單調三次內插：量測表專用，不會在兩個讀數之間自己鼓出去 */
export function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n).fill(0);
  if (n === 1) return () => ys[0];
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; if (!(h[i] > 0)) throw new Error(`量測表的第一欄必須由小到大：${xs[i]} 後面接著 ${xs[i + 1]}`); d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
/** [[位置, 值, 值…], …] -> 每一欄一條內插曲線 */
export const table = (rows) => { const x = rows.map((r) => r[0]); return rows[0].slice(1).map((_, k) => pchip(x, rows.map((r) => r[k + 1]))); };
/** 把一條曲線先算成細格表，之後查表（距離場要算幾十萬次，查表快很多） */
export const quick = (f, a, b, step = 0.5) => { const n = Math.ceil((b - a) / step), A = Float64Array.from({ length: n + 2 }, (_, i) => f(a + Math.min(i, n) * ((b - a) / n))), k = n / (b - a); return (x) => { const t = clamp((x - a) * k, 0, n), i = t | 0; return A[i] + (A[i + 1] - A[i]) * (t - i); }; };
/** 通過每一點的平滑曲線；t = 0..1 */
export function catmull(pts) {
  const n = pts.length;
  return (t) => {
    const f = clamp(t, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(f)), s = f - i;
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
    return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * s * s + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * s * s * s));
  };
}

// ---------- 材質 ----------
export const U = { uLight: { value: new THREE.Vector3(-0.45, 0.6, 0.8).normalize() }, uLine: { value: 0.85 }, uBack: { value: 0.3 } }; // uBack：背光面保留多少暗度，固定光線時背面才不會整片變黑
export const LAMB = 'uniform float uBack; float lamb(vec3 n, vec3 l, float k){ float h=dot(n.xz,l.xz); return n.y*l.y+mix(.5*(h+sqrt(h*h+.012)),h,uBack>.99?1.:uBack*k); }';
/** 同一條公式的 JS 版（匯出時把明暗烘進頂點色用） */
export const lamb = (n, l, k, back = 0.3) => { const h = n.x * l.x + n.z * l.z, a = 0.5 * (h + Math.sqrt(h * h + 0.012)), t = back > 0.99 ? 1 : back * k; return n.y * l.y + a + (h - a) * t; };
const col = (c) => new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255);
/** 賽璐璐材質：亮、暗、深影三色硬邊。t1、t2＝明暗與深影的門檻；grad＝[另一端亮色, 另一端暗色, 起點 y, 終點 y] */
export function cel(base, shade, deep = [12, 8, 16], o = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uB: { value: col(base) }, uS: { value: col(shade) }, uD: { value: col(deep) }, uLight: o.noLight ? { value: new THREE.Vector3() } : U.uLight, uBack: U.uBack, uBk: { value: o.back ?? 1 },
      uT: { value: new THREE.Vector2(o.t1 ?? 0.12, o.t2 ?? -0.55) }, uG: { value: col(o.grad?.[0] ?? base) }, uGs: { value: col(o.grad?.[1] ?? shade) }, uR: { value: new THREE.Vector2(-(o.grad?.[2] ?? 0), -(o.grad?.[3] ?? 1)) } },
    vertexShader: `attribute float aBias; varying vec3 vN; varying float vA; varying float vY;
      void main(){ vY=position.y; vN = normalize(mat3(modelMatrix)*normal); vA=aBias; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uB,uS,uD,uLight,uG,uGs; uniform vec2 uT,uR; varying float vY; varying vec3 vN; varying float vA; uniform float uBk; ${LAMB}
      void main(){ vec3 n=normalize(vN); float d=lamb(n,uLight,uBk)+vA, e=lamb(n,uLight,0.)+vA; float w=max(fwidth(d)*.8,.0006); float g=smoothstep(uR.x,uR.y,vY); vec3 b=mix(uB,uG,g), s=mix(uS,uGs,g);
        vec3 c=mix(s,b,smoothstep(uT.x-w,uT.x+w,d)); c=mix(uD,c,smoothstep(uT.y-w,uT.y+w,e)); gl_FragColor=vec4(c,1.); }`,
  });
}
/** 不看光線的三段上色要用的明暗值：sb、sd ＝ 到「黑影」「暗面」邊界的距離（負＝在裡面，單位） */
export const ink3 = (sb, sd) => Math.min(clamp(0.16 * sd, -0.6, 0.45), clamp(-0.8 + 0.25 * sb, -1.8, 0.45));
/** 不受光的單色 */
export const flat = (c, k = 1) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -Math.min(k, 1) * 0.5, polygonOffsetUnits: -2 * k, uniforms: { uB: { value: col(c) } },
  vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uB; void main(){ gl_FragColor=vec4(uB,1.); }' });
/** 每個頂點自己的顏色（虹膜漸層用） */
export const vertexColor = (k = 1) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -Math.min(k, 1) * 0.5, polygonOffsetUnits: -2 * k,
  vertexShader: 'attribute vec3 aCol; varying vec3 vC; void main(){ vC=aCol; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' });
const LINE_VS = `attribute vec3 aOut; uniform float w,uLine,back; void main(){ // 描邊：遠看維持原寬，愈靠近收得愈細，特寫才不會變成粗黑框
    vec4 m=modelViewMatrix*vec4(position,1.); float h=(projectionMatrix[3][3]>.5?1.:-m.z)/projectionMatrix[1][1]/length(modelViewMatrix[0].xyz);
    m=modelViewMatrix*vec4(position+aOut*w*uLine*pow(clamp(h/500.,.004,1.),.55),1.); gl_Position=projectionMatrix*m; // back：深度往後退幾單位，位置不變
    m.z-=back*length(modelViewMatrix[0].xyz); m=projectionMatrix*m; gl_Position.z=m.z/m.w*gl_Position.w; }`;
const lineMat = {}, outlineMat = (w, back = 0) => (lineMat[`${w} ${back}`] ??= new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: w }, back: { value: back }, uLine: U.uLine }, vertexShader: LINE_VS, fragmentShader: 'void main(){ gl_FragColor=vec4(.035,.02,.05,1.); }' }));

// ---------- 建面 ----------
/** 所有零件都從這裡進場。o：name 部位名（量測工具靠它認部位）、mat 材質、line 描邊粗細（0＝不描）、lineBack 描邊往後退幾單位（會折疊的皮膚用，免得縫裡露出斷線）、bind 綁哪根骨頭（預設頭） */
export function emit(pos, nor, out, bias, uv, idx, o) {
  const g = new THREE.BufferGeometry(), A = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', A(pos, 3)); g.setAttribute('normal', A(nor, 3)); g.setAttribute('aOut', A(out, 3)); g.setAttribute('aBias', A(bias, 1)); g.setAttribute('uv', A(uv, 2)); g.setIndex(idx);
  return add(g, o);
}
function add(g, o) {
  const m = new THREE.Mesh(g, o.mat); m.name = o.name ?? 'part'; m.userData.bind = o.bind ?? 'head'; root.add(m);
  if (o.line !== 0) { const l = new THREE.Mesh(g, outlineMat(o.line ?? 1.4, o.lineBack)); l.name = m.name + '_line'; m.add(l); }
  return m;
}
/** 參數曲面 S(u,v) -> [x,y,z]。closed：u 方向繞一圈；thick：做成有厚度的片；ref：法線要背對的點；
 *  smoothN：法線抹平幾次；bias(u,v)：刻意加亮（+）或加暗（−）；lineV、thickV(v)、lineUV(u,v)：描邊與厚度的比例 */
export function surf(o) {
  const { nu, nv, S, closed = false, thick = 0 } = o, P = [], N = [], TU = [], TV = [], W = nu + 1, e = 1e-3, cu = (u) => (closed ? u : clamp(u, 0, 1)), cv = (v) => clamp(v, 0, 1);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv; P.push(V(S(closed && i === nu ? 0 : u, v)));
    const a = V(S(cu(u + e), v)).sub(V(S(cu(u - e), v))), b = V(S(u, cv(v + e))).sub(V(S(u, cv(v - e)))), n = new THREE.Vector3().crossVectors(a, b);
    if (n.lengthSq() < 1e-14) { const v2 = cv(v + (v < 0.5 ? 0.02 : -0.02)), u2 = clamp(u, 0.02, 0.98); n.crossVectors(V(S(cu(u2 + e), v2)).sub(V(S(cu(u2 - e), v2))), V(S(u2, cv(v2 + e))).sub(V(S(u2, cv(v2 - e))))); } // 收成一點的地方，借旁邊的法線
    N.push(n.normalize()); TU.push(a.normalize()); TV.push(b.normalize());
  }
  if (o.smoothN) {
    let A = new Float64Array(N.length * 3), B; N.forEach((n, k) => { A[k * 3] = n.x; A[k * 3 + 1] = n.y; A[k * 3 + 2] = n.z; });
    for (let q = 0; q < o.smoothN; q++) { if (o.tipDown) A.copyWithin(nv * W * 3, (nv - 1) * W * 3, nv * W * 3); B = A.slice();
      for (let j = 1; j < nv; j++) for (let i = 0; i <= nu; i++) { const k = (j * W + i) * 3, l = (j * W + (i === 0 ? (closed ? nu - 1 : 0) : i - 1)) * 3, r = (j * W + (i === nu ? (closed ? 1 : nu) : i + 1)) * 3, u = k - W * 3, d = k + W * 3;
        const x = A[k] + A[l] + A[r] + A[u] + A[d], y = A[k + 1] + A[l + 1] + A[r + 1] + A[u + 1] + A[d + 1], z = A[k + 2] + A[l + 2] + A[r + 2] + A[u + 2] + A[d + 2], m = 1 / (Math.hypot(x, y, z) || 1); B[k] = x * m; B[k + 1] = y * m; B[k + 2] = z * m; }
      A = B; }
    N.forEach((n, k) => n.set(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]));
  }
  let s = 0; // 法線一律朝外
  for (let j = 0; j <= nv; j++) { const c = new THREE.Vector3(); for (let i = 0; i < nu; i++) c.addScaledVector(P[j * W + i], 1 / nu);
    for (let i = 0; i < nu; i++) { const k = j * W + i, r = o.ref ? V(o.ref) : closed ? c : new THREE.Vector3(0, P[k].y, 0); s += N[k].dot(P[k].clone().sub(r)); } }
  const sg = (s < 0 ? -1 : 1) * (o.flip ? -1 : 1); N.forEach((n) => n.multiplyScalar(sg));
  if (o.tipDown) for (let i = 0; i <= nu; i++) N[nv * W + i].copy(N[(nv - 1) * W + i]).add(new THREE.Vector3(0, -o.tipDown, 0)).normalize(); // 收尖端的外框法線朝下，描邊才不會刺穿
  const pos = [], nor = [], out = [], bias = [], uv = [], idx = [];
  const push = (p, n, q, i, j) => { const lw = (o.lineV ? o.lineV(j / nv) : 1) * (o.lineUV ? o.lineUV(i / nu, j / nv) : 1); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); out.push(q.x * lw, q.y * lw, q.z * lw); bias.push(typeof o.bias === 'function' ? o.bias(i / nu, j / nv) : o.bias ?? 0); uv.push(i / nu, 1 - j / nv); };
  const layer = (off, sn) => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i, n = N[k].clone().multiplyScalar(sn), q = n.clone();
    if (thick) { if (!closed) { if (i === 0) q.sub(TU[k]); if (i === nu) q.add(TU[k]); } if (j === 0) q.sub(TV[k]); if (j === nv) q.add(TV[k]); q.normalize(); }
    push(P[k].clone().addScaledVector(N[k], off * (o.thickV ? o.thickV(j / nv) : 1)), n, q, i, j); } };
  const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c), mj = nv >> 1, mi = nu >> 1, k0 = mj * W + mi;
  const cw = new THREE.Vector3().crossVectors(P[k0 + 1].clone().sub(P[k0]), P[Math.min(k0 + W, P.length - 1)].clone().sub(P[k0])).dot(N[k0]) < 0; // 三角形的繞序要和法線一致
  layer(0, 1); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; cw ? quad(a, a + W, a + 1, a + W + 1) : quad(a, a + 1, a + W, a + W + 1); }
  if (thick) { const B = P.length; layer(-thick, -1);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = B + j * W + i; cw ? quad(a, a + 1, a + W, a + W + 1) : quad(a, a + W, a + 1, a + W + 1); }
    const rim = (a, b, f) => (f !== cw ? quad(a, b, a + B, b + B) : quad(b, a, b + B, a + B));
    for (let i = 0; i < nu; i++) { rim(i, i + 1, false); rim(nv * W + i, nv * W + i + 1, true); }
    if (!closed) for (let j = 0; j < nv; j++) { rim(j * W, (j + 1) * W, true); rim(j * W + nu, (j + 1) * W + nu, false); } }
  return emit(pos, nor, out, bias, uv, idx, o);
}
/** 刪掉看不到的部分：三個點都符合 f(x, y, z) 的三角形，以及沒人用到的點 */
export function drop(m, f) { const g = m.geometry, p = g.attributes.position, hide = Array.from({ length: p.count }, (_, i) => f(p.getX(i), -p.getY(i), p.getZ(i))), ix = g.index.array, id = new Map(), out = []; const at = (i) => { if (!id.has(i)) id.set(i, id.size); return id.get(i); };
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!t.every((k) => hide[k])) out.push(...t.map(at)); }
  for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, b = new Float32Array(id.size * s); for (const [i, j] of id) for (let q = 0; q < s; q++) b[j * s + q] = a.array[i * s + q]; g.setAttribute(k, new THREE.BufferAttribute(b, s)); }
  g.setIndex(out); return m; }
/** 圓管：pts=[x, y, z, 半徑x, 半徑z] */
export function tube(pts, o = {}) { const c = catmull(pts), R = new THREE.Vector3(...(o.dir ?? [0, 0, 1])), m = o.sx ?? 1;
  return surf({ nu: 20, nv: pts.length * 6, closed: true, ...o, S: (u, v) => { const p = c(v), t = V(c(Math.min(1, v + 1e-3))).sub(V(c(Math.max(0, v - 1e-3)))).normalize(), b = R.clone().addScaledVector(t, -R.dot(t)).normalize(), n = new THREE.Vector3().crossVectors(b, t), a = u * Math.PI * 2;
    const q = V(p).addScaledVector(n, Math.max(0, p[3]) * Math.cos(a)).addScaledVector(b, Math.max(0, p[4]) * Math.sin(a)); return [m * q.x, -q.y, q.z]; } }); }
/** 貼著曲面走的帶子。at(a, b, 離面距離) -> [x,y,z]；path 是曲面參數的點列；w(t)＝寬度；ref：曲面內側的一點 */
export function strap(at, path, w, o = {}) { const c = catmull(path), W = typeof w === 'function' ? w : () => w, off = typeof o.off === 'function' ? o.off : () => o.off ?? 1, r = V(o.ref ?? [0, 0, 0]);
  const at0 = (a, b) => V(at(a, b, 0)), fr = (t) => { const q = c(t), a = c(Math.min(1, t + 2e-3)), b = c(Math.max(0, t - 2e-3)), p = at0(q[0], q[1]), T = at0(a[0], a[1]).sub(at0(b[0], b[1])).normalize(), h = 0.05;
    const n = at0(q[0] + h, q[1]).sub(at0(q[0] - h, q[1])).cross(at0(q[0], q[1] + h).sub(at0(q[0], q[1] - h))).normalize(); if (n.dot(p.clone().sub(r)) < 0) n.negate(); return { p, n, s: new THREE.Vector3().crossVectors(n, T).normalize() }; };
  return surf({ nu: 2, nv: path.length * 10, ...o, S: (u, v) => { const f = fr(v), q = f.p.addScaledVector(f.n, off(v)).addScaledVector(f.s, W(v) * (u - 0.5)); return [q.x, -q.y, q.z]; } }); }
/** 任意 three 幾何（球、圓環…）放進場景，m 是 Matrix4（y 往上的 three 座標） */
export function solid(g, m, o = {}) {
  g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, H = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(2)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = H.get(k) ?? new THREE.Vector3(); v.add(new THREE.Vector3().fromBufferAttribute(n, i)); H.set(k, v); }
  H.forEach((v) => v.normalize()); const out = []; for (let i = 0; i < p.count; i++) { const v = H.get(key(i)); out.push(v.x, v.y, v.z); if (o.smooth) n.setXYZ(i, v.x, v.y, v.z); }
  g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('aBias', new THREE.Float32BufferAttribute(new Array(p.count).fill(o.bias ?? 0), 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.count * 2).fill(0), 2)); return add(g, o);
}
/** 在點 p 立一個座標框：z 軸＝法線 n，y 軸盡量朝上（髮飾、鈕釦要貼著表面放時用） */
export function frame(p, n, s = 1) { const z = n.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(s, s, s)).setPosition(V(p)); }
