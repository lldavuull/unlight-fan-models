// 背景與地面：不搶戲的漸層背景，加上接得住影子的地面。
import { THREE } from '../lib.js';
import { G, C } from './fine.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function stage(scene) {
  const S = { top: { value: V3(0, 0, 0) }, mid: { value: V3(0, 0, 0) }, low: { value: V3(0, 0, 0) }, glow: { value: V3(0, 0, 0) }, flo: { value: V3(0, 0, 0) }, day: { value: 0 } };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...S, uRes: G.uRes }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `uniform vec3 top,mid,low,glow; uniform vec2 uRes; uniform float day; varying vec2 vUv;
    void main(){ vec2 q=(vUv-vec2(.5,.58))*vec2(uRes.x/uRes.y,1.); vec3 c=mix(low,mid,smoothstep(0.,.5,vUv.y)); c=mix(c,top,smoothstep(.45,1.05,vUv.y)); c+=glow*exp(-dot(q,q)*3.6); gl_FragColor=vec4(c,1.); }` })); back.renderOrder = -1e4; back.frustumCulled = false; back.raycast = () => {}; scene.add(back);
  const g = new THREE.PlaneGeometry(3200, 3200, 260, 260).rotateX(-Math.PI / 2).translate(0, -0.4, 0); const uB = { value: -1 };
  const floor = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...S, uSM: G.uSM, uLP: G.uLP, uShS: G.uShS, uLight: G.uLight, uSeed: G.uSeed, uAOT: G.uAOT, uBase: uB, kShad: G.kShad, kAO: G.kAO },
    vertexShader: 'uniform highp sampler2D uAOT; uniform int uBase; varying vec3 vP; varying float vO; void main(){ vP=position; int i=gl_VertexID+uBase; vO=uBase<0?1.:texelFetch(uAOT,ivec2(i%2048,i/2048),0).w; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp sampler2D; uniform sampler2D uSM; uniform mat4 uLP; uniform vec3 uShS,uLight,flo; uniform float uSeed,kShad,kAO,day; varying vec3 vP; varying float vO; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ float r=length(vP.xz*vec2(1.,1.15)), s=0.; vec3 q=(uLP*vec4(vP,1.)).xyz; float a=ign(gl_FragCoord.xy+uSeed*5.588)*6.283; for(int i=0;i<20;i++){ float t=sqrt((float(i)+.5)/20.), b=float(i)*2.39996+a; vec2 u=q.xy+vec2(cos(b),sin(b))*t*uShS.xy*13.; s+=(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?1.:step(q.z-.0006,textureLod(uSM,u,0.).r); } s=mix(1.,s/20.,kShad);
        float o=mix(1.,pow(clamp(vO*1.05,0.,1.),1.5),kAO), f=smoothstep(1500.,250.,r); vec3 c=flo*mix(.30,1.,s)*mix(.22,1.,o); gl_FragColor=vec4(c,f*mix(1.,.92,day)); }` })); floor.renderOrder = -9e3; floor.raycast = () => {}; scene.add(floor);
  const moods = {
    室內: { top: C(22, 16, 30), mid: C(52, 40, 62), low: C(30, 23, 38), glow: C(96, 70, 92, 0.9), flo: C(74, 58, 80), key: [1.06, 1.0, 0.93], sh: [0.74, 0.72, 0.92], sky: [0.98, 0.95, 1.06], gnd: [0.66, 0.55, 0.64], rl: [0.95, 0.62, 0.62], rr: [0.50, 0.86, 1.25], env: 0.85, vig: 0.42, day: 0 },
    白天: { top: C(120, 176, 232), mid: C(206, 226, 244), low: C(226, 226, 232), glow: C(255, 250, 240, 0.35), flo: C(214, 208, 214), key: [1.13, 1.08, 1.0], sh: [0.82, 0.84, 1.02], sky: [1.0, 1.03, 1.1], gnd: [0.88, 0.82, 0.84], rl: [0.9, 0.85, 0.8], rr: [0.7, 0.95, 1.2], env: 1.05, vig: 0.10, day: 1 },
    素底: { top: C(196, 192, 203), mid: C(214, 211, 220), low: C(196, 192, 203), glow: C(120, 118, 124, 0.5), flo: C(190, 186, 198), key: [1.12, 1.05, 0.97], sh: [0.80, 0.79, 0.98], sky: [1.0, 1.0, 1.06], gnd: [0.80, 0.73, 0.79], rl: [0.9, 0.7, 0.7], rr: [0.55, 0.85, 1.15], env: 0.95, vig: 0.12, day: 0.6 },
  };
  return { floor, back, moods, show(on) { back.visible = floor.visible = on; }, mood(k) { const m = moods[k]; if (!m) return; for (const q of ['top', 'mid', 'low', 'glow', 'flo']) S[q].value.copy(m[q]); S.day.value = m.day; G.uKeyC.value.set(...m.key); G.uShC.value.set(...m.sh); G.uSky.value.set(...m.sky); G.uGnd.value.set(...m.gnd); G.uRimL.value.set(...m.rl); G.uRimR.value.set(...m.rr); G.uEnvK.value = m.env; this.look?.(m); }, S };
}
