// 畫風的開關（柔和上色、千禧年畫風共用）：材質、場景、頭部位置的同步、只在需要時重畫。
// 暫停：開了精緻渲染、看別的「表面」、生日場景時先讓開（hold），結束後自動恢復。
// 要多加一種畫風：在 STYLES 加一筆，main.js 加一顆按鈕。
import { THREE, root, U, GROUND } from '../lib.js';
import { G, dressSoft } from './soft.js';
import { setupStage, LIGHT, PLAIN } from './stage.js';
import { Film, castShadow, CALM } from './film.js';
import { G as INK, dressInk } from '../y2k/ink.js';
import { paper } from '../y2k/page.js';
/** dress：換材質；stage：場景（第一次用到才建）；light：有場景時主角身上的光色；scene：預設要不要場景；page：沒有立體場景時人物畫在透明底上，再由它鋪底，scene 決定底上有沒有圖案（沒寫＝連平常的底色一起畫） */
const STYLES = {
  soft: { dress: dressSoft, stage: setupStage, light: LIGHT, scene: true },
  y2k: { dress: dressInk, scene: false, page: paper },
};
const HEAD0 = new THREE.Vector3(0, GROUND - 236, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), RGB = (c) => c.map((v) => v / 255);

/** R、scene：畫面；rootY：模型的高度；cam：透視相機（背景一律用它畫）；onChange(看得到的畫風或 '', 場景)：按鈕跟著亮 */
export function setupSoft({ R, scene, rootY, cam, onChange }) {
  let on = false, style = 'soft', film = null, ver = 0, busy = 0, rest = 0, keyMe = '', keyBg = '', fall = ''; const looks = {}, stages = {}, sets = Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, v.scene])), blank = { near: new THREE.Group() }, hold = new Set(), noSet = new Set(), store = {}, t0 = performance.now();
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; // 使用者在系統裡關掉動畫：花瓣停著
  const active = () => on && !hold.size, staged = () => active() && sets[style] && !!STYLES[style].stage && !noSet.size;
  const scened = () => active() && sets[style] && !noSet.size && !!(STYLES[style].stage || STYLES[style].page); /* 有沒有場景：露台是立體的，玫瑰窗印在紙上 */ const invalidate = () => { ver++; };
  if (typeof addEventListener === 'function') for (const e of ['pointerdown', 'pointerup', 'click', 'input', 'keydown']) addEventListener(e, () => (busy = performance.now() + 700), { capture: true, passive: true }); // 按了什麼：接下來一小段時間每格都重畫，不必一個個按鈕去通知
  const tint = () => { const L = (staged() && STYLES[style].light) || PLAIN; G.uKey.value.set(...L.key); G.uAmb.value.set(...L.amb); G.uRAC.value.set(...RGB(L.ra)); G.uRBC.value.set(...RGB(L.rb)); };
  let shown = ''; // 現在身上是哪一種畫風的材質
  const sync = () => { const a = active() ? style : ''; if (a !== shown) { const go = () => { looks[shown]?.swap(false); if (a) (looks[a] ??= STYLES[a].dress(root)).swap(true); }; /* 一定先換回原本的材質，才能記下來 */ window.rig?.reskin ? window.rig.reskin(go) : go(); shown = a; }
    if (staged() && !stages[style]) { stages[style] = STYLES[style].stage(rootY); scene.add(stages[style].near); } if (a) { film ??= new Film(R, scene); film.stage = (staged() && stages[style]) || blank; } tint(); invalidate(); onChange?.(a, scened()); return on; };
  const head = () => { const rig = window.rig, i = rig?.ID?.head; if (rig && i !== undefined && rig.FK?.M && rig.FK.R[i]) { const M = rig.FK.M, o = i * 12, { x, y, z } = HEAD0; G.uHC.value.set(M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3], M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7], M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]); G.uHR.value.setFromMatrix4(m4.makeRotationFromQuaternion(q.copy(rig.FK.R[i]).invert())); } else { G.uHC.value.copy(HEAD0); G.uHR.value.identity(); } };
  const shade = () => { if (window.rig?.acting && stages[style].u.tSh.value) return; /* 連續動作時頂點是站直的樣子，影子等停下來再算 */ const v = ver + '|' + (window.rig?.stat.ver ?? 0); if (fall === v) return; fall = v; stages[style].u.tSh.value = castShadow(R, scene, root, store); }, far = (c) => Math.max(4, Math.hypot(c.position.x, c.position.z)), num = (a) => Array.from(a, (v) => v.toFixed(4)).join();
  /** 畫一格。c：現在用的相機；回傳 false 表示沒有接手，照平常的方式畫 */
  const render = (c) => { if (!active()) return false; head(); INK.uRes.value = R.domElement.height; const S1 = staged(), page = STYLES[style].page, bare = !S1 && !page; if (!S1 && noSet.size) return false; // 生日：場景自己會動，照平常的方式畫
    const now = performance.now(); film.moving = root.userData.live ?? []; const size = film.size(R.domElement.width, R.domElement.height), drift = window.rig?.stat?.frames ?? 0; c.updateMatrixWorld(); cam.updateMatrixWorld();
    const kc = num(c.matrixWorld.elements) + num(c.projectionMatrix.elements), kb = num(cam.matrixWorld.elements) + num(cam.projectionMatrix.elements), kl = num(U.uLight.value.toArray()) + U.uFill.value + '|' + U.uLine.value + '|' + drift + '|' + (window.rig?.stat?.ver ?? 0), moved = size || kc + kl + ver !== keyMe || now < busy;
    if (moved) { if (S1) shade(); film.person(c, false, bare); rest = now; } else if (film.n < CALM && (film.n < 6 || now - rest < 900)) film.person(c, true, bare); /* 停下來了：細線慢慢變平滑；電腦慢的話少疊幾次 */
    film.live(c); if (!S1) { keyMe = kc + kl + ver; page ? page(R, film, c, scened()) : film.show(); return true; } if (size || kb + ver !== keyBg) { film.back(cam, far(cam)); keyBg = kb + ver; } keyMe = kc + kl + ver; film.out(c, far(c), still ? 12 : (now - t0) / 1000); return true; };
  /** 高畫質截圖（檢視器的單位）：az、el 方位與仰角、dist 距離、x、y 看哪裡、w、h 尺寸、t 花瓣停在第幾秒；style 哪一種畫風（沒寫＝柔和上色）；scene 要不要背景（沒寫＝那種畫風的預設） */
  const shot = (o = {}) => { const k0 = o.style ?? 'soft', was = [on, style, sets[k0]]; on = true; style = k0; sets[k0] = o.scene ?? STYLES[k0].scene; sync(); head(); const w = o.w ?? 900, h = o.h ?? 1200, k = o.ss ?? 1, a = ((o.az ?? 18) * Math.PI) / 180, e = ((o.el ?? 2) * Math.PI) / 180, d = o.dist ?? 38, y = o.y ?? -0.6, x = o.x ?? 0, c = new THREE.PerspectiveCamera(o.fov ?? 24, w / h, 0.4, 400);
    c.position.set(x * Math.cos(a) + d * Math.sin(a) * Math.cos(e), y + d * Math.sin(e), -x * Math.sin(a) + d * Math.cos(a) * Math.cos(e)); c.lookAt(x * Math.cos(a), y, -x * Math.sin(a)); c.updateMatrixWorld(true); const S1 = staged(), page = active() && STYLES[k0].page, rt = new THREE.WebGLRenderTarget(w * k, h * k, { samples: S1 || page ? 0 : 4 }), b = new Uint8Array(w * h * k * k * 4);
    INK.uRes.value = h * k; if (S1 || page) { const f = new Film(R, scene, film.stage); f.moving = root.userData.live ?? []; f.size(w * k, h * k); if (S1) shade(); for (let i = 0; i < (o.calm ?? 1); i++) f.person(c, i > 0); f.live(c); if (!S1) page(R, f, c, scened(), rt); else { f.back(c, far(c)); f.out(c, far(c), o.t ?? 12, rt); } f.free(); } else { R.setRenderTarget(rt); R.render(scene, c); R.setRenderTarget(null); }
    R.readRenderTargetPixels(rt, 0, 0, w * k, h * k, b); rt.dispose(); [on, style, sets[k0]] = was; sync(); const v = document.createElement('canvas'), g = v.getContext('2d'); v.width = w * k; v.height = h * k; const im = g.createImageData(w * k, h * k), W = w * k * 4; for (let r = 0; r < h * k; r++) im.data.set(b.subarray((h * k - 1 - r) * W, (h * k - r) * W), r * W); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0);
    if (k === 1) return v.toDataURL(o.png ? 'image/png' : 'image/jpeg', o.q ?? 0.93); const s = document.createElement('canvas'), z = s.getContext('2d'); s.width = w; s.height = h; z.imageSmoothingQuality = 'high'; z.drawImage(v, 0, 0, w, h); return s.toDataURL(o.png ? 'image/png' : 'image/jpeg', o.q ?? 0.93); };
  return { isOn: () => on, isShown: active, hasScene: () => sets[style], render, shot, invalidate,
    /** 換畫風：'soft'、'y2k'；''＝原本的畫法 */
    setStyle(k) { on = !!k; if (k) style = k; return sync(); }, setScene(v) { sets[style] = v === undefined ? !sets[style] : !!v; sync(); return sets[style]; },
    /** 暫停（v＝true）或恢復；why：誰要求的；scene：只收掉背景，上色照舊 */
    hold(why, v, only) { const H = only ? noSet : hold; if (H.has(why) === !!v) return; v ? H.add(why) : H.delete(why); sync(); },
    /** 換表情時新做的零件 */
    adopt(ms) { for (const k in looks) if (k !== shown) looks[k].adopt(ms, false); looks[shown]?.adopt(ms, true); /* 正在用的最後才換 */ invalidate(); },
    get style() { return style; }, get stage() { return stages[style]; }, get look() { return looks[style]; } };
}
