// 網頁 Viewer：畫面、按鈕、檢視模式，以及給量測工具用的 window.kit。
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { body, colors, hair, head, mouths, name } from './shape.js';
import { THREE, U, root } from './lib.js';
import * as face from './face.js'; import './ears.js'; import { capGrid } from './hair.js'; import { FORMS, PARTS, PART_OF, form, headOnly, part, setForm, startForm } from './forms.js';
import { rows, skinZ, skinAt } from './skin.js';
import { setupViews } from './views.js'; import { rig } from './rig.js';
document.title = name + ' 3D';
import { buildBody } from './body.js'; if (body && !headOnly) buildBody();
setForm(startForm);
const S = 0.01, mid = body ? (body.ground - 131) / 2 : 0; root.scale.setScalar(S); root.position.y = mid * S;
const scene = new THREE.Scene(); scene.add(root); scene.background = new THREE.Color(0xf4f2f6);
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.appendChild(R.domElement);
const cam = new THREE.PerspectiveCamera(24, 1, 0.4, 200), ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.minDistance = 3; ctl.maxDistance = 90;
const sun = { yaw: 0, follow: false }, light = (c) => { const d = c.getWorldDirection(new THREE.Vector3()); U.uBack.value = sun.follow ? 1 : 0.3; U.uLight.value.set(-0.45, 0.6, 0.8).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), (sun.follow ? Math.atan2(-d.x, -d.z) : 0) + sun.yaw); }; // 預設光線固定，不隨鏡頭轉
const view = (az, el, dist, y) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, t = (mid - y) * S; ctl.target.set(0, t, 0); cam.position.set(dist * Math.sin(a) * Math.cos(e), t + dist * Math.sin(e), dist * Math.cos(a) * Math.cos(e)); ctl.update(); };
const far = body ? 36 : 9, V = { 臉部: [0, 2, 8.4, -14], 臉斜: [35, 3, 8.4, -14], 臉側: [90, 2, 8.4, -14], 背面: [180, 3, 8.4, -14], ...(body ? { 全身: [0, 3, far, mid], 全身斜: [35, 6, far, mid], 上半身: [15, 4, 18, 190] } : {}) };
const bar = document.getElementById('bar'); let spin = false;
const btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => f(b); bar.appendChild(b); return b; };
for (const k in V) btn(k, () => view(...V[k]));
btn('光線：固定', (b) => { sun.follow = !sun.follow; b.textContent = sun.follow ? '光線：跟隨鏡頭' : '光線：固定'; b.classList.toggle('on', sun.follow); }); btn('自動旋轉', (b) => { spin = !spin; b.classList.toggle('on', spin); });
{ const W = [['細', 0.85], ['中', 1.3], ['粗', 1.9], ['關', 0]]; let i = 1; btn('描邊：中', (b) => { i = (i + 1) % W.length; U.uLine.value = W[i][1]; b.textContent = '描邊：' + W[i][0]; b.classList.toggle('on', !!W[i][1]); }).classList.add('on'); }
let views; const row = document.createElement('div'); row.id = 'faces'; bar.prepend(row); const first = Object.keys(face.expressions)[0];
window.setFace = (e) => { const add = face.setFace(e); if (add.length) views?.adopt(add); rig.refresh(); for (const c of row.children) c.classList.toggle('on', c.textContent === e); return add; };
for (const k of Object.keys(face.expressions)) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { window.setFace(k); follow(k); }; row.appendChild(b); }
window.setFace(first);
const forms = document.createElement('div'); forms.id = 'forms'; bar.prepend(forms);
/** 瀏海分邊：左分、右分。link＝選表情時，自動換成那張官方圖的那一邊 */
const parts = document.createElement('div'); parts.id = 'parts'; forms.after(parts); let link = true; const mark = () => { parts.style.display = FORMS[form].fringe ? '' : 'none'; for (const c of parts.children) if (c.textContent in PARTS) c.classList.toggle('on', c.textContent === part); };
window.setPart = (p) => { const add = setForm(form, p); if (add.length) views?.adopt(add); rig.refresh(); mark(); }; const follow = (e) => { if (link && FORMS[form].fringe && PART_OF[e] && PART_OF[e] !== part) window.setPart(PART_OF[e]); };
for (const p in PARTS) { const b = document.createElement('button'); b.textContent = p; b.title = '瀏海開口在畫面' + p[0] + '邊，官方圖：' + PARTS[p].from; b.onclick = () => window.setPart(p); parts.appendChild(b); }
{ const b = document.createElement('button'); b.textContent = '換表情時跟著換邊'; b.title = '打開時，選表情會自動換成那張官方圖的分邊'; b.classList.add('on'); b.onclick = () => { link = !link; b.classList.toggle('on', link); }; parts.appendChild(b); } mark();
window.setForm = (n, auto = true) => { rig.setPose(null); const add = setForm(n), F = FORMS[form]; if (add.length) { views?.adopt(add); rig.refresh(); } window.setFace(auto ? F.face : face.current); if (auto && !n.includes('／')) follow(F.face); for (const c of forms.children) c.classList.toggle('on', c.textContent === form); mark(); window.setPose?.(auto ? F.pose ?? null : null); };
for (const n in FORMS) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { b.textContent = '建置中…'; setTimeout(() => { b.textContent = n; window.setForm(n); }, 30); }; b.classList.toggle('on', n === startForm); forms.appendChild(b); }
const rigs = document.createElement('div'); rigs.id = 'poses'; bar.prepend(rigs); // 姿勢、頭髮飄動、下載
{ const B = [], add = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => f(b); rigs.appendChild(b); return b; }; window.setPose = (n) => { rig.setPose(n); B.forEach((b) => b.classList.toggle('on', b.textContent === rig.pose)); };
  for (const n in rig.POSES) B.push(add(n, () => window.setPose(rig.pose === n ? null : n)));
  add('頭髮飄動', (b) => { rig.drift(!rig.drifting); b.classList.toggle('on', rig.drifting); }); add('下載 GLB', async (b) => { b.textContent = '匯出中…'; await new Promise((f) => setTimeout(f, 30)); const q = rig.pose; rig.setPose(null); const { glb } = await rig.glb(); if (q) rig.setPose(q); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })); a.download = name + '.glb'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); b.textContent = '下載 GLB'; }); }
