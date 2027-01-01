// 比例修正（以官方立繪為準）：全部零件建好後，對頂點做一次平順變形。原始量測資料不動。
import { root, GROUND, mix, smooth, pchip } from './lib.js';
export const FIT = { head: 1.065, chin: 316, tall: 2.9, crown: 29.6, armIn: 16, puff: 0.84, shoulder: 0.93 };
// 上半臉收窄（依使用者在正面截圖畫的線）：眼睛範圍內不動，愈往兩側收愈多；整顆頭套同一個單調變形，髮、髮帶與臉皮的前後層次不變
const NAR = pchip([92, 110, 126, 148, 170, 190, 215, 235, 250, 260, 270, 280, 292], [0, 8.5, 12.8, 13.8, 13.4, 12.6, 11.5, 10.5, 9.5, 7, 3, 1, 0]), NT = 17;
const nd = (r) => (r <= 92 || r >= 292 ? 0 : NAR(r));
export const narrow = (x, r, tail) => { const a = Math.abs(x), g = smooth(58, 86, a), k = tail ? Math.max(smooth(86, 96, a), smooth(178, 200, r)) : 0; return x - Math.sign(x) * mix(nd(r) * g, NT, k); };
// 眼睛以下拉長：下巴不動，眼睛以上整個往上抬（眼到下巴變長，臉才不顯幼）
const TS = pchip([250, 262, 304, 316], [1, 0.87, 0.13, 0]); export const tallR = (r) => r - FIT.tall * (r <= 250 ? 1 : r >= 316 ? 0 : TS(r)) + (r < 205 ? FIT.crown * ((205 - r) / 113) ** 1.35 : 0); // 後半：眉毛以上往下收，頭頂不會太高
const solve = (f, v, a, b) => { for (let i = 0; i < 48; i++) { const m = (a + b) / 2; f(m) < v ? (a = m) : (b = m); } return (a + b) / 2; };
/** 定型後的位置（x、離兩眼中點往下的 y、z）-> 建模用的頭部座標：零件要放在「量到的位置」時用 */
export const unfit = (x, y, z) => { const r = solve(tallR, FIT.chin + (233.6 + y - FIT.chin) / FIT.head, 60, 330); return [Math.sign(x) * solve((a) => narrow(a, r), Math.abs(x) / FIT.head, 0, 130), r, z / FIT.head]; };
/** 反過來：建模用的頭部座標 -> 定型後的位置（y 為離兩眼中點往下） */
export const refit = (x, r, z) => [narrow(x, r) * FIT.head, FIT.chin + (tallR(r) - FIT.chin) * FIT.head - 233.6, z * FIT.head];
export const zone = { ear: [0, 0], tail: [0, 0] }; // 耳朵直接照收窄後的臉建；馬尾整條平移
const cx = pchip([340, 385, 438, 512, 580, 654, 700, 748, 795, 850], [80, 112, 123, 139, 164, 199, 222, 243, 289, 325]); // 手臂中線
const g = pchip([350, 400, 440, 470, 548, 660], [0.92, 0.86, 0, 0.88, 0.94, 1].map((v, i) => (i === 2 ? FIT.puff : v))), inn = pchip([350, 440, 560, 660, 760], [0.8, 1, 0.9, 0.4, 0.1].map((v) => v * FIT.armIn));
/** 手臂、衣身各自怎麼定型：要在建模時就知道兩者定型後交在哪裡的零件用 */
export const fitArm = (x, r, z) => { const s = Math.sign(x), a = Math.abs(x), c = cx(r); return [s * (c + (a - c) * g(r) - inn(r)), r, mix(z, -20 + (z + 20) * g(r), 0.7)]; };
export const fitTrunk = (r) => (r < 525 ? 1 - (1 - FIT.shoulder) * smooth(338, 362, r) * (1 - smooth(445, 520, r)) : 1);
const keep = new Set(['collar', 'skull', 'socket', 'teeth', 'neck']);
/** 後來才建的表情零件：只套頭部的修正 */
export const fitHead = (m) => { const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const r = GROUND - p.getY(k); p.setXYZ(k, narrow(p.getX(k), r) * FIT.head, GROUND - (FIT.chin + (tallR(r) - FIT.chin) * FIT.head), p.getZ(k) * FIT.head); } p.needsUpdate = true; m.geometry.computeBoundingSphere(); };
export function fit(nHead, arm0, arm1) {
  let ball = 0; // 貓臉球（連同角與臉）整顆平移，不壓扁
  root.children.forEach((m, i) => {
    const p = m.geometry.attributes.position; if (m.userData.done || (i >= nHead && keep.has(m.name))) return; // done：建的時候就是定型後的座標
    const rigid = i >= zone.tail[0] && i < zone.tail[1] && ['cat', 'catface', 'horn'].includes(m.name); if (m.name === 'cat') { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = GROUND - (b.min.y + b.max.y) / 2; ball = tallR(c) - c; }
    for (let k = 0; k < p.count; k++) {
      let x = p.getX(k), r = GROUND - p.getY(k), z = p.getZ(k);
      if (i < nHead) { if (i < zone.ear[0] || i >= zone.ear[1]) x = rigid ? x - Math.sign(x) * NT : narrow(x, r, i >= zone.tail[0] && i < zone.tail[1]); x *= FIT.head; r = FIT.chin + ((rigid ? r + ball : tallR(r)) - FIT.chin) * FIT.head; z *= FIT.head; }
      else if (i >= arm0 && i < arm1) [x, , z] = fitArm(x, r, z);
      else x *= fitTrunk(r);
      p.setXYZ(k, x, GROUND - r, z);
    }
    p.needsUpdate = true; m.geometry.computeBoundingSphere();
  });
}
