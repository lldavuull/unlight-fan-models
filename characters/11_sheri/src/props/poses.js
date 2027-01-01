// 拿著每樣配件的姿勢。right、left：只動那隻手，可以互相搭配；whole：兩隻手和身體都擺好的動作（飛刃雨、放狗）。
// 每隻手：arm＝手腕、手肘、指尖、食指那一側的方向（見 stance.js 的 reach），fingers＝手指，hold＝東西怎麼放在手裡。
// 位置都是照站直時的座標寫的；拿的東西要離開裙子（半徑約 300）和馬尾。
import { THREE } from '../lib.js'; import { stance, gripMat, clawMats, handAt, handDir, FIST, SPREAD } from './stance.js';
/** 放鬆微彎的手指 */
const SOFT = { Index: [14, 20, 10, 3], Middle: [18, 24, 12], Ring: [22, 28, 14], Little: [26, 30, 16, -3], Thumb: [[0, 0, 0], [0, -8, 0], [0, -10, 0]] };
/** 扶著東西的手（抱玩偶）：手指併攏，順著弧度貼上去 */
const CUP = { Index: [26, 30, 16, 1], Middle: [28, 32, 18], Ring: [30, 34, 18], Little: [32, 34, 18, -1], Thumb: [[0, 0, 0], [0, -14, 0], [0, -18, 0]] };
export const HANDS = {
  /** 右手：一把飛刀，舉在臉旁，刀尖朝上 */
  knife: { side: 'right', arm: { wrist: [-118, 1052, 150], elbow: [-0.7, -0.7, -0.2], dir: [0.30, 0.18, 0.93], index: [-0.05, 1, -0.12] }, fingers: FIST.fingers, hold: { at: FIST.at, axis: [0.12, 1, 0], face: [1, 0, 0] } },
  /** 右手：指縫夾四把，手背朝前 */
  claw: { side: 'right', arm: { wrist: [-228, 1098, 128], elbow: [-0.45, -1, -0.15], dir: [-0.30, 0.94, 0.08], index: [0.95, 0.30, 0.08] }, fingers: SPREAD },
  /** 右手：斜舉遊戲事件卡同款圓底細管「聖水」，液面與頂端十字清晰可見 */
  vial: { side: 'right', arm: { wrist: [-194, 1148, 186], elbow: [-0.75, -1, -0.15], dir: [0.36, 0.16, 0.92], index: [0.52, 0.84, -0.12] }, fingers: FIST.fingers, hold: { at: FIST.at, axis: [0.06, 1, 0], face: [1, 0, 0], shift: -8 }, bones: { neck: [2, -4, 1], head: [5, -10, 3] } },
  /** 右手：直握遊戲事件卡同款「聖杯」杯頸，杯口朝上放射純白聖光 */
  grail: { side: 'right', arm: { wrist: [-214, 1086, 198], elbow: [-0.75, -1, -0.12], dir: [0.28, 0.08, 0.95], index: [0.0, 1, -0.08] }, fingers: FIST.fingers, hold: { at: FIST.at, axis: [0, 1, 0], face: [1, 0, 0], shift: 0 }, bones: { neck: [2, -3, 1], head: [4, -8, 2] } },
  /** 左手：收起來的陽傘當手杖，手心按在彎把頂上，傘尖點在她左前方的地上（tip＝傘尖碰地的地方，拿的時候照手真正的位置去對） */
  cane: { side: 'left', arm: { wrist: [246, 790, 66], elbow: [0.6, 0.1, -1], dir: [0.34, -0.42, 0.84], index: [-0.85, 0.12, 0.5] }, fingers: { Index: [34, 52, 26, 3], Middle: [38, 56, 28], Ring: [42, 56, 28], Little: [46, 54, 26, -3], Thumb: [[0, 0, 0], [0, -16, 0], [0, -24, 0]] }, hold: { at: [60, 1, -20], grip: [-16.6, -127, 0], tip: [392, 0, 236], len: 646 } },
  /** 左手：撐開的陽傘靠在肩上，傘面在頭後面 */
  parasol: { side: 'left', arm: { wrist: [176, 948, 142], elbow: [0.8, -0.9, -0.3], dir: [-0.42, 0.30, 0.86], index: [0.10, 0.93, -0.36] }, fingers: FIST.fingers, hold: { at: FIST.at, axis: [0.04, 1, 0], face: [0, 0, 1] } },
  /** 兩隻手抱著羅布，照角色圖 R2：牠在她右前方、舔她的右臉頰，左手前臂橫過胸前托著牠，右手扶著背；頭往旁邊讓一點。
      手腕和手指的數字是用布偶的距離場算出來的（手掌、每一節手指都剛好貼在布上）；要移動布偶，at 和兩個 wrist 一起加一樣的量，手就還貼著。口水尖端離臉頰 2 單位，再靠近會陷進去 */
  robu: { bones: { neck: [0, 4, -5], head: [2, 8, -11], rightShoulder: [0, -6, 2], leftShoulder: [0, -8, 0] },
    left: { arm: { wrist: [-78.7, 1078, 253.5], elbow: [0.6, -1, 0.35], dir: [-0.89, 0.44, -0.11], index: [0.32, 0.94, -0.15] }, fingers: { Index: [10, 3, 4, 5], Middle: [12, 5, 8, 1], Ring: [9, 5, 8, -3], Little: [7, 3, 4, -8], Thumb: [[0, 0, 0], [0, -6, 0], [0, -8, 0]] } },
    right: { arm: { wrist: [-224.7, 1136, 100.5], elbow: [-0.75, -1, 0.1], dir: [0.01, 0.28, 0.96], index: [0.21, 0.97, -0.12] }, fingers: { Index: [20, 8, 18, 5], Middle: [32, 6, 20, 1], Ring: [27, 4, 14, -3], Little: [18, 2, 6, -8], Thumb: [[0, 0, 0], [0, -6, 0], [0, -8, 0]] } },
    bone: 'upperChest', at: [-141, 1112, 136], turn: [-20, 121, 0] },
};
/** 飛刃雨瞄準的地方（眼睛看著的對手胸口），在她正前方約 1.9 公尺 */
export const MARK = [0, 880, 1900];
/** 飛刃雨的關鍵姿勢。腳和骨盆從頭到尾不動，力氣從腰的扭轉送到手臂。twist：上半身往她左邊轉幾度（正＝右肩在前）、lean：往前彎；手腕、指尖的位置同 HANDS */
const STEP = { hips: [2, 20, 0], rightUpperLeg: [-22, -12, -7], rightLowerLeg: [24, 0, 0], rightFoot: [-4, 0, 5], leftUpperLeg: [17, 12, 8], leftLowerLeg: [9.13, 0, 0], leftFoot: [-3.38, 0, -5.06] }; // 右腳平貼地面，左腳尖點地、腳跟抬起往前蹬：角度是解出來的
const swing = (twist, lean, [rw, rd, re = [-0.8, -0.8, -0.1]], [lw, ld, le = [0.9, -0.5, -0.2]], o = {}) => ({ bones: { ...STEP, spine: [lean * 0.3, twist * 0.3, 0], chest: [lean * 0.35, twist * 0.35, 0], upperChest: [lean * 0.35, twist * 0.35, 0], leftShoulder: [0, 0, o.ls ?? 0], rightShoulder: [0, 0, -(o.rs ?? 0)] },
  right: { arm: { wrist: rw, elbow: re, dir: rd, index: [1, 0.05, 0.05] }, fingers: SPREAD }, left: { arm: { wrist: lw, elbow: le, dir: ld, index: [-1, 0.05, 0.05] }, fingers: SPREAD }, look: MARK, roll: o.roll ?? 0, hair: 0.6, tail: o.tail ?? [8, 10] });
