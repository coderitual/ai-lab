// The full-screen passes of a frame. What each one is for is told in docs/engine.md; Renderer.js runs them.

import { FRAME, MATHS, SURFACE, BRDF, OCTA, SKYMAP, FOG } from './glsl.js';
import { LIGHTS } from './lights.js';

const IN = 'in vec2 vUV;\n';

/** Half-size depth in metres. Takes the nearest of four in a chequerboard with the farthest, so edges keep both. */
export const FS_LINZ =
  FRAME +
  IN +
  /* glsl */ `
uniform sampler2D gDepth; out float o;
float vz(float d){ float n=uMisc.y, f=uMisc.z; return n*f/(f - d*(f-n)); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy)*2, m = textureSize(gDepth,0)-1;
  float a=texelFetch(gDepth,min(p,m),0).r, b=texelFetch(gDepth,min(p+ivec2(1,0),m),0).r,
    c=texelFetch(gDepth,min(p+ivec2(0,1),m),0).r, d=texelFetch(gDepth,min(p+1,m),0).r;
  ivec2 h = ivec2(gl_FragCoord.xy);
  o = vz(((h.x+h.y)&1)==0 ? min(min(a,b),min(c,d)) : max(max(a,b),max(c,d)));
}`;

/** Ambient occlusion: the horizon found along a few directions in the half-size depth. */
export const FS_AO =
  FRAME +
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tLinZ, g1; uniform vec4 uAo; // radius in metres, strength, -, -
out vec2 o;
vec3 vp(vec2 uv, float z){ return vec3((uv*2.0-1.0)/vec2(uProj[0][0],uProj[1][1]),-1.0)*z; }
void main(){
  float z = texelFetch(tLinZ, ivec2(gl_FragCoord.xy), 0).r;
  o = vec2(1.0, z);
  if (z > uMisc.z*0.98) return;
  vec3 P = vp(vUV, z), V = normalize(-P);
  vec3 N = normalize(mat3(uView)*(texture(g1, vUV).rgb*2.0-1.0));
  vec2 res = vec2(textureSize(tLinZ,0));
  float rpx = clamp(uAo.x*uProj[1][1]*0.5*res.y/z, 3.0, res.y*0.16);
  float n0 = ign(gl_FragCoord.xy, uMisc.w), n1 = fract(n0*7.13+ign(gl_FragCoord.yx+31.0, uMisc.w));
  float vis = 0.0;
  for (int i=0;i<AO_DIRS;i++){
    float ph = (float(i)+n0)*PI/float(AO_DIRS); vec2 d = vec2(cos(ph),sin(ph));
    vec3 D = vec3(d,0.0), oD = D - dot(D,V)*V, ax = normalize(cross(oD,V));
    vec3 pN = N - ax*dot(N,ax); float ln = length(pN), cn = sat(dot(pN,V)/ln), gn = sign(dot(oD,pN))*acos(cn);
    float hv = 0.0;
    for (int s=0;s<2;s++){
      float sg = s==0 ? -1.0 : 1.0, c = -1.0;
      for (int j=0;j<AO_STEPS;j++){
        float t = (float(j)+0.25+n1*0.75)/float(AO_STEPS); t *= t;
        vec2 q = vUV + sg*d*(t*rpx+1.0)/res;
        float zz = texture(tLinZ, q).r; vec3 e = vp(q, zz)-P; float l = length(e);
        float w = sat(1.0 - l*l/(uAo.x*uAo.x*1.6));
        c = max(c, mix(-1.0, dot(e/l,V), w));
      }
      float h = sg*acos(c); h = gn + clamp(h-gn, -PI*0.5, PI*0.5);
      hv += (cn + 2.0*h*sin(gn) - cos(2.0*h-gn))*0.25;
    }
    vis += ln*hv;
  }
  o.x = pow(sat(vis/float(AO_DIRS)), uAo.y);
}`;

export const FS_AOBLUR =
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tAo; uniform vec4 uDir; out vec2 o;
void main(){
  vec2 c = texture(tAo, vUV).rg; float s=c.r, w=1.0;
  for (int i=-2;i<=2;i++){
    if(i==0) continue; vec2 q = texture(tAo, vUV+uDir.xy*float(i)).rg;
    float k = exp(-abs(q.g-c.g)*12.0/(c.g*0.15+0.2))*(1.0-abs(float(i))*0.22); s+=q.r*k; w+=k;
  }
  o = vec2(s/w, c.g);
}`;

/** Light probes: small octahedral pictures of the surroundings, already blurred for each roughness, and the light they
 *  give a surface. Up to PROBES of them are in play at once, each with the box it speaks for. */
