// 鏡頭跟隨卡片：選表情時，把鏡頭轉到那張官方卡片的角度（連歪頭一起）。只動鏡頭，不動模型
import { THREE, GROUND } from './lib.js';
/** 表情 → 那張卡片裡頭的角度 [左右轉, 俯仰, 歪頭]（度）。抄自 tools/overlay/faces.json；「挑釁」用輪廓重解過的 fullpose.json */
export const CARD = {
  官方表情: [-5.8, 15.1, 15.9], 冷淡: [-31.6, 8, -1.1], 眨眼: [29.9, 9.5, -31.5], 不安: [18.4, 5.9, 30.1], 不甘: [80.5, 4.9, 25], 忍痛: [44.9, 18, -44.2], 失神: [8.9, -7.7, -16.7], 垂眸: [-32.7, 6.9, 28.7], 警戒: [44.7, 2.1, 14.1],
  異質者: [45.1, -9.4, 25.5], 大笑: [51.9, -0.7, -38.2], 迎戰: [4.6, 19.4, 3.2], 斥責: [-9.9, 7, 17.6], 竊笑: [-68, 5.9, 41.6], 慵懶: [-8.8, 14.2, 155.8], 挑釁: [-41.1, 0.3, 44.6], 得意: [25.9, 6.3, -1.4], 呼喊: [46.5, 1.3, 8.1],
};
/** 取景不是平視長鏡頭的卡片。f：鏡頭離眼睛那個平面多遠（設計單位，越小透視越強）；c：畫面正中央在哪裡（兩眼中間往右、往上）。由畫面裡建築、沙發的直線反推 */
export const VIEW = {
  不安: { f: 1913, c: [111.7, -156.1] }, // 從下往上看 20°，畫面歪 35°
  得意: { f: 1709, c: [138.5, -139.9] }, // 從上往下看 14°
};
const D = Math.PI / 180, V3 = THREE.Vector3, HEAD = [0, GROUND - 236, 15], EYE = [0, GROUND - 233.6, 0]; // 頭的中心；卡片取景的原點（設計座標）
const FOV = 24, LONG = 10, SIZE = 4.2, SEC = 0.5; // 平常的視角；卡片用長鏡頭（卡片幾乎沒有透視，廣角近拍會讓臉變瘦、耳朵變小）；畫面高度裝得下頭到肩膀；轉過去幾秒

/** 頭的方向 → 卡面座標（x 畫面右、y 上、z 朝鏡頭）的旋轉。有透視時，頭不在畫面正中央，看到的角度要扣掉視線的偏斜 */
export const headTurn = (name) => { const [y, p, r] = CARD[name], v = VIEW[name], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p * D, y * D, r * D, 'ZXY')).invert(); if (v) q.multiply(new THREE.Quaternion().setFromUnitVectors(new V3(-v.c[0], -v.c[1], -v.f).normalize(), new V3(0, 0, -1))); return q; };

