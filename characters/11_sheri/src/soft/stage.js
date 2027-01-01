// 場景：黃昏的宅邸露台。天空、雲、月亮、遠方的宅邸和樹影直接用程式算顏色；欄杆、路燈、玫瑰叢是簡單的實體。沒有用任何官方素材。
// 這些只畫在背景層（film.js 會把它糊開一點，主角才跳得出來）；腳邊的石板地另外畫一份清楚的，接得住影子。
// 單位：檢視器的單位（1＝設計圖 100 px＝大約 10 公分），地面在 y＝floorY。
// 要調整：月亮、落日、宅邸的位置改 PLACE；天空的顏色改 AIR；主角身上的光色改 LIGHT。
import { THREE, mix, smooth } from '../lib.js';
/** 方位（度，0＝她的正前方、往她的左邊為正）。moon：[方位, 高度, 半徑] */
export const PLACE = { sun: 158, moon: [187, 8.0, 1.55], house: 209.5 };
/** 主角身上的光：亮部、暗部各乘什麼顏色；兩側後方的輪廓光 */
export const LIGHT = { key: [1.0, 0.985, 0.97], amb: [0.93, 0.90, 1.0], ra: [196, 118, 70], rb: [44, 56, 120] };
export const PLAIN = { key: [1, 1, 1], amb: [1, 1, 1], ra: [92, 62, 44], rb: [34, 36, 66] };
const R0 = 105, LAMPS = 8, LAMP_R = 97, LAMP_A = 35, D2 = Math.PI / 180; // 欄杆半徑、路燈幾盞、離中心多遠、第一盞的方位

const NOISE = `#define DEG 57.29578
uniform float uSun,uHouse; uniform vec3 uMoon;
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
float h3(vec3 p){ p=fract(p*.3183099+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,4.1); a*=.5; } return s; }
float turn(float a){ return mod(a+180.,360.)-180.; }`;
/** 天空底色：az 方位、el 高度（度）。落日那一側是桃色到粉紫，另一側偏藍紫 */
const AIR = `vec3 air(float az,float el){ float w=.5+.5*cos((az-uSun)/DEG);
  vec3 c=mix(vec3(.985,.745,.565),vec3(.900,.585,.560),smoothstep(-.5,2.6,el)); c=mix(c,vec3(.640,.455,.630),smoothstep(1.6,7.,el)); c=mix(c,vec3(.375,.345,.610),smoothstep(5.,14.,el)); c=mix(c,vec3(.185,.195,.420),smoothstep(12.,40.,el));
  vec3 n=mix(vec3(.500,.450,.665),vec3(.345,.335,.590),smoothstep(0.,9.,el)); n=mix(n,vec3(.165,.175,.385),smoothstep(8.,40.,el)); return mix(n,c,smoothstep(.10,.80,w)); }`;