export const PROBES = 8;
export const PROBE =
  OCTA +
  /* glsl */ `
uniform sampler2DArray tProbe, tIrr;
uniform vec4 uPrPos[${PROBES}];  // position, layer (-1: none)
uniform vec4 uPrBox[${PROBES}];  // half extents, softness of its edge in metres
uniform vec4 uPrMid[${PROBES}];  // middle of the box, 1 when reflections are bent to its walls
uniform vec4 uPrGain;
float prW(int i, vec3 p){
  vec3 d = uPrBox[i].xyz - abs(p-uPrMid[i].xyz); return sat(min(d.x,min(d.y,d.z))/uPrBox[i].w);
}
vec3 ambientAt(vec3 p, vec3 N){
  vec3 s=vec3(0); float w=0.0;
  for(int i=0;i<${PROBES};i++){
    if(uPrPos[i].w<0.0) break; float k=prW(i,p); if(k<=0.0) continue;
    k*=k*(1.0/(1.0+dot(p-uPrPos[i].xyz,p-uPrPos[i].xyz)*0.004));
    s+=k*textureLod(tIrr, vec3(octa(N)*0.875+0.0625, uPrPos[i].w),0.0).rgb; w+=k;
  }
  float e = max(0.0, 1.0-w*4.0);
  vec3 sk = skyAt(normalize(vec3(N.x,max(N.y,-0.1)*0.5+0.35,N.z)),7.0)*uGrade.w*(0.55+0.45*N.y);
  sk = mix(sk, uFogCol.rgb*2.0, uFogCol.a);
  return w>0.0 ? mix(s/w*uPrGain.x, sk, e) : sk;
}
vec3 reflectAt(vec3 p, vec3 R, float rough){
  vec3 s=vec3(0); float w=0.0; float lod = rough*(float(PROBE_MIPS)-1.0);
  for(int i=0;i<${PROBES};i++){
    if(uPrPos[i].w<0.0) break; float k=prW(i,p); if(k<=0.0) continue;
    k*=k*(1.0/(1.0+dot(p-uPrPos[i].xyz,p-uPrPos[i].xyz)*0.004));
    vec3 d=R;
    if(uPrMid[i].w>0.5){
      vec3 q=p-uPrMid[i].xyz, t=(sign(R)*uPrBox[i].xyz-q)/(R+vec3(1e-6)*sign(R)+1e-9); float m=min(t.x,min(t.y,t.z));
      d=normalize(p+R*max(m,0.0)-uPrPos[i].xyz);
    }
    float e = exp2(lod)*0.5/PROBE_SIZE; vec2 u = clamp(octa(d), e, 1.0-e);
    s+=k*textureLod(tProbe, vec3(u, uPrPos[i].w), lod).rgb; w+=k; }
  float e = max(0.0, 1.0-w*4.0);
  vec3 sk = skyAt(vec3(R.x,max(R.y,0.015),R.z), 1.0+rough*6.0)*uGrade.w*mix(0.35,1.0,smoothstep(-0.05,0.35,R.y));
  sk = mix(sk, uFogCol.rgb*1.5, uFogCol.a);
  return w>0.0 ? mix(s/w*uPrGain.x, sk, e) : sk;
}
`;

export const SHADOWS = /* glsl */ `
uniform sampler2DShadow tShadow;
uniform mat4 uSunM[3]; uniform vec4 uSunT[3]; uniform vec4 uSunR; // tiles in uv, far edge of each cascade
uniform mat4 uSpM[8]; uniform vec4 uSpT[8];
const vec2 DISK[8] = vec2[8](vec2(-0.7071,0.7071),vec2(-0.0,-0.875),vec2(0.5303,0.5303),vec2(-0.625,-0.0),
  vec2(0.3536,-0.3536),vec2(-0.0,0.375),vec2(-0.1768,-0.1768),vec2(0.125,0.0));
float tap(vec4 tile, vec3 q, vec2 o){
  vec2 u = clamp(q.xy, 0.004, 0.996); u = tile.xy + clamp(u+o,vec2(0.003),vec2(0.997))*tile.zw;
  return texture(tShadow, vec3(u, q.z));
}
float pcf(vec4 tile, vec3 q, float r, float n){
  float a=n*6.283, c=cos(a), s=sin(a); mat2 m=mat2(c,s,-s,c); float v=0.0;
  for(int i=0;i<SH_TAPS;i++) v+=tap(tile,q,m*DISK[i]*r); return v/float(SH_TAPS);
}
float sunShadow(vec3 p, vec3 N, float z, float n){
  int c = z<uSunR.x?0:z<uSunR.y?1:z<uSunR.z?2:3; if(c>2) return 1.0;
  float tx = uSunR.w*(c==0?1.0:c==1?uSunR.y/uSunR.x:uSunR.z/uSunR.x);
  vec4 h = uSunM[c]*vec4(p+N*tx*2.0,1.0); vec3 q = h.xyz*0.5+0.5; if(q.z>=1.0) return 1.0; q.z -= 0.0004*float(c+1);
  return pcf(uSunT[c], q, 0.0016*uSunCol.a/float(c*2+1), n);
}
float spotShadow(int i, vec3 p, vec3 N, vec3 L, float n){
  vec4 h = uSpM[i]*vec4(p+N*0.03,1.0); if(h.w<=0.0) return 1.0; vec3 q=h.xyz/h.w*0.5+0.5;
  if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))) return 1.0;
  q.z -= 0.0012/max(h.w,0.4)*0.6; return pcf(uSpT[i], q, 0.008, n);
}
`;

