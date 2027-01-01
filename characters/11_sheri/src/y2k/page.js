// 千禧年畫風的底：白紙，或是玫瑰窗（中世紀教堂的圓花窗，畫成當年畫集的淡彩線稿）。崩壞的時候整張紙像玻璃一樣碎開，後面是空的。
// 像從當年的畫集掃描下來：紙不是純白、墨印不到全黑、近看有一點點紙紋，圖案的邊用網點淡出。
// 人物先畫在透明底上（soft/film.js），這裡再疊到紙上。要調整：紙色 PAPER、墨的底色 INK0（單位 0～1）、玫瑰窗的顏色在 ROSE、裂開的樣子在 pieces。
import { THREE } from '../lib.js';
import { quad, VS } from '../fine/tiles.js';
const PAPER = 'vec3(.996,.988,.990)', INK0 = 'vec3(.050,.040,.054)', V2 = THREE.Vector2, V3 = THREE.Vector3;
/** k：玫瑰窗出來多少；brk：碎了多少（0～1） */
export const PAGE = { brk: { value: 0 } };
const U = { ...PAGE, uSet: { value: 0 }, uC: { value: new V2() }, uR: { value: 1 }, uRes: { value: new V2(1, 1) } };
const NOISE = `float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
/** 玫瑰窗。q：以窗心為原點、半徑為 1；回傳 rgb＝顏色、a＝有多少墨 */
const ROSE = `${NOISE}
float edge(float d,float w,float f){ return 1.-smoothstep(w-f,w+f,abs(d)); }
vec2 fold(float a,float r,float n,float o,out float k){ float s=6.283185/n; k=floor(a/s+.5-o)+o; float f=a-k*s; return vec2(sin(f),cos(f))*r; }
vec3 glass(float i){ i=mod(i,4.); return i<.5?vec3(.56,.44,.72):i<1.5?vec3(.70,.40,.52):i<2.5?vec3(.42,.36,.62):vec3(.62,.64,.44); }
vec4 rose(vec2 q){ float r=length(q), a=atan(q.x,q.y), f=max(fwidth(r),1e-4)*.8, k,k2,k3,k4; if(r>1.05) return vec4(0.);
  vec2 p=fold(a,r,12.,0.,k), o=fold(a,r,12.,.5,k2), l=fold(a,r,6.,0.,k3), s=fold(a,r,48.,0.,k4);
  float petal=length(vec2(abs(p.x)+.251,p.y-.585))-.376, half_=length(vec2(abs(abs(p.x)-.052)+.150,p.y-.545))-.194, eye=length(p-vec2(0.,.752))-.044, oc=length(o-vec2(0.,.852))-.070, cusp=length(vec2(abs(o.x)-.030,abs(o.y-.852)-.030))-.030, dot0=length(o-vec2(0.,.402))-.033, lobe=length(l-vec2(0.,.150))-.070, core=r-.062, rim=r-.262, bead=length(s-vec2(0.,.972))-.013;
  vec3 c=vec3(.972,.962,.980); float g=0.; // 石頭
  if(petal<-.012){ if(half_<0.){ c=glass(k+12.+step(0.,p.x)*2.); g=1.; } if(eye<0.){ c=vec3(.86,.74,.48); g=1.; } } if(cusp<0.||(oc<0.&&length(o-vec2(0.,.852))<.030)){ c=glass(k2+13.5); g=1.; } if(dot0<0.){ c=vec3(.86,.74,.48); g=1.; } if(lobe<0.){ c=glass(k3+7.); g=1.; } if(core<0.){ c=vec3(.76,.28,.38); g=1.; }
  float light=clamp(.62+.42*q.y+.30*q.x,0.,1.), stain=vn(q*9.+3.)*.6+vn(q*23.)*.4; if(g>.5) c=mix(c,vec3(1.),.26+.40*light*stain); // 水彩一樣不均勻
  float ln=max(edge(petal,.0032,f),edge(petal+.013,.0014,f)*.7); if(petal<-.012) ln=max(ln,max(edge(half_,.0022,f),edge(eye,.0024,f))); ln=max(ln,max(edge(oc,.0030,f),edge(dot0,.0026,f))); if(oc<0.) ln=max(ln,edge(min(cusp,length(o-vec2(0.,.852))-.030),.0016,f)*.8);
  ln=max(ln,max(max(edge(lobe,.0030,f),edge(core,.0030,f)),max(edge(rim,.0030,f),edge(rim-.014,.0014,f)*.7))); ln=max(ln,max(edge(r-1.002,.0055,f),edge(r-.945,.0024,f))); ln=max(ln,edge(bead,.0014,f)*.8); if(petal>.020&&rim>.020&&oc>.018&&r<.94) ln=max(ln,edge(min(petal-.021,oc-.019),.0013,f)*.55);
  float cross_=max(step(abs(q.x),.0085)*step(abs(q.y),.046),step(abs(q.y-.010),.0085)*step(abs(q.x),.030)); c=mix(c,vec3(1.,.97,.93),cross_); c=mix(c,vec3(.36,.29,.45),ln*.80); return vec4(c,smoothstep(1.012,1.004,r)); }
