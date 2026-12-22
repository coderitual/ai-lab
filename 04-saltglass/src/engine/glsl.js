// GLSL shared by the programs of the frame. Kept as strings; each program takes the pieces it needs.

/** What every pass of a frame knows. Written by Renderer.writeFrame in this order (std140). */
export const FRAME = /* glsl */ `
layout(std140) uniform Frame {
  mat4 uView;
  mat4 uProj;
  mat4 uVP;       // with this frame's jitter
  mat4 uInvVP;
  mat4 uVPnj;     // without
  mat4 uPrevVP;   // last frame's, without
  vec4 uCam;      // position, time in seconds
  vec4 uRes;      // picture size, 1 / size
  // jitter in uv; metres of clear air before the fog begins; how bright the sky and the haze look from here
  vec4 uJit;
  vec4 uSun;      // direction to the sun, 1 when it shines here
  vec4 uSunCol;   // colour x strength, softness of its shadow
  vec4 uFog;      // density at the ground, fall-off per metre of height, ground height, strength of the light halos
  vec4 uFogCol;   // colour where there is no sky (rooms), and how much of it there is instead of the sky's
  vec4 uMisc;     // wetness 0..1, near, far, frame number
  vec4 uGrade;    // exposure, room (0 outdoors, 1 in), strength of all that glows, sky light strength
};
`;

export const MATHS = /* glsl */ `
#define PI 3.14159265
float sq(float x){ return x*x; }
float sat(float x){ return clamp(x,0.0,1.0); }
vec3 sat3(vec3 x){ return clamp(x,0.0,1.0); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
uint hashu(uvec3 v){
  v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v>>16u; v.x += v.y*v.z;
  v.y += v.z*v.x; v.z += v.x*v.y; return v.x^v.y^v.z;
}
float hash1(vec3 p){ return float(hashu(uvec3(ivec3(floor(p)))) >> 8) / 16777216.0; }
float hash1(vec2 p){ return hash1(vec3(p,17.0)); }
vec3 hash33(vec3 p){
  uvec3 v = uvec3(ivec3(floor(p))); v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  v ^= v>>16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return vec3(v>>8)/16777216.0;
}
vec3 hash32(vec2 p){ return hash33(vec3(p,3.0)); }
float vnoise(vec2 p){
  vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f);
  return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+vec2(1,1)),f.x),f.y);
}
float vnoise3(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),
               mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z);
           }
float fbm(vec2 p, int n){
  float a=0.5, s=0.0, t=0.0; for(int i=0;i<n;i++){ s+=a*vnoise(p); t+=a; a*=0.5; p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; }
  return s/t;
}
float fbm3(vec3 p, int n){
  float a=0.5, s=0.0, t=0.0; for(int i=0;i<n;i++){ s+=a*vnoise3(p); t+=a; a*=0.5; p=p*2.03+vec3(7.1,3.7,5.3); }
  return s/t;
}
// interleaved gradient noise, moving with the frame so that the history averages it away
float ign(vec2 px, float f){
  px += 5.588238*mod(f,64.0); return fract(52.9829189*fract(dot(px, vec2(0.06711056,0.00583715))));
}
`;

/** Reading the surface back, and positions from depth. */
export const SURFACE = /* glsl */ `
struct Surf { vec3 pos; vec3 N; vec3 albedo; vec3 emit; float rough; float metal; float ao; float cls; float depth; };
uniform sampler2D g0, g1, g2, gDepth;
vec3 worldAt(vec2 uv, float d){ vec4 h = uInvVP * vec4(vec3(uv,d)*2.0-1.0, 1.0); return h.xyz/h.w; }
float viewZ(float d){ float n=uMisc.y, f=uMisc.z; return n*f/(f - d*(f-n)); }
Surf readSurf(vec2 uv){
  Surf s; ivec2 px = ivec2(uv*uRes.xy);
  s.depth = texelFetch(gDepth, px, 0).r;
  vec4 a = texelFetch(g0, px, 0), b = texelFetch(g1, px, 0), c = texelFetch(g2, px, 0);
  s.albedo = a.rgb*a.rgb; s.rough = max(a.a, 0.03);
  s.N = normalize(b.rgb*2.0-1.0); s.cls = floor(b.a*3.0+0.5);
  s.emit = c.rgb; float p = c.a; s.ao = floor(p)/63.0; s.metal = sat(fract(p)/0.9);
  s.pos = worldAt(uv, s.depth);
  return s;
}
`;