/** One lamp's light on a surface, diffuse and gloss apart. */
export const LAMPS = /* glsl */ `
float gLampVis = 1.0;
void lampOn(Lamp l, vec3 P, vec3 N, vec3 V, float nv, float rough, vec3 f0, float cloth, float noise, inout vec3 D,
  inout vec3 S){
  vec3 to = l.pos-P, Ld = to, Ls = to; vec3 R = reflect(-V,N); float hl = 0.0, wide = l.size;
  if (l.type==${2}){
    float a2 = dot(l.ax,l.ax); hl = sqrt(a2);
    Ld = to + l.ax*clamp(-dot(to,l.ax)/a2,-1.0,1.0)*0.85;
    vec3 L0 = to-l.ax, Lv = 2.0*l.ax; float a=dot(R,L0), b=dot(R,Lv), c=dot(L0,Lv);
    Ls = L0 + Lv*sat((a*b-c)/(4.0*a2-b*b+1e-4));
  } else if (l.type==${3}){
    vec3 x=l.ax, y=l.up; float lx=dot(x,x), ly=dot(y,y); hl = sqrt(max(lx,ly));
    vec2 q = clamp(vec2(-dot(to,x)/lx, -dot(to,y)/ly), -1.0, 1.0)*0.75; Ld = to + x*q.x + y*q.y;
    float dn = dot(R,l.dir); float t = dn<-1e-3 ? dot(to,l.dir)/dn : 1e4; vec3 h = R*t-to;
    vec2 u = clamp(vec2(dot(h,x)/lx, dot(h,y)/ly), -1.0, 1.0); Ls = to + x*u.x + y*u.y;
    wide += 0.3*sqrt(min(lx,ly));
  }
  float d2 = dot(Ld,Ld), d = sqrt(d2); vec3 L = Ld/d;
  float dc = length(to); float win = sat(1.0-sq(sq(max(0.0,dc-hl)/l.range))); win*=win; if(win<=0.0) return;
  float at = win/(d*sqrt(d2+hl*hl)+sq(l.size)+0.01);
  if (l.type==${1}){ float c = sat((dot(-L,l.dir)-l.co)*l.ik); at *= c*c*(3.0-2.0*c); }
  else if (l.type==${3}) at *= sat(dot(-L,l.dir)*1.05);
  if (at<=1e-5) return;
  float nl0 = dot(N,L);
  float nl = cloth>0.0 ? sat((nl0+0.35)/1.35)*0.85 : sat(nl0);
  float vis = 1.0;
#ifdef SPOT_SHADOWS
  if (l.slot>=0 && (nl>0.0)) vis = spotShadow(l.slot, P, N, L, noise);
#endif
  gLampVis = vis;
  if (vis<=0.0) return;
  vec3 E = l.col*(at*vis);
  D += E*nl/PI;
  float ds = length(Ls); vec3 l2 = Ls/ds; float nls = sat(dot(N,l2)); if (nls<=0.0) return;
  float a = max(rough*rough, 0.002), a1 = sat(a + wide/(2.0*ds));
  vec3 H = normalize(l2+V); float nh = sat(dot(N,H)), vh = sat(dot(V,H));
  float nrm = sq(a/a1);
  float sp = min(dGGX(nh,a1)*vSmith(nv,nls,a1), 400.0)*mix(1.0, nrm, step(float(l.type), 1.5));
  if (l.type>=2) {
    float el = win/(ds*sqrt(ds*ds+hl*hl)+0.02); if (l.type==${3}) el *= sat(dot(-l2,l.dir)*1.05); E = l.col*el*vis;
  }
  S += E*fSchlick(f0,vh)*sp*nls*(cloth>0.0?0.4:1.0);
}
`;

export const FS_LIGHT =
  FRAME +
  MATHS +
  SURFACE +
  BRDF +
  SKYMAP +
  PROBE +
  LIGHTS +
  SHADOWS +
  LAMPS +
  IN +
  /* glsl */ `
uniform sampler2D tAo; out vec4 o;
void main(){
  Surf s = readSurf(vUV);
  if (s.depth>=1.0){ o=vec4(0,0,0,1); return; }
  float z = viewZ(s.depth), noise = ign(gl_FragCoord.xy, uMisc.w);
  vec3 V = normalize(uCam.xyz-s.pos); float nv = abs(dot(s.N,V))+1e-4;
  float ao = 1.0;
#ifdef USE_AO
  { vec2 r = vec2(textureSize(tAo,0)), q = vUV*r-0.5, f = fract(q); ivec2 b = ivec2(floor(q)); float w=0.0, a=0.0;
    for(int i=0;i<4;i++){
      ivec2 e=ivec2(i&1,i>>1); vec2 t=texelFetch(tAo,clamp(b+e,ivec2(0),ivec2(r)-1),0).rg;
      vec2 g=mix(1.0-f,f,vec2(e)); float k=g.x*g.y*exp(-abs(t.g-z)*8.0/(0.05*z+0.1))+1e-4; a+=t.r*k; w+=k;
    }
    ao = a/w;
  }
#endif
  float occ = min(ao, 1.0)*s.ao;
  vec3 dif = s.albedo*(1.0-s.metal), f0 = mix(vec3(0.04), s.albedo, s.metal);
  float cloth = s.cls==2.0 ? 1.0 : 0.0;
  vec3 mb = max(vec3(occ), ((occ*(2.0404*dif-0.3324)+(-4.7951*dif+0.6417))*occ+(2.7552*dif+0.6903))*occ);
  vec3 D = ambientAt(s.pos, s.N)*mb, S = vec3(0);
  if (uSun.w>0.0){
    float nl = dot(s.N,uSun.xyz); float n1 = cloth>0.0 ? sat((nl+0.3)/1.3) : sat(nl);
    if (n1>0.0){
      float sh = sunShadow(s.pos, s.N, z, noise)*mix(0.6,1.0,occ);
      if (sh>0.0){
        vec3 H=normalize(uSun.xyz+V); float a=max(s.rough*s.rough,0.012); D += uSunCol.rgb*(n1*sh/PI);
        S += uSunCol.rgb*fSchlick(f0,sat(dot(V,H)))*min(dGGX(sat(dot(s.N,H)),a)*vSmith(nv,sat(nl),a),60.0)*sat(nl)*sh;
      }
    }
  }
  uvec2 c = cellAt(vUV, z);
  float so = sat(pow(nv+occ, exp2(-16.0*s.rough-1.0))-1.0+occ);
  vec3 LD=vec3(0), LS=vec3(0);
  for (uint i=0u;i<c.y;i++){
    Lamp l = lampAt(lampIndex(c.x+i)); lampOn(l, s.pos, s.N, V, nv, s.rough, f0, cloth, noise, LD, LS);
    if (s.cls==1.0){ vec3 dd=vec3(0); lampOn(l, s.pos, s.N, V, nv, 0.06, vec3(0.04), 0.0, noise, dd, LS); } }
  D += LD*mix(0.45,1.0,occ); S += LS*mix(0.3,1.0,so);
  o = vec4(dif*D + S + s.emit, 1.0);
  o.rgb = min(o.rgb, vec3(2000.0));
}`;