/** 印出來的底：px 像素。下緣用網點淡出 */
vec3 page(vec2 px,vec2 q,float res){ vec3 c=${PAPER}; float on=uSet; if(on<.003) return c; vec4 w=rose(q); float s=max(5.,res/150.), fade=clamp(1.16+q.y*1.05,0.,1.)*on; vec2 u=mat2(.7071,.7071,-.7071,.7071)*px/s, g=fract(u)-.5; float dotr=sqrt(fade)*.80, e=max(fwidth(length(g)),.02), ht=fade>.985?1.:smoothstep(dotr+e,dotr-e,length(g)); return mix(c,w.rgb,w.a*ht*.74); }`;
const HEAD = 'uniform float uSet,uR,brk; uniform vec2 uC,uRes;';
/** 最上面一層：人物疊到底上 */
const TOP = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, b: { value: null }, uHas: { value: 0 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,b; uniform float uHas; varying vec2 vUv; ${NOISE}
void main(){ vec2 p=gl_FragCoord.xy; vec4 a=texture(t,vUv); float fiber=(vn(p*vec2(.21,.035))+vn(p*vec2(.03,.19)+7.)+h(p)-1.5)*.5;
  vec3 bg=uHas>.5?texture(b,vUv).rgb:${PAPER}, c=bg*(1.-a.a)+a.rgb; c=${INK0}*a.a+c*(1.-${INK0}*a.a); c*=1.+fiber*mix(.006,.018,a.a); gl_FragColor=vec4(c,1.); }` });
