// 精緻渲染材質系統（絲絨禮服、薄綢內裙、漆皮靴、金屬、髮絲光環、柔和皮膚與內部軀體支援）
import { THREE, U, LAMB, GROUND, M } from '../lib.js';
import { tile } from './tiles.js';
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const C = (r, g, b, k = 1) => new THREE.Vector3(lin(r / 255) * k, lin(g / 255) * k, lin(b / 255) * k);
const fromU = (v) => new THREE.Vector3(lin(v.x), lin(v.y), lin(v.z)), key = (v) => [v.x, v.y, v.z].map((x) => Math.round(x * 255)).join();
/** 全部材質共用的燈光與畫面資訊（一改就全部跟著變） */
export const G = {
  uLight: U.uLight, uBack: U.uBack, uFill: U.uFill, uSM: { value: null }, uLP: { value: new THREE.Matrix4() }, uShS: { value: new THREE.Vector3(1 / 1120, 1 / 1600, 2399) }, uAOT: { value: null }, uDep: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector3(1, 2, 0) },
  uCam: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3(0, 0, -1) }, uSeed: { value: 0 }, uFoldT: { value: null }, uLine: U.uLine,
  uKeyC: { value: new THREE.Vector3(1.10, 1.03, 0.95) }, uShC: { value: new THREE.Vector3(0.80, 0.80, 1.0) }, uSky: { value: new THREE.Vector3(1.0, 1.0, 1.06) }, uGnd: { value: new THREE.Vector3(0.70, 0.62, 0.72) },
  uRimL: { value: new THREE.Vector3(0.55, 0.62, 1.0) }, uRimR: { value: new THREE.Vector3(1.0, 0.62, 0.50) }, uRimW: { value: 3.0 }, uF1: { value: new THREE.Vector3(0.45, 0.35, -0.82).normalize() }, uF1C: { value: new THREE.Vector3(0.5, 0.52, 0.72) }, uF2: { value: new THREE.Vector3(0.9, 0.05, 0.42).normalize() }, uF2C: { value: new THREE.Vector3(0.13, 0.13, 0.2) }, uEnvK: { value: 1 },
  kTex: { value: 1 }, kShad: { value: 1 }, kSpec: { value: 1 }, kRim: { value: 1 }, kAO: { value: 1 }, kInk: { value: 1 }, kDark: { value: 1 },
};
const HEAD = new THREE.Vector3(0, GROUND - 236, 0); // 兩眼中點附近，整顆頭的靜止圓心
Object.assign(G, { uHC: { value: HEAD.clone() }, uHR: { value: new THREE.Matrix3() } });
const COMMON = `precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 projectionMatrix; uniform vec3 uLight,uCam,uFwd,uKeyC,uShC,uSky,uGnd,uRimL,uRimR,uShS,uNF,uF1,uF1C,uF2,uF2C; uniform sampler2D uSM,uDep,uTile,uFoldT; uniform mat4 uLP; uniform vec2 uRes; uniform float uSeed,uRimW,uEnvK,uFill,kTex,kShad,kSpec,kRim,kAO,kInk,kDark;
varying vec3 vP,vN,vV; varying vec4 vT,vAO; varying vec2 vUv; varying float vA;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec2 vogel(int i,float n,float a0){ float r=sqrt((float(i)+.5)/n),a=float(i)*2.39996323+a0; return r*vec2(cos(a),sin(a)); }
float vz(float d){ return uNF.z>.5? -(uNF.x+d*(uNF.y-uNF.x)) : -(uNF.x*uNF.y)/(uNF.y-(uNF.y-uNF.x)*d); }
float shadow(vec3 p,vec3 n,float wide){ vec3 q=(uLP*vec4(p+n*1.6+uLight*.8,1.)).xyz; float a=ign(gl_FragCoord.xy+uSeed*5.588238)*6.2831853, b=.00035, zb=0., nb=0.;
  for(int i=0;i<8;i++){ float z=textureLod(uSM,q.xy+vogel(i,8.,a)*uShS.xy*(9.*wide),0.).r; if(z<q.z-b){ zb+=z; nb+=1.; } } if(nb<.5) return 1.;
  float w=clamp((q.z-zb/nb)*uShS.z*.085,.7,9.)*wide, s=0.; for(int i=0;i<14;i++) s+=step(q.z-b,textureLod(uSM,q.xy+vogel(i,14.,a+1.7)*uShS.xy*w,0.).r); return s/14.; }
float contact(vec3 n){ vec3 v=normalize(mat3(viewMatrix)*n), t=normalize(abs(v.y)<.9?cross(v,vec3(0,1,0)):cross(v,vec3(1,0,0))), b=cross(v,t); float a=ign(gl_FragCoord.yx+uSeed*7.13+31.)*6.2831853, o=0.;
  for(int i=0;i<10;i++){ vec2 d=vogel(i,10.,a); float h=sqrt(max(0.,1.-dot(d,d))), r=mix(2.5,15.,fract(float(i)*.618034+a*.159)); vec3 s=vV+(t*d.x+b*d.y+v*h)*r; vec4 c=projectionMatrix*vec4(s,1.); vec2 u=c.xy/c.w*.5+.5; float dz=vz(textureLod(uDep,u,0.).r)-s.z; o+=step(.5,dz)*(1.-smoothstep(r*.8,r*3.,dz)); } return 1.-o*.1; }
// 攝影棚：天花板與地面的漸層，加上幾片柔光板；金屬和皮革反射的就是這個
float card(vec3 d,vec3 c,vec2 s,float k){ vec3 x=normalize(cross(vec3(0,1,0),c)),y=cross(c,x); float z=dot(d,c); vec2 p=vec2(dot(d,x),dot(d,y))/max(z,.05); vec2 e=smoothstep(s+k,s-k*.6,abs(p)); return z>0.?e.x*e.y:0.; }
vec3 studio(vec3 d,float r){ float k=mix(.06,.75,r); vec3 c=mix(vec3(.10,.085,.12),vec3(.36,.37,.46),smoothstep(-.35-k,.55+k,d.y)); c+=vec3(.16,.13,.15)*smoothstep(.22+k,0.,abs(d.y+.05));
  c+=vec3(1.15,1.07,1.0)*card(d,normalize(uLight+vec3(0,.12,0)),vec2(.42,.5),k); c+=vec3(1.1,1.3,1.8)*card(d,normalize(vec3(.86,.22,.42)),vec2(.16,1.1),k)*.9; c+=vec3(1.25,1.15,1.2)*card(d,normalize(vec3(-.95,.05,.05)),vec2(.22,1.2),k); c+=vec3(.9,.8,1.)*card(d,normalize(vec3(.1,.9,-.35)),vec2(.7,.4),k); return c*uEnvK; }
float ggx(float nh,float r){ float a=r*r,a2=a*a,q=nh*nh*(a2-1.)+1.; return a2/(3.14159*q*q); }
`;
const VERT = `attribute float aBias; attribute vec4 aT; uniform highp sampler2D uAOT; uniform int uBase; varying vec3 vP,vN,vV; varying vec4 vT,vAO; varying vec2 vUv; varying float vA;
#ifdef VCOL
attribute vec3 aCol; varying vec3 vC;
#endif
#ifdef FLOW
attribute vec4 aFlow; varying vec4 vFl;
#endif
#ifdef HAO
uniform highp sampler2D uAOT2; uniform int uBase2;
#endif
void main(){ vP=position; vN=normal; vT=aT; vUv=uv; vA=aBias; vec4 p=modelViewMatrix*vec4(position,1.); vV=p.xyz; 
#ifdef PROP
{ mat3 m=mat3(modelMatrix); vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(m*normal); vT=vec4(normalize(m*aT.xyz),aT.w); } // 配件：有自己的位置
#endif
int i=gl_VertexID+uBase; vAO=uBase<0?vec4(0.,.5,0.,1.):texelFetch(uAOT,ivec2(i%2048,i/2048),0);
#ifdef HAO
{ int j=gl_VertexID+uBase2; vec4 h=texelFetch(uAOT2,ivec2(j%2048,j/2048),0); vAO=vec4(h.xyz,min(h.w,mix(.66,1.,clamp(vAO.w*1.8,0.,1.)))); } // 頭髮：髮片彼此插在一起的地方不當成縫隙
#endif
#ifdef VCOL
vC=aCol;
#endif
#ifdef FLOW
vFl=aFlow;
#endif
gl_Position=projectionMatrix*p; }`;
const FRAG = `${COMMON}
uniform vec3 uB,uS,uD,uG,uGs,uAOc,uEdge,uShn,uSpC; uniform vec2 uT,uR,uUV,uUF,uAmp,uAOk; uniform float uBk,uSoft,uForm,uShK,uVar,uRough,uDeep,uOff,uRimK,uFlat; uniform vec4 uSh,uEye; uniform float uNd,uWide,uTint,uTS; uniform vec3 uVT,uVS,uCool,uWarm,uDk,uShT; uniform vec3 uHC; uniform mat3 uHR; ${LAMB}
#ifdef VCOL
varying vec3 vC;
#endif
#ifdef FLOW
varying vec4 vFl; uniform vec4 uFl; uniform vec2 uFS;
#endif
vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
void main(){
  vec3 N=normalize(vN), V=uNF.z>.5?-uFwd:normalize(uCam-vP), T=normalize(vT.xyz-N*dot(N,vT.xyz)+1e-5), B=cross(N,T)*(vT.w<0.?-1.:1.); float face=gl_FrontFacing?1.:-1.;
  vec4 m=vec4(0,0,.5,.5), f=m; float alpha=1.; vec2 gr=vec2(0.);
#ifdef FLOW
  { // 後腦：髮絲順著流線往髮圈收（和 head.js 的 stream 同一條式子）；髮帶前面（w 是負的）直直往下梳向瀏海。L＝（第幾根、離髮梢多遠）。愈靠近髮圈愈擠，所以把兩種粗細混著用，看起來才一樣細
    vec2 p=vFl.xy, px=dFdx(p), py=dFdy(p), c=vec2(1.,-1.), L=p*c, dx=px*c, dy=py*c;
    if(vFl.w>-5.){ float g2=max(dot(p,p),1.), g=sqrt(g2), h=max(0.,g-uFl.w), j=h+uFl.z, ik=1.+h*h/j/uFl.y, dk=h*(h+2.*uFl.z)/(j*j*uFl.y), a=mod(degrees(atan(p.y,p.x))-uFl.x+180.,360.)-180.;
      vec2 dg=vec2(dot(p,px),dot(p,py))/g, dA=degrees(vec2(p.x*px.y-p.y*px.x,p.x*py.y-p.y*py.x)/g2)*ik+a*dk*dg; L=vec2(a*ik,g); dx=vec2(dA.x,dg.x); dy=vec2(dA.y,dg.y); }
    float n=floor(vFl.z), w=smoothstep(.1,.9,vFl.z-n); vec2 s=vec2(exp2(n),1.)/uTS, t=s*vec2(2.,1.), sd=vec2(uFS.x+(vUv.x<.5?0.:uFS.y)); const vec4 M=vec4(0.,0.,.5,.5);
    vec4 m0=textureGrad(uTile,L*s+fract(vec2(.37,.71)*n)+sd,dx*s,dy*s)-M, m1=textureGrad(uTile,L*t+fract(vec2(.37,.71)*(n+1.))+sd,dx*t,dy*t)-M;
    m=(m0*(1.-w)+m1*w)/sqrt((1.-w)*(1.-w)+w*w)*smoothstep(-7.,-6.,vFl.z)+M; } gr+=m.xy*uAmp.x;
#elif defined(TILE)
  { vec2 q=vUv*uUV, dx=dFdx(q), dy=dFdy(q); float J=abs(dx.x*dy.y-dx.y*dy.x)*uTS*uTS/max(length(cross(dFdx(vP),dFdy(vP))),1e-7), w=smoothstep(.06,.30,J); m=mix(vec4(0.,0.,.5,.5),texture(uTile,q+uOff),w); } gr+=m.xy*uAmp.x;
#endif
#ifdef FOLD
  f=texture(uFoldT,vUv*uUF+uOff*3.7); gr+=f.xy*uAmp.y;
#endif
#ifdef FADE
  alpha=smoothstep(0.,FADE,vUv.x)*smoothstep(1.,1.-FADE,vUv.x)*smoothstep(0.,FADEV,vUv.y);
#ifndef DEEP
  alpha*=smoothstep(1.,1.-FADEV,vUv.y);
#endif
  alpha=mix(1.,alpha,kInk)*FADEA;
#endif
#ifdef STITCH
  { float k=vUv.STITCH*uUV.x, w=fwidth(k), x=abs(fract(k)-.5); alpha=mix(1.-smoothstep(.31-w,.31+w,x),.62,smoothstep(.25,.6,w)); }
#endif
  gr*=kTex; vec3 Nb=normalize(N+T*gr.x+B*gr.y);
  float g=smoothstep(uR.x,uR.y,vP.y); vec3 b=mix(uB,uG,g), s=mix(uS,uGs,g), dp=uD;
#ifdef VCOL
  b=lin(vC)*uVT; s=b*uVS;
#endif
  float vary=1.+((m.w-.5)*uVar+(f.z-.42)*uVar*.55)*kTex; b*=vary; s*=mix(1.,vary,.6);
  float bias=vA;
#ifdef FLOW
  bias-=max(vFl.w,0.)*(1.+(m.z-.5)*1.5*kTex); // 後頸的暗處照著髮絲一縷一縷地暗下去
#endif
  float d=lamb(N,uLight,uBk)+bias+uFill+dot(Nb-N,uLight)*uNd, e=lamb(N,uLight,0.)+bias+uFill;
#if KIND==1
  { // 臉與皮膚：用跟著頭部一起移動旋轉的球心來算光，仰頭／轉頭／歪頭時不會在臉中央切出假陰影
    vec3 lp=uHR*(vP-uHC); float hd=smoothstep(-95.,-70.,lp.y); vec3 q=normalize(mix(N,normalize(lp*vec3(1.,.72,1.))*uHR,.72*hd)); float r=dot(q,uLight); d=mix(d,(r+.10)*1.1+bias*.6+uFill,hd); e=mix(e,1.,hd); }
#endif
  float sh=kShad>.5&&uShK>0.?mix(1.,shadow(vP,N,uWide),uShK):1., lit=uFlat>.5?1.:smoothstep(uT.x-uSoft,uT.x+uSoft,d), kd=lit*sh, deep=uFlat>.5?1.:smoothstep(uT.y-uSoft*1.6,uT.y+uSoft*1.6,e);
  float ss=contact(N*face), ao=mix(1.,pow(clamp(vAO.w*uAOk.x,0.,1.),uAOk.y)*mix(1.,ss,.75),kAO); vec3 bent=normalize(vAO.xyz+vec3(0.,1e-4,0.));
  float fillK=clamp(uFill*2.1,0.,1.); ao=mix(ao,max(ao,.62),fillK*.7);
  s*=mix(1.,uDk.x,kDark);
#ifdef INK
  b*=mix(1.,uDk.y,kDark); s=b;
#endif
  vec3 c=mix(s,b,kd); c+=b*uEdge*(kd*(1.-kd)*4.); c=mix(mix(dp,c,uDeep),c,deep);
  vec3 gnd=mix(uGnd,max(uGnd,vec3(1.12,1.08,1.18)),fillK);
  c*=mix(uForm,1.+(1.-uForm)*.45,dot(Nb,uLight)*.5+.5); c*=mix(gnd,uSky,clamp(bent.y*.6+.5,0.,1.)); { vec3 tn=mix(uShC,uKeyC,kd); c*=mix(vec3(dot(tn,vec3(.3,.5,.2))),tn,uTint); c*=mix(uCool,uWarm,smoothstep(-.35,.95,dot(Nb,uLight)+(kd-.5)*.8)); } c+=b*(uF1C*max(dot(Nb,uF1),0.)+uF2C*max(dot(Nb,uF2),0.)*(1.-kd*.7)+vec3(.52,.50,.58)*max(-Nb.y,0.)*fillK); c*=mix(uAOc*mix(1.,uDk.z,kDark),vec3(1.),ao)*mix(uShT,vec3(1.),sh);
  vec3 H=normalize(uLight+V), Nv=Nb*face; float nv=max(dot(Nv,V),0.), nl=dot(Nb,uLight), nh=max(dot(Nb,H),0.), fr=pow(1.-nv,5.);
#if KIND==1
  { vec3 lp=uHR*(vP-uHC); float ch=exp(-(pow((abs(lp.x)-37.)/15.,2.)+pow((lp.y+26.)/8.5,2.)))*step(20.,lp.z), no=exp(-(pow(lp.x/6.5,2.)+pow((lp.y+22.)/6.,2.)))*step(60.,lp.z);
    c*=mix(vec3(1.),vec3(1.02,.70,.66),(ch*.42+no*.30)*uEye.x); c+=uSpC*kSpec*(ggx(nh,.42)*.05*sh*lit+pow(1.-nv,3.)*.10*ao); }
#elif KIND==2
  { // 頭髮：光澤沿著髮絲的垂直方向展開，形成一圈有鋸齒的亮帶
    float st=m.z, j=(st-.5)*.34+(m.w-.5)*.12; vec3 L=normalize(uLight*vec3(.5,.55,1.)+vec3(0.,.05,.25)), h=normalize(L+V), t1=normalize(B+N*(uSh.x+j)), t2=normalize(B+N*(uSh.y+j*1.5)); float a=dot(t1,h), z=dot(t2,h);
    float s1=pow(max(0.,1.-a*a),uSh.z), s2=pow(max(0.,1.-z*z),uSh.w), w=smoothstep(-.25,.45,dot(N,L))*mix(.30,1.,sh)*ao; c+=kSpec*w*(uSpC*s1*smoothstep(.18,.70,st)*.62+b*uShn*s2*.55); c+=kSpec*b*uShn*pow(1.-nv,2.6)*.5*ao; }
#elif KIND==3
  { float th=dot(B,H), an=pow(max(0.,1.-th*th),uSh.w)*smoothstep(-.2,.6,nl); c+=kSpec*ao*(uShn*pow(1.-nv,uSh.y)*uSh.x*mix(.45,1.,kd)+uSpC*an*uSh.z*mix(.25,1.,sh)*(.55+.9*m.z)); }
#elif KIND==9
  { // 絲絨：正對著看比較深，轉到側面時絨毛尖端泛光，皺褶的稜線因此亮起來；沒有緞面那種銳利的亮條
    float g1=pow(1.-nv,uSh.y), hz=1.-nh*nh, nap=.55+.9*m.w; c*=mix(uSh.z,1.08,smoothstep(0.,.8,1.-nv)); c+=kSpec*ao*(uShn*g1*uSh.x*nap*mix(.35,1.,kd)+uSpC*hz*hz*max(nl,0.)*sh*uSh.w*nap); }
#elif KIND==4
  { vec3 r=reflect(-V,Nv); float F=.045+.955*fr*(1.-uRough); c+=kSpec*(studio(r,uRough)*F*mix(.35,1.,ao)*uSh.x+uSpC*ggx(nh,uRough)*max(nl,0.)*sh*uSh.y); }
#elif KIND==5
  { vec3 r=reflect(-V,Nv), k=studio(r,uRough+(m.w-.5)*.22*kTex); vec3 F=b+(1.-b)*fr*.7; vec3 q=k*F*mix(.30,1.,ao)*uSh.x+uSpC*ggx(nh,uRough)*max(nl,0.)*sh*uSh.y; c=mix(c,q,kSpec*uSh.z); }
#elif KIND==7
  { // 虹膜：先轉回頭部靜止座標，仰頭／轉頭時放射紋與透光一樣對準瞳孔
    vec2 rp=(uHR*(vP-uHC)).xy+vec2(0.,${HEAD.y.toFixed(1)}), q=(rp-uEye.xy)/uEye.zw; float r=length(q), a=atan(q.y,q.x), fb=.5+.5*sin(a*31.+sin(a*7.)*2.1)*sin(a*53.+1.3); c=b*(1.+.55*(fb-.5)*smoothstep(.2,.5,r)*uSh.x); c+=uSpC*smoothstep(.15,-.85,q.y)*smoothstep(1.02,.45,r)*(.65+.6*fb)*uSh.x; c*=mix(vec3(.30,.24,.30),vec3(1.12),smoothstep(.95,-.05,q.y)); }
#endif
#if KIND!=7 && KIND!=8
  { // 輪廓光：從後方兩側打過來，沿著輪廓一道固定寬度的亮邊
    vec3 n=normalize(mat3(viewMatrix)*(N*face)); vec2 p0=gl_FragCoord.xy/uRes; float px=projectionMatrix[1][1]*.5*(uNF.z>.5?1.:1./-vV.z); vec2 o=n.xy/max(length(n.xy),.2)*uRimW*px*vec2(uRes.y/uRes.x,1.); float k=0.; for(int i=1;i<=4;i++) k+=smoothstep(9.,46.,-vz(textureLod(uDep,p0+o*float(i)*.25,0.).r)+vV.z)*.25; k*=k*smoothstep(.25,.75,length(n.xy));
    float l=smoothstep(.05,.75,-n.x+n.y*.25), r=smoothstep(.05,.75,n.x+n.y*.25); c+=kRim*uRimK*k*(uRimL*l+uRimR*r)*(b*1.2+.24)*mix(.4,1.,ao); }
#endif
  gl_FragColor=vec4(max(c,0.),alpha);
}`;
const LINEV = `attribute vec3 aOut; uniform float w,uLine,uPush; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); float h=(projectionMatrix[3][3]>.5?1.:-m.z)/projectionMatrix[1][1]/length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position+aOut*w*uLine*pow(clamp(h/500.,.004,1.),.55),1.); if(uPush>0.){ vec4 p=modelViewMatrix*vec4(position+aOut*w*uLine*pow(clamp(h/500.,.004,1.),.55),1.); p.xyz+=(projectionMatrix[3][3]>.5?vec3(0.,0.,-1.):normalize(p.xyz))*uPush*length(modelViewMatrix[0].xyz); p=projectionMatrix*p; gl_Position.z=p.z/p.w*gl_Position.w; } }`;

