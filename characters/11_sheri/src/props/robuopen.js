// 放狗那一刻的羅布：照官方技能圖〈巨大黑犬〉描的（相機＝robu.js 的 V3，下面的像素都是那張放大圖上的）。
// 牠戴藍頭套、穿藍背心，趴著被她抓住尾巴，嘴張到最大，黃光從嘴裡湧出來——黑犬就是從這道光裡出來的。
// 頭和平常抱著的那隻是同一顆（robu.js），身體改成往後伸直。座標同 robu.js。
import { THREE, surf, solid, emit, mix, smooth, clamp, pchip } from '../lib.js'; import { smin, smax, rod, grad, nets } from '../nets.js'; import { Y, paint, plain, keep, assemble } from './kit.js';
import { ell, draw, blob, add, dot, cross, unit, hit, skin, cut, isoline } from './trace.js'; import { ROBU as S0, VR, robuHead, robuMuzzle, robuEar, robuBall, robuFace, robuFang, robuEyes, robuShape } from './robu.js';
const PI = Math.PI, TAU = PI * 2, V = THREE.Vector3, P3 = (p) => [p[0], Y(p[1]), p[2]];
const S = { mint: S0.body, light: S0.light, blue: paint('taffeta', [92, 114, 150], [62, 78, 108], [10, 14, 20], { t1: -0.18, t2: -0.6, hi: [138, 162, 200], grain: 0.1 }), ink: S0.black, lit: paint('white', [196, 178, 78], [146, 130, 56], [40, 34, 14], { t1: 0.06, t2: -0.8, hi: [236, 220, 130], grain: 0.1 }), iron: paint('metal', [166, 158, 170], [108, 102, 116], [30, 24, 34], { t1: 0.1, t2: -0.5 }), mouth: keep(new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(.905,.825,.325,1.); }' })) };
// ---------- 身體：從頭後面往後伸，中間拱起來 ----------
const N0 = [4, 118, -34, 57], C1 = [20.6, 116.8, -84.5, 60], C2 = [29, 131, -150, 49], C3 = [31, 128, -214, 33];
const AX = unit(add(C2.slice(0, 3), C1.slice(0, 3), -1)), along = (p) => dot(add(p, C1.slice(0, 3), -1), AX); // 沿著背的位置：胸口 0，往尾巴變大
const top = robuHead;
const trunk = (x, y, z) => smin(smin(rod(x, y, z, N0, C1), rod(x, y, z, C1, C2), 10), rod(x, y, z, C2, C3), 10);
const arms = (x, y, z) => Math.min(rod(x, y, z, [65.6, 74.7, -70.9, 23], [67.6, -25.3, -64.9, 22]), rod(x, y, z, [-34, 62, -78, 22], [-44, 4, -138, 20]));
const legs = (x, y, z) => Math.min(rod(x, y, z, [54, 110, -204, 16], [58, 84, -218, 13.5]), rod(x, y, z, [6, 110, -204, 16], [2, 84, -218, 13.5]));
const tail = (x, y, z) => smin(rod(x, y, z, [30, 142, -230, 10.5], [30, 176, -242, 8.6]), rod(x, y, z, [30, 176, -242, 8.6], [34, 204, -234, 5]), 3);
const F0 = (x, y, z) => smin(top(x, y, z), trunk(x, y, z), 7), F = (x, y, z) => Math.min(smin(F0(x, y, z), legs(x, y, z), 6), smin(F0(x, y, z), tail(x, y, z), 6));
/** 尾巴根部，她抓住的地方 */
export const GRIP = [30, 180, -242];
/** 藍布（頭套、背心）：真的另外一層布，比皮高一點，所以邊緣是乾淨的一條線。露出吻部、眼睛外下方的一圈、臉頰底下、屁股 */
const BAND = 48, CT = 0.9, RING = (([c, r]) => [add(add(c, VR.x, 3.4), VR.y, -2.8), [r[0] + 3.4, r[1] + 5.6, 22]])(robuEyes.open[0]); // CT 布多厚；RING 右眼旁邊露出來的一圈
/** 左眼旁邊露出來的一圈，照圖描（像素） */
const EYEHOLE = [[603, 786], [612, 778], [633, 769], [656, 767], [680, 774], [709, 789], [745, 813], [768, 854], [773, 895], [776, 936], [777, 960], [771, 981], [753, 1001], [727, 1008], [698, 1001], [668, 984], [645, 954], [624, 919], [606, 878], [599, 842], [598, 813]];
/** 點離多邊形多遠（像素；裡面是負的） */
const polyDist = (P, x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], ex = ax - bx, ey = ay - by, wx = x - bx, wy = y - by, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= by, b = y < ay, c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; } return s * d; };
/** 頭套的前緣，照圖描（像素，x → y）：蓋住吻部最上面一條，鼻子上面只露出細細一道皮 */
const HOOD = pchip([100, 130, 160, 200, 260, 330, 430, 500, 560, 600, 628, 645], [945, 915, 885, 852, 829, 822, 825, 845, 875, 920, 962, 968]);
const cheek = (x, y, z) => (y - 80 - 0.76 * z) * 0.8; // 臉頰底下：頭套的下緣從吻部旁邊往後斜下去
const open = (x, y, z) => { const h = top(x, y, z) - trunk(x, y, z), q = VR.px([x, y, z]), eye = x < 0 ? ell(x, y, z, ...RING) : Math.max(polyDist(EYEHOLE, ...q) * VR.s, 8 - z); // 正的＝有布
  const face = Math.min(Math.max(robuMuzzle(x, y, z) - 1, (HOOD(clamp(q[0], 100, 645)) - q[1]) * VR.s), eye, cheek(x, y, z)); return h < 0 ? Math.min(face, 30) : Math.min(BAND - along([x, y, z]), legs(x, y, z) - 1.5, h < 14 ? Math.max(face, h * 3) : 30); };