const UPL = [[250, 1330, -100], [0.12, 0.92, -0.36]];
export const WHOLE = {
  /** 預備：兩手指縫各夾四把。右手往前指著目標，左手舉在頭後面（官方技能圖也是一手舉高、一手往外伸） */
  rain: swing(8, 2, [[-150, 1130, 340], [0.05, 0.14, 1]], UPL, { ls: 12, roll: 4 }),
  /** 右手往下往後拉 */
  rain1: swing(-6, 5, [[-275, 850, -60], [-0.25, -0.86, -0.42], [-0.7, 0.1, -1]], UPL, { ls: 12 }),
  /** 第一波：由下往上甩，刀往高處飛 */
  rain2: swing(14, -4, [[-170, 1365, 240], [0, 0.74, 0.68]], UPL, { ls: 12, rs: 12, tail: [2, 12] }),
  /** 右手順勢帶到頭後面，袖子裡的四把滑進指縫 */
  rain3: swing(-16, -5, [[-262, 1385, -85], [-0.05, 0.76, -0.65], [-1, -0.4, -0.1]], UPL, { ls: 12, rs: 14 }),
  /** 第二波：右手過肩往前甩 */
  rain4: swing(16, 6, [[-130, 1265, 340], [0.05, 0.1, 1]], UPL, { ls: 12, tail: [16, 10] }),
  /** 右手揮到底，同時左手拉滿 */
  rain5: swing(22, 3, [[-85, 965, 325], [0.25, -0.58, 0.78]], [[205, 1390, -180], [0.05, 0.72, -0.7], [1, -0.4, -0.1]], { ls: 14 }),
  /** 第三波：左手全力往前劈 */
  rain6: swing(-22, 9, [[-240, 900, -30], [-0.2, -0.95, 0.05], [-0.7, 0.1, -1]], [[176, 1098, 322], [-0.06, -0.16, 1], [1, -0.35, -0.1]], { tail: [22, 12] }), // 在肩膀的高度放手，不擋視線
  /** 揮到底，眼睛還是盯著目標 */
  rain7: swing(-30, 12, [[-275, 880, -90], [-0.3, -0.88, -0.3], [-0.7, 0.1, -1]], [[-5, 955, 330], [-0.35, -0.6, 0.72], [0.8, -0.8, -0.1]], { tail: [12, 10] }),
  /** 收回來的半路：左手從身體旁邊繞上去，不從臉前面過 */
  rain8: swing(-8, 6, [[-255, 985, 190], [-0.1, -0.35, 0.93]], [[318, 1075, 150], [0.62, 0.3, 0.72], [0.9, -0.8, -0.3]], { ls: 6, roll: 2 }),
  /** 放狗：照技能圖〈巨大黑犬〉。右手往前下方伸，抓著羅布的尾巴讓牠臉朝前；頭往左歪 */
  unleash: { bones: { hips: [4, -10, 2], spine: [4, -4, 2], chest: [4, -4, 2], upperChest: [3, -4, 1], neck: [2, 5, -5], head: [3, 10, -12], rightShoulder: [0, 6, -4], leftShoulder: [0, -6, 2], leftUpperLeg: [-8, 6, 4], leftLowerLeg: [1.25, 0, 0], leftFoot: [3, 0, -5.25], rightUpperLeg: [8, -6, -5], rightLowerLeg: [19, 0, 0], rightFoot: [3.5, 0, 2] /* 左腳平貼地面、右腳尖點地：角度是解出來的 */ },
    right: { arm: { wrist: [-236, 930, 196], elbow: [-0.8, -0.5, -0.6], dir: [0.02, -0.22, 0.97], index: [0.02, 0.99, 0.12] }, fingers: { Index: [52, 82, 36], Middle: [58, 80, 36], Ring: [62, 78, 36], Little: [66, 74, 34], Thumb: [[0, 0, 0], [0, -24, 0], [0, -34, 0]] } }, hair: 0.3, tail: [16, 10], hold: { at: [62, 2, -18], turn: [25.1, -14.3, 4.8] } },
  /** 崩壞：斷了線的人偶。頭往右歪、露出裂開的左臉；右手腕像還被線吊著，左手垂下來，腳尖往內 */
  doll: { bones: { hips: [2, -4, -3], spine: [2, -2, 3], chest: [3, -2, 3], upperChest: [4, -2, 3], neck: [3, -4, 7], head: [6, -9, 13], leftShoulder: [0, 0, -4], rightShoulder: [0, 0, -7], leftUpperLeg: [-11, -10, 3], leftLowerLeg: [11.25, 0, 0], leftFoot: [-2, 0, -0.5], rightUpperLeg: [-4, 10, -2], rightLowerLeg: [2.5, 0, 0], rightFoot: [0, 0, 1.75] },
    left: { arm: { wrist: [236, 782, 36], elbow: [0.5, -0.1, -1], dir: [0.22, -0.96, 0.16], index: [-0.3, -0.1, 0.95] }, fingers: SOFT }, right: { arm: { wrist: [-268, 1016, 128], elbow: [-0.8, 0.1, -0.6], dir: [-0.12, -0.84, 0.52], index: [0.74, 0.22, 0.58] }, fingers: SOFT }, hair: 0.85, tail: [5, 5] },
  /** 一把飛刀放手：右手從臉旁往前甩直 */
  toss: { bones: { hips: [6, 14, -2], spine: [3, 8, 0], chest: [3, 9, 0], upperChest: [3, 8, 0], neck: [-2, -10, 1], head: [-3, -16, 2], rightShoulder: [0, 12, 0], leftUpperLeg: [-6, 10, 6], leftLowerLeg: [10, 0, 0], rightUpperLeg: [-14, -4, -3], rightLowerLeg: [14, 0, 0], leftShoulder: [0, 0, 2], leftUpperArm: [22, -2, 14], leftLowerArm: [-30, -10, 0] },
    right: { arm: { wrist: [-40, 1086, 392], elbow: [-1, -0.7, 0], dir: [0.10, -0.10, 0.99], index: [0.55, 0.82, 0.05] }, fingers: { Index: [6, 8, 4, 4], Middle: [10, 12, 6], Ring: [18, 22, 10, -3], Little: [22, 26, 12, -8], Thumb: [[0, 0, 0], [0, -8, 0], [0, -10, 0]] } }, hair: 0.45, tail: [14, 8] },
};
const made = {}, hand = (h) => h && { arm: h.arm, fingers: h.fingers };
/** 兩隻手各拿什麼（名稱在 HANDS，沒拿就不寫）→ 給 rig.setPose 的姿勢 */
export const holding = (right, left) => (made[`${right}+${left}`] ??= (() => { const l = HANDS[left]; return l?.right && !right ? stance(l) : stance({ right: hand(HANDS[right]), left: l?.left ? hand(l.left) : hand(l), bones: { ...HANDS[right]?.bones, ...l?.bones } }); })());
export const raw = (o) => stance(o);
export const whole = (name) => (made[name] ??= stance(WHOLE[name]));
/** 東西在手裡的位置（靜止姿勢，要再乘上手的骨頭） */
export const gripOf = (h) => gripMat(h.side ?? 'left', h.hold);
/** 不是握在手裡、而是靠在身上的東西（羅布）：掛在哪根骨頭、放哪裡、轉幾度 */
export const restOf = (h) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...h.turn.map((a) => (a * Math.PI) / 180), 'YXZ')).setPosition(...h.at);
/** 捏著的那一點現在在哪裡：H＝手的骨頭現在的矩陣 */
export const pinchOf = (h, H) => handAt(h.side, h.pinch).applyMatrix4(H);
/** 當手杖的陽傘：手按著彎把頂、傘尖點地。H＝手的骨頭現在的矩陣，ground＝地面在設計座標的高度；回傳放在手的骨頭底下的位置 */
export function caneOf(h, H, ground = 0) { const V = THREE.Vector3, o = h.hold, g = new V(...o.grip), top = handAt(h.side, o.at).applyMatrix4(H), tip = new V(o.tip[0], ground, o.tip[2]);
  const m = new THREE.Matrix4(), out = handDir(h.side, [0, -1, 0]).transformDirection(H); let y = tip.clone().sub(top).normalize(); // 彎把的勾朝小指那一側
  for (let i = 0; i < 3; i++) { const x = out.clone().addScaledVector(y, -out.dot(y)).normalize().negate(), z = new V().crossVectors(x, y), O = top.clone().addScaledVector(x, -g.x).addScaledVector(y, -g.y); m.makeBasis(x, y, z).setPosition(O); y = tip.clone().sub(O).normalize(); }
  return H.clone().invert().multiply(m); }
/** 抓著尾巴的羅布：朝向固定（從正前方看，就是官方技能圖那個角度），位置跟著手。grip＝尾巴上被抓住的那一點 */
export function tailOf(h, H, grip) { const [x, y, z] = h.hold.turn.map((a) => (a * Math.PI) / 180), m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'XYZ')), p = handAt('right', h.hold.at).applyMatrix4(H); return m.setPosition(p.sub(new THREE.Vector3(...grip).applyMatrix4(m))); }
export const clawOf = (side = 'right') => clawMats(side);
