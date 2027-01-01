// 卡面配件連動對照表：同時同步「配件 3D 位姿／大小」與「對應卡面的手臂／手腕／五指握姿」，
// 讓雙手與手指真正包覆配件（零穿模、不懸空、傘面不穿頭），並維持按需延遲建置不拖慢初始載入。
import { THREE } from '../lib.js';
import { BONES, ID } from '../rig_bones.js';
import { poseDef } from '../cardpose.js';
import { stance, handAt, handDir, FIST } from './stance.js';
import { HANDS, WHOLE } from './poses.js';
import { GRIP } from './robuopen.js';
import { HOUND } from './hound.js';
import { H0, RH } from './houndbody.js';
import { headTurn } from '../cardcam.js';
import { GROUND } from '../lib.js';
import { SOFA } from './furniture.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, EU = THREE.Euler, D = Math.PI / 180;
const atB = (n) => new V3(...BONES[ID[n]].p);
const rv = (v) => { const l = Math.hypot(...v); return l ? new Q4().setFromAxisAngle(new V3(v[0] / l, v[1] / l, v[2] / l), l * D) : new Q4(); };
const asQ = (v) => (!v ? new Q4() : v.isQuaternion ? v.clone() : rv(v));

/** 計算任意姿勢角度表在落地平移前的 upperChest 靜止→姿勢變換矩陣（與 FK.M[upperChest] 在未落地前完全等價） */
function ucMatrix(bones) {
  const R = new Q4(), p = atB('hips');
  let prev = 'hips';
  R.multiply(asQ(bones.hips));
  for (const n of ['spine', 'chest', 'upperChest']) {
    p.add(atB(n).sub(atB(prev)).applyQuaternion(R));
    R.multiply(asQ(bones[n]));
    prev = n;
  }
  const restP = atB('upperChest');
  // M(x) = R * (x - restP) + p
  const m = new M4().makeRotationFromQuaternion(R);
  m.setPosition(p.clone().sub(restP.clone().applyQuaternion(R)));
  return { m, R };
}

/** 將「靜止 upperChest 空間」的 arm 參數轉換到指定卡面姿勢的世界座標，供 stance.reach() 精準反算 */
function ucToCardArm(cardName, arm, fromNatural = false) {
  const { m: mCard, R: rCard } = ucMatrix(poseDef(cardName).bones);
  let w = new V3(...arm.wrist), e = new V3(...arm.elbow), d = new V3(...arm.dir), ix = new V3(...arm.index);
  if (fromNatural) {
    const { m: mNat, R: rNat } = ucMatrix(poseDef(null).bones);
    const invM = mNat.clone().invert(), invR = rNat.clone().invert();
    w.applyMatrix4(invM); e.applyQuaternion(invR); d.applyQuaternion(invR); ix.applyQuaternion(invR);
  }
  w.applyMatrix4(mCard);
  e.applyQuaternion(rCard);
  d.applyQuaternion(rCard);
  ix.applyQuaternion(rCard);
  return { ...arm, wrist: [w.x, w.y, w.z], elbow: [e.x, e.y, e.z], dir: [d.x, d.y, d.z], index: [ix.x, ix.y, ix.z] };
}

/** 計算拳握（FIST）某條軸線所需的精準手腕位置與方向（在靜止 upperChest 空間中計算）：
 *  gripPt：柄心要落在拳心的位置；axis：柄的 +y（往食指側出去）；fingerDir：四指從掌根往前伸的方向 */
function fistInUC(side, gripPt, axis, fingerDir, elbow) {
  const ix = new V3(...axis).normalize();
  const fd = new V3(...fingerDir).addScaledVector(ix, -new V3(...fingerDir).dot(ix)).normalize();
  const back = side === 'left' ? new V3().crossVectors(ix, fd).normalize() : new V3().crossVectors(fd, ix).normalize();
  // 在手的局部座標裡，拳心 FIST.at 相對手腕的位移（投影到 [d, z, n] 基底）
  const off = handAt(side, FIST.at).sub(atB(side + 'Hand'));
  const d0 = handDir(side, [1, 0, 0]).normalize(), z0 = handDir(side, [0, 1, 0]).normalize(), n0 = handDir(side, [0, 0, 1]).normalize();
  const cd = off.dot(d0), cz = off.dot(z0), cn = off.dot(n0);
  const w = new V3(...gripPt).addScaledVector(fd, -cd).addScaledVector(ix, -cz).addScaledVector(back, -cn);
  return { wrist: [w.x, w.y, w.z], elbow, dir: [fd.x, fd.y, fd.z], index: [ix.x, ix.y, ix.z] };
}

