// 座標：x 右、row 為設計圖列（向下）、z 朝臉前。1 單位 = 設計圖 1 px。
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;
// 三段畫質：預設為「極速」（手機秒開最順）、#light 為「輕量」（均衡減模）、#hd（或 CLI --hd）為「精細」（原始完整高模）
const _h = typeof location !== 'undefined' ? location.hash : '';
export const QUALITY = (typeof globalThis !== 'undefined' && globalThis.__QUALITY)
  || (typeof globalThis !== 'undefined' && globalThis.__HD ? 'hd' : '')
  || (/(?:^|[#,;&])hd(?:$|[#,;&])/i.test(_h) ? 'hd' : /(?:^|[#,;&])light(?:$|[#,;&])/i.test(_h) ? 'light' : 'fast');
export const HD = QUALITY === 'hd';
export const FAST = QUALITY === 'fast';
export const LIGHT = !HD;
export const GROUND = 1497, D2R = Math.PI / 180;
export const V = (p) => new THREE.Vector3(p[0], GROUND - p[1], p[2]);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const root = new THREE.Group();
export const stats = { tris: 0, meshes: 0 };

// 單調三次內插（不會過衝，適合量測表）
export function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) {
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]);
  }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
/** 記住最近幾次的結果：建面時同一列會連續查很多次，不必重算（回傳的陣列不可改） */
export const recent = (f, n = 4) => { const K = new Array(n).fill(NaN), W = new Array(n); let q = 0; return (x) => { for (let i = 0; i < n; i++) if (K[i] === x) return W[i]; const v = f(x); K[q] = x; W[q] = v; q = (q + 1) % n; return v; }; };
export const table = (rows) => { const x = rows.map((r) => r[0]); return rows[0].slice(1).map((_, k) => pchip(x, rows.map((r) => r[k + 1]))); };
export function catmull(pts) {
  const n = pts.length;
  return (t) => {
    const f = clamp(t, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(f)), s = f - i;
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
    const o = new Array(b.length); for (let k = 0; k < b.length; k++) o[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * s * s + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * s * s * s); return o;
  };
}

// ---------- 材質 ----------
export const U = { uLight: { value: new THREE.Vector3(-0.45, 0.6, 0.8).normalize() }, uLine: { value: 0.85 }, uBack: { value: 0.3 }, uFill: { value: 0 } }; // uBack：背光面保留多少暗度（1＝全暗）；uFill：底部補光強度（預設 0）
export const LAMB = 'uniform float uBack; float lamb(vec3 n, vec3 l, float k){ float h=dot(n.xz,l.xz); return n.y*l.y+mix(.5*(h+sqrt(h*h+.012)),h,uBack>.99?1.:uBack*k); }';
const L0 = U.uLight.value.clone();
/** 固定光線下的亮度，和上面的 LAMB 同一條式子；k=0 是判斷深影用的 */
export const lamb = (n, k = 0.3) => { const h = n.x * L0.x + n.z * L0.z; return n.y * L0.y + mix(0.5 * (h + Math.sqrt(h * h + 0.012)), h, k); };
const EDGE = 0.35;
/** 標記：這個 bias 是抵消實際光照算出來的，匯出 GLB（沒有光照）時要用同一條光照式子還原，不能當成固定偏移 */
export const lit = (f) => Object.assign(f, { lit: true });
/** 給 surf 的 bias：明暗界線放在 want=0 的地方（正＝亮、負＝暗，±EDGE 以外只補不夠的部分）。t1 是該材質的門檻。大片平緩的面自己算會剛好落在門檻上，變成一塊塊糊斑。有厚度的布，內面一律暗 */
export const tone = (want, t1) => lit((u, v, n, inner) => { const w = inner ? -EDGE : want(u, v), d = lamb(n) - t1; return Math.abs(w) < EDGE ? w - d : w > 0 ? Math.max(0, w - d) : Math.min(0, w - d); });
/** 一圈衣物（u＝0 正前方、往她的左邊繞）：a 度到 b 度之間是背光面 */
export const shadeArc = (a, b) => (u, v) => { const t = u * 360; return clamp(Math.max(a(v) - t, t - b(v)) / 14, -EDGE, EDGE); };
const col = (c) => new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255);
export function cel(base, shade, deep = [12, 8, 16], o = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uB: { value: col(base) }, uS: { value: col(shade) }, uD: { value: col(deep) }, uLight: U.uLight, uBack: U.uBack, uFill: U.uFill, uBk: { value: o.back ?? 1 },
      uT: { value: new THREE.Vector2(o.t1 ?? 0.12, o.t2 ?? -0.55) }, uG: { value: col(o.grad?.[0] ?? base) }, uGs: { value: col(o.grad?.[1] ?? shade) }, uR: { value: new THREE.Vector2(GROUND - (o.grad?.[2] ?? 0), GROUND - (o.grad?.[3] ?? 1)) } },
    vertexShader: `attribute float aBias; varying vec3 vN; varying float vA; varying float vY;
      void main(){ vY=position.y; /* 用模型座標，不受檢視器縮放影響 */ vN = normalize(mat3(modelMatrix)*normal); vA=aBias; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uB,uS,uD,uLight,uG,uGs; uniform vec2 uT,uR; varying float vY; varying vec3 vN; varying float vA; uniform float uBk,uFill; ${LAMB}
      void main(){ vec3 n=normalize(vN); float d=lamb(n,uLight,uBk)+vA+uFill, e=lamb(n,uLight,0.)+vA+uFill; float w=max(fwidth(d)*.8,.004); float g=smoothstep(uR.x,uR.y,vY); vec3 b=mix(uB,uG,g), s=mix(uS,uGs,g);
        vec3 c=mix(s,b,smoothstep(uT.x-w,uT.x+w,d)); c=mix(uD,c,smoothstep(uT.y-w,uT.y+w,e)); gl_FragColor=vec4(c,1.); }`,
  });
}
export const flat = (c) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uB: { value: col(c) } },
  vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uB; void main(){ gl_FragColor=vec4(uB,1.); }' });