/** 整張底；碎開以後是後面那片空的：近黑的紫，隱約看得到窗的線 */
const BACK = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: VS, fragmentShader: `${HEAD} varying vec2 vUv; ${ROSE}
void main(){ vec2 px=gl_FragCoord.xy, q=(px-uC)/uR; if(brk<.002){ gl_FragColor=vec4(page(px,q,uRes.y),1.); return; } float r=length(q); vec3 c=mix(vec3(.190,.130,.250),vec3(.050,.036,.070),smoothstep(0.,1.5,r)); vec4 w=rose(q*1.12); float ln=smoothstep(.75,.30,dot(w.rgb,vec3(.33)))*w.a; c=mix(c,vec3(.36,.52,.38),ln*.55); c+=(h(px)-.5)*.02; gl_FragColor=vec4(c,1.); }` });
/** 碎片：像鏡子被打中窗心——放射狀的裂線加上一圈圈的斷口，愈外圈愈大片；有幾片整個掉了 */
function pieces() { const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + 3.7) * 43758.5453; return s - Math.floor(s); }, RING = [0, 0.15, 0.36, 0.72, 1.25, 2.1, 3.6, 7, 15], N = 26, polys = [], A = (j) => ((j + 0.62 * (rnd(j % N, 1) - 0.5)) / N) * Math.PI * 2, at = (j, k) => { const m = ((j % N) + N) % N, q = m * 31 + k * 7, a = A(m) + (0.16 * (rnd(q, 2) - 0.5)) / (1 + k * 0.4), r = RING[k] * (1 + (k > 6 ? 0 : 0.42) * (rnd(q, 3) - 0.5)); return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let k = 0; k < 8; k++) { const st = k < 2 ? 4 : k < 4 ? 2 : 1; for (let j = 0; j < N; j += st) { const e = Math.min(N, j + st), up = k < 7 ? (k + 1 < 2 ? 4 : k + 1 < 4 ? 2 : 1) : 1, inn = k ? [at(j, k), at(e, k)] : [[0, 0]], out = []; for (let i = e; i > j; i -= up) out.push(at(i, k + 1)); out.push(at(j, k + 1)); const q = [...inn, ...out], h = rnd(k * 97 + j, 4); if (k && h < 0.62) { const c = 1 + Math.floor(rnd(k * 97 + j, 5) * (q.length - 3)) + 1; polys.push(q.slice(0, c + 1), [q[0], ...q.slice(c)]); } else polys.push(q); } }
  const P = [], C = [], H = [], E = [], I = []; polys.forEach((poly, i) => { if (poly.length < 3) return;
    const cx = poly.reduce((a, q) => a + q[0], 0) / poly.length, cy = poly.reduce((a, q) => a + q[1], 0) / poly.length, R = Math.hypot(cx, cy), hs = [rnd(i, 5), rnd(i, 6), rnd(i, 7), R > 0.2 && R < 2.6 && rnd(i, 8) < 0.15 ? 1 : 0]; poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = l > 1e-6 ? Math.abs((b[0] - a[0]) * (a[1] - cy) - (a[0] - cx) * (b[1] - a[1])) / l : 0, v = P.length / 3; for (const [q, e] of [[[cx, cy], d], [a, 0], [b, 0]]) { P.push(q[0] - cx, q[1] - cy, 0); C.push(cx, cy); H.push(...hs); E.push(e); } I.push(v, v + 1, v + 2); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: `${HEAD} attribute vec2 aC; attribute vec4 aH; attribute float aE; varying vec2 vQ; varying float vE,vK,vL,vG;
void main(){ float R=length(aC), k=clamp(brk*(1.7+R*.55)-R*.55,0.,1.); k=k*k*(3.-2.*k); float a=(aH.x-.5)*.26*k/(1.+R*1.2), c=cos(a), s=sin(a), t=aH.y*6.283; vec2 l=mat2(c,s,-s,c)*position.xy, ax=vec2(cos(t),sin(t)); l-=ax*dot(l,ax)*.13*aH.z*k; float gone=aH.w*smoothstep(.35,1.,k); l*=1.-gone;
  vec2 o=normalize(aC+1e-4)*(.006+.046*aH.z*aH.z)*(.7+R*.40)*k+vec2(0.,-.012-.55*gone*aH.y)*k; vQ=aC+position.xy; vE=aE; vK=k; vL=(aH.y-.5)*k; vG=gone; vec2 px=uC+(aC+o+l)*uR; gl_Position=vec4(px/uRes*2.-1.,0.,1.); }`,
    fragmentShader: `${HEAD} varying vec2 vQ; varying float vE,vK,vL,vG; ${ROSE} void main(){ if(vG>.97) discard; vec3 c=page(uC+vQ*uR,vQ,uRes.y); c*=1.+vL*.16; float d=vE*uR, w=max(1.,uRes.y/900.); c=mix(c,vec3(1.,.995,.985),smoothstep(3.4*w,1.6*w,d)*vK*.85); c=mix(c,vec3(.20,.14,.24),smoothstep(1.7*w,.7*w,d)*min(1.,vK*3.)); gl_FragColor=vec4(c,1.); }` })); m.frustumCulled = false; const S2 = new THREE.Scene(); S2.add(m); return S2; }
let bg = null, bits = null, was = ''; const cam0 = new THREE.Camera(), a = new V3(), b = new V3();
/** 窗心在畫面的哪裡、半徑幾個像素：跟著鏡頭遠近走，永遠正面對著我們 */
const place = (cam, w, h) => { a.set(0, 2.7, 0).project(cam); b.set(0, 5, 0).applyQuaternion(cam.quaternion).add(new V3(0, 2.7, 0)).project(cam); U.uC.value.set((a.x * 0.5 + 0.5) * w, (a.y * 0.5 + 0.5) * h); U.uR.value = Math.max(8, Math.hypot(((b.x - a.x) * w) / 2, ((b.y - a.y) * h) / 2)); U.uRes.value.set(w, h); };
/** 把人物層疊到紙上；cam：現在的鏡頭；set：有沒有玫瑰窗；target：畫到哪裡（null＝螢幕） */
export function paper(R, film, cam, set, target = null) { const ac = R.autoClear, { w, h } = film; R.autoClear = false; U.uSet.value = set ? 1 : 0; const has = set || PAGE.brk.value > 0.002; TOP.uniforms.uHas.value = has ? 1 : 0;
  if (has) { place(cam, w, h); if (!bg || bg.width !== w || bg.height !== h) { bg?.dispose(); bg = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, samples: 4 }); was = ''; } const key = [set, PAGE.brk.value, ...U.uC.value.toArray(), U.uR.value].map((v) => (+v).toFixed(4)).join(); if (key !== was) { was = key; quad(R, BACK, bg); if (PAGE.brk.value > 0.002) { bits ??= pieces(); R.setRenderTarget(bg); R.render(bits, cam0); R.setRenderTarget(null); } } TOP.uniforms.b.value = bg.texture; }
  TOP.uniforms.t.value = film.mixed().texture; quad(R, TOP, target); R.autoClear = ac; }