const cloth = (x, y, z) => smax(F(x, y, z) - CT, -open(x, y, z), 0.9);
const ink = (pts, o) => draw(cloth, VR, pts, { mat: S.ink, name: 'ink', ...o });
/** 一圈縫線：身體上離胸口 t 的那一圈。w：粗 */
const hoop = (t, w) => { const c = add(C1.slice(0, 3), AX, t), a = unit([AX[2], 0, -AX[0]]), b = [AX[1] * a[2] - AX[2] * a[1], AX[2] * a[0] - AX[0] * a[2], AX[0] * a[1] - AX[1] * a[0]], at = (u, s) => { const g = u * TAU, d = add(a.map((v) => v * Math.cos(g)), b, Math.sin(g)), q0 = add(c, AX, s); let r = 90; for (let i = 0; i < 40; i++) { const f = F0(...add(q0, d, r)); r -= f; if (Math.abs(f) < 0.01) break; } return add(q0, d, r + CT + 0.25); };
  return surf({ name: 'ink', nu: 96, nv: 2, closed: true, mat: S.ink, line: 0, ref: [c[0], Y(c[1]), c[2]], S: (u, v) => { const q = at(u, (v - 0.5) * w); return [q[0], Y(q[1]), q[2]]; } }); };

// ---------- 光 ----------
export const BURN = { uT: { value: 0 }, uK: { value: 1 } };
const hash = (i) => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
/** 從嘴裡湧出來的光，外形照技能圖描（像素；第三個數 1＝尖角）。上緣藏在兩瓣後面，下緣藏在下巴後面，中間有一滴掛到下巴外面；左邊往下拖一條長尾巴。
 *  永遠面向鏡頭的一片，邊在著色器裡算，黑線才會一樣細。圖上右半邊一直接到黑犬身上，這裡收成撕開的邊，放狗的時候由 burst.js 的光接過去 */