/** 由軸向建構正交矩陣（+y = dir，+z 盡量貼近 refZ）並定位於 pos，可選等比縮放 s */
const basisY = (pos, dir, refZ, s = 1) => {
  const y = dir.clone().normalize();
  const z = refZ.clone().addScaledVector(y, -refZ.dot(y));
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z);
  z.normalize();
  const x = new V3().crossVectors(y, z).normalize();
  const m = new M4().makeBasis(x, y, z).setPosition(pos);
  return s === 1 ? m : m.multiply(new M4().makeScale(s, s, s));
};

/** 以靜止座標的位置＋歐拉角（度，YXZ）＋縮放建立矩陣 */
const place = (at, turn, s = 1, order = 'YXZ') => {
  const m = new M4().makeRotationFromEuler(new EU(turn[0] * D, turn[1] * D, turn[2] * D, order)).setPosition(...at);
  return s === 1 ? m : m.multiply(new M4().makeScale(s, s, s));
};

// ---------- 卡面座標：直接把卡片上量到的位置換成立體位置 ----------
// 原點＝兩眼中間，+x 畫面往右、+y 畫面往上、+z 朝鏡頭；單位＝設計單位（卡片像素 ÷ 那張卡的倍率）。
const EYE0 = new V3(0, GROUND - 233.6, 0), HEAD_Q = headTurn;
/** 卡面座標 → 還沒踩到地面的角色座標（stance.reach 用的就是這個） */
const cardM = (name) => { const B = poseDef(name).bones, R = new Q4(), p = atB('hips'); let prev = 'hips'; R.multiply(asQ(B.hips)); for (const n of ['spine', 'chest', 'upperChest', 'neck', 'head']) { p.add(atB(n).sub(atB(prev)).applyQuaternion(R)); R.multiply(asQ(B[n])); prev = n; }
  const o = EYE0.clone().sub(atB('head')).applyQuaternion(R).add(p); return new M4().compose(o, R.clone().multiply(HEAD_Q(name)), new V3(1, 1, 1)); };
/** 同上，但用現在擺好的骨架算（bone 是 null 的配件） */
const cardNow = (name, b) => { const H = b('head'); return new M4().compose(EYE0.clone().applyMatrix4(H), new Q4().setFromRotationMatrix(new M4().extractRotation(H)).multiply(HEAD_Q(name)), new V3(1, 1, 1)); };
/** 卡面座標裡的手臂 → reach 的參數 */
const armAt = (name, { wrist, elbow, dir, index }) => { const m = cardM(name), q = new Q4().setFromRotationMatrix(m), d = (v) => new V3(...v).applyQuaternion(q).toArray(); return { wrist: new V3(...wrist).applyMatrix4(m).toArray(), elbow: d(elbow), dir: d(dir), index: d(index) }; };
/** 卡面座標裡的東西 → 掛在 upperChest 上的位置 */
const onChest = (name, m) => ucMatrix(poseDef(name).bones).m.invert().multiply(cardM(name)).multiply(m);
/** 卡面座標裡的拳握 */
const fistAt = (name, side, grip, axis, fingerDir, elbow) => armAt(name, fistInUC(side, grip, axis, fingerDir, elbow));

/** 在卡面座標裡擺飛刀（+y＝刀尖、+z＝刀面） */
const knifeCard = (name, at, dir, face = [0.1, 0.25, 0.95]) => (b) => cardNow(name, b).multiply(basisY(new V3(...at), new V3(...dir), new V3(...face)));

// ---------- 各卡面的位置（都是卡面座標） ----------
// 1. L1 斥責：撐開的深紫陽傘斜靠右肩，右手在胸前、左手在腰前握著傘桿
const L1_S = 1.24, L1_DIR = new V3(-0.30, 1, -0.50).normalize(), L1_R = new V3(-39, -232, 96), L1_L = L1_R.clone().addScaledVector(L1_DIR, -142), L1_O = L1_L.clone().addScaledVector(L1_DIR, 44 * L1_S);