/** S、rootY：模型在場景裡的縮放與高度 */
export function setupCardCam({ cam, ctl, S, rootY, frame }) {
  let roll = 0, run = null, last = 0;
  const half = (f) => Math.tan((f * D) / 2), size = () => 2 * cam.position.distanceTo(ctl.target) * half(cam.fov);
  const read = () => { const d = cam.position.clone().sub(ctl.target).normalize(); return { az: Math.atan2(d.x, d.z), el: Math.asin(d.y), roll, h: size(), fov: cam.fov, t: ctl.target.clone() }; };
  const put = (s) => { const d = s.h / 2 / half(s.fov), c = Math.cos(s.el); roll = s.roll; cam.fov = s.fov; cam.updateProjectionMatrix(); ctl.target.copy(s.t); cam.position.set(Math.sin(s.az) * c, Math.sin(s.el), Math.cos(s.az) * c).multiplyScalar(d).add(s.t); ctl.update(); };
  const glide = (to) => { run = { a: read(), b: to, k: 0 }; last = 0; };
  /** 卡片的角度換成鏡頭的位置。擺著姿勢時（「異質者」會仰頭）頭已經轉了，鏡頭跟著頭一起轉，看到的臉才和卡片一樣。box：指定取景 [右, 上, 高, 寬]（比對卡片用） */
  const aim = (name, box) => { const rig = window.rig, M = rig?.FK.M, o = M ? rig.ID.head * 12 : 0, F = box ?? frame?.(name), v = F && VIEW[name], [hx, hy, hz] = F ? EYE : HEAD; // F：姿勢也跟著卡片時，照卡片取景
    const at = M ? new V3(...[0, 4, 8].map((k) => M[o + k] * hx + M[o + k + 1] * hy + M[o + k + 2] * hz + M[o + k + 3])) : new V3(...HEAD);
    const q = headTurn(name); if (M) q.premultiply(rig.FK.R[rig.ID.head]);
    let [X, Y, Z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => new V3(...a).applyQuaternion(q)); const h = F ? Math.max(F[2] * (box ? 1 : 1.1), F[3] / cam.aspect) * S : SIZE / Math.min(1, cam.aspect), low = box ? 0 : 0.045 * h; // 1.1、low：下面留給按鈕
    const t = at.multiplyScalar(S).add(new V3(0, rootY, 0)).addScaledVector(Y, F ? F[1] * S - low : -0.05 * h).addScaledVector(X, F ? F[0] * S : 0); let fov = LONG;
    if (v) { const to = Z.clone().multiplyScalar(v.f * S).addScaledVector(X, (v.c[0] - F[0]) * S).addScaledVector(Y, (v.c[1] - F[1]) * S + low), L = to.length(); to.divideScalar(L); const k = new THREE.Quaternion().setFromUnitVectors(Z, to); [X, Y, Z] = [X, Y, Z].map((a) => a.applyQuaternion(k)); fov = (2 * Math.atan(h / 2 / L)) / D; } // 鏡頭的位置照卡片，只轉過去對準取景的中央
    const az = Math.atan2(Z.x, Z.z), el = Math.asin(Z.y), flat = new V3(Math.cos(az), 0, -Math.sin(az)), up = new V3().crossVectors(Z, flat);
    return { az, el, roll: Math.atan2(X.dot(up), X.dot(flat)), h, fov, t }; }; // 頭放在畫面中間偏上，下面留給按鈕
  ctl.addEventListener('start', () => (run = null)); // 使用者一動手就停
  return {
    cam, aim, get roll() { return roll; }, get moving() { return !!run; },
    /** 轉到這個表情的卡片角度；沒有卡片的表情回傳 false，鏡頭不動 */
    go(name) { if (!CARD[name]) return false; glide(aim(name)); return true; },
    /** 直接擺到指定的鏡頭（比對卡片時用） */
    pin(s) { run = null; put(s); },
    /** 慢慢轉到指定的方位（度）、距離、看哪裡（x＝畫面往右、y＝高度） */
    to(az, el, dist, x, y) { const a = az * D; glide({ az: a, el: el * D, roll: 0, h: 2 * dist * half(FOV), fov: FOV, t: new V3(x * Math.cos(a), y, -x * Math.sin(a)) }); },
    /** 扶正、換回平常的視角，看的方向和大小不變；now：不要動畫 */
    level(now) { const to = { ...read(), roll: 0, fov: FOV }; now ? ((run = null), put(to)) : glide(to); },
    /** 每格呼叫一次，在 ctl.update() 之前；正在轉就回傳 true */
    step() { if (!run) return false; const n = performance.now(), dt = last ? Math.min(0.05, (n - last) / 1000) : 0; last = n; const { a, b } = run, k = (run.k = Math.min(1, run.k + dt / SEC)), e = k * k * (3 - 2 * k), mix = (x, y) => x + (y - x) * e, turn = (x, y) => x + Math.atan2(Math.sin(y - x), Math.cos(y - x)) * e;
      put({ az: turn(a.az, b.az), el: mix(a.el, b.el), roll: turn(a.roll, b.roll), h: a.h * (b.h / a.h) ** e, fov: mix(a.fov, b.fov), t: a.t.clone().lerp(b.t, e) }); if (k === 1) run = null; return true; },
    /** 換算成平常視角的距離，給線的粗細用 */
    dist: () => size() / 2 / half(FOV),
  };
}