const SKY = `${NOISE} ${AIR}
float puff(float az,float el){ float a=az/DEG; vec3 p=vec3(sin(a)*8.2,cos(a)*8.2,el*.27); return fb(p+vec3(5.,0.,0.)+.4*fb(p*2.2)); }
vec4 clouds(float az,float el,vec3 a0){ float low=.15*exp(-pow((el-4.6)/3.6,2.)), c=puff(az,el)+low-.2*smoothstep(9.,20.,el), k=smoothstep(.585,.70,c); if(k<=0.) return vec4(0.);
  float q=puff(az+1.5*sign(turn(uSun-az)),el-1.)+low, lit=clamp(.45+(c-q)*4.5,0.,1.); return vec4(mix(mix(vec3(.375,.315,.555),vec3(.955,.690,.640),lit),a0,.38),k*.80); }
float box(vec2 p,float x,float w,float y){ return max(abs(p.x-x)-w,p.y-y); }
float cone(vec2 p,float x,float y,float w,float h){ return max((abs(p.x-x)-w*(1.-(p.y-y)/h))*.8,y-p.y); }
float house(vec2 p){ float s=min(box(p,0.,4.4,2.7),cone(p,-.2,2.7,4.7,1.7)); s=min(s,min(box(p,-4.4,.8,5.0),cone(p,-4.4,5.0,1.02,2.7))); s=min(s,min(box(p,3.7,.62,3.9),cone(p,3.7,3.9,.82,2.2))); s=min(s,min(box(p,.7,1.05,3.9),cone(p,.7,3.9,1.25,1.7)));
  s=min(s,min(box(p,-2.2,.17,4.7),box(p,2.3,.15,4.3))); return min(s,min(abs(p.x+4.4)-.03+step(8.4,p.y),1e3)); }
float panes(vec2 p){ vec2 g=vec2(p.x/.74+.5,(p.y+.35)/1.16), i=floor(g), f=(fract(g)-.5)*vec2(.74,1.16); return step(.40,h1(i.x*3.1+i.y*17.3))*smoothstep(.05,-.04,max(abs(f.x)-.12,abs(f.y)-.29))*step(-.9,p.y)*step(p.y,min(2.5,9.))*step(abs(p.x),4.1); }
float trees(float az,float w,float s){ float n=floor(360./w), x=az*n/360., i=mod(floor(x),n), f=fract(x)-.5, h=h1(i*1.37+s), t=1.-abs(f-(h1(i*2.9+s)-.5)*.3)/.36; return h<.30?0.:(.9+3.4*h*h)*pow(max(t,0.),.62); }
vec3 sky(vec3 d){ float el=asin(clamp(d.y,-1.,1.))*DEG, az=atan(d.x,d.z)*DEG; vec3 c=air(az,el);
  { vec2 g=vec2(az*cos(el/DEG),el)*.9, i=floor(g); float r=h1(i.x*1.31+i.y*57.7); vec2 o=vec2(h1(r*91.),h1(r*47.))-.5; c+=vec3(1.,.95,.92)*smoothstep(.085,.0,length(fract(g)-.5-o*.7))*step(.66,r)*smoothstep(8.,20.,el)*.75; } // 星
  { float a=acos(clamp(dot(d,vec3(sin(uMoon.x/DEG)*cos(uMoon.y/DEG),sin(uMoon.y/DEG),cos(uMoon.x/DEG)*cos(uMoon.y/DEG))),-1.,1.))*DEG; c+=vec3(1.,.87,.76)*(.24*exp(-a*.34)+.09*exp(-a*.10)); c=mix(c,vec3(1.,.97,.91)*(.90+.13*fb(d*26.)),smoothstep(uMoon.z,uMoon.z-.10,a)); } // 月亮
  vec4 w=clouds(az,el,c); c=mix(c,w.rgb,w.a);
  vec3 haze=air(az,1.2); float e=az/DEG; vec3 q=vec3(sin(e),cos(e),0.);
  float far=.75+2.0*fb(q*9.); c=mix(c,mix(haze,vec3(.400,.335,.545),.66),smoothstep(.10,-.10,el-far)); // 遠山
  { vec2 p=vec2(-turn(az-uHouse),el); float s=house(p); vec3 h=mix(vec3(.225,.185,.350),haze,.16+.14*smoothstep(3.,-1.,el)); h=mix(h,vec3(1.,.83,.52),panes(p)*.95); c=mix(c,h,smoothstep(.05,-.05,s)); }
  float t1=max(trees(az,1.7,1.),.35+.9*fb(q*24.)); c=mix(c,mix(vec3(.205,.190,.330),haze,.12),smoothstep(.09,-.09,el-t1)); // 樹
  c=mix(c,mix(vec3(.190,.180,.310),haze,.10*smoothstep(-5.,0.,el)),smoothstep(-.3,-1.6,el)); return c; }`;
