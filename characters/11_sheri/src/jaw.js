// 下巴跟著表情變：官方卡面張嘴喊時下巴往前伸、下巴角比較方，閉嘴的幾張下半臉比較短。每個表情一組數字，和看的角度無關。
// 數字由 tools/overlay/jawfit.py 對官方圖的遠側輪廓與下頷線求出（單位：定型後的設計 px）；下巴往前最多 6，轉到側面才不會像戽斗。
import { GROUND, clamp, smooth, pchip } from './lib.js'; import { faceTune } from './head.js';
/** [下頷往下, 下巴往前, 收窄幾成, 下巴角往中線的弧面靠平多少, 整張嘴往上多少, 嘴的上緣、下緣在哪一列（這一段整片一起走，形狀不變）]；嘴的橢圓（head.js 的 mouthBox）裡面和鼻子不動 */
export const JAWS = {
  淺笑: [0, 0, 0, 0, 3.6, 57, 60], // 平靜、閉眼也用這一組：下巴不動，只把整張嘴往上。高度是使用者 2026-12-28 在圖上畫紅線指定的，不照官方
  張嘴: [0, 0, 0, 0, 7.4, 51.5, 69], // 同一天使用者用紅框指定：把截圖的鏡頭重擺出來對，7.4 時嘴的重心和紅框重合
  異質者: [6.9, 6.0, 0.080, 5.9], // 斜 45°，輪廓平均差 3.2 → 1.0
  呼喊: [1.1, 6.0, -0.060, 8.0], // 斜 46°，6.4 → 3.7
  大笑: [-7.3, 4.0, -0.060, 7.0], // 斜 52°，3.6 → 0.8
  警戒: [-8.5, -0.3, 0.080, 0], // 斜 45°，7.4 → 2.8
  得意: [-11.0, -2.3, 0.040, 4.8], // 斜 26°，7.0 → 0.9
  垂眸: [-6.1, 0.3, 0.052, 0], // 斜 33°，3.9 → 0.5
  竊笑: [-7.9, 0, 0.005, 0], // 斜 68°，6.1 → 4.3
  迎戰: [-7.9, -2.4, 0.043, 3.0], // 斜 5°，5.7 → 1.0
  斥責: [-3.9, 0, -0.060, 1.5], // 斜 10°，2.1 → 1.6
  挑釁: [-3.6, 0, 0.015, 4.4], // 斜 41°，0.7；臉在圖上只有 40 像素寬，頭的角度和下巴一起解（自動描邊在這麼小的圖上會偏內 1～2，所以輪廓點是人眼讀的）
};
const PART = new Set(['head', 'lip', 'teeth', 'tongue', 'mouthdark', 'undereye', 'earink', 'nose']), CHIN = 77.7; // CHIN：底型的下巴底
const MID = (() => { const P = []; for (let r = 270; r <= 311; r += 1) { const [, y, z] = faceTune.skinAt(0, r); if (P.length && y <= P[P.length - 1][0] + 0.05) break; P.push([y, Math.min(z, P.length ? P[P.length - 1][1] : z)]); } return pchip(P.map((p) => p[0]), P.map((p) => p[1])); })(); // 底型的中線：深度 y → 往前 z
/** 整張嘴往上：嘴線和嘴唇的起伏一起走，沿著人中到下巴的斜面滑上去，側面才不會凹進去。WIDE：下半臉每個高度的半寬；還沒到臉的邊緣就淡完，下頷線不會跟著動；下巴底下朝下的那一層也不動（depth），不然從斜下方看，下頷線會缺一塊 */
const WIDE = pchip([32, 40, 48, 56, 60, 64, 68, 72, 76, 78], [62, 58.4, 52.8, 44, 38.9, 32.8, 26.6, 20.2, 11.5, 4]), SLOPE = (MID(34) - MID(74)) / 40;
const lift = (M, y1, y2, [my, hw], x, y, b) => { if (!M || y > 78) return 0; const w = WIDE(Math.max(32, y)), k = Math.max(0, y - my + 14) / 15, m = y2 > 62 && k < 1 ? (hw + 1.5) * Math.sqrt(1 - k * k) : 0, a = Math.max(0.42 * w, m); // m：嘴張開時，這一列的嘴有多寬；嘴角到嘴邊都要整片一起走
  return M * b * smooth(31, y1, y) * (1 - smooth(y2, y2 > 62 ? 75.5 : 78, y)) * (1 - smooth(a, Math.max(0.8 * w, a + 6), Math.abs(x))); };
