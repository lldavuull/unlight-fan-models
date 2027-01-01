import { THREE, root, U, stats, QUALITY } from './lib.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { faceState, paintFace, REST, FACES, nHead, faceTune, ensureShock } from './head.js';
import { arm0, arm1 } from './body.js'; import './outfit.js'; import { fit as fitBody, fitHead } from './fit.js'; import { setJaw } from './jaw.js';
import { setupViews } from './views.js';
import { underbody, ensureFullBody } from './underbody.js'; import { setupBirthday } from './birthday.js'; import { setupRig } from './rig.js';
import { setupFine } from './fine/controller.js'; import { setupSoft } from './soft/controller.js'; import { setupCardCam, headTurn, VIEW } from './cardcam.js'; import { setupPartShot } from './partshot.js'; import { setupGear } from './props/gear.js'; import { setupCostume } from './props/costume.js'; import { cardPropFrame, cardPropPose, hasCardProp, CARD_PROPS, madePose } from './props/cardprops.js'; import { PAGE } from './y2k/page.js'; import { LIN } from './props/kit.js'; import { cardPose, cardFrame, hasPose, natural, DATA, made } from './cardpose.js';

const PLAIN = typeof location === 'undefined' || /plain|head/.test(location.hash), Y2K = !PLAIN && /2000/.test(location.hash); // 檢查工具用（#plain）：原本畫法、官方表情、直立站姿、素底；#2000：千禧年畫風
fitBody(nHead, arm0, arm1); underbody(); window.root = root; // 內部身體用定型後的座標，要在 fit 之後
const body = new Set(root.children.slice(nHead)); // 身體和衣服：換表情時不能動到
const S = 0.01; root.scale.setScalar(S); root.position.y = -7.4;
const scene = new THREE.Scene(); scene.add(root); scene.background = new THREE.Color(0xf4f2f6);
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.appendChild(R.domElement); R.getContext().getExtension('EXT_float_blend'); R.getContext().getExtension('EXT_color_buffer_float');
const cam = new THREE.PerspectiveCamera(24, 1, 0.4, 200), ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.minDistance = 3; ctl.maxDistance = 90;
const DEF_PITCH = Math.asin(0.6 / Math.hypot(-0.45, 0.6, 0.8)), DEF_AZ = Math.atan2(-0.45, 0.8);
const sun = { yaw: 0, pitch: DEF_PITCH, follow: false, fill: 0, under: false };
const light = (c) => {
  if (sun.follow) {
    const d = c.getWorldDirection(new THREE.Vector3()).negate();
    const right = new THREE.Vector3().crossVectors(c.up, d); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); else right.normalize();
    const up = new THREE.Vector3().crossVectors(d, right).normalize();
    U.uLight.value.copy(d).addScaledVector(right, -0.24).addScaledVector(up, 0.16).normalize();
    U.uBack.value = 1;
    U.uFill.value = Math.max(sun.fill, d.y < -0.15 ? Math.min(0.45, (-d.y - 0.15) * 0.72) : 0);
  } else {
    const az = DEF_AZ + sun.yaw, el = sun.pitch;
    U.uLight.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    U.uBack.value = el < 0 ? 0.85 : 0.3;
    U.uFill.value = Math.max(sun.fill, el < 0 ? Math.min(0.48, (-el / (Math.PI / 2)) * 0.65) : 0);
  }
};
let fine = null, soft = null, rigApi = null; const dirty = () => { fine?.invalidate(); soft?.invalidate(); };
let stand = PLAIN ? 0 : 2, posed = !PLAIN, followProp = !PLAIN; /* 一打開，鏡頭、姿勢、配件就跟著卡片 */ const STAND = ['姿勢：站立', '姿勢：自然', '姿勢：跟隨卡片'];
const cards = setupCardCam({ cam, ctl, S, rootY: root.position.y, frame: (k) => (posed ? ((followProp && cardPropFrame(k)) || cardFrame(k)) : null) });
const view = (az, el, dist, y) => { cards.level(true); const a = az * Math.PI / 180, e = el * Math.PI / 180; ctl.target.set(0, y, 0); cam.position.set(dist * Math.sin(a) * Math.cos(e), y + dist * Math.sin(e), dist * Math.cos(a) * Math.cos(e)); ctl.update(); };
const V = { 構圖: [18, 2, 44, -1.6], 正面: [0, 3, 38, 0], 斜前: [35, 6, 38, 0], 側面: [90, 3, 38, 0], 背面: [180, 3, 38, 0], 臉部: [0, 2, 11, 5.0], 臉斜: [38, 4, 11, 5.0], 上半身: [15, 4, 20, 3.2], 裙子: [30, 5, 20, -0.6] };

