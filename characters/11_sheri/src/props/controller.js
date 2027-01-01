// 配件的開關：按了才建模；掛在 root 底下的一個群組裡，跟著手的骨頭走。
// 會動的（飛起來的刀、黑犬）和發亮、透明的零件放進另外一層（soft/film.js 的 live），每格只重畫它們。
import { THREE, root } from '../lib.js'; import { LIVE } from '../soft/film.js'; import { meshes } from './kit.js'; import { knife } from './knife.js'; import { makeVolley, tintTrail } from './volley.js'; import { stance, gripMat, clawMats, FIST, SPREAD } from './stance.js';
const M4 = THREE.Matrix4;
/** adopt(網格)：新做的零件交給各種畫法換材質；dirty()：畫面要重畫 */
export function setupProps({ adopt, dirty, rig = () => window.rig }) {
  const G = new THREE.Group(); G.name = 'props'; root.userData.props = []; root.userData.live = []; const items = new Map(); let ver = -1;
  /** 骨頭現在的矩陣 */
  const bone = (n) => { const r = rig(), i = r?.ID?.[n], M = r?.FK?.M; if (!M || i === undefined) return new M4(); const o = i * 12; return new M4().set(M[o], M[o + 1], M[o + 2], M[o + 3], M[o + 4], M[o + 5], M[o + 6], M[o + 7], M[o + 8], M[o + 9], M[o + 10], M[o + 11], 0, 0, 0, 1); };
  const relist = () => { root.userData.live = [...items.values()].filter((it) => it.on).flatMap((it) => it.live); dirty?.(); };
  /** 掛一件東西：bone 跟著哪根骨頭；rest 在靜止姿勢裡放哪裡（也可以是函式：給它 bone，自己算出現在的位置）；live 整件都會動 */
  const hang = (id, make, boneName, rest, live = false) => { let it = items.get(id); if (!G.parent) root.add(G); /* 用到才掛上去，沒用配件時和以前完全一樣 */ if (!it) { const g = make(); g.matrixAutoUpdate = false; G.add(g); const ms = meshes(g); items.set(id, (it = { g, live: live ? ms : ms.filter((m) => m.userData.prop?.role === 'keep' && !m.userData.still) })); /* still：畫在人物那一層（裂痕） */ it.live.forEach((m) => m.traverse((q) => q.layers.enable(LIVE))); root.userData.props.push(...ms); adopt?.(ms); } Object.assign(it, { bone: boneName, rest: rest ?? new M4(), on: true }); it.g.visible = true; ver = -1; relist(); return it; };
  const drop = (...ids) => { for (const id of ids.length ? ids : [...items.keys()]) { const it = items.get(id); if (it) { it.on = false; it.g.visible = false; } } relist(); };
  const sync = () => { const s = rig()?.stat, v = s ? s.ver + '/' + s.act : 0; if (v === ver) return; ver = v; for (const it of items.values()) if (it.on && !it.free) { it.g.matrix.copy(typeof it.rest === 'function' ? it.rest(bone) : it.bone ? bone(it.bone).multiply(it.rest) : it.rest); it.g.matrixWorldNeedsUpdate = true; } dirty?.(); };
  return { G, items, hang, drop, sync, bone, dispose() { root.remove(G); root.userData.props = []; root.userData.live = []; }, knife, makeVolley, tintTrail, stance, gripMat, clawMats, FIST, SPREAD };
}
