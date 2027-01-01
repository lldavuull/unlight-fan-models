// 聖杯：參照《UNLIGHT》事件卡「聖杯（PURIFY）」造型以純程式幾何製作——
// 寬口深腹哥德式聖杯、細頸與下頸凸環（knop）、寬圓底座，杯內盛發光淨化聖水，背後放射 24 道純白聖光尖芒。
// 座標：原點＝杯頸握持中心（凸環正上方，供手掌緊握），+y 向上；底座 -52、杯腹 +18～+94。
import { THREE, surf, pchip } from '../lib.js';
import { Y, paint, keep, assemble } from './kit.js';

export const GRAIL = { grip: 0, bottom: -52, top: 94, r: 48 };
const PI = Math.PI, TAU = PI * 2, V3 = THREE.Vector3;

const S = {
  // 呼應遊戲聖杯卡鮮明剪影：深玄曜銀黑金材質，邊緣與杯口帶俐落銀白金屬高光
  body: paint('metal', [42, 38, 52], [18, 15, 24], [8, 6, 12], { t1: 0.14, t2: -0.45, hi: [196, 198, 220] }),
  trim: paint('metal', [216, 218, 232], [136, 134, 156], [36, 30, 48], { t1: 0.24, t2: -0.34, hi: [255, 255, 255] }),
};

/** 時間（秒）、淨化發光強度（0 平常～1 出招淨化） */
export const GRAIL_U = { uT: { value: 0 }, uG: { value: 0 } };

const lathe = (rows, mat, o = {}) => surf({
  name: o.name ?? 'part', closed: true, line: o.line ?? 1.25, nu: o.nu ?? 40, nv: o.nv ?? rows.length * 4, cap0: o.cap0 ?? 1, cap1: o.cap1 ?? 1, mat,
  S: (() => {
    const i = rows.map((_, k) => k), r = pchip(i, rows.map((q) => q[0])), y = pchip(i, rows.map((q) => q[1])), n = rows.length - 1;
    return (u, v) => [r(v * n) * Math.sin(u * TAU), Y(y(v * n)), r(v * n) * Math.cos(u * TAU)];
  })(),
});

/** 杯內淨化聖水：亮白淡金微漾水面 */
const POOL = () => keep(new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: GRAIL_U,
  vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uT,uG; varying vec3 vP;
  void main(){ float r=length(vP.xz)/43., ring=.5+.5*sin(r*16.-uT*3.2);
    vec3 c=mix(vec3(.96,.98,1.),vec3(.78,.91,1.),r*.55)+vec3(.12,.10,.06)*ring;
    gl_FragColor=vec4(c*(1.05+.30*uG),1.); }`,
}));

/** 聖杯卡經典 24 道純白放射聖光（置於杯身稍後方，永遠朝鏡頭襯出聖杯剪影） */
function rays() {
  const g = new THREE.PlaneGeometry(2, 2);
  const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...GRAIL_U, uAt: { value: new V3(0, 32, 0) } },
    vertexShader: `uniform vec3 uAt; uniform float uG; varying vec2 vQ;
      void main(){ vQ=position.xy; vec4 c=modelViewMatrix*vec4(uAt,1.); float k=length(modelViewMatrix[0].xyz);
        float s=(108.+28.*uG)*k; c.xy+=position.xy*s; c.z-=42.*k; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform float uT,uG; varying vec2 vQ;
      void main(){ float r=length(vQ); if(r>1.) discard;
        float a=atan(vQ.y,vQ.x), n=24.;
        float ph=a*n+uT*.55, spike=pow(.5+.5*cos(ph),3.2);
        float len=mix(.62,.98,spike)*(.94+.06*sin(a*6.-uT*1.6));
        float ray=smoothstep(len,len-.16,r)*smoothstep(.16,.38,r);
        float core=exp(-r*r*7.5);
        float alpha=clamp(core*(.76+.22*uG)+ray*(.72+.26*uG)*(1.-r*.35),0.,1.)*smoothstep(1.,.86,r);
        vec3 col=mix(vec3(.92,.96,1.),vec3(1.,1.,1.),clamp(core+spike*.5,0.,1.));
        gl_FragColor=vec4(col,alpha*(.82+.18*uG)); }`,
  })));
  m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.frustumCulled = false; m.renderOrder = 2; m.userData.noFall = true;
  return m;
}

function build() {
  // 1. 聖杯主體一體車削（寬底座 → 細頸 → 下頸凸環 knop → 上頸 → 圓弧杯腹 → 直壁寬杯口 → 內壁）
  lathe([
    [39.0, -52.0], [40.0, -49.2], [38.2, -46.8], [30.0, -44.2], [17.0, -41.0], [9.0, -37.2],
    [7.2, -33.0], [7.2, -26.5],
    // 標誌性下頸凸環（knop）
    [12.8, -23.2], [14.8, -20.2], [13.0, -17.2], [7.6, -14.6],
    // 手握細頸段（y = -14..+14）
    [7.3, -8.0], [7.8, 4.0], [10.8, 12.5], [14.6, 16.5],
    // 寬口深腹杯身（對齊 PURIFY 卡 U 形杯廓）
    [24.5, 22.0], [36.5, 31.5], [44.2, 45.0], [47.2, 60.0], [47.8, 76.0], [48.2, 91.5],
    // 杯口微折唇緣與內壁凹槽
    [49.8, 93.8], [46.4, 94.4], [43.8, 92.0], [43.2, 76.0], [40.0, 56.0], [28.0, 35.0], [4.0, 22.0],
  ], S.body, { nu: 44, nv: 112, line: 1.35, cap0: 1, cap1: 0 });

  // 2. 底座外緣、凸環腰帶與杯口微銀飾環（強化 3D 立體辨識度）
  lathe([[39.2, -49.8], [40.6, -48.6], [39.2, -47.4]], S.trim, { nu: 36, nv: 10, line: 0.7 });
  lathe([[14.4, -21.4], [15.6, -20.2], [14.4, -19.0]], S.trim, { nu: 32, nv: 10, line: 0.7 });
  lathe([[48.2, 91.4], [50.2, 93.2], [48.6, 94.6]], S.trim, { nu: 40, nv: 10, line: 0.7 });

  // 3. 杯內淨化聖水面（y = +81）
  surf({
    name: 'vial', closed: true, line: 0, nu: 32, nv: 8, mat: POOL(),
    S: (u, v) => { const r = v * 43.4, a = u * TAU; return [r * Math.sin(a), Y(81), r * Math.cos(a)]; },
  });
}

/** 聖杯。glow(k)：0 平常、1 淨化發光；tick(dt)：放射光與水面微動 */
export function holyGrail() {
  const G = assemble(build, 'holygrail');
  G.add(rays());
  return { G, glow: (k) => (GRAIL_U.uG.value = k), tick: (dt) => (GRAIL_U.uT.value += dt) };
}