const FC = [-2, 96, 88], DRIP = [[277, 1400], [276, 1436], [278, 1450], [286, 1469], [296, 1497, 1], [307, 1474], [322, 1455], [346, 1441], [372, 1428], [350, 1404]], FLAME = [[175, 1120], [240, 1085], [302, 1040], [370, 1080], [430, 1125], [520, 1135], [620, 1130], [700, 1142], [776, 1186, 1], [752, 1206], [738, 1230, 1], [768, 1270, 1], [738, 1280], [712, 1300, 1], [742, 1354, 1], [706, 1346], [668, 1350, 1], [662, 1402, 1], [634, 1398], [606, 1428, 1], [598, 1442, 1], [566, 1442], [537, 1456, 1], [530, 1430], [520, 1414], [500, 1434], [450, 1454], [400, 1463], [345, 1464, 1], [300, 1462], [254, 1450], [226, 1432], [200, 1396, 1], [182, 1402], [160, 1411], [136, 1421, 1], [126, 1442], [116, 1468], [106, 1496, 1], [115, 1524], [127, 1548, 1], [112, 1552], [97, 1559, 1], [86, 1530], [75, 1505], [70, 1475], [65, 1440], [60, 1405], [55, 1377, 1], [95, 1359], [128, 1343], [152, 1324], [167, 1304], [172, 1282], [169, 1258], [160, 1232], [149, 1207, 1], [163, 1182], [174, 1155]];
/** 尖角之間用平滑的曲線接起來 */
function flamePts(L) { const o = VR.px(FC), Q = L.map(([x, y, k]) => [(x - o[0]) * VR.s, -(y - o[1]) * VR.s, k]), n = Q.length, out = []; for (let i = 0; i < n; i++) { const b = Q[i], c = Q[(i + 1) % n], a = b[2] ? b : Q[(i + n - 1) % n], d = c[2] ? c : Q[(i + 2) % n], m = Math.max(1, Math.min(3, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3.2))); for (let j = 0; j < m; j++) { const t = j / m, h = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); out.push(new THREE.Vector2(h(0), h(1))); } } return out; }
function flare() {
  /* 往鏡頭靠多少：下排牙和下巴的地方往後讓（它們在光的前面），右上角躲到臉頰後面，外圈的下半往前 */
  const push = `float push(vec2 p){ float r=length(p), jaw=smoothstep(-5.,-13.,p.y)*smoothstep(42.,34.,abs(p.x+2.)); return mix(18.*smoothstep(32.,54.,r)*smoothstep(12.,-8.,p.y),-12.5+.145*p.x,jaw)-32.*smoothstep(38.,48.,p.x)*smoothstep(6.,14.,p.y); }`;
  const one = (L, front, seg) => { const P = flamePts(L), n = P.length, M = front ? 0 : 5, box = P.reduce((b, p) => [Math.min(b[0], p.x - M), Math.min(b[1], p.y - M), Math.max(b[2], p.x + M), Math.max(b[3], p.y + M)], [1e3, 1e3, -1e3, -1e3]), g = new THREE.PlaneGeometry(box[2] - box[0], box[3] - box[1], seg, seg); g.translate((box[0] + box[2]) / 2, (box[1] + box[3]) / 2, 0);
    const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...BURN, uF: { value: P } }, vertexShader: `uniform float uK; varying vec2 vQ; ${push} void main(){ vQ=position.xy; vec4 q=modelViewMatrix*vec4(${FC.map((v) => v.toFixed(1)).join(',')},1.); float k=length(modelViewMatrix[0].xyz); q.xy+=position.xy*k*mix(.12,1.,uK); q.z+=k*uK*${front ? '16.' : 'push(position.xy)'}; gl_Position=projectionMatrix*q; }`,
      fragmentShader: `uniform float uT,uK; uniform vec2 uF[${n}]; varying vec2 vQ;
float sd(vec2 p){ float d=1e9, s=1.; vec2 a=uF[${n - 1}]; for(int i=0;i<${n};i++){ vec2 b=uF[i], e=a-b, w=p-b, q=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(q,q)); bvec3 c=bvec3(p.y>=b.y,p.y<a.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; a=b; } return -s*sqrt(d); }
void main(){ if(uK<.02) discard; float r=length(vQ), far=smoothstep(34.,64.,r); vec2 q=vQ+far*vec2(1.5*sin(uT*9.+vQ.y*.16)+.8*sin(uT*17.+vQ.y*.31+vQ.x*.1),1.2*sin(uT*11.+vQ.x*.15+1.7)); // 火舌的尖端晃得比較多
  float d=sd(q), w=max(fwidth(q.x)+fwidth(q.y),1e-3)*.6; if(d<0.) discard; vec3 c=mix(vec3(.905,.825,.325),vec3(.72,.62,.25),smoothstep(34.,84.,vQ.x)); c=mix(c,vec3(.84,.745,.29),smoothstep(-34.,-56.,vQ.x)); c=mix(vec3(.10,.075,.02),c,max(smoothstep(1.35-w,1.35+w,d),${front ? 'smoothstep(-28.5,-27.5,vQ.y)' : '0.'})); gl_FragColor=vec4(c,1.); }` })));
    m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.userData.noFall = true; m.frustumCulled = false; return m; };
  return [one(FLAME, false, 96), one(DRIP, true, 1)]; // 第二片：從牙床掛到下巴外面的那一滴，上緣和大片的光同色，看不出接縫
}
/** 旁邊飄著的小菱形火星（官方圖有好幾顆） */
function sparks(n = 14) { const P = [], C = [], I = []; for (let i = 0; i < n; i++) { const b = P.length / 3; for (const [x, y] of [[0, 1.25], [0.72, 0], [0, -1.25], [-0.72, 0]]) { P.push(x, y, i); C.push(hash(i), hash(i + 20), hash(i + 60)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: BURN, vertexShader: 'attribute vec3 aH; uniform float uT,uK; varying vec2 vQ; varying float vS; void main(){ float t=fract(uT*mix(.35,.7,aH.x)+aH.y), a=3.0+aH.z*3.4+t*.5, r=mix(84.,190.,t)*mix(.8,1.2,aH.x); vec3 c=vec3(cos(a)*r,112.+sin(a)*r*.7+t*46.,96.+(aH.y-.5)*90.+t*40.); float s=mix(5.,12.,aH.x)*sin(3.14159*pow(t,.7))*uK; vS=s; vQ=position.xy; vec4 q=modelViewMatrix*vec4(c,1.); q.xy+=position.xy*s*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec2 vQ; varying float vS; void main(){ if(vS<.4) discard; float e=abs(vQ.x)/.72+abs(vQ.y)/1.25; gl_FragColor=vec4(mix(vec3(.90,.78,.28),vec3(.12,.09,.03),step(1.-1.5/vS,e)),1.); }' }))); m.name = 'prop'; m.userData.prop = m.material.userData.prop; m.userData.noFall = true; m.frustumCulled = false; return m; }

