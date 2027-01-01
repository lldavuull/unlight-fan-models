// 畫面：先畫深度（輪廓光與縫隙陰影要用），再畫人，停住不動時一張張疊起來讓它愈來愈細，最後加柔光和調色。
import { THREE } from '../lib.js';
import { quad, VS } from './tiles.js';
import { drawDepth, depthRT } from './bake.js';
import { G } from './fine.js';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const LOOK = { bloom: { value: 0.16 }, expo: { value: 1 }, sat: { value: 1.06 }, con: { value: 0.18 }, vig: { value: 0.32 }, lift: { value: new THREE.Vector3(0.006, 0.003, 0.012) } };
const TONE = `vec3 shoulder(vec3 x){ const float a=.62; return mix(x, a+(1.-a)*(1.-exp(-(x-a)/(1.-a))), step(a,x)); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); }`;
export class Film {
  constructor(R, scene, cast) { this.R = R; this.scene = scene; this.cast = cast; this.w = this.h = 0; this.n = 0;
    const M = (f, u, o = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: VS, fragmentShader: f, ...o });
    this.mAdd = M('uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ vec3 c=texture(t,vUv).rgb; c=min(c,vec3(24.)); if(any(isnan(c))) c=vec3(0.); gl_FragColor=vec4(c,k); }', { t: { value: null }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mDown = M('uniform sampler2D t; uniform float first; varying vec2 vUv; void main(){ vec2 e=1./vec2(textureSize(t,0)); vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; vec3 c=texture(t,vUv+vec2(x,y)*e*1.5).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.72,1.5,l); c/=1.+.35*l; } s+=c*w; } gl_FragColor=vec4(s,1.); }', { t: { value: null }, first: { value: 0 } });
    this.mUp = M('uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ vec2 e=1./vec2(textureSize(t,0)); vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture(t,vUv+vec2(x,y)*e).rgb*((x==0?2.:1.)*(y==0?2.:1.)/16.); gl_FragColor=vec4(s*k,1.); }', { t: { value: null }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.mOut = M(`uniform sampler2D t,b; uniform float bloom,expo,sat,con,vig; uniform vec3 lift; varying vec2 vUv; ${TONE}
      void main(){ vec3 c=texture(t,vUv).rgb*expo+texture(b,vUv).rgb*bloom; vec2 q=vUv-.5; c*=1.-vig*smoothstep(.12,.62,dot(q,q)*1.6); c=shoulder(c); c=srgb(c); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),con)+lift*(1.-c); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); gl_FragColor=vec4(c+(n-.5)/255.,1.); }`, { t: { value: null }, b: { value: null }, ...LOOK });
  }
  size(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; for (const k of ['rt', 'acc', 'dep']) this[k]?.dispose(); this.mips?.forEach((m) => m.dispose()); const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, samples: 4 }); this.acc = new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.FloatType, depthBuffer: false }); this.dep = depthRT(w, h);
    this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); } this.n = 0; }
  /** 多疊一張；target：畫到哪裡（null＝螢幕） */
  frame(cam, target = null) {
    const { R, w, h, n } = this, j = [halton(n + 1, 2) - 0.5, halton(n + 1, 3) - 0.5];
    if (cam.setViewOffset) cam.setViewOffset(w, h, n ? j[0] : 0, n ? j[1] : 0, w, h);
    cam.updateMatrixWorld(true);
    drawDepth(R, this.cast, cam, this.dep); G.uDep.value = this.dep.depthTexture; G.uRes.value.set(w, h); G.uNF.value.set(cam.near, cam.far, cam.isOrthographicCamera ? 1 : 0); G.uCam.value.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(G.uFwd.value); G.uSeed.value = n;
    R.setRenderTarget(this.rt); R.setClearColor(0, 1); R.clear(); R.render(this.scene, cam); this.mAdd.uniforms.t.value = this.rt.texture; this.mAdd.uniforms.k.value = 1 / (n + 1); const ac = R.autoClear; R.autoClear = false; quad(R, this.mAdd, this.acc); this.n++;
    if (cam.clearViewOffset) cam.clearViewOffset();
    // 柔光：只取很亮的地方往外暈開
    let src = this.acc.texture; this.mips.forEach((m, i) => { this.mDown.uniforms.t.value = src; this.mDown.uniforms.first.value = i ? 0 : 1; quad(R, this.mDown, m); src = m.texture; });
    for (let i = this.mips.length - 1; i > 0; i--) { this.mUp.uniforms.t.value = this.mips[i].texture; this.mUp.uniforms.k.value = 0.9; quad(R, this.mUp, this.mips[i - 1]); }
    this.mOut.uniforms.t.value = this.acc.texture; this.mOut.uniforms.b.value = this.mips[0].texture; quad(R, this.mOut, target); R.autoClear = ac; R.setRenderTarget(null);
  }
}