// ---------- 每種質料的設定 ----------
/** 官方立繪量到的斑紋：深紫 ±6～7%、淡紫 ±4%、皮帶 ±5～7% */
const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z), V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
const TL = new Map(); let RR; const T_AMP = { velvet: 3.2, taffeta: 3, twill: 5, plain: 4.5, satin: 3.2, leather: 9, hair: 3.4, metal: 5, drape: 30 }, tex = (n) => TL.get(n) ?? TL.set(n, tile(RR, n, 1024, T_AMP[n])).get(n); // 織紋小方塊
const KINDS = {
  skin: { k: 1, soft: 0.22, form: 0.94, edge: [0.14, 0.0, -0.02], ao: [1.55, 0.7], aoc: [0.66, 0.42, 0.38], shk: 0.7, line: [128, 62, 48], rim: 0.5, spc: [255, 236, 224], tint: 0.8 },
  hair: { k: 2, tile: ['hair', 64], amp: [0.42, 0], vary: 0.44, soft: 0.2, form: 0.84, edge: [0.03, 0.03, -0.01], ao: [1.25, 0.9], aoc: [0.40, 0.36, 0.17], dk: [0.85, 0.35, 0.6], shk: 0.55, wide: 2.6, tint: 0.45, sh: [0.10, -0.12, 190, 18], spc: [255, 253, 214, 0.7], shn: [0.55, 0.55, 0.42], line: [78, 74, 28], rim: 0.7, nd: 0.8 },
  velvet: { k: 9, tile: ['velvet', 170], amp: [0.5, 0.7], fold: 190, vary: 0.22, soft: 0.2, form: 0.72, edge: [0.04, -0.01, 0.07], ao: [1.65, 1.0], aoc: [0.30, 0.20, 0.40], dk: [0.55, 0.22, 0.40], shk: 0.92, sh: [0.80, 1.8, 0.80, 0.05], shn: [182, 122, 216], spc: [206, 160, 236], line: [32, 13, 44], rim: 0.9, nd: 1.5, tint: 0.75, cool: [0.55, 0.95, 1.12], warm: [1.12, 0.96, 0.88] },
  taffeta: { k: 3, tile: ['taffeta', 80], amp: [0.12, 0.2], fold: 150, vary: 0.09, sht: [1.03, 0.82, 1.03], soft: 0.17, form: 0.76, edge: [0.05, 0.0, 0.07], ao: [1.6, 0.95], aoc: [0.42, 0.32, 0.54], dk: [0.62, 0.26, 0.42], shk: 0.9, sh: [0.34, 2.6, 0.16, 14], shn: [206, 178, 236], spc: [236, 216, 255], line: [50, 28, 72], rim: 0.8, nd: 1.3, tint: 0.8, cool: [0.70, 0.95, 1.12], warm: [1.03, 0.98, 0.97] },
  white: { k: 3, tile: ['plain', 62], amp: [0.30, 0.5], fold: 130, vary: 0.11, soft: 0.2, form: 0.90, edge: [0.02, 0.0, 0.02], ao: [1.65, 0.8], aoc: [0.54, 0.49, 0.66], dk: [0.86, 0.62, 0.7], shk: 0.8, sh: [0.12, 2.6, 0.03, 6], shn: [255, 246, 255], spc: [255, 250, 245], line: [96, 84, 120], rim: 0.6, tint: 0.7, nd: 0.45 },
  leather: { k: 4, tile: ['leather', 52], amp: [0.42, 0.2], fold: 170, vary: 0.34, soft: 0.16, form: 0.72, edge: [0.05, 0.0, 0.03], ao: [1.65, 1.0], aoc: [0.32, 0.22, 0.28], dk: [0.7, 0.35, 0.5], shk: 0.88, rough: 0.46, sh: [0.85, 0.05, 0, 0], spc: [255, 238, 232], line: [40, 22, 32], rim: 0.45, nd: 0.45, cool: [0.92, 0.94, 0.98], warm: [1.10, 0.99, 0.86] },
  patent: { k: 4, tile: ['leather', 66], amp: [0.22, 0.4], fold: 150, vary: 0.26, soft: 0.14, form: 0.62, edge: [0.04, 0.0, 0.06], ao: [1.65, 1.0], aoc: [0.26, 0.18, 0.36], dk: [0.6, 0.3, 0.45], shk: 0.9, rough: 0.27, sh: [1.35, 0.05, 0, 0], spc: [255, 240, 255], line: [28, 12, 38], rim: 0.75, nd: 0.4, cool: [0.62, 0.9, 1.0], warm: [0.98, 0.95, 0.86] },
  metal: { k: 5, tile: ['metal', 90], amp: [0.30, 0], vary: 0.22, soft: 0.2, form: 0.8, edge: [0, 0, 0], ao: [1.8, 1.0], aoc: [0.34, 0.31, 0.37], shk: 0.6, rough: 0.27, sh: [0.98, 0.04, 0.92, 0], spc: [255, 250, 245], line: [36, 32, 44], rim: 0.6 },
  iron: { k: 5, tile: ['metal', 70], amp: [0.55, 0], vary: 0.45, soft: 0.2, form: 0.8, edge: [0, 0, 0], ao: [1.8, 1.05], aoc: [0.30, 0.26, 0.32], shk: 0.6, rough: 0.38, sh: [0.95, 0.05, 0.72, 0], spc: [255, 250, 245], line: [30, 25, 36], rim: 0.7 },
  cord: { k: 3, tile: ['satin', 30], amp: [0.4, 0], vary: 0.25, soft: 0.2, form: 0.74, edge: [0.08, 0.0, 0.0], ao: [1.6, 0.8], aoc: [0.46, 0.16, 0.22], shk: 0.7, sh: [0.35, 2.4, 0.20, 10], shn: [255, 130, 156], spc: [255, 196, 204], line: [74, 10, 28], rim: 0.6 },
  rubber: { k: 4, tile: ['leather', 40], amp: [0.25, 0], vary: 0.3, soft: 0.16, form: 0.74, edge: [0, 0, 0], ao: [1.6, 0.95], aoc: [0.34, 0.30, 0.38], shk: 0.8, rough: 0.55, sh: [0.7, 0.03, 0, 0], spc: [255, 245, 250], line: [24, 18, 28], rim: 0.5, nd: 0.4 },
  flat: { k: 6, soft: 0.2, form: 0.97, edge: [0, 0, 0], ao: [1.6, 0.7], aoc: [0.6, 0.52, 0.56], shk: 0, line: [60, 34, 34], rim: 0, tint: 0.7 },
  eye: { k: 7, soft: 0.2, form: 1, edge: [0, 0, 0], ao: [9, 1], aoc: [1, 1, 1], shk: 0, rim: 0, spc: [255, 150, 48], sh: [1, 0, 0, 0], tint: 0.5 },
  glow: { k: 8, soft: 0.2, form: 1, edge: [0, 0, 0], ao: [9, 1], aoc: [1, 1, 1], shk: 0, rim: 0, tint: 0 },
};
const lines = new Map();
/** 每個零件一份材質（只有數字不同，著色程式共用） */
function make(kind, o) {
  const q = KINDS[kind], def = o.plain ? { KIND: 6, ...o.def } : { KIND: q.k, ...(q.tile ? { TILE: 1 } : {}), ...(q.fold && q.amp[1] ? { FOLD: 1 } : {}), ...(o.def ?? {}) }, st = o.stitch;
  const u = { ...G, uAOT: { value: o.aot ?? G.uAOT.value }, uTile: { value: q.tile ? tex(q.tile[0]) : null }, uBase: { value: o.base ?? -1 }, uB: { value: o.b }, uS: { value: o.s }, uD: { value: o.d ?? o.s }, uG: { value: o.g ?? o.b }, uGs: { value: o.gs ?? o.s }, uR: { value: o.r ?? V2(-9, -8) }, uT: { value: o.t ?? V2(0, -2) }, uBk: { value: o.bk ?? 1 },
    uUV: { value: st ? V2(st, 1) : q.tile ? V2(o.len[0] / q.tile[1], o.len[1] / q.tile[1]) : V2(1, 1) }, uUF: { value: q.fold ? V2(o.len[0] / q.fold, o.len[1] / q.fold) : V2(1, 1) }, uAmp: { value: V2(...(q.amp ?? [0, 0])) }, uAOk: { value: V2(...q.ao) }, uAOc: { value: V3(...q.aoc) }, uEdge: { value: V3(...q.edge) }, uShn: { value: q.k === 2 ? V3(...q.shn) : q.shn ? C(...q.shn) : V3(0, 0, 0) }, uSpC: { value: q.spc ? C(...q.spc) : V3(0, 0, 0) },
    uSh: { value: V4(...(q.sh ?? [0, 0, 0, 0])) }, uEye: { value: o.eye ?? V4(0, 0, 1, 1) }, uSoft: { value: q.soft }, uForm: { value: q.form }, uShK: { value: o.shk ?? q.shk }, uVar: { value: q.vary ?? 0 }, uRough: { value: q.rough ?? 0.5 }, uDeep: { value: 0.42 }, uNd: { value: q.nd ?? 1.1 }, uWide: { value: q.wide ?? 1 }, uTint: { value: q.tint ?? 1 }, uTS: { value: q.tile?.[1] ?? 1 }, uDk: { value: V3(...(q.dk ?? [1, 1, 1])) }, uCool: { value: V3(...(q.cool ?? [1, 1, 1])) }, uWarm: { value: V3(...(q.warm ?? [1, 1, 1])) }, uShT: { value: V3(...(q.sht ?? [1, 1, 1])) }, uVT: { value: o.vt ?? V3(1, 1, 1) }, uVS: { value: o.vs ?? V3(1, 1, 1) }, uOff: { value: o.off ?? 0 }, uFl: { value: V4(...(o.flow?.k ?? [0, 1, 1, 0])) }, uFS: { value: V2(...(o.flow?.side ?? [0, 0])) }, uRimK: { value: o.rim ?? q.rim }, uFlat: { value: o.flat ? 1 : 0 } };
  const fade = !!(def.FADE || def.STITCH), src = o.src;
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: def, uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: fade, depthWrite: !fade, polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor, polygonOffsetUnits: src.polygonOffsetUnits });
}
/** 零件的實際大小：u 方向、v 方向各有多長（模型單位），織紋才會到處一樣粗細 */
export function spans(g) {
  const p = g.attributes.position, t = g.attributes.uv; if (!t) return [100, 100];
  const ix = g.index?.array, n = (ix ? ix.length : p.count) / 3; let a = 0, b = 0, w = 0; const st = Math.max(1, Math.floor(n / 900)), at = (i) => (ix ? ix[i] : i);
  for (let k = 0; k < n; k += st) { const [i, j, l] = [at(3 * k), at(3 * k + 1), at(3 * k + 2)], e = [j, l].map((q) => [p.getX(q) - p.getX(i), p.getY(q) - p.getY(i), p.getZ(q) - p.getZ(i)]), d = [j, l].map((q) => [t.getX(q) - t.getX(i), t.getY(q) - t.getY(i)]), det = d[0][0] * d[1][1] - d[1][0] * d[0][1]; if (Math.abs(det) < 1e-12) continue;
    const U1 = [0, 1, 2].map((c) => (e[0][c] * d[1][1] - e[1][c] * d[0][1]) / det), V1 = [0, 1, 2].map((c) => (e[1][c] * d[0][0] - e[0][c] * d[1][0]) / det), ar = Math.hypot(e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]); a += Math.hypot(...U1) * ar; b += Math.hypot(...V1) * ar; w += ar; }
  return w ? [a / w, b / w] : [100, 100];
}
/** 每個頂點的布紋走向：xyz＝u 方向，w＝左右手 */
function tangents(g) {
  const p = g.attributes.position.array, t = g.attributes.uv?.array, nn = g.attributes.normal.array, c = p.length / 3, ix = g.index?.array, n = (ix ? ix.length : c) / 3, A = new Float32Array(c * 3), Bt = new Float32Array(c * 3), out = new Float32Array(c * 4), at = (i) => (ix ? ix[i] : i);
  if (t) for (let k = 0; k < n; k++) { const i = at(3 * k), j = at(3 * k + 1), l = at(3 * k + 2), x1 = p[3 * j] - p[3 * i], y1 = p[3 * j + 1] - p[3 * i + 1], z1 = p[3 * j + 2] - p[3 * i + 2], x2 = p[3 * l] - p[3 * i], y2 = p[3 * l + 1] - p[3 * i + 1], z2 = p[3 * l + 2] - p[3 * i + 2], s1 = t[2 * j] - t[2 * i], t1 = t[2 * j + 1] - t[2 * i + 1], s2 = t[2 * l] - t[2 * i], t2 = t[2 * l + 1] - t[2 * i + 1], d = s1 * t2 - s2 * t1; if (Math.abs(d) < 1e-14) continue; const r = 1 / d;
    let ux = (t2 * x1 - t1 * x2) * r, uy = (t2 * y1 - t1 * y2) * r, uz = (t2 * z1 - t1 * z2) * r, vx = (s1 * x2 - s2 * x1) * r, vy = (s1 * y2 - s2 * y1) * r, vz = (s1 * z2 - s2 * z1) * r; const a = 1 / (Math.hypot(ux, uy, uz) || 1), b = 1 / (Math.hypot(vx, vy, vz) || 1); ux *= a; uy *= a; uz *= a; vx *= b; vy *= b; vz *= b;
    for (const q of [i, j, l]) { A[3 * q] += ux; A[3 * q + 1] += uy; A[3 * q + 2] += uz; Bt[3 * q] += vx; Bt[3 * q + 1] += vy; Bt[3 * q + 2] += vz; } }
  for (let q = 0; q < c; q++) { let [x, y, z] = [A[3 * q], A[3 * q + 1], A[3 * q + 2]]; const [a, b, d] = [nn[3 * q], nn[3 * q + 1], nn[3 * q + 2]], [e, f, h] = [Bt[3 * q], Bt[3 * q + 1], Bt[3 * q + 2]]; if (x * x + y * y + z * z < 1e-8) { x = f * d - h * b; y = h * a - e * d; z = e * b - f * a; if (x * x + y * y + z * z < 1e-8) [x, y, z] = Math.abs(b) < 0.9 ? [d, 0, -a] : [0, d, -b]; }
    const l = 1 / (Math.hypot(x, y, z) || 1); out[4 * q] = x * l; out[4 * q + 1] = y * l; out[4 * q + 2] = z * l; out[4 * q + 3] = (b * z - d * y) * e + (d * x - a * z) * f + (a * y - b * x) * h < 0 ? -1 : 1; }
  g.setAttribute('aT', new THREE.BufferAttribute(out, 4));
}