// ---------- 分類收納工具列（底部單列 Dock ＋ 可收合抽屜，手機與桌面皆清爽不遮畫面） ----------
const bar = document.getElementById('bar');
const drawer = document.createElement('div'); drawer.id = 'drawer'; drawer.className = 'shut';
const dock = document.createElement('div'); dock.id = 'dock';
bar.append(drawer, dock);
const tabs = {}, panes = {}; let openTab = '';
const setTab = (id) => {
  openTab = openTab === id ? '' : id;
  drawer.classList.toggle('shut', !openTab);
  for (const k in tabs) { tabs[k].classList.toggle('on', k === openTab); panes[k].classList.toggle('on', k === openTab); }
};
const makeTab = (id, label) => {
  const b = document.createElement('button'); b.className = 'tab'; b.textContent = label; b.onclick = () => setTab(id); dock.append(b); tabs[id] = b;
  const p = document.createElement('div'); p.className = 'pane'; p.dataset.pane = id; drawer.append(p); panes[id] = p;
  return p;
};
const pFace = makeTab('face', '表情');
const pGear = makeTab('gear', '配件');
const pView = makeTab('view', '視角');
const pOpt = makeTab('opt', '畫風與設定');
const makeGroup = (parent, title, id) => {
  const g = document.createElement('div'); g.className = 'grp'; if (id) g.id = id;
  if (title) { const s = document.createElement('span'); s.className = 'glab'; s.textContent = title; g.append(s); }
  const row = document.createElement('div'); row.className = 'grow'; g.append(row); parent.append(g); return row;
};
const mkBtn = (parent, t, f, tip) => { const b = document.createElement('button'); b.textContent = t; if (tip) b.title = tip; b.onclick = () => f(b); parent.append(b); return b; };

// 視角抽屜分組
const gCam = makeGroup(pView, '鏡頭');
const gAct = makeGroup(pView, '動態與骨架');
// 畫風與設定抽屜分組
const gStyle = makeGroup(pOpt, '畫風與場景');
const gCloth = makeGroup(pOpt, '服裝顯示');
const gLight = makeGroup(pOpt, '光線與描邊');
const gSys = makeGroup(pOpt, '畫質與工具');

let spin = false;
const goStyle = (k) => { window.setView?.('上色'); if (fine.isOn()) fineOn(false); soft.setStyle(k); }, inStyle = (k) => soft.isShown() && soft.style === k;
let picked = PLAIN;
const pick = (k) => document.querySelector(`#faces button[data-face="${k}"]`)?.click();
const mood = () => { const g = gear?.st; if (!picked && !(g && !gear.cardKey && (g.right || g.left || g.both || g.hound))) pick(inStyle('y2k') ? '沉默' : posed ? '官方表情' : '淺笑'); };

const softBtn = mkBtn(gStyle, '柔和上色', () => { inStyle('soft') ? soft.setStyle('') : goStyle('soft'); mood(); });
const inkBtn = mkBtn(gStyle, '千禧年畫風', () => { inStyle('y2k') ? soft.setStyle('') : goStyle('y2k'); mood(); }, '2000 年前後美術畫集的上色：細墨線、成束的髮絲、噴筆的白高光、近黑的緞面，底是白紙');
const sceneBtn = mkBtn(gStyle, '場景：露台', () => { const party = bdayBtn.classList.contains('on'); if (party) bdayBtn.click(); if (soft.isShown() && !party) soft.setScene(); else { soft.setScene(true); goStyle(soft.style); } });
const fineBtn = mkBtn(gStyle, '精緻渲染', () => {
  if (!fine.isOn() && !window.fineInitMs) {
    fineBtn.textContent = '計算光影中…';
    requestAnimationFrame(() => setTimeout(() => toggleFine(true), 16));
  } else toggleFine();
});