export const FS_COPY =
  IN +
  /* glsl */ `uniform sampler2D tSrc; uniform float uLod; out vec4 o; void main(){ o = textureLod(tSrc, vUV, uLod); }`;

/** Reflections found on the screen itself: half size, one ray a pixel, jittered; the history smooths it. */
export const FS_SSR =
  FRAME +
  MATHS +
  BRDF +
  IN +
  /* glsl */ `
uniform sampler2D tLinZ, g0, g1, tLit; out vec4 o;
vec3 vp(vec2 uv, float z){ return vec3((uv*2.0-1.0)/vec2(uProj[0][0],uProj[1][1]),-1.0)*z; }
void main(){
  o = vec4(0);
  float z = texelFetch(tLinZ, ivec2(gl_FragCoord.xy), 0).r; if (z>uMisc.z*0.9) return;
  float rough = texture(g0,vUV).a; if (rough>0.62) return;
  vec3 N = normalize(mat3(uView)*(texture(g1,vUV).rgb*2.0-1.0)), P = vp(vUV,z), V = normalize(-P);
  float n0 = ign(gl_FragCoord.xy, uMisc.w), n1 = fract(n0*13.7+ign(gl_FragCoord.yx*1.3+11.0, uMisc.w));
  // tilt the mirror a little by roughness
  float a = rough*rough; float th = atan(a*sqrt(n0*0.55)/sqrt(max(1.0-n0*0.55,1e-3))), ph=n1*2.0*PI;
  vec3 T = normalize(abs(N.z)<0.9?cross(N,vec3(0,0,1)):cross(N,vec3(1,0,0))), B=cross(N,T);
  vec3 H = normalize(T*(sin(th)*cos(ph))+B*(sin(th)*sin(ph))+N*cos(th));
  vec3 R = reflect(-V,H); if (dot(R,N)<0.01) return;
  float far = min(90.0, R.z>0.0 ? (z-0.15)/R.z*0.98 : 90.0);
  vec3 Q = P + N*0.02*(1.0+z*0.03), E = Q+R*far;
  vec4 h0 = uProj*vec4(Q,1.0), h1 = uProj*vec4(E,1.0);
  vec3 a0 = vec3(h0.xy/h0.w*0.5+0.5, 1.0/h0.w), a1 = vec3(h1.xy/h1.w*0.5+0.5, 1.0/h1.w), dl = a1-a0;
  // stop at the edge of the picture
  vec2 tm = (mix(vec2(0),vec2(1),step(0.0,dl.xy))-a0.xy)/(dl.xy+1e-7*sign(dl.xy)+1e-12);
  dl *= min(1.0, min(tm.x,tm.y));
  vec2 res = vec2(textureSize(tLinZ,0)); float px = length(dl.xy*res); if (px<1.0) return;
  float dt = 1.0/float(SSR_STEPS), t = 0.0, pt = 0.0, hit = -1.0;
  for (int i=0;i<SSR_STEPS;i++){
    float u = (float(i)+n1)*dt; t = u*mix(u,1.0,0.35);
    vec3 q = a0+dl*t;
    float rz = 1.0/q.z, sz = textureLod(tLinZ,q.xy,0.0).r, th2 = 0.12+rz*0.02;
    float pz = 1.0/(a0.z+dl.z*pt); th2 += abs(rz-pz)*1.2;
    if (rz>sz && rz-sz<th2){ hit=t; break; }
    pt = t;
  }
  if (hit<0.0) return;
  float lo=pt, hi=hit;
  for(int i=0;i<4;i++){
    float m=0.5*(lo+hi); vec3 q=a0+dl*m; if (1.0/q.z>textureLod(tLinZ,q.xy,0.0).r) hi=m; else lo=m;
  }
  vec3 q = a0+dl*hi;
  vec2 e = smoothstep(vec2(0.0),vec2(0.09,0.06),q.xy)*smoothstep(vec2(0.0),vec2(0.09,0.06),1.0-q.xy);
  float len = length(vp(q.xy,1.0/q.z)-P), cone = a*len/(1.0/q.z)*uProj[1][1]*0.5*res.y;
  vec3 c = textureLod(tLit, q.xy, clamp(log2(max(cone,1.0)),0.0,5.0)).rgb;
  c /= 1.0+lum(c)*0.04; // tame sparks; undone below
  float k = e.x*e.y*smoothstep(0.62,0.42,rough)*smoothstep(0.0,0.08,dot(R,N));
  o = vec4(c/(max(1.0-lum(c)*0.04,0.05)), 1.0)*k;
}`;