/** 髮套和馬尾根部：紋路不照 uv，照頭髮梳的方向。髮帶後面往髮圈收，前面直直往下接到瀏海。aFlow：xy＝在流場裡的位置、z＝log2(流線編號一度有多寬)、w＝後頸照不到光的程度，負的是髮帶前面；aT：xyz＝跨過髮絲的方向 */
export function flowFrame(g, F) {
  const p = g.attributes.position.array, nn = g.attributes.normal.array, uv = g.attributes.uv.array, c = p.length / 3, ix = g.index.array, X = new Float32Array(c * 4), D = new Float64Array(c * 7), out = new Float32Array(c * 4), [c0, s0, h0, g0] = F.k, R = Math.PI / 180;
  for (let i = 0; i < c; i++) { const q = F.at(uv[2 * i], 1 - uv[2 * i + 1]); X[4 * i] = q[0]; X[4 * i + 1] = q[1]; X[4 * i + 3] = q[3] ? -10 : q[2] ?? 0; }
  for (let k = 0; k < ix.length; k += 3) { const i = ix[k], j = ix[k + 1], l = ix[k + 2], s1 = X[4 * j] - X[4 * i], t1 = X[4 * j + 1] - X[4 * i + 1], s2 = X[4 * l] - X[4 * i], t2 = X[4 * l + 1] - X[4 * i + 1], d = s1 * t2 - s2 * t1, w = Math.abs(d); if (w < 1e-6) continue; const um = (uv[2 * i] + uv[2 * j] + uv[2 * l]) / 3;
    for (const q of [i, j, l]) { if (Math.abs(uv[2 * q] - 0.5) < 1e-6 && um < 0.5 && F.side[1]) continue; // 正後方的中線：左右兩邊的髮流方向相反，只取一邊，不然會互相抵消
      for (let a = 0; a < 3; a++) { const e = p[3 * j + a] - p[3 * i + a], f = p[3 * l + a] - p[3 * i + a]; D[7 * q + a] += ((t2 * e - t1 * f) / d) * w; D[7 * q + 3 + a] += ((s1 * f - s2 * e) / d) * w; } D[7 * q + 6] += w; } }
  const N = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3();
  for (let q = 0; q < c; q++) { const x = X[4 * q], y = X[4 * q + 1], r = Math.hypot(x, y) || 1, h = Math.max(0, r - g0), j = h + h0, ik = 1 + (h * h) / j / s0, dk = (h * (h + 2 * h0)) / (j * j * s0), a = ((((Math.atan2(y, x) / R - c0 + 180) % 360) + 360) % 360) - 180, b = ((-a * dk) / ik) * R, w = D[7 * q + 6] || 1, P = (u, v, V) => V.set(...[0, 1, 2].map((k) => (D[7 * q + k] * u + D[7 * q + 3 + k] * v) / w));
    N.set(nn[3 * q], nn[3 * q + 1], nn[3 * q + 2]); if (X[4 * q + 3] < 0) { P(0, -1, S); P(1, 0, T); } else { P(x / r - y * b, y / r + x * b, S); P((-y * R) / ik, (x * R) / ik, T); } S.addScaledVector(N, -S.dot(N)); T.addScaledVector(N, -T.dot(N)); const l = S.lengthSq(); if (l > 1e-12) T.addScaledVector(S, -T.dot(S) / l); const W = T.length(); // S：沿著髮絲往外；T：編號多一度，橫著走多遠
    X[4 * q + 2] = W > 1e-6 ? Math.log2(W) : -9; if (W > 1e-6) T.divideScalar(W); else T.set(N.y, -N.x, 0).normalize(); B.crossVectors(N, T); out.set([T.x, T.y, T.z, B.dot(S) < 0 ? -1 : 1], 4 * q); }
  g.setAttribute('aFlow', new THREE.BufferAttribute(X, 4)); g.setAttribute('aT', new THREE.BufferAttribute(out, 4));
}

