// 千禧年畫風：2000 年前後美術畫集的上色。近黑的細墨線、順著髮束的成排髮絲線、噴筆拉出來的直條高光、暖黃皮膚配橘色影子、大塊近黑的布配緞面反光、眉毛和眼皮線透過瀏海。
// 顏色和亮暗的比例是從當年的畫集掃描圖量出來的，雪莉自己的配色（黃綠髮、琥珀眼、紫禮服）不變。全部用程式算，沒有貼圖；光固定在畫面左上，外觀不隨視角改變。
// 要調整：每種質料的顏色改 PAL（單位 0～255），墨線改 LINE，髮絲線的疏密改 HAIR，眼睛在 EYE。
import { THREE, U, LAMB, GROUND } from '../lib.js';
import { classify, spans, flowFrame } from '../fine/fine.js';
import { G as SOFT, V3, key, full, tall, parts } from '../soft/soft.js';
/** 每種質料：hi 反光、b 亮部、s 影子、d 最深處；t 明暗界線往哪邊推（正＝影子變多）；grain 反光被布紋切開多少；ref 平常畫法的底色與影子（同一種質料裡顏色不同的零件，照比例換） */
const PAL = {
  skin: { hi: [255, 254, 238], b: [255, 243, 212], s: [247, 200, 142], d: [206, 134, 84], ref: [[252, 240, 226], [224, 191, 163]], t: 0.02, grain: 0 },
  hair: { hi: [255, 255, 238], b: [192, 199, 104], s: [138, 142, 64], d: [82, 80, 34], ref: [[214, 222, 132], [168, 175, 95]], t: 0, grain: 0 },
  velvet: { hi: [156, 116, 184], b: [60, 33, 80], s: [23, 12, 31], d: [12, 7, 16], ref: [[116, 59, 150], [78, 37, 108]], t: 0.16, grain: 1 },
  taffeta: { hi: [198, 172, 216], b: [112, 82, 140], s: [50, 32, 70], d: [22, 13, 31], ref: [[152, 110, 184], [108, 70, 146]], t: 0.08, grain: 1 },
  white: { hi: [255, 255, 255], b: [252, 250, 253], s: [176, 164, 192], d: [82, 70, 100], ref: [[240, 239, 245], [196, 190, 210]], t: -0.02, grain: 0.45 },
  leather: { hi: [220, 184, 170], b: [94, 62, 64], s: [44, 25, 30], d: [18, 10, 14], ref: [[132, 97, 121], [92, 62, 86]], t: 0.10, grain: 0.6 },
  patent: { hi: [236, 222, 250], b: [66, 34, 92], s: [25, 12, 36], d: [10, 6, 14], ref: [[116, 59, 150], [78, 37, 108]], t: 0.12, grain: 0.3 },
  metal: { hi: [255, 255, 255], b: [184, 174, 188], s: [92, 80, 98], d: [32, 24, 38], ref: [[186, 185, 188], [122, 119, 128]], t: 0, grain: 0 },
  iron: { hi: [252, 250, 255], b: [170, 163, 174], s: [92, 84, 102], d: [30, 24, 36], ref: [[164, 162, 166], [126, 122, 131]], t: 0.04, grain: 0 },
  cord: { hi: [255, 160, 156], b: [186, 30, 52], s: [102, 10, 32], d: [44, 4, 14], ref: [[198, 38, 76], [140, 20, 52]], t: 0, grain: 0 },
  rubber: { hi: [150, 128, 134], b: [62, 48, 56], s: [28, 19, 28], d: [11, 7, 12], ref: [[84, 74, 90], [54, 45, 60]], t: 0.05, grain: 0.3 },
};
/** 墨：黑影用近黑（只帶一點點該質料的顏色），線再深一點 */
const INK = { skin: [52, 28, 20], hair: [26, 24, 10], velvet: [12, 7, 16], taffeta: [24, 13, 34], white: [58, 48, 74], leather: [20, 11, 16], patent: [9, 5, 13], metal: [30, 22, 34], iron: [22, 17, 26], cord: [52, 6, 18], rubber: [11, 7, 12], flat: [28, 14, 14] };
const LINE = { skin: [44, 22, 16], hair: [28, 25, 10], velvet: [9, 5, 12], taffeta: [20, 10, 28], white: [40, 32, 50], leather: [18, 9, 13], patent: [8, 4, 11], metal: [24, 18, 28], iron: [18, 13, 22], cord: [40, 5, 14], rubber: [9, 6, 10], flat: [26, 13, 12] };
/** 髮絲線：gap 每幾個單位留一條線的位置、w 線寬（單位，遠看不細於一個像素）；band 反光帶在哪裡、多長 */
const HAIR = { gap: 2.3, w: 0.86 };
/** 全部材質共用。uRes：畫面高幾個像素（線寬要用） */
export const G = { ...SOFT, uRes: { value: 1000 }, uLineK: U.uLine };
const NOISE = `float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const VERT = `attribute float aBias; varying vec3 vN,vP; varying float vA,vY,vPx; varying vec2 vUv; uniform float uRes;
#ifdef FLOW
attribute vec4 aFlow; varying vec4 vFl;
#endif
void main(){ vY=position.y; vP=position; vN=normalize(mat3(modelMatrix)*normal); vA=aBias; vUv=uv;
#ifdef FLOW
  vFl=aFlow;
#endif
  vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; float sc=length(modelViewMatrix[0].xyz); bool flatCam=projectionMatrix[3][3]>.5; vPx=(flatCam?1.:-m.z)/projectionMatrix[1][1]/sc*2./uRes;
#ifdef OVER
  { vec4 p=m; p.xyz+=(flatCam?vec3(0.,0.,1.):-normalize(p.xyz))*float(OVER)*sc; p=projectionMatrix*p; gl_Position.z=p.z/p.w*gl_Position.w; } // 眉毛、眼皮線：深度往鏡頭拉近，隔著瀏海也看得到
#endif
}`;
const HEADER = `precision highp float; uniform vec3 uHi,uB,uS,uD,uB2,uS2,uI,uLight,uHC; uniform mat3 uHR; uniform vec2 uT,uR,uLen; uniform float uBk,uFill,uLK,uSeed,uAlpha,uGrain; varying vec3 vN,vP; varying float vA,vY,vPx; varying vec2 vUv;
#ifdef FLOW
varying vec4 vFl; uniform vec4 uFl;
#endif
${LAMB} ${NOISE}
/** 筆的粗細：w 單位寬的線在畫面上是幾個像素（和描邊同一套：遠看維持原寬，靠近收細） */
float nib(float w){ float h=vPx*500.; return w*pow(clamp(h/500.,.004,1.),.35)/vPx; }`;
const STRANDS = `
/** 三格一組：這一組是墨線多（1）還是留白給高光（0） */
float bunch(float i,float s){ return h1(floor((i+s)/3.)*7.7+s*5.3); }
/** 一束頭髮上的髮絲線。k 橫向 -1～1、v 沿髮束 0 根～1 尖、n 全寬幾格、s 第幾束、w 線寬（像素）。線成組：組裡密、組和組之間留白；有的從髮根往下畫、有的從髮尖往上畫。回傳墨量 0～1 */
float pen(float k,float v,float n,float s,float w){ float x=(k*.5+.5)*n, fw=max(fwidth(x),1e-5), o=0., i0=floor(x);
  for(int j=-1;j<=1;j++){ float i=i0+float(j); if(i<0.||i>=n) continue; float a=h1(i*3.17+s*11.3), b=h1(i*5.71+s*7.9+2.), c=h1(i*9.13+s*3.1+5.), e=abs((i+.5)/n*2.-1.), g=bunch(i,s); if(a>mix(.10,.92,smoothstep(.25,.75,g))+.55*smoothstep(.55,.95,e)) continue;
    bool dn=c<.40, up=c>=.40&&c<.72; float x0=i+.5+(b-.5)*.8+(c-.5)*.9*(v-.5), v0=up?mix(.36,.74,b):-.05, v1=dn?mix(.24,.66,b):1.04, t=(v-v0)/(v1-v0); if(t<0.||t>1.) continue;
    float ta=dn?1.-t*t:up?smoothstep(0.,.45,t):1.-.35*exp(-pow((v-.45)/.15,2.)), W=w*ta*mix(.62,1.35,a); o=max(o,clamp(W*.5+.5-abs(x-x0)/fw,0.,1.)*min(1.,W*1.3)); }
  return o*smoothstep(1.4,3.2,1./fw); }
