// 姿勢與飄動在顯示卡上算：材質換成「同一份 uniforms、頂點程式多了骨頭矩陣」的分身；回到站立姿勢時換回原材質。
import { THREE } from '../lib.js';
const TEX = { value: null }, made = new Map(), back = new Map();
export function boneTexture(M, n) { TEX.value?.dispose(); TEX.value = new THREE.DataTexture(M, 3, n, THREE.RGBAFormat, THREE.FloatType); TEX.value.needsUpdate = true; return TEX.value; }
const HEAD = `attribute vec4 aJ,aW; uniform highp sampler2D uBt; vec4 bR(float j,int r){ return texelFetch(uBt,ivec2(r,int(j+.5)),0); } vec4 bS(int r){ return aW.x*bR(aJ.x,r)+aW.y*bR(aJ.y,r)+aW.z*bR(aJ.z,r)+aW.w*bR(aJ.w,r); }\n`;
const skinned = (m) => { if (made.has(m)) return made.get(m); if (!m.isShaderMaterial) return m;
  const [a, b] = m.vertexShader.split('void main(){'), has = (w) => new RegExp(`\\b${w}\\b`).test(b), KEEP = 'vY=position.y'; // 漸層照原本的高度，不跟著姿勢變
  const use = b.replace(KEEP, '@@').replace(/\bposition\b/g, 'hP').replace(/\bnormal\b/g, 'hN').replace(/\baOut\b/g, 'hO').replace('@@', KEEP), dir = (n, v, f) => `vec3 ${n}=${f}(vec3(dot(r0.xyz,${v}),dot(r1.xyz,${v}),dot(r2.xyz,${v})));`;
  const s = new THREE.ShaderMaterial({ side: m.side, transparent: m.transparent, depthTest: m.depthTest, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, fragmentShader: m.fragmentShader,
    vertexShader: `${HEAD}${a}void main(){ vec4 r0=bS(0),r1=bS(1),r2=bS(2),q=vec4(position,1.); vec3 hP=vec3(dot(r0,q),dot(r1,q),dot(r2,q)); ${has('normal') ? dir('hN', 'normal', 'normalize') : ''} ${has('aOut') ? dir('hO', 'aOut', '') : ''}\n${use}` });
  s.uniforms = {}; for (const k in m.uniforms) s.uniforms[k] = m.uniforms[k]; s.uniforms.uBt = TEX; made.set(m, s); back.set(s, m); return s; };
export const swapIn = (m) => { const f = (o) => { if (o.geometry !== m.geometry && !o.geometry.attributes.aJ && o.geometry.attributes.position === m.geometry.attributes.position) for (const k of ['aJ', 'aW']) o.geometry.setAttribute(k, m.geometry.attributes[k]); if (o.geometry.attributes.aJ && !back.has(o.material)) o.material = skinned(o.material); o.frustumCulled = false; }; f(m); m.children.forEach(f); };
export const swapOut = (m) => { const f = (o) => { if (back.has(o.material)) o.material = back.get(o.material); }; f(m); m.children.forEach(f); };
export const plain = (mat) => back.get(mat) ?? mat;
