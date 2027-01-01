// 姿勢跟隨卡片：把模型擺成官方卡片上的動作。角度在 cardpose.json，由 tools/pose/solve_pose.py 從卡片的關節位置算出來，不要手改
import { THREE, GROUND, clamp, smooth } from './lib.js'; import { BONES, ID } from './rig_bones.js';
import { sk } from './skirtform.js';
import DATA from './cardpose.json';
const D = Math.PI / 180, V3 = THREE.Vector3, Q4 = THREE.Quaternion, turn = (x, y, z, deg) => new Q4().setFromAxisAngle(new V3(x, y, z).normalize(), deg * D), vec = (v) => { const l = Math.hypot(...v); return l ? turn(...v, l) : new Q4(); };
const SKIRT = ['Front', 'FrontLeft', 'Left', 'BackLeft', 'Back', 'BackRight', 'Right', 'FrontRight'], DOWN = new V3(0, -1, 0);
const lean = (v) => { const h = Math.hypot(v.x, v.z); return [Math.atan2(h, -v.y) / D, h ? v.x / h : 0, h ? v.z / h : 0]; }; // 往下的方向歪了幾度、往哪邊歪
const at = (n) => new V3(...BONES[ID[n]].p);
/** 點到線段膠囊的最小距離（回傳 { d, vx, vy, vz, dist }，d < 0 表示陷入膠囊內部） */
const capDist = (p, [a, b, ra, rb]) => {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l2, 0, 1);
  const cx = a.x + dx * t, cy = a.y + dy * t, cz = a.z + dz * t, r = ra + (rb - ra) * t;
  const vx = p.x - cx, vy = p.y - cy, vz = p.z - cz, dist = Math.hypot(vx, vy, vz);
  return { d: dist - r, vx, vy, vz, dist };
};

