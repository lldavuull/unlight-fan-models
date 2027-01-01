// 配件的總控制：現在拿著什麼、誰和誰可以一起拿、擺什麼姿勢，還有丟刀、降刀雨、放狗、崩壞、用聖水／聖杯的動作，以及卡面配件連動。
// 模型在各自的檔案；姿勢在 poses.js；卡面配件對齊在 cardprops.js；這裡只管狀態和時間。
import { THREE, mix, smooth, clamp } from '../lib.js';
import { setupProps } from './controller.js'; import * as PO from './poses.js'; import { handAt, FIST } from './stance.js';
import { knife, AURA } from './knife.js'; import { makeVolley, streak, aim, tintTrail } from './volley.js'; import { parasol, parasolL1, parasolL2 } from './parasol.js'; import { sofa, bench, sheet } from './furniture.js'; import { robu } from './robu.js'; import { robuOpen, GRIP } from './robuopen.js';
import { hound, HOUND } from './hound.js'; import { holyWater, onBelt } from './holywater.js'; import { holyGrail } from './holygrail.js'; import { beam } from './burst.js'; import { cracks, CRACK } from './crack.js'; import { shards, halo, tintGrace } from './grace.js';
import { CARD_PROPS, SEAT } from './cardprops.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, D = Math.PI / 180, H = PO.HANDS, W = PO.WHOLE, BASE = { pos: new V3(292, 0, -600), yaw: 38 };
const back = (t) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }, ease = (t) => t * t * (3 - 2 * t), clean = () => ({ right: '', left: '', both: '', hound: false, belt: false, blood: false, broken: false });

