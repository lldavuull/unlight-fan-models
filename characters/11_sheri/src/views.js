// 檢視模式：表面（單選）、疊加（可複選）、相機與燈光、點選部件
import { THREE, U, LAMB } from './lib.js';
const B = { bg: { value: new THREE.Color(0xf4f2f6) }, range: { value: new THREE.Vector2(1, 10) }, line: { value: 0.5 }, px: { value: 2 } };
const VS = `attribute float aBias; varying vec3 vW,vV,vP; varying vec2 vUv; varying float vZ,vB; varying vec3 vO;
void main(){ vO=position; vZ=position.z; vUv=uv; vB=aBias; vW=normalize(mat3(modelMatrix)*normal); vV=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }`;
const FS = `varying vec3 vO; uniform int uMode; uniform float uDen; uniform vec3 uId,uBg,uLight; uniform vec2 uRange,uT; varying vec3 vW,vV,vP; varying vec2 vUv; varying float vZ,vB; ${LAMB}
vec3 heat(float t){ t=clamp(t,0.,1.); return clamp(vec3(1.5-abs(4.*t-3.),1.5-abs(4.*t-2.),1.5-abs(4.*t-1.)),0.,1.); }
void main(){ 
  float s=gl_FrontFacing?1.:-1.; vec3 w=normalize(vW)*s, v=normalize(vV)*s, f=normalize(cross(dFdx(vP),dFdy(vP))), c=vec3(1.), L=normalize(vec3(-.45,.65,.75));
  if(uMode==1||uMode==2){ vec3 n=uMode==2?f:v; float d=dot(n,L)*.5+.5; c=vec3(.80,.77,.74)*(.28+.80*d*d)+.10*pow(1.-max(n.z,0.),3.); }
  else if(uMode==3){ float d=max(dot(v,L),0.), h=pow(max(dot(v,normalize(L+vec3(0,0,1))),0.),40.); c=vec3(.50,.20,.15)*(.35+.9*d)+.75*h+vec3(.10,.14,.22)*pow(1.-max(v.z,0.),2.); }
  else if(uMode==4) c=v*.5+.5; else if(uMode==5) c=w*.5+.5; else if(uMode==16) c=f*.5+.5;
  else if(uMode==6){ vec2 g=vUv*vec2(16.); float k=mod(floor(g.x)+floor(g.y),2.); c=mix(vec3(vUv,.35),vec3(1.),k*.55); }
  else if(uMode==7) c=vec3(1.-clamp((-vP.z-uRange.x)/(uRange.y-uRange.x),0.,1.));
  else if(uMode==8) c=(gl_FrontFacing?vec3(.35,.55,.95):vec3(.95,.25,.22))*(.55+.45*abs(v.z));
  else if(uMode==9) c=uId*(.6+.4*max(v.z,0.));
  else if(uMode==10){ vec3 px=dFdx(vP),py=dFdy(vP); float k=dot(dFdx(v),px)/max(dot(px,px),1e-12)+dot(dFdy(v),py)/max(dot(py,py),1e-12); k*=.035; k=.5*k/(.25+abs(k)); c=k>0.?mix(vec3(.55),vec3(1.,.86,.45),k*2.):mix(vec3(.55),vec3(.10,.22,.55),-k*2.); }
  else if(uMode==11){ vec3 r=reflect(normalize(vP),v); c=vec3(smoothstep(-.12,.12,sin(r.y*26.)))*.9+.05; }
  else if(uMode==12) c=heat(uDen)*(.6+.4*max(v.z,0.));
  else if(uMode==13) c=vec3(.05); else if(uMode==14) c=vec3(lamb(w,uLight,1.)*.5+.5);
  else if(uMode==17){ float d=lamb(w*s,uLight,1.)+vB, e=lamb(w*s,uLight,0.)+vB; c=vec3(e<uT.y?.10:d>uT.x?.93:.55); }
  else if(uMode==15) c=uBg;
  gl_FragColor=vec4(c,1.); }`;
