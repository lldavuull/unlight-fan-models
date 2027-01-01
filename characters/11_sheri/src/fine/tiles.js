// 布紋、皮革、髮絲、金屬刮痕：全部用算式在開網頁時算出來，沒有任何圖檔。
// 每張是可無縫接續的小方塊：rg＝表面傾斜（法線）、b＝高低、a＝顏色深淺變化。
import { THREE } from '../lib.js';
const QUAD = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), QS = new THREE.Scene(), QC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); QS.add(QUAD); QUAD.frustumCulled = false;
export const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export const quad = (R, mat, rt) => { QUAD.material = mat; const old = R.getRenderTarget(); R.setRenderTarget(rt); R.render(QS, QC); R.setRenderTarget(old); };
const NOISE = `
uint hu(uvec2 q){ q=q*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return n; }
float h1(vec2 p, vec2 per){ return float(hu(uvec2(ivec2(mod(p,per))+7)))/4294967295.; }
vec2 h2(vec2 p, vec2 per){ uint n=hu(uvec2(ivec2(mod(p,per))+19)); return vec2(float(n&65535u),float(n>>16))/65535.; }
float vn(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i,per),h1(i+vec2(1,0),per),f.x),mix(h1(i+vec2(0,1),per),h1(i+vec2(1,1),per),f.x),f.y); }
float fbm(vec2 uv, vec2 f){ float s=0.,a=.5; for(int k=0;k<5;k++){ s+=a*vn(uv*f,f); f*=2.; a*=.5; } return s/.96875; }
vec3 voro(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h2(i+g,per),r=g+o*.82+.09-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h1(i+g+31.,per); } else b=min(b,d); } return vec3(sqrt(a),sqrt(b),id); }
#define PI 3.14159265
`;
const H = { // 回傳 vec2(高度, 顏色變化)
  // 斜紋布：96 條經紗，兩上一下，斜的稜線
  twill: `vec2 p=uv*96.; vec2 i=floor(p),f=fract(p); float th=mix(.72,1.,h1(vec2(i.x,3.),vec2(96.)))*mix(.8,1.,vn(vec2(i.x*7.3,uv.y*24.),vec2(701.,24.)));
    float d=fract((p.x+p.y)/3.), rib=pow(sin(PI*d),.8), w=1.-pow(abs(f.x*2.-1.),2.2); float h=rib*(.62+.38*w)*th; return vec2(h, .5+.5*(h-.45)+.25*(fbm(uv,vec2(6.))-.5));`,
  // 絲絨：絨毛倒向不一造成的一塊塊深淺（大小照官方立繪量：半相關 6～8 單位），加上極細的絨毛
  velvet: `vec2 q=uv+.025*(vec2(fbm(uv,vec2(5.)),fbm(uv+.3,vec2(5.)))-.5); float n=fbm(q,vec2(7.,9.)), p=vn(q*vec2(17.,13.),vec2(17.,13.)), f=h1(floor(uv*420.),vec2(420.)), g=vn(uv*vec2(210.,150.),vec2(210.,150.)); float t=.6*smoothstep(.28,.72,n)+.4*smoothstep(.12,.88,p); return vec2(.60*t+.13*f+.17*g, .86*t+.14*f);`,
  // 塔夫綢：橫向的細紗結，薄而挺
  taffeta: `float a=vn(uv*vec2(9.,190.),vec2(9.,190.)), b=vn(uv*vec2(170.,6.)+3.,vec2(170.,6.)), n=fbm(uv+.02*vec2(fbm(uv,vec2(4.))),vec2(9.,8.)); return vec2(.34*a+.22*b+.44*n, .5+.26*(a-.5)+.16*(b-.5)+.95*(n-.5));`,
  // 垂墜：順著布往下的寬緩起伏，沒有銳利的折線
  drape: `vec2 q=uv+.05*(vec2(fbm(uv,vec2(2.)),fbm(uv+.31,vec2(3.,2.)))-.5); float a=vn(q*vec2(5.,1.),vec2(5.,1.)), b=vn(q*vec2(9.,2.)+4.,vec2(9.,2.)), c=vn(q*vec2(15.,4.)+8.,vec2(15.,4.)); return vec2(.62*a+.28*b+.10*c, .5);`,
  // 平織棉布：粗細不一的紗
  plain: `vec2 p=uv*64.; vec2 i=floor(p),f=fract(p)-.5; float c=mod(i.x+i.y,2.), a=mix(.75,1.,h1(vec2(i.x,1.),vec2(64.)))*mix(.8,1.,vn(vec2(i.x*3.1,uv.y*16.),vec2(199.,16.))), b=mix(.75,1.,h1(vec2(2.,i.y),vec2(64.)))*mix(.8,1.,vn(vec2(uv.x*16.,i.y*3.1),vec2(16.,199.)));
    float x=sqrt(max(0.,1.-3.6*f.x*f.x))*(.55+.45*cos(f.y*PI))*a, y=sqrt(max(0.,1.-3.6*f.y*f.y))*(.55+.45*cos(f.x*PI))*b, h=c>.5?max(x,y*.45):max(y,x*.45); return vec2(h, .5+.6*(h-.6)+.3*(fbm(uv,vec2(5.))-.5));`,
  // 緞面：很細的長浮紗
  satin: `float a=vn(uv*vec2(256.,5.),vec2(256.,5.)), b=vn(uv*vec2(128.,3.)+9.,vec2(128.,3.)), c=fbm(uv,vec2(4.)); return vec2(.5*a+.35*b+.3*c, .5+.35*(a-.5)+.3*(c-.5));`,
  // 皮革：不規則的小顆粒＋幾道較深的皺
  leather: `vec2 q=uv+.012*vec2(fbm(uv,vec2(8.)),fbm(uv+.37,vec2(8.))); vec3 v=voro(q*46.,vec2(46.)), w=voro(q*vec2(9.,12.)+.5,vec2(9.,12.)); float g=smoothstep(.02,.34,v.y-v.x), k=smoothstep(0.,.09,w.y-w.x), n=fbm(uv,vec2(10.)); return vec2(g*(.75+.25*v.z)*.75+.25*k+.18*n, .5+.5*(g-.7)+.45*(k-.8)+.5*(n-.5));`,
  // 髮絲：沿 v 方向拉長的線，粗細三層
  hair: `float w=.010*(fbm(uv*vec2(1.,1.),vec2(3.,4.))-.5); vec2 q=uv+vec2(w,0.); float a=vn(q*vec2(36.,2.),vec2(36.,2.)), b=vn(q*vec2(96.,3.)+5.,vec2(96.,3.)), c=vn(q*vec2(230.,4.)+3.,vec2(230.,4.)); float h=.46*a+.34*b+.20*c; return vec2(h, .42*smoothstep(.1,.9,a)+.33*b+.25*c);`,
  // 金屬：細刮痕＋不均勻的霧面
  metal: `float s=pow(vn(uv*vec2(170.,4.)+2.,vec2(170.,4.)),7.)+pow(vn(vec2(uv.x+uv.y,uv.y-uv.x)*vec2(120.,6.),vec2(120.,6.)),9.); float n=fbm(uv,vec2(5.)), m=fbm(uv+.4,vec2(22.)); return vec2(.62*n+.16*m-.12*s, .5+.8*(n-.5)+.25*(m-.5)-.12*s);`,
  // 布的大皺褶：斜斜的長稜線
  fold: `vec2 q=uv+.09*vec2(fbm(uv,vec2(2.,3.))-.5,fbm(uv+.31,vec2(3.,2.))-.5); float a=vn(q*vec2(6.,2.),vec2(6.,2.)), b=vn(q*vec2(11.,3.)+4.,vec2(11.,3.)), c=vn(q*vec2(19.,6.)+8.,vec2(19.,6.)); float r=1.-abs(2.*a-1.), s=1.-abs(2.*b-1.); return vec2(.55*r*r+.32*s*s+.13*c, .5);`,
};
/** 算出一張；size 邊長（px）、amp 傾斜強度（高度差 1 相當於幾個 texel） */
export function tile(R, name, size, amp) {
  const T = (mip) => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: mip ? THREE.LinearFilter : THREE.NearestFilter, generateMipmaps: mip, anisotropy: mip ? 16 : 1, depthBuffer: false });
  const a = T(false), b = T(true);
  quad(R, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `precision highp float; precision highp int; varying vec2 vUv; ${NOISE} vec2 H(vec2 uv){ ${H[name]} } void main(){ gl_FragColor=vec4(H(vUv),0.,1.); }` }), a);
  quad(R, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: a.texture }, k: { value: amp } }, vertexShader: VS, fragmentShader: `uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ ivec2 s=textureSize(t,0), p=ivec2(vUv*vec2(s));
    #define G(dx,dy) texelFetch(t,(p+ivec2(dx,dy)+s)%s,0).r
    float gx=(G(1,0)-G(-1,0))*2.+(G(1,1)-G(-1,1))+(G(1,-1)-G(-1,-1)), gy=(G(0,1)-G(0,-1))*2.+(G(1,1)-G(1,-1))+(G(-1,1)-G(-1,-1)); vec2 c=texelFetch(t,p,0).xy; gl_FragColor=vec4(-vec2(gx,gy)*k/8.,c); }` }), b);
  a.dispose(); return b.texture;
}
