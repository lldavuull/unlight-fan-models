// 配件（飛刀、陽傘、羅布、巨大黑犬、聖水）共用的工具。
// 配件不是身體的零件：建好以後收成一個群組掛在 root 底下，綁骨、換表情、匯出 GLB 都不會碰到它；要跟著手動就每次把那根骨頭的矩陣乘上去。
import { THREE, root, stats, cel, flat, GROUND, mix, U } from '../lib.js';
export const Y = (y) => GROUND - y; // 配件用自己的座標（y 向上、原點在握的地方），lib.js 的工具吃的是「列」，用它換算
const tag = (m, prop) => Object.assign(m, { userData: { prop } });
/** 一種材質：kind 質料（決定反光的樣子，名稱同 fine.js 的 KINDS）、底色、影子、最深處；o 同 cel，另外 o.hi＝反光的顏色、o.def＝畫風裡要另外處理的記號（BLADE 刀身、WET 濕亮）、o.grain＝千禧年畫風的反光被布紋切開多少 */
export const paint = (kind, base, shade, deep = [14, 9, 18], o = {}) => tag(cel(base, shade, deep, o), { kind, role: 'base', hi: o.hi, def: o.def, grain: o.grain });
/** 平塗：role 'ink'＝墨線、'flat'＝不受光影響的顏色、'glow'＝自己會亮 */
export const plain = (rgb, role = 'flat', kind = 'white') => tag(flat(rgb), role === 'ink' ? { kind, role } : role === 'glow' ? { kind: 'glow', role: 'base' } : { kind: 'flat', role: 'base' });
/** 1＝精緻渲染正在用：它在線性空間裡算顏色，這些材質寫的是螢幕上的顏色，要換算過去；2＝在看別的「表面」（素模、線圖…）：光、水、裂痕這些都不畫 */
export const LIN = { value: 0 };
/** 各種畫法都維持原樣的特殊材質（玻璃、光） */
export const keep = (m) => { if (m.userData.prop?.role === 'keep') return m; m.uniforms = { ...m.uniforms, uLin: LIN }; m.fragmentShader = 'uniform float uLin; ' + m.fragmentShader.replace(/\}\s*$/, ' if(uLin>1.5) discard; if(uLin>.5) gl_FragColor.rgb=pow(max(gl_FragColor.rgb,vec3(0.)),vec3(2.2)); }'); return tag(m, { kind: 'flat', role: 'keep' }); };

/** 背光邊上的一線亮光：和描邊同一種做法（外擴一圈只畫背面），夾在表面和黑描邊中間。w 要和同一塊皮的描邊一樣；哪裡有、多寬由 aOut 的長度決定 */
export const rimMat = (w, c = [112, 156, 138]) => keep(new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: w }, uLine: U.uLine, uB: { value: new THREE.Vector3(...c.map((v) => v / 255)) } }, vertexShader: `attribute vec3 aOut; uniform float w,uLine; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); float h=(projectionMatrix[3][3]>.5?1.:-m.z)/projectionMatrix[1][1]/length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position+aOut*w*uLine*pow(clamp(h/500.,.004,1.),.55),1.); }`, fragmentShader: 'uniform vec3 uB; void main(){ gl_FragColor=vec4(uB,1.); }' }));

/** 同材質合併成一個網格：一件配件只多幾個繪製呼叫 */
function merge(list, G) {
  const B = new Map(); for (const m of list) { const l = m.children.find((c) => c.name.endsWith('_line'))?.material, k = m.material.uuid + (l?.uuid ?? ''); B.has(k) || B.set(k, { m: m.material, l, g: [] }); B.get(k).g.push(m.geometry); }
  for (const { m, l, g } of B.values()) {
    const o = new THREE.BufferGeometry(), idx = []; let b = 0; for (const q of g) { const n = q.attributes.position.count, x = q.index?.array; for (let i = 0; i < (x ? x.length : n); i++) idx.push((x ? x[i] : i) + b); b += n; }
    const names = Object.keys(g[0].attributes); // 有的零件多帶一欄（毛皮的走向），同材質的都會有
    for (const a of names) { const s = g[0].attributes[a].itemSize, A = new Float32Array(b * s); let p = 0; for (const q of g) { A.set(q.attributes[a].array, p); p += q.attributes[a].array.length; } o.setAttribute(a, new THREE.BufferAttribute(A, s)); }
    o.setIndex(idx); g.forEach((q) => q.dispose()); const e = new THREE.Mesh(o, m); e.name = 'prop'; e.userData.prop = m.userData.prop ?? { kind: 'white', role: 'base' };
    if (l) { const q = new THREE.Mesh(o, l); q.name = 'prop_line'; e.add(q); } G.add(e);
  }
  return G;
}
/** 跑一次 build（裡面用 lib.js 的工具建零件），回傳裝著成品的群組；root 和零件統計都還原 */
export function assemble(build, name = 'prop') {
  const G = new THREE.Group(), n = root.children.length, st = { ...stats }; G.name = name; let l = [];
  try { build(); } finally { l = root.children.slice(n); l.forEach((m) => root.remove(m)); Object.assign(stats, st); } return merge(l, G);
}
export const meshes = (G) => { const o = []; G.traverse((m) => m.isMesh && m.name === 'prop' && o.push(m)); return o; };
export const tris = (G) => { let n = 0; G.traverse((m) => m.isMesh && m.name === 'prop' && (n += (m.geometry.index ?? m.geometry.attributes.position).count / 3)); return n; };

/** 自己排頂點的網格：每個三角形、四邊形各自一個平面（刀刃這種有稜的東西）。F：[[點, 點, 點, (點)], …]，點是 [x,y,z]（y 向上）；o.nor(點, 平面法線)：另外指定法線 */
export function facets(F, o, emit) {
  const P = [], N = [], B = [], UV = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), H = new Map(), K = (p) => p.map((v) => v.toFixed(2)).join();
  for (const f of F) { a.set(f[1][0] - f[0][0], f[1][1] - f[0][1], f[1][2] - f[0][2]); b.set(f[2][0] - f[0][0], f[2][1] - f[0][1], f[2][2] - f[0][2]); n.crossVectors(a, b); if (n.lengthSq() < 1e-9 && f[3]) { a.set(f[3][0] - f[0][0], f[3][1] - f[0][1], f[3][2] - f[0][2]); n.crossVectors(b, a); } n.normalize(); const s = P.length / 3;
    for (const p of f) { P.push(...p); const m = o.nor ? o.nor(p, n) : n; N.push(m.x, m.y, m.z); B.push(o.bias ?? 0); UV.push(...(o.uv ? o.uv(p) : [p[0] / 100, p[1] / 100])); const k = K(p), v = H.get(k) ?? new THREE.Vector3(); v.add(n); H.set(k, v); } I.push(s, s + 1, s + 2); if (f[3]) I.push(s, s + 2, s + 3); }
  H.forEach((v) => v.normalize()); const O = []; for (let i = 0; i < P.length; i += 3) { const v = H.get(K([P[i], P[i + 1], P[i + 2]])); O.push(v.x, v.y, v.z); }
  return emit(P, N, O, B, UV, I, o);
}
/** 顏色往白或往黑推 k（0～1） */
export const toward = (c, d, k) => c.map((v, i) => Math.round(mix(v, d[i], k)));