/** Gathers the rays of a few neighbours, wider where the surface is duller: takes the grain out of the reflections. */
export const FS_SSRBLUR =
  FRAME +
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tSrc, tLinZ, g0, g1; out vec4 o;
void main(){
  vec2 px=1.0/vec2(textureSize(tSrc,0)); float z=texelFetch(tLinZ,ivec2(gl_FragCoord.xy),0).r, r=texture(g0,vUV).a;
  vec4 s=texture(tSrc,vUV); float w=1.0;
  if(r>0.62||z>uMisc.z*0.9){ o=s; return; } vec3 N=texture(g1,vUV).rgb*2.0-1.0;
  float an=ign(gl_FragCoord.xy,uMisc.w)*6.2831; float R=1.3+r*7.0;
  for(int i=0;i<8;i++){
    float a=an+float(i)*2.39996, q=R*sqrt((float(i)+0.5)/8.0); vec2 u=vUV+vec2(cos(a),sin(a))*q*px;
    float zz=texture(tLinZ,u).r;
    float k=exp(-abs(zz-z)*10.0/(0.06*z+0.05))*pow(max(dot(N,texture(g1,u).rgb*2.0-1.0),0.0),12.0);
    s+=texture(tSrc,u)*k; w+=k;
  }
  o=s/w;
}`;

/** Light in the air: every lamp with a halo draws the box it can reach, and adds up what the mist along the ray gives
 *  back. Samples are placed at equal angles seen from the lamp, which is where the light is. */
export const VS_HALO =
  FRAME +
  /* glsl */ `
uniform vec4 uBox; out vec2 vUV;
void main(){
  vec2 p = vec2(gl_VertexID&1, gl_VertexID>>1); vUV = mix(uBox.xy,uBox.zw,p); gl_Position = vec4(vUV*2.0-1.0,0.0,1.0);
}`;
export const FS_HALO =
  FRAME +
  MATHS +
  SHADOWS +
  IN +
  /* glsl */ `
uniform sampler2D tLinZ; uniform vec4 uL0,uL1,uL2,uL3; // place+range, colour, direction+cos, 1/softness+slot+samples
out vec4 o;
void main(){
  float z = texelFetch(tLinZ, ivec2(gl_FragCoord.xy), 0).r;
  vec3 far = worldFar(vUV); vec3 rd = far-uCam.xyz; rd /= dot(rd, -vec3(uView[0][2],uView[1][2],uView[2][2]));
  float zs=length(rd); rd/=zs; float tm = z*zs;
  vec3 q = uL0.xyz-uCam.xyz; float b = dot(q,rd), h2 = dot(q,q)-b*b, r2 = uL0.w*uL0.w; if (h2>=r2) discard;
  float h = sqrt(max(h2,1e-4)), w = sqrt(r2-h2), t0=max(b-w,0.02), t1=min(b+w,tm); if (t1<=t0) discard;
  float a0=atan((t0-b)/h), a1=atan((t1-b)/h), n=ign(gl_FragCoord.xy,uMisc.w), s=0.0; const int N=HALO_STEPS;
  for(int i=0;i<N;i++){
    float a=mix(a0,a1,(float(i)+n)/float(N)), t=b+h*tan(a); vec3 p=uCam.xyz+rd*t, L=p-uL0.xyz; float d=length(L);
    L/=d;
    float k = sq(sat(1.0-sq(d/uL0.w)));
    if (uL2.w>-0.99){ float c=sat((dot(L,uL2.xyz)-uL2.w)*uL3.x); k*=c*c*(3.0-2.0*c); }
#ifdef HALO_SHADOW
    if (uL3.y>=0.0) k*=pcf1(int(uL3.y),p);
#endif
    s+=k; }
  float f = uFog.x*exp(-max(uL0.y-uFog.z,0.0)*uFog.y)*uFog.w;
  o = vec4(uL1.rgb*(s*(a1-a0)/(h*float(N))*f*0.0796), 0.0);
}`;
/** pieces FS_HALO wants in front of it */
export const HALO_HELP = /* glsl */ `
vec3 worldFar(vec2 uv){ vec4 h=uInvVP*vec4(uv*2.0-1.0,1.0,1.0); return h.xyz/h.w; }
float pcf1(int i, vec3 p){
  vec4 h=uSpM[i]*vec4(p,1.0); if(h.w<=0.0) return 1.0; vec3 q=h.xyz/h.w*0.5+0.5;
  if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))) return 1.0;
  return tap(uSpT[i],vec3(q.xy,q.z-0.002),vec2(0));
}
`;

/** Shafts of the sun, a short march through its shadow map. */
export const FS_SHAFT =
  FRAME +
  MATHS +
  SHADOWS +
  HALO_HELP +
  IN +
  /* glsl */ `
