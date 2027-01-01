// 精緻渲染控制器：延遲初始化（預設維持原本畫法秒開）、相容縮放與正交相機、支援底部打光／動態表情與姿勢
import { THREE, root, U, GROUND } from '../lib.js';
import { casters, drawDepth, depthRT, lightCam, lightMat, bakeAO } from './bake.js';
import { G, classify, dress } from './fine.js';
import { LOOK, Film } from './post.js';
import { stage } from './stage.js';
import { LIN } from '../props/kit.js';

const MAXN = 48;

export function setupFine({ R, scene, panel, S, rootY, onToggle, onBeforeInit, onBeforeBody }) {
  let ready = false, on = false, moodNow = '室內', clothMode = 'all';
  let ao = null, sm = null, D = null, set = null, film = null;
  let castAll = null, castBody = null, castNoSkirt = null, activeCast = null;
  let lastLight = '', lastCamKey = '', lastDrift = -1, poseVer = 0;

  const pCam = new THREE.PerspectiveCamera(), oCam = new THREE.OrthographicCamera();
  const rootPos = new THREE.Vector3(0, rootY, 0);
  const keepInner = new Set(['body', 'palm', 'finger']);
  const initMeshes = root.children.filter((m) => m.isMesh);
  const initHeadCut = initMeshes.findIndex((m) => m.name === 'torso_front' || m.name === 'jacket_side');
  const initWaistCut = initMeshes.findIndex((m, k) => k >= initHeadCut && m.name === 'peplum');
  const initBloomerCut = initMeshes.findIndex((m, k) => k >= initWaistCut && m.name === 'bloomer');
  const bodySet = new Set(initMeshes.slice(initHeadCut));
  const skirtSet = new Set(initMeshes.slice(initWaistCut, initBloomerCut));

  // 頭髮有兩組：平常的（userData.down）和「異質者」豎起來的（userData.up），同時只看得到一組。
  // 沒在場的那一組不可以投影、擋光，不然帽子和荷葉邊上會留下一根根莫名其妙的尖影
  let hairUp = false;
  const upNow = () => !!root.children.find((m) => m.userData.up)?.visible;
  const live = (up = hairUp) => root.children.filter((m) => m.isMesh && !m.userData.replaced && !(up ? m.userData.down : m.userData.up));
  const shown = (m) => m.visible || m.userData.up || m.userData.down; // 換表情時收起來的眼、嘴零件也不擋光
  const solid = (m) => {
    const q = m.userData.look ?? classify(m, 'velvet'); // 換上精緻材質以後顏色就認不出來了，要用當初判斷的結果
    return shown(m) && q.role === 'base' && m.name !== 'strand' && !['eye', 'glow', 'flat'].includes(q.kind) && (m.name === 'torso_front' || m.name === 'jacket_side' || !m.material.polygonOffset);
  };

  const high = (m) => { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.min.y + g.boundingBox.max.y > 2 * 1180; }; // 下巴以上的零件

  const drop = (S) => S?.children[0].geometry.dispose();
  const buildCasters = () => {
    hairUp = upNow();
    [castAll, castNoSkirt, castBody].forEach(drop);
    const all = live();
    const bodyBase = all.find((m) => m.name === 'body');
    const clothSolid = all.filter((m) => (m.name !== 'body' || m === bodyBase) && solid(m));
    const noSkirtSolid = all.filter((m) => (m.name !== 'body' || m === bodyBase) && !skirtSet.has(m) && solid(m));
    const bodySolid = all.filter((m) => (!bodySet.has(m) || m === bodyBase || m.name === 'palm' || m.name === 'finger') && solid(m));
    castAll = casters(clothSolid);
    castNoSkirt = casters(noSkirtSolid);
    castBody = casters(bodySolid);
    activeCast = clothMode === 'body' ? castBody : clothMode === 'noskirt' ? castNoSkirt : castAll;
    if (film) film.cast = activeCast;
    lastLight = '';
  };

  // ---------- 配件：有自己的位置，另外合成一份遮擋；黑犬很大，牠在的時候投影要拉寬 ----------
  let propMesh = null, propBox = null, propStale = true, propVer = 0;
  const SUN = G.uShS.value.clone(), there = (m) => { for (let o = m; o && o !== root; o = o.parent) if (!o.visible) return false; return !m.userData.noFall && m.userData.prop.role !== 'keep' && !['glow', 'flat'].includes(m.userData.prop.kind); };
  const buildProps = () => {
    propStale = false; propVer++; propMesh?.parent?.remove(propMesh); propMesh?.geometry.dispose(); propMesh = propBox = null;
    const ms = (root.userData.props ?? []).filter(there); if (!ms.length) return;
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
    propMesh = casters(ms, (m) => rel.multiplyMatrices(inv, m.matrixWorld)).children[0]; propMesh.geometry.computeBoundingBox(); const b = propMesh.geometry.boundingBox;
    if (Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) > 600) propBox = b.union(new THREE.Box3(new THREE.Vector3(-330, 0, -330), new THREE.Vector3(330, 1500, 330))).getBoundingSphere(new THREE.Sphere());
  };
  /** 有東西拿起來、放下、移動了 */
  const moveProps = () => { propStale = true; invalidate(); };
  const adoptProps = (ms) => { if (!ready) return; D.adopt(ms, on); moveProps(); };

  const ensureInit = () => {
    if (ready) return;
    onBeforeInit?.();
    const t0 = performance.now();
    // 建立陰影遮蔽物
    buildCasters();

    const isHair = (m) => classify(m, 'hair').kind === 'hair';

    const tmpFloor = stage(new THREE.Scene()).floor;
    // 烘焙縫隙遮蔽（全身＋地面、頭髮專用）
    const bake = (up, extra) => {
      const all = live(up), mine = all.filter((m) => shown(m) && (!up || m.userData.up || high(m))); // 額頭、帽子也各算一份，不然頭髮豎起來以後額頭上還留著瀏海的暗影
      const bodyBase = all.find((m) => m.name === 'body');
      const S = casters(all.filter((m) => (m.name !== 'body' || m === bodyBase) && solid(m))), H = casters(all.filter((m) => (m.name !== 'body' || m === bodyBase) && solid(m) && !isHair(m)));
      const a = bakeAO(R, S, [...mine, ...extra], 128, 2048);
      a.hair = bakeAO(R, H, mine.filter((m) => isHair(m) && (!up || m.userData.up)), 80, 2048);
      drop(S); drop(H); return a;
    };
    const both = () => { ao = bake(false, [tmpFloor]); ao.up = bake(true, []); };
    atRestAll(both); // 擺著姿勢或換過下巴時打開精緻渲染：先回到基準站姿與下巴再算，頭、臉皮補片與頭髮才完全無縫

    sm = depthRT(4096, 4096);
    G.uAOT.value = ao.tex;
    G.uSM.value = sm.depthTexture;

    set = stage(scene);
    set.look = (m) => { LOOK.vig.value = m.vig; };
    set.floorBase = ao.base.get(tmpFloor);
    set.floor.material.uniforms.uBase.value = set.floorBase;
    set.show(false);
    set.mood(moodNow);

    D = dress(R, root, ao);
    D.setHairAO(hairUp);
    film = new Film(R, scene, activeCast);
    ready = true;
    setClothMode(clothMode);
    window.fineInitMs = Math.round(performance.now() - t0);
    Object.assign(window, { G, LOOK, fineD: D, fineStage: set, fineFilm: film });
  };

  const updateSun = () => {
    const k = U.uLight.value.toArray().map((x) => x.toFixed(4)).join() + '|' + clothMode + '|' + poseVer + '|' + propVer;
    if (propMesh) activeCast.add(propMesh);
    if (k === lastLight) return;
    lastLight = k;
    const r = propBox?.radius, c = r ? lightCam(U.uLight.value, [r, r], propBox.center, r + 200) : lightCam(U.uLight.value);
    r ? G.uShS.value.set(0.5 / r, 0.5 / r, 2 * r + 399) : G.uShS.value.copy(SUN);
    drawDepth(R, activeCast, c, sm);
    G.uLP.value.copy(lightMat(c));
    film.n = 0;
  };

  const toModelCam = (cam) => {
    let fc;
    if (cam.isOrthographicCamera) {
      fc = oCam;
      fc.left = cam.left / S; fc.right = cam.right / S;
      fc.top = cam.top / S; fc.bottom = cam.bottom / S;
      fc.near = cam.near / S; fc.far = cam.far / S;
      fc.zoom = cam.zoom;
    } else {
      fc = pCam;
      fc.fov = cam.fov; fc.aspect = cam.aspect;
      fc.near = cam.near / S; fc.far = cam.far / S;
      fc.zoom = cam.zoom;
    }
    fc.position.copy(cam.position).sub(rootPos).divideScalar(S);
    fc.quaternion.copy(cam.quaternion);
    fc.updateProjectionMatrix();
    fc.updateMatrixWorld(true);
    return fc;
  };

  // ---------- 側邊面板控制項 ----------
  const wrap = document.createElement('div');
  wrap.style.display = 'none';
  const el = (t, p, txt) => { const e = document.createElement(t); if (txt) e.textContent = txt; p.appendChild(e); return e; };
  const fBtn = (p, t, fn) => { const b = el('button', p, t); b.onclick = () => { fn(b); invalidate(); }; return b; };

  el('h4', wrap, '精緻渲染（單項開關）');
  const togBox = el('div', wrap);
  for (const [t, u] of [
    ['布紋與質地', 'kTex'], ['投影', 'kShad'], ['縫隙變暗', 'kAO'], ['反光', 'kSpec'],
    ['輪廓光', 'kRim'], ['影子邊緣柔化', 'kInk'], ['深處壓黑（照官方）', 'kDark'],
  ]) {
    fBtn(togBox, t, (b) => { G[u].value = G[u].value ? 0 : 1; b.classList.toggle('on', !!G[u].value); }).classList.add('on');
  }
  fBtn(togBox, '柔光', (b) => { LOOK.bloom.value = LOOK.bloom.value ? 0 : 0.16; b.classList.toggle('on', !!LOOK.bloom.value); }).classList.add('on');

  el('h4', wrap, '精緻場景');
  const moodBox = el('div', wrap);
  const moodBtns = {};
  for (const k of ['室內', '白天', '素底']) {
    moodBtns[k] = fBtn(moodBox, k, () => setMood(k));
    moodBtns[k].classList.toggle('on', k === moodNow);
  }
  el('p', wrap, '停住不動約一秒，畫面會自動累積得更細緻。');
  panel.prepend(wrap);

  const invalidate = () => { if (film) film.n = 0; lastCamKey = ''; };

  const setMood = (k) => {
    moodNow = k;
    for (const n in moodBtns) moodBtns[n].classList.toggle('on', n === k);
    if (set) set.mood(k);
    invalidate();
  };

  const setClothMode = (m) => {
    clothMode = m;
    if (!ready) return;
    const isBody = clothMode === 'body';
    if (isBody) {
      onBeforeBody?.();
      if (!ao.body) {
        buildCasters();
        const bodyAoMeshes = live().filter((x) => keepInner.has(x.name));
        if (bodyAoMeshes.length) atRestAll(() => D.giveBodyAO(bakeAO(R, castBody, bodyAoMeshes, 64, 1024)));
      }
    }
    activeCast = isBody ? castBody : clothMode === 'noskirt' ? castNoSkirt : castAll;
    film.cast = activeCast;
    D.setBodyAO(isBody);
    set.floor.position.y = isBody ? 45.2 : 0;
    set.floor.material.uniforms.uBase.value = isBody ? -1 : set.floorBase;
    lastLight = '';
    invalidate();
  };

  const setFine = (next) => {
    next = !!next;
    if (next) ensureInit();
    if (next === on) return on;
    on = next;
    wrap.style.display = on ? '' : 'none';
    if (ready) {
      D.swap(on);
      LIN.value = on ? 1 : 0; propStale = true;
      set.show(on);
      scene.background = on ? null : new THREE.Color(0xf4f2f6);
      if (on) { lastLight = ''; film.n = 0; lastCamKey = ''; }
    }
    onToggle?.(on);
    return on;
  };

  /** 暫時還原骨架姿勢與下巴變形，使新表情補片在與底臉完全相同的基準狀態下烘焙 AO，與周圍臉皮無縫銜接 */
  const atRestAll = (fn) => {
    const run = () => {
      const saved = [];
      for (const m of root.children) {
        if (!m.isMesh || !m.userData.jaw0 || !m.userData.jaw) continue;
        const a = m.geometry.attributes.position;
        saved.push([m, a.array.slice()]);
        a.array.set(m.userData.jaw0);
        a.needsUpdate = true;
      }
      try { return fn(); } finally {
        for (const [m, arr] of saved) { const a = m.geometry.attributes.position; a.array.set(arr); a.needsUpdate = true; }
      }
    };
    return window.rig ? window.rig.atRest(run) : run();
  };

  /** 為新顯示的表情零件補算與底臉相同規格的全身遮蔽（含頸、領、馬尾、肩膀、軀體，128 方向），消除臉皮補片色差 */
  const bakeMissing = (up) => {
    const need = D.missing(up);
    if (!need.length) return;
    atRestAll(() => {
      const all = live(up), bodyBase = all.find((m) => m.name === 'body');
      const S = casters(all.filter((m) => (m.name !== 'body' || m === bodyBase) && solid(m)));
      const a = bakeAO(R, S, need, 128, 2048);
      drop(S);
      D.giveAO(a, up, up === hairUp);
    });
  };

  /** 換表情以後：眼睛、嘴巴那幾塊是新做的（或打開精緻渲染時收著的），還沒算過遮蔽，補算；不補的話臉上會浮出一塊塊比較亮的皮膚 */
  const adopt = (ms) => {
    if (!ready) return;
    if (ms?.length) D.adopt(ms, on);
    bakeMissing(hairUp);
    stale = true; // 閉眼時眼睛那裡不再是洞，外形不更新的話眼皮會被當成邊緣打亮
    invalidate();
  };

  /** 兩組頭髮對調、或換了表情：遮擋名單跟著換。畫之前才做，這時候姿勢已經擺好了 */
  let stale = false;
  const syncHair = () => { if (!stale && upNow() === hairUp) return; stale = false; buildCasters(); bakeMissing(hairUp); D.setHairAO(hairUp); invalidate(); };

  const rebuildCasters = () => {
    if (!ready) return;
    poseVer++;
    buildCasters();
    invalidate();
  };

  const HEAD0 = new THREE.Vector3(0, GROUND - 236, 0);
  const hq = new THREE.Quaternion(), hm4 = new THREE.Matrix4();
  const syncHeadPose = () => {
    const rig = window.rig, id = rig?.ID?.head;
    if (rig && id !== undefined && rig.FK?.M && rig.FK.R[id]) {
      const M = rig.FK.M, o = id * 12, x = HEAD0.x, y = HEAD0.y, z = HEAD0.z;
      G.uHC.value.set(
        M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3],
        M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7],
        M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11],
      );
      hq.copy(rig.FK.R[id]).invert();
      G.uHR.value.setFromMatrix4(hm4.makeRotationFromQuaternion(hq));
    } else {
      G.uHC.value.copy(HEAD0);
      G.uHR.value.identity();
    }
  };

  const render = (cam) => {
    if (!on || !ready) return false;
    if (propStale) buildProps();
    syncHair();
    syncHeadPose();
    const fc = toModelCam(cam);
    const driftN = window.rig?.stat?.frames ?? 0;
    const ck = fc.matrixWorld.elements.map((x) => x.toFixed(2)).join()
      + '|' + U.uLight.value.toArray().map((x) => x.toFixed(3)).join()
      + '|' + G.uHC.value.toArray().map((x) => x.toFixed(1)).join()
      + '|' + U.uFill.value.toFixed(3) + '|' + U.uLine.value + '|' + clothMode + '|' + driftN;
    if (ck !== lastCamKey) { film.n = 0; lastCamKey = ck; }
    if (driftN !== lastDrift) { lastDrift = driftN; film.n = 0; }

    updateSun();
    film.size(R.domElement.width, R.domElement.height);
    if (film.n >= MAXN) return true;

    const oldS = root.scale.x, oldY = root.position.y;
    root.scale.setScalar(1); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    try {
      film.frame(fc, null);
    } finally {
      root.scale.setScalar(oldS); root.position.set(0, oldY, 0); root.updateMatrixWorld(true);
    }
    return true;
  };

  /** 高畫質多張疊加截圖（模型座標：az, el, dist, y, x, w, h, n, mood, clothMode, underLight, png, q） */
  const shot = (o = {}) => {
    const wasOn = on, wasMood = moodNow, wasCloth = clothMode;
    if (!on) setFine(true);
    if (propStale) buildProps();
    syncHair();
    syncHeadPose();
    if (o.mood) setMood(o.mood);
    if (o.clothMode && window.setClothMode) window.setClothMode(o.clothMode);
    if (typeof o.underLight === 'boolean' && window.setUnderLight) window.setUnderLight(o.underLight);

    const w = o.w ?? 800, h = o.h ?? 960;
    const c = new THREE.PerspectiveCamera(o.fov ?? 24, w / h, 60, 24000);
    const a = ((o.az ?? 18) * Math.PI) / 180, e = ((o.el ?? 3) * Math.PI) / 180, X = o.x ?? 0, Y = o.y ?? 730, dist = o.dist ?? 3900;
    c.position.set(X * Math.cos(a) + dist * Math.sin(a) * Math.cos(e), Y + dist * Math.sin(e), -X * Math.sin(a) + dist * Math.cos(a) * Math.cos(e));
    c.lookAt(X * Math.cos(a), Y, -X * Math.sin(a));
    c.updateMatrixWorld(true); c.updateProjectionMatrix();

    const oldS = root.scale.x, oldY = root.position.y;
    root.scale.setScalar(1); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 0 });
    const f = new Film(R, scene, activeCast);
    let url = '';
    try {
      updateSun();
      f.size(w, h);
      const n = o.n ?? 24;
      for (let i = 0; i < n; i++) f.frame(c, rt);
      const b = new Uint8Array(w * h * 4);
      R.readRenderTargetPixels(rt, 0, 0, w, h, b);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'), d = g.createImageData(w, h);
      for (let y = 0; y < h; y++) d.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
      g.putImageData(d, 0, 0);
      url = cv.toDataURL(o.png ? 'image/png' : 'image/jpeg', o.q ?? 0.94);
    } finally {
      for (const q of ['rt', 'acc', 'dep']) f[q]?.dispose();
      f.mips?.forEach((m) => m.dispose());
      rt.dispose();
      root.scale.setScalar(oldS); root.position.set(0, oldY, 0); root.updateMatrixWorld(true);
      if (o.clothMode && window.setClothMode) window.setClothMode(wasCloth);
      if (o.mood) setMood(wasMood);
      if (!wasOn) setFine(false);
    }
    return url;
  };

  return {
    isOn: () => on,
    setFine,
    setMood,
    get mood() { return moodNow; },
    setClothMode,
    adopt,
    invalidate,
    rebuildCasters,
    moveProps,
    adoptProps,
    render,
    shot,
  };
}
