// 聖水：參照《UNLIGHT》事件卡「聖水（HEAL）」造型以純程式幾何製作——
// 細長圓底透明玻璃試管、內裝發光天藍聖水（約七分滿）、深鐵色瓶口套環與頂端小十字塞；解除異常狀態／崩壞用。
// 座標：原點＝管身中心，+y 朝瓶口；圓底 -62、液面 +10、瓶口肩部 +32、十字頂端 +68。
import { THREE, surf, solid, pchip, mix, smooth, GROUND } from '../lib.js';
import { sk, flare } from '../skirtform.js';
import { Y, paint, keep, rimMat, assemble } from './kit.js';

export const VIAL = { grip: 6, top: 68, bottom: -62, r: 12.6, ring: 54 };
const PI = Math.PI, TAU = PI * 2, V3 = THREE.Vector3;

const S = {
  iron: paint('metal', [54, 52, 64], [26, 24, 34], [10, 8, 14], { t1: 0.14, t2: -0.42, hi: [176, 180, 198] }),
  silver: paint('metal', [206, 210, 222], [130, 132, 150], [36, 32, 46], { t1: 0.22, t2: -0.36, hi: [255, 255, 255] }),
};

/** 時間（秒）、發光強度（0 平常～1 正在用） */
export const WATER = { uT: { value: 0 }, uG: { value: 0 } };
const VS = 'varying vec3 vN,vE,vP; varying vec2 vUv; void main(){ vP=position; vUv=uv; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); vE=projectionMatrix[3][3]>.5?vec3(0.,0.,1.):normalize(-m.xyz); gl_Position=projectionMatrix*m; }';
const ordered = (m, n) => { keep(m).userData.order = n; return m; };

/** 透明試管玻璃：正面通透，兩側菲涅耳與長條高光俐落分明 */
const GLASS = () => ordered(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: WATER, vertexShader: VS,
  fragmentShader: `uniform float uG; varying vec3 vN,vE,vP; varying vec2 vUv;
  void main(){ vec3 n=normalize(vN), v=normalize(vE); if(!gl_FrontFacing) discard;
    float f=1.-abs(dot(n,v)), h=dot(n,normalize(vec3(-.52,.38,.76)));
    float streak=smoothstep(.88,.955,h), rim=smoothstep(.45,.92,f);
    vec3 c=mix(vec3(.70,.88,.98),vec3(.96,.99,1.),clamp(rim*.8+streak,0.,1.));
    float a=.09+.46*f*f+streak*.78; gl_FragColor=vec4(c,clamp(a+.08*uG,0.,.92)); }`,
}), 3);

/** 透明體描邊：先寫深度，再畫外擴暗色輪廓線（呼應卡片鮮明黑線） */
const DEPTH = () => ordered(new THREE.ShaderMaterial({ transparent: true, colorWrite: false, vertexShader: VS, fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' }), 1);
const EDGE = () => ordered(Object.assign(rimMat(1.85, [16, 18, 28]), { transparent: true }), 2);

/** 卡片同款鮮明水藍聖水：底部偏湛藍、中上亮天藍，液面帶微光波紋 */
const LIQUID = () => keep(new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: WATER, vertexShader: VS,
  fragmentShader: `uniform float uT,uG; varying vec3 vN,vE,vP; varying vec2 vUv;
  void main(){ vec3 n=normalize(vN), v=normalize(vE); if(!gl_FrontFacing) n=-n;
    float f=abs(dot(n,v)), y=clamp((vP.y+60.)/70.,0.,1.);
    vec3 c=mix(vec3(.02,.52,.96),vec3(.18,.84,1.),pow(y,.75));
    float w=sin(vP.x*.32+vP.y*.14+uT*1.6)*sin(vP.z*.28-vP.y*.18-uT*1.2);
    c+=vec3(.12,.22,.16)*smoothstep(.5,.95,w);
    c=mix(c,vec3(.76,.97,1.),pow(f,3.2)*(.32+.35*uG));
    c=mix(c,vec3(.01,.32,.72),smoothstep(.52,.14,f)*.45);
    if(vUv.y>.975) c=mix(vec3(.56,.93,1.),vec3(.96,1.,1.),.48+.42*sin(vP.x*.35+uT*1.5));
    gl_FragColor=vec4(c*(1.+.26*uG),1.); }`,
}));

/** 面向鏡頭的柔光與閃星 */
const face = (frag, size, at, order) => {
  const g = new THREE.PlaneGeometry(2, 2);
  const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...WATER, uS: { value: size }, uAt: { value: new V3(...at) } },
    vertexShader: `uniform float uS; uniform vec3 uAt; varying vec2 vQ;
      void main(){ vQ=position.xy; vec4 c=modelViewMatrix*vec4(uAt,1.); float k=length(modelViewMatrix[0].xyz); c.xy+=position.xy*uS*k; c.z+=26.*k; gl_Position=projectionMatrix*c; }`,
    fragmentShader: frag,
  })));
  m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.frustumCulled = false; m.renderOrder = order; m.userData.noFall = true;
  return m;
};

