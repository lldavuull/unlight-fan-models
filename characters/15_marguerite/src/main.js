// 網頁：畫面、底部的分頁抽屜、檢視面板，以及給拍照與量測用的 window.kit。
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { body, name } from './shape.js';
import { THREE, U, root } from './lib.js';
import * as face from './face.js';
import './ears.js'; import './neck.js'; import { showBall } from './ball.js';
import './outfit/top.js'; import './outfit/skin.js'; import './outfit/coat.js'; import './outfit/trousers.js'; import './outfit/gloves.js'; import './outfit/shoes.js';
import { FORMS, FORM_OF, form, setForm } from './forms.js';
import { rig } from './rig/index.js';
import { skinZ } from './skin.js';
import { setupShoot } from './shoot.js';
import { setupViews } from './views.js';

const PLAIN = /plain/.test(location.hash); // #plain：直立站姿、不自動擺姿勢（檢查用）
const S = 0.01, MID = (body.ground - 140) / 2; root.scale.setScalar(S); root.position.y = MID * S;
const scene = new THREE.Scene(); scene.add(root); scene.background = new THREE.Color(0xf3f1ee);
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.appendChild(R.domElement);
const cam = new THREE.PerspectiveCamera(24, 1, 0.4, 200), ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.minDistance = 2.4; ctl.maxDistance = 90;
let dirty = true; const touch = () => (dirty = true); // 只有畫面會變的時候才重畫

// ---------- 光線：固定（跟官方圖一樣從左上前方來）或跟著鏡頭 ----------
const sun = { yaw: 0, follow: false }, right = new THREE.Vector3(), upv = new THREE.Vector3(), dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const light = (c) => { if (sun.follow) { c.getWorldDirection(dir).negate(); right.crossVectors(c.up, dir); right.lengthSq() < 1e-6 ? right.set(1, 0, 0) : right.normalize(); upv.crossVectors(dir, right).normalize(); U.uLight.value.copy(dir).addScaledVector(right, -0.3).addScaledVector(upv, 0.3).normalize(); U.uBack.value = 1; } else { U.uLight.value.set(-0.45, 0.6, 0.8).normalize().applyAxisAngle(Y, sun.yaw); U.uBack.value = 0.3; } };

// ---------- 鏡頭 ----------
const V = { 立繪: [0, 1, 44, 650], 正面: [0, 2, 44, 660], 斜前: [-38, 4, 44, 660], 側面: [-90, 3, 44, 660], 背面: [180, 4, 44, 660], 臉部: [0, 2, 9.4, -12], 臉斜: [-36, 3, 9.4, -12], 上半身: [-16, 3, 20, 190], 燕尾: [-142, 8, 24, 720], 手套: [-64, 6, 9, 560], 鞋子: [-44, 14, 8, 1340] };
const wide = () => Math.max(1, (0.62 * innerHeight) / innerWidth); let far = 1; // 直的畫面要退遠一點，左右才放得下
const view = (az, el, dist, y) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, t = (MID - y) * S, k = dist * (far = wide()); ctl.target.set(0, t, 0); cam.position.set(k * Math.sin(a) * Math.cos(e), t + k * Math.sin(e), k * Math.cos(a) * Math.cos(e)); ctl.update(); touch(); };
const go = (k) => { view(...V[k]); if (k === '手套' || k === '鞋子') { const m = rig.BONES.findIndex((b) => b.name === (k === '手套' ? 'rightHand' : 'rightFoot')), p = rig.binds.size ? rig.FK.P[m] : new THREE.Vector3(rig.BONES[m].p[0], -rig.BONES[m].p[1], rig.BONES[m].p[2]), q = new THREE.Vector3(p.x * S, p.y * S + root.position.y - (k === '手套' ? 0.3 : 0.1), p.z * S), d = q.clone().sub(ctl.target); ctl.target.copy(q); cam.position.add(d); ctl.update(); } };

