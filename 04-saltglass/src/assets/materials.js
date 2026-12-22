// What things are made of: 24 square, repeating textures drawn by the GPU when the page starts. Each has a colour
// with its roughness, and a normal with cavity and metal (or, for a net or a grating, what is not there).

import { Program, Texture, Target } from '../engine/gl.js';
import { VS_FULL, MATHS } from '../engine/glsl.js';

/** Layer numbers. */
export const M = {
  PLAIN: 0,
  ASPHALT: 1,
  CAST: 2,
  GRIME: 3,
  GLAZE: 4,
  SCALE: 5,
  BRICK: 6,
  PANEL: 7,
  CORR: 8,
  STEEL: 9,
  RUST: 10,
  GRATE: 11,
  CLOTH: 12,
  OILSKIN: 13,
  RUBBER: 14,
  PLANK: 15,
  TERRAZZO: 16,
  PLASTER: 17,
  RUG: 18,
  SETTS: 19,
  NET: 20,
  CARD: 21,
  KELP: 22,
  SKIN: 23,
};
export const LAYERS = 24;
/** Above this, a layer number means a page of the art atlas. */
export const ART = 64;

// metres across one repeat, depth of the relief in metres, 1 when the last channel cuts holes, share of close-up grain
const INFO = [
  [1.0, 0.0006, 0, 0.5],
  [3.0, 0.006, 0, 1.0],
  [4.0, 0.012, 0, 1.0],
  [4.0, 0.012, 0, 1.0],
  [2.4, 0.006, 0, 0.3],
  [1.0, 0.008, 0, 0.3],
  [1.2, 0.01, 0, 0.6],
  [3.0, 0.01, 0, 0.6],
  [1.6, 0.04, 0, 0.5],
  [1.0, 0.0006, 0, 0.6],
  [2.0, 0.008, 0, 1.0],
  [0.6, 0.02, 1, 0.3],
  [0.5, 0.0045, 0, 0.8],
  [1.0, 0.012, 0, 0.6],
  [0.5, 0.002, 0, 0.8],
  [2.4, 0.012, 0, 0.8],
  [1.2, 0.0015, 0, 0.3],
  [3.0, 0.004, 0, 0.8],
  [1.0, 0.004, 0, 0.8],
  [2.0, 0.03, 0, 0.9],
  [0.5, 0.01, 1, 0.3],
  [1.0, 0.002, 0, 0.8],
  [1.0, 0.03, 0, 0.8],
  [0.3, 0.0008, 0, 0.8],
];

const layerInfo = () => {
  const a = new Float32Array(LAYERS * 4);
  INFO.forEach((v, i) => a.set([1 / v[0], v[1], v[2], v[3]], i * 4));
  return a;
};

const HELP =
  MATHS +
  /* glsl */ `
in vec2 vUV; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform float uSize;
float ph(vec2 i, vec2 per, float s){ return hash1(vec3(mod(i,per),s)); }
float vn(vec2 p, vec2 per, float s){
  vec2 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(ph(i,per,s),ph(i+vec2(1,0),per,s),f.x),mix(ph(i+vec2(0,1),per,s),ph(i+vec2(1,1),per,s),f.x),f.y);
}
float fb(vec2 u, vec2 per, int n, float s){
  float a=0.5,t=0.0,r=0.0; vec2 p=u*per;
  for(int i=0;i<n;i++){ r+=a*vn(p,per,s+float(i)); t+=a; a*=0.5; p*=2.0; per*=2.0; } return r/t;
}
float rid(vec2 u, vec2 per, int n, float s){
  float a=0.5,t=0.0,r=0.0; vec2 p=u*per;
  for(int i=0;i<n;i++){ r+=a*(1.0-abs(vn(p,per,s+float(i))*2.0-1.0)); t+=a; a*=0.55; p*=2.0; per*=2.0; } return r/t;
}
vec3 vor(vec2 u, vec2 per, float s, float j){
  vec2 p=u*per, i=floor(p), f=p-i; float a=9.0,b=9.0,id=0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y); vec2 c=mod(i+g,per); vec2 o=vec2(hash1(vec3(c,s)),hash1(vec3(c,s+7.0)))*j+(1.0-j)*0.5;
    float d=length(g+o-f); if(d<a){b=a;a=d;id=hash1(vec3(c,s+13.0));} else if(d<b) b=d;
  }
  return vec3(a,b,id);
}
vec3 L(float r,float g,float b){ return pow(vec3(r,g,b),vec3(2.2)); }
float box(vec2 p, vec2 h, float r){ vec2 q=abs(p)-h+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
void tex(vec2 u, out vec3 c, out float r, out float h, out float m, out float o);
void main(){ vec3 c; float r,h,m,o; tex(vUV,c,r,h,m,o); oA=vec4(c,sat(r)); oB=vec4(h,m,o,1.0); }
`;