/** 白筆拉的髮絲：很少，細而長，壓在墨線上面 */
float white(float k,float v,float n,float s,float w){ float x=(k*.5+.5)*n+.37, fw=max(fwidth(x),1e-5), i=floor(x), a=h1(i*4.41+s*2.7+9.), b=h1(i*8.3+s*6.1); if(a>.17) return 0.; float v0=mix(.02,.40,b), t=(v-v0)/mix(.30,.55,a*5.); if(t<0.||t>1.) return 0.; float W=w*.8*sin(t*3.14159); return clamp(W*.5+.5-abs(x-i-.5-(b-.5)*.6*(v-.4))/fw,0.,1.)*min(1.,W*1.2)*smoothstep(1.4,3.2,1./fw); }
/** 噴筆拉出來的直條高光：落在墨線少的那幾組，順著髮絲拉長，兩頭收尖。y：離兩段最亮處各多遠（反光帶的半長＝1） */
float shine(float k,vec2 y,float n,float s){ float x=(k*.5+.5)*n, o=0., i0=floor(x);
  for(int j=-2;j<=2;j++){ float i=i0+float(j), g=bunch(i,s), a=h1(i*2.3+s), b=h1(i*4.9+s*1.7), c=h1(i*7.7+s*2.9), L=mix(.55,1.6,c)*mix(1.25,.45,g), q=min(abs(y.x-(b-.5)*.7),abs(y.y-(a-.5)*.7)+.15)/L, r=mix(.8,2.1,a)*sqrt(max(0.,1.-q*q)), d=abs(x-(i+.5+(b-.5)*.6)); if(r<=0.||d>=r) continue; o+=pow(1.-d/r,1.25)*(1.-q*q)*mix(1.05,.10,smoothstep(.2,.8,g)); }
  return min(o,1.)*smoothstep(1.,.78,abs(k)); }`;
/** 布的反光與影子的邊：一欄一欄順著布的方向，每一欄一邊是硬邊、另一邊慢慢淡掉，頭尾收成尖的。q 布面座標（單位）、S 這裡該有多少（0～1）、p 欄寬。回傳 0～1 */
const WEDGE = `
float wedge(vec2 q,float S,float p,float s){ float X=q.x/p+s*.37+(vn(q*vec2(.021,.0065)+s)-.5)*1.5, i=floor(X), f=X-i, r=h1(i*3.3+s), T=S*mix(.55,1.25,r)+(vn(vec2(i*7.1+s,q.y*.016+r*9.))-.5)*.75*smoothstep(0.,.25,S)*smoothstep(1.4,.7,S); if(r>.5) f=1.-f; float e=1.-T, aa=max(fwidth(X)*1.2,.012); return smoothstep(e,e+.62,f)*smoothstep(1.,1.-max(aa,.05),f)*step(.001,T)+smoothstep(1.05,1.5,T); }`;
const FRAG = `${HEADER} ${STRANDS} ${WEDGE}
void main(){ vec3 n=normalize(vN); float g=smoothstep(uR.x,uR.y,vY), l=lamb(n,uLight,uBk); vec3 b=mix(uB,uB2,g), s=mix(uS,uS2,g), N=vec3(n.x,n.y,abs(n.z)), c; if(n.z<0.) l=max(l,lamb(N,uLight,uBk)-.20*smoothstep(0.,-.3,n.z)); // 背面：同一盞燈繞到後面，暗一點
#ifdef STILL
  float d=vA+uLK*(l-.42)+uFill, e=d;
#else
  float d=l+vA+uFill, e=max(lamb(n,uLight,0.),lamb(N,uLight,0.)-.20)+vA+uFill;
#endif
#ifdef SKIN
  { float k=smoothstep(-.10,.62,d-uT.x+.12); c=mix(s,b,k); c=mix(uD,c,smoothstep(uT.y-.18,uT.y+.12,e)); c=mix(c,uHi,smoothstep(.62,1.,k)*.55); }
#ifdef FACE
  { vec3 p=uHR*(vP-uHC); float x=abs(p.x), w=0.; // 臉：噴筆從髮際、臉側、下顎往中間淡掉，中央留一片亮
    { float a=.78*smoothstep(12.,46.,p.y), b1=.80*smoothstep(8.,62.,x*.92-p.z*.38+max(0.,-p.y-10.)*.22), d1=.46*smoothstep(-46.,-84.,p.y); w=1.-(1.-a)*(1.-b1)*(1.-d1); } c=mix(c,s,w);
    c=mix(c,uHi,.7*exp(-(pow((p.x+10.)/26.,2.)+pow((p.y+8.)/22.,2.)))*step(20.,p.z));
    float f=step(18.,p.z); c=mix(c,vec3(.976,.690,.470),.30*exp(-(pow((x-40.)/15.,2.)+pow((p.y+25.)/8.,2.)))*f); c=mix(c,vec3(.965,.600,.370),.60*exp(-(pow((p.x+2.)/6.,2.)+pow((p.y+25.)/5.4,2.)))*step(52.,p.z)); }
#endif
#elif defined(HAIR)
  { float k=0., v=1.-vUv.y, N=4.; vec2 y=vec2(9.); bool on=HAIR>0; vec3 p=uHR*(vP-uHC); c=b;
#if HAIR==1
    on=vUv.x<.64; k=on?-cos(vUv.x/.64*3.14159):0.; N=uLen.x*.44; y.x=(p.y-(66.-.0024*p.x*p.x))/22.; c=mix(c,s,.85*smoothstep(80.,106.,p.y)+.62*smoothstep(40.,12.,p.y)); // 瀏海、鬢角
#elif HAIR==2
    k=cos(vUv.x*6.28318); N=uLen.x*.40; y=vec2(v-.25-.05*sin(uSeed*2.),v-.62-.06*sin(uSeed*3.1))*vec2(4.4,5.4); c=mix(c,s,.9*smoothstep(.14,.0,v)+.6*smoothstep(.60,1.,v)); c=mix(c,s,vUv.x>.5?.8:0.); // 馬尾
#endif
    float ed=on?abs(k):1.; c=mix(c,s,smoothstep(.55,1.,ed)*.62); c=mix(c,uD,smoothstep(.86,1.,ed)*.40);
    c=mix(c,s,(1.-smoothstep(uT.x-.20,uT.x+.12,d))*.92); c=mix(uD,c,smoothstep(uT.y-.1,uT.y+.1,e));
#ifdef FLOW
    { vec2 f=vFl.xy; bool top=vFl.w<-5.; float G=length(f), H=max(0.,G-uFl.w), J=H+uFl.z, ik=1.+H*H/J/uFl.y, A=mod(degrees(atan(f.y,f.x))-uFl.x+180.,360.)-180., z=top?0.:vFl.z, lv=1.85-z, lod=floor(lv), st=exp2(lod), X=(top?f.x:A*ik)/st, i=floor(X+.5), id=i*st, fw=max(fwidth(X),1e-5); // 後腦：順著髮流往髮圈走。線太擠的地方隔一條淡掉一條，疏密之間不會有斷層
      float a=h1(id*3.17), b2=h1(id*5.7+1.), g2=bunch(floor(id/3.),2.), al=(top?-f.y:G)*.0062+b2*3., W=nib(${HAIR.w.toFixed(2)})*mix(.7,1.3,h1(id*7.3))*(mod(i,2.)>.5?1.-smoothstep(.30,.95,lv-lod):1.), hit=step(a,mix(.45,.98,smoothstep(.25,.75,g2)))*smoothstep(.02,.30,abs(fract(al)-.5)*2.);
      W*=fw>.6?0.:hit; float ln=clamp(W*.5+.5-abs(X-i)/fw,0.,1.)*min(1.,W*1.3), r=dot(n,normalize(vec3(-.35,.80,.48*sign(n.z)))), sh=smoothstep(.55,.95,r)*smoothstep(.75,.15,g2)*smoothstep(.55,.0,abs(X-i))*(.4+.6*b2);
      c=mix(c,uHi,sh*.75); c=mix(c,uI,ln*.94); c=mix(uI,c,smoothstep(uT.y-.12,uT.y+.12,e)); }
#elif HAIR>0
    if(on){ float n2=max(3.,floor(N/${HAIR.gap.toFixed(2)}+.5)), lit=smoothstep(uT.x-.25,uT.x+.15,d); { float w=shine(k,y,n2,uSeed)*lit; c=mix(c,mix(b,uHi,.42),smoothstep(0.,.45,w)*.8); c=mix(c,uHi,smoothstep(.22,1.,w)*.97); } c=mix(c,uI,pen(k,v,n2,uSeed,nib(${HAIR.w.toFixed(2)}))*.95); c=mix(c,uHi,white(k,v,n2,uSeed,nib(${HAIR.w.toFixed(2)}))*.9*mix(.35,1.,lit)); }
#endif
  }
#else
  { vec2 q=vUv*uLen; float h=dot(N,normalize(uLight+vec3(0.,.16,.55))), G=uGrain;
    float a0=smoothstep(uT.x-.10,uT.x+.10,d), A=mix(smoothstep(uT.x-.05,uT.x+.05,d),clamp(wedge(q,1.45*smoothstep(uT.x-.26,uT.x+.24,d),34.,uSeed),0.,1.),G*.8), dk=smoothstep(uT.y-.16,uT.y+.10,e); c=mix(uD,mix(s,b,A),dk);
#if defined(BLADE)
    { vec2 p=vUv*100.; float t=clamp((p.y-54.)/203.,0.,1.), y=t+p.x*.0042, k=smoothstep(.62,.20,abs(y-.52)); c=mix(b,uHi,.55*k); c=mix(c,uS,.80*smoothstep(.34,.0,y)*step(0.,1.)); c=mix(c,uD,.55*smoothstep(.16,.0,y)); c=mix(c,uS,.70*smoothstep(.80,1.02,y)); { float f=fract(y*2.6+.12); c=mix(c,uHi,.95*smoothstep(0.,.015,f)*smoothstep(.20,.05,f)*smoothstep(.06,.2,y)); } } // 刀身：噴筆拉的長漸層，靠護手和刀尖壓深，中間兩道斜的硬邊反光
#elif defined(WET)
    c=mix(c,uHi,smoothstep(.93,.985,h)*.6); c=mix(c,uS,.55*smoothstep(.10,.55,n.x*.7-n.y*.5));
#elif defined(METAL) || defined(IRON)
    { float r=n.y*.72-n.x*.38+.10*n.z; c=mix(uS,uB,smoothstep(-.55,-.05,r)); c=mix(c,uD,exp(-pow((r-.12)/.13,2.))*.80); c=mix(c,uHi,smoothstep(.22,.60,r)*.95); c=mix(c,uD,smoothstep(uT.y+.1,uT.y-.2,e)*.8); }
#elif defined(PATENT)
    c=mix(c,uHi,(smoothstep(.90,.955,h)*.92+smoothstep(.60,.90,h)*.20)*dk); c+=uB*.9*smoothstep(.50,.95,n.x*.8-N.z*.35);
#else
    { float S=smoothstep(.52,.98,h)*a0*dk, w=wedge(q+vec2(9.,0.),S,22.,uSeed+3.); c=mix(c,uHi,mix(S*S*.5,w*.78,G)); } // 緞面反光
#endif
  }
#endif
  gl_FragColor=vec4(c,1.); }`;
/** 墨與平塗：單色。ONE：一邊是筆畫的硬邊，另一邊用噴筆淡掉 */
const FLAT = `${HEADER}
void main(){ float a=uAlpha; vec3 c=uB;
#ifdef ONE
  { float k=vUv.x, v=vUv.y; a*=smoothstep(1.,.30,k)*smoothstep(0.,.10,v)*smoothstep(1.,.90,v); }
#endif
#ifdef TALL
  c=mix(uB,uB2,smoothstep(uR.x,uR.y,vY));
#endif
#ifdef NOSE
  { vec3 q=uHR*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); a*=mix(smoothstep(-13.,-20.,(uHR*(vP-uHC)).y),1.,smoothstep(.50,.80,abs(q.x))); } // 正面只留鼻尖那一筆，側面整條鼻樑都是輪廓
