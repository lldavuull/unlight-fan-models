// 飛刃雨：不靠風、不靠魔法，只靠人偶的臂力和準頭。十二把真的刀，平常藏在兩隻袖子裡，從袖口滑進指縫，一手夾四把。
// 三波輪流甩：第一波往高處拋、第二波過肩、第三波全力平射。先丟的飛得久，後丟的飛得快，十二把同時落在前方，像下雨一樣（使用者 2026-12-30 決定；之前是刀浮在身邊、被風推出去）。
// 座標和人一樣（單位＝設計圖 px＝公釐、y 向上、她的正前方是 +z）。時間由外面給，同一個時間畫出來的一定一樣，截圖才能重現。
import { THREE, GROUND, mix, smooth, clamp } from '../lib.js'; import { keep } from './kit.js'; import { knife, KNIFE } from './knife.js'; import * as PO from './poses.js'; import { gaze } from './stance.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, D = Math.PI / 180, UP = new V3(0, 1, 0), ONE = new V3(1, 1, 1), I = new Q4(), hash = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 3.7) * 43758.5453; return s - Math.floor(s); };
/** 重力（公釐／秒²）：真的數字。刀的路線全部由它和「幾秒後要到」決定 */
const FALL = 9810;
/** 落點：以 MARK 正下方為中心，半徑多少；每次丟都換一批落點 */
const RAIN = { r: [90, 470], sink: 5 };
/** 三波：hand 哪隻手、key 在哪個姿勢放手、at 第幾秒放手、spin 空中翻幾圈（正＝往前翻，過肩丟的；負＝往後翻，由下往上甩的）、tail 後面的殘影多明顯 */
const WAVE = [{ hand: 'right', key: 'rain2', at: 0.36, spin: -2, tail: 0.4 }, { hand: 'right', key: 'rain4', at: 0.78, spin: 1, tail: 0.6 }, { hand: 'left', key: 'rain6', at: 1.12, spin: 0, tail: 0.95 }];
/** 十二把落地的時刻（秒），前後差 spread */
const LAND = { at: 1.42, spread: 0.09 };
/** 身體的節拍：[第幾秒, 姿勢（poses.js 的 WHOLE）, 怎麼過去]。whip 愈來愈快（甩）、ease 愈來愈慢（收）、flow 兩頭慢 */
const BEAT = [[0, 'rain'], [0.2, 'rain1', 'flow'], [0.36, 'rain2', 'whip'], [0.6, 'rain3', 'ease'], [0.78, 'rain4', 'whip'], [0.96, 'rain5', 'ease'], [1.12, 'rain6', 'whip'], [1.36, 'rain7', 'ease'], [1.96, 'rain7', 'flow'], [2.28, 'rain8', 'whip'], [2.64, 'rain', 'ease']];
const GO = { whip: (u) => u ** 1.7, ease: (u) => 1 - (1 - u) ** 2, flow: (u) => u * u * (3 - 2 * u) };
/** 不能連續動的時候（精緻渲染、系統關掉動畫、崩壞）只換這幾個姿勢 */
const STEPS = [[0, 'rain'], [0.2, 'rain2'], [0.6, 'rain4'], [0.96, 'rain6'], [2.06, 'rain']];
/** 從袖口滑進指縫：slide 滑出袖口幾秒、seat 再幾秒夾好、gap 一把接一把差多少；first 一開始、again 第一波丟完右手補刀、last 收招以後兩手補刀，各從第幾秒開始 */
const DRAW = { slide: 0.12, seat: 0.16, gap: 0.05, first: 0.12, again: 0.38, last: 2.2, quick: 0.55 };
export const TIME = { draw: DRAW.first + DRAW.gap * 4 + DRAW.slide + DRAW.seat + 0.04, len: 2.78 };
/** 袖口（左手，靜止姿勢；右手左右相反）：開口的中心、開口朝哪、手背朝哪。跟著前臂的骨頭走（rig_weights.js 的 cuff），改了 hand.js 的 cuff 這裡要跟著改 */
const CUFF = { at: [224, GROUND - 727, -27], back: [0.932, 0.362, 0], off: 40, fan: 15 }; // off：離中心多遠（手心那一面）、fan：四把左右錯開多少