const FLOOR = `uniform sampler2D tSh; uniform float uShade; vec3 tiles(vec2 p,vec3 d){ float r=length(p), fw=max(length(fwidth(p)),.001); vec2 q=mat2(.7071,-.7071,.7071,.7071)*p/7.2, i=floor(q), f=fract(q); float j=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*7.2, z=smoothstep(3.5,.6,fw);
  vec3 a=vec3(.735,.675,.690), b=vec3(.590,.535,.605), c=mix(a,b,mix(.5,mod(i.x+i.y,2.),z)); c*=1.+.05*(h1(i.x*7.1+i.y*31.)-.5)*z; float gap=smoothstep(.05,.05+max(.10,fw),j);
  float w=atan(p.x,p.y)*DEG/15., m=smoothstep(fw,-fw,abs(r-13.6)-2.1), n=mod(floor(w),2.); c=mix(c,mix(a*1.05,b*.90,n),m); gap=mix(gap,smoothstep(.0,.07,min(fract(w),1.-fract(w))*r*.262),m); gap=min(gap,min(smoothstep(.06,.06+max(.08,fw),abs(r-11.5)),smoothstep(.06,.06+max(.08,fw),abs(r-15.7)))); gap=min(gap,smoothstep(.04,.04+max(.08,fw),abs(r-10.9))); // 腳下的圓形拼花
  c*=mix(1.,mix(.70,1.,gap),z); c*=.93+.09*fb(vec3(p*.35,1.)); c*=mix(.60,1.10,exp(-r*r/900.)); c=mix(c*vec3(.86,.88,1.10),c,exp(-r*r/1400.));
  float g=pow(1.-clamp(-d.y,0.,1.),7.); c=mix(c,air(atan(d.x,d.z)*DEG,3.2),.34*g); // 遠處映著天光
  vec4 s=texture(tSh,vec2(p.x,p.y)/60.+.5); float k=1.-(1.-.80*s.r)*(1.-.66*s.g)*(1.-.34*exp(-r*r/7.)); c=mix(c,c*vec3(.30,.245,.44),k*uShade); return c; }`;

