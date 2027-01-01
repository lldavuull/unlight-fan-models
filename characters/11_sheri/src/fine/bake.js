// 光影的事先計算：每個頂點被周圍遮住多少（縫隙、領子下、頭髮之間自然變暗），以及主光的投影。
import { THREE } from '../lib.js';
const depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){}' });
export const depthRT = (w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); t.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); return t; };
/** 會擋光的零件合成一個大網格，算深度時一次畫完。at(零件)：有自己位置的（配件）回傳 Matrix4，沒有就不用給 */
export function casters(meshes, at) {
  let nv = 0, ni = 0; for (const m of meshes) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), I = new Uint32Array(ni); let a = 0, b = 0;
  for (const m of meshes) { const g = m.geometry, p = g.attributes.position, x = g.index?.array, n = x ? x.length : p.count; P.set(p.array, a * 3); const e = at?.(m)?.elements; if (e) for (let i = a * 3; i < (a + p.count) * 3; i += 3) { const x0 = P[i], y0 = P[i + 1], z0 = P[i + 2]; P[i] = e[0] * x0 + e[4] * y0 + e[8] * z0 + e[12]; P[i + 1] = e[1] * x0 + e[5] * y0 + e[9] * z0 + e[13]; P[i + 2] = e[2] * x0 + e[6] * y0 + e[10] * z0 + e[14]; } for (let i = 0; i < n; i++) I[b + i] = (x ? x[i] : i) + a; a += p.count; b += n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); const m = new THREE.Mesh(g, depthMat), S = new THREE.Scene(); m.frustumCulled = false; S.add(m); return S;
}
export function drawDepth(R, S, cam, rt) { const old = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.clear(true, true, false); R.render(S, cam); R.setRenderTarget(old); R.autoClear = ac; }
/** 從方向 d 看過去、剛好框住整個人的正交相機（模型單位） */
const C0 = new THREE.Vector3(0, 735, -8);
export function lightCam(d, half = [560, 800], at = C0, deep = 1200) { // at：對準哪裡；deep：前後各看多深（帶著黑犬時要放大）
  const [w, h] = half, c = new THREE.OrthographicCamera(-w, w, h, -h, 1, 2 * deep), up = Math.abs(d.y) > 0.98; c.up.set(0, up ? 0 : 1, up ? 1 : 0); c.position.copy(at).addScaledVector(d, deep); c.lookAt(at); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c;
}
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export const lightMat = (c) => new THREE.Matrix4().multiplyMatrices(BIAS, c.projectionMatrix).multiply(c.matrixWorldInverse);

/** 每個頂點的遮蔽。回傳 { tex, base: Map(mesh→起點) }；rgb＝沒被擋住的平均方向、a＝亮度 0～1 */
export function bakeAO(R, S, meshes, N = 128, size = 4096) {
  let n = 0; const base = new Map(); for (const m of meshes) { base.set(m, n); n += m.geometry.attributes.position.count; }
  const W = 2048, H = Math.ceil(n / W), P = new Float32Array(n * 3), Q = new Float32Array(n * 3);
  for (const m of meshes) { const b = base.get(m) * 3; P.set(m.geometry.attributes.position.array, b); Q.set(m.geometry.attributes.normal.array, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
  const D = depthRT(size, size), rt = (type) => new THREE.WebGLRenderTarget(W, H, { type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), out = rt(THREE.FloatType);
  const mat = new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false, uniforms: { uD: { value: D.depthTexture }, uLP: { value: new THREE.Matrix4() }, uDir: { value: new THREE.Vector3() }, uWH: { value: new THREE.Vector2(W, H) } },
    vertexShader: `uniform mat4 uLP; uniform highp sampler2D uD; uniform vec3 uDir; uniform vec2 uWH; varying vec4 vO;
      void main(){ int id=gl_VertexID, w=int(uWH.x); vec2 t=(vec2(id%w,id/w)+.5)/uWH*2.-1.; float c=dot(normal,uDir); vO=vec4(0.);
        if(c>0.){ vec4 q=uLP*vec4(position+normal*.55+uDir*.5,1.); float v=0.; vec2 e=.75/vec2(textureSize(uD,0)); for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1)*2.-1.; v+=step(q.z-.00012,textureLod(uD,q.xy+o*e,0.).r); } vO=vec4(uDir,1.)*(v*.25*c); }
        gl_Position=vec4(t,0.,1.); gl_PointSize=1.; }`, fragmentShader: 'varying vec4 vO; void main(){ gl_FragColor=vO; }' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; const S2 = new THREE.Scene(); S2.add(pts); const cam2 = new THREE.Camera(), ac = R.autoClear, up = new THREE.Vector3(0, 1, 0); let sum = 0;
  R.setClearColor(0, 0); R.setRenderTarget(out); R.clear(true, false, false); R.autoClear = false;
  for (let i = 0; i < N; i++) { // 平均分布在整個球面上的方向
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), c = lightCam(d, [800, 800]);
    drawDepth(R, S, c, D); mat.uniforms.uLP.value.copy(lightMat(c)); mat.uniforms.uDir.value.copy(d); R.setRenderTarget(out); R.render(S2, cam2); sum += Math.max(0, d.dot(up)); }
  const fin = rt(THREE.HalfFloatType), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: out.texture }, k: { value: 1 / sum } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform float k; void main(){ gl_FragColor=texelFetch(t,ivec2(gl_FragCoord.xy),0)*k; }' })); q.frustumCulled = false; // 除以總權重
  const S3 = new THREE.Scene(); S3.add(q); R.setRenderTarget(fin); R.render(S3, cam2); R.setRenderTarget(null); R.autoClear = ac; out.dispose(); D.dispose(); g.dispose(); mat.dispose();
  return { tex: fin.texture, base, n };
}