for (const k in V) mkBtn(gCam, k, () => view(...V[k]));
mkBtn(gLight, '光線：固定', (b) => { sun.follow = !sun.follow; b.textContent = sun.follow ? '光線：跟隨鏡頭' : '光線：固定'; b.classList.toggle('on', sun.follow); dirty(); });
const underBtn = mkBtn(gLight, '底部打光', () => setUnderLight(!sun.under));
const HIDE_CLOTH_KEY = 'sheri_hide_cloth_unlocked';
let hideClothUnlocked = false;
try { hideClothUnlocked = localStorage.getItem(HIDE_CLOTH_KEY) === '1'; } catch {}
const unlockHideCloth = () => {
  hideClothUnlocked = true;
  try { localStorage.setItem(HIDE_CLOTH_KEY, '1'); } catch {}
};
const applyToggleBody = () => {
  if (!fullBodyLoaded) {
    hideClothBtn.textContent = '載入中…';
    requestAnimationFrame(() => setTimeout(() => { views.toggleBody(); }, 16));
  } else views.toggleBody();
};
let gateEl = null, gateOk = null;
const askHideClothPass = (onPass) => {
  gateOk = onPass;
  if (!gateEl) {
    gateEl = document.createElement('div'); gateEl.id = 'gate';
    gateEl.innerHTML = '<form class="gbox"><h3>隱藏衣服確認</h3><p>請輸入遊戲名稱以隱藏衣服（僅需輸入一次）：</p><input type="text" autocomplete="off" spellcheck="false" placeholder="輸入遊戲英文名稱"><div class="gerr"></div><div class="gact"><button type="button" class="gcx">取消</button><button type="submit" class="on">確認</button></div></form>';
    const form = gateEl.querySelector('form'), inp = gateEl.querySelector('input'), err = gateEl.querySelector('.gerr'), cx = gateEl.querySelector('.gcx');
    const close = () => { gateEl.classList.remove('open'); gateOk = null; inp.value = ''; err.textContent = ''; };
    cx.onclick = close;
    gateEl.onclick = (e) => { if (e.target === gateEl) close(); };
    gateEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    form.onsubmit = (e) => {
      e.preventDefault();
      if (inp.value.trim().toLowerCase() === 'unlight') { unlockHideCloth(); const fn = gateOk; close(); fn?.(); }
      else { err.textContent = '遊戲名稱不正確，請重新輸入'; inp.focus(); inp.select(); }
    };
    document.body.append(gateEl);
  }
  gateEl.querySelector('.gerr').textContent = '';
  const inp = gateEl.querySelector('input'); inp.value = '';
  gateEl.classList.add('open');
  requestAnimationFrame(() => inp.focus());
};
const requestToggleBody = () => {
  if (views.getMode() === 'body') { views.toggleBody(); return; }
  if (hideClothUnlocked) { applyToggleBody(); return; }
  askHideClothPass(applyToggleBody);
};
const hideClothBtn = mkBtn(gCloth, '隱藏衣服', requestToggleBody, '隱藏全部衣物顯示完整身體（首次需輸入遊戲名稱確認；第一次按時延遲建置，不拖慢初始載入）');
const hideSkirtBtn = mkBtn(gCloth, '隱藏外裙', () => views.toggleSkirt(), '只隱藏外裙片，顯示內層襯裙與完整燈籠褲');
const spinBtn = mkBtn(gAct, '自動旋轉', () => setSpin(!spin)), setSpin = (on) => { spin = on; spinBtn.classList.toggle('on', on); };
{ const W = [['細', 0.85], ['中', 1.3], ['粗', 1.9], ['關', 0]]; let i = 0; mkBtn(gLight, '描邊：細', (b) => { i = (i + 1) % W.length; U.uLine.value = W[i][1]; b.textContent = '描邊：' + W[i][0]; b.classList.toggle('on', !!W[i][1]); dirty(); }).classList.add('on'); }

// 延遲載入完整無縫身體（啟動時不建，第一次按「隱藏衣服」才即時建置並接入骨架／畫風）
let fullBodyLoaded = false;
const loadFullBody = () => {
  if (fullBodyLoaded) return;
  fullBodyLoaded = true;
  const added = ensureFullBody();
  if (!added.length) return;
  for (const m of added) body.add(m);
  rigApi?.adoptBody(added);
  const now = fine?.isOn() ? fine : soft?.isShown() ? soft : null;
  for (const k of [fine, soft]) if (k !== now) k?.adopt(added);
  views.adopt(added);
  now?.adopt(added);
};

// 延遲載入「異質者」288 件專用網格（啟動時不建，第一次按「異質者」或開啟精緻渲染時即時建立並接入骨架／畫風）
let shockLoaded = false;
const loadShock = () => {
  if (shockLoaded) return;
  shockLoaded = true;
  const added = ensureShock();
  if (!added.length) return;
  rigApi?.adoptShock(added);
  const now = fine?.isOn() ? fine : soft?.isShown() ? soft : null;
  for (const k of [fine, soft]) if (k !== now) k?.adopt(added);
  views.adopt(added);
  now?.adopt(added);
};