const XF = `varying vec3 vO; varying vec3 vV; varying vec2 vUv; varying float vZ; void main(){  float e=pow(1.-abs(normalize(vV).z),2.); gl_FragColor=vec4(.25,.12,.42,.05+.45*e); }`;
// 線與點：往鏡頭拉近一點點，不會跟表面打架，也不會透出背面
const LV = `uniform float uPx; varying vec2 vUv; varying float vZ; varying vec3 vO; void main(){ vO=position; vZ=position.z; vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); p.xyz*=1.-(.004/max(-p.z,.1)+.0003); gl_Position=projectionMatrix*p; gl_PointSize=uPx; }`;
const LF = `varying vec3 vO; uniform vec3 uC; uniform float uA; varying vec2 vUv; varying float vZ; void main(){  gl_FragColor=vec4(uC,uA); }`;

export const SURF = { // 名稱: [代號, 說明]
  上色: [0, '完成版：賽璐璐上色加描邊'], 固有色: [-1, '只看顏色，不含光影'], 光影分區: [17, '白＝亮面、灰＝暗面、黑＝深影'], 光影灰階: [14, '連續灰階光影，看明暗走向'],
  素模: [1, '灰模，看造型'], 平面著色: [2, '每個面單獨打光，看得出面數夠不夠'], 光澤: [3, '紅蠟材質，看表面起伏'], 斑馬紋: [11, '條紋越順，表面越平滑'], 曲率: [10, '黃＝凸、藍＝凹'],
  法線圖: [4, '視角空間法線（標準紫藍色）'], 世界法線: [5, '世界空間法線'], 面法線: [16, '沒有平滑的真實面法線'],
  點圖: [15, '只看頂點', 'pt'], 四邊線圖: [15, '四邊面布線', 'quad'], 三角圖: [15, '實際送進顯示卡的三角面', 'tri'], 透視: [-2, '半透明，看內部結構'],
  UV: [6, 'UV 棋盤格，看拉伸'], 深度: [7, '越近越白'], 正反面: [8, '藍＝正面、紅＝反面'], 部件: [9, '每個部件一種顏色'], 面密度: [12, '藍＝疏、紅＝密'], 剪影: [13, '只看外輪廓'],
};
export const OVER = { 三角線: 'tri', 四邊線: 'quad', 頂點: 'pt', 法線方向: 'nor' };