// 預先建立 360° 內襯裙幕取樣網格（48 方位 × 11 列，r=722..1046，與 rig_weights.js 權重完全一致）
// 搭配裙骨樞軸 r=678 與 l1=smooth(654,712,r)，r>=720 起即具完整第 1 節裙骨力臂，坐姿大腿根部可自然拱起過膝不內陷也不翻裙
let CURTAIN = null, SK_PIV = null, SK_AX = null;
function initCurtain() {
  if (CURTAIN) return;
  SK_PIV = SKIRT.map((n) => [1, 2, 3].map((i) => at(`skirt${n}${i}`)));
  SK_AX = SKIRT.map((_, k) => { const a = (k * Math.PI) / 4; return new V3(-Math.cos(a), 0, Math.sin(a)); });
  CURTAIN = [];
  const rows = [722, 752, 784, 816, 850, 884, 918, 952, 986, 1018, 1046];
  for (let ai = 0; ai < 48; ai++) {
    const deg = ai * 7.5;
    for (const r of rows) {
      const rc = Math.min(r, 1012), ex = Math.max(0, r - 1012);
      const q = sk.at(deg, rc, -14 + ex * 0.28);
      const x = q[0], y = GROUND - r, z = q[2];
      const a = ((Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8, k0 = Math.floor(a) % 8, k1 = (k0 + 1) % 8, f = a - Math.floor(a);
      const l1 = smooth(654, 712, r), l2 = smooth(750, 836, r), l3 = smooth(846, 932, r);
      const qo = sk.at(deg, rc, 10 + ex * 0.32);
      CURTAIN.push({
        p0: new V3(x, y, z), po0: new V3(qo[0], GROUND - r, qo[2]), r, k0, k1, f,
        wH: 1 - l1, w1: l1 * (1 - l2), w2: l1 * l2 * (1 - l3), w3: l1 * l2 * l3,
      });
    }
  }
}

/** 第 k 片裙子擺出去的旋轉（從骨盆算起的累積角度）：往外掀幾度，或 [往外掀, 往旁邊偏] */
const flap = (k, g) => { const [out, side] = Array.isArray(g) ? g : [g, 0], a = (k * Math.PI) / 4, v = SK_AX[k].clone().multiplyScalar(out).add(new V3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(side)); return vec([v.x, v.y, v.z]); };
/** 依 8×3 累積外擺角 ang（度）計算骨盆區域座標下各裙骨位置與旋轉 */
function skirtFK(ang) {
  const R = [], Pos = [];
  for (let k = 0; k < 8; k++) {
    const rk = [], pk = [], ax = SK_AX[k], piv = SK_PIV[k];
    for (let i = 0; i < 3; i++) {
      const q = new Q4().setFromAxisAngle(ax, ang[k][i] * D);
      rk.push(q);
      if (i === 0) pk.push(piv[0].clone());
      else pk.push(piv[i].clone().sub(piv[i - 1]).applyQuaternion(rk[i - 1]).add(pk[i - 1]));
    }
    R.push(rk); Pos.push(pk);
  }
  return { R, Pos };
}

/** 用與 rig.js 完全一致的 LBS 公式變形裙幕上一點 */
const _t = new V3();
function skinSkirtPt(s, p0, fk, out) {
  out.copy(p0).multiplyScalar(s.wH);
  const { R, Pos } = fk;
  for (let side = 0; side < 2; side++) {
    const k = side ? s.k1 : s.k0, fw = side ? s.f : 1 - s.f;
    if (fw < 1e-4) continue;
    const rk = R[k], pk = Pos[k], piv = SK_PIV[k], ws = [s.w1, s.w2, s.w3];
    for (let i = 0; i < 3; i++) {
      const w = fw * ws[i]; if (w < 1e-4) continue;
      _t.copy(p0).sub(piv[i]).applyQuaternion(rk[i]).add(pk[i]);
      out.addScaledVector(_t, w);
    }
  }
  return out;
}

/** 真實 3D LBS 裙幕避障解算器：準確貼合大腿／燈籠褲／膝蓋／長靴／厚底鞋頭，上段依大腿抬起、中下段過膝後自然下垂包覆，不翻裙也不穿模 */
function skirt(P) {
  initCurtain();
  const [ga, gx, gz] = lean(DOWN.clone().applyQuaternion(P.hips.clone().invert()));
  const legs = [];
  for (const s of ['left', 'right']) {
    const sg = s === 'left' ? 1 : -1;
    const h = at(s + 'UpperLeg'), qU = P[s + 'UpperLeg'] ?? new Q4();
    const k = at(s + 'LowerLeg').sub(h).applyQuaternion(qU).add(h);
    const qL = qU.clone().multiply(P[s + 'LowerLeg'] ?? new Q4());
    const f = at(s + 'Foot').sub(at(s + 'LowerLeg')).applyQuaternion(qL).add(k);
    const qF = qL.clone().multiply(P[s + 'Foot'] ?? new Q4());
    // 精準實體半徑：包含髖側過渡段（以半角旋轉近似 leg 權重 u=0.55）、燈籠褲管中心、膝蓋、靴筒與完整厚底鞋跟鞋頭
    const qHalf = new Q4().slerp(qU, 0.55);
    const bHip = new V3(sg * 4, -36, -2).applyQuaternion(qHalf).add(h);
    const b0 = new V3(sg * 8, -74, -2).applyQuaternion(qU).add(h);
    const b1 = new V3(sg * 14, -240, 3).applyQuaternion(qU).add(h);
    const m1 = k.clone().lerp(f, 0.24), m2 = k.clone().lerp(f, 0.56);
    const heel = new V3(0, -78, -32).applyQuaternion(qF).add(f);
    const arch = new V3(0, -82, 26).applyQuaternion(qF).add(f);
    const toe = new V3(0, -78, 98).applyQuaternion(qF).add(f);
    legs.push(
      [bHip, b0, 56, 60], [b0, b1, 60, 63], [b1, k, 58, 42],
      [k, m1, 40, 44], [m1, m2, 44, 40], [m2, f, 38, 34],
      [f, heel, 36, 40], [heel, arch, 42, 46], [arch, toe, 46, 40], [f, toe, 36, 38],
    );
  }

  const ang = SKIRT.map((_, k) => {
    const a = (k * Math.PI) / 4, x = Math.sin(a), z = Math.cos(a);
    const h = clamp(ga * 0.52 * (x * gx + z * gz), -14, 42);
    return [h, h, h];
  });

  const pt = new V3(), push = Array.from({ length: 8 }, () => [0, 0, 0]);
  const margin = 6.5;
  for (let iter = 0; iter < 56; iter++) {
    const fk = skirtFK(ang);
    for (let k = 0; k < 8; k++) push[k][0] = push[k][1] = push[k][2] = 0;
    let maxPen = 0;
    for (let si = 0; si < CURTAIN.length; si++) {
      const s = CURTAIN[si];
      skinSkirtPt(s, s.p0, fk, pt);
      let worst = 0;
      for (let li = 0; li < legs.length; li++) {
        const pen = margin - capDist(pt, legs[li]).d;
        if (pen > worst) worst = pen;
      }
      if (worst <= 0) continue;
      if (worst > maxPen) maxPen = worst;
      const dp = clamp(worst * 0.34 + 0.85, 0.5, 8.0);
      const u1 = s.w1 + s.w2 * 0.45 + s.w3 * 0.22;
      const u2 = s.w2 + s.w3 * 0.62;
      const u3 = s.w3;
      for (let side = 0; side < 2; side++) {
        const k = side ? s.k1 : s.k0, fw = side ? s.f : 1 - s.f;
        const g = 0.42 + 0.58 * fw;
        push[k][0] = Math.max(push[k][0], dp * g * u1);
        push[k][1] = Math.max(push[k][1], dp * g * u2);
        push[k][2] = Math.max(push[k][2], dp * g * u3);
      }
    }
    if (maxPen <= 0.15) break;
    for (let k = 0; k < 8; k++) {
      ang[k][0] = clamp(ang[k][0] + push[k][0], -16, 86);
      ang[k][1] = clamp(ang[k][1] + push[k][1], Math.max(-24, ang[k][0] - 54), 92);
      ang[k][2] = clamp(ang[k][2] + push[k][2], Math.max(-32, ang[k][1] - 60), 96);
    }
    const snap = ang.map((r) => r.slice());
    for (let k = 0; k < 8; k++) {
      const p = snap[(k + 7) % 8], q = snap[(k + 1) % 8];
      for (let i = 0; i < 3; i++) ang[k][i] = Math.max(ang[k][i], p[i] - 38, q[i] - 38);
    }
  }

  const fk = skirtFK(ang);
  SKIRT.forEach((n, k) => {
    for (let i = 0; i < 3; i++) P[`skirt${n}${i + 1}`] = new Q4().setFromAxisAngle(SK_AX[k], (ang[k][i] - (i ? ang[k][i - 1] : 0)) * D);
  });
  return CURTAIN.map((s) => skinSkirtPt(s, s.po0, fk, new V3()));
}

/** 溫和避開軀幹（含胸型與束腰扣環）、抬起的裙面與雙袖口互穿（僅在真的穿模時微調，原本乾淨的姿勢 0° 變動）；mode='close' 供抱胸／扶腕等貼身動作，保留雙手靠近且避免將手臂往上頂到臉前 */
function clearArms(P, skirtPts, mode = 'normal') {
  const close = mode === 'close';
  const chain = (names) => {
    const res = {};
    let p = at(names[0]), R = new Q4();
    res[names[0]] = { p: p.clone(), R: R.clone() };
    for (let i = 1; i < names.length; i++) {
      const prev = names[i - 1], cur = names[i];
      R = R.clone().multiply(P[cur] ?? new Q4());
      p = at(cur).sub(at(prev)).applyQuaternion(res[prev].R).add(res[prev].p);
      res[cur] = { p: p.clone(), R: R.clone() };
    }
    return res;
  };
  const sp = chain(['hips', 'spine', 'chest', 'upperChest']);
  const pH = sp.hips.p, pS = sp.spine.p, pC = sp.chest.p, pU = sp.upperChest.p;
  // 完整覆蓋胸型／上胸開襟、束腰三條扣環、下背與骨盆外殼（close 模式採實測貼身半徑，不把抱胸／扶腕頂開）
  const bustL = new V3(36, -22, close ? 24 : 38).applyQuaternion(sp.upperChest.R).add(pU);
  const bustR = new V3(-36, -22, close ? 24 : 38).applyQuaternion(sp.upperChest.R).add(pU);
  const waistF = new V3(0, 6, close ? 14 : 24).applyQuaternion(sp.spine.R).add(pS);
  const backLow = new V3(0, 12, -20).applyQuaternion(sp.hips.R).add(pH);
  const backMid = new V3(0, 0, -16).applyQuaternion(sp.spine.R).add(pS);
  const torsoCaps = close
    ? [[pH, pS, 74, 68], [pS, pC, 68, 70], [pC, pU, 72, 66], [bustL, bustR, 44, 44], [waistF, pC, 66, 70], [backLow, backMid, 70, 68]]
    : [[pH, pS, 90, 82], [pS, pC, 82, 86], [pC, pU, 88, 80], [bustL, bustR, 64, 64], [waistF, pC, 82, 86], [backLow, backMid, 80, 78]];

  const armPts = (s) => {
    const sg = s === 'left' ? 1 : -1;
    const pSh = at(s + 'Shoulder').sub(at('upperChest')).applyQuaternion(sp.upperChest.R).add(pU);
    const RSh = sp.upperChest.R.clone().multiply(P[s + 'Shoulder'] ?? new Q4());
    const pUA = at(s + 'UpperArm').sub(at(s + 'Shoulder')).applyQuaternion(RSh).add(pSh);
    const RUA = RSh.clone().multiply(P[s + 'UpperArm'] ?? new Q4());
    const pLA = at(s + 'LowerArm').sub(at(s + 'UpperArm')).applyQuaternion(RUA).add(pUA);
    const RLA = RUA.clone().multiply(P[s + 'LowerArm'] ?? new Q4());
    const pHd = at(s + 'Hand').sub(at(s + 'LowerArm')).applyQuaternion(RLA).add(pLA);
    const RHd = RLA.clone().multiply(P[s + 'Hand'] ?? new Q4());
    const la0 = at(s + 'LowerArm'), hd0 = at(s + 'Hand');
    const toLA = (x, r, z) => new V3(x, GROUND - r, z).sub(la0).applyQuaternion(RLA).add(pLA);
    const toHd = (x, r, z) => new V3(x, GROUND - r, z).sub(hd0).applyQuaternion(RHd).add(pHd);
    const pts = [];
    if (close) {
      // 貼身動作只保護前臂核心與手部不穿進軀幹，不因大喇叭袖邊緣把整條手臂往臉前頂
      pts.push({ p: toLA(sg * 205, 680, -27), r: 20, kind: 'cuff' });
      pts.push({ p: toLA(sg * 222, 720, -27), r: 22, kind: 'cuff' });
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, ca = Math.cos(a), sa = Math.sin(a);
        pts.push({ p: toLA(sg * (232 + 86 * ca), 748 - 38 * ca, -27 + 80 * sa), r: 14, kind: 'cuff' });
        pts.push({ p: toLA(sg * (220 + 76 * ca), 718 - 33 * ca, -27 + 70 * sa), r: 13, kind: 'cuff' });
        pts.push({ p: toLA(sg * (205 + 56 * ca), 680 - 25 * ca, -27 + 50 * sa), r: 11, kind: 'cuff' });
      }
    }
    pts.push({ p: toHd(sg * 227, 725, -26), r: close ? 13 : 18, kind: 'hand' });
    pts.push({ p: toHd(sg * 255, 782, -26), r: close ? 16 : 24, kind: 'hand' });
    pts.push({ p: toHd(sg * 255, 782, -2), r: close ? 13 : 18, kind: 'hand' });
    pts.push({ p: toHd(sg * 255, 782, -50), r: close ? 12 : 17, kind: 'hand' });
    pts.push({ p: toHd(sg * 284, 850, -26), r: close ? 12 : 18, kind: 'hand' });
    return { pUA, RSh, pts };
  };

  for (let iter = 0; iter < (close ? 36 : 60); iter++) {
    let moved = false;
    const L = armPts('left'), R = armPts('right');
    for (const [side, cur, other] of [['left', L, R], ['right', R, L]]) {
      let bestPen = 0, bestPt = null, bestEsc = null;
      for (const q of cur.pts) {
        for (const c of torsoCaps) {
          const h = capDist(q.p, c), pen = q.r - h.d;
          if (pen > bestPen) {
            bestPen = pen; bestPt = q.p;
            bestEsc = h.dist > 1e-3 ? new V3(h.vx / h.dist, h.vy / h.dist, h.vz / h.dist) : new V3(side === 'left' ? 1 : -1, 0, 1).normalize();
            if (close) { bestEsc.y *= 0.15; if (bestEsc.lengthSq() > 1e-4) bestEsc.normalize(); }
          }
        }
        for (let si = 0; si < skirtPts.length; si += 2) {
          const sp0 = skirtPts[si], dx = q.p.x - sp0.x, dy = q.p.y - sp0.y, dz = q.p.z - sp0.z;
          const d2 = dx * dx + dy * dy + dz * dz, lim = q.r + (close ? 12 : 20);
          if (d2 < lim * lim) {
            const d = Math.sqrt(d2) || 1, pen = lim - d;
            if (pen > bestPen) {
              bestPen = pen; bestPt = q.p;
              const out = new V3(sp0.x, 55, sp0.z).normalize();
              bestEsc = new V3(dx / d, dy / d, dz / d).addScaledVector(out, 0.9).normalize();
            }
          }
        }
        if (!close && q.kind === 'cuff') {
          for (const oq of other.pts) {
            if (oq.kind !== 'cuff') continue;
            const dx = q.p.x - oq.p.x, dy = q.p.y - oq.p.y, dz = q.p.z - oq.p.z;
            const d2 = dx * dx + dy * dy + dz * dz, lim = 34;
            if (d2 < lim * lim) {
              const d = Math.sqrt(d2) || 1, pen = (lim - d) * 0.7;
              if (pen > bestPen) { bestPen = pen; bestPt = q.p; bestEsc = new V3(dx / d, dy / d, dz / d); }
            }
          }
        }
      }
      if (bestPen > 0.35 && bestPt && bestEsc) {
        const armV = bestPt.clone().sub(cur.pUA), ax = new V3().crossVectors(armV, bestEsc);
        if (ax.lengthSq() > 1e-4) {
          ax.normalize();
          const stepDeg = clamp(bestPen * 0.25, 0.7, 3.0);
          const dQ = new Q4().setFromAxisAngle(ax, stepDeg * D);
          const invSh = cur.RSh.clone().invert();
          const localDQ = invSh.multiply(dQ).multiply(cur.RSh);
          P[side + 'UpperArm'] = localDQ.multiply(P[side + 'UpperArm'] ?? new Q4());
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

/** 手指：[近, 中, 遠節] 彎幾度，'point'＝伸出食指；拇指跟著收一點 */
function fingers(P, side, [a, b, c, how]) { const s = side === 'left' ? -1 : 1; for (const f of ['Index', 'Middle', 'Ring', 'Little']) { const k = how === 'point' && f === 'Index' ? 0.08 : 1; [['Proximal', a], ['Intermediate', b], ['Distal', c]].forEach(([p, g]) => (P[side + f + p] = turn(0, 0, s, g * k))); } P[`${side}ThumbProximal`] = turn(0, 0, s, a * 0.3); P[`${side}ThumbDistal`] = turn(0, 0, s, b * 0.4); }
/** 除了鞋底，還有哪裡會碰到地面：骨名、位置（設計座標）、半徑 */
const TOUCH = [['hips', [0, 780, -30], 85], ['upperChest', [0, 1070, -30], 48], ['head', [0, 1290, 0], 88], ...['left', 'right'].flatMap((s, i) => { const m = i ? -1 : 1; return [[s + 'LowerLeg', [m * 57, 405, -1], 52], [s + 'LowerArm', [m * 152, 929, -26], 36], [s + 'Hand', [m * 245, 735, -26], 18]]; })];
export const made = {}; export { DATA };
export const hasPose = (name) => name in DATA || name === '異質者';
/** 由角度表（骨名→旋轉向量，度；sit：坐著的時候骨盆離地多高，沒寫就讓最低的地方碰地）做出可以給 rig.setPose 用的姿勢：裙子讓開腿、袖口讓開身體與裙子、馬尾往地面垂 */
export function makePose(d) { const P = { hips: new Q4() }; for (const b in d.bones) P[b] = d.bones[b].isQuaternion ? d.bones[b].clone() : vec(d.bones[b]);
  for (const s in d.fingers ?? {}) Array.isArray(d.fingers[s]) ? fingers(P, s, d.fingers[s]) : Object.assign(P, d.fingers[s]); // 也可以直接給每一節手指的旋轉（握著東西的時候）
  const skirtPts = skirt(P); for (const k in d.skirt ?? {}) { let was = new Q4(); d.skirt[k].forEach((g, i) => { const q = flap(SKIRT.indexOf(k), g); P[`skirt${k}${i + 1}`] = was.invert().multiply(q); was = q.clone(); }); } // 直接指定這幾片裙子的角度，蓋過算出來的（坐著、被風吹的時候）
  if (d.armClear !== 'none') clearArms(P, skirtPts, d.armClear);
  const head = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head'].reduce((q, b) => q.multiply(P[b] ?? new Q4()), new Q4()), hang = new Q4().setFromUnitVectors(DOWN, DOWN.clone().applyQuaternion(head.invert())), tail = new Q4().slerp(hang, d.hair ?? 0.75); // 歪頭、低頭時馬尾還是往地面垂
  const tl = d.tail ?? [0, 0], [lb, lo] = tl.left ?? tl, [rb, ro] = tl.right ?? tl; // 被風帶起：往後、往外幾度；兩邊不一樣就寫 { left, right }
  P.leftTailRoot = tail.clone().multiply(turn(1, 0, 0, lb)).multiply(turn(0, 0, 1, lo)); P.rightTailRoot = tail.multiply(turn(1, 0, 0, rb)).multiply(turn(0, 0, 1, -ro)); P.ground = true; P.touch = TOUCH; if (d.sit) P.sit = d.sit; return P; }
/** 自然站姿（自己設計的，不是卡片）：重心放在右腳、左膝微彎，骨盆與肩膀往相反方向斜，頭歪一點看向她的左前方，右手輕輕放在胸口 */
const NATURAL = { bones: { hips: [0, -3, -3.5], spine: [0.5, 1, 2], chest: [-1.5, 2, 1.8], upperChest: [-1.5, 2, 1.4], neck: [1, 4, 2.5], head: [3, 8, 5.5],
  leftShoulder: [0, 0, 1], leftUpperArm: [2, -2, -8], leftLowerArm: [-26, -15, 0], leftHand: [4, 0, -8], rightShoulder: [0, -2, 2], rightUpperArm: [-18, 23, 3], rightLowerArm: [-94, 55, 0], rightHand: [-14, 6, 20],
  rightUpperLeg: [0, -4, 5.5], rightFoot: [0, 0, -2], leftUpperLeg: [-12, 18, 6], leftLowerLeg: [19, 0, 0], leftFoot: [-7, 6, -2.5] }, fingers: { left: [10, 14, 8], right: [14, 22, 13] }, hair: 0.7 };
/** 角度表：拿著配件的姿勢要從這裡改 */
export const poseDef = (name) => (name ? DATA[name] : NATURAL);
export const natural = () => (made.自然 ??= makePose(NATURAL));
/** 給 rig.setPose 用。「異質者」不在這裡：它原本就有照卡片做的姿勢，按下表情時會自己擺 */
export const cardPose = (name) => (made[name] ??= makePose(DATA[name]));
/** 卡片的取景：畫面中心相對兩眼中間的 [右, 上]，和畫面的高、寬（設計單位） */
export const cardFrame = (name) => DATA[name]?.frame ?? (name === '異質者' ? [30, -430, 1500, 1000] : null);