// each: colour c (linear), roughness r, height h 0..1, metal or cover m, cavity o
const DEF =
  'void tex(vec2 u, out vec3 c, out float r, out float h, out float m, out float o){ m=0.0; o=1.0; h=0.5; r=0.5; c=vec3(0.8);\n';
const RECIPES = [
  // plain: paint, plastic; a breath of unevenness
  `float n=fb(u,vec2(6),5,1.0), f=fb(u,vec2(60),3,2.0); c=vec3(0.94+0.06*n); r=0.46+0.12*n; h=0.4*f+0.4*n;`,
  // asphalt: stones in tar, worn tops
  `vec3 v=vor(u,vec2(150),1.0,1.0), w=vor(u,vec2(70),2.0,1.0); float n=fb(u,vec2(3),5,3.0), g=fb(u,vec2(24),4,4.0);
float st=smoothstep(0.55,0.15,v.x)*0.7+smoothstep(0.5,0.1,w.x)*0.4; h=st*0.7+0.3*g;
float tone=mix(0.17,0.30,v.z)*mix(0.7,1.1,st); c=pow(vec3(tone*0.98,tone,tone*1.04),vec3(2.2))*mix(0.65,1.25,n);
float tar=smoothstep(0.62,0.75,fb(u,vec2(5),4,9.0)); c*=1.0-0.35*tar; r=0.86-0.16*st*n-0.22*tar; o=0.6+0.4*st;`,
  // cast concrete in 2 m panels: joints, tie holes, runs of damp
  `float n=fb(u,vec2(4),6,1.0), f=fb(u,vec2(48),4,2.0), s=fb(u,vec2(40,3),4,3.0); vec2 q=abs(fract(u*2.0)-0.5);
float j=smoothstep(0.490,0.497,max(q.x,q.y)); vec2 t=abs(q-0.25); float hd=length(q-vec2(0.25));
float hole=smoothstep(0.022,0.016,hd), ring=smoothstep(0.03,0.022,hd)-hole;
float bub=smoothstep(0.16,0.10,vor(u,vec2(40),5.0,1.0).x)*step(0.75,vor(u,vec2(40),5.0,1.0).z);
float tone=0.56+0.10*(n-0.5)+0.06*(f-0.5); tone*=1.0-0.38*smoothstep(0.52,0.78,s)*smoothstep(0.35,0.65,n+0.1);
c=pow(vec3(tone,tone*0.985,tone*0.955),vec3(2.2)); c*=1.0-0.55*j-0.6*hole-0.35*bub;
h=0.72+0.10*(f-0.5)+0.12*(n-0.5)-0.55*j-0.7*hole-0.3*bub; r=0.78+0.12*f-0.10*smoothstep(0.55,0.8,s);
o=1.0-0.5*j-0.7*hole;`,
  // grimy concrete: chips, soot, rust runs
  `float n=fb(u,vec2(3),6,1.0), f=fb(u,vec2(40),4,2.0), s=fb(u,vec2(26,2),5,3.0),
  k=smoothstep(0.60,0.66,fb(u,vec2(7),5,6.0));
float tone=0.46+0.18*(n-0.5)+0.08*(f-0.5); tone*=1.0-0.55*smoothstep(0.45,0.8,s);
c=pow(vec3(tone,tone*0.96,tone*0.90),vec3(2.2)); float ru=smoothstep(0.66,0.85,fb(u,vec2(18,2),4,8.0));
c=mix(c,L(0.42,0.25,0.15),ru*0.55); c=mix(c,L(0.62,0.58,0.52),k*0.5); h=0.7+0.25*(f-0.5)-0.35*k; r=0.86-0.12*ru;
o=1.0-0.3*k;`,
  // salt glaze: big stoneware tiles in running bond, orange-peel gloss, colour pooled at the edges
  `vec2 g=u*vec2(4,8); float row=floor(g.y); g.x+=0.5*mod(row,2.0); vec2 id=floor(g), q=fract(g)-0.5; id.x=mod(id.x,4.0);
vec2 sz=vec2(0.6,0.3); float d=box(q*sz,sz*0.5-0.006,0.012); float in1=smoothstep(0.003,-0.003,d);
float t=hash1(vec3(id,1.0)), t2=hash1(vec3(id,2.0));
float peel=fb(u,vec2(130),3,4.0), sp=smoothstep(0.75,0.86,fb(u,vec2(90),2,5.0)); float pool=smoothstep(-0.045,0.0,d);
vec3 a=vec3(0.90+0.12*(t-0.5))*vec3(1.0,1.0+0.03*(t2-0.5),1.0+0.05*(t2-0.5)); a*=1.0-0.34*pool; a*=1.0-0.35*sp;
a*=0.92+0.16*fb(u,vec2(6),4,6.0); float chip=smoothstep(0.715,0.73,fb(u,vec2(14),4,7.0))*smoothstep(-0.10,0.0,d);
c=mix(pow(vec3(0.16,0.15,0.14),vec3(2.2)),pow(a,vec3(2.2)),in1); c=mix(c,L(0.66,0.55,0.42),chip*in1);
h=0.15+in1*(0.62+0.10*smoothstep(0.0,-0.02,d)+0.09*peel)-0.22*chip; r=mix(0.85,0.13+0.10*peel+0.14*sp,in1);
r=mix(r,0.8,chip); o=mix(0.45,1.0,in1);`,
  // scales: overlapping round tiles, like a fish
  `vec2 g=u*vec2(8,16); float best=-1.0; vec2 bid=vec2(0); float bd=0.0;
for(int k=1;k>=-1;k--){
  float row=floor(g.y)+float(k); float ox=0.5*mod(row,2.0); float cx=floor(g.x-ox)+0.5+ox;
  vec2 dd=vec2(g.x-cx,(g.y-row)*0.5); float d=length(dd-vec2(0.0,0.0));
  if(d<0.5&&g.y>=row){ best=1.0; bid=vec2(mod(cx-0.5,8.0),mod(row,16.0)); bd=d; break; }
}
if(best<0.0){
  float row=floor(g.y)-1.0; float ox=0.5*mod(row,2.0); float cx=floor(g.x-ox)+0.5+ox;
  bid=vec2(mod(cx-0.5,8.0),mod(row,16.0)); bd=length(vec2(g.x-cx,(g.y-row)*0.5));
}
float t=hash1(vec3(bid,1.0)); float e=smoothstep(0.5,0.44,bd); float n=fb(u,vec2(20),4,2.0);
c=pow(vec3(0.72+0.28*t)*vec3(1.0,0.99,0.97)*(0.9+0.2*(n-0.5)),vec3(2.2)); c*=mix(0.35,1.0,e);
h=0.25+0.5*e+0.22*(1.0-bd*2.0)+0.04*t; r=mix(0.8,0.17+0.18*n+0.12*t,e); o=mix(0.5,1.0,e);`,
  // glazed brick
  `vec2 g=u*vec2(5,12); float row=floor(g.y); g.x+=0.5*mod(row,2.0); vec2 id=floor(g); id.x=mod(id.x,5.0);
vec2 q=(fract(g)-0.5)*vec2(0.24,0.1); float d=box(q,vec2(0.12,0.05)-0.005,0.006);
float in1=smoothstep(0.0025,-0.0025,d); float t=hash1(vec3(id,1.0)), t2=hash1(vec3(id,3.0));
float n=fb(u,vec2(50),4,2.0), big=fb(u,vec2(3),4,5.0); vec3 a=vec3(0.80+0.30*(t-0.5));
a*=vec3(1.0,0.97+0.05*t2,0.95+0.07*t2); a*=0.85+0.3*(n-0.5)+0.25*(big-0.5);
c=mix(L(0.40,0.38,0.35),pow(max(a,0.0),vec3(2.2)),in1); h=0.2+in1*(0.6+0.12*t+0.15*(n-0.5));
r=mix(0.92,0.42+0.3*n*t2,in1); o=mix(0.55,1.0,in1);`,
  // painted steel plates with seams, bolts, scuffs down to the metal
  `vec2 g=u*vec2(2,3), q=abs(fract(g)-0.5)*vec2(1.5,1.0); vec2 e=vec2(0.75,0.5)-q; float d=min(e.x,e.y);
float j=smoothstep(0.010,0.004,d); vec2 b=vec2(0.75,0.5)-0.07-q; b.y=abs(fract((q.y)/0.21)-0.5)*0.21;
float bolt=smoothstep(0.016,0.010,length(vec2(e.x-0.05,b.y))); float id=hash1(vec3(mod(floor(g),vec2(2,3)),1.0));
float n=fb(u,vec2(5),6,2.0), f=fb(u,vec2(60),3,3.0), s=fb(u,vec2(50,3),4,4.0);
float scr=smoothstep(0.80,0.86,rid(u,vec2(9,30),2,5.0));
float wear=smoothstep(0.60,0.72,n*0.8+smoothstep(0.05,0.0,d)*0.32+scr*0.14);
float t=0.86+0.12*(id-0.5)-0.25*smoothstep(0.5,0.85,s)+0.06*(f-0.5);
c=mix(pow(vec3(t),vec3(2.2)),L(0.42,0.38,0.34),wear*0.85); c*=1.0-0.6*j; m=wear*0.65;
h=0.55-0.45*j+0.35*bolt+0.05*(f-0.5)-0.07*wear; r=0.42+0.14*f+0.20*smoothstep(0.5,0.85,s)+0.08*wear; o=1.0-0.55*j;`,
  // corrugated sheet
  `float w=0.5+0.5*cos(u.x*2.0*PI*16.0); float n=fb(u,vec2(4),6,1.0), s=fb(u,vec2(34,2),5,2.0), f=fb(u,vec2(60),3,3.0);
float lap=smoothstep(0.985,0.995,fract(u.y*1.0)); float rust=smoothstep(0.56,0.76,s*0.6+n*0.5);
float t=0.80-0.12*(1.0-w)+0.08*(f-0.5);
c=mix(pow(vec3(t),vec3(2.2)),mix(L(0.34,0.18,0.10),L(0.52,0.30,0.16),f),rust*0.9); m=0.35*(1.0-rust); h=w*0.9-0.2*lap;
r=mix(0.40+0.1*f,0.88,rust); o=0.72+0.28*w;`,
  // worked steel
  `float s=fb(u,vec2(3,220),3,1.0), n=fb(u,vec2(6),5,2.0), k=smoothstep(0.82,0.9,rid(u,vec2(14,5),3,3.0));
float t=0.66+0.12*(s-0.5)+0.08*(n-0.5)-0.1*k; c=pow(vec3(t,t*0.99,t*0.97),vec3(2.2)); m=1.0; r=0.27+0.18*s+0.16*n;
h=0.5+0.3*(s-0.5)-0.2*k;`,
  // rust
  `float n=fb(u,vec2(5),6,1.0), f=fb(u,vec2(30),5,2.0), v=vor(u,vec2(26),3.0,1.0).x; float fl=smoothstep(0.55,0.62,n);
c=mix(L(0.26,0.15,0.10),L(0.56,0.31,0.15),f*0.8+0.2*n); c=mix(c,L(0.20,0.17,0.16),fl*0.7);
h=0.45+0.4*(f-0.5)+0.25*fl-0.1*v; r=0.88-0.2*fl; m=0.15*fl; o=0.75+0.25*f;`,
  // walkway grating
  `vec2 g=u*vec2(4,16); vec2 q=abs(fract(g)-0.5); float bx=smoothstep(0.40,0.44,q.x), by=smoothstep(0.30,0.36,q.y);
float k=max(bx,by); float n=fb(u,vec2(12),4,1.0); c=pow(vec3(0.44+0.2*(n-0.5)),vec3(2.2)); m=k; h=k; r=0.55+0.2*n;
o=1.0;`,
  // woven cloth with soft folds
  `vec2 g=u*110.0; float a=sin(g.x*PI)*sin(g.x*PI), b=sin(g.y*PI)*sin(g.y*PI); float over=mod(floor(g.x)+floor(g.y),2.0);
float wv=mix(a,b,over); float fo=fb(u,vec2(3),4,1.0), n=fb(u,vec2(40),3,2.0); c=vec3(0.72+0.2*(wv-0.5)+0.18*(n-0.5));
c*=c; h=0.20*wv+0.85*fo; r=0.92-0.05*wv; o=0.8+0.2*wv;`,
  // oilskin: waxed, creased
  `float cr=rid(u,vec2(5),5,1.0), n=fb(u,vec2(4),5,2.0), f=fb(u,vec2(70),2,3.0); float k=smoothstep(0.66,0.9,cr);
c=pow(vec3(0.86+0.10*(n-0.5)+0.10*k),vec3(2.2)); h=0.55*n+0.5*k+0.05*f; r=0.33+0.16*n+0.16*k; o=1.0-0.25*(1.0-n)*k;`,
  // rubber
  `float f=fb(u,vec2(80),3,1.0), n=fb(u,vec2(5),4,2.0); c=pow(vec3(0.24+0.05*f+0.08*(n-0.5)),vec3(2.2)); h=f;
r=0.70+0.16*n;`,
  // dock planks, silvered and wet-stained
  `vec2 g=u*vec2(12,1); float id=floor(g.x); float off=hash1(vec3(id,4.0,1.0)); float y=fract(u.y+off);
float q=abs(fract(g.x)-0.5); float gap=smoothstep(0.455,0.485,q); float end=smoothstep(0.004,0.002,abs(y-0.5));
float t=hash1(vec3(id,step(0.5,y),2.0)); float gr=fb(vec2(u.x+t*0.37,u.y),vec2(90,4),4,3.0), n=fb(u,vec2(5),4,5.0);
float nail=smoothstep(0.012,0.008,length(vec2((q-0.25)*0.2,abs(y-0.5)-0.02)*2.4));
float tone=0.44+0.20*(t-0.5)+0.24*(gr-0.5)+0.12*(n-0.5); c=pow(vec3(tone*1.03,tone*0.93,tone*0.80),vec3(2.2));
c*=1.0-0.8*max(gap,end); c=mix(c,vec3(0.02),nail*0.7); h=0.75+0.2*(gr-0.5)-0.7*max(gap,end); r=0.74-0.2*n*t;
o=1.0-0.6*max(gap,end);`,
  // terrazzo in triangles, polished
  `vec2 s=u*vec2(4,4); vec2 g=vec2(s.x+0.0,s.y); vec2 id=floor(g), q=fract(g); float up=step(q.x+q.y,1.0);
float dg=abs(q.x+q.y-1.0)*0.7071; float ed=min(min(min(q.x,1.0-q.x),min(q.y,1.0-q.y)),dg);
float gr=smoothstep(0.018,0.008,ed); float t=hash1(vec3(mod(id,4.0),up));
vec3 v=vor(u,vec2(56),1.0,1.0), w=vor(u,vec2(110),2.0,1.0);
float ch=smoothstep(0.42,0.36,v.x)*step(0.35,v.z), cs=smoothstep(0.4,0.3,w.x)*step(0.55,w.z);
vec3 base=mix(vec3(0.60),vec3(0.78),step(0.5,t)); base=mix(base,vec3(0.92),ch*step(0.6,v.z));
base=mix(base,vec3(0.36),ch*step(v.z,0.6)); base=mix(base,vec3(0.86),cs*0.6); c=pow(base*(0.96+0.08*t),vec3(2.2));
c=mix(c,vec3(0.05),gr); h=0.8-0.6*gr; float n=fb(u,vec2(5),5,3.0); r=mix(0.12+0.20*n*n,0.8,gr); o=1.0-0.4*gr;`,
  // plaster
  `float n=fb(u,vec2(4),6,1.0), f=fb(u,vec2(70),3,2.0), s=fb(u,vec2(22,2),4,3.0);
float t=0.90+0.06*(f-0.5)+0.10*(n-0.5)-0.14*smoothstep(0.55,0.85,s); c=pow(vec3(t,t*0.99,t*0.97),vec3(2.2));
h=0.5+0.35*(f-0.5)+0.25*(n-0.5); r=0.72+0.14*f;`,
  // rug: stepped waves, thick pile
  `vec2 g=u*vec2(8,8); float zig=abs(fract(g.x*0.5)-0.5)*2.0; float b=fract((g.y+floor(zig*4.0)*0.25)*0.5);
float a=step(0.5,b), k=step(0.40,abs(b-0.5)); float pile=fb(u,vec2(150),2,1.0), n=fb(u,vec2(8),3,2.0);
c=mix(vec3(0.62),vec3(0.95),a); c=mix(c,vec3(0.30),k); c*=0.72+0.5*pile; c*=c; h=0.8*pile+0.2*n; r=0.97;
o=0.75+0.25*pile;`,
  // setts: hewn stone blocks in rows
  `vec2 g=u*vec2(12,16); float row=floor(g.y); g.x+=0.5*mod(row,2.0)+0.18*(hash1(vec3(mod(row,16.0),1.0,1.0))-0.5);
vec2 id=vec2(mod(floor(g.x),12.0),mod(row,16.0)), q=fract(g)-0.5; float t=hash1(vec3(id,2.0)), t2=hash1(vec3(id,3.0));
float n=fb(u,vec2(48),4,2.0), big=fb(u,vec2(3),4,6.0);
float d=box(q*vec2(0.1667,0.125)+0.006*(n-0.5),vec2(0.0833,0.0625)-0.010-0.004*t,0.022);
float in1=smoothstep(0.004,-0.006,d); float dome=smoothstep(0.0,-0.045,d); float tone=0.40+0.16*(t-0.5)+0.20*(n-0.5);
c=mix(L(0.17,0.17,0.13),pow(vec3(tone,tone*0.99,tone*(0.95+0.08*t2)),vec3(2.2)),in1); c*=0.8+0.4*big;
h=0.12+in1*(0.45+0.32*dome+0.12*(n-0.5)+0.08*t); r=mix(0.95,0.52+0.26*n,in1); o=mix(0.5,1.0,in1);`,
  // net of knotted cord
  `vec2 g=vec2(u.x+u.y,u.x-u.y)*4.0; vec2 q=abs(fract(g)-0.5);
float k=max(smoothstep(0.435,0.455,q.x),smoothstep(0.435,0.455,q.y)); float kn=smoothstep(0.16,0.12,length(0.5-q));
k=max(k,kn); float n=fb(u,vec2(90),2,1.0); c=pow(vec3(0.62+0.3*(n-0.5)),vec3(2.2)); m=k; h=k*(0.6+0.4*kn); r=0.9;`,
  // cardboard
  `float w=0.5+0.5*cos(u.x*2.0*PI*140.0); float n=fb(u,vec2(5),5,1.0), f=fb(u,vec2(80,20),3,2.0);
float t=0.70+0.10*(n-0.5)+0.06*(f-0.5)+0.02*w; c=pow(vec3(t,t*0.80,t*0.60),vec3(2.2)); h=0.4*w+0.4*n; r=0.90;`,
  // kelp, moss, wet leaves
  `vec3 v=vor(u,vec2(14),1.0,1.0), w=vor(u,vec2(30),2.0,1.0); float n=fb(u,vec2(6),5,3.0);
float lf=smoothstep(0.7,0.1,v.x); vec3 a=mix(L(0.16,0.20,0.10),L(0.36,0.42,0.18),v.z*0.6+0.4*n);
c=a*(0.35+0.9*lf)*(0.8+0.4*w.z); h=lf*0.7+0.3*smoothstep(0.6,0.1,w.x); r=0.55+0.3*n; o=0.4+0.6*lf;`,
  // skin
  `vec3 v=vor(u,vec2(70),1.0,1.0); float n=fb(u,vec2(5),4,2.0), f=fb(u,vec2(40),3,3.0);
c=pow(vec3(0.95+0.10*(n-0.5)+0.04*(f-0.5)),vec3(2.2)); h=0.6*smoothstep(0.0,0.5,v.x)+0.4*f; r=0.46+0.12*n;
o=0.9+0.1*v.x;`,
];

