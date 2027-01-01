// 綁骨骼的總入口：第一次按按鈕才建骨架與權重；沒啟用時不碰任何頂點、材質。
import { THREE, root, smooth } from './lib.js'; import { BANGS, CAP, FRILL, SHOCK } from './head.js'; import { zone } from './fit.js';
import { BONES, ID } from './rig_bones.js';
import { hairRig, shockRig, CHAINS } from './rig_hair.js';
import { POSES, FK, initFK, solve, LIVE, LOOP, UP, FACE_UP } from './rig_pose.js';
import { boneTexture, swapIn, swapOut } from './rig_gpu.js';
import { weigh, bindHead, bindBody } from './rig_weights.js';
import { buildGLB, METER } from './rig_glb.js';
/** cut：[nHead, arm0, arm1]；btn：main.js 的按鈕產生器；onShock：第一次需要異質者髮束時觸發延遲建模；root 內容到此為止都是基本零件，之後加的都是表情（全部跟 head） */
export function setupRig({ cut, btn, onShock }) {
  const base = root.children.length; let binds = null, soles, tex, lines = null, pose = null, poseName = null, home = null /* 沒有指定姿勢時怎麼站；null＝設計圖的直立站姿 */, drift = false, t0 = 0, fixed = null, calm = 1, raf = 0; const stat = { frames: 0, t: 0, ms: 0, ver: 0, act: 0 };
  const keep = (o) => { const a = o.m.geometry.attributes; o.P = a.position.array.slice(); o.N = a.normal.array.slice(); o.O = a.aOut?.array.slice(); o.dirty = false; return o; };
  const mat0 = new Map(root.children.map((m) => [m, m.material]));
  const pendingShock = [], pendingBody = [];
  const markHair = (o, h0) => { o.hair = false; for (let i = 0; i < o.J.length; i++) if (o.W[i] > 0 && o.J[i] >= h0) { o.hair = true; break; } return o; };
  const init = () => { if (binds) return; const ms = root.children.slice(0, base), t = performance.now(); binds = weigh(ms, cut, hairRig(ms, cut[0], (m) => mat0.get(m) ?? m.material)).map(keep);
    if (pendingShock.length) { const sm = shockRig(pendingShock); for (const m of pendingShock) binds.push(keep(sm.get(m) ?? bindHead(m))); pendingShock.length = 0; }
    if (pendingBody.length) { for (const m of pendingBody) binds.push(Object.assign(keep(bindBody(m)), { hair: false })); pendingBody.length = 0; }
    initFK(); const h0 = ID.leftTailRoot;
    for (const o of binds) markHair(o, h0);
    soles = binds.filter((o) => o.m.name === 'sole').map((o) => [o.J[0], o.P]); tex = boneTexture(FK.M, BONES.length); adopt(); api.initMs = Math.round(performance.now() - t); };
  const adopt = () => { const have = new Set(binds.map((o) => o.m)); for (const m of root.children.slice(base)) if (m.isMesh && !have.has(m)) binds.push(Object.assign(keep(m.userData.fullBody ? bindBody(m) : bindHead(m)), { hair: false })); };
  /** 延遲建好的「異質者」網格接上骨架與 GPU 骨矩陣貼圖 */
  const adoptShock = (added) => {
    if (!added?.length) return;
    for (const m of added) mat0.set(m, m.material);
    if (!binds) { pendingShock.push(...added); return; }
    actEnd();
    const sm = shockRig(added), h0 = ID.leftTailRoot;
    initFK(); tex?.dispose(); tex = boneTexture(FK.M, BONES.length);
    for (const m of added) {
      const o = markHair(keep(sm.get(m) ?? bindHead(m)), h0);
      binds.push(o);
    }
    if (pose || drift) refresh();
  };
  /** 延遲建好的完整身體網格（隱藏衣服時）接上骨架權重並立即同步目前姿勢 */
  const adoptBody = (added) => {
    if (!added?.length) return;
    for (const m of added) mat0.set(m, m.material);
    if (!binds) { pendingBody.push(...added); return; }
    actEnd();
    for (const m of added) binds.push(Object.assign(keep(bindBody(m)), { hair: false }));
    if (pose || drift) refresh();
  };
  /** 延遲建好的其他衣服：bind(網格) 給權重；披著的長髮也跟著頭髮一起飄 */
  const adoptCostume = (added, bind) => { init(); actEnd(); const h0 = ID.leftTailRoot; for (const m of added) { mat0.set(m, m.material); binds.push(markHair(keep(bind(m)), h0)); } if (pose || drift) refresh(); };
  const flag = (o) => { const a = o.m.geometry.attributes; a.position.needsUpdate = a.normal.needsUpdate = true; if (a.aOut) a.aOut.needsUpdate = true; o.m.geometry.computeBoundingSphere(); if (o.m.geometry.boundingBox) o.m.geometry.computeBoundingBox(); normals(o.m); };
  const normals = (m) => { const l = m.children.find((c) => c.name.endsWith('_nor')); if (!l) return; const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, q = l.geometry.attributes.position, c = q.count / 2, st = Math.max(1, Math.floor((p.count - 1) / Math.max(1, c - 1))); for (let i = 0; i < c; i++) { const k = Math.min(p.count - 1, i * st); q.setXYZ(i * 2, p.getX(k), p.getY(k), p.getZ(k)); q.setXYZ(i * 2 + 1, p.getX(k) + n.getX(k) * 5, p.getY(k) + n.getY(k) * 5, p.getZ(k) + n.getZ(k) * 5); } q.needsUpdate = true; };
  const restore = (o) => { if (!o.dirty) return; const a = o.m.geometry.attributes; a.position.array.set(o.P); a.normal.array.set(o.N); a.aOut?.array.set(o.O); o.dirty = false; flag(o); };
  /** CPU 線性混合蒙皮：position／normal／aOut 直接改寫 */
  const bend = (o) => { const a = o.m.geometry.attributes, p = a.position.array, n = a.normal.array, u = a.aOut?.array, { P, N, O, J, W } = o, M = FK.M, B = new Float64Array(12), len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
    for (let i = 0, k = 0; k < P.length; i += 4, k += 3) { B.fill(0); for (let q = 0; q < 4; q++) { const w = W[i + q]; if (!w) break; const b = J[i + q] * 12; for (let e = 0; e < 12; e++) B[e] += w * M[b + e]; }
      const x = P[k], y = P[k + 1], z = P[k + 2]; p[k] = B[0] * x + B[1] * y + B[2] * z + B[3]; p[k + 1] = B[4] * x + B[5] * y + B[6] * z + B[7]; p[k + 2] = B[8] * x + B[9] * y + B[10] * z + B[11];
      for (const [S, D] of u ? [[N, n], [O, u]] : [[N, n]]) { const c = S[k], d = S[k + 1], f = S[k + 2], X = B[0] * c + B[1] * d + B[2] * f, Y = B[4] * c + B[5] * d + B[6] * f, Z = B[8] * c + B[9] * d + B[10] * f, l = len(X, Y, Z), g = l > 1e-9 ? len(c, d, f) / l : 0; D[k] = X * g; D[k + 1] = Y * g; D[k + 2] = Z * g; } } // 長度照原本（aOut 的長度就是線寬）
    o.dirty = true; flag(o); };
  const refresh = () => { if (live) return act(live); stat.ver++; solve(pose, now(), drift ? amount() : 0, period, soles); for (const o of binds) (pose && !(drift && o.hair) ? bend : restore)(o); tex.needsUpdate = true; if (lines) drawBones(); };
  // ---------- 飄動 ----------
  let period = LIVE; const now = () => fixed ?? (performance.now() - t0) / 1000, amount = () => (fixed === null ? smooth(0, 1.6, now()) : calm);
  const gpuOn = (o) => { const g = o.m.geometry; if (!g.attributes.aJ) { o.skin ??= [new THREE.BufferAttribute(o.J, 4), new THREE.BufferAttribute(o.W, 4)]; /* 留著重用，不必每次重新上傳 */ g.setAttribute('aJ', o.skin[0]); g.setAttribute('aW', o.skin[1]); } o.m.frustumCulled = false; o.m.children.forEach((c) => (c.frustumCulled = false)); swapIn(o.m); };
  const gpuOff = (o) => { swapOut(o.m); o.m.frustumCulled = true; o.m.children.forEach((c) => (c.frustumCulled = true)); o.m.geometry.deleteAttribute('aJ'); o.m.geometry.deleteAttribute('aW'); }, hairOn = () => { for (const o of binds) if (o.hair) gpuOn(o); };
  const hairOff = () => { for (const o of binds) if (o.hair) gpuOff(o); };
  // ---------- 連續動作（丟刀）：全身都在顯示卡上變形，每格只算骨頭。擺一次姿勢要重算兩百萬個頂點（約 0.4 秒），動作中不能那樣做 ----------
  // 擺好姿勢的頂點先收著，動作時換上一份靜止的頂點；做完換回來就好，不用重算
  let live = null; // 這一格的姿勢；null＝沒有在動。動作中 rig.pose 不變
  const PART = ['position', 'normal', 'aOut'], attrs = (o, L) => PART.forEach((k, i) => L[i] && o.m.geometry.setAttribute(k, L[i]));
  const flatten = (o) => { if (!o.dirty) return; o.bent = PART.map((k) => o.m.geometry.attributes[k]); if (o.flat?.[0].array !== o.P) o.flat = [o.P, o.N, o.O].map((a) => a && new THREE.BufferAttribute(a, 3)); attrs(o, o.flat); };
  const act = (p) => { init(); if (!live) { adopt(); binds.forEach(flatten); } live = p; solve(p, now(), drift ? amount() : 0, period, soles); tex.needsUpdate = true; for (const o of binds) gpuOn(o); if (lines) drawBones(); stat.frames++; stat.act++; };
  /** 動作結束：換回平常的畫法。go＝false：接著馬上要擺別的姿勢 */
  const actEnd = (go = true) => { if (!live) return; live = null; for (const o of binds) { if (!(drift && o.hair)) gpuOff(o); if (o.bent) { attrs(o, o.bent); o.bent = null; } } if (!go) return; stat.ver++; solve(pose, now(), drift ? amount() : 0, period, soles); tex.needsUpdate = true; if (lines) drawBones(); for (const o of binds) { const on = !!pose && !(drift && o.hair); if (on !== o.dirty) (on ? bend : restore)(o); } };
  const flat0 = [...BANGS, ...CAP, ...FRILL, ...root.children.filter((m, i) => m.name === 'hairshadow' || (i >= zone.tail[0] && i < zone.tail[1] && (m.name === 'tail' || m.name === 'part' || m.name === 'strand')))], swap = (on) => { flat0.forEach((m) => (m.visible = !on)); SHOCK.forEach((m) => (m.visible = on)); }; flat0.forEach((m) => (m.userData.down = true)); // down：「異質者」時要收起來的零件，和 up 相反； 揚起時瀏海、額頭髮影、馬尾換成照官方圖做的那一套
   let goal = 0, last = 0; // 飄起：突然揚起、慢慢落下
  const step = () => { const a = performance.now(), dt = Math.min(0.1, (a - last) / 1000); last = a; UP.v = fixed === null ? UP.v + (goal - UP.v) * (1 - Math.exp(-dt * (goal > UP.v ? 7 : 2))) : goal; swap(UP.v > 0.55); // 瀏海掀開時，額頭上的髮影跟著消失
    solve(live ?? pose, now(), amount(), period, soles); tex.needsUpdate = true; hairOn(); if (lines) drawBones(); stat.ms = stat.ms * 0.95 + (performance.now() - a) * 0.05; };
  const loop = () => { if (!drift) return; if (fixed === null) step(); const t = performance.now(); if (!stat.t) stat.t = t; stat.frames++; raf = requestAnimationFrame(loop); };
  const setDrift = (on) => { init(); if (on === drift) return on; drift = on; cancelAnimationFrame(raf); if (on) { t0 = performance.now(); stat.frames = stat.t = 0; refresh(); hairOn(); loop(); } else { UP.v = 0; swap(false); fixed = null; period = LIVE; hairOff(); refresh(); } return on; };
  // ---------- 骨骼線 ----------
  const E = [[0, 1], [0, 2], [0, 3], [0, 4], [5, 1], [5, 2], [5, 3], [5, 4], [1, 2], [2, 3], [3, 4], [4, 1]], u = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), tp = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const drawBones = () => { const A = lines.geometry.attributes.position; let k = 0; BONES.forEach((o, i) => { const h = FK.P[i]; tp.set(...o.tip).sub(u.set(...o.p)).applyQuaternion(FK.R[i]); const l = tp.length(), w = Math.min(7, l * 0.13); a.crossVectors(tp, Math.abs(tp.x) > 0.8 * l ? Z : X).normalize().multiplyScalar(w); b.crossVectors(tp, a).normalize().multiplyScalar(w); const m = h.clone().addScaledVector(tp, 0.15), V = [h, m.clone().add(a), m.clone().add(b), m.clone().sub(a), m.clone().sub(b), q.copy(h).add(tp)]; for (const e of E) for (const j of e) A.setXYZ(k++, V[j].x, V[j].y, V[j].z); }); A.needsUpdate = true; };
  const setBones = (on) => { init(); if (!on === !lines) return on; if (!on) { root.remove(lines); lines.geometry.dispose(); lines = null; return false; } const n = BONES.length * 24, g = new THREE.BufferGeometry(), C = []; BONES.forEach((o, i) => { const c = i < 52 ? [0.1, 0.75, 1] : o.name.startsWith('skirt') ? [1, 0.6, 0.1] : [0.1, 0.85, 0.35]; for (let k = 0; k < 24; k++) C.push(...c); });
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true })); lines.name = 'rig_bones'; lines.renderOrder = 999; lines.frustumCulled = false; lines.raycast = () => {}; root.add(lines); solve(pose, now(), drift ? amount() : 0, period, soles); drawBones(); return true; };
  const setPose = (name, deg) => { init(); actEnd(false); poseName = name; pose = name == null ? home : typeof name === 'string' ? POSES[name](deg) : name; refresh(); return poseName; }, setHome = (p, go = true) => { home = p; if (go) setPose(null); }, straight = () => { init(); actEnd(false); poseName = pose = null; refresh(); }; // straight：不管 home，先回到直立（接著要擺別的姿勢時用，省一次計算）
  // ---------- 表情：新零件一定在靜止姿勢建（會取用頭部的法線），再套回目前姿勢 ----------
  let auto = false; const face = window.setFace;
  const names = [null, ...Object.keys(POSES)]; let pi = 0;
  btn('骨架', (e) => e.classList.toggle('on', !!setBones(!lines))); btn('測試姿勢：站立', (e) => { pi = (pi + 1) % names.length; setPose(names[pi]); e.textContent = '測試姿勢：' + (names[pi] ?? '站立'); e.classList.toggle('on', pi > 0); });
  const driftBtn = btn('頭髮飄動', (e) => e.classList.toggle('on', setDrift(!drift)));
  window.setFace = (o) => { goal = FACE_UP[typeof o === 'string' ? o : o?.face] ?? 0; if (goal === 1) { onShock?.(); if (!drift) { if (driftBtn) driftBtn.click(); else setDrift(true); } } if (!binds) return face(o); actEnd(); const rest = binds.filter((k) => k.dirty); rest.forEach(restore); { const moved = new Set(face(o)); for (const k of binds) if (moved.has(k.m)) k.P = k.m.geometry.attributes.position.array.slice(); } adopt(); /* 下巴跟表情變了形，靜止位置要重抄 */ if (goal === 1 && poseName == null) { auto = true; setPose('異質者'); } else if (goal < 1 && auto && poseName === '異質者') setPose(null); else if (pose) refresh(); if (goal < 1) auto = false; };
  const api = window.rig = { act, actEnd, adoptShock, adoptBody, adoptCostume, /** 只算骨頭在哪裡，不動畫面（先算好刀在哪裡放手）；算完要自己算回來 */ probe(p) { init(); solve(p, now(), drift ? amount() : 0, period, soles); }, get acting() { return !!live; }, /** 動作中要換材質：先換回原本的（off）做 f，做完再接上骨架 */ reskin(f) { if (!live) return f(); for (const o of binds) swapOut(o.m); try { return f(); } finally { for (const o of binds) swapIn(o.m); } }, setPose, setHome, straight, setBones, setDrift, stat, BONES, CHAINS, POSES, FK, METER, ID, /** 現在擺的姿勢（配件用來知道是不是別人改了） */ get pose() { return pose; }, get binds() { init(); return binds; }, reset() { if (!binds) return; setDrift(false); setBones(false); setPose(null); },
    /** 先回到站直的樣子做 f，做完再套回目前的姿勢（若本來就已還原成靜止姿勢，不提前 refresh 避免覆寫剛改好的下巴） */ atRest(f) { if (!binds) return f(); actEnd(); const dirty = binds.filter((k) => k.dirty); if (!dirty.length) return f(); dirty.forEach(restore); try { return f(); } finally { refresh(); } },
    /** 飄動停在第 t 秒（檢查用）；null＝恢復播放；k＝飄動量，0 為描線的原位 */ driftAt(t, looped, k = 1) { setDrift(true); fixed = t; calm = k; period = looped ? LOOP : LIVE; if (t === null) t0 = performance.now() - 2000; step(); return FK.hits; } };
  window.exportGLB = async (save = true) => { init(); actEnd(); const mats = () => binds.forEach((o) => (o.mat = mat0.get(o.m) ?? o.m.material)); mats(); if (binds.some((o) => !o.mat.uniforms || o.mat.uniforms.uMode)) { window.setView('上色'); mats(); }
    const t = performance.now(), up = UP.v; UP.v = 0; swap(false); const r = await buildGLB(binds.filter((o) => !o.m.userData.costume)); UP.v = up; swap(up > 0.55); refresh(); r.ms = Math.round(performance.now() - t); r.bytes = r.glb.byteLength; if (save && typeof document !== 'undefined') { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([r.glb], { type: 'model/gltf-binary' })); l.download = 'sheri_rigged.glb'; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000); } return r; };
  return api;
}