// ---------- 底部的分頁與抽屜 ----------
const el = (t, p, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt) e.textContent = txt; p?.append(e); return e; };
const bar = document.getElementById('bar'), drawer = el('div', bar, 'shut'), dock = el('div', bar), tabs = {}, panes = {}; drawer.id = 'drawer'; dock.id = 'dock'; let open = '';
// 人要完整落在上方的型態按鈕和下面的按鈕（或抽屜）之間：goal＝畫面縮成幾成、往下移幾點，now＝目前動到哪裡。
// 預設視角下頭頂在畫面高度的 7%、鞋底在 94%；「月光」舉著手，最高點在 2.5%（新增舉手的姿勢要在 TOP 加一筆）
const TOP = { 月光: 0.025 }, goal = { s: 1, y: 0 }, now = { s: 1, y: 0 }, full = { s: 1, y: 0 };
const measure = () => { const at = (v) => innerHeight * (0.5 + (v - 0.5) / wide()), t = at(TOP[rig.pose] ?? 0.07), b = at(0.94), hi = forms.offsetTop + forms.offsetHeight + 4, lo = bar.offsetTop + (open ? drawer : dock).offsetTop - 4; goal.s = Math.max(0.4, Math.min(1, lo / b, (lo - hi) / (b - t))); goal.y = Math.max(0, hi - t * goal.s); };
const aim = () => (document.body.classList.contains('hush') ? full : goal);
const setTab = (id) => { open = open === id ? '' : id; drawer.classList.toggle('shut', !open); for (const k in tabs) { tabs[k].classList.toggle('on', k === open); tabs[k].setAttribute('aria-expanded', k === open); panes[k].classList.toggle('on', k === open); } measure(); };
const tab = (id, label) => { const b = el('button', dock, 'tab', label); b.onclick = () => setTab(id); tabs[id] = b; return (panes[id] = el('div', drawer, 'pane')); };
const group = (p, title) => { const g = el('div', p, 'grp'); el('span', g, 'glab', title); return el('div', g, 'grow'); };
const btn = (p, t, f, tip) => { const b = el('button', p, '', t); if (tip) b.title = tip; b.onclick = () => { f(b); touch(); }; return b; };
const forms = el('div', document.body); forms.id = 'forms'; forms.setAttribute('role', 'group'); forms.setAttribute('aria-label', '型態'); // 畫面上方
const pFace = tab('face', '表情'), pPose = tab('pose', '姿勢'), pView = tab('view', '視角'), pOpt = tab('opt', '畫風與設定');

