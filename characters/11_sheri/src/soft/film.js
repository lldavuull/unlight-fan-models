// 畫面：背景層（糊開）→ 後面飄的花瓣 → 人物層 → 前面飄的花瓣 → 柔光與調色。
// 人物有三百多萬個三角形，只有鏡頭或人物有變動時才重畫那一層；停著不動時每一格只重畫花瓣，幾乎不花力氣。
// 會動的配件（飛起來的刀、風、黑犬）另外一層：每格只畫它們，人物不必跟著重畫；先把人物的深度填進來，誰在前面才會對。
// 停下來的頭半秒會把人物再畫十幾次，每次偏不到一個像素，疊起來平均：細線和髮絲比一個像素還細，只畫一次會斷成一點一點。
// 要調整：柔光 glow、四角變暗 vig、飽和 sat、對比 con；背景糊多少改 DOF。
import { THREE } from '../lib.js';
import { quad, VS } from '../fine/tiles.js';
export const LOOK = { glow: { value: 0.24 }, vig: { value: 0.26 }, sat: { value: 1.05 }, con: { value: 0.12 } };
/** 背景糊開幾度（視角）：離主角愈近糊得愈多 */
const DOF = (dist) => Math.min(0.62, Math.max(0.10, 4.8 / dist));
const pass = (f, u, o = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: VS, fragmentShader: f, ...o }), T = (n = 't') => ({ [n]: { value: null } });
const over = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, add = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
const copy = 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture(t,vUv); }', GAUSS = 'vec4 gauss(sampler2D t,vec2 u,vec2 d){ return texture(t,u)*.19648+(texture(t,u+d*1.41176)+texture(t,u-d*1.41176))*.29691+(texture(t,u+d*3.29412)+texture(t,u-d*3.29412))*.09447+(texture(t,u+d*5.17647)+texture(t,u-d*5.17647))*.01038; }'; // 標準差 2 px
const M = {
  avg: pass(copy, T(), { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor }),
  copy: pass(copy, T()), over: pass(copy, T(), over), blur: pass(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv; ${GAUSS} void main(){ gl_FragColor=gauss(t,vUv,d); }`, { ...T(), d: { value: new THREE.Vector2() } }),
  blur2: pass(`uniform sampler2D t; uniform vec2 d,e; varying vec2 vUv; ${GAUSS} void main(){ gl_FragColor=vec4(gauss(t,vUv,d).r,gauss(t,vUv,e).g,0.,1.); }`, { ...T(), d: { value: new THREE.Vector2() }, e: { value: new THREE.Vector2() } }),
  down: pass('uniform sampler2D t; uniform float first; varying vec2 vUv; void main(){ vec2 e=1./vec2(textureSize(t,0)); vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=texture(t,vUv+vec2(x,y)*e*1.5).rgb; if(first>.5) c*=smoothstep(.86,1.06,max(c.r,max(c.g,c.b))); s+=c*((x==0?2.:1.)*(y==0?2.:1.)/16.); } gl_FragColor=vec4(s,1.); }', { ...T(), first: { value: 0 } }),
  up: pass('uniform sampler2D t; varying vec2 vUv; void main(){ vec2 e=1./vec2(textureSize(t,0)); vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture(t,vUv+vec2(x,y)*e).rgb*((x==0?2.:1.)*(y==0?2.:1.)/16.); gl_FragColor=vec4(s*.62,1.); }', T(), add),
  out: pass('uniform sampler2D t,b; uniform float glow,vig,sat,con; varying vec2 vUv; void main(){ vec3 c=texture(t,vUv).rgb; c=1.-(1.-min(c,1.))*(1.-min(texture(b,vUv).rgb*glow,1.)); vec2 q=vUv-.5; float v=smoothstep(.08,.55,dot(q,q)*1.25); c*=mix(vec3(1.),vec3(.80,.78,.90),v*vig*2.4); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),con); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); gl_FragColor=vec4(c+(n-.5)/255.,1.); }', { ...T(), ...T('b'), ...LOOK }),
  deep: new THREE.ShaderMaterial({ depthFunc: THREE.AlwaysDepth, colorWrite: false, uniforms: T(), vertexShader: VS, fragmentShader: 'uniform highp sampler2D t; varying vec2 vUv; void main(){ gl_FragDepth=texture(t,vUv).r; gl_FragColor=vec4(0.); }' }), // 只填深度
  // 人影壓到地上：紅＝貼著地的（鞋），綠＝其餘；光從 uDir 的反方向斜斜地照
  fall: new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uY: { value: 7.4 }, uDir: { value: new THREE.Vector2(0.30, -0.42) } },
    vertexShader: 'uniform float uY; uniform vec2 uDir; varying float vH; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; p.y+=uY; vH=p.y; gl_Position=vec4((p.xz+uDir*p.y)/30.,0.,1.); }', fragmentShader: 'varying float vH; void main(){ gl_FragColor=vH<1.4?vec4(1.,0.,0.,1.):vec4(0.,1.,0.,1.); }' }),
};
const run = (R, m, src, rt, more) => { m.uniforms.t.value = src.texture ?? src; if (more) for (const k in more) m.uniforms[k].value = more[k]; quad(R, m, rt); };
const topCam = new THREE.OrthographicCamera(-40, 40, 40, -40, 0.1, 200); topCam.position.set(0, 60, 0); topCam.up.set(0, 0, -1); topCam.lookAt(0, 0, 0); topCam.updateMatrixWorld(true);
/** 停著時疊幾次；每次偏多少（像素） */
export const CALM = 16; export const LIVE = 1; const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - 0.5; };
const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
/** 地面的影子：姿勢變了才要重算 */
export function castShadow(R, scene, root, store) {
  store.a ??= new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false }); store.b ??= store.a.clone();
  const hid = [...scene.children.filter((c) => c !== root), ...(root.userData.props ?? []).filter((m) => m.userData.prop?.role === 'keep' || m.userData.noFall)].filter((c) => c.visible), bg = scene.background, ac = R.autoClear, ca = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color()); hid.forEach((c) => (c.visible = false)); scene.background = null; scene.overrideMaterial = M.fall; M.fall.uniforms.uY.value = -root.position.y;
  R.setRenderTarget(store.a); R.setClearColor(0, 0); R.clear(); R.render(scene, topCam); scene.overrideMaterial = null; scene.background = bg; hid.forEach((c) => (c.visible = true)); R.autoClear = false;
  const px = 1024 / 60 / 1024, near = (0.10 / 2) * px, far = (0.40 / 2) * px; // 一個單位是 1024/60 px
  for (const k of [1, 2.2]) { run(R, M.blur2, store.a, store.b, { d: new THREE.Vector2(near * k, 0), e: new THREE.Vector2(far * k, 0) }); run(R, M.blur2, store.b, store.a, { d: new THREE.Vector2(0, near * k), e: new THREE.Vector2(0, far * k) }); }
  R.autoClear = ac; R.setClearColor(cc, ca); R.setRenderTarget(null); return store.a.texture;
}
export class Film {
  constructor(R, scene, stage) { this.R = R; this.scene = scene; this.stage = stage; this.w = this.h = this.n = 0; this.moving = []; this.deep = false; } // n：人物層疊了幾次；moving：會動的零件
  size(w, h) { const deep = this.moving.length > 0 || this.deep; if (w === this.w && h === this.h && deep === this.deep) return false; this.free(); this.w = w; this.h = h; this.deep = deep; /* 出現過會動的東西以後才需要留深度 */ const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
    this.n = 0; this.me = new THREE.WebGLRenderTarget(w, h, { samples: Math.min(8, this.R.capabilities.maxSamples), ...(deep ? { depthTexture: new THREE.DepthTexture(w, h) } : {}) }); this.mov = deep ? new THREE.WebGLRenderTarget(w, h, { samples: Math.min(8, this.R.capabilities.maxSamples) }) : null; /* 頭髮飄動、轉動時只畫一次，取樣多一點，細線才不會斷成一點一點 */ this.sum = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: false }); this.all = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: false }); this.bg = new THREE.WebGLRenderTarget(hw, hh, { ...half, samples: 4 }); this.bg2 = new THREE.WebGLRenderTarget(hw, hh, { ...half, depthBuffer: false }); this.bg3 = this.bg2.clone();
    this.mips = []; for (let i = 0, a = hw, b = hh; i < 6; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...half, depthBuffer: false })); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } return true; }
  free() { this.me?.depthTexture?.dispose(); for (const k of ['me', 'mov', 'sum', 'all', 'bg', 'bg2', 'bg3']) this[k]?.dispose(); this.mips?.forEach((m) => m.dispose()); }
  /** 背景層：cam 一定是透視相機；dist：鏡頭離主角多遠 */
  back(cam, dist) { const { R } = this, ac = R.autoClear; R.autoClear = true; R.setRenderTarget(this.bg); R.render(this.stage.back, cam); R.autoClear = false;
    const s = (DOF(dist) / cam.fov) * this.bg2.height / 2 / 1.1456, W = this.bg2.width, H = this.bg2.height; let src = this.bg; for (const k of [0.25, 0.5, 1]) { run(R, M.blur, src, this.bg3, { d: new THREE.Vector2((s * k) / W, 0) }); run(R, M.blur, this.bg3, this.bg2, { d: new THREE.Vector2(0, (s * k) / H) }); src = this.bg2; } R.autoClear = ac; R.setRenderTarget(null); }
  /** 人物層：底是透明的，腳邊的石板地也在這一層。more：鏡頭沒動，偏一點點再畫一次疊上去；plain：沒有場景，連平常的底色一起畫 */
  person(cam, more, plain) { const { R, scene, stage, w, h } = this, n = more ? this.n : 0, bg = scene.background, ac = R.autoClear, ca = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color()); if (n) cam.setViewOffset(w, h, halton(n, 2), halton(n, 3), w, h); const gone = this.moving.filter((m) => m.visible); gone.forEach((m) => (m.visible = false));
    if (!plain) { scene.background = null; stage.near.visible = true; R.setClearColor(0, 0); } R.setRenderTarget(this.me); R.clear(); R.render(scene, cam); if (!plain) { R.setClearColor(cc, ca); stage.near.visible = false; scene.background = bg; } if (n) cam.clearViewOffset(); gone.forEach((m) => (m.visible = true));
    R.autoClear = false; M.avg.blendAlpha = 1 / (n + 1); run(R, n ? M.avg : M.copy, this.me, this.sum); R.autoClear = ac; R.setRenderTarget(null); this.n = n + 1; }
  /** 會動的那一層：每格都畫。零件要在第 LIVE 層（layers） */
  live(cam) { if (!this.moving.length) return; const { R, scene, mov } = this, bg = scene.background, ac = R.autoClear, ca = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color()), mask = cam.layers.mask; scene.background = null; R.autoClear = false; R.setClearColor(0, 0); R.setRenderTarget(mov); R.clear();
    M.deep.uniforms.t.value = this.me.depthTexture; quad(R, M.deep, mov); cam.layers.set(LIVE); R.setRenderTarget(mov); R.render(scene, cam); cam.layers.mask = mask; R.setClearColor(cc, ca); R.autoClear = ac; R.setRenderTarget(null); scene.background = bg; }
  /** 人物層，加上會動的那一層 */
  mixed() { const { R, all } = this; if (!this.moving.length) return this.sum; const ac = R.autoClear; R.autoClear = false; run(R, M.copy, this.sum, all); run(R, M.over, this.mov, all); R.autoClear = ac; return all; }
  /** 沒有場景時：直接貼到螢幕 */
  show() { const { R } = this, ac = R.autoClear; R.autoClear = false; run(R, M.copy, this.sum, null); if (this.moving.length) run(R, M.over, this.mov, null); R.autoClear = ac; }
  /** 疊起來、加柔光；target：畫到哪裡（null＝螢幕）；t：秒 */
  out(cam, dist, t, target = null) { const { R, stage, all, mips } = this, ac = R.autoClear; stage.airU.uT.value = t; stage.airU.uAt.value = dist; R.autoClear = false;
    run(R, M.copy, this.bg2, all); R.setRenderTarget(all); R.render(stage.air[0], cam); run(R, M.over, this.sum, all); if (this.moving.length) run(R, M.over, this.mov, all); R.setRenderTarget(all); R.render(stage.air[1], cam);
    let src = all; mips.forEach((m, i) => { run(R, M.down, src, m, { first: i ? 0 : 1 }); src = m; }); for (let i = mips.length - 1; i > 0; i--) run(R, M.up, mips[i], mips[i - 1]);
    run(R, M.out, all, target, { b: mips[0].texture }); R.autoClear = ac; R.setRenderTarget(null); }
}