const FS_NORMAL =
  MATHS +
  /* glsl */ `
in vec2 vUV; out vec4 o; uniform sampler2D tH; uniform vec4 uP; // texel, relief / width of the repeat
void main(){ float e=uP.x; vec4 c=texture(tH,vUV);
  float l=texture(tH,vUV-vec2(e,0)).r, r=texture(tH,vUV+vec2(e,0)).r, d=texture(tH,vUV-vec2(0,e)).r,
    u=texture(tH,vUV+vec2(0,e)).r;
  vec2 n=vec2(l-r,d-u)*uP.y/(2.0*e); n/=sqrt(1.0+dot(n,n)); o=vec4(n*0.5+0.5,c.b,c.g); }`;

export class Materials {
  constructor(ctx, size = 512) {
    this.ctx = ctx;
    this.size = size;
    this.info = layerInfo();
    this.color = new Texture(ctx, {
      w: size,
      h: size,
      layers: LAYERS,
      format: 'srgb8',
      mips: true,
      wrap: 'repeat',
      aniso: 8,
    });
    this.shape = new Texture(ctx, {
      w: size,
      h: size,
      layers: LAYERS,
      format: 'rgba8',
      mips: true,
      wrap: 'repeat',
      aniso: 4,
    });
    this.tmp = new Texture(ctx, { w: size, h: size, format: 'rgba16f', wrap: 'repeat' });
    this.progs = RECIPES.map((r, i) => new Program(ctx.gl, `material ${i}`, VS_FULL, HELP + DEF + r + '}'));
    this.norm = new Program(ctx.gl, 'material normals', VS_FULL, FS_NORMAL);
    this.vao = ctx.gl.createVertexArray();
    this.at = 0;
  }
  /** Draws the next layer; false when there is none left. */
  step() {
    const i = this.at++;
    if (i >= LAYERS) return false;
    const { ctx, size } = this,
      gl = ctx.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    const a = new Target(ctx, { color: [this.color, this.tmp], layer: i }).bind();
    this.progs[i].use().f('uSize', INFO[i][0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const b = new Target(ctx, { color: [this.shape], layer: i }).bind();
    this.norm
      .use()
      .tex('tH', this.tmp)
      .f('uP', 1 / size, INFO[i][1] / INFO[i][0], 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    a.free();
    b.free();
    gl.deleteProgram(this.progs[i].p);
    if (i === LAYERS - 1) {
      this.color.mipmap();
      this.shape.mipmap();
      this.tmp.free();
    }
    return true;
  }
}
