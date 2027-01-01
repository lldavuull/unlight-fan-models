// 檢查用：把每個零件畫成編號色，或畫成離鏡頭多遠，讓 OpenCV 讀到精確的數值（tools/cv/defects.py）。不經過上色、描邊、反鋸齒。
import { THREE, root } from './lib.js';
const VERT = 'varying float vD; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }';
const FRAG = { id: 'uniform vec2 u; void main(){ gl_FragColor=vec4(u/255.,gl_FrontFacing?1.:.5,1.); }', // 紅、綠：第幾個零件；藍：正面或背面
  depth: 'varying float vD; void main(){ float t=floor(clamp((vD-1500.)/2000.,0.,.99999)*16777216.), r=floor(t/65536.), g=floor((t-r*65536.)/256.); gl_FragColor=vec4(r/255.,g/255.,(t-r*65536.-g*256.)/255.,1.); }' }; // 1500～3500 單位，分成三個位元組
/** partShot([方位, 仰角, 中心 x, 中心列, 寬, 高, 輸出寬], 'id' 或 'depth', 只畫哪些名字) → PNG 的 data URL */
export function setupPartShot(R) {
  window.partNames = () => root.children.map((m) => m.name);
  window.partShot = ([az, el, cx, row, w, h, W], mode = 'id', keep = null) => { const H = Math.round((W * h) / w), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 6000), D = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    cam.position.copy(D).multiplyScalar(2500).add(new THREE.Vector3(cx * Math.cos(a), 1497 - row, -cx * Math.sin(a))); cam.lookAt(cam.position.clone().sub(D)); cam.updateMatrixWorld(true);
    const s = root.scale.x, y0 = root.position.y, rt = new THREE.WebGLRenderTarget(W, H, { samples: 0, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), was = [], made = []; root.scale.setScalar(1); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    root.children.forEach((m, i) => { const o = m.material; was.push([m, o, m.visible, m.children.map((k) => k.visible)]); if (!m.visible || o.visible === false || (keep && !keep.includes(m.name))) { m.visible = false; return; } m.children.forEach((k) => (k.visible = false));
      m.material = new THREE.ShaderMaterial({ side: o.side, polygonOffset: o.polygonOffset, polygonOffsetFactor: o.polygonOffsetFactor, polygonOffsetUnits: o.polygonOffsetUnits, uniforms: { u: { value: new THREE.Vector2((i + 1) & 255, (i + 1) >> 8) } }, vertexShader: VERT, fragmentShader: FRAG[mode] }); made.push(m.material); });
    const c0 = R.getClearColor(new THREE.Color()), a0 = R.getClearAlpha(), b = new Uint8Array(W * H * 4); R.setClearColor(0, 1); R.setRenderTarget(rt); R.clear(); R.render(root, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, b); R.setRenderTarget(null); R.setClearColor(c0, a0); rt.dispose();
    for (const [m, o, v, k] of was) { m.material = o; m.visible = v; m.children.forEach((q, i) => (q.visible = k[i])); } root.scale.setScalar(s); root.position.set(0, y0, 0); root.updateMatrixWorld(true); made.forEach((m) => m.dispose());
    const v = document.createElement('canvas'), g = v.getContext('2d'); v.width = W; v.height = H; const d = g.createImageData(W, H); for (let y = 0; y < H; y++) d.data.set(b.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; g.putImageData(d, 0, 0); return v.toDataURL('image/png'); };
}