const lineMat = {};
/** 畫在面上的線：粗細與描邊同一套規則，永遠不會比輪廓線粗 */
export const lineOn = (w) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { w: { value: w }, uLine: U.uLine }, vertexShader: `attribute vec3 aOut; uniform float w,uLine; void main(){ // 描邊：遠看維持原寬，愈靠近收得愈細，特寫才不會變粗黑框
    vec4 m=modelViewMatrix*vec4(position,1.); float h=(projectionMatrix[3][3]>.5?1.:-m.z)/projectionMatrix[1][1]/length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position+aOut*w*max(uLine,.85)*pow(clamp(h/500.,.004,1.),.55),1.); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(.035,.02,.05,1.); }' });
/** push：描邊往後推幾個單位。緊貼在別的面上的細髮絲用：後面 push 以內有面就被擋住，只有在輪廓上才露出來 */
const outlineMat = (w, push = 0) => (lineMat[w + '|' + push] ??= new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: w }, uLine: U.uLine, uPush: { value: push } },
  vertexShader: `attribute vec3 aOut; uniform float w,uLine,uPush; void main(){ // 描邊：遠看維持原寬，愈靠近收得愈細，特寫才不會變粗黑框
    vec4 m=modelViewMatrix*vec4(position,1.); float h=(projectionMatrix[3][3]>.5?1.:-m.z)/projectionMatrix[1][1]/length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position+aOut*w*uLine*pow(clamp(h/500.,.004,1.),.55),1.);
    if(uPush>0.){ vec4 p=modelViewMatrix*vec4(position+aOut*w*uLine*pow(clamp(h/500.,.004,1.),.55),1.); p.xyz+=(projectionMatrix[3][3]>.5?vec3(0.,0.,-1.):normalize(p.xyz))*uPush*length(modelViewMatrix[0].xyz); p=projectionMatrix*p; gl_Position.z=p.z/p.w*gl_Position.w; } }`,
  fragmentShader: 'void main(){ gl_FragColor=vec4(.035,.02,.05,1.); }' }));
export const M = {
  skin: cel([252, 240, 226], [224, 191, 163], [16, 10, 12], { t1: 0.0, t2: -0.72 }),
  hair: cel([217, 225, 137], [162, 168, 92], [10, 9, 7], { t1: -0.04, t2: -0.5, grad: [[180, 189, 101], [138, 142, 76], 125, 330] }),
  coat: cel([116, 59, 150], [78, 37, 108], [13, 7, 19], { t1: 0.28, t2: -0.24 }),
  skirt: cel([152, 110, 184], [108, 70, 146], [14, 8, 20], { t1: 0.2, t2: -0.42 }),
  belt: cel([132, 97, 121], [92, 62, 86], [18, 10, 18], { t1: 0.05, t2: -0.5 }),
  white: cel([240, 239, 245], [196, 190, 210], [18, 14, 24], { t1: 0.02, t2: -0.62 }),
  metal: cel([186, 185, 188], [122, 119, 128], [22, 18, 26], { t1: 0.2, t2: -0.6 }),
  dark: cel([146, 144, 149], [92, 89, 98], [16, 12, 20], { t1: 0.15, t2: -0.5 }),
  bone: cel([240, 232, 236], [198, 182, 204], [20, 12, 22], { t1: 0.0, t2: -0.8 }),
  sole: cel([84, 74, 90], [54, 45, 60], [14, 10, 18], { t1: 0.1, t2: -0.5 }),
  red: cel([198, 38, 76], [140, 20, 52], [40, 4, 16], { t1: 0.0, t2: -0.8 }),
  tie: cel([96, 50, 128], [62, 28, 88], [13, 7, 19]),
  band: cel([128, 66, 164], [84, 40, 116], [12, 7, 18], { t1: 0.16, t2: -0.5 }), redEye: flat([150, 22, 40]),
  ink: flat([9, 5, 13]), glint: flat([243, 241, 188]), hairShade: flat([150, 156, 84]), whiteShade: flat([196, 190, 210]), skinShade: flat([224, 191, 163]), coatEdge: flat([116, 59, 150]),
};

// ---------- 網格 ----------
export function emit(pos, nor, out, bias, uv, idx, o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('aBias', new THREE.Float32BufferAttribute(bias, 1));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return add(g, o);
}
function add(g, o) {
  const m = new THREE.Mesh(g, o.mat ?? M.coat); m.name = o.name ?? 'part'; if (o.bias?.lit) m.userData.lit = true; root.add(m); stats.meshes++; stats.tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  if (o.line !== 0) { const l = new THREE.Mesh(g, outlineMat(o.line ?? 1.5, o.push)); l.name = m.name + '_line'; m.add(l); }
  return m;
}
/** 參數曲面 S(u,v)->[x,row,z]。closed: u 方向封閉；thick: 做成有厚度的實心片；ref: 法線朝外的參考點 */
const FINE = { bang: 1.6, tail: 1.6, hair_cap: 1.6, ear: 1.6, finger: 1.6, puff: 1.6, sleeve: 1.4, cat: 1.5, headband: 1.4 }; // 精細模式：近看會見到折角的部位加密
export function surf(o) {
  let nu, nv;
  if (HD || o.name === 'head' || o.exact) {
    const fine = HD && !o.exact ? (FINE[o.name] ?? 1) : 1;
    nu = Math.round(o.nu * fine);
    nv = Math.round(o.nv * fine);
  } else if (FAST) {
    const isFrill = o.name === 'ruffle1' || o.name === 'ruffle2';
    const isHair = o.name === 'bang' || o.name === 'tail' || o.name === 'hair_cap' || o.name === 'shock';
    const kU = isFrill ? 0.36 : o.name === 'cuff' ? 0.28 : isHair ? 0.42 : o.nu >= 300 ? 0.25 : o.nu >= 100 ? 0.34 : 0.42;
    const kV = isFrill ? 0.42 : isHair ? 0.44 : o.nv >= 40 ? 0.36 : 0.48;
    nu = Math.max(o.closed ? Math.min(o.nu, 8) : Math.min(o.nu, 2), Math.round(o.nu * kU));
    nv = Math.max(Math.min(o.nv, 2), Math.round(o.nv * kV));
  } else {
    const isFrill = o.name === 'ruffle1' || o.name === 'ruffle2';
    const kU = isFrill ? 0.55 : o.name === 'cuff' ? 0.45 : o.nu >= 300 ? 0.38 : o.nu >= 100 ? 0.48 : 0.55;
    const kV = isFrill ? 0.6 : o.nv >= 40 ? 0.5 : 0.62;
    nu = Math.max(o.closed ? Math.min(o.nu, 10) : Math.min(o.nu, 2), Math.round(o.nu * kU));
    nv = Math.max(Math.min(o.nv, 2), Math.round(o.nv * kV));
  }
  const { S, closed = false, thick = 0, ext = false } = o, P = [], N = [], TU = [], TV = [], W = nu + 1;
  const e = 1e-3, cu = (u) => (closed || ext ? u : clamp(u, 0, 1)), cv = (v) => clamp(v, 0, 1);
  // 第一趟：只呼叫一次 S(u,v) 建立格點；所有非退化格點直接由鄰格差分求切線與法線，省去 ~99% 多餘曲面求值
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    P.push(V(S(closed && i === nu ? 0 : i / nu, j / nv)));
  }
  const fastN = nu >= 4 && nv >= 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    let a, b, n;
    if (fastN) {
      const iL = i === 0 ? (closed ? nu - 1 : 0) : i - 1;
      const iR = i === nu ? (closed ? 1 : nu) : i + 1;
      const jD = j === 0 ? 0 : j - 1;
      const jU = j === nv ? nv : j + 1;
      a = P[j * W + iR].clone().sub(P[j * W + iL]);
      b = P[jU * W + i].clone().sub(P[jD * W + i]);
      n = new THREE.Vector3().crossVectors(a, b);
    }
    if (!n || n.lengthSq() < 1e-12) {
      const u = i / nu, v = j / nv;
      a = V(S(cu(u + e), v)).sub(V(S(cu(u - e), v)));
      b = V(S(u, cv(v + e))).sub(V(S(u, cv(v - e))));
      n = new THREE.Vector3().crossVectors(a, b);
      if (n.lengthSq() < 1e-14) {
        const v2 = cv(v + (v < 0.5 ? 0.02 : -0.02)), u2 = clamp(u, 0.02, 0.98);
        n.crossVectors(V(S(cu(u2 + e), v2)).sub(V(S(cu(u2 - e), v2))), V(S(u2, cv(v2 + e))).sub(V(S(u2, cv(v2 - e)))));
      }
    }
    N.push(n.normalize()); TU.push(a.normalize()); TV.push(b.normalize());
  }
  if (o.smoothN) { // 法線平滑：雙緩衝 Float32Array 零配置切換，避免每回 slice 產生大量 GC
    const iters = FAST ? Math.min(o.smoothN, 24) : LIGHT ? Math.min(o.smoothN, 48) : o.smoothN;
    let A = new Float32Array(N.length * 3), B = new Float32Array(N.length * 3);
    N.forEach((n, k) => { A[k * 3] = n.x; A[k * 3 + 1] = n.y; A[k * 3 + 2] = n.z; });
    B.set(A);
    const rowLen = W * 3, lastRow = nv * rowLen;
    for (let q = 0; q < iters; q++) {
      if (o.tipDown) A.copyWithin(lastRow, lastRow - rowLen, lastRow);
      B.set(A.subarray(0, rowLen), 0);
      B.set(A.subarray(lastRow, lastRow + rowLen), lastRow);
      for (let j = 1; j < nv; j++) for (let i = 0; i <= nu; i++) {
        const k = (j * W + i) * 3, l = (j * W + (i === 0 ? (closed ? nu - 1 : 0) : i - 1)) * 3, r = (j * W + (i === nu ? (closed ? 1 : nu) : i + 1)) * 3, u = k - rowLen, d = k + rowLen;
        const x = A[k] + A[l] + A[r] + A[u] + A[d], y = A[k + 1] + A[l + 1] + A[r + 1] + A[u + 1] + A[d + 1], z = A[k + 2] + A[l + 2] + A[r + 2] + A[u + 2] + A[d + 2], m = 1 / (Math.hypot(x, y, z) || 1);
        B[k] = x * m; B[k + 1] = y * m; B[k + 2] = z * m;
      }
      const tmp = A; A = B; B = tmp;
    }
    N.forEach((n, k) => n.set(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]));
  }
  let s = 0;
  for (let j = 0; j <= nv; j++) {
    const c = new THREE.Vector3(); for (let i = 0; i < nu; i++) c.addScaledVector(P[j * W + i], 1 / nu);
    for (let i = 0; i < nu; i++) { const k = j * W + i, r = o.ref ? V(o.ref) : closed ? c : new THREE.Vector3(0, P[k].y, 0); s += N[k].dot(P[k].clone().sub(r)); }
  }
  const sg = (s < 0 ? -1 : 1) * (o.flip ? -1 : 1); N.forEach((n) => n.multiplyScalar(sg));
  if (o.tipDown) for (let i = 0; i <= nu; i++) N[nv * W + i].copy(N[(nv - 1) * W + i]).add(new THREE.Vector3(0, -o.tipDown, 0)).normalize(); // 收尖端的外框法線朝下，避免描邊刺穿
  const pos = [], nor = [], out = [], bias = [], uv = [], idx = [];
  const push = (p, n, q, i, j, inner) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); const lw = (o.lineV ? o.lineV(j / nv) : 1) * (o.lineU ? o.lineU(i / nu) : 1); out.push(q.x * lw, q.y * lw, q.z * lw);
    bias.push(typeof o.bias === 'function' ? o.bias(i / nu, j / nv, n, inner) : o.bias ?? 0); const t = o.uv ? o.uv(i / nu, j / nv, p) : [i / nu, 1 - j / nv]; uv.push(t[0], t[1]); };
  const layer = (off, sn) => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * W + i, n = N[k].clone().multiplyScalar(sn), q = n.clone();
    if (thick) { if (!closed) { if (i === 0) q.sub(TU[k]); if (i === nu) q.add(TU[k]); } if (j === 0) q.sub(TV[k]); if (j === nv) q.add(TV[k]); q.normalize(); }
    push(P[k].clone().addScaledVector(N[k], off * (o.thickV ? o.thickV(j / nv) : 1)), n, q, i, j, sn < 0); } };
  const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);
  // 判斷繞序是否與法線一致
  const mj = nv >> 1, mi = nu >> 1, k0 = mj * W + mi, t = new THREE.Vector3().crossVectors(P[k0 + 1].clone().sub(P[k0]), P[Math.min(k0 + W, P.length - 1)].clone().sub(P[k0]));
  const cw = o.wind ?? t.dot(N[k0]) < 0; // wind：形狀在正中央剛好打摺時，由呼叫的人指定
  layer(0, 1); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; cw ? quad(a, a + W, a + 1, a + W + 1) : quad(a, a + 1, a + W, a + W + 1); }
  if (thick) {
    const B = P.length; layer(-thick, -1);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = B + j * W + i; cw ? quad(a, a + 1, a + W, a + W + 1) : quad(a, a + W, a + 1, a + W + 1); }
    const rim = (a, b, f) => (f !== cw ? quad(a, b, a + B, b + B) : quad(b, a, b + B, a + B));
    for (let i = 0; i < nu; i++) { rim(i, i + 1, false); rim(nv * W + i, nv * W + i + 1, true); }
    if (!closed) for (let j = 0; j < nv; j++) { rim(j * W, (j + 1) * W, true); rim(j * W + nu, (j + 1) * W + nu, false); }
  }
  for (const [on, j, f] of [[o.cap0, 0, 1], [o.cap1, nv, -1]]) if (on) {
    const c = new THREE.Vector3(), B = pos.length / 3; for (let i = 0; i < nu; i++) c.addScaledVector(P[j * W + i], 1 / nu);
    const n = TV[j * W].clone().multiplyScalar(-f); push(c, n, n, 0, j); for (let i = 0; i <= nu; i++) push(P[j * W + i], n, N[j * W + i], i, j);
    for (let i = 0; i < nu; i++) (f > 0) !== cw ? idx.push(B, B + 2 + i, B + 1 + i) : idx.push(B, B + 1 + i, B + 2 + i);
  }
  const m = emit(pos, nor, out, bias, uv, idx, o);
  m.userData.grid = [nu, nv];
  return m;
}
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
/** 逐列輪廓表 [row, 中心x, 半寬, 前z, 後z, (超橢圓次數)]；at(角度°, row, 外擴)；0° 為正前方 */
export function profile(rows, bump) {
  const f = table(rows.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5] ?? 2.2]));
  const row = recent((r) => f.map((g) => g(r)));
  const at = (th, r, off = 0) => {
    const [cx, hw, zf, zb, k] = row(r), a = th * D2R, zc = (zf + zb) / 2, rz = (zf - zb) / 2;
    const p = [cx + (hw + off) * spow(Math.sin(a), 2 / k), r, zc + (rz + off) * spow(Math.cos(a), 2 / k)];
    if (bump) p[2] += bump(p[0], r, Math.cos(a)); return p;
  };
  return { at, f, r0: rows[0][0], r1: rows[rows.length - 1][0] };
}
export const loft = (pr, o) => { const r0 = o.r0 ?? pr.r0, r1 = o.r1 ?? pr.r1, mx = o.sx ?? 1; return surf({ nu: 48, nv: 32, closed: true, ...o, S: (u, v) => {
  const th = u * 360, a = typeof r0 === 'function' ? r0(th) : r0, b = typeof r1 === 'function' ? r1(th) : r1; const p = pr.at(th, mix(a, b, v), o.off ?? 0); p[0] *= mx; return p; } }); };
/** 管狀：pts=[x,row,z,rx,rz]，rx 在 xy 平面內、rz 約為 z 向 */
export function tubeS(pts, ref = [0, 0, 1]) {
  const c = catmull(pts), R = new THREE.Vector3(...ref);
  return (u, v) => {
    const p = c(v), t = V(c(Math.min(1, v + 1e-3))).sub(V(c(Math.max(0, v - 1e-3)))).normalize();
    const b = R.clone().addScaledVector(t, -R.dot(t)).normalize(), n = new THREE.Vector3().crossVectors(b, t), a = u * Math.PI * 2;
    const q = V(p).addScaledVector(n, Math.max(0, p[3]) * Math.cos(a)).addScaledVector(b, Math.max(0, p[4]) * Math.sin(a)); return [q.x, GROUND - q.y, q.z];
  };
}
export const tube = (pts, o = {}) => surf({ nu: 20, nv: pts.length * 6, closed: true, ...o, S: (() => { const s = tubeS(pts, o.dir), m = o.sx ?? 1; return (u, v) => { const p = s(u, v); p[0] *= m; return p; }; })() });
export const mirrorAt = (at, s) => (a, b, c) => { const p = at(a, b, c); return [p[0] * s, p[1], p[2]]; };
export const normalAt = (at, a, b) => { const e = 0.05, A = V(at(a + e, b)).sub(V(at(a - e, b))), B = V(at(a, b + e)).sub(V(at(a, b - e))); const n = A.cross(B).normalize(); return n; };
/** 貼著曲面走的帶子；path 為曲面參數；w 寬(數字或 t=>寬)；out 為朝外參考點 */
export function strap(at, path, w, o = {}) {
  const c = catmull(path), off = typeof o.off === 'function' ? o.off : () => o.off ?? 2, fixed = typeof o.ref === 'function' ? null : o.ref ? V(o.ref) : null;
  const W = typeof w === 'function' ? w : () => w;
  const fr = (t) => { const q = c(t), p = V(at(q[0], q[1])), a = c(Math.min(1, t + 2e-3)), b = c(Math.max(0, t - 2e-3)); const T = V(at(a[0], a[1])).sub(V(at(b[0], b[1]))).normalize();
    const n = normalAt(at, q[0], q[1]), r = fixed ?? (typeof o.ref === 'function' ? V(o.ref(t)) : new THREE.Vector3(0, p.y, 0)); if (n.dot(p.clone().sub(r)) < 0) n.negate(); return { p, n, s: new THREE.Vector3().crossVectors(n, T).normalize() }; };
  return surf({ nu: o.lens ? 8 : 2, nv: o.n ?? path.length * 8, thick: o.thick ?? 2.5, ...o, ref: typeof o.ref === 'function' ? o.ref(0.5) : o.ref, S: (u, v) => { const f = fr(v), k = 2 * u - 1;
    const q = f.p.addScaledVector(f.n, off(v) + (o.lens ?? 0) * (1 - k * k)).addScaledVector(f.s, (W(v) * k) / 2); return [q.x, GROUND - q.y, q.z]; } });
}
export const leaf = (w, p = 0.5) => (t) => w * Math.pow(Math.sin(Math.PI * Math.pow(t, p)), 0.9);
export const taper = (w) => (t) => w * (1 - t) ** 0.8;
export const ink = (at, path, w = 3, o = {}) => strap(at, path, typeof w === 'number' ? leaf(w * (o.mat ? 1 : 0.62), o.p ?? 0.6) : w, { mat: M.ink, line: 0, thick: 0, off: 1, name: 'ink', ...o });
/** 任意 three 幾何 -> 套描邊屬性；m 為 Matrix4（y 向上的模型座標） */
export function solid(g, m, o = {}) {
  g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, H = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(2)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = H.get(k) ?? new THREE.Vector3(); v.add(new THREE.Vector3().fromBufferAttribute(n, i)); H.set(k, v); }
  H.forEach((v) => v.normalize()); const out = []; for (let i = 0; i < p.count; i++) { const v = H.get(key(i)); out.push(v.x, v.y, v.z); if (o.smooth) n.setXYZ(i, v.x, v.y, v.z); }
  g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('aBias', new THREE.Float32BufferAttribute(new Array(p.count).fill(o.bias ?? 0), 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.count * 2).fill(0), 2)); return add(g, o);
}
/** 在點 p 建立座標框：z=法線 n，y 盡量朝上 */
export function frame(p, n, up = [0, 1, 0], s = 1) { const z = n.clone().normalize(), u = new THREE.Vector3(...up), x = new THREE.Vector3().crossVectors(u, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(s, s, s)).setPosition(V(p)); }
export const T = (x, y, z, sx = 1, sy = sx, sz = sx, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rz), new THREE.Vector3(sx, sy, sz));
export { THREE };
