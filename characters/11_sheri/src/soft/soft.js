// 柔和上色：明暗的界線和平常畫法同一套，但邊緣是軟的、影子帶顏色；頭髮有一圈高光、臉頰有淡腮紅、虹膜是多層漸層。
// 要調整：顏色改 PAL（每種質料 亮、底、影、深，單位 0～255），黑影改 INK，描邊改 LINE；頭髮高光圈、腮紅、眼睛在下面的程式片段 RING、BLUSH、EYE。
import { THREE, U, LAMB, GROUND } from '../lib.js';
import { classify, spans } from '../fine/fine.js';
export const V3 = (c, k = 1) => new THREE.Vector3((c[0] / 255) * k, (c[1] / 255) * k, (c[2] / 255) * k); export const key = (v) => (v ? [v.x, v.y, v.z].map((x) => Math.round(x * 255)).join() : '');
/** 每種質料：hi 受光最多處、b 底色、s 影子、d 最深處；ref 平常畫法的底色與影子（同一種質料裡顏色不同的零件，照比例換）；soft 邊緣多軟；t 界線處加的顏色 */
const PAL = {
  skin: { hi: [255, 248, 242], b: [255, 237, 226], s: [243, 200, 190], d: [176, 110, 126], ref: [[252, 240, 226], [224, 191, 163]], soft: 0.1, t: [8, -8, -14], form: 0.03 },
  hair: { hi: [255, 255, 228], b: [224, 229, 142], s: [182, 190, 104], d: [96, 98, 48], ref: [[214, 222, 132], [168, 175, 95]], soft: 0.2, t: [10, 4, -10], form: 0.1 },
  velvet: { hi: [178, 116, 212], b: [128, 68, 168], s: [86, 42, 126], d: [58, 26, 88], ref: [[116, 59, 150], [78, 37, 108]], soft: 0.13, t: [10, -2, 10], form: 0.12 },
  taffeta: { hi: [206, 172, 232], b: [162, 122, 200], s: [112, 74, 158], d: [64, 36, 98], ref: [[152, 110, 184], [108, 70, 146]], soft: 0.13, t: [10, 0, 8], form: 0.1 },
  white: { hi: [255, 255, 255], b: [244, 242, 250], s: [204, 196, 228], d: [128, 110, 162], ref: [[240, 239, 245], [196, 190, 210]], soft: 0.12, t: [4, -4, 0], form: 0.05 },
  leather: { hi: [206, 164, 184], b: [150, 108, 134], s: [102, 66, 94], d: [52, 28, 50], ref: [[132, 97, 121], [92, 62, 86]], soft: 0.09, t: [10, 0, 2], form: 0.1 },
  patent: { hi: [214, 172, 240], b: [116, 58, 152], s: [72, 32, 108], d: [34, 14, 54], ref: [[116, 59, 150], [78, 37, 108]], soft: 0.1, t: [8, 0, 10], form: 0.16 },
  metal: { hi: [255, 255, 255], b: [204, 204, 214], s: [130, 128, 148], d: [58, 52, 74], ref: [[186, 185, 188], [122, 119, 128]], soft: 0.07, t: [0, 0, 0], form: 0.16 },
  iron: { hi: [244, 243, 250], b: [178, 176, 186], s: [120, 116, 134], d: [50, 44, 62], ref: [[164, 162, 166], [126, 122, 131]], soft: 0.12, t: [0, 0, 0], form: 0.18 },
  cord: { hi: [252, 140, 160], b: [220, 54, 94], s: [152, 28, 68], d: [84, 10, 40], ref: [[198, 38, 76], [140, 20, 52]], soft: 0.1, t: [12, 0, 0], form: 0.08 },
  rubber: { hi: [128, 114, 136], b: [84, 72, 92], s: [52, 42, 60], d: [26, 18, 32], ref: [[84, 74, 90], [54, 45, 60]], soft: 0.08, t: [0, 0, 0], form: 0.1 },
};
/** 原本的純黑：[中間, 邊緣]。大片的換成深紫、深橄欖；細線留得比較深，頭髮最深處留一點近黑 */
const INK = { skin: [[126, 70, 92], [158, 100, 114]], hair: [[38, 38, 20], [92, 96, 48]], velvet: [[44, 18, 68], [66, 30, 96]], taffeta: [[84, 52, 122], [108, 72, 150]], white: [[122, 104, 158], [164, 150, 194]], leather: [[50, 26, 46], [72, 42, 64]], patent: [[34, 14, 54], [54, 24, 80]], metal: [[54, 48, 68], [82, 74, 96]], iron: [[42, 36, 52], [64, 58, 76]], cord: [[96, 12, 44], [130, 22, 58]], rubber: [[28, 20, 34], [44, 34, 50]], flat: [[40, 18, 28], [40, 18, 28]] };
const LINE = { skin: [132, 68, 70], hair: [78, 74, 34], velvet: [42, 17, 66], taffeta: [68, 38, 102], white: [116, 100, 150], leather: [46, 24, 42], patent: [30, 12, 48], metal: [52, 46, 64], iron: [44, 38, 54], cord: [100, 16, 46], rubber: [28, 18, 34], flat: [64, 32, 42] };
/** 臉上的線：眼皮摺線、眉、嘴、鼻 */
const FACE = { lash: [38, 17, 27], crease: [176, 108, 98], brow: [104, 98, 44], browHi: [152, 156, 78], lip: [146, 64, 68], nose: [212, 146, 130] };
const HEAD0 = new THREE.Vector3(0, GROUND - 236, 0); // 兩眼中點：頭部座標的原點
/** 全部材質共用：頭的位置與方向（腮紅、高光圈跟著頭走）、場景的光色 */
export const G = { uLight: U.uLight, uBack: U.uBack, uFill: U.uFill, uHC: { value: HEAD0.clone() }, uHR: { value: new THREE.Matrix3() }, uKey: { value: new THREE.Vector3(1, 1, 1) }, uAmb: { value: new THREE.Vector3(1, 1, 1) },
  uRA: { value: new THREE.Vector3(0.78, 0.3, -0.55).normalize() }, uRB: { value: new THREE.Vector3(-0.8, 0.25, -0.55).normalize() }, uRAC: { value: V3([92, 62, 44]) }, uRBC: { value: V3([34, 36, 66]) }, kRing: { value: 1 }, kBlush: { value: 1 }, kRim: { value: 1 } };