// ---------- 表情抽屜（依來源分組，按鈕顯示「表情名 + 來源」，並延遲建模） ----------
const FACE_GROUPS = [
  ['立繪・L卡', [
    ['官方表情', '立繪', {}],
    ['斥責', 'L1', { face: '斥責' }],
    ['竊笑', 'L2', { face: '竊笑' }],
    ['慵懶', 'L3', { face: '慵懶' }],
    ['挑釁', 'L4', { face: '挑釁' }],
    ['得意', 'L5', { face: '得意' }],
  ]],
  ['R卡', [
    ['冷淡', 'R1', { face: '冷淡' }],
    ['眨眼', 'R2', { face: '眨眼' }],
    ['不安', 'R3', { face: '不安' }],
    ['不甘', 'R4', { face: '不甘' }],
    ['忍痛', 'R5', { face: '忍痛' }],
    ['失神', 'R5', { face: '失神' }],
  ]],
  ['EP・技能', [
    ['呼喊', 'EP1', { face: '呼喊' }],
    ['垂眸', '自殺傾向', { face: '垂眸' }],
    ['異質者', '異質者', { face: '異質者' }],
    ['大笑', '巨大黑犬', { face: '大笑' }],
    ['迎戰', '飛刃雨', { face: '迎戰' }],
    ['警戒', 'UL:SC', { face: '警戒' }],
  ]],
  ['模型自設', [
    ['淺笑', '自設', { smile: 1, part: 0, gaze: 0 }],
    ['平靜', '自設', { part: 0, gaze: 0 }],
    ['閉眼', '自設', { blink: 1, part: 0 }],
    ['張嘴', '自設', { open: 1, gaze: 0 }],
    ['沉默', '自設', { face: '沉默' }],
  ]],
];
const ALL_FACES = Object.fromEntries(FACE_GROUPS.flatMap(([, items]) => items.map(([k, , o]) => [k, o])));
const initFaceName = PLAIN ? '官方表情' : Y2K ? '沉默' : '官方表情';
{
  const ctrlRow = makeGroup(pFace, '連動', 'faceline');
  const facesWrap = document.createElement('div'); facesWrap.id = 'faces'; pFace.append(facesWrap);
  window.setFace = (o) => {
    const keyName = typeof o === 'string' ? o : o?.face;
    if (keyName === '異質者') loadShock();
    Object.assign(faceState, REST, typeof o === 'string' ? ALL_FACES[o] : o);
    const add = paintFace(); add.forEach(fitHead);
    const moved = setJaw(root.children.filter((m) => !body.has(m)), faceState.face || (faceState.open ? '張嘴' : faceState.part ? '' : '淺笑'));
    const now = fine?.isOn() ? fine : soft?.isShown() ? soft : null;
    for (const k of [fine, soft]) if (k !== now) k?.adopt(add);
    if (add.length) views.adopt(add);
    now?.adopt(add);
    return moved;
  };
  /** 手動拿配件時順便換的表情：只換臉，不讓連動把手上的東西收走；鏡頭也從卡片的角度放回來 */
  window.faceOnly = (k) => { const b = document.querySelector(`#faces button[data-face="${k}"]`); if (!b) return; window.setFace(ALL_FACES[k]); face = k; toWear(); if (follow) cards.level(); for (const c of allBtns) c.classList.toggle('on', c === b); };
  let follow = !PLAIN, face = initFaceName; cards.follows = follow;
  const toCard = () => { if (follow && cards.go(face)) setSpin(false); };
  const toProp = () => { if (!gear) return; if (followProp) gear.setCardProp(face, posed); else if (gear.cardKey) gear.setCardProp(null, posed); };
  const fb = mkBtn(ctrlRow, follow ? '鏡頭：跟隨卡片' : '鏡頭：自由', () => { follow = cards.follows = !follow; fb.textContent = follow ? '鏡頭：跟隨卡片' : '鏡頭：自由'; fb.classList.toggle('on', follow); follow ? toCard() : cards.level(); }, '打開後選表情，鏡頭會轉到那張官方卡片的角度。沉默、平靜、閉眼、淺笑、張嘴沒有卡片，鏡頭不動');
  const pb = mkBtn(ctrlRow, STAND[stand], () => { const was = posed; stand = (stand + 1) % 3; posed = stand === 2; pb.textContent = STAND[stand]; pb.classList.toggle('on', stand > 0); const card = posed && hasPose(face) && face !== '異質者'; if (face === '異質者' && !was) rigApi.setHome(stand ? natural() : null, false); else { rigApi.setHome(stand ? natural() : null, !card); if (card) toPose(); else toWear(); if (!card && was && face === '異質者') window.setFace(face); } toProp(); toCard(); }, '自然：重心放在一隻腳的輕鬆站姿。站立：設計圖的直立站姿。跟隨卡片：選表情時，身體會擺成那張官方卡片的動作。');
  fb.classList.toggle('on', follow); pb.classList.toggle('on', stand > 0);
  const propBtn = mkBtn(ctrlRow, followProp ? '配件：跟隨卡片' : '配件：手動', () => {
    followProp = !followProp;
    propBtn.classList.toggle('on', followProp);
    const apply = () => { propBtn.textContent = followProp ? '配件：跟隨卡片' : '配件：手動'; toPose(); toProp(); toCard(); };
    if (followProp && hasCardProp(face) && !gear?.hasCardBuilt(face)) { propBtn.textContent = '載入配件…'; requestAnimationFrame(() => setTimeout(apply, 16)); }
    else apply();
  }, '打開後選官方卡片表情，會自動換上該卡面對應的配件並同步手部與五指握姿；無配件卡會自動收起手部配件');
  /** 卡片上穿別的衣服時一起換 */
  const toWear = () => costume?.set(followProp && posed ? face : null);
  const toPose = () => { toWear(); if (posed && hasPose(face) && face !== '異質者') rigApi.setPose((followProp && cardPropPose(face)) || cardPose(face)); };
  propBtn.classList.toggle('on', followProp);
  /** 載入後第一次擺好：姿勢、配件、鏡頭一次到位，鏡頭不慢慢轉 */
  window.startLinks = () => { const card = posed && hasPose(face); if (card) window.setFace(ALL_FACES[face]); rigApi.setHome(natural(), !card); toPose(); toProp(); if (follow && cards.go(face)) { setSpin(false); cards.pin(cards.aim(face)); } };
  const allBtns = [];
  for (const [gName, items] of FACE_GROUPS) {
    const row = makeGroup(facesWrap, gName);
    for (const [k, srcLabel, o] of items) {
      const b = document.createElement('button');
      b.dataset.face = k;
      b.innerHTML = `${k}<small>${srcLabel}</small>`;
      b.title = `${k}（參考來源：${srcLabel}）`;
      b.onclick = (e) => {
        const run = () => {
          if (e?.isTrusted) picked = true;
          if (k === '異質者') gear?.yield();
          if (posed && (hasPose(k) || face === '異質者')) rigApi.straight();
          face = k; toWear(); window.setFace(o); toPose(); toProp(); toCard();
          for (const c of allBtns) c.classList.toggle('on', c === b);
        };
        if ((k === '異質者' && !shockLoaded) || (followProp && ((hasCardProp(k) && !gear?.hasCardBuilt(k)) || (posed && !costume?.built(k))))) {
          b.innerHTML = `${k}<small>載入中…</small>`;
          requestAnimationFrame(() => setTimeout(() => { run(); b.innerHTML = `${k}<small>${srcLabel}</small>`; }, 16));
        } else run();
      };
      row.append(b); allBtns.push(b);
      if (k === initFaceName) b.classList.add('on');
    }
  }
  window.setFollowProp = (on) => { if (!!on !== followProp) propBtn.click(); };
  window.setFollowPose = (idx) => { while (stand !== idx) pb.click(); };
  window.setFollowCam = (on) => { if (!!on !== follow) fb.click(); };
}

