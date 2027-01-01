// 頭髮飄動、全身的連續動作（丟刀）走 GPU：把使用中的材質換成「同一份 uniforms、頂點程式多了骨骼矩陣」的分身；關閉時換回原材質。
import { THREE } from './lib.js';
const TEX = { value: null }, made = new Map(), back = new Map();
export function boneTexture(M, n) { TEX.value = new THREE.DataTexture(M, 3, n, THREE.RGBAFormat, THREE.FloatType); TEX.value.needsUpdate = true; return TEX.value; }
const HEAD = `attribute vec4 aJ,aW; uniform highp sampler2D uBt; vec4 bR(float j,int r){ return texelFetch(uBt,ivec2(r,int(j+.5)),0); } vec4 bS(int r){ return aW.x*bR(aJ.x,r)+aW.y*bR(aJ.y,r)+aW.z*bR(aJ.z,r)+aW.w*bR(aJ.w,r); }\n`;
const skinned = (m) => { if (made.has(m)) return made.get(m); if (!m.isShaderMaterial) return m;
  const [a, b] = m.vertexShader.split('void main(){'), has = (w) => new RegExp(`\\b${w}\\b`).test(b), KEEP = 'vY=position.y'; // 髮色漸層照原本的高度
  const use = b.replace(KEEP, '@@').replace(/\bposition\b/g, 'hP').replace(/\bnormal\b/g, 'hN').replace(/\baOut\b/g, 'hO').replace('@@', KEEP), dir = (n, v, f) => `vec3 ${n}=${f}(vec3(dot(r0.xyz,${v}),dot(r1.xyz,${v}),dot(r2.xyz,${v})));`;
  const s = new THREE.ShaderMaterial({ side: m.side, defines: m.defines ? { ...m.defines } : undefined, transparent: m.transparent, visible: m.visible, blending: m.blending, depthTest: m.depthTest, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, fragmentShader: m.fragmentShader,
    vertexShader: `${HEAD}${a}void main(){ vec4 r0=bS(0),r1=bS(1),r2=bS(2),q=vec4(position,1.); vec3 hP=vec3(dot(r0,q),dot(r1,q),dot(r2,q)); ${has('normal') ? dir('hN', 'normal', 'normalize') : ''} ${has('aOut') ? dir('hO', 'aOut', '') : ''}\n${use}` });
  s.uniforms = Object.assign(Object.create(m.uniforms), {}); for (const k in m.uniforms) s.uniforms[k] = m.uniforms[k]; s.uniforms.uBt = TEX; made.set(m, s); back.set(s, m); return s; };
export const swapIn = (m) => { const f = (o) => { if (!back.has(o.material)) o.material = skinned(o.material); }; f(m); for (const c of m.children) if (!c.name.endsWith('_nor')) f(c); };
export const swapOut = (m) => { const f = (o) => { if (back.has(o.material)) o.material = back.get(o.material); }; f(m); m.children.forEach(f); };