#endif
#ifdef FADEB
  a*=smoothstep(uR.x,uR.y,-vUv.y);
#endif
  gl_FragColor=vec4(c,a); }`;
/** 眼睛：虹膜座標 q（半寬、半高＝1，向下為正）。上半很深，往下透亮；左上一大塊軟邊的白，右下一小塊；下緣一道水光 */
const EYE = `${HEADER}
void main(){ vec2 q=vec2(vUv.x*100./132.,-vUv.y*100./146.); float r=length(q), y=q.y; vec3 c;
  c=mix(vec3(.105,.042,.028),vec3(.560,.270,.065),smoothstep(-.50,.12,y)); c=mix(c,vec3(.980,.720,.280),smoothstep(.02,.72,y));
  c=mix(c,c*.52,smoothstep(.10,.0,abs(r-.62)-.02)*smoothstep(-.1,.3,y)*.8); // 虹膜裡的一圈
  c=mix(c,vec3(.070,.028,.024),smoothstep(.76,.95,r)*.95); c=mix(c,vec3(.080,.030,.024),1.-smoothstep(.30,.46,length((q-vec2(0.,-.04))/vec2(1.,1.25))));
  c=mix(c,vec3(1.,.900,.610),.80*smoothstep(.13,.02,abs(length(q-vec2(0.,-.22))-.86))*smoothstep(.30,.62,y)*smoothstep(.93,.80,r)); // 水光
  c*=mix(vec3(.36,.30,.34),vec3(1.),smoothstep(-.78,-.22,y));
  { vec2 h=(q-vec2(-.36,-.20))*mat2(.93,-.36,.36,.93)/vec2(.40,.34); c=mix(c,vec3(1.),smoothstep(1.18,.58,length(h))); } c=mix(c,vec3(1.,.98,.92),.85*smoothstep(1.15,.40,length((q-vec2(.40,.44))/vec2(.17,.13)))); c=mix(c,vec3(1.,.96,.86),.5*smoothstep(1.2,.3,length((q-vec2(.10,.70))/vec2(.10,.06))));
  gl_FragColor=vec4(c,1.); }`;

const cache = new Map(), Z = () => new THREE.Vector3(), NONE = new THREE.MeshBasicMaterial({ visible: false });
/** 同樣設定的材質只做一份 */
function make(o) {
  const id = JSON.stringify(o); if (cache.has(id)) return cache.get(id);
  const v = (c) => ({ value: c ? V3(c) : Z() }), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: o.def ?? {}, vertexShader: VERT, fragmentShader: o.frag === 'eye' ? EYE : o.frag === 'flat' ? FLAT : FRAG,
    uniforms: { ...G, uHi: v(o.hi), uB: v(o.b), uS: v(o.s), uD: v(o.d), uB2: v(o.b2 ?? o.b), uS2: v(o.s2 ?? o.s), uI: v(o.ink), uT: { value: new THREE.Vector2(...(o.th ?? [0, -3])) }, uR: { value: new THREE.Vector2(...(o.row ?? [0, 1])) }, uLen: { value: new THREE.Vector2(...(o.len ?? [1, 1])) }, uFl: { value: new THREE.Vector4(...(o.flow ?? [0, 1, 1, 0])) }, uBk: { value: o.bk ?? 1 }, uLK: { value: o.lk ?? 0 }, uSeed: { value: o.seed ?? 0 }, uAlpha: { value: o.a ?? 1 }, uGrain: { value: o.grain ?? 0 } } });
  if (o.off) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: o.off[0], polygonOffsetUnits: o.off[1] });
  if (o.def?.ONE || o.def?.FADEB || o.def?.NOSE || (o.a ?? 1) < 1) Object.assign(m, { transparent: true, depthWrite: false });
  cache.set(id, m); return m;
}
const lines = new Map();
/** 描邊：近黑，背光的右下側粗、受光的左上側細，像沾水筆的輕重 */
const lineOf = (src, kind, k = 1) => { const id = src.uuid + kind + k; if (!lines.has(id)) lines.set(id, new THREE.ShaderMaterial({ side: src.side, polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor, polygonOffsetUnits: src.polygonOffsetUnits, uniforms: { ...src.uniforms, uC: { value: V3(LINE[kind] ?? LINE.flat) }, uK: { value: k } },
  vertexShader: src.vertexShader.replace('uniform float w', 'uniform float uK,w').replaceAll('aOut*w*', 'aOut*uK*mix(.80,1.75,smoothstep(-.7,.8,dot(normalize(aOut+1e-5).xy,vec2(.55,-.75))))*w*'), fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,1.); }' })); return lines.get(id); };
const mult = (c, orig, ref) => c.map((v, i) => Math.min(255, Math.round(v * (orig[i] / ref[i]))));

/** 配件的顏色：深的、鮮豔的東西再壓深，白的不動；影子收得很深 */
const own = (K, B, Sh, hi) => { const l = (B[0] * 0.3 + B[1] * 0.59 + B[2] * 0.11) / 255, q = Math.min(1, Math.max(0, (l - 0.25) / 0.6)), k = 0.66 + 0.34 * q * q * (3 - 2 * q); return { ...K, hi: hi ?? B.map((v) => Math.round(v + (255 - v) * 0.7)), b: B.map((v) => Math.round(v * k)), s: Sh.map((v) => Math.round(v * k * 0.62)), d: Sh.map((v) => Math.round(v * k * 0.24)), ref: [B, Sh] }; };
/** 換成千禧年畫風。回傳 { list, swap(on), adopt(ms, on) } */
export function dressInk(root) {
  const list = [], seen = new Set(); let host = 'skin', locks = 0;
  const one = (m) => {
    if (!m.isMesh || seen.has(m)) return null; seen.add(m);
    const pr = m.userData.prop; if (pr?.role === 'keep') return null;
    const src = m.material, u = src.uniforms ?? {}, look = classify(m, host), ck = key(u.uB?.value), cs = key(u.uS?.value), n = m.name; let { kind, role } = look;
    if (!pr && role === 'base' && !['metal', 'flat', 'eye', 'glow', 'iron'].includes(kind) && n !== 'earstrap' && n !== 'body' && ck !== '188,180,206') host = kind;
    if (n === 'lacing' && kind === 'white') host = 'velvet';
    const num = (k) => k.split(',').map(Number), off = src.polygonOffset ? [src.polygonOffsetFactor, src.polygonOffsetUnits] : undefined, P = pr && cs ? { ...own(PAL[kind], num(ck), num(cs), pr.hi), grain: pr.grain ?? PAL[kind].grain } : PAL[kind], ln = m.children.find((q) => q.name.endsWith('_line'));
    const flat = (b, o = {}) => make({ frag: 'flat', b, off, ...o }); let mat, hide = false, over = false;
    if (role === 'hide') { if (n === 'clothshadow' || n === 'body') mat = flat(n === 'body' ? [252, 224, 180] : PAL.skin.s); else if (m.userData.flatOnly) mat = flat(INK.hair); else if (n === 'gloss') mat = flat(PAL.patent.hi); else if (ck) mat = flat([255, 253, 255]); else hide = true; }
    else if (kind === 'eye') { if (ck === '10,7,10') n === 'iris' ? (mat = make({ frag: 'eye', off })) : (hide = true); else if (!ck || ['161,111,47', '196,146,80', '219,172,98'].includes(ck)) hide = true; else mat = flat(num(ck)); }
    else if (kind === 'glow') n === 'glint' ? (hide = true) : (mat = flat(num(ck)));
    else if (role === 'facial') { over = ['lash', 'crease', 'brow'].includes(n); const c = n === 'lash' ? [24, 11, 12] : n === 'nose' ? [58, 28, 18] : n === 'lip' ? [70, 26, 22] : [40, 22, 14]; mat = flat(c, over ? { def: { OVER: '16.' } } : n === 'nose' ? { def: { NOSE: 1 } } : {}); }
    else if (kind === 'flat') { const c = n === 'eyewhite' ? [255, 252, 248] : n === 'eyeshade' ? [206, 184, 186] : n === 'teeth' ? [255, 253, 250] : ck ? num(ck) : null; mat = c ? flat(c) : src; }
    else if (!ck) mat = src;
    else if (pr && role === 'ink') { const c = num(ck); mat = flat(Math.max(...c) < 45 ? INK[kind] : c); }
    else if (role === 'ink' || role === 'stitch') { const a = ['cloth', 'collar'].includes(n) ? INK.velvet : INK[kind] ?? INK.flat, len = spans(m.geometry), lo = Math.min(...len), hi = Math.max(...len), fade = ['fold', 'ink', 'shock'].includes(n) && lo > 2.6 && hi < 400 && !['patent', 'rubber', 'metal', 'hair'].includes(kind) && full(m.geometry), patch = n === 'fold' && !fade && kind === 'velvet' && tall(m.geometry);
      if (n === 'body') mat = flat([238, 184, 126], { b2: [150, 82, 50], row: [GROUND - 376, GROUND - 336], def: { TALL: 1 } }); // 下巴底下：由深褐往下淡成橘色
      else mat = flat(role === 'stitch' ? (kind === 'white' ? [150, 138, 170] : LINE[kind]) : a, { def: patch ? { FADEB: 1 } : fade ? { ONE: 1 } : {}, row: patch ? [patch[0], patch[0] + 0.5 * (patch[1] - patch[0])] : undefined }); }
    else if (role === 'shade') { const len = spans(m.geometry), fade = ['fold', 'ink', 'part', 'shock'].includes(n) && Math.min(...len) > 2.6 && full(m.geometry); mat = flat(kind === 'skin' ? (ck === '252,232,220' ? [255, 246, 226] : n === 'hairshadow' ? [240, 188, 130] : PAL.skin.s) : P.s, fade && kind !== 'hair' ? { def: { ONE: 1 } } : {}); }
    else { const still = u.uLight && u.uLight.value.lengthSq() < 0.25, B = num(ck), Sh = num(cs), [rb, rs] = P.ref, g = u.uG && key(u.uG.value) !== ck && kind !== 'hair', def = {}, len = full(m.geometry) ? spans(m.geometry).map((v) => Math.round(v * 10) / 10) : [100, 100];
      const o = { hi: P.hi, b: mult(P.b, B, rb), s: mult(P.s, Sh, rs), d: P.d, ink: LINE[kind], th: [u.uT.value.x + P.t, u.uT.value.y + P.t * 0.6], bk: u.uBk?.value, grain: P.grain, len, seed: (list.length * 7) % 19, def, off };
      if (g) { o.b2 = mult(P.b, num(key(u.uG.value)), rb); o.s2 = mult(P.s, num(key(u.uGs.value)), rs); o.row = [u.uR.value.x, u.uR.value.y]; }
      if (still) { def.STILL = 1; o.lk = 0.4; } if (pr?.def) def[pr.def] = 1;
      if (kind === 'hair') { def.HAIR = n === 'bang' ? 1 : n === 'tail' || n === 'shock' ? 2 : 0; o.seed = ++locks % 23; if (!def.HAIR) o.len = [1, 1]; if (m.userData.flow) { flowFrame(m.geometry, m.userData.flow); def.FLOW = 1; o.flow = m.userData.flow.k; } }
      else if (kind === 'skin') { def.SKIN = 1; if (n === 'head') def.FACE = 1; } else if (kind === 'metal') def.METAL = 1; else if (kind === 'iron') def.IRON = 1; else if (kind === 'patent') def.PATENT = 1;
      mat = make(o); }
    const it = { m, old: src, mat, hide, ln, lold: ln?.material, lnew: ln && lineOf(ln.material, kind) }; list.push(it); return it;
  };
  const put = (q, on) => { q.m.material = on ? (q.hide ? NONE : q.mat) : q.old; if (q.ln) q.ln.material = on ? (q.hide ? NONE : q.lnew) : q.lold; };
  for (const m of parts(root)) one(m);
  return { list, swap(on) { for (const q of list) put(q, on); }, adopt(ms, on) { for (const m of ms) { const q = one(m); if (q && on) put(q, true); } } };
}