const fit = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); dirty(); }; addEventListener('resize', fit); fit(); view(...(PLAIN ? V.斜前 : V.構圖));
const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), eye = () => { if (!views.st.ortho) return cam; const h = cam.position.distanceTo(ctl.target) * Math.tan((cam.fov * Math.PI) / 360); oc.left = -h * cam.aspect; oc.right = h * cam.aspect; oc.top = h; oc.bottom = -h; oc.position.copy(cam.position); oc.quaternion.copy(cam.quaternion); oc.updateProjectionMatrix(); oc.updateMatrixWorld(); return oc; };
const fineOn = (v) => { gear?.calm(); if (v) soft?.hold('fine', true); const r = fine.setFine(v); if (!v) soft?.hold('fine', false); return r; };
const panel = document.getElementById('panel'), views = setupViews(root, scene, panel, {
  canvas: R.domElement, light: sun, camera: () => eye(), dpr: R.getPixelRatio(),
  isDressed: () => fine?.isOn() || soft?.isShown(),
  onStop: () => gear?.calm(), onSurface: () => { soft?.hold('view', true); if (fine?.isOn()) fineOn(false); LIN.value = 2; }, onColor: () => { soft?.hold('view', false); LIN.value = fine?.isOn() ? 1 : 0; },
  onChange: () => dirty(),
  onBeforeBody: loadFullBody,
  onToggleBody: requestToggleBody,
  onMode: (mode) => {
    hideClothBtn.classList.toggle('on', mode === 'body');
    hideClothBtn.textContent = mode === 'body' ? '顯示衣服' : '隱藏衣服';
    hideSkirtBtn.classList.toggle('on', mode === 'noskirt');
    hideSkirtBtn.textContent = mode === 'noskirt' ? '顯示外裙' : '隱藏外裙';
    root.position.y = mode === 'body' ? -7.4 - 45.2 * S : -7.4;
    fine?.setClothMode(mode);
    gear?.strip(mode === 'body'); costume?.bare(mode === 'body');
    soft?.invalidate();
  },
});
fine = setupFine({ R, scene, panel, S, rootY: -7.4, onBeforeInit: loadShock, onBeforeBody: loadFullBody, onToggle: (on) => { fineBtn.classList.toggle('on', on); fineBtn.textContent = on ? '精緻渲染：開' : '精緻渲染'; } });
const toggleFine = (want) => {
  const next = typeof want === 'boolean' ? want : !fine.isOn();
  if (next) { window.setView?.('上色'); fineBtn.textContent = '計算光影中…'; }
  fineOn(next);
};
const setUnderLight = (on) => { sun.under = !!on; sun.pitch = on ? (-55 * Math.PI) / 180 : DEF_PITCH; sun.fill = on ? 0.36 : 0; light(cam); underBtn.classList.toggle('on', sun.under); views.syncLight?.(); dirty(); };
window.setUnderLight = setUnderLight; window.setClothMode = (m) => views.setMode(m);
window.setFine = (on) => toggleFine(!!on); window.setFineMood = (k) => fine.setMood(k); window.fineShot = (o) => fine.shot(o);
window.birthday = setupBirthday({ scene, cam, ctl });
const bdayBtn = mkBtn(gStyle, '生日', (b) => { if (fine.isOn()) fineOn(false); cards.level(true); const on = window.birthday(); soft.hold('birthday', on, true); b.classList.toggle('on', on); });
const foldBtn = mkBtn(gSys, '檢視面板', () => { const shut = panel.classList.toggle('shut'); foldBtn.classList.toggle('on', !shut); });
foldBtn.id = 'fold';
const hushBtn = document.getElementById('hush');
if (hushBtn) {
  hushBtn.onclick = () => {
    const h = document.body.classList.toggle('hush');
    hushBtn.textContent = h ? '顯示選單' : '藏按鈕';
  };
}
let gear = null, before = 0;
R.setAnimationLoop((now) => { const dt = Math.min(1 / 15, Math.max(0, now - before) / 1000); before = now; if (spin) { const p = cam.position.clone().sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.008); cam.position.copy(ctl.target).add(p); } if (cards.step()) dirty(); ctl.update(); cam.rotateZ(cards.roll); light(cam); views.tick(cam.position.distanceTo(ctl.target), cards.dist()); { gear?.tone(fine.isOn() ? fine.mood === '室內' : bdayBtn.classList.contains('on') || (inStyle('soft') && sceneBtn.classList.contains('on')), inStyle('y2k')); const g = gear?.tick(dt, fine.isOn()); if (g && fine.isOn()) g === 1 ? fine.invalidate() : fine.moveProps(); else if (g === 2 || (g && gear.redraw)) soft?.invalidate(); } const c = eye(); if (!fine.render(c) && !soft?.render(c)) R.render(scene, c); });