/** rig：骨架；adopt(網格)、dirty()：同 controller.js；look(名稱)：鏡頭移到看得到整件東西的地方；mood(表情)：建議的表情；onChange(狀態)：按鈕跟著亮；world(k)：崩壞的時候世界跟著碎多少（0～1）；fluid()：現在的畫法能不能讓身體連續動 */
export function setupGear({ rig, adopt, dirty, look, mood, onChange, world, fluid = () => true }) {
  const P = setupProps({ adopt, dirty, rig: () => rig }), st = clean(), POSE = {}, acts = new Map(), ray = beam();
  let bare = false, mine = null, hands = true, T = 0, ro = null, hd = null, hw = null, gr = null, vol = null, shots = null, dogK = 0, ck = null, bits = null, ring = null;
  let cardKey = null; // 若非 null，表示目前由「配件：跟隨卡片」在卡片姿勢下直接驅動該卡面之配件配置
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- 姿勢 ----------
  const both = (n) => (POSE[n + st.left] ??= st.left ? PO.raw({ ...W[n], left: { arm: H[st.left].arm, fingers: H[st.left].fingers } }) : PO.whole(n)), plush = () => st.hound && hands && !st.right && !st.both;
  const rest = () => (st.both === 'rain' ? PO.whole('rain') : st.both === 'robu' ? PO.holding(undefined, 'robu') : plush() ? both('unleash') : st.right || st.left ? PO.holding(st.right || undefined, st.left || undefined) : st.broken && hands ? PO.whole('doll') : null);
  const take = (p) => { if (!p) { if (mine && rig.pose === mine) rig.setPose(null); mine = null; } else if (rig.pose !== p) { rig.setPose(p); mine = rig.pose; } else mine = p; };
  // ---------- 東西放在哪裡 ----------
  const mouth = () => PO.tailOf(W.unleash, P.bone('rightHand'), GRIP), make = {
    rain: () => (vol = makeVolley({ rig, bone: P.bone })).G, open: () => (ro = robuOpen()).G, hound: () => (hd = hound()).G, crack: () => (ck = cracks(rig.binds, rig.BONES, rig.ID)).G, bits: () => (bits = shards()).G, ring: () => (ring = halo()).G, water: () => (hw = holyWater()).G, grail: () => (gr = holyGrail()).G,
    knife: () => knife(true), umb1: parasolL1, cane2: parasolL2, robuB: () => robu(true), sheet, sofa, bench: () => bench(SEAT.bench), umb: () => parasol(true), cane: () => parasol(false), robu,
    shot: () => { const G = new THREE.Group(); G.name = 'shots'; shots = Array.from({ length: 4 }, () => { const k = new THREE.Group(), g = knife(true), tail = streak(); k.matrixAutoUpdate = false; k.add(g, tail); G.add(k); return { k, g, tail, blood: g.children.find((c) => c.name === 'blood') }; }); return G; },
  };
  const free = (id) => { P.hang(id, make[id], null, null, true).free = true; };
  const show = () => {
    const on = new Set(), put = (id, f, bone, r, live = false) => { on.add(id); const it = P.hang(id, f, bone, r, live); it.free = false; return it; }, act = acts.has('throw');
    if (cardKey && CARD_PROPS[cardKey]) {
      for (const spec of CARD_PROPS[cardKey].items) {
        const isLive = spec.kind === 'hound' || spec.kind === 'open';
        put(spec.id, make[spec.kind], spec.bone, spec.rest, isLive);
      }
      if (ro && on.has('open')) ro.burn(0.92);
      if (hd && on.has('hound')) hd.G.visible = true;
    } else {
      if (st.right === 'knife' && !act) put('k0', make.knife, 'rightHand', PO.gripOf(H.knife));
      if (st.right === 'claw' && !act) PO.clawOf().forEach((m, i) => put('k' + i, make.knife, 'rightHand', m));
      if (st.right === 'vial') put('water', make.water, 'rightHand', PO.gripOf(H.vial));
      else if (st.belt && !bare) put('water', make.water, null, onBelt);
      if (st.right === 'grail') put('grail', make.grail, 'rightHand', PO.gripOf(H.grail));
      if (st.left === 'cane') put('cane', make.cane, null, (b) => b('leftHand').multiply(PO.caneOf(H.cane, b('leftHand'))));
      if (st.left === 'parasol') put('umb', make.umb, 'leftHand', PO.gripOf(H.parasol));
      if (st.both === 'robu' && !acts.has('recall')) put('robu', robu, H.robu.bone, PO.restOf(H.robu));
      if (plush() || acts.has('recall')) put('open', make.open, null, (b) => PO.tailOf(W.unleash, b('rightHand'), GRIP));
      if (st.both === 'rain') { on.add('rain'); free('rain'); }
      if (st.hound || acts.has('recall')) { on.add('hound'); free('hound'); on.add('beam'); P.hang('beam', () => ray.G, null, null).free = true; }
      if (act && st.right !== 'vial' && st.right !== 'grail' && st.both !== 'rain') { on.add('shot'); free('shot'); }
    }
    if (st.broken) { put('crack', make.crack, null, null); on.add('bits'); free('bits'); }
    if (st.right === 'vial' || st.right === 'grail') { on.add('ring'); free('ring'); }
    if (cardKey && st.belt && !bare && !on.has('water')) put('water', make.water, null, onBelt);
    const gone = [...P.items].filter(([id, it]) => it.on && !on.has(id)).map(([id]) => id);
    if (gone.length) P.drop(...gone);
    for (let i = 0; i < 4; i++) { const it = P.items.get('k' + i); if (it) it.g.traverse((o) => { if (o.name === 'blood') o.visible = st.blood; }); }
    if (vol) vol.st.wet = st.blood;
    hw?.glow(st.right === 'vial' ? 1 : 0);
    gr?.glow(st.right === 'grail' ? 1 : 0);
    P.sync();
  };
  // ---------- 時間 ----------
  const play = (id, len, step, end) => acts.set(id, { t: 0, len, step, end }), m = new M4(), q = new M4(), dogAt = (pos, yaw, pitch, k) => { const s = HOUND.scale * k; hd.G.matrix.makeTranslation(pos.x, pos.y, pos.z).multiply(q.makeRotationY(yaw * D)); if (pitch) hd.G.matrix.multiply(q.makeTranslation(0, 420 * s, 0)).multiply(m.makeRotationX(pitch * D)).multiply(q.makeTranslation(0, -420 * s, 0)); hd.G.matrix.multiply(q.makeScale(s, s, s)); hd.G.matrixWorldNeedsUpdate = true; };
  const heart = (pos, k) => new V3(pos.x, pos.y + 640 * HOUND.scale * k, pos.z), from = new V3(), via = new V3(1000, 980, 500), at = new V3(), dir = new V3(), off = new V3(), one = new V3(1, 1, 1);
  const idle = () => { const t = still ? 0 : T; return { jaw: 38 + 5 * Math.sin(t * 3.3), head: [2.2 * Math.sin(t * 1.1), 5 * Math.sin(t * 0.47) + 2 * Math.sin(t * 1.3), 2 * Math.sin(t * 0.6)], tail: [3 * Math.sin(t * 1.1), 9 * Math.sin(t * 2.2)], breath: Math.sin(t * 1.65) }; };
  const emerge = (u) => { const k = clamp((u - 0.10) / 0.52, 0, 1), g = clamp((k - 0.36) / 0.64, 0, 1), s = mix(0.10, 1, g && clamp(back(g), 0, 1.12)), e = ease(k); at.copy(from).multiplyScalar((1 - e) ** 2).addScaledVector(via, 2 * e * (1 - e)).addScaledVector(heart(BASE.pos, 1), e * e); at.y -= 640 * HOUND.scale * s; at.y = Math.max(0, at.y); dogAt(at, mix(8, BASE.yaw, e), -10 * Math.sin(Math.PI * k), Math.max(0.02, s)); hd.G.visible = k > 0.02; ro?.burn(mix(smooth(0, 0.12, u) * 1.35, 0.92, smooth(0.6, 1, u))); ray.set(from, heart(at, s), smooth(0, 0.12, u) * (1 - smooth(0.62, 1, u)), mix(60, 330, e)); dogK = k; return idle(); };
  const release = () => { const M = mouth(); from.set(-2, 96, 100).applyMatrix4(M); play('free', 1.15, (t) => emerge(t / 1.15), () => { ray.set(from, from, 0, 1); ro?.burn(0.92); dogK = 1; }); emerge(0); };
  const recall = (then) => { from.set(-2, 96, 100).applyMatrix4(mouth()); play('recall', 0.7, (t) => emerge(1 - t / 0.7), () => { dogK = 0; ray.set(from, from, 0, 1); show(); then?.(); }); };
  const bite = () => play('bite', 2.35, (t) => { const f = dir.set(Math.sin(BASE.yaw * D), 0, Math.cos(BASE.yaw * D)), o = idle(), a = smooth(0, 0.26, t), leap = clamp((t - 0.30) / 0.34, 0, 1), home = clamp((t - 1.45) / 0.8, 0, 1), d = -46 * a + (46 + 640) * ease(leap) - 640 * ease(home), up = 190 * Math.sin(Math.PI * leap) + 80 * Math.abs(Math.sin(Math.PI * 2 * home)) * (home < 1 ? 1 : 0), shake = smooth(0.70, 0.78, t) * (1 - smooth(1.28, 1.42, t));
    dogAt(at.copy(BASE.pos).addScaledVector(f, d).setY(up), BASE.yaw, 5 * a * (1 - leap) - 11 * Math.sin(2 * Math.PI * leap) + 3 * Math.sin(Math.PI * home), 1); const open = t < 0.62 ? mix(o.jaw, 74, smooth(0.05, 0.40, t)) : t < 1.4 ? mix(74, 11, smooth(0.60, 0.68, t)) : mix(11, o.jaw, smooth(1.4, 1.9, t)); return { jaw: open, head: [mix(o.head[0], -9 + 15 * smooth(0.55, 0.68, t), a * (1 - home)), 17 * Math.sin(t * 24) * shake + o.head[1] * (1 - a + home), 12 * Math.sin(t * 24 + 1) * shake], tail: [14 * a * (1 - home) + o.tail[0], o.tail[1]], breath: o.breath }; });
  const toss = () => { const n = st.right === 'claw' ? 4 : 1, wet = st.blood; play('throw', 1.35, (t) => shots.forEach((s, i) => { s.k.visible = i < n && t < 0.44; if (!s.k.visible) return; const u = Math.max(0, t - 0.012 * i), far = 5200 * u + 9000 * u * u, w = n > 1 ? i - 1.5 : 0; dir.set(0.05 + w * 0.085, -0.035 + 0.018 * (i % 2), 1).normalize(); s.k.matrix.compose(at.copy(from).addScaledVector(dir, far).add(off.set(w * 26, -w * 7, 0)), aim(dir, 90 + 12 * w), one); s.k.matrixWorldNeedsUpdate = true; s.blood.visible = wet; s.tail.tint(wet); s.tail.visible = u > 0; s.tail.a.value = smooth(0, 0.05, u) * (1 - smooth(0.26, 0.44, u)); s.tail.scale.y = clamp(far / 760, 0.05, 1.6); }), () => { take(rest()); show(); });
    take(both('toss')); from.copy(handAt('right', FIST.at)).applyMatrix4(P.bone('rightHand')); show(); };
  const slide = () => { const flow = fluid() && !st.broken; vol.go('draw'); play('draw', vol.ready, (t) => { if (flow && t > 0.07) rig.act(vol.pose(0)); vol.at('draw', t); }, () => { rig.actEnd(); vol.go('ready'); }); };
  const pour = () => { const flow = !still && fluid() && !st.broken; let k = -1; vol.go('throw'); play('throw', vol.len, (t) => { if (flow) rig.act(vol.pose(t)); else if (vol.keyAt(t) !== k) take(vol.key((k = vol.keyAt(t)))); vol.at('throw', t); }, () => { flow ? rig.actEnd() : take(PO.whole('rain')); vol.done(); }); };
  const shatter = () => { CRACK.uF.value = -1000; CRACK.uG.value = 0; bits.at(0); let shot = false; play('break', 1.75, (t) => { CRACK.uG.value = smooth(0, 1, t / 1.05); if (!shot) { shot = true; bits.aim(ck.holes().map(([p, n, k, r]) => [p, n, 0.02 + k * 0.95, r])); } bits.at(t); world?.(smooth(0.04, 0.55, t)); }, settle); };
  const settle = () => { CRACK.uG.value = 1; CRACK.uF.value = -1000; bits?.at(9); world?.(st.broken ? 1 : 0); };
  /** 聖水／聖杯淨化光環：瓶或杯發光，淨化光環自腳底升至頭頂並解除崩壞 */
  const bless = () => {
    const isGrail = st.right === 'grail';
    play('bless', 2.7, (t) => {
      const u = clamp((t - 0.35) / 1.75, 0, 1), y = mix(-60, 1640, u * u * (3 - 2 * u) * 0.6 + u * 0.4);
      const glow = 1 + 2.2 * smooth(0, 0.35, t) * (1 - smooth(1.9, 2.6, t));
      isGrail ? gr?.glow(glow) : hw?.glow(glow);
      ring.set(y, smooth(0.25, 0.5, t) * (1 - smooth(1.95, 2.4, t)));
      if (!st.broken) return;
      CRACK.uF.value = u > 0 ? y : -1000; bits.at(bits.len * (1 - smooth(0.4, 1.7, t))); world?.(1 - smooth(0.7, 1.9, t));
    }, () => {
      hw?.glow(st.right === 'vial' ? 1 : 0); gr?.glow(st.right === 'grail' ? 1 : 0); ring.set(-200, 0);
      if (!st.broken) return; st.broken = false; settle(); show(); feel(); onChange?.(st);
    });
  };
  const stop = () => { acts.clear(); rig.actEnd(); if (vol && (vol.st.phase === 'throw' || vol.st.phase === 'draw')) vol.go('ready'); ray.set(from, from, 0, 1); if (hd && st.hound && !cardKey) { dogK = 1; hd.G.visible = true; dogAt(BASE.pos, BASE.yaw, 0, 1); hd.pose(idle()); ro?.burn(0.92); } ring?.set(-200, 0); hw?.glow(st.right === 'vial' ? 1 : 0); gr?.glow(st.right === 'grail' ? 1 : 0); settle(); };
  // ---------- 對外 ----------
  const HANDY = ['right', 'left', 'both', 'hound', 'broken'], feel = () => mood?.(st.broken ? '失神' : st.both === 'robu' || (plush() && st.hound) ? '淺笑' : st.right || st.left || st.both || st.hound ? '沉默' : '');
  const set = (o, quiet = false) => {
    cardKey = null; // 手動切換配件時解除卡面配件覆蓋
    const was = { ...st }, dog = o.hound ?? st.hound; if (HANDY.some((k) => k in o)) hands = true; stop(); Object.assign(st, o);
    if (o.both) st.right = st.left = ''; if (o.right || o.left) st.both = ''; if (o.hound) { st.right = ''; if (st.both) st.both = ''; } if (o.both === 'robu' || (!dog && was.hound)) st.hound = false; const out = st.hound && !was.hound, inn = !st.hound && was.hound;
    if (st.right === 'vial') st.belt = true;
    if (inn && was.hound && hd && mine === rig.pose && !was.right && !was.both) { show(); recall(() => { take(rest()); show(); }); show(); } else { take(rest()); show(); }
    if (st.both === 'rain' && was.both !== 'rain') { vol.clear(); still ? vol.go('ready') : slide(); }
    if (!quiet) {
      if (HANDY.some((k) => st[k] !== was[k])) feel(); // 先換表情，再決定鏡頭要不要移過去
      if (out) { still ? stop() : release(); look?.('hound'); } else if (st.both === 'rain' && was.both !== 'rain') look?.('rain'); else if (st.left === 'parasol' && was.left !== 'parasol') look?.('parasol');
    } else if (out) stop();
    if (st.broken !== was.broken) st.broken && !still ? shatter() : settle();
    onChange?.(st); dirty(); return st;
  };
  /** 卡面連動配件：name＝卡面表情名（或 null 清除）；inCardPose＝目前是否處於「姿勢：跟隨卡片」 */
  const setCardProp = (name, inCardPose) => {
    stop();
    if (!name || !CARD_PROPS[name]) {
      const had = !!cardKey || st.right || st.left || st.both || st.hound;
      cardKey = null;
      if (had) {
        st.right = st.left = st.both = ''; st.hound = false;
        if (!inCardPose) take(rest()); else mine = null;
        show(); onChange?.(st); dirty();
      }
      return false;
    }
    if (inCardPose) {
      // 姿勢已由 cardPose(name) 擺好：將配件精準掛到卡面動作上，不覆寫身體姿勢
      mine = null; hands = false;
      st.right = st.left = st.both = ''; st.hound = false;
      cardKey = name;
      show();
      if (hd && name === '大笑') hd.pose(idle());
      onChange?.(st); dirty();
      return true;
    }
    // 非卡片姿勢（自然／站立）：以常態握法換上該卡面對應的配件
    const preset = CARD_PROPS[name].standSet;
    cardKey = null;
    st.right = st.left = st.both = ''; st.hound = false;
    if (preset) set({ ...preset }, true);
    else { take(rest()); show(); onChange?.(st); dirty(); }
    return true;
  };
  const watch = () => { if (cardKey || !mine || rig.pose === mine) return; mine = null; hands = false; acts.delete('throw'); acts.delete('draw'); acts.delete('free'); st.right = st.left = st.both = ''; stop(); show(); onChange?.(st); };
  const can = () => (cardKey ? '' : st.both === 'rain' ? '降下刀雨' : st.right === 'knife' || st.right === 'claw' ? (st.hound ? '丟刀＋撲咬' : '丟出去') : st.right === 'vial' ? '用聖水' : st.right === 'grail' ? '用聖杯' : st.hound ? '撲咬' : '');
  const fire = () => { if ([...acts.keys()].some((k) => k !== 'bless') || !can()) return false; if (st.both === 'rain') { if (vol.st.phase !== 'ready') return false; pour(); } else if (st.right === 'vial' || st.right === 'grail') bless(); else if (st.right) toss(); if (st.hound) bite(); dirty(); return true; };
  let paused = false, was1 = false;
  const tick = (dt, frozen) => {
    watch(); if (!P.items.size) return 0;
    if (ck && st.broken && ck.sync()) dirty();
    if (paused) { P.sync(); return 0; }
    const busy = acts.size > 0;
    if (!frozen || busy) { T += dt; AURA.uT.value += dt; hw?.tick(dt); gr?.tick(dt); ro?.tick(dt); ray.tick(dt); }
    let dog = null;
    for (const [id, a] of [...acts]) { a.t += dt; const r = a.step(Math.min(a.t, a.len)); if (r?.head) dog = r; if (a.t >= a.len && acts.get(id) === a) { acts.delete(id); a.end?.(); } }
    if (hd && P.items.get('hound')?.on && (dog || !frozen)) hd.pose(dog ?? idle());
    P.sync();
    if (vol && st.both === 'rain' && vol.st.phase === 'ready') vol.place();
    const r = busy ? 1 : was1 ? 2 : 0; was1 = busy; return r;
  };
  const calm = () => { if (!rig.acting) return; stop(); take(rest()); show(); };
  const at_ = (id, t) => { const a = acts.get(id); if (a) { a.t = t; const r = a.step(t); if (r && hd) hd.pose(r); } P.sync(); };
  const hasCardBuilt = (name) => {
    const c = CARD_PROPS[name];
    return !c || c.items.every((it) => P.items.has(it.id));
  };
  return { P, st, set, setCardProp, hasCardBuilt, get cardKey() { return cardKey; }, fire, calm, pause: (v) => (paused = v), can, tick,
    tone(dark, ink) { tintTrail(dark); tintGrace(dark); CRACK.uInk.value = ink ? 1 : 0; },
    strip(v) { if (bare !== !!v) { bare = !!v; if (P.items.size) show(); } },
    get redraw() { return ['free', 'recall', 'bite', 'break', 'bless'].some((k) => acts.has(k)); },
    at: at_, acts, get crack() { return ck; }, get vol() { return vol; }, get hound() { return hd; },
    clear: () => { cardKey = null; return set(clean()); },
    free: () => { cardKey = null; return set({ right: '', left: '', both: '' }); },
    yield() { if (cardKey) { cardKey = null; show(); onChange?.(st); } if (!mine) return; hands = false; st.right = st.left = st.both = ''; stop(); take(null); show(); onChange?.(st); },
  };
}