const fit = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', fit); fit(); view(...V.臉斜);
const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), eye = () => { if (!views.st.ortho) return cam; const h = cam.position.distanceTo(ctl.target) * Math.tan((cam.fov * Math.PI) / 360); oc.left = -h * cam.aspect; oc.right = h * cam.aspect; oc.top = h; oc.bottom = -h; oc.position.copy(cam.position); oc.quaternion.copy(cam.quaternion); oc.updateProjectionMatrix(); oc.updateMatrixWorld(); return oc; };
const panel = document.getElementById('panel'); views = setupViews(root, scene, panel, { canvas: R.domElement, light: sun, camera: () => eye(), dpr: R.getPixelRatio(), name });
document.getElementById('fold').onclick = () => panel.classList.toggle('shut');
R.setAnimationLoop(() => { if (window.paused) return; if (spin) { const p = cam.position.clone().sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.008); cam.position.copy(ctl.target).add(p); } ctl.update(); light(cam); rig.tick(performance.now() / 1000); views.tick(cam.position.distanceTo(ctl.target)); R.render(scene, eye()); });

// ---------- 給量測工具用 ----------
/** 正投影拍照。shots：[方位角, 仰角, 中心x, 中心y, 寬, 高, 輸出寬]，單位＝模型單位、中心以兩眼中點為原點。回傳 data URL */
const shot = (list, cols = 4, type = 'image/png', q) => {
  const im = list.map(([az, el, cx, cy, w, h, W]) => { const H = Math.round((W * h) / w), rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4 }), c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 9000), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, s0 = root.scale.x, p0 = root.position.y;
    root.scale.setScalar(1); root.position.y = 0; root.updateMatrixWorld(true); const D = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), X = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), Y = new THREE.Vector3().crossVectors(D, X); c.position.copy(D).multiplyScalar(4000).addScaledVector(X, cx).addScaledVector(Y, -cy); c.up.copy(Y); c.lookAt(c.position.clone().sub(D)); c.updateMatrixWorld(true); light(c);
    R.setRenderTarget(rt); R.render(scene, c); const b = new Uint8Array(W * H * 16); R.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, b); R.setRenderTarget(null); rt.dispose(); root.scale.setScalar(s0); root.position.y = p0; root.updateMatrixWorld(true);
    const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const g = k.getContext('2d'), d = g.createImageData(W * 2, H * 2); for (let y = 0; y < H * 2; y++) d.data.set(b.subarray((H * 2 - 1 - y) * W * 8, (H * 2 - y) * W * 8), y * W * 8); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; g.putImageData(d, 0, 0); return [k, W, H]; });
  cols = Math.min(cols, im.length); const cw = Math.max(...im.map((i) => i[1])), ch = Math.max(...im.map((i) => i[2])), o = document.createElement('canvas'); o.width = cw * cols; o.height = ch * Math.ceil(im.length / cols); const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); im.forEach(([k, w, h], i) => g.drawImage(k, (i % cols) * cw, Math.floor(i / cols) * ch, w, h)); return o.toDataURL(type, q);
};
/** 每個部位塗成一種純色再拍（看得到的才算數，被頭髮擋住的不算）。map：部位名 -> [r,g,b]，沒列到的是灰色 */
const idshot = (list, map, hide = []) => { const keep = [], off = []; root.traverse((m) => { if (!m.isMesh || !m.visible) return; if (m.name.endsWith('_line') || hide.includes(m.name)) { m.visible = false; off.push(m); return; } const o = m.material, c = (map[m.name] ?? [128, 128, 128]).map((v) => v / 255); keep.push([m, o]);
    m.material = new THREE.ShaderMaterial({ side: o.side, polygonOffset: o.polygonOffset, polygonOffsetFactor: o.polygonOffsetFactor, polygonOffsetUnits: o.polygonOffsetUnits, uniforms: { uB: { value: new THREE.Vector3(...c) } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uB; void main(){ gl_FragColor=vec4(uB,1.); }' }); });
  const bg = scene.background; scene.background = new THREE.Color(0x808080); const u = shot(list, 4); scene.background = bg; for (const [m, o] of keep) { m.material.dispose(); m.material = o; } off.forEach((m) => (m.visible = true)); return u; };
/** 藏起某些部位拍照 */
const without = (names, f) => { const L = []; root.traverse((m) => { if (m.isMesh && m.visible && names.includes(m.name)) { m.visible = false; L.push(m); } }); try { return f(); } finally { L.forEach((m) => (m.visible = true)); } };
window.kit = { name, rig, lines: { jaw: head.jaw, profile: head.profile, cap: hair.cap.rows }, THREE, root, face, mouths, colors, shot, idshot, without, skinZ, skinAt, view, landmarks: face.landmarks, first, width: (y) => rows.W(y), capGrid, surface: (x0, x1, y0, y1, step) => { const o = []; for (let y = y0; y <= y1; y += step) { const r = []; for (let x = x0; x <= x1; x += step) r.push(+skinZ(x, y).toFixed(3)); o.push(r); } return o; } };
document.getElementById('wait')?.remove(); window.ready = true;