export const BRDF = /* glsl */ `
float dGGX(float nh, float a){ float a2=a*a, d=(nh*a2-nh)*nh+1.0; return a2/(PI*d*d+1e-7); }
float vSmith(float nv, float nl, float a){ return 0.5/(mix(2.0*nl*nv, nl+nv, a)+1e-5); }
vec3 fSchlick(vec3 f0, float vh){ float f=pow(1.0-vh,5.0); return f0 + (1.0-f0)*f; }
// split-sum approximation of the environment's share (Karis, for mobile)
vec2 envBRDF(float rough, float nv){
  const vec4 c0=vec4(-1,-0.0275,-0.572,0.022), c1=vec4(1,0.0425,1.04,-0.04); vec4 r=rough*c0+c1;
  float a004=min(r.x*r.x, exp2(-9.28*nv))*r.x+r.y; return vec2(-1.04,1.04)*a004+r.zw;
}
`;

/** The full-screen triangle. */
export const VS_FULL = /* glsl */ `
out vec2 vUV;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUV = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }
`;

/** Octahedral map, used for the light probes: direction to 0..1 square and back. */
export const OCTA = /* glsl */ `
vec2 octa(vec3 d){
  d /= abs(d.x)+abs(d.y)+abs(d.z);
  vec2 p = d.y>=0.0 ? d.xz : (1.0-abs(d.zx))*vec2(d.x>=0.0?1.0:-1.0, d.z>=0.0?1.0:-1.0); return p*0.5+0.5;
}
vec3 unocta(vec2 u){
  u=u*2.0-1.0; vec3 d=vec3(u.x, 1.0-abs(u.x)-abs(u.y), u.y);
  if(d.y<0.0){ vec2 q=(1.0-abs(d.zx))*vec2(d.x>=0.0?1.0:-1.0, d.z>=0.0?1.0:-1.0); d.x=q.x; d.z=q.y; }
  return normalize(d);
}
`;

/** The sky, baked to an equirectangular picture with its mips. */
export const SKYMAP = /* glsl */ `
uniform sampler2D tSky;
vec2 skyUV(vec3 d){ return vec2(atan(d.x,-d.z)/(2.0*PI)+0.5, asin(clamp(d.y,-1.0,1.0))/PI+0.5); }
vec3 skyAt(vec3 d, float lod){ return textureLod(tSky, skyUV(d), lod).rgb; }
`;

/** Height fog: how much of what is behind it a ray of length t from the camera still shows, and its colour. */
export const FOG = /* glsl */ `
float fogDepth(vec3 ro, vec3 rd, float t){
  t=max(t-uJit.z,0.0); if(uFogCol.a>0.5) t=min(t,16.0); // the haze of a room ends at its window
  float k=uFog.y, y0=ro.y-uFog.z, dy=rd.y;
  float a=uFog.x*exp(-max(y0,-20.0)*k);
  float q=dy*k; return a*(abs(q)<1e-4 ? t : (1.0-exp(-clamp(q*t,-20.0,60.0)))/q);
}
vec3 fogColor(vec3 rd){
  vec3 h = normalize(vec3(rd.x, max(rd.y*0.6,0.02)+0.02, rd.z));
  vec3 s = skyAt(h, 5.0);
  float g = sat(dot(rd,uSun.xyz)); s += uSunCol.rgb*uSun.w*(0.05*pow(g,6.0)+0.02*g);
  return mix(s*uGrade.w*uJit.w, uFogCol.rgb, uFogCol.a);
}
`;