window.shot = (list, cols = 4, q = 0.85) => {
  const wasFine = fine.isOn(); if (wasFine) fineOn(false);
  const im = list.map(([az, el, cx, row, w, h, W]) => { const H = Math.round(W * h / w), rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4 }), c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 6000), a = az * Math.PI / 180, e = el * Math.PI / 180;
    root.scale.setScalar(1); root.position.set(0, 0, 0); root.updateMatrixWorld(true); const D = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); c.position.copy(D).multiplyScalar(2500).add(new THREE.Vector3(cx * Math.cos(a), 1497 - row, -cx * Math.sin(a))); c.lookAt(c.position.clone().sub(D)); c.updateMatrixWorld(true); light(c);
    R.setRenderTarget(rt); R.render(scene, c); const b = new Uint8Array(W * H * 16); R.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, b); R.setRenderTarget(null); rt.dispose(); root.scale.setScalar(S); root.position.set(0, -7.4, 0);
    const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const g = k.getContext('2d'), d = g.createImageData(W * 2, H * 2); for (let y = 0; y < H * 2; y++) d.data.set(b.subarray((H * 2 - 1 - y) * W * 8, (H * 2 - y) * W * 8), y * W * 8); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; g.putImageData(d, 0, 0); return [k, W, H]; });
  if (wasFine) fineOn(true);
  cols = Math.min(cols, im.length); const cw = Math.max(...im.map((i) => i[1])), ch = Math.max(...im.map((i) => i[2])), o = document.createElement('canvas'); o.width = cw * cols; o.height = ch * Math.ceil(im.length / cols); const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 9999, 9999); im.forEach(([k, w, h], i) => g.drawImage(k, (i % cols) * cw, Math.floor(i / cols) * ch, w, h)); return o.toDataURL('image/jpeg', q);
};
setupPartShot(R);
rigApi = setupRig({ cut: [nHead, arm0, arm1], btn: (t, f) => mkBtn(gAct, t, f), onShock: loadShock });
{ const sp = rigApi.setPose; rigApi.setPose = (...a) => { const r = sp(...a); fine?.rebuildCasters(); return r; }; }