// 2. L2 竊笑：右手往前伸、手心朝上，收起的陽傘平放在手上往後伸，彎把勾頭朝上
const L2_Y = -292, L2_Z = -96, L2_DIR = new V3(1, 0.03, -0.12).normalize(), L2_UP = new V3(0, 1, 0), L2_O = new V3(-58, L2_Y + 20, L2_Z + 4);
const L2_OPEN = { Index: [14, 34, 22, 4], Middle: [18, 38, 24, 1], Ring: [22, 40, 24, -2], Little: [26, 40, 24, -5], Thumb: [[0, 0, 0], [0, -16, 0], [0, -24, 0]] };

// 3. 官方表情（立繪）：羅布坐在左臂彎裡、臉朝畫面右邊，左手從外側橫過來按住牠的胸口
const ST_G = new V3(-196, -560, 40), ST_DIR = new V3(-0.42, -0.88, 0.2).normalize(); // 右手垂著，提一把收起來的陽傘
const STAND_CUP = { Index: [20, 26, 16, 4], Middle: [22, 28, 16, 1], Ring: [24, 30, 16, -2], Little: [28, 32, 18, -5], Thumb: [[0, 0, 0], [0, -14, 0], [0, -18, 0]] };

/** R1 長椅的椅面高度 */
export const SEAT = { bench: 330 };
/** 椅子放在骨盆正下方，方向跟著身體（世界座標，直立） */
const seatAt = (key, yaw = 0, dx = 0, dz = 0) => (b) => { const p = atB('hips').applyMatrix4(b('hips')); return new M4().makeTranslation(p.x, SEAT[key], p.z).multiply(new M4().makeRotationY(yaw * D)).multiply(new M4().makeTranslation(dx, 0, dz)); };

// 4. R2 眨眼：沿用 poses.js 以羅布距離場反算之雙手與十指貼合參數，並隨眨眼頭角微移使口水貼近右臉頰
const R2_SHIFT = (() => { const v = new V3(70, -18, 26).applyQuaternion(new Q4().setFromRotationMatrix(cardM('眨眼'))).applyQuaternion(ucMatrix(poseDef('眨眼').bones).R.invert()); return [6 + v.x, 10 + v.y, -8 + v.z]; })(); // 再往臉靠：卡面座標往右 70、往下 18、往鏡頭 26
const R2_AT = HANDS.robu.at.map((v, i) => v + R2_SHIFT[i]);
const shiftArm = (arm, d) => ({ ...arm, wrist: arm.wrist.map((v, i) => v + d[i]) });

