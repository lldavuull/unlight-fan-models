// 骨架的總入口：第一次擺姿勢或飄動時才算權重；站立又沒在飄時用原本的材質，跟沒有骨架一樣。
import { THREE, root } from '../lib.js';
import { BODY, BONES, ID, LINKS } from './bones.js';
import { buildGLB, METER } from './glb.js';
import { boneTexture, plain, swapIn, swapOut } from './gpu.js';
import { FK, LIVE, blend, breathe, define, make, names, pose, solve } from './pose.js';
import { stat, weigh } from './weights.js';

const binds = new Map(); let tex = null;
/** 幫還沒綁過的零件算權重。表情是用到才建模的，所以換表情之後要再跑一次 */
const adopt = () => { for (const m of root.children) if (m.isMesh && !binds.has(m)) { const o = weigh(m); m.geometry.setAttribute('aJ', new THREE.BufferAttribute(o.J, 4)); m.geometry.setAttribute('aW', new THREE.BufferAttribute(o.W, 4)); binds.set(m, o); } };
let from = null, to = null, shown = null, t0 = -1, name = '站立', drift = false, amt = 0, last = 0, clock = 0, on = false, lines = null, frozen = null;
const TAGS = root.children.filter((m) => m.userData.tag), veil = (...ps) => { for (const m of TAGS) m.visible = !ps.some((p) => p?.hide?.includes(m.userData.tag)); };
const SEC = 0.55, ease = (x) => x * x * (3 - 2 * x);
const draw = () => { tex ??= boneTexture(FK.M, BONES.length); solve(drift || amt > 0 ? breathe(shown, clock, amt) : shown, clock, amt, LIVE); tex.needsUpdate = true; const want = !!(shown || amt > 0); if (want) { adopt(); for (const m of binds.keys()) swapIn(m); } else if (on) for (const m of binds.keys()) swapOut(m); on = want; if (lines) bones(); };

// ---------- 把骨頭畫出來 ----------
const E = [[0, 1], [0, 2], [0, 3], [0, 4], [5, 1], [5, 2], [5, 3], [5, 4], [1, 2], [2, 3], [3, 4], [4, 1]];
const bones = () => { const A = lines.geometry.attributes.position; let k = 0; BONES.forEach((o, i) => { const h = FK.P[i], tp = new THREE.Vector3(o.tip[0] - o.p[0], o.p[1] - o.tip[1], o.tip[2] - o.p[2]).applyQuaternion(FK.R[i]), l = tp.length(), w = Math.min(7, l * 0.13), a = new THREE.Vector3().crossVectors(tp, Math.abs(tp.x) > 0.8 * l ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)).normalize().multiplyScalar(w), b = new THREE.Vector3().crossVectors(tp, a).normalize().multiplyScalar(w), m = h.clone().addScaledVector(tp, 0.15), V = [h, m.clone().add(a), m.clone().add(b), m.clone().sub(a), m.clone().sub(b), h.clone().add(tp)]; for (const e of E) for (const j of e) A.setXYZ(k++, V[j].x, V[j].y, V[j].z); }); A.needsUpdate = true; };
const setBones = (v) => { if (!v === !lines) return; if (!v) { root.remove(lines); lines.geometry.dispose(); lines = null; return; } const g = new THREE.BufferGeometry(), C = BONES.flatMap((b, i) => Array.from({ length: 24 }, () => (i < BODY ? [0.1, 0.6, 0.95] : b.name.startsWith('hair') ? [0.1, 0.7, 0.35] : [0.95, 0.5, 0.05])).flat());
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BONES.length * 72), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true })); lines.name = 'rig_bones'; lines.renderOrder = 999; lines.frustumCulled = false; lines.raycast = () => {}; root.add(lines); solve(shown, clock, amt, LIVE); bones(); };

export const rig = {
  BONES, ID, LINKS, FK, METER, names, stat, binds, define,
  /** 擺姿勢：名稱或 make() 的描述；now＝不要過渡，直接到位 */
  setPose(n, now = false) { from = shown; to = typeof n === 'string' || !n ? pose(n) : make(n); name = typeof n === 'string' ? n : n ? '自訂' : '站立'; if (now) { shown = to; t0 = -1; veil(to); draw(); } else { t0 = performance.now(); veil(from, to); } }, get pose() { return name; },
  setDrift(v) { drift = !!v; last = performance.now(); }, get drifting() { return drift; }, setBones, get showing() { return !!lines; },
  /** 飄動停在第 t 秒（拍照用）；null＝恢復 */
  freeze(t, k = 1) { frozen = t; if (t !== null) { clock = t; amt = k; drift = k > 0; draw(); } },
  /** 換表情或檢視方式之後，讓新的零件、新的材質接上骨架 */
  refresh() { if (on) draw(); },
  /** 每一格呼叫；回傳畫面有沒有在動 */
  tick() { const t = performance.now(); let busy = false; if (frozen !== null) return false; const dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (t0 >= 0) { const k = Math.min(1, (t - t0) / 1000 / SEC); shown = blend(from, to, ease(k)); if (k >= 1) { t0 = -1; veil(to); } busy = true; }
    const goal = drift ? 1 : 0; if (amt !== goal) { amt = goal > amt ? Math.min(1, amt + dt / 1.2) : Math.max(0, amt - dt / 0.8); busy = true; } if (amt > 0) { clock += dt; busy = true; }
    if (busy) draw(); return busy; },
  /** 換回原本的材質做 f（匯出、量測），做完再接上 */
  plainly(f) { const was = on; if (was) for (const m of binds.keys()) swapOut(m); try { return f(); } finally { if (was) for (const m of binds.keys()) swapIn(m); } },
  /** 用擺好姿勢的頂點位置做 f（點選部件時用；平常姿勢只在顯示卡上算） */
  posed(f) { if (!on) return f(); const M = FK.M, keep = []; for (const [m, o] of binds) { const g = m.geometry, p = g.attributes.position, P = p.array, n = p.count, Q = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const w = o.W[i * 4 + k]; if (!w) continue; const b = o.J[i * 4 + k] * 12; for (let r = 0; r < 3; r++) Q[i * 3 + r] += w * (M[b + r * 4] * P[i * 3] + M[b + r * 4 + 1] * P[i * 3 + 1] + M[b + r * 4 + 2] * P[i * 3 + 2] + M[b + r * 4 + 3]); }
      keep.push([g, p]); g.attributes.position = new THREE.BufferAttribute(Q, 3); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); }
    try { return f(); } finally { for (const [g, p] of keep) { g.attributes.position = p; g.boundingSphere = null; } } },
  async glb() { adopt(); const list = [...binds].filter(([m]) => m.visible || m.userData.tag).map(([m, o]) => ({ m, mat: plain(m.material), ...o })); const r = await buildGLB(list); draw(); return r; },
};