soft = setupSoft({ R, scene, rootY: root.position.y, cam, onChange: (k, set) => { softBtn.classList.toggle('on', k === 'soft'); inkBtn.classList.toggle('on', k === 'y2k'); sceneBtn.classList.toggle('on', set); sceneBtn.textContent = k === 'y2k' ? '場景：玫瑰窗' : '場景：露台'; } });
window.softShot = soft.shot; window.inkShot = (o) => soft.shot({ style: 'y2k', ...o });
{ const out = window.exportGLB; window.exportGLB = async (...a) => { soft.hold('glb', true); try { return await out(...a); } finally { soft.hold('glb', false); } }; }
{ const glbBtn = mkBtn(gSys, '匯出 GLB', async () => { if (glbBtn.disabled) return; glbBtn.disabled = true; glbBtn.textContent = '匯出 GLB 中…'; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 20))); try { await window.exportGLB(true); } finally { glbBtn.textContent = '匯出 GLB'; glbBtn.disabled = false; } }, '在瀏覽器即時產生並下載帶骨架與飄動動畫的 sheri_rigged.glb'); }
{ const QNAME = { fast: '極速', light: '輕量', hd: '精細' }, QNEXT = { fast: 'light', light: 'hd', hd: 'fast' };
  const qBtn = mkBtn(gSys, `畫質：${QNAME[QUALITY]}`, () => { const tags = location.hash.replace(/^#/, '').split(',').filter((t) => t && !/^(hd|light|fast)$/i.test(t)); const nx = QNEXT[QUALITY]; if (nx !== 'fast') tags.push(nx); location.hash = tags.length ? '#' + tags.join(',') : ''; location.reload(); }, '點一下依序切換畫質重新載入：極速（預設，秒開最順）→ 輕量（#light）→ 精細（#hd 完整高模）'); qBtn.classList.toggle('on', QUALITY !== 'fast'); }

// ---------- 配件抽屜（第一次按到才建模） ----------
{
  const gWep = makeGroup(pGear, '飛刀', 'gear');
  const gItem = makeGroup(pGear, '道具・羅布');
  const gFire = makeGroup(pGear, '動作');
  const B = {}, made = new Set(['go', 'blood']), b = (parent, k, text, f, tip) => {
    const e = (B[k] = document.createElement('button')); e.textContent = text; e.title = tip; parent.append(e);
    e.onclick = () => { if (made.has(k)) return f(); made.add(k); e.textContent = '準備中…'; requestAnimationFrame(() => setTimeout(() => { e.textContent = text; f(); }, 16)); }; return e;
  };
  const SEE = { hound: [-3, 3, 64, 3.6, -1.1, 1.36], rain: [42, 5, 68, -6.5, 1.7, 1.25], parasol: [20, 2, 54, 0.4, -0.6, 0.7] }, flip = (k, v) => () => gear.set({ [k]: gear.st[k] === v ? '' : v });
  gear = setupGear({ rig: rigApi, fluid: () => !fine.isOn() && views.plain(), world: (k) => (PAGE.brk.value = k), dirty: () => { dirty(); fine.moveProps(); }, adopt: (ms) => { const F = { adopt: fine.adoptProps }, now = fine.isOn() ? F : soft.isShown() ? soft : null; if (now !== F) F.adopt(ms); if (now !== soft) soft.adopt(ms); views.adopt(ms.filter((m) => m.userData.prop?.role !== 'keep')); now?.adopt(ms); }, look: (k) => { if (cards.follows && hasPose(document.querySelector('#faces .on')?.dataset.face)) return; setSpin(false); const [az, el, d, x, y, wide] = SEE[k]; cards.to(az, el, Math.min(88, d * Math.max(1, wide / cam.aspect)), x, y); },
    mood: (k) => { k ||= inStyle('y2k') ? '沉默' : '淺笑'; if (!picked && document.querySelector('#faces .on')?.dataset.face !== k) window.faceOnly(k); },
    onChange: (s) => { const on = (k, v, t) => { B[k].classList.toggle('on', !!v); if (t) B[k].textContent = t; }; on('knife', s.right === 'knife'); on('claw', s.right === 'claw'); on('rain', s.both === 'rain'); on('umb', s.left, s.left === 'cane' ? '陽傘：收起' : s.left ? '陽傘：撐開' : '陽傘'); on('robu', s.both === 'robu'); on('hound', s.hound); on('water', s.belt || s.right === 'vial', s.right === 'vial' ? '聖水：手上' : s.belt ? '聖水：腰間' : '聖水'); on('grail', s.right === 'grail'); on('blood', s.blood); on('broken', s.broken); const c = gear.can(); B.go.textContent = c || '出招'; B.go.disabled = !c; } });
  b(gWep, 'knife', '飛刀', flip('right', 'knife'), '右手拿一把飛刀');
  b(gWep, 'claw', '指縫夾四把', flip('right', 'claw'), '右手的指縫夾四把飛刀');
  b(gWep, 'rain', '飛刃雨', flip('both', 'rain'), '兩手指縫各夾四把，袖子裡還有四把。先丟的走高弧線，後丟的又平又快，十二把同時落在前方。只靠人偶的力氣和準頭');
  b(gWep, 'blood', '綠血強化', () => gear.set({ blood: !gear.st.blood }), '自殺傾向：飛刀沾上她的綠血');
  b(gItem, 'umb', '陽傘', () => gear.set({ left: { '': 'cane', cane: 'parasol', parasol: '' }[gear.st.left] }), '左手拿陽傘：收起來當手杖 → 撐開 → 收走');
  b(gItem, 'robu', '抱羅布', flip('both', 'robu'), '兩隻手抱著羅布殭屍犬');
  b(gItem, 'hound', '巨大黑犬', () => gear.set({ hound: !gear.st.hound }), '羅布殭屍犬的本體：抓著羅布的尾巴，把牠放出來');
  b(gItem, 'water', '聖水', () => { const s = gear.st; gear.set(s.right === 'vial' ? { right: '', belt: false } : s.belt ? { right: 'vial' } : { belt: true }); }, '遊戲事件卡「聖水」試管，隨身帶著解除崩壞用：掛在腰間 → 拿在手上 → 收走');
  b(gItem, 'grail', '聖杯', flip('right', 'grail'), '遊戲事件卡「聖杯」，舉起放射純白聖光，按「用聖杯」淨化並解除崩壞');
  b(gItem, 'broken', '崩壞', () => gear.set({ broken: !gear.st.broken }), '異質者：受到致命傷、僵死之後復活的樣子。皮膚裂開，露出人偶的關節。拿著聖水或聖杯出招就會解除');
  b(gFire, 'go', '出招', () => gear.fire(), '丟出手上的刀、放狗撲咬、用聖水').id = 'go'; B.go.disabled = true; window.gear = gear;
}

const costume = setupCostume({ rig: rigApi, nHead, ready: loadFullBody, refresh: () => { views.refresh(); soft.invalidate(); fine.moveProps(); dirty(); },
  adopt: (ms) => { for (const m of ms) body.add(m); const now = fine.isOn() ? fine : soft.isShown() ? soft : null; for (const k of [fine, soft]) if (k !== now) k.adopt(ms); views.adopt(ms); now?.adopt(ms); } });
window.stats = stats; window.faceTune = faceTune; window.viewAt = view; window.cardCam = cards; window.cardLab = { DATA, made, CARD_PROPS, madePose, THREE, headTurn, VIEW }; /* 比對卡面用：改了 DATA 之後清掉 made、madePose 再選一次表情 */ window.openTab = setTab;

// ---------- 兩階段極速啟動：先畫出可互動的第一幀，再於下一幀無感補上自然站姿與柔和場景 ----------
if (PLAIN) {
  document.getElementById('wait')?.remove();
  window.firstPaint = true;
  window.ready = true;
} else {
  // 套用初始表情的下巴微調（淺笑／沉默），立即可互動
  setJaw(root.children.filter((m) => !body.has(m)), initFaceName);
  panel.classList.add('shut');
  light(cam);
  R.render(scene, cam);
  document.getElementById('wait')?.remove();
  window.firstPaint = true;
  const toast = document.getElementById('toast');
  if (toast) toast.classList.add('show');
  requestAnimationFrame(() => setTimeout(() => {
    window.startLinks();
    requestAnimationFrame(() => setTimeout(() => {
      soft.setStyle(Y2K ? 'y2k' : 'soft');
      toast?.remove();
      window.ready = true;
    }, 16));
  }, 16));
}