uniform sampler2D tLinZ; out vec4 o;
void main(){
  float z = texelFetch(tLinZ, ivec2(gl_FragCoord.xy), 0).r;
  vec3 rd = worldFar(vUV)-uCam.xyz; rd /= dot(rd,-vec3(uView[0][2],uView[1][2],uView[2][2])); float zs=length(rd);
  rd/=zs; float tm=min(z*zs, uSunR.z*0.9);
  float n=ign(gl_FragCoord.xy,uMisc.w), s=0.0; const int N=SHAFT_STEPS;
  for(int i=0;i<N;i++){
    float u=(float(i)+n)/float(N), t=u*u*tm; vec3 p=uCam.xyz+rd*t; float zz=t/zs; int c=zz<uSunR.x?0:zz<uSunR.y?1:2;
    vec4 h=uSunM[c]*vec4(p,1.0); vec3 q=h.xyz*0.5+0.5; float v=tap(uSunT[c],vec3(q.xy,q.z-0.002),vec2(0));
    s+=v*exp(-max(p.y-uFog.z,0.0)*uFog.y)*2.0*u;
  }
  float g=sat(dot(rd,uSun.xyz)), ph=0.05+0.75*pow(g,10.0)+0.25*pow(g,3.0);
  o=vec4(uSunCol.rgb*uSun.w*(s/float(N)*tm*uFog.x*ph*0.35*uFog.w),0.0);
}`;

/** Puts the surface light, the reflections, the air and the sky together. */
export const FS_COMPOSE =
  FRAME +
  MATHS +
  SURFACE +
  BRDF +
  SKYMAP +
  FOG +
  PROBE +
  IN +
  /* glsl */ `
// the sun's or the moon's own light; 1 when it is the moon
uniform sampler2D tLit, tSsr, tVol, tAo, tLinZ; uniform vec4 uDisc; out vec4 o;
vec4 up(sampler2D t, float z){
  vec2 r = vec2(textureSize(t,0)), q = vUV*r-0.5, f = fract(q); ivec2 b = ivec2(floor(q)); vec4 a=vec4(0);
  float w=0.0;
  for(int i=0;i<4;i++){
    ivec2 e=ivec2(i&1,i>>1), c=clamp(b+e,ivec2(0),ivec2(r)-1); vec2 g=mix(1.0-f,f,vec2(e));
    float k=g.x*g.y*exp(-abs(texelFetch(tLinZ,c,0).r-z)*6.0/(0.04*z+0.1))+1e-4; a+=texelFetch(t,c,0)*k; w+=k;
  }
  return a/w; }
void main(){
  Surf s = readSurf(vUV); vec3 far = worldAt(vUV,1.0), rd = normalize(far-uCam.xyz); vec3 col;
  float z = viewZ(s.depth);
  if (s.depth>=1.0){
    vec4 sk = texture(tSky, skyUV(rd)); col = sk.rgb*uJit.w;
    float g = dot(rd,uSun.xyz), disc = uDisc.w>0.5 ? smoothstep(0.99955,0.99961,g) : smoothstep(0.99988,0.99991,g);
    if (disc>0.0){
      if (uDisc.w>0.5){
        vec3 mt=normalize(cross(uSun.xyz,vec3(0,1,0))), mb=cross(mt,uSun.xyz);
        disc*=0.55+0.75*fbm(vec2(dot(rd,mt),dot(rd,mb))*126.0+4.0,4);
      }
      col += uDisc.rgb*disc*sk.a;
    }
    col = mix(col, fogColor(rd), 1.0-exp(-fogDepth(uCam.xyz, rd, 2600.0)*0.75));
  } else {
    col = texelFetch(tLit, ivec2(gl_FragCoord.xy),0).rgb;
    vec3 V=-rd, N=s.N; float nv=abs(dot(N,V))+1e-4; vec3 R=reflect(rd,N);
    vec3 f0 = mix(vec3(0.04), s.albedo, s.metal); if (s.cls==2.0) f0*=0.35;
    float ao=1.0;
#ifdef USE_AO
    ao = up(tAo, z).r;
#endif
    ao *= s.ao;
    float so = sat(pow(nv+ao, exp2(-16.0*s.rough-1.0))-1.0+ao);
    vec4 sr = vec4(0);
#ifdef USE_SSR
    sr = up(tSsr, z);
#endif
    vec3 env = reflectAt(s.pos, R, s.rough)*so; vec3 spec = env*(1.0-sr.a)+sr.rgb;
    vec2 e = envBRDF(s.rough, nv); col += spec*(f0*e.x+e.y*(s.cls==2.0?0.35:1.0));
    if (s.cls==1.0){
      vec3 ce = reflectAt(s.pos,R,0.04)*so*(1.0-sr.a)+sr.rgb; float f = 0.04+0.96*pow(1.0-nv,5.0);
      col = col*(1.0-f)+ce*f;
    }
    float t = length(s.pos-uCam.xyz), fd = 1.0-exp(-fogDepth(uCam.xyz, rd, t));
    col = mix(col, fogColor(rd), fd);
  }
  col += up(tVol, min(z, uMisc.z)).rgb;
  o = vec4(max(col,vec3(0)),1.0);
}`;

/** Holds the picture steady: each frame is jittered by a part of a pixel and blended into what was there before. */
export const FS_TAA =
  FRAME +
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tCur, tHist, g3, gDepth; uniform vec4 uTaa; // blend, 1 when the history is good
out vec4 o;
vec3 ycc(vec3 c){ return vec3(dot(c,vec3(0.25,0.5,0.25)),dot(c,vec3(0.5,0,-0.5)),dot(c,vec3(-0.25,0.5,-0.25))); }
vec3 rgb(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
vec3 tm(vec3 c){ return c/(1.0+lum(c)); } vec3 itm(vec3 c){ return c/max(1e-3,1.0-lum(c)); }
vec3 hist(vec2 uv){ // sharp bicubic, five reads
  vec2 r=uRes.xy, p=uv*r, c=floor(p-0.5)+0.5, f=p-c, w0=f*(-0.5+f*(1.0-0.5*f)), w1=1.0+f*f*(-2.5+1.5*f),
    w2=f*(0.5+f*(2.0-1.5*f)), w3=f*f*(-0.5+0.5*f), w12=w1+w2, t12=(c+w2/w12)/r, t0=(c-1.0)/r, t3=(c+2.0)/r;
  vec4 s=vec4(0); s+=vec4(texture(tHist,vec2(t12.x,t0.y)).rgb,1)*w12.x*w0.y;
  s+=vec4(texture(tHist,vec2(t0.x,t12.y)).rgb,1)*w0.x*w12.y; s+=vec4(texture(tHist,t12).rgb,1)*w12.x*w12.y;
  s+=vec4(texture(tHist,vec2(t3.x,t12.y)).rgb,1)*w3.x*w12.y;
  s+=vec4(texture(tHist,vec2(t12.x,t3.y)).rgb,1)*w12.x*w3.y;
  return max(s.rgb/s.a,vec3(0)); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy), mx=ivec2(uRes.xy)-1; vec3 m1=vec3(0), m2=vec3(0), cur=vec3(0); float best=2.0;
  ivec2 bp=px; float wt=0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    ivec2 q=clamp(px+ivec2(x,y),ivec2(0),mx); vec3 c=ycc(tm(texelFetch(tCur,q,0).rgb)); m1+=c; m2+=c*c;
    float d=texelFetch(gDepth,q,0).r; if(d<best){best=d;bp=q;}
    vec2 e=vec2(x,y)+uJit.xy*uRes.xy; float k=exp(-2.2*dot(e,e)); cur+=c*k; wt+=k; }
  cur/=wt; m1/=9.0; vec3 sd=sqrt(max(m2/9.0-m1*m1,vec3(0)));
  vec2 v;
  if(best>=1.0){
    vec4 h=uInvVP*vec4(vUV*2.0-1.0,1.0,1.0); vec4 p=uPrevVP*vec4(h.xyz/h.w,1.0), n=uVPnj*vec4(h.xyz/h.w,1.0);
    v=(n.xy/n.w-p.xy/p.w)*0.5;
  }
  else v=texelFetch(g3,bp,0).rg;
  vec2 u=vUV-v; float a=uTaa.x;
  if(uTaa.y<0.5||any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))){ o=vec4(itm(rgb(cur)),1); return; }
  vec3 h=ycc(tm(hist(u))); float sp=length(v*uRes.xy); float g=mix(1.35,0.9,sat(sp*0.05));
  vec3 lo=m1-sd*g, hi=m1+sd*g, mid=0.5*(lo+hi), ex=0.5*(hi-lo)+1e-4, dv=h-mid, un=abs(dv/ex);
  float mm=max(un.x,max(un.y,un.z)); if(mm>1.0) h=mid+dv/mm;
  a=mix(a,0.24,sat(sp*0.02));
  o=vec4(itm(rgb(mix(h,cur,a))),1);
}`;