/** 臉的下半部每一格（2 × 1.5 單位）最靠前的 z；depth：這一點在那後面多遠 */
const cell = (x, y) => Math.round(Math.abs(x) / 2) * 100 + Math.round(y / 1.5); let front = null;
const depth = (meshes) => { if (!front) { front = new Map(); for (const m of meshes) if (m.visible && m.name === 'head') { const P = m.userData.jaw0 ?? m.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const y = GROUND - P[i + 1] - 233.6, c = cell(P[i], y); if (y > 28 && y < 80 && P[i + 2] > (front.get(c) ?? -99)) front.set(c, P[i + 2]); } } } return (x, y, z) => (front.get(cell(x, y)) ?? z) - z; };
const move = ([A, C, S, F, M, y1, y2], [my, hw], x, y, z, back) => {
  const box = [my, hw];
  hw = Math.max(hw, 14); // 嘴很小的表情，過渡也要有這麼寬，嘴角旁的皮膚才不會摺出一條線
  const q = Math.abs(x), e = Math.hypot(q / (hw + 1.5), Math.max(0, y - my + 14) / 15), b = smooth(6, 38, z), m = b * smooth(1, 1.5, e); // e：1 是嘴的邊緣
  const t = clamp((e - 1) / ((CHIN - my + 14) / 15 - 1), 0, 1), w = b * smooth(18, 56, y) * (0.75 * t + 0.25 * t * t * (3 - 2 * t)); // 上下、左右由嘴邊到下巴底慢慢變，面才不會摺起來
  const g = F > 0 ? m * smooth(36, 56, y) * (1 - smooth(32, 56, q)) : 0, d = g > 0 ? Math.max(0, MID(clamp(y, 30, CHIN)) - (x * x) / 160 - z) : 0; // d：離中線弧面還差多少；靠平不會超過它，側面才不會多一條線
  const up = lift(M, y1, y2, box, x, y, b) * (1 - smooth(4, 9, back)); return [-S * x * w, A * w - up, m * C * smooth(48, 70, y) * Math.exp(-((x / 32) ** 2)) + (g > 0 ? g * F * (1 - Math.exp(-d / F)) : 0) + SLOPE * up];
};
/** 把看得到的臉部零件換成這個表情的下巴；回傳有動到的零件（綁好的骨架要重抄靜止位置） */
export function setJaw(meshes, face) {
  const q = JAWS[face], key = q ? face : '', box = q && faceTune.mouthBox(faceTune.FACES[face]?.mouth ?? (face === '張嘴' ? 'open' : 'smile')), out = [], far = q?.[4] ? depth(meshes) : null;
  for (const m of meshes) { if (!m.visible || !PART.has(m.name) || (m.userData.jaw ?? '') === key) continue;
    const a = m.geometry.attributes.position, P = (m.userData.jaw0 ??= a.array.slice()); let hit = false;
    for (let i = 0; i < P.length; i += 3) { const y = GROUND - P[i + 1] - 233.6, d = q && y > 18 && P[i + 2] > 6 ? move(q, box, P[i], y, P[i + 2], far && m.name === 'head' ? far(P[i], y, P[i + 2]) : 0) : [0, 0, 0]; a.array[i] = P[i] + d[0]; a.array[i + 1] = P[i + 1] - d[1]; a.array[i + 2] = P[i + 2] + d[2]; hit ||= d[1] !== 0 || d[2] !== 0; }
    m.userData.jaw = key; a.needsUpdate = true; m.geometry.computeBoundingSphere(); out.push(m); }
  return out;
}