const lathe = (rows, mat, o = {}) => surf({
  name: o.name ?? 'part', closed: true, line: o.line ?? 1.1, nu: o.nu ?? 32, nv: o.nv ?? rows.length * 4, cap0: o.cap0 ?? 1, cap1: o.cap1 ?? 1, mat,
  S: (() => {
    const i = rows.map((_, k) => k), r = pchip(i, rows.map((q) => q[0])), y = pchip(i, rows.map((q) => q[1])), n = rows.length - 1;
    return (u, v) => [r(v * n) * Math.sin(u * TAU), Y(y(v * n)), r(v * n) * Math.cos(u * TAU)];
  })(),
});

const T = (x, y, z, q = new THREE.Quaternion(), s = [1, 1, 1]) => new THREE.Matrix4().compose(new V3(x, y, z), q, new V3(...s));

// 圓底細長試管輪廓（外殼與內部液體）
const tubeRows = (r0, yBot, yTop, neck) => {
  const rows = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (PI / 2);
    rows.push([Math.max(0.35, r0 * Math.sin(a)), yBot + r0 * (1 - Math.cos(a))]);
  }
  rows.push([r0, yBot + r0 + 18], [r0, yTop - 10], [r0, yTop]);
  if (neck) rows.push([r0 * 0.96, yTop + 4], [r0 * 0.78, yTop + 9], [r0 * 0.78, yTop + 16]);
  return rows;
};

function build() {
  // 1. 管內鮮明水藍聖水（圓底至液面 y = +10，約占試管七成高度）
  lathe(tubeRows(10.4, -59.8, 10, false), LIQUID(), { name: 'vial', line: 0, nu: 28, nv: 36, cap0: 0, cap1: 1 });
  // 2. 透明玻璃圓底試管外殼（深度、黑描邊、玻璃反光三層）
  const glassProfile = tubeRows(12.6, -62, 24, true);
  for (const m of [DEPTH(), EDGE(), GLASS()]) lathe(glassProfile, m, { name: 'vial', line: 0, nu: 30, nv: 40, cap0: 0, cap1: 0 });
  // 3. 深鐵色瓶口套環、階梯瓶肩與銀飾細圈（對齊事件卡上段）
  lathe([
    [13.4, 21.5], [13.8, 24], [13.4, 27], [11.2, 29.5], [11.0, 36.5],
    [12.4, 38.2], [12.4, 41.5], [10.4, 43.2], [6.0, 44.5], [3.0, 46.5], [2.8, 52],
  ], S.iron, { nv: 46, line: 1.2 });
  lathe([[13.6, 23.6], [14.2, 25.0], [13.6, 26.4]], S.silver, { nv: 10, line: 0.7 });
  lathe([[12.2, 38.8], [12.8, 40.0], [12.2, 41.2]], S.silver, { nv: 10, line: 0.7 });
  // 4. 瓶塞頂端的小十字架（十字雙臂與端點俐落方正，對齊聖水卡頂端）
  const c = new THREE.Shape(), w = 2.1, W = 8.4, y0 = 49.5, y1 = 68, yb = 60.5;
  [[-w, y0], [-w, yb - w], [-W, yb - w], [-W, yb + w], [-w, yb + w], [-w, y1],
    [w, y1], [w, yb + w], [W, yb + w], [W, yb - w], [w, yb - w], [w, y0]]
    .forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
  solid(new THREE.ExtrudeGeometry(c, { depth: 3.4, bevelEnabled: true, bevelSize: 0.55, bevelThickness: 0.65, bevelSegments: 1 }), T(0, 0, -1.7), { mat: S.iron, line: 1.05, name: 'part' });
  // 細銀框點綴十字中心
  solid(new THREE.BoxGeometry(3.2, 3.2, 5.2), T(0, yb, 0), { mat: S.silver, line: 0.6, name: 'part' });
  // 5. 腰間掛環小扣（緊貼瓶口側邊，讓掛腰與手持皆自然）
  solid(new THREE.TorusGeometry(3.6, 0.9, 8, 18), T(14.0, 25.0, 0), { mat: S.silver, line: 0.7, name: 'part', smooth: 1 });
}