/** Motion blur along each pixel's own movement; what is near and still stays sharp in front of a streaking background. */
export const FS_MBLUR =
  FRAME +
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tSrc, g3, gDepth, tLinZ; uniform vec4 uBlur; // shutter, longest in uv
out vec4 o;
vec2 vel(vec2 uv){
  float d=texture(gDepth,uv).r;
  if(d>=1.0){
    vec4 h=uInvVP*vec4(uv*2.0-1.0,1.0,1.0); vec4 p=uPrevVP*vec4(h.xyz/h.w,1.0), n=uVPnj*vec4(h.xyz/h.w,1.0);
    return (n.xy/n.w-p.xy/p.w)*0.5;
  }
  return texture(g3,uv).rg;
}
void main(){
  vec3 c0=texture(tSrc,vUV).rgb; vec2 v=vel(vUV)*uBlur.x; vec2 asp=vec2(uRes.x*uRes.w,1.0); float l=length(v*asp);
  if(l>uBlur.y) v*=uBlur.y/l; l=length(v*uRes.xy);
  if(l<0.75){ o=vec4(c0,1); return; }
  float z0=texture(tLinZ,vUV).r, n=ign(gl_FragCoord.xy,uMisc.w); vec4 s=vec4(c0,1.0);
  for(int i=0;i<BLUR_TAPS;i++){
    float t=(float(i)+n)/float(BLUR_TAPS)-0.5; vec2 u=vUV+v*t; vec2 w=vel(u)*uBlur.x; float z=texture(tLinZ,u).r;
    float back=sat((z-z0)*2.0/(z0*0.05+0.1)+1.0);
    float k=max(back*step(0.0,1.0), sat(length(w*uRes.xy)/max(l*0.5,1.0)));
    if(length(w*uRes.xy)<l*0.25&&z<z0-0.3) k=0.0; s+=vec4(texture(tSrc,u).rgb*k,k);
  }
  o=vec4(s.rgb/s.a,1);
}`;

export const FS_DOWN =
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tSrc; uniform vec4 uPx; out vec4 o;
vec3 g(vec2 d){ return texture(tSrc,vUV+d*uPx.xy).rgb; }
vec4 k(vec3 c){ float w = uPx.z>0.5 ? 1.0/(1.0+lum(c)*0.25) : 1.0; return vec4(c*w,w); }
void main(){
  vec3 a=g(vec2(-2,2)),b=g(vec2(0,2)),c=g(vec2(2,2)),d=g(vec2(-2,0)),e=g(vec2(0)),f=g(vec2(2,0)),h=g(vec2(-2,-2)),
    i=g(vec2(0,-2)),j=g(vec2(2,-2)),l=g(vec2(-1,1)),m=g(vec2(1,1)),n=g(vec2(-1,-1)),p=g(vec2(1,-1));
  vec4 s=k((l+m+n+p)*0.25)*0.5+k((a+b+d+e)*0.25)*0.125+k((b+c+e+f)*0.25)*0.125+k((d+e+h+i)*0.25)*0.125
    +k((e+f+i+j)*0.25)*0.125;
  o=vec4(min(s.rgb/s.a,vec3(600.0)),1);
}`;
export const FS_UP =
  IN +
  /* glsl */ `
uniform sampler2D tSrc; uniform vec4 uPx; out vec4 o; // tent; blended onto the larger level
void main(){
  vec2 d=uPx.xy; vec3 s=texture(tSrc,vUV).rgb*4.0;
  s+=(texture(tSrc,vUV+vec2(d.x,0)).rgb+texture(tSrc,vUV-vec2(d.x,0)).rgb+texture(tSrc,vUV+vec2(0,d.y)).rgb
    +texture(tSrc,vUV-vec2(0,d.y)).rgb)*2.0;
  s+=texture(tSrc,vUV+d).rgb+texture(tSrc,vUV-d).rgb+texture(tSrc,vUV+vec2(d.x,-d.y)).rgb
    +texture(tSrc,vUV+vec2(-d.x,d.y)).rgb;
  o=vec4(s/16.0*uPx.z,uPx.w);
}`;