const VERT = `attribute float aBias; varying vec3 vN,vP; varying float vA,vY; varying vec2 vUv;
void main(){ vY=position.y; vP=position; vN=normalize(mat3(modelMatrix)*normal); vA=aBias; vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const HEADER = `precision highp float; uniform vec3 uHi,uB,uS,uD,uB2,uS2,uT3,uLight,uHC,uKey,uAmb,uRA,uRB,uRAC,uRBC; uniform mat3 uHR; uniform vec2 uT,uR; uniform float uBk,uFill,uSoft,uForm,uLK,uAlpha,uSeed,kRing,kBlush,kRim; varying vec3 vN,vP; varying float vA,vY; varying vec2 vUv; ${LAMB}
float hash(float x){ return fract(sin(x*12.9898+4.1)*43758.5453); }`;
/** 頭髮的高光圈：每一大束一片，k 橫向 -1～1，y 離圈中心多遠（向上為正），seed 第幾束；上緣是平順的弧，下緣幾道長短不一的尖。回傳 0～1 */
const RING = `float shine(float k,float y,float seed,float n){ float a=1.-pow(min(1.,abs(k)/.88),3.), x=k*n+seed*3.7, i=floor(x), t=1.-abs(fract(x)-.5)*2.; float up=(3.4+1.3*sin(x*1.3+seed))*a, dn=(1.2+(3.+11.*hash(i+seed*5.))*t)*a; return smoothstep(0.,1.1,up-y)*smoothstep(0.,1.1,dn+y)*step(.01,a); }`;
const BLUSH = `{ vec3 p=uHR*(vP-uHC); float f=step(18.,p.z), k=exp(-(pow((abs(p.x)-40.)/13.5,2.)+pow((p.y+24.5)/6.2,2.)))*f, no=exp(-(pow(p.x/7.,2.)+pow((p.y+24.)/6.,2.)))*step(60.,p.z); c=mix(c,vec3(.985,.62,.58),(k*.38+no*.14)*kBlush);
  c*=mix(vec3(1.),vec3(.985,.925,.905),clamp(smoothstep(-52.,-100.,p.y)*.7+smoothstep(.50,.98,abs((uHR*n).x))*.8,0.,1.)); }`;
const FRAG = `${HEADER} ${RING}
void main(){ vec3 n=normalize(vN); float g=smoothstep(uR.x,uR.y,vY), l=lamb(n,uLight,uBk), d, e; vec3 b=mix(uB,uB2,g), s=mix(uS,uS2,g);
#ifdef STILL
  d=vA+uLK*(l-.42)+uFill; e=d;
#else
  d=l+vA+uFill; e=lamb(n,uLight,0.)+vA+uFill;
#endif
  float lit=smoothstep(uT.x-uSoft,uT.x+uSoft,d), dk=smoothstep(uT.y-uSoft,uT.y+uSoft,e), f=dot(n,uLight)*.5+.5; vec3 c=mix(s,b,lit)+uT3*(lit*(1.-lit)*4.); c=mix(uD,c,dk); c*=mix(1.-uForm,1.+uForm*.35,f);
  vec3 H=normalize(uLight+vec3(0.,.12,.9)); float h=dot(n,H);
#if defined(BLADE)
  { vec2 q=vUv*100.; float f=fract((q.y+q.x*.8)/118.+.18); c*=mix(.93,1.05,smoothstep(40.,230.,q.y)); c=mix(c,uHi,.75*smoothstep(.0,.02,f)*smoothstep(.26,.10,f)); c=mix(c,vec3(.80,.86,.98),.16*smoothstep(.45,.95,f)); } // 刀身：一道斜的亮光，往天空的顏色過渡
#elif defined(WET)
  { c=mix(c,uHi,smoothstep(.94,.99,h)*.55*dk); c+=uB*.30*smoothstep(.35,.95,-n.y+.4*n.x); } // 濕的、亮的東西
#elif defined(HAIR)
  { float k=0.; 
#if HAIR==1
    vec3 p=uHR*(vP-uHC); k=vUv.x<.64?shine(-cos(vUv.x/.64*3.14159),p.y-(79.-.0022*p.x*p.x),uSeed,2.6)*smoothstep(.0,.35,p.z/60.):0.; c=mix(c,s,smoothstep(92.,112.,p.y)*.45); // 瀏海：繞著額頭一圈；髮帶底下暗一點
#elif HAIR==2
    k=vUv.x<.5?shine(cos(vUv.x*6.28318),(vUv.y-.77+.03*sin(uSeed*2.))*210.,uSeed,3.2)*smoothstep(.0,.45,h):0.; // 馬尾：每一大束在鼓得最高的地方
#elif HAIR==3
    vec3 p=uHR*(vP-uHC); p.x=abs(p.x); vec3 q=p-vec3(97.,88.,-22.); float r=length(q), a=q.y/r, t=1.-pow(clamp(abs(a+.16)/.66,0.,1.),2.); k=smoothstep(0.,4.6,8.6*t-abs(r-58.+3.*a))*step(p.z,10.)*.7*(.86+.14*sin(a*46.)); // 後腦：頭髮拉緊往髮圈走，光澤是以髮圈為圓心的一道軟弧，兩頭收尖（不要尖齒，會碎成一串）
#endif
    c=mix(c,uHi,k*kRing*.94*mix(.45,1.,lit)*dk); c=mix(c,uHi,.22*smoothstep(.55,1.,h)*lit); }
#elif defined(IRON)
  c=mix(c,uHi,smoothstep(.62,1.,h)*.42*dk); c+=uB*.16*smoothstep(.35,.9,-n.y);
#elif defined(METAL)
  c=mix(c,uHi,smoothstep(.93,.965,h)*.95*dk); c+=uB*.16*smoothstep(.35,.9,-n.y);
#elif defined(PATENT)
  c=mix(c,uHi,(smoothstep(.925,.96,h)*.75+smoothstep(.62,.95,h)*.18)*dk); c+=uB*.22*smoothstep(.55,.95,n.x*.8-n.z*.3);
#elif defined(LEATHER)
  c=mix(c,uHi,smoothstep(.80,1.,h)*.38*dk);
#elif defined(VELVET)
  c=mix(c,uHi,smoothstep(.45,1.,dot(n,vec3(-.28,.90,.33)))*.40*lit*dk);
#else
  c=mix(c,uHi,smoothstep(.5,1.,h)*.35*lit);
#endif
#ifdef BLUSH
  ${BLUSH}
#endif
  c*=mix(uAmb,uKey,lit*dk); c+=mix(vec3(.35),c,.65)*(uRAC*smoothstep(.30,.85,dot(n,uRA))+uRBC*smoothstep(.30,.85,dot(n,uRB)))*uAlpha*kRim*mix(.45,1.,dk);
  gl_FragColor=vec4(c,1.); }`;
/** 純黑影、布的暗部、膚影：單色，邊緣可以淡出 */
const FLAT = `${HEADER}
void main(){ float a=uAlpha, k=1.;
#ifdef FADE
  k=smoothstep(0.,FADE,vUv.x)*smoothstep(1.,1.-FADE,vUv.x); a*=k*smoothstep(0.,FADEV,vUv.y);
#ifndef DEEP
  a*=smoothstep(1.,1.-FADEV,vUv.y);
#endif
#endif
  vec3 c=mix(uB2,uB,k);
#ifdef TALL
  c=mix(uB,uB2,smoothstep(uR.x,uR.y,vY));
#endif
#ifdef FADEB
  a*=smoothstep(uR.x,uR.y,-vUv.y);
#endif
#ifdef LASH
  { vec3 p=uHR*(vP-uHC); c=mix(c,vec3(.45,.20,.22),smoothstep(38.,68.,abs(p.x))*.55); }
#endif
  gl_FragColor=vec4(c*mix(uAmb,uKey,.5),a); }`;
/** 眼睛：虹膜座標 q（半寬、半高＝1，向下為正）。上面深、下面透亮，外圈一道軟的深邊，下緣一彎反光，左上一點柔光 */
const EYE = `${HEADER}
void main(){ vec2 q=vec2(vUv.x*100./132.,-vUv.y*100./146.); float r=length(q), y=q.y; vec3 hl=vec3(1.);
#ifdef PUPIL
  vec3 c=mix(vec3(.13,.045,.055),vec3(.34,.14,.07),smoothstep(-.1,.42,y));
#else
  vec3 c=mix(vec3(.22,.095,.075),vec3(.64,.33,.105),smoothstep(-.70,.02,y)); c=mix(c,vec3(.95,.67,.31),smoothstep(-.05,.78,y));
  float a=atan(q.y,q.x), fb=sin(a*29.+sin(a*7.)*2.1)*sin(a*47.+1.3); c*=1.+.10*fb*smoothstep(.30,.62,r);
  c=mix(c,c*vec3(.62,.50,.46),smoothstep(.58,.34,length(q*vec2(1.12,.86)+vec2(0.,.03)))); // 瞳孔外的暗圈
  c=mix(c,vec3(1.,.86,.55),.62*(1.-smoothstep(.55,1.05,length((q-vec2(0.,.60))/vec2(.50,.27)))));
  c=mix(c,vec3(1.,.93,.74),.70*smoothstep(.70,.80,length(q-vec2(0.,-.18)))*(1.-smoothstep(.80,.87,r))*smoothstep(.25,.6,y)); // 下緣一彎反光
  c=mix(c,vec3(.21,.085,.075),smoothstep(.80,.96,r+.05*smoothstep(.2,-.6,y))); 
#endif
  c*=mix(vec3(.50,.44,.52),vec3(1.),smoothstep(-.62,-.24,y));
  c=mix(c,hl,1.-smoothstep(.82,1.,length((q-vec2(-.36,-.27))*mat2(.94,-.34,.34,.94)/vec2(.235,.175)))); c=mix(c,hl,.35*(1.-smoothstep(.2,1.,length((q-vec2(.34,.44))/vec2(.17,.12)))));
  gl_FragColor=vec4(c,1.); }`;

const cache = new Map(), Z = () => new THREE.Vector3(), NONE = new THREE.MeshBasicMaterial({ visible: false }); // NONE：柔和上色用不到的零件（虹膜的分層等），不畫
/** 同樣設定的材質只做一份 */
function make(o) {
  const id = JSON.stringify(o); if (cache.has(id)) return cache.get(id);
  const v = (c) => ({ value: c ? V3(c) : Z() }), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: o.def ?? {}, vertexShader: VERT, fragmentShader: o.frag === 'eye' ? EYE : o.frag === 'flat' ? FLAT : FRAG,
    uniforms: { ...G, uHi: v(o.hi), uB: v(o.b), uS: v(o.s), uD: v(o.d), uB2: v(o.b2 ?? o.b), uS2: v(o.s2 ?? o.s), uT3: v(o.t), uT: { value: new THREE.Vector2(...(o.th ?? [0, -3])) }, uR: { value: new THREE.Vector2(...(o.row ?? [0, 1])) }, uBk: { value: o.bk ?? 1 }, uSoft: { value: o.soft ?? 0.1 }, uForm: { value: o.form ?? 0 }, uLK: { value: o.lk ?? 0 }, uAlpha: { value: o.a ?? 1 }, uSeed: { value: o.seed ?? 0 } } });
  if (o.off) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: o.off[0], polygonOffsetUnits: o.off[1] });
  if (o.def?.FADE || o.def?.FADEB || (o.a ?? 1) < 1 && o.frag === 'flat') Object.assign(m, { transparent: true, depthWrite: false });
  cache.set(id, m); return m;
}
const lines = new Map();
/** 描邊換成跟著質料走的深色；粗細與遠近的規則照原本的材質 */
const lineOf = (src, kind) => { const c = LINE[kind] ?? LINE.flat, id = src.uuid + kind; if (!lines.has(id)) lines.set(id, new THREE.ShaderMaterial({ side: src.side, polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor, polygonOffsetUnits: src.polygonOffsetUnits, uniforms: { ...src.uniforms, uC: { value: V3(c) } }, vertexShader: src.vertexShader, fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,1.); }' })); return lines.get(id); };
/** 這一片的 uv 是不是剛好鋪滿 0～1（黑影片是，貼紙和一般衣料不是） */
export const full = (g) => { const a = g.attributes.uv; if (!a) return false; let lo = 9, hi = -9; for (let i = 0; i < a.count; i += Math.max(1, a.count >> 6)) { lo = Math.min(lo, a.getX(i), a.getY(i)); hi = Math.max(hi, a.getX(i), a.getY(i)); } return lo > -0.001 && hi < 1.001 && hi - lo > 0.9; };
/** 貼在衣服上的大片圖形（uv 是攤平的座標 ÷ 100）：上緣、下緣在哪裡；太矮的不算 */
export const tall = (g) => { const a = g.attributes.uv; if (!a) return null; let lo = 1e9, hi = -1e9; for (let i = 0; i < a.count; i++) { const v = -a.getY(i); lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo > 0.2 && hi - lo < 1 ? [lo, hi] : null; };
const scale = (c, orig, ref) => c.map((v, i) => Math.min(255, Math.round(v * (orig[i] / ref[i]))));

/** 全部要換材質的零件：身體、衣服，和已經拿出來的配件 */
export const parts = (root) => [...root.children, ...(root.userData.props ?? [])];
/** 配件的顏色：直接用它自己的（影子加一點紫、反光往白靠），質感照 kind */
const own = (K, B, Sh, D, hi) => ({ ...K, hi: hi ?? B.map((v) => Math.round(v + (255 - v) * 0.62)), b: B.map((v) => Math.min(255, Math.round(v * 1.05 + 3))), s: Sh.map((v, i) => Math.min(255, Math.round(v * 1.04 + [4, 0, 10][i]))), d: D.map((v, i) => Math.round(v * 0.45 + Sh[i] * 0.42)), ref: [B, Sh] });
/** 換成柔和上色。回傳 { list, swap(on), adopt(ms, on) } */
export function dressSoft(root) {
  const list = [], seen = new Set(); let host = 'skin', locks = 0;
  const one = (m) => {
    if (!m.isMesh || seen.has(m)) return null; seen.add(m);
    const pr = m.userData.prop; if (pr?.role === 'keep') return null;
    const src = m.material, u = src.uniforms ?? {}, look = classify(m, host), ck = key(u.uB?.value), cs = key(u.uS?.value), n = m.name; let { kind, role } = look;
    if (!pr && role === 'base' && !['metal', 'flat', 'eye', 'glow', 'iron'].includes(kind) && n !== 'earstrap' && n !== 'body' && ck !== '188,180,206') host = kind;
    if (n === 'lacing' && kind === 'white') host = 'velvet';
    const num = (k) => k.split(',').map(Number), off = src.polygonOffset ? [src.polygonOffsetFactor, src.polygonOffsetUnits] : undefined, P = pr && cs ? own(PAL[kind], num(ck), num(cs), num(key(u.uD.value)), pr.hi) : PAL[kind], ln = m.children.find((q) => q.name.endsWith('_line'));
    let mat, hide = false;
    if (role === 'hide') { // 精緻渲染不要、但平常畫法的陰影：這裡換成軟一點的顏色
      if (n === 'clothshadow' || n === 'body') mat = make({ frag: 'flat', b: PAL.skin.s, off }); else if (m.userData.flatOnly) mat = make({ frag: 'flat', b: INK.hair[0], off }); else if (n === 'gloss') mat = make({ frag: 'flat', b: PAL.patent.hi, off }); else if (ck) mat = make({ frag: 'flat', b: [250, 250, 255], off }); else hide = true;
    } else if (kind === 'eye') { const iris = n === 'iris'; if (ck === '10,7,10') mat = make({ frag: 'eye', def: iris ? {} : { PUPIL: 1 }, off }); else if (!ck || ['161,111,47', '196,146,80', '219,172,98'].includes(ck)) hide = true; else mat = make({ frag: 'flat', b: num(ck), off }); }
    else if (kind === 'glow') mat = make({ frag: 'flat', b: n === 'glint' ? [255, 255, 255] : num(ck).map((v) => Math.min(255, v * 1.25)), off });
    else if (role === 'facial') { const c = n === 'lash' ? FACE.lash : n === 'crease' ? FACE.crease : n === 'brow' ? (ck === '126,130,58' ? FACE.browHi : FACE.brow) : n === 'nose' ? FACE.nose : FACE.lip; mat = ck ? make({ frag: 'flat', b: c, off, def: n === 'lash' ? { LASH: 1 } : undefined }) : lineOf(src, 'flat'); }
    else if (kind === 'flat') { const c = n === 'eyewhite' ? [253, 251, 254] : n === 'eyeshade' ? [214, 204, 230] : n === 'teeth' ? [255, 252, 250] : ck ? num(ck) : null; mat = c ? make({ frag: 'flat', b: c, off }) : src; }
    else if (!ck) mat = src; // 沒有顏色的特殊材質：維持原樣
    else if (pr && role === 'ink') { const c = num(ck); mat = make({ frag: 'flat', b: Math.max(...c) < 45 ? INK[kind][0] : c, off }); }
    else if (role === 'ink' || role === 'stitch') { const [a, b] = ['cloth', 'collar'].includes(n) ? INK.velvet : INK[kind] ?? INK.flat, len = spans(m.geometry), lo = Math.min(...len), hi = Math.max(...len), fade = ['fold', 'ink', 'part', 'shock'].includes(n) && lo > 1.8 && hi < 400 && !['patent', 'rubber', 'metal'].includes(kind) && full(m.geometry), thin = lo < 2.4 && hi > 14, big = lo > 16 && kind !== 'hair', def = {};
      const patch = n === 'fold' && !fade && kind === 'velvet' && tall(m.geometry); if (patch) def.FADEB = 1; // 泡泡袖下半的大片墨影：上緣淡進來，不留硬邊
      if (fade) Object.assign(def, { FADE: big ? '.34' : '.26', FADEV: big ? '.30' : '.06' }); if (fade && (m.userData.root || m.userData.deep)) def.DEEP = 1;
      if (n === 'tail') mat = make({ frag: 'flat', b: INK.hair[1], b2: INK.hair[0], row: [GROUND - 330, GROUND - 190], def: { TALL: 1 }, off }); // 髮片深處：根部最深，往下漸淺
      else if (n === 'body') mat = make({ frag: 'flat', b: INK.skin[1], b2: INK.skin[0], row: [GROUND - 372, GROUND - 338], def: { TALL: 1 }, off }); // 下巴底下
      else { const wide = fade && big ? Math.min(1, (lo - 16) / 26) : 0, tint = (c, k) => c.map((v, i) => Math.round(v + (P.s[i] - v) * k * wide)); // 面積愈大的黑影愈淡，不然像一塊污漬
        mat = make({ frag: 'flat', row: patch ? [patch[0], patch[0] + 0.62 * (patch[1] - patch[0])] : undefined, b: role === 'stitch' ? LINE[kind] : thin && !patch ? a.map((v) => Math.round(v * 0.72)) : tint(a, 0.62), b2: tint(b, 0.8), def, a: fade ? 0.94 - 0.12 * wide : 1, off }); } }
    else if (role === 'shade') { const len = spans(m.geometry), fade = ['fold', 'ink', 'part', 'shock'].includes(n) && Math.min(...len) > 2 && full(m.geometry), c = kind === 'skin' ? (ck === '252,232,220' ? [255, 238, 232] : ck === '214,178,156' ? [238, 190, 182] : PAL.skin.s) : kind === 'hair' ? [176, 178, 94] : P.s;
      if (n === 'tail') mat = make({ frag: 'flat', b: [142, 148, 74], b2: [112, 116, 56], row: [GROUND - 330, GROUND - 200], def: { TALL: 1 }, off }); else mat = make({ frag: 'flat', b: c, def: fade ? { FADE: '.4', FADEV: '.08' } : {}, a: fade ? 0.92 : 1, off }); }
    else { const still = u.uLight && u.uLight.value.lengthSq() < 0.25, B = num(ck), Sh = num(cs), [rb, rs] = P.ref, g = u.uG && key(u.uG.value) !== ck, D = num(key(u.uD.value)), def = {};
      const o = { hi: P.hi, b: scale(P.b, B, rb), s: scale(P.s, Sh, rs), d: P.d.map((v, i) => Math.max(v, D[i])), t: P.t, soft: P.soft, form: P.form, th: [u.uT.value.x, u.uT.value.y], bk: u.uBk?.value, a: { skin: 0.35, white: 0.4, hair: 0.28, metal: 0.8, iron: 0.8 }[kind] ?? 0.7, def, off };
      if (g) { o.b2 = scale(P.b, num(key(u.uG.value)), rb); o.s2 = scale(P.s, num(key(u.uGs.value)), rs); o.row = [u.uR.value.x, u.uR.value.y]; }
      if (still) { def.STILL = 1; o.lk = n === 'tail' ? 0.62 : 0.26; }
      if (pr?.def) def[pr.def] = 1;
      if (kind === 'hair') def.HAIR = n === 'bang' ? 1 : n === 'tail' && grid(m) > 100 ? 2 : n === 'hair_cap' ? 3 : 0, def.HAIR && (o.seed = ++locks % 23);
      else if (kind === 'iron') def.IRON = 1; else if (kind === 'metal') def.METAL = 1; else if (kind === 'patent') def.PATENT = 1; else if (kind === 'leather') def.LEATHER = 1; else if (kind === 'velvet' || kind === 'taffeta') def.VELVET = 1;
      if (kind === 'skin' && n === 'head') { def.BLUSH = 1; o.a = 0; }
      mat = make(o); }
    const it = { m, old: src, mat, hide, ln, lold: ln?.material, lnew: ln && lineOf(ln.material, kind) }; list.push(it); return it;
  };
  const put = (q, on) => { q.m.material = on ? (q.hide ? NONE : q.mat) : q.old; if (q.ln) q.ln.material = on ? (q.hide ? NONE : q.lnew) : q.lold; };
  for (const m of parts(root)) one(m);
  return { list, swap(on) { for (const q of list) put(q, on); }, adopt(ms, on) { for (const m of ms) { const q = one(m); if (q && on) put(q, true); } } };
}
/** 髮片沿長度切幾列：主髮片 144 列、短的尖髮 80 列 */
export const grid = (m) => { const u = m.geometry.attributes.uv.array; let W = 1; while (W * 2 + 1 < u.length && u[W * 2 + 1] === u[1]) W++; return u.length / 2 / W; };