// ---------- 表情 ----------
const FACES = [['立繪・L卡', [['立繪', '立繪'], ['觀察', 'L1'], ['思索', 'L2'], ['忍耐', 'L3'], ['睥睨', 'L5']]], ['R卡', [['沉思', 'R1'], ['倦容微笑', 'R2'], ['閉目', 'R3'], ['怔住', 'R5']]], ['技能', [['呼喊', '月光'], ['垂眼', '恍惚'], ['淺笑', '末日幻影'], ['決意', '地獄獵心獸']]], ['模型自設', [['平靜', '自設'], ['生氣', '自設'], ['驚訝', '自設'], ['疲憊', '自設'], ['冷笑', '自設'], ['笑開', '自設']]]];
const faceB = {}; let views = null; const first = Object.keys(face.expressions)[0];
window.setFace = (e) => { const add = face.setFace(e); setForm(form(), e); views?.adopt(add); rig.refresh(); for (const k in faceB) faceB[k].classList.toggle('on', k === e); touch(); return add; };
const formB = {}; window.setForm = (n) => { const add = setForm(n, face.current); views?.adopt(add); rig.refresh(); for (const k in formB) { formB[k].classList.toggle('on', k === n); formB[k].setAttribute('aria-pressed', k === n); } touch(); };
for (const n in FORMS) formB[n] = btn(forms, n, () => window.setForm(n), `瀏海的缺口在畫面${n[0]}邊：${FORMS[n].from}`);
const CARD = { 立繪: '立繪', 呼喊: '月光', 思索: '思索', 睥睨: '遮額' }; // 照官方圖擺的姿勢；其他表情用自然站姿
const LINK = { 姿勢: { on: true, tip: '打開時，選「立繪」「呼喊」「思索」「睥睨」會擺成那張官方圖的姿勢', go: (k, now) => setPose(CARD[k] ?? '自然', now) }, 型態: { on: true, tip: '打開時，左分、右分會跟著那張官方圖換；看不出分線的圖和自設的表情不換', go: (k) => FORM_OF[k] && window.setForm(FORM_OF[k]) } };
const match = (k, now) => { for (const t in LINK) if (LINK[t].on) LINK[t].go(k, now); };
{ const link = group(pFace, '連動'), wrap = el('div', pFace); wrap.id = 'faces';
  for (const t in LINK) { const L = LINK[t]; btn(link, `${t}：跟隨表情`, (b) => { L.on = !L.on; b.textContent = `${t}：${L.on ? '跟隨表情' : '自由'}`; b.classList.toggle('on', L.on); if (L.on) L.go(face.current); }, L.tip).classList.add('on'); }
  for (const [title, list] of FACES) { const row = group(wrap, title); for (const [k, src] of list) { const b = (faceB[k] = btn(row, k, () => { window.setFace(k); match(k); }, `參考來源：${src}${FORM_OF[k] ? `（${FORM_OF[k]}）` : ''}`)); el('small', b, '', src); } } }

// ---------- 姿勢 ----------
const poseB = {}, setPose = (n, now) => { rig.setPose(n, now); measure(); for (const k in poseB) poseB[k].classList.toggle('on', k === n); touch(); };
{ const g = group(pPose, '姿勢'); for (const n of rig.names) poseB[n] = btn(g, n, () => setPose(n)); const a = group(pPose, '動態與配件');
  btn(a, '飄動', (b) => { rig.setDrift(!rig.drifting); b.classList.toggle('on', rig.drifting); }, '頭髮、燕尾、領帶隨風擺動，加上呼吸起伏');
  btn(a, '隨行球', (b) => showBall(b.classList.toggle('on')), '立繪裡浮在身邊的機械球；關掉後匯出的 GLB 也不含它').classList.add('on');
  btn(a, '骨架', (b) => { rig.setBones(!rig.showing); b.classList.toggle('on', rig.showing); }, '藍＝人形骨、綠＝頭髮、橘＝燕尾與領帶'); }

// ---------- 視角 ----------
let spin = false; { const g = group(pView, '鏡頭'); for (const k in V) btn(g, k, () => go(k)); btn(group(pView, '動態'), '自動旋轉', (b) => { spin = !spin; b.classList.toggle('on', spin); }); }

// ---------- 畫風與設定 ----------
{ const g = group(pOpt, '光線與描邊'); btn(g, '光線：固定', (b) => { sun.follow = !sun.follow; b.textContent = sun.follow ? '光線：跟隨鏡頭' : '光線：固定'; b.classList.toggle('on', sun.follow); });
  const W = [['細', 0.85], ['中', 1.3], ['粗', 1.9], ['關', 0]]; let i = 0; btn(g, '描邊：細', (b) => { i = (i + 1) % W.length; U.uLine.value = W[i][1]; b.textContent = '描邊：' + W[i][0]; b.classList.toggle('on', !!W[i][1]); }).classList.add('on');
  const BG = [['淺', 0xf3f1ee], ['中', 0x8b8782], ['深', 0x232120]]; let j = 0; btn(g, '背景：淺', (b) => { j = (j + 1) % BG.length; scene.background.setHex(BG[j][1]); document.body.classList.toggle('dark', j === 2); b.textContent = '背景：' + BG[j][0]; });
  const t = group(pOpt, '工具'), panel = document.getElementById('panel'); btn(t, '檢視面板', (b) => b.classList.toggle('on', !panel.classList.toggle('shut')), '灰模、線框、法線等檢視方式，以及每個部件的面數');
  btn(t, '匯出 GLB', async (b) => { b.disabled = true; b.textContent = '匯出中…'; await new Promise((f) => setTimeout(f, 30)); try { const { glb } = await rig.glb(), a = el('a'); a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })); a.download = `marguerite_${FORMS[form()].id}.glb`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); b.textContent = `已匯出（${(glb.byteLength / 1048576).toFixed(1)} MiB）`; } catch (e) { b.textContent = '匯出失敗'; console.error(e); } b.disabled = false; }, '目前的型態和表情、直立站姿，含骨架與 4 秒飄動動畫'); }