/** Film: exposure, glow, the red halo film leaves round lamps, the curve, the grade, vignette and grain. */
export const FS_FINAL =
  FRAME +
  MATHS +
  IN +
  /* glsl */ `
uniform sampler2D tSrc, tBloom, tSmall; out vec4 o;
uniform vec4 uOut;    // canvas size, sharpening, colour fringe
uniform vec4 uLens;   // glow, halation, vignette, grain
uniform vec4 uTone;   // contrast, saturation, auto exposure strength, key
// colour of the blacks (added), of what lies in shade and of the lights (multiplied)
uniform vec4 uShad, uMid, uHigh;
vec3 src(vec2 u){ return texture(tSrc,u).rgb; }
// shoulder and toe after the filmic fits, run on slightly mixed channels so that bright lamps turn pale and not garish
vec3 curve(vec3 x){
  const mat3 a=mat3(0.856,0.137,0.112, 0.095,0.761,0.077, 0.048,0.101,0.811),
    b=mat3(1.197,-0.141,-0.120, -0.144,1.355,-0.131,-0.053,-0.213,1.251);
  x=max(a*x,vec3(0)); vec3 y=(x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14); return clamp(mix(y,b*y,0.72),0.0,1.0); }
void main(){
  vec2 uv=vUV; vec2 c=uv-0.5; float r2=dot(c*vec2(uOut.x/uOut.y,1.0)*0.8,c*vec2(uOut.x/uOut.y,1.0)*0.8);
  vec3 col; vec2 fr=c*r2*uOut.w;
  if(uOut.w>0.0) col=vec3(src(uv-fr).r, src(uv).g, src(uv+fr).b); else col=src(uv);
  if(uOut.z>0.0){
    vec2 d=uRes.zw; vec3 n=src(uv+vec2(0,d.y)),s=src(uv-vec2(0,d.y)),e=src(uv+vec2(d.x,0)),w=src(uv-vec2(d.x,0));
    vec3 mn=min(col,min(min(n,s),min(e,w))), mxx=max(col,max(max(n,s),max(e,w)));
    vec3 am=sqrt(sat3(min(mn,2.0-mxx)/max(mxx,1e-4))); vec3 k=-am*uOut.z*0.2;
    col=clamp((col+(n+s+e+w)*k)/(1.0+4.0*k), mn*0.7, mxx*1.2);
  }
  vec3 bl=texture(tBloom,uv).rgb, sm=textureLod(tSmall,vec2(0.5),0.0).rgb;
  float av=max(lum(sm),1e-4), ex=uGrade.x*clamp(pow(uTone.w/(av*uGrade.x),uTone.z),0.4,2.6);
  col=mix(col,bl,uLens.x); col+=max(bl-col,vec3(0))*vec3(1.0,0.24,0.08)*uLens.y;
  col*=ex; col*=mix(1.0, 1.0/sq(1.0+r2*1.6), uLens.z);
  col=curve(col);
  col=sat3(col); col=pow(col,vec3(1.0/2.2));
  col=mix(col, col*col*(3.0-2.0*col), uTone.x);
  float l=lum(col); col=mix(vec3(l),col,uTone.y);
  float warm=smoothstep(0.25,0.65,(col.r-col.b)/max(col.r,0.02)); // paint, brick and lamplight keep their own colour
  col*=mix(vec3(1),uMid.rgb,smoothstep(0.01,0.12,l)*(1.0-smoothstep(0.30,0.66,l))*(1.0-0.8*warm));
  col=col*uHigh.rgb+uShad.rgb*sq(1.0-l);
  float g=(hash1(vec3(gl_FragCoord.xy,mod(uMisc.w,61.0)))-0.5)
    +(hash1(vec3(gl_FragCoord.yx,mod(uMisc.w,59.0)+90.0))-0.5);
  col+=g*uLens.w*(0.35+0.65*sqrt(sat(l*(1.4-l))));
  o=vec4(col,1);
}`;