/** 銀扣：貼在 p 這裡、面朝 n，w×h 的方框 */
function buckle(p, n, w, h, spin) { const s = new THREE.Shape(), q = (o, a, b, r) => { o.moveTo(-a + r, -b); o.lineTo(a - r, -b); o.quadraticCurveTo(a, -b, a, -b + r); o.lineTo(a, b - r); o.quadraticCurveTo(a, b, a - r, b); o.lineTo(-a + r, b); o.quadraticCurveTo(-a, b, -a, b - r); o.lineTo(-a, -b + r); o.quadraticCurveTo(-a, -b, -a + r, -b); }, hole = new THREE.Path(); q(s, w / 2, h / 2, 3); q(hole, w / 2 - 3.2, h / 2 - 3.2, 1.6); s.holes.push(hole);
  const z = new V(...n), x = new V().crossVectors(new V(0, 1, 0), z).normalize(), y = new V().crossVectors(z, x), m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(...add(p, n, 1.2)).multiply(new THREE.Matrix4().makeRotationZ(spin)); solid(new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.7, bevelSegments: 2, curveSegments: 6 }), m, { mat: S.iron, line: 1, name: 'part' }); solid(new THREE.CylinderGeometry(1.2, 1.2, h * 0.62, 10), m.clone().multiply(new THREE.Matrix4().makeRotationZ(0.35).setPosition(1, 0, 3)), { mat: S.iron, line: 0.8, name: 'part' }); }