/** 簡單的旋轉體：[[半徑, 高], ...] */
const lathe = (P, n = 10) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), n);
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** floorY：地面高度。回傳 { back：背景層的場景, near：清楚的地面, air：飄的花瓣與光點, tint(on), shadow：地面的影子貼圖插槽 } */
export function setupStage(floorY) {
  const u = { uSun: { value: PLACE.sun }, uMoon: { value: new THREE.Vector3(...PLACE.moon) }, uHouse: { value: PLACE.house }, tSh: { value: null }, uShade: { value: 1 } }, back = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...u, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() } },
    vertexShader: 'uniform mat4 uInv; uniform vec3 uEye; varying vec3 vD; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uEye; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `${SKY} varying vec3 vD; void main(){ gl_FragColor=vec4(sky(normalize(vD)),1.); }` })); dome.renderOrder = -10; dome.frustumCulled = false; back.add(dome);
  dome.onBeforeRender = (r, s, c) => { dome.material.uniforms.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); dome.material.uniforms.uEye.value.setFromMatrixPosition(c.matrixWorld); };
  // ---------- 地面 ----------
  const floorMat = (near) => new THREE.ShaderMaterial({ transparent: near, depthWrite: !near, polygonOffset: near, polygonOffsetFactor: 2, polygonOffsetUnits: 2, uniforms: u, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `${NOISE} ${AIR} ${FLOOR} varying vec3 vW; void main(){ vec3 c=tiles(vW.xz,normalize(vW-cameraPosition)); gl_FragColor=vec4(c,${near ? '1.-smoothstep(17.,40.,length(vW.xz))' : '1.'}); }` });
  const disc = (r, near) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), floorMat(near)); m.position.y = floorY; m.raycast = () => {}; return m; };
  back.add(disc(R0 + 3, false)); const near = disc(41, true); near.renderOrder = -5; near.visible = false; near.name = 'soft_floor';
  // ---------- 欄杆、路燈、玫瑰 ----------
  const lampPos = (k) => { const a = (LAMP_A + (k * 360) / LAMPS) * D2; return [Math.sin(a) * LAMP_R, Math.cos(a) * LAMP_R]; };
  const propMat = (glow = 0) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, uCol: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: `uniform vec3 uCol; varying vec3 vN,vW,vC; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=uCol;
#ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
#endif
  vW=(modelMatrix*p).xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `${NOISE} ${AIR} varying vec3 vN,vW,vC; void main(){ vec3 e=vW-cameraPosition; float D=length(e), az=atan(e.x,e.z)*DEG, a=uSun/DEG; vec3 n=normalize(vN); if(dot(n,e)>0.) n=-n; float k=max(dot(n,normalize(vec3(sin(a),.22,cos(a)))),0.);
      float s=${(360 / LAMPS).toFixed(4)}, t=(mod(atan(vW.x,vW.z)*DEG-${LAMP_A.toFixed(1)}+s*.5,s)-s*.5)/DEG, r=length(vW.xz); vec3 q=vec3(r*sin(t),vW.y-(${(floorY + 25).toFixed(2)}),r*cos(t)-${LAMP_R.toFixed(1)}); float w=exp(-dot(q,q)/260.); // 離最近一盞路燈多近
      vec3 c=vC*(mix(vec3(.40,.37,.60),vec3(.74,.68,.90),n.y*.5+.5)+vec3(.74,.47,.36)*k+vec3(1.,.62,.30)*w*.75); ${glow ? 'c=vC;' : 'c=mix(c,air(az,1.5),1.-exp(-D*.0030));'} gl_FragColor=vec4(c,1.); }` });
  const stone = [0.78, 0.72, 0.76], tint = (m, c) => { m.material.uniforms.uCol.value.set(...c); return m; }, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  /** 同一個形狀放很多個：list 是 [x, y, z, 轉幾度, 大小, 顏色] */
  const many = (geo, list, col) => { const m = tint(new THREE.InstancedMesh(geo, propMat(), list.length), col); list.forEach(([x, y, z, a = 0, s = 1, c], i) => { m.setMatrixAt(i, M4.compose(new THREE.Vector3(x, floorY + y, z), Q.setFromAxisAngle(UP, a * D2), one.clone().multiplyScalar(s))); if (c) m.setColorAt(i, new THREE.Color(...c)); }); m.frustumCulled = false; back.add(m); return m; };
  const ringOf = (n, r, f = () => []) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 360; return [Math.sin(a * D2) * r, 0, Math.cos(a * D2) * r, a, 1, ...f(i)]; });
  const posts = 24, bal = ringOf(posts * 7, R0).filter((_, i) => i % 7); // 每七個位置留一個給方柱
  many(lathe([[0, 0.9], [0.95, 0.9], [0.95, 1.5], [0.55, 1.9], [0.5, 2.5], [1.05, 3.8], [1.1, 4.8], [0.62, 6.4], [0.45, 7.2], [0.8, 7.6], [0.8, 8.1], [0, 8.1]]), bal, stone);
  many(new THREE.BoxGeometry(3.4, 10.4, 3.4).translate(0, 5.2, 0), ringOf(posts, R0), stone); many(new THREE.BoxGeometry(4.4, 0.8, 4.4).translate(0, 10.6, 0), ringOf(posts, R0), stone);
  many(lathe([[0, 11], [0.8, 11], [0.5, 11.7], [1.5, 12.9], [1.6, 13.8], [0.9, 15], [0, 15.4]], 12), ringOf(posts, R0).filter((_, i) => i % 2), stone); // 柱頭的石球
  for (const [r0, r1, y0, y1] of [[R0 - 1.3, R0 + 1.3, 0, 0.95], [R0 - 1.5, R0 + 1.5, 8.1, 9.5]]) { const m = tint(new THREE.Mesh(new THREE.LatheGeometry([[r0, y0], [r0, y1], [r1, y1], [r1, y0], [r0, y0]].map(([x, y]) => new THREE.Vector2(x, y)), 144), propMat()), stone); m.position.y = floorY; back.add(m); }
  const lamps = Array.from({ length: LAMPS }, (_, k) => { const [x, z] = lampPos(k); return [x, 0, z, LAMP_A + (k * 360) / LAMPS]; }), iron = [0.30, 0.24, 0.40];
  many(lathe([[0, 0], [2.2, 0], [2.2, 0.8], [1.3, 1.4], [0.9, 3], [0.55, 4], [0.42, 12], [0.42, 20], [0.9, 20.6], [0.5, 21.2], [1.4, 22.2], [0, 22.2]], 10), lamps, iron); many(lathe([[0, 30.6], [0.35, 29.6], [0.6, 29], [2.5, 27.6], [2.3, 27.2], [0, 27.2]], 6), lamps, iron);
  { const g = new THREE.CylinderGeometry(2.0, 1.35, 5, 6).translate(0, 24.7, 0), m = new THREE.InstancedMesh(g, propMat(1), LAMPS); tint(m, [1.0, 0.88, 0.62]); lamps.forEach(([x, , z, a], i) => m.setMatrixAt(i, M4.compose(new THREE.Vector3(x, floorY, z), Q.setFromAxisAngle(UP, a * D2), one))); m.frustumCulled = false; back.add(m); }
  // 路燈的光暈：永遠面向鏡頭的圓光
  { const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(2, 2).index; g.setAttribute('position', new THREE.PlaneGeometry(2, 2).attributes.position); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap(([x, , z]) => [x, floorY + 24.8, z])), 3)); g.instanceCount = LAMPS;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: 'attribute vec3 aP; varying vec2 q; void main(){ q=position.xy; vec4 p=viewMatrix*vec4(aP,1.); p.xy+=position.xy*15.; p.z+=3.; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 q; void main(){ float r=length(q); float k=(.42*exp(-r*r*22.)+.20*exp(-r*r*4.))*smoothstep(1.,.6,r); gl_FragColor=vec4(vec3(1.,.70,.40)*k,1.); }' })); m.frustumCulled = false; m.renderOrder = 5; back.add(m); }
  // 玫瑰叢：欄杆外一整圈樹籬，欄杆內側每兩盞燈之間一個石盆
  { const r = rnd(77), leaf = [], rose = [], blob = new THREE.IcosahedronGeometry(1, 2), hue = [[0.80, 0.24, 0.36], [0.90, 0.42, 0.50], [0.96, 0.78, 0.80], [0.70, 0.18, 0.32]];
    { const p = blob.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.13 * Math.sin(v.x * 9 + v.y * 4) * Math.cos(v.z * 8 - v.y * 5); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } }
    const bush = (x, z, y, s, n) => { const g = mix(0.8, 1.15, r()); leaf.push([x, y, z, r() * 360, s, [0.21 * g, 0.40 * g, 0.36 * g]]); for (let i = 0; i < n; i++) { const a = r() * 6.283, e = mix(-0.1, 1.1, r()), k = s * 1.0; rose.push([x + Math.cos(a) * Math.cos(e) * k, y + Math.sin(e) * k, z + Math.sin(a) * Math.cos(e) * k, 0, mix(0.55, 0.95, r()), hue[Math.floor(r() * 4)]]); } };
    for (let i = 0; i < 84; i++) { const a = ((i + 0.4 * r()) / 84) * 6.283, R = R0 + 6 + 3 * r(); bush(Math.sin(a) * R, Math.cos(a) * R, mix(6.5, 9.5, r()), mix(4.4, 6.2, r()), 7); }
    const urn = []; for (let k = 0; k < LAMPS; k++) { const a = (LAMP_A + ((k + 0.5) * 360) / LAMPS) * D2, x = Math.sin(a) * (LAMP_R - 1), z = Math.cos(a) * (LAMP_R - 1); urn.push([x, 0, z, 0]); bush(x, z, 9.4, 3.6, 14); bush(x + 1.8, z + 1.2, 11, 2.6, 8); bush(x - 1.6, z - 1.4, 10.6, 2.7, 8); }
    many(lathe([[0, 0], [2.6, 0], [2.6, 0.9], [1.2, 1.6], [1.0, 2.8], [2.6, 4.2], [3.4, 6.2], [3.5, 7.6], [3.9, 8.2], [3.9, 8.7], [0, 8.7]], 16), urn, stone); many(blob, leaf, [1, 1, 1]); many(new THREE.IcosahedronGeometry(1, 1), rose, [1, 1, 1]); }
  // ---------- 飄的東西：幾片花瓣和暖色的光點 ----------
  const PETAL = 40, MOTE = 44, N = PETAL + MOTE, ag = new THREE.InstancedBufferGeometry(), r = rnd(5), pl = new THREE.PlaneGeometry(2, 2); ag.index = pl.index; ag.setAttribute('position', pl.attributes.position); ag.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, r)), 4)); ag.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N }, (_, i) => (i < PETAL ? 0 : 1))), 1)); ag.instanceCount = N;
  const airU = { uT: { value: 0 }, uAt: { value: 36 }, uSide: { value: 1 } }, airMat = (side) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...airU, uSide: { value: side } },
    vertexShader: `attribute vec4 aS; attribute float aK; uniform float uT,uAt,uSide; varying vec2 q; varying float vK,vB,vL,vA; void main(){ q=position.xy; vK=aK; float t=uT;
      vec3 b=vec3(25.,13.,25.), p=vec3(aS.x*2.-1.,aS.y*2.-1.,aS.z*2.-1.)*b; p.x-=t*mix(1.1,.35,aK)*(.7+aS.w*.6); p.y+=t*(aK<.5?-(.75+.5*aS.w):.22*(aS.w-.3)); p.z+=t*.25; p+=vec3(sin(t*.6+aS.w*40.),.5*sin(t*.9+aS.x*30.),cos(t*.5+aS.y*20.))*1.4; p=mod(p+b,2.*b)-b; p.y+=${(floorY + 11.5).toFixed(1)}; float e=length(p.xz); p.xz*=max(1.,5.5/max(e,.01));
      vA=smoothstep(25.,20.,abs(p.x))*smoothstep(25.,20.,abs(p.z))*smoothstep(${(floorY + 24.5).toFixed(1)},${(floorY + 20).toFixed(1)},p.y)*smoothstep(${(floorY).toFixed(1)},${(floorY + 1.5).toFixed(1)},p.y); vec4 v=viewMatrix*vec4(p,1.), o=viewMatrix*vec4(0.,p.y,0.,1.); float D=-v.z; if(D<uAt) vA*=smoothstep(3.6,6.,abs(v.x/D-o.x/max(1.,-o.z))*uAt); /* 不擋在主角前面 */ vB=clamp(abs(1./D-1./uAt)*uAt*.9,0.,1.4); vA*=smoothstep(5.,11.,D)/(1.+2.2*vB);
      if(aK<.5){ float a=t*(1.1+aS.w)+aS.x*20., c=t*(.8+aS.z)+aS.y*20.; vec3 X=vec3(cos(a),sin(a)*.4,sin(a)), Y=normalize(vec3(-sin(a)*sin(c),cos(c),cos(a)*sin(c))); vL=.72+.28*Y.y; v.xyz+=(viewMatrix*vec4((X*position.x*.8+Y*position.y)*(.34+.16*aS.w),0.)).xyz*(1.+.5*vB); } else { vL=.6+.4*sin(t*(.8+aS.w)+aS.x*50.); v.xy+=position.xy*(.20+.22*aS.z)*(1.+1.2*vB); }
      gl_Position=projectionMatrix*v; if((D<uAt?1.:-1.)*uSide<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec2 q; varying float vK,vB,vL,vA; void main(){ if(vK<.5){ vec2 p=q; float w=.72*sqrt(max(0.,1.-pow(p.y*.95+.05,2.)))*mix(.72,1.05,smoothstep(-1.,.4,p.y)), s=mix(.10,.55,clamp(vB,0.,1.)), a=smoothstep(w,w-s,abs(p.x))*smoothstep(1.,1.-s,length(p))*(1.-.8*smoothstep(.16,.0,length(p-vec2(0.,1.)))); vec3 c=mix(vec3(.74,.17,.31),vec3(1.,.60,.66),smoothstep(-.8,.9,p.y))*vL; a*=vA*.95; gl_FragColor=vec4(c*a,a); }
      else { float r=length(q), k=(exp(-r*r*7.)+.5*exp(-r*r*2.2)*vB)*smoothstep(1.,.7,r)*vL*vA; gl_FragColor=vec4(vec3(1.,.83,.55)*k,k*.35); } }` });
  const air = [-1, 1].map((s) => { const sc = new THREE.Scene(), m = new THREE.Mesh(ag, airMat(s)); m.frustumCulled = false; sc.add(m); return sc; });
  return { back, near, air, airU, u };
}