// ---------- 腰間斜佩（貼於右前交叉皮帶側）與手持定位 ----------
const HANG = (() => {
  const at = (t, r, o) => { const q = sk.at(t, r, flare(r) + o); return new V3(q[0], GROUND - q[1], q[2]); };
  const a = at(-42, 702, 12), b = at(-48, 804, 34), y = a.clone().sub(b).normalize();
  const n = at(-46, 768, 80).sub(at(-46, 768, 0)); n.addScaledVector(y, -n.dot(y)).normalize();
  return { a, b, n };
})();

/** 掛在皮帶上時放哪裡：瓶口扣環貼著右前皮帶，試管沿裙面自然垂落 */
export function onBelt(bone) {
  const B = ['hips', 'skirtFrontRight1', 'skirtFrontRight2'].map((n) => bone(n));
  const on = (p, w) => { const o = new V3(); B.forEach((m, i) => w[i] && o.addScaledVector(p.clone().applyMatrix4(m), w[i])); return o; };
  const a = on(HANG.a, [0.22, 0.78, 0]), b = on(HANG.b, [0, 0.12, 0.88]);
  const y = a.clone().sub(b).normalize(), z = HANG.n.clone().transformDirection(B[2]);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new V3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.addScaledVector(y, -26));
}

/** 保留相容介面：以指定點斜舉試管 */
export const dangling = (p, yaw = 0) => new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(-0.55)).setPosition(p.x, p.y, p.z);

/** 聖水。glow(k)：0 平常、1 正在用；tick(dt)：水光與閃星 */
export function holyWater() {
  const G = assemble(build, 'holywater');
  G.children.forEach((m) => (m.renderOrder = m.material.userData.order ?? 0));
  const halo = face('uniform float uG,uT; varying vec2 vQ; void main(){ float r=length(vQ); if(r>1.) discard; float a=exp(-r*r*5.2)*(.30+.38*uG)*(1.+.06*sin(uT*2.2))*smoothstep(1.,.65,r); gl_FragColor=vec4(mix(vec3(.12,.72,1.),vec3(.86,.98,1.),exp(-r*r*12.)),a); }', 54, [0, -18, 0], 4);
  const star = (at, size, ph) => face(`uniform float uT,uG; varying vec2 vQ; void main(){ vec2 q=abs(vQ); float k=.55+.45*sin(uT*1.8+${ph.toFixed(2)}); float s=max(0.,1.-length(vQ))*pow(max(0.,1.-min(q.x,q.y)*14.),2.)*k+exp(-dot(vQ,vQ)*56.)*k; if(s<.01) discard; gl_FragColor=vec4(vec3(1.),clamp(s*1.5,0.,1.)); }`, size, at, 5);
  G.add(halo, star([-8, 8, 12], 14, 0.4), star([9, -30, 12], 10, 2.5));
  return { G, glow: (k) => (WATER.uG.value = k), tick: (dt) => (WATER.uT.value += dt) };
}
