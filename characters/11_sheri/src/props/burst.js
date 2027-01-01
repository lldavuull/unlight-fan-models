// 黑犬從羅布嘴裡出來時的那道光：一條從嘴巴拉到黑犬身上的光帶，和嘴裡的光同一個黃，中間泛白，愈遠愈透明（官方技能圖〈巨大黑犬〉她身前那片半透明的黃）。
// 永遠攤開來面向鏡頭；邊是火舌的鋸齒，形狀在著色器裡算。
import { THREE } from '../lib.js'; import { keep } from './kit.js';
export function beam(n = 40) {
  const P = [], I = []; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) P.push(i / n, s, 0); for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const V = () => ({ value: new THREE.Vector3() }), u = { uT: { value: 0 }, uK: { value: 0 }, uW: { value: 300 }, uA: V(), uB: V(), uC: V() };
  const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `uniform vec3 uA,uB,uC; uniform float uW,uK; varying vec2 vQ; varying float vW;
vec3 at(float t){ return mix(mix(uA,uB,t),mix(uB,uC,t),t); }
void main(){ float t=position.x; vec4 p=modelViewMatrix*vec4(at(t),1.), a=modelViewMatrix*vec4(at(t-.01),1.), b=modelViewMatrix*vec4(at(t+.01),1.); vec2 d=b.xy-a.xy; d=length(d)>1e-6?normalize(d):vec2(1.,0.); float k=length(modelViewMatrix[0].xyz); vW=mix(26.,uW,pow(t,.72)); vQ=vec2(t,position.y); p.xy+=vec2(-d.y,d.x)*position.y*vW*1.12*k*smoothstep(0.,.8,uK); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform float uT,uK; varying vec2 vQ; varying float vW; float tri(float x){ return abs(fract(x)-.5)*2.; }
void main(){ float s=sign(vQ.y), x=vQ.x*9.-uT*3.2+s*.37, e=1.-.24*pow(tri(x),2.2)-.10*tri(x*2.7+.3), d=(e-abs(vQ.y)*1.12)*vW; if(d<0.||uK<.01) discard; float fade=1.-smoothstep(.38,1.,vQ.x), a=mix(.34,.97,fade)*smoothstep(0.,.35,uK); vec3 c=mix(vec3(.80,.69,.24),vec3(.985,.90,.40),fade); c=mix(c,vec3(1.,.985,.80),smoothstep(.62,.10,abs(vQ.y))*fade*.85);
  float w=max(fwidth(d),1e-3), ink=1.-smoothstep(2.2-w,2.2+w,d); gl_FragColor=vec4(mix(c,vec3(.10,.075,.02),ink),mix(a,.9*smoothstep(0.,.35,uK),ink)); }` })));
  m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.userData.noFall = true; m.frustumCulled = false; m.renderOrder = 3; const G = new THREE.Group(); G.name = 'beam'; G.add(m);
  return { G, /** a 從哪裡、c 到哪裡、k 多亮（0＝沒有）、w 遠的那頭多寬 */ set(a, c, k, w) { u.uA.value.copy(a); u.uC.value.copy(c); u.uB.value.set((a.x + c.x) / 2, Math.max(a.y, c.y) + 120, (a.z + c.z) / 2 + 260); u.uK.value = k; u.uW.value = w; m.visible = k > 0.01; }, tick: (dt) => (u.uT.value += dt) };
}