const fit = () => { const w = innerWidth, h = innerHeight, { s, y } = now, f = wide(); cam.position.sub(ctl.target).multiplyScalar(f / far).add(ctl.target); far = f; s < 1 || y > 0 ? cam.setViewOffset(w, h, (w - w / s) / 2, -y / s, w / s, h / s) : cam.clearViewOffset(); cam.updateProjectionMatrix(); touch(); };
const size = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; measure(); Object.assign(now, aim()); fit(); }; addEventListener('resize', size); size();
window.setForm(PLAIN ? '右分' : '左分'); window.setFace(PLAIN ? first : '立繪'); view(...V.立繪);
const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), eye = () => { if (!views?.st.ortho) return cam; const h = cam.position.distanceTo(ctl.target) * Math.tan((cam.fov * Math.PI) / 360); oc.left = -h * cam.aspect; oc.right = h * cam.aspect; oc.top = h; oc.bottom = -h; oc.position.copy(cam.position); oc.quaternion.copy(cam.quaternion); oc.view = cam.view; oc.updateProjectionMatrix(); oc.updateMatrixWorld(); return oc; };
{ const panel = document.getElementById('panel'); panel.classList.add('shut'); let made = false; new MutationObserver(() => { if (made || panel.classList.contains('shut')) return; made = true; views = setupViews(root, scene, panel, { canvas: R.domElement, light: sun, camera: () => eye(), dpr: R.getPixelRatio(), name: 'marguerite', posed: (f) => rig.posed(f), onChange: () => { rig.refresh(); touch(); } }); }).observe(panel, { attributes: true, attributeFilter: ['class'] }); panel.addEventListener('input', touch); panel.addEventListener('click', touch); } // 檢視面板第一次打開才建
document.getElementById('hush').onclick = (e) => { const h = document.body.classList.toggle('hush'); e.target.textContent = h ? '顯示按鈕' : '藏按鈕'; };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setTab(open); });
ctl.addEventListener('change', touch);
const ease = (k, tol, to) => (now[k] = Math.abs(to[k] - now[k]) < tol ? to[k] : now[k] + (to[k] - now[k]) * 0.28);
R.setAnimationLoop(() => { const to = aim(); if (now.s !== to.s || now.y !== to.y) { ease('s', 0.002, to); ease('y', 0.5, to); fit(); } if (spin) { const p = cam.position.clone().sub(ctl.target).applyAxisAngle(Y, 0.008); cam.position.copy(ctl.target).add(p); } const moved = ctl.update(), busy = rig.tick(); if (!(dirty || moved || busy || spin)) return; dirty = false; light(cam); views?.tick(cam.position.distanceTo(ctl.target)); R.render(scene, eye()); });

// 先畫出站立的樣子，再擺成立繪的姿勢
window.kit = { name, THREE, root, face, first, form, skinZ, rig, view, go, setPose, cam: () => eye(), landmarks: face.landmarks, ...setupShoot({ R, scene, light }) };
document.getElementById('wait')?.remove();
if (PLAIN) { setPose('站立', true); window.ready = true; } else requestAnimationFrame(() => setTimeout(() => { match('立繪', true); window.ready = true; }, 20));