/** 各卡面對應的配件與手部同步設定 */
export const CARD_PROPS = {
  官方表情: {
    standSet: { both: 'robu' },
    pose: () => stance({ base: '官方表情', armClear: 'none', left: { arm: armAt('官方表情', { wrist: [122, -196, 128], elbow: [0.9, -0.9, -0.1], dir: [-0.97, 0.02, 0.05], index: [0.05, 1, 0.1] }), fingers: STAND_CUP }, right: { arm: fistAt('官方表情', 'right', ST_G, ST_DIR, [0.55, -0.55, 0.75], [-1, -0.2, -0.6]), fingers: FIST.fingers } }),
    items: [{ id: 'cane', kind: 'cane', bone: null, rest: (b) => cardNow('官方表情', b).multiply(basisY(ST_G.clone().addScaledVector(ST_DIR, 46), ST_DIR, new V3(0, 0, 1))) },{ id: 'robuB', kind: 'robuB', bone: 'upperChest', rest: onChest('官方表情', basisY(new V3(92, -226, 52), new V3(0.42, 0.9, 0.1), new V3(0.9, -0.35, 0.42), 0.9)) }],
  },

  斥責: {
    standSet: { left: 'parasol' },
    pose: () => stance({ base: '斥責', armClear: 'none',
      right: { arm: fistAt('斥責', 'right', L1_R, L1_DIR, [0.85, 0.15, 0.45], [-0.55, -1, -0.1]), fingers: FIST.fingers },
      left: { arm: fistAt('斥責', 'left', L1_L, L1_DIR, [-0.85, -0.1, 0.45], [0.6, -1, -0.2]), fingers: FIST.fingers } }),
    items: [{ id: 'umb1', kind: 'umb1', bone: 'upperChest', rest: onChest('斥責', basisY(L1_O, L1_DIR, new V3(0, 0, 1), L1_S)) }],
  },

  竊笑: {
    standSet: { left: 'cane' },
    pose: () => stance({ base: '竊笑', armClear: 'none',
      right: { arm: armAt('竊笑', { wrist: [22, L2_Y, L2_Z], elbow: [0.4, -1, -0.5], dir: [-1, 0.03, 0.08], index: [0, 0.25, -1] }), fingers: L2_OPEN } }),
    items: [{ id: 'cane2', kind: 'cane2', bone: 'upperChest', rest: onChest('竊笑', (() => { const y = L2_DIR.clone(), x = L2_UP.clone().negate(); x.addScaledVector(y, -x.dot(y)).normalize(); return new M4().makeBasis(x, y, new V3().crossVectors(x, y).normalize()).setPosition(L2_O); })()) }], // 彎把往 -x 彎：-x 對齊畫面上方，勾頭才朝上
  },

  慵懶: { // 側躺，羅布坐在她朝上的那一側腰上，臉朝鏡頭
    standSet: { both: 'robu' },
    items: [{ id: 'robuB', kind: 'robuB', bone: 'upperChest', rest: onChest('慵懶', basisY(new V3(14, 222, 14), new V3(-0.1, 0.88, 0.46), new V3(-0.25, -0.46, 0.85), 0.62)) }],
  },

  得意: { // 單人沙發：背靠她右手邊的扶手，腳跨過左手邊的扶手。沙發的正面朝她的右邊
    pose: () => stance({ base: '得意', armClear: 'none',
      left: { arm: armAt('得意', { wrist: [264, -148, 222], elbow: [0.6, 0.9, -0.3], dir: [-0.2, -0.5, 0.85], index: [-0.9, -0.1, 0.2] }), fingers: [22, 28, 16] },
      right: { arm: armAt('得意', { wrist: [58, -222, 190], elbow: [-0.6, -1, -0.2], dir: [0.11, 0.93, 0.36], index: [0.06, 0.62, -0.78] }) } }),
    items: [{ id: 'sofa', kind: 'sofa', bone: null, rest: (b) => { const p = atB('hips').applyMatrix4(b('hips')); return new M4().makeBasis(new V3(0, 0, 1), new V3(0, 1, 0), new V3(-1, 0, 0)).setPosition(p.x - 153, SOFA.hs, p.z - 250); } }],
  },

  失神: { items: [{ id: 'sheet', kind: 'sheet', bone: null, rest: (b) => { const p = atB('hips').applyMatrix4(b('hips')), h = atB('head').applyMatrix4(b('head')); return new M4().makeTranslation(p.x, 0, p.z).multiply(new M4().makeRotationY(Math.atan2(h.x - p.x, h.z - p.z))); } }] },

  忍痛: { items: [], pose: () => stance({ base: '忍痛', armClear: 'none', left: { arm: armAt('忍痛', { wrist: [-92, -192, 66], elbow: [1, -1, 0.3], dir: [-1, 0.35, -0.2], index: [0.3, 1, 0.2] }), fingers: [20, 26, 16] } }) },

  呼喊: { items: [], pose: () => stance({ base: '呼喊', armClear: 'none', right: { arm: armAt('呼喊', { wrist: [108, -285, 80], elbow: [-1, -0.6, 0.3], dir: [1, -0.12, 0.15], index: [0, 0.2, -1] }), fingers: [14, 20, 12] } }) },

  冷淡: {
    pose: () => stance({ base: '冷淡', armClear: 'none',
      right: { arm: armAt('冷淡', { wrist: [-68, -405, 120], elbow: [-1, -0.6, -0.4], dir: [0.9, -0.25, 0.3], index: [0, 0.25, -1] }), fingers: [14, 18, 10] },
      left: { arm: armAt('冷淡', { wrist: [56, -398, 132], elbow: [1, -0.6, -0.4], dir: [-0.9, -0.25, 0.3], index: [0, 0.25, -1] }), fingers: [14, 18, 10] } }),
    standSet: { left: 'cane' },
    items: [
      { id: 'bench', kind: 'bench', bone: null, rest: seatAt('bench') },
      { id: 'cane', kind: 'cane', bone: null, rest: (b) => { const hp = atB('hips').applyMatrix4(b('hips')), top = new V3(hp.x - 232, 600, hp.z + 190), tip = new V3(hp.x - 262, 2, hp.z + 262), y = tip.clone().sub(top).normalize(), x = new V3(0.95, 0, 0.3); x.addScaledVector(y, -x.dot(y)).normalize(); return new M4().makeBasis(x, y, new V3().crossVectors(x, y).normalize()).setPosition(tip.addScaledVector(y, -646)); } },
    ],
  },

  // R2 眨眼：沿用距離場精算之雙手與十指抱姿，雙手與袖口完全服貼羅布、零穿模、口水貼近右臉頰
  眨眼: {
    standSet: { both: 'robu' },
    pose: () => stance({
      base: '眨眼',
      armClear: 'none',
      left: {
        arm: ucToCardArm('眨眼', shiftArm(HANDS.robu.left.arm, R2_SHIFT), true),
        fingers: HANDS.robu.left.fingers,
      },
      right: {
        arm: ucToCardArm('眨眼', shiftArm(HANDS.robu.right.arm, R2_SHIFT), true),
        fingers: HANDS.robu.right.fingers,
      },
    }),
    items: [
      { id: 'robu', kind: 'robu', bone: 'upperChest', rest: place(R2_AT, HANDS.robu.turn, 1.0) },
    ],
  },

  // 技能〈巨大黑犬〉（大笑）：右手五指緊握張嘴發光的羅布尾巴，巨大黑犬站於左側咆哮撲出
  大笑: {
    standSet: { hound: true },
    frame: [155, -300, 1620, 1820],
    pose: () => stance({
      base: '大笑',
      right: { fingers: WHOLE.unleash.right.fingers },
    }),
    items: [
      {
        id: 'open', kind: 'open', bone: null,
        rest: (b) => {
          const m = new M4().makeRotationFromEuler(new EU(18 * D, -42 * D, 18 * D, 'YXZ'));
          const p = handAt('right', [62, 2, -18]).applyMatrix4(b('rightHand'));
          return m.setPosition(p.sub(new V3(...GRIP).applyMatrix4(m)));
        },
      },
      {
        id: 'hound', kind: 'hound', bone: null,
        rest: (b) => {
          const s = HOUND.scale * 0.98, yaw = 2 * D;
          const R = new M4().makeRotationY(yaw).multiply(new M4().makeScale(s, s, s));
          const C0 = cardNow('大笑', b), headOff = new V3(...H0).applyMatrix4(R);
          const targetHead = new V3(520, 700, 330);
          const pos = targetHead.sub(headOff).addScaledVector(new V3(0, 0, 1).transformDirection(C0).setY(0).normalize(), 720).addScaledVector(new V3(1, 0, 0).transformDirection(C0).setY(0), 60); // 往鏡頭靠，擋在她前面
          pos.y = 0;
          return new M4().makeTranslation(pos.x, pos.y, pos.z).multiply(R);
        },
      },
    ],
  },

  // 技能〈飛刃雨〉（迎戰）：左手五指緊握頭頂橫置飛刀，右側空中弧列 3 把飛刀
  迎戰: {
    standSet: { both: 'rain' },
    frame: [-70, -290, 1460, 1060],
    pose: () => stance({
      base: '迎戰',
      left: { fingers: FIST.fingers },
    }),
    items: [
      {
        id: 'k0', kind: 'knife', bone: null,
        rest: (b) => {
          const pL = handAt('left', FIST.at).applyMatrix4(b('leftHand'));
          const uc = b('upperChest');
          const dir = new V3(-1, 0.04, 0.08).transformDirection(uc);
          const face = new V3(0, 0.12, 1).transformDirection(uc);
          return basisY(pL, dir, face);
        },
      },
      { id: 'k1', kind: 'knife', bone: null, rest: (b) => knifeCard('迎戰', [-156, 180, 120], [-0.88, -0.47, 0.18])(b) },
      { id: 'k2', kind: 'knife', bone: null, rest: (b) => knifeCard('迎戰', [-172, -37, 150], [-0.96, 0.28, 0.18])(b) },
      { id: 'k3', kind: 'knife', bone: null, rest: (b) => knifeCard('迎戰', [-199, -200, 170], [-0.57, -0.82, 0.18])(b) },
    ],
  },
};

export const madePose = {};
export const hasCardProp = (name) => name in CARD_PROPS;
export const cardPropFrame = (name) => CARD_PROPS[name]?.frame ?? null;
/** 若此卡面有專屬的配件握持手部與手指同步姿勢，回傳該姿勢（快取）；否則回傳 null 沿用原卡面姿勢 */
export const cardPropPose = (name) => (CARD_PROPS[name]?.pose ? (madePose[name] ??= CARD_PROPS[name].pose()) : null);