export function setupViews(root, scene, panel, api) {
  const meshes = root.children.filter((m) => m.isMesh), info = new Map(), names = [...new Set(meshes.map((m) => m.name))];
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  let lo = 1e9, hi = -1e9, denReady = false;
  const reg = (m) => { // 啟動時 O(1) 登記；表面積與面密度延遲到真的開啟「面密度／法線方向」時才算
    info.set(m, { d: null, a: null, mat: m.material, line: m.children.find((c) => c.name.endsWith('_line')), over: {} });
  };
  const calcArea = (m, o) => {
    if (o.a !== null) return;
    const p = m.geometry.attributes.position.array, ix = m.geometry.index?.array, n = tri(m.geometry) * 3; let a = 0;
    for (let i = 0; i < n; i += 3) { const [A, C, D] = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k) * 3), x = p[C] - p[A], y = p[C + 1] - p[A + 1], z = p[C + 2] - p[A + 2], u = p[D] - p[A], v = p[D + 1] - p[A + 1], w = p[D + 2] - p[A + 2]; a += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2; }
    o.a = a; o.d = Math.log10(n / 3 / Math.max(a, 1e-3)); lo = Math.min(lo, o.d); hi = Math.max(hi, o.d);
  };
  const ensureDensity = () => {
    if (denReady) return;
    for (const [m, o] of info) calcArea(m, o);
    for (const [, o] of info) if (o.dbg) o.dbg.uniforms.uDen.value = (o.d - lo) / Math.max(1e-6, hi - lo);
    denReady = true;
  };
  meshes.forEach(reg);
  const debug = (m) => info.get(m).dbg ??= (new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, vertexShader: VS, fragmentShader: FS,
    uniforms: { uMode: { value: 1 }, uDen: { value: denReady ? (info.get(m).d - lo) / Math.max(1e-6, hi - lo) : 0.5 }, uId: { value: new THREE.Color().setHSL((names.indexOf(m.name) * 0.61803) % 1, 0.62, 0.6) }, uBg: B.bg, uRange: B.range, uLight: U.uLight, uBack: U.uBack, uT: { value: info.get(m).mat.uniforms?.uT ? info.get(m).mat.uniforms.uT.value.clone() : new THREE.Vector2(-9, -9) } } }));
  const xray = (m) => info.get(m).xr ??= new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: VS, fragmentShader: XF, uniforms: {} });
  const edges = (g, quad) => { // 參數曲面每兩個三角形是一個四邊形（a,b,c / b,d,c），對角線是 b-c
    const n = tri(g) * 3, ix = g.index?.array, at = (i) => (ix ? ix[i] : i), E = [];
    for (let i = 0; i < n;) { const a = at(i), b = at(i + 1), c = at(i + 2);
      if (i + 5 < n && at(i + 3) === b && at(i + 5) === c) { const d = at(i + 4); E.push(a, b, a, c, b, d, c, d); if (!quad) E.push(b, c); i += 6; } else { E.push(a, b, b, c, c, a); i += 3; } }
    return E; };
  const inkOf = { tri: [0.1, 0.25, 0.85], quad: [0.42, 0.08, 0.5], pt: [0.85, 0.12, 0.25] };
  const overlay = (m, k) => { const o = info.get(m); if (o.over[k]) return o.over[k]; const g = m.geometry, h = new THREE.BufferGeometry(); let r;
    if (k === 'nor') { calcArea(m, o); const p = g.attributes.position, q = g.attributes.normal, st = Math.max(1, Math.ceil(p.count / Math.min(1500, Math.max(12, o.a / 30)))), P = [], C = [];
      for (let i = 0; i < p.count; i += st) { const N = [q.getX(i), q.getY(i), q.getZ(i)], X = [p.getX(i), p.getY(i), p.getZ(i)]; P.push(...X, ...X.map((x, j) => x + N[j] * 5)); const c = N.map((x) => x * 0.5 + 0.5); C.push(...c, ...c); }
      h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); r = new THREE.LineSegments(h, new THREE.LineBasicMaterial({ vertexColors: true }));
    } else { h.setAttribute('position', g.attributes.position); if (g.attributes.uv) h.setAttribute('uv', g.attributes.uv); if (k !== 'pt') h.setIndex(edges(g, k === 'quad'));
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: LV, fragmentShader: LF, uniforms: { uC: { value: new THREE.Vector3(...inkOf[k]) }, uA: k === 'pt' ? { value: 0.9 } : B.line, uPx: B.px } });
      r = k === 'pt' ? new THREE.Points(h, mat) : new THREE.LineSegments(h, mat); }
    r.name = m.name + '_' + k; r.raycast = () => {}; r.layers.mask = m.layers.mask; m.add(r); return (o.over[k] = r); };

  let cur = '上色'; const on = new Set(), cels = new Map(); for (const { mat } of info.values()) if (mat.uniforms?.uT) cels.set(mat, mat.uniforms.uT.value.clone());
  const note = document.createElement('p');
  const apply = () => { const [id, text, own] = SURF[cur], want = new Set(on); if (own) want.add(own);
    if (id === 12) ensureDensity();
    if (id !== 0 || on.size) api.onStop?.(); // 看結構用的材質和疊加的線不會跟著動作走：丟到一半先收掉
    if (id !== 0) api.onSurface?.(cur);
    for (const [mat, t] of cels) id === -1 ? mat.uniforms.uT.value.set(-9, -9) : mat.uniforms.uT.value.copy(t);
    const keep = id === 0 && api.isDressed?.(); // 精緻渲染、柔和上色自己管材質
    for (const [m, o] of info) { if (!keep) m.material = id > 0 ? debug(m) : id === -2 ? xray(m) : o.mat; if (id > 0) m.material.uniforms.uMode.value = id; if (o.line) o.line.visible = id === 0;
      for (const k of Object.values(OVER)) { if (want.has(k)) overlay(m, k).visible = true; else if (o.over[k]) o.over[k].visible = false; } }
    if (id === 0) api.onColor?.(); note.textContent = text; for (const b of panel.querySelectorAll('[data-s]')) b.classList.toggle('on', b.dataset.s === cur); for (const b of panel.querySelectorAll('[data-o]')) b.classList.toggle('on', on.has(OVER[b.dataset.o])); };
  const el = (t, p, txt) => { const e = document.createElement(t); if (txt) e.textContent = txt; p.appendChild(e); return e; };
  const sec = (t) => { el('h4', panel, t); return el('div', panel); }, but = (p, t, f) => { const b = el('button', p, t); b.onclick = () => f(b); return b; };
  const s1 = sec('表面'); for (const k in SURF) but(s1, k, () => { cur = k; apply(); }).dataset.s = k; panel.appendChild(note);
  const s2 = sec('疊加（可複選）'); for (const k in OVER) but(s2, k, () => { const v = OVER[k]; on.has(v) ? on.delete(v) : on.add(v); apply(); }).dataset.o = k;
  const s3 = sec('相機與燈光'), st = { ortho: false };
  but(s3, '正交投影', (b) => b.classList.toggle('on', (st.ortho = !st.ortho)));
  const grid = new THREE.GridHelper(24, 24, 0x888899, 0xc4c0cc); grid.position.y = root.position.y; grid.visible = false; scene.add(grid); but(s3, '地面網格', (b) => b.classList.toggle('on', (grid.visible = !grid.visible)));
  const bgs = [0xf4f2f6, 0x8a8a8e, 0x1d1b22]; let bi = 0; but(s3, '背景深淺', () => { B.bg.value.set(bgs[(bi = (bi + 1) % 3)]); scene.background.copy(B.bg.value); });
  but(s3, '存成圖片', () => api.canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `sheri_${cur}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }));
  const lab = el('label', panel, '燈光方向 '), sl = el('input', lab); sl.type = 'range'; sl.min = -180; sl.max = 180; sl.value = 0; sl.oninput = () => { api.light.yaw = (sl.value * Math.PI) / 180; api.onChange?.(); };
  const labP = el('label', panel, '燈光仰角 '), slP = el('input', labP); slP.type = 'range'; slP.min = -85; slP.max = 85; slP.value = 33;
  slP.oninput = () => { api.light.pitch = (slP.value * Math.PI) / 180; api.light.under = slP.value < 0; api.onChange?.(); };
  const syncLight = () => { slP.value = Math.round((api.light.pitch * 180) / Math.PI); };
  // 點選部件：看名稱與面數，可單獨顯示或一鍵隱藏衣服／隱藏外裙
  el('h4', panel, '部件資訊'); const pi = el('p', panel), s4 = el('div', panel); let pick = null;
  const F = (n) => Math.round(n).toLocaleString('en-US'), total = `全身 ${F(meshes.reduce((a, m) => a + tri(m.geometry), 0))} 三角面、${F(meshes.reduce((a, m) => a + m.geometry.attributes.position.count, 0))} 頂點、${meshes.length} 個部件`;
  pi.textContent = total + '。點一下模型看單一部件。';
  const only = (f) => { for (const m of meshes) m.traverse((c) => (f(m) ? c.layers.enable(0) : c.layers.disable(0))); };
  const headCut = meshes.findIndex((m) => m.name === 'torso_front' || m.name === 'jacket_side');
  const waistCut = meshes.findIndex((m, k) => k >= headCut && m.name === 'peplum');
  const bloomerCut = meshes.findIndex((m, k) => k >= waistCut && m.name === 'bloomer');
  const headSet = new Set(meshes.slice(0, headCut));
  const skirtSet = new Set(meshes.slice(waistCut, bloomerCut));
  const keepInner = new Set(['body', 'palm', 'finger']);
  let mode = 'all';
  const showForMode = (m) => {
    if (m.userData.replaced) return false;
    if (mode === 'body') return headSet.has(m) || keepInner.has(m.name);
    if (mode === 'noskirt') return !skirtSet.has(m);
    if (mode === 'solo' && pick) return m.name === pick.name;
    return true;
  };
  but(s4, '單獨顯示', () => { if (!pick) return; setMode('solo'); });
  const bBody = but(s4, '隱藏衣服', () => (api.onToggleBody ? api.onToggleBody() : setMode(mode === 'body' ? 'all' : 'body')));
  const bSkirt = but(s4, '隱藏外裙', () => setMode(mode === 'noskirt' ? 'all' : 'noskirt'));
  but(s4, '全部顯示', () => setMode('all'));
  const setMode = (next) => {
    if (next === 'body') api.onBeforeBody?.();
    mode = next;
    only(showForMode);
    bBody.classList.toggle('on', mode === 'body');
    bBody.textContent = mode === 'body' ? '顯示衣服' : '隱藏衣服';
    bSkirt.classList.toggle('on', mode === 'noskirt');
    api.onMode?.(mode);
  };
  const ray = new THREE.Raycaster(); let dn = null; api.canvas.addEventListener('pointerdown', (e) => (dn = [e.clientX, e.clientY]));
  const pickAt = (x, y) => { ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), api.camera()); const h = ray.intersectObjects(meshes.filter((m) => m.visible && !m.userData.replaced), false)[0]; pick = h?.object ?? null; if (!pick) return (pi.textContent = total + '。');
    const same = meshes.filter((m) => m.name === pick.name && !m.userData.replaced); return (pi.textContent = `${pick.name}：${F(tri(pick.geometry))} 三角面、${F(pick.geometry.attributes.position.count)} 頂點` + (same.length > 1 ? `（同名 ${same.length} 件，共 ${F(same.reduce((a, m) => a + tri(m.geometry), 0))} 面）` : '')); };
  api.canvas.addEventListener('pointerup', (e) => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 4) pickAt(e.clientX, e.clientY); });
  apply();
  const plain = () => SURF[cur][0] === 0 && !on.size; window.setView = (s, o = []) => { cur = s; on.clear(); o.forEach((k) => on.add(OVER[k])); apply(); }; window.pickAt = pickAt;
  return { st, syncLight, plain, setMode, getMode: () => mode, /** 有零件被收起來或拿出來了 */ refresh: () => only(showForMode), toggleBody: () => setMode(mode === 'body' ? 'all' : 'body'), toggleSkirt: () => setMode(mode === 'noskirt' ? 'all' : 'noskirt'), adopt(ms) { for (const m of ms) { meshes.push(m); if (!m.userData.fullBody) headSet.add(m); if (!names.includes(m.name)) names.push(m.name); reg(m); if (denReady) calcArea(m, info.get(m)); if (m.material.uniforms?.uT && !cels.has(m.material)) cels.set(m.material, m.material.uniforms.uT.value.clone()); const ok = showForMode(m); m.traverse((c) => (ok ? c.layers.enable(0) : c.layers.disable(0))); } apply(); }, tick(dist, size = dist) { const h = size * 0.13; B.range.value.set(Math.max(0.05, dist - h), dist + h); B.line.value = Math.min(0.75, Math.max(0.12, 5 / size)); B.px.value = Math.min(5, Math.max(1.2, 30 / size)) * api.dpr; } };
}