function build() {
  const m = nets(F, [-92, 30, -270], [100, 216, 134], 3.4, 5, 4); skin(F, 0, 0, 0, { net: m, mat: S.mint, name: 'part', line: 1.4 });
  const mA = nets(arms, [-72, -64, -168], [98, 106, -38], 3.2, 7, 10);   const [a, b, c] = [[850, 1070], [950, 1048], [1040, 945]].map(([x, y]) => hit(arms, VR.ray(x, y))), n = unit(cross(add(b, a, -1), add(c, a, -1))), k = Math.sign(n[1]) || 1, hem = (x, y, z) => (x < 20 ? y - 50 : k * dot(add([x, y, z], a, -1), n)); // 袖子：手臂上半截套著藍布，下緣斜斜的（圖上三個點定出來的平面）
  skin(arms, 0, 0, 0, { net: mA, mat: S.lit, name: 'part', line: 1.4 }); cut(mA, hem, CT, { mat: S.blue, name: 'part', line: 1.4, wall: S.ink }); isoline((x, y, z) => arms(x, y, z) - CT, mA, hem, 1.2, { mat: S.ink, k: 0.25 });
  cut(m, open, CT, { mat: S.blue, name: 'part', line: 1.4, wall: S.ink }); isoline((x, y, z) => F(x, y, z) - CT, m, open, 1.4, { mat: S.ink, k: 0.25 }); robuFace(F, m, 'open');
  cut(m, (x, y, z) => Math.min(-0.4 - cheek(x, y, z), z - 14, 150 - y), 0.45, { mat: S.light, name: 'light', line: 1.4 }); // 臉頰底下露出來的也是淡色
  robuEar([22.2, 145.6, -9.3], [48, 191.8, -24.4], 0.36, 30, S.blue, 1, 0.9, 0.95, 0.75); robuEar([-39.3, 147.4, -12.3], [-54, 192.1, -22.2], 0.40, 29, S.blue, -1, 0.9, 0.95, 0.75);
  // ---------- 縫線和布上的黑影 ----------
  ink([[185, 766, 10], [240, 738, 11], [320, 722, 11], [410, 722, 11], [490, 736, 11], [555, 757, 10], [594, 779, 9]]); ink([[408, 656, 8], [384, 682, 9], [367, 720, 9]]); ink([[232, 700, 6], [268, 682, 9], [320, 664, 10], [390, 653, 10], [460, 649, 10], [530, 654, 9]]); ink([[772, 806, 9], [790, 846, 9], [806, 900, 8], [815, 955, 8], [819, 1010, 8], [815, 1065, 8]]); // 頭套：兩眼上面一道、後緣一道（在兩耳中間和右耳外面看得到）、正中一道
  blob(F, VR, [[320, 688], [331, 700], [322, 722], [300, 728], [260, 735], [215, 752], [176, 776], [190, 752], [215, 724], [245, 704], [290, 692]], { mat: S.ink, name: 'ink', k: 2.1 }); blob(F, VR, [[188, 774], [225, 758], [262, 750], [287, 752], [283, 790], [281, 832], [250, 838], [215, 856], [186, 880], [180, 830]], { mat: S.ink, name: 'ink', k: 2.1 });
  hoop(BAND - 24, 2.0); blob(cloth, VR, [[488, 486], [462, 520], [430, 556], [402, 596], [384, 640], [418, 646], [451, 644], [454, 590], [462, 552], [476, 518]], { mat: S.ink, name: 'ink', k: 0.8, nv: 8 }); // 背心下襬的一條邊、兩耳中間落在背上的影子
  ink([[962, 478, 7], [940, 530, 7]]); blob(cloth, VR, [[962, 732], [968, 762], [956, 800], [932, 816], [940, 782], [951, 752]], { mat: S.ink, name: 'ink', k: 0.8 });
  { // 袖子的皺褶：黑的幾片、一道縫線，還有領口露出來的一點白
    const G = (x, y, z) => Math.min(cloth(x, y, z), arms(x, y, z) - CT), k = { mat: S.ink, name: 'ink', k: 0.7 };
    for (const b of [[[824, 938], [842, 912], [872, 891], [912, 880], [944, 877], [912, 899], [872, 918], [840, 936]], [[832, 958], [872, 942], [908, 924], [944, 905], [926, 934], [922, 962], [890, 988], [852, 1018], [834, 1044], [830, 1000]], [[926, 948], [942, 926], [966, 911], [996, 899], [980, 922], [954, 940]], [[838, 1062], [866, 1040], [898, 1026], [896, 1048], [898, 1064], [868, 1072]]]) blob(G, VR, b, k);
    draw(G, VR, [[1042, 742, 6], [1012, 790, 8], [972, 838, 8], [938, 872, 7]], k); for (const [b, w] of [[[[798, 872], [828, 864], [855, 884], [845, 908], [831, 920], [820, 912]], [[806, 874], [828, 870], [847, 885], [840, 902], [832, 908], [834, 892], [815, 887]]], [[[800, 1056], [828, 1048], [856, 1062], [838, 1076]], [[808, 1058], [828, 1053], [847, 1063], [836, 1070]]]]) { blob(cloth, VR, b, k); blob(cloth, VR, w, { mat: S0.eye, name: 'part', k: 1.1 }); } } // 領口的白
  for (const l of [[[884, 1512, 9], [892, 1560, 9]], [[990, 1494, 9], [984, 1546, 9]]]) draw(arms, VR, l, { mat: S.ink, name: 'ink' });
  { const p = hit(cloth, VR.ray(1040, 590)), n = grad(cloth, ...p, 3); buckle(p, n, 17, 25, -0.25); }
  // ---------- 嘴：張到最大，裡面全是光 ----------
  robuBall([-2, 108, 60], [33, 41, 32], S.mouth, { line: 0 });
  { // 下巴：半個橢球，牙床就是切口。外緣和內緣都照圖上那道月牙解出來的（差 4 像素以內）；裡面滿到牙床的高度都是光
    const C = [-9.4, 73.3, 67.2], R = [37.3, 16.1, 35.6], L = 3.8, h = Math.sqrt(1 - (L / R[1]) ** 2), c = Math.cos(0.224), q = Math.sin(0.224), at = (x, v, w) => [C[0] + x, C[1] + v * c - w * q, C[2] + v * q + w * c];
    const jaw = (x, y, z) => { const b = y - C[1], a = z - C[2], v = b * c + a * q, w = a * c - b * q; return smax(ell(x - C[0], v, w, [0, 0, 0], R), v - L, 1.2); }; skin(jaw, [-52, 40, 24], [34, 100, 110], 2.6, { mat: S.light, name: 'part', line: 1.3, e: 3.5, sm: 5 });
    for (const [mat, g, k] of [[S.ink, 0.7, 0.5], [S.mouth, 1.9, 0.8]]) surf({ name: 'ink', nu: 48, nv: 4, closed: true, mat, line: 0, ref: P3(at(0, -60, 0)), S: (u, v) => P3(at(Math.sin(u * TAU) * (h * R[0] - g) * v, L + k, Math.cos(u * TAU) * (h * R[2] - g) * v)) });
    for (const [g, k, r] of [[-22, 12.6, 4.9], [40, 13, 5]]) robuFang(at(Math.sin(g * PI / 180) * h * R[0] * 0.9, L, Math.cos(g * PI / 180) * h * R[2] * 0.9), -1, k, r, 0.8, 1); }
  robuFang([-40, 130, 97.5], 3, -12, 5.6, 1.4, 1); robuFang([18, 122.6, 83.3], 5, -10, 7.6, 4, 1); // 上面兩顆牙，位置是圖上量的
}
/** 張嘴放光的羅布。burn(k)：光開多大（0 收起來～1）；tick(dt)：光在晃 */
export function robuOpen() { const G = assemble(build, 'robuopen'); G.add(...flare(), sparks()); return { G, burn: (k) => (BURN.uK.value = k), tick: (dt) => (BURN.uT.value += dt) }; }