// ---------- 刀後面的殘影：動得快留下的影子，不是風。深底用亮的、淺底用深的 ----------
export const TRAIL = { uC1: { value: new V3(0.97, 0.98, 1) }, uC2: { value: new V3(0.70, 0.74, 0.82) } };
/** 殘影的顏色：dark＝背景是暗的 */
export const tintTrail = (dark) => { TRAIL.uC1.value.set(...(dark ? [0.97, 0.98, 1] : [0.56, 0.58, 0.64])); TRAIL.uC2.value.set(...(dark ? [0.70, 0.74, 0.82] : [0.42, 0.44, 0.52])); };
const GREEN = [new V3(0.86, 1, 0.52), new V3(0.42, 0.80, 0.10)], LONG = 760;
/** 兩片交叉的長三角形，往 -y 拖 */
export const streak = () => { const w = 15, p = [], v = []; for (const [x, z] of [[1, 0], [0, 1]]) p.push(-x * w, 40, -z * w, x * w, 40, z * w, 0, -LONG, 0), v.push(1, 1, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 1));
  const u = { uA: { value: 0 }, uC1: { value: TRAIL.uC1.value }, uC2: { value: TRAIL.uC2.value } }, m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute float aV; varying float vV; void main(){ vV=aV; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uC1,uC2; uniform float uA; varying float vV; void main(){ gl_FragColor=vec4(mix(uC2,uC1,vV),uA*vV*vV); }' }))); m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.a = u.uA; m.tint = (wet) => { u.uC1.value = wet ? GREEN[0] : TRAIL.uC1.value; u.uC2.value = wet ? GREEN[1] : TRAIL.uC2.value; }; m.visible = false; return m; };

/** 插在地上的刀腳邊那一小塊影子（中間深、往外淡掉） */
const spot = () => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vQ; void main(){ float r=1.-min(1.,length(vQ)); gl_FragColor=vec4(.13,.08,.20,.62*r*r); }' }))); m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.matrixAutoUpdate = false; m.visible = false; return m; };

/** 刀尖朝 dir、刀面盡量朝 face（沒寫＝正前方），再繞自己轉 roll 度 */
export const aim = (dir, roll = 0, face = new V3(0, 0.12, 1)) => { const y = dir.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(), x = new V3().crossVectors(y, z); return new Q4().setFromRotationMatrix(new M4().makeBasis(x, y, z)).multiply(new Q4().setFromAxisAngle(UP, roll * D)); };

/** 一整組，G 掛在 root 底下。rig：骨架（先算好放手那一刻手在哪裡）；bone(名稱)：骨頭現在的矩陣 */
export function makeVolley({ rig, bone }) {
  const G = new THREE.Group(); G.name = 'volley'; const st = { phase: 'off', t: 0, n: 0, wet: false }; // n：丟過幾次
  // 兩組輪流：一組插在地上的時候，另一組在手裡
  const bank = [0, 1].map((b) => Array.from({ length: 12 }, (_, i) => { const g = knife(true), k = new THREE.Group(), tail = streak(), dark = spot(); k.matrixAutoUpdate = tail.matrixAutoUpdate = false; k.add(g); G.add(k, tail, dark); return { i, b, dark, w: Math.floor(i / 4), slot: i % 4, k, g, tail, blood: g.children.find((c) => c.name === 'blood'), f: null }; })), all = bank.flat();
  const claw = { right: PO.clawOf('right'), left: PO.clawOf('left') }, m = new M4(), p = new V3(), q = new Q4(), s = new V3(), v = new V3(), A = new V3(), HP = new V3(), HQ = new Q4(), HZ = new V3(), dir = new V3();
  const put = (it, P, Q, S = ONE) => { it.k.matrix.compose(P, Q, S); it.k.matrixWorldNeedsUpdate = true; it.k.visible = true; };
  const inHand = (side, slot) => bone(side + 'Hand').multiply(claw[side][slot]);
  /** 從袖口滑進指縫的第 w 秒。還在袖子裡的那一截不畫：刀尾停在袖口，露出來的部分愈來愈長；全部出來以後再往前滑到指縫夾好 */
  const slip = (it, w, quick = 1) => { const side = WAVE[it.w].hand, slide = DRAW.slide * quick, seat = DRAW.seat * quick; if (w <= 0) return; inHand(side, it.slot).decompose(HP, HQ, s); if (w >= slide + seat) return put(it, HP, HQ);
    const h = side === 'left' ? 1 : -1; A.set(h * (CUFF.at[0] - CUFF.back[0] * CUFF.off), CUFF.at[1] - CUFF.back[1] * CUFF.off, CUFF.at[2] - ((it.slot - 1.5) / 1.5) * CUFF.fan).applyMatrix4(bone(side + 'LowerArm')); dir.copy(HP).sub(A).normalize(); q.copy(aim(dir, 0, HZ.set(0, 0, 1).applyQuaternion(HQ)));
    if (w < slide) { const a = Math.max(0.02, (w / slide) ** 1.5); return put(it, p.copy(A).addScaledVector(dir, -KNIFE.pommel * a), q, s.set(mix(0.6, 1, a), a, 1)); } const u = GO.ease((w - slide) / seat); put(it, p.copy(A).addScaledVector(dir, -KNIFE.pommel).lerp(HP, u), q.slerp(HQ, u)); };
  // ---------- 飛行：知道從哪裡放手、落在哪裡、飛幾秒，就只有一條拋物線 ----------
  let hold = null; /** 放手的那一刻，刀在哪裡 */
  const holds = () => { if (hold) return hold; hold = WAVE.map((w) => { rig.probe(PO.whole(w.key)); return [0, 1, 2, 3].map((j) => { const P = new V3(), Q = new Q4(); inHand(w.hand, j).decompose(P, Q, s); return { P, Q }; }); }); rig.probe(rig.pose); return hold; };
  const plan = () => { const H = holds(), turn = hash(st.n, 5) * 360; bank[st.n % 2].forEach((it) => { const o = WAVE[it.w], { P, Q } = H[it.w][it.slot], j = it.slot * 3 + it.w, a = (j * 137.508 + turn) * D, r = mix(...RAIN.r, Math.sqrt((j + 0.5) / 12)) * mix(0.9, 1.1, hash(it.i, st.n)), T = LAND.at + (hash(it.i, st.n + 9) - 0.5) * LAND.spread - o.at;
    const tip = new V3(PO.MARK[0] + r * Math.sin(a), -RAIN.sink, PO.MARK[2] + r * Math.cos(a)), end = tip.clone(), v0 = new V3(), v1 = new V3(); for (let k = 0; k < 4; k++) { v0.copy(end).sub(P).divideScalar(T); v0.y += (FALL * T) / 2; v1.copy(v0).setY(v0.y - FALL * T); end.copy(tip).addScaledVector(v1.normalize(), -KNIFE.tip); }
    const d0 = v0.clone().normalize(), base = aim(d0, 0, new V3(0, 0, 1).applyQuaternion(Q)); it.f = { T, P, v0, d0, base, off: Q.clone().multiply(base.clone().invert()), axis: new V3().crossVectors(UP, d0).normalize(), tip, spin: o.spin * 360 * D, ring: mix(48, 66, hash(it.i, 3)) }; }); };
  const flat = new Q4(), path = (f, u, P, V) => { V.copy(f.v0).setY(f.v0.y - FALL * u); P.copy(f.P).addScaledVector(f.v0, u); P.y -= (FALL * u * u) / 2; };
  const fly = (it, u) => { const f = it.f, on = u < f.T, w = Math.min(u, f.T); path(f, w, p, v); const speed = v.length(); q.copy(flat.setFromUnitVectors(f.d0, v.normalize())).multiply(f.base); if (on) { q.premultiply(flat.setFromAxisAngle(f.axis, (f.spin * w) / f.T)).premultiply(flat.copy(f.off).slerp(I, smooth(0, 0.3 * f.T, w))); }
    else { const a = 0.13 * Math.exp(-7 * (u - f.T)) * Math.sin(f.ring * (u - f.T)); flat.setFromAxisAngle(f.axis, a); q.premultiply(flat); p.sub(f.tip).applyQuaternion(flat).add(f.tip); it.dark.visible = true; it.dark.matrix.compose(A.copy(f.tip).addScaledVector(HZ.set(-v.x, 0, -v.z), 46).setY(2), flat.setFromAxisAngle(UP, Math.atan2(v.x, v.z)), s.set(26, 1, 84)); it.dark.matrixWorldNeedsUpdate = true; } // 插在地上，抖幾下
    put(it, p, q); if (!on || u <= 0) return; it.tail.visible = true; it.tail.a.value = WAVE[it.w].tail * smooth(0, 0.05, u) * (1 - smooth(f.T - 0.03, f.T, u)); it.tail.matrix.compose(p, aim(v), s.set(1, clamp(Math.min(speed * 0.075, speed * u) / LONG, 0.05, 1), 1)); it.tail.matrixWorldNeedsUpdate = true; };
  // ---------- 某一刻的樣子 ----------
  const place = () => { const { phase, t, n } = st; G.visible = phase !== 'off'; if (!G.visible) return; const now = bank[n % 2], old = bank[(n + 1) % 2]; for (const it of all) { it.k.visible = it.tail.visible = it.dark.visible = false; it.blood.visible = st.wet; it.tail.tint(st.wet); }
    const step = (it) => DRAW.gap * it.slot + (it.w === 2 ? DRAW.gap : 0);
    for (const it of now) { const o = WAVE[it.w]; if (phase !== 'throw') { if (it.w !== 1) slip(it, phase === 'draw' ? t - DRAW.first - step(it) : 9); } else if (t >= o.at) fly(it, t - o.at); else slip(it, it.w === 1 ? t - DRAW.again - step(it) * DRAW.quick : 9, DRAW.quick); }
    for (const it of old) { if (n && it.f && (phase !== 'throw' || t < WAVE[it.w].at + now[it.i].f.T)) fly(it, 99); else if (phase === 'throw' && it.w !== 1) slip(it, t - DRAW.last - step(it)); } };
  // ---------- 身體：關鍵姿勢之間一直接著動；眼睛從頭到尾盯著目標 ----------
  let keys = null, names, live; const LAG = (b) => (b.endsWith('TailRoot') ? 0.07 : b.startsWith('skirt') ? 0.05 : 0); // 馬尾、裙子慢半拍
  const seg = (t) => { let i = 1; while (i < BEAT.length - 1 && t > BEAT[i][0]) i++; return [keys[i - 1], keys[i], GO[BEAT[i][2]](clamp((t - BEAT[i - 1][0]) / (BEAT[i][0] - BEAT[i - 1][0]), 0, 1))]; };
  const pose = (t) => { if (!keys) { keys = BEAT.map((b) => PO.whole(b[1])); names = [...new Set(keys.flatMap((k) => Object.keys(k).filter((b) => k[b]?.isQuaternion)))].map((b) => [b, LAG(b)]); live = { ground: true, touch: keys[0].touch }; for (const [b] of names) live[b] = new Q4(); }
    const at = new Map(); for (const [b, lag] of names) { if (!at.has(lag)) at.set(lag, seg(Math.max(0, t - lag))); const [x, y, u] = at.get(lag); live[b].copy(x[b] ?? I).slerp(y[b] ?? I, u); } return gaze(live, PO.MARK, mix(4, 0, smooth(0, 0.2, t) * (1 - smooth(1.96, 2.64, t)))); };
  return { G, st, list: all, WAVE, len: TIME.len, ready: TIME.draw, pose, keyAt: (t) => STEPS.findLastIndex((k) => t >= k[0]), key: (i) => PO.whole(STEPS[i][1]), place,
    /** 換一段：draw 刀從袖口滑進指縫、ready 夾好了、throw 丟、off 收起來 */
    go(phase) { st.phase = phase; st.t = 0; if (phase === 'throw') plan(); place(); },
    /** 丟完了：這一批留在地上，另一批已經在手裡 */
    done() { st.n++; this.go('ready'); }, /** 地上的收走 */ clear() { st.n = 0; for (const it of all) it.f = null; },
    /** 擺到某一段的第 t 秒 */
    at(phase, t) { if (phase === 'throw' && !bank[st.n % 2][0].f) plan(); st.phase = phase; st.t = t; place(); } };
}