// ---------- 這個零件是什麼質料 ----------
const COAT = '116,59,150', INKS = new Set(['9,5,13', '10,7,10', '11,7,16']), SKINSH = '224,191,163', HAIRSH = '150,156,84', SHADEF = '78,37,108', SEAM = '74,48,70', SHINE = '232,232,240';
const HOSTDARK = { skin: C(176, 108, 92), hair: C(72, 66, 20), velvet: C(44, 20, 62), taffeta: C(74, 44, 106), white: C(162, 152, 182), leather: C(48, 28, 40), patent: C(34, 15, 48), metal: C(40, 35, 48), iron: C(34, 29, 40), cord: C(80, 10, 30), rubber: C(24, 18, 28) };
export function classify(m, host) { // 回傳 { kind, role }；role：base 一般、ink 黑影、shade 布的暗部、stitch 車線、hide 不要、keep 維持原樣（只有配件用）
  if (m.userData.prop) return m.userData.prop; // 配件：建的時候就註明了
  const u = m.material.uniforms ?? {}, c = u.uB ? key(u.uB.value) : '?', n = m.name, flat = !u.uS;
  if (n === 'seam') return { kind: 'velvet', role: 'stitch', y: 100 }; if (n === 'lacehole') return { kind: 'white', role: 'ink' }; if (n === 'eyelet') return { kind: 'metal', role: 'base' };
  // 完整統一身體與其解剖細線：同時用於穿衣與隱藏衣服模式；賽璐璐膚影貼片與服裝投影在精緻模式交由真實 AO 與立體打光取代
  if (n === 'body') return { kind: 'skin', role: INKS.has(c) ? 'ink' : c === SKINSH ? 'hide' : 'base' };
  if (n === 'clothshadow') return { kind: 'skin', role: 'hide' };
  if (n === 'void') return { kind: 'flat', role: 'ink' };
  if (m.userData.flatOnly) return { kind: 'hair', role: 'hide' }; // 只有平常畫法才要的整塊黑影
  if (['iris', 'pupil'].includes(n)) return { kind: 'eye', role: 'base' }; if (n === 'glint') return { kind: 'glow', role: 'base' };
  if (['eyewhite', 'eyeshade', 'teeth', 'tongue', 'mouthdark'].includes(n) && !INKS.has(c)) return { kind: 'flat', role: 'base' };
  if (['lash', 'crease', 'brow', 'lip'].includes(n) || (n === 'nose' && INKS.has(c))) return { kind: 'flat', role: 'facial' };
  if (c === SHINE || n === 'gloss' || (n === 'catface' && c === '214,210,222')) return { kind: 'flat', role: 'hide' };
  if (c === SEAM) return { kind: 'leather', role: 'stitch' }; if (c === '58,28,84') return { kind: 'velvet', role: 'ink' };
  if (n === 'petticoat') return { kind: 'taffeta', role: INKS.has(c) ? 'ink' : 'base' };
  if (n === 'bloomer') return { kind: 'white', role: INKS.has(c) ? 'ink' : 'base' };
  if (INKS.has(c)) return { kind: n === 'cuff' || n === 'frillshadow' || n === 'collar' ? 'white' : n === 'catface' || n === 'socket' || n === 'teeth' ? 'iron' : n === 'hole' ? 'leather' : n === 'tail' || n === 'part' || n === 'shock' || n === 'tie' ? 'hair' : n === 'finger' || n === 'earink' ? 'skin' : host, role: 'ink' };
  if (c === SKINSH || c === '253,226,212' || c === '252,232,220' || c === '214,178,156') return { kind: 'skin', role: 'shade' };
  if (['head', 'neck', 'ear', 'palm', 'leg', 'backskin'].includes(n)) return { kind: 'skin', role: 'base' };
  if (n === 'socket') return { kind: c === '?' ? 'flat' : 'glow', role: c === '?' ? 'hide' : 'base' };
  if (c === HAIRSH) return { kind: 'hair', role: 'shade' };
  if (['hair_cap', 'bang', 'tail', 'tailroot', 'shock', 'strand'].includes(n)) return { kind: 'hair', role: 'base' };
  if (n === 'cat' || n === 'skull') return { kind: 'iron', role: 'base' };
  if (n === 'boot') return { kind: 'patent', role: 'base' }; if (n === 'headband') return { kind: 'velvet', role: 'base' }; // 帽子和衣服是同一塊布（官方 4 號：帽子和泡袖的紫色一模一樣，沒有緞面的反光）
  if (c === SHADEF) return { kind: host === 'patent' ? 'patent' : 'velvet', role: 'shade' };
  if (c === COAT) return { kind: 'velvet', role: 'base' }; if (flat && c === '108,70,146') return { kind: 'taffeta', role: 'shade' };
  if (c === '152,110,184') return { kind: 'taffeta', role: 'base' };
  if (c === '132,97,121') return { kind: 'leather', role: 'base' };
  if (['186,185,188', '180,178,184'].includes(c)) return { kind: 'metal', role: 'base' };
  if (c === '198,38,76') return { kind: 'cord', role: 'base' }; if (n === 'sole') return { kind: 'rubber', role: 'base' };
  if (flat) return { kind: 'white', role: 'shade' };
  return { kind: 'white', role: 'base' };
}
/** 換成精緻材質。回傳 { list, swap(on), adopt(meshes, on) } */
export function dress(R, root, ao) {
  RR = R; G.uFoldT.value ??= tex('drape');
  const list = [], seen = new Set(), eyes = []; let host = 'skin', k = 0;
  const collectEyes = (ms) => {
    for (const m of ms) if (m.name === 'iris') { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, w = (b.max.x - b.min.x) / 2, h = (b.max.y - b.min.y) / 2, cx = (b.max.x + b.min.x) / 2; if (!eyes.length || Math.abs(eyes.at(-1).x - cx) > 2.2 || w > eyes.at(-1).z) eyes.push(V4(cx, (b.max.y + b.min.y) / 2, w, h)); }
  };
  const dressOne = (m) => {
    if (!m.isMesh || seen.has(m)) return null; seen.add(m); const prop = !!m.userData.prop, host0 = host; if (m.userData.prop?.role === 'keep') return null; // 玻璃、光：維持原樣
    const u = m.material.uniforms ?? {}; let { kind, role, y: decalY } = classify(m, host); m.userData.look = { kind, role };
    if (role === 'base' && !['metal', 'flat', 'eye', 'glow', 'iron'].includes(kind) && m.name !== 'earstrap' && m.name !== 'body' && (!u.uB || key(u.uB.value) !== '188,180,206')) host = kind; if (prop) host = host0;
    if (m.name === 'lacing' && kind === 'white') host = 'velvet';
    const g = m.geometry, c = u.uB ? fromU(u.uB.value) : C(10, 7, 10), len = spans(g);
    const A = (m.userData.up && ao.up) || ao; // 「異質者」的頭髮用自己那一份遮蔽；統一身體在穿衣時吃衣服 AO、隱藏衣服時切到 ao.body
    const o = { src: m.material, len, aot: A.tex, base: A.base.get(m) ?? -1, b: c, s: u.uS ? fromU(u.uS.value) : c.clone(), off: prop ? 0.13 : (k++ * 0.37) % 1, def: prop ? { PROP: 1 } : {} };
    if (m.userData.flow) { flowFrame(g, m.userData.flow); o.flow = m.userData.flow; o.def.FLOW = 1; } if (!g.attributes.aT) tangents(g); if (u.uS) Object.assign(o, { g: fromU(u.uG.value), gs: fromU(u.uGs.value), r: u.uR.value, t: u.uT.value, bk: u.uBk.value }); if (g.attributes.aCol) o.def.VCOL = 1;
    const dark = HOSTDARK[kind] ?? C(20, 12, 20), thin = Math.min(...len) < 2.4 && Math.max(...len) > 22;
    if (role === 'hide') { const it = { m, old: m.material, hide: true }; list.push(it); return it; }
    if (role === 'stitch' || (role === 'shade' && thin && kind !== 'hair' && kind !== 'skin')) { const along = len[0] > len[1] ? 'x' : 'y', L = Math.max(...len); o.stitch = (decalY ?? L) / 4.2; o.def.STITCH = decalY ? 'y' : along; o.b = kind === 'leather' ? C(190, 152, 172) : kind === 'white' ? C(170, 160, 196) : C(164, 108, 200); o.s = o.b.clone().multiplyScalar(0.45); o.flat = false; o.t = V2(0, -3); }
    else if (role === 'ink') { o.plain = true; o.def.INK = 1; o.rim = 0; o.b = kind === 'velvet' && g.attributes.uv && (g.attributes.uv.getY(0) < -0.02 || m.name === 'cloth') ? C(66, 31, 92) : dark; o.s = dark.clone().multiplyScalar(0.55); o.d = o.s; o.t = V2(-0.4, -3); const soft = m.name === 'fold' || m.name === 'ink' || m.name === 'part' || m.name === 'shock'; if (m.userData.deep) { const [a, b, k] = m.userData.deep; Object.assign(o.def, { FADE: a, FADEV: b, FADEA: k, DEEP: 1 }); } /* 只往一邊暈開的暗處：裙片之間的縫、帽子後緣。[兩頭, 往裡面, 多暗] */ else if (soft && g.attributes.uv && Math.min(...len) > 1.6 && Math.max(...len) < 400) { const decalUv = (() => { const a = g.attributes.uv; let lo = 9, hi = -9; for (let i = 0; i < a.count; i += Math.max(1, a.count >> 5)) { lo = Math.min(lo, a.getX(i), a.getY(i)); hi = Math.max(hi, a.getX(i), a.getY(i)); } return lo < -0.001 || hi > 1.001 || hi - lo < 0.9; })(); if (!decalUv) { const big = Math.min(...len) > 16 && kind !== 'hair'; o.def.FADE = kind === 'hair' ? '.34' : big ? '.30' : '.42'; o.def.FADEV = big ? '.42' : '.07'; o.def.FADEA = kind === 'hair' ? '.86' : big ? '.62' : '.9'; if (m.userData.root) o.def.DEEP = 1; /* 後頸的黑縫：根部在髮際線上，不暈開 */ } } }
    else if (role === 'facial') { o.plain = true; const cs = key(u.uB?.value ?? { x: 0.04, y: 0.03, z: 0.04 }); o.b = m.name === 'brow' ? (cs === '126,130,58' ? C(124, 118, 52) : C(70, 62, 24)) : m.name === 'nose' ? C(150, 88, 74) : m.name === 'lip' ? C(120, 56, 48) : m.name === 'crease' ? C(118, 66, 58) : C(44, 24, 28); o.s = o.b; o.flat = true; }
    else if (role === 'shade') { if (kind === 'skin') { const cs = key(u.uB?.value ?? { x: 0.9, y: 0.8, z: 0.7 }); o.b = m.name === 'body' ? C(248, 224, 210) : cs === '214,178,156' ? C(218, 168, 154) : m.name === 'finger' && !u.uS ? C(252, 224, 212) : C(242, 200, 182); o.s = m.name === 'body' ? C(236, 194, 178) : C(224, 164, 146); o.flat = m.name !== 'hairshadow' && m.name !== 'body'; } else { o.s = c.clone().multiplyScalar(0.62); o.t = V2(-0.1, -3); if (Math.min(...len) > 2) { const big = Math.min(...len) > 16; o.def.FADE = big ? '.3' : '.45'; o.def.FADEV = big ? '.42' : '.07'; o.def.FADEA = big ? '.6' : '.85'; } } }
    else if (kind === 'eye') { const e = eyes.reduce((a, q) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, x = (b.max.x + b.min.x) / 2; return !a || Math.abs(q.x - x) < Math.abs(a.x - x) ? q : a; }, null); o.eye = e; const rim = key(u.uB?.value ?? { x: 0.5, y: 0.5, z: 0.5 }) === '10,7,10'; if (rim) { o.b = m.name === 'pupil' ? C(26, 11, 9) : C(52, 24, 15); o.def.VCOL && delete o.def.VCOL; } o.s = o.b; o.rimdark = rim; }
    else if (kind === 'glow') { o.b = m.name === 'glint' ? C(255, 255, 255, 1.9) : c.clone().multiplyScalar(2.2); o.s = o.b; o.flat = true; }
    else if (kind === 'flat') { o.flat = true; }
    if (kind === 'skin' && role === 'base') { o.vt = V3(1.03, 1.10, 1.06); o.vs = V3(0.90, 0.68, 0.64); o.b = C(255, 250, 232); o.s = C(244, 206, 184); o.d = C(176, 114, 98); o.g = o.b; o.gs = o.s; if (m.name === 'neck' || m.name === 'body') { o.t = V2(-0.15, -2.4); } if (m.name === 'head' || m.name === 'ear') o.shk = 0; }
    if (kind === 'skin' && m.name === 'hairshadow') o.shk = 0; if (['nose', 'undereye', 'earink'].includes(m.name)) o.shk = 0;
    if (m.name === 'headband') { const q = M.coat.uniforms; o.b = o.g = fromU(q.uB.value); o.s = o.gs = fromU(q.uS.value); } // 顏色用衣服那一份
    if (kind === 'velvet' && role === 'base') { for (const q of ['b', 's', 'g', 'gs']) if (o[q]) o[q] = o[q].clone().multiply(V3(0.80, 0.86, 0.78)); }
    if (kind === 'leather' && role === 'base') { for (const q of ['b', 's', 'g', 'gs']) if (o[q]) o[q] = o[q].clone().multiply(V3(0.84, 0.95, 0.92)); }
    if (kind === 'white' && role === 'base') { o.b = o.b.clone().multiplyScalar(0.95); o.g = o.g?.clone().multiplyScalar(0.95); o.s = o.s.clone().multiply(V3(1.3, 1.3, 1.18)); o.d = o.s.clone().multiplyScalar(0.7); }
    if (kind === 'hair') { for (const q of ['b', 's', 'g', 'gs']) if (o[q]) o[q] = o[q].clone().multiply(V3(0.94, 1.01, 1.18)); if (role === 'base') for (const q of ['b', 'g']) o[q] = (o[q] ?? o.b).clone().multiplyScalar(0.9); } // 亮處照官方圖的髮色壓一點，整片才不會白掉
    if (o.flow) o.d = C(52, 46, 16); // 後頸照不到光的地方
    if (kind === 'taffeta' && role === 'base') { for (const q of ['b', 's', 'g', 'gs']) if (o[q]) o[q] = o[q].clone().multiply(V3(0.62, 0.58, 0.66)); }
    if (kind === 'white' && role === 'base') { o.b = o.b.clone().multiplyScalar(0.92); o.g = (o.g ?? o.b).clone().multiplyScalar(0.92); }
    if (kind === 'patent' && role === 'base') { for (const q of ['b', 's', 'g', 'gs']) if (o[q]) o[q] = o[q].clone().multiply(V3(0.62, 0.58, 0.68)); }
    if (['metal', 'iron'].includes(kind) && role === 'base') { const f = kind === 'metal' ? 0.98 : 0.80; o.b = o.b.clone().multiplyScalar(f); o.s = o.s.clone().multiplyScalar(f); }
    if (m.name === 'hole' || m.name === 'eyelet') { o.b = o.b.clone().multiplyScalar(0.6); }
    if (kind === 'hair' && A.hair?.base.has(m)) o.def.HAO = 1;
    const mat = make(kind, o); if (o.def.HAO) Object.assign(mat.uniforms, { uAOT2: { value: A.hair.tex }, uBase2: { value: A.hair.base.get(m) } }); if (kind === 'skin') mat.uniforms.uEye.value = V4(m.name === 'head' ? 1 : 0, 0, 0, 0); if (o.rimdark) mat.uniforms.uSh.value = V4(0.12, 0, 0, 0); if (m.name === 'headband') mat.uniforms.uSh.value.x = 0.3; // 帽子從正面看整片都是斜的，絨毛的泛光要收一點，才會跟衣服一樣深
    const ln = m.children.find((q) => q.name.endsWith('_line')), it = { m, old: m.material, mat, ln, kind, role, aoCloth: A.base.get(m) ?? -1, aoUp: m.userData.up ? -1 : ao.up?.base.get(m) ?? -1, aoDn: A.tex, aoUt: ao.up?.tex, aoBody: ao.body?.base.has(m) ? ao.body.base.get(m) : -1 };
    if (ln) { it.lold = ln.material; const q = KINDS[kind].line ?? [40, 24, 34], lu = ln.material.uniforms, id = kind + lu.w.value + '|' + lu.uPush.value; if (!lines.has(id)) lines.set(id, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: lu.w.value }, uLine: U.uLine, uPush: { value: lu.uPush.value }, c: { value: C(...q) } }, vertexShader: LINEV, fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); }' })); it.lnew = lines.get(id); }
    list.push(it); return it;
  };
  const all = root.children.filter((m) => m.isMesh);
  collectEyes(all);
  for (const m of [...all, ...(root.userData.props ?? [])]) dressOne(m);
  const applyOne = (q, on) => {
    if (q.hide) { q.m.visible = !on && !q.m.userData.up; return; }
    q.m.material = on ? q.mat : q.old; if (q.m.userData.both) q.m.geometry.setDrawRange(0, on ? Infinity : q.m.userData.both[0]); // 貼著髮片的細髮絲只在精緻渲染時畫
    if (q.ln) q.ln.material = on ? q.lnew : q.lold;
  };
  return {
    list,
    swap(on) { for (const q of list) applyOne(q, on); },
    setBodyAO(useBody) {
      if (!ao.body) return;
      for (const q of list) {
        if (!q.mat || q.aoBody < 0) continue;
        q.mat.uniforms.uAOT.value = useBody ? ao.body.tex : q.aoDn;
        q.mat.uniforms.uBase.value = useBody ? q.aoBody : q.aoCloth;
      }
    },
    /** 頭髮豎起來或放下：額頭、耳朵、帽子換成對應的那一份遮蔽（不覆寫 body／手掌的 aoBody） */
    setHairAO(up) {
      for (const q of list) {
        if (!q.mat || q.aoBody >= 0) continue;
        const b = up ? q.aoUp : q.aoCloth, t = up ? q.aoUt : q.aoDn;
        if (b >= 0 && t) { q.mat.uniforms.uAOT.value = t; q.mat.uniforms.uBase.value = b; }
      }
    },
    /** 看得到、還沒算過目前頭髮狀態遮蔽的零件 */
    missing: (up = false) => list.filter((q) => q.mat && !q.m.userData.prop && q.m.visible && q.aoBody < 0 && (up ? q.aoUp < 0 : q.aoCloth < 0)).map((q) => q.m),
    giveAO(a, up = false, active = true) {
      for (const q of list) {
        if (!a.base.has(q.m)) continue;
        if (up) { q.aoUt = a.tex; q.aoUp = a.base.get(q.m); }
        else { q.aoDn = a.tex; q.aoCloth = a.base.get(q.m); }
        if (active && q.mat) { q.mat.uniforms.uAOT.value = a.tex; q.mat.uniforms.uBase.value = a.base.get(q.m); }
      }
    },
    giveBodyAO(a) {
      ao.body = a;
      for (const q of list) {
        if (!a.base.has(q.m)) continue;
        q.aoBody = a.base.get(q.m);
      }
    },
    adopt(ms, on) { collectEyes(ms); for (const m of ms) { const it = dressOne(m); if (it && on) applyOne(it, true); } },
  };
}
