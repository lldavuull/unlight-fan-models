// 正投影拍照與塗色拍照：量測工具和算預覽圖用。
import { THREE, root } from './lib.js';

export function setupShoot({ R, scene, light }) {
  /** shots：[方位角, 仰角, 中心x, 中心y, 寬, 高, 輸出寬]，單位＝模型單位、中心以兩眼中點為原點。回傳 data URL */
  const shot = (list, cols = 4, type = 'image/png', q) => {
    const im = list.map(([az, el, cx, cy, w, h, W]) => {
      const H = Math.round((W * h) / w), rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4 }), c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 9000), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, s0 = root.scale.x, p0 = root.position.y;
      root.scale.setScalar(1); root.position.y = 0; root.updateMatrixWorld(true);
      const D = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), X = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), Y = new THREE.Vector3().crossVectors(D, X);
      c.position.copy(D).multiplyScalar(4000).addScaledVector(X, cx).addScaledVector(Y, -cy); c.up.copy(Y); c.lookAt(c.position.clone().sub(D)); c.updateMatrixWorld(true); light(c);
      R.setRenderTarget(rt); R.render(scene, c); const b = new Uint8Array(W * H * 16); R.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, b); R.setRenderTarget(null); rt.dispose();
      root.scale.setScalar(s0); root.position.y = p0; root.updateMatrixWorld(true);
      const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const g = k.getContext('2d'), d = g.createImageData(W * 2, H * 2);
      for (let y = 0; y < H * 2; y++) d.data.set(b.subarray((H * 2 - 1 - y) * W * 8, (H * 2 - y) * W * 8), y * W * 8);
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
      g.putImageData(d, 0, 0); return [k, W, H];
    });
    cols = Math.min(cols, im.length); const cw = Math.max(...im.map((i) => i[1])), ch = Math.max(...im.map((i) => i[2])), o = document.createElement('canvas'); o.width = cw * cols; o.height = ch * Math.ceil(im.length / cols);
    const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); im.forEach(([k, w, h], i) => g.drawImage(k, (i % cols) * cw, Math.floor(i / cols) * ch, w, h)); return o.toDataURL(type, q);
  };
  /** 每個部位塗成一種純色再拍。map：部位名 -> [r,g,b]，沒列到的是灰色 */
  const idshot = (list, map, hide = []) => {
    const keep = [], off = [];
    root.traverse((m) => { if (!m.isMesh || !m.visible) return; if (m.name.endsWith('_line') || hide.includes(m.name)) { m.visible = false; off.push(m); return; } const o = m.material, c = (map[m.name] ?? [128, 128, 128]).map((v) => v / 255); keep.push([m, o]);
      m.material = new THREE.ShaderMaterial({ side: o.side, polygonOffset: o.polygonOffset, polygonOffsetFactor: o.polygonOffsetFactor, polygonOffsetUnits: o.polygonOffsetUnits, uniforms: { uB: { value: new THREE.Vector3(...c) } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uB; void main(){ gl_FragColor=vec4(uB,1.); }' }); });
    const bg = scene.background; scene.background = new THREE.Color(0x808080); const u = shot(list, 4); scene.background = bg;
    for (const [m, o] of keep) { m.material.dispose(); m.material = o; } off.forEach((m) => (m.visible = true)); return u;
  };
  /** 藏起某些部位拍照 */
  const without = (names, f) => { const L = []; root.traverse((m) => { if (m.isMesh && m.visible && names.includes(m.name)) { m.visible = false; L.push(m); } }); try { return f(); } finally { L.forEach((m) => (m.visible = true)); } };
  return { shot, idshot, without };
}
