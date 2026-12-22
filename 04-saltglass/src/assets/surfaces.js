// The programs that paint solid things into the frame: ordinary material, skinned figures, house fronts with rooms
// behind their windows, the road, picture screens, water. See docs/techniques.md.

import { FS_SOLID } from '../engine/solid.js';
import { LAYERS, M } from './materials.js';

const MATERIAL = /* glsl */ `
uniform sampler2DArray tCol, tShp, tArt; uniform vec4 uLay[${LAYERS}];
void layer(uint L, vec2 uv, out vec4 a, out vec4 b){
  vec3 q=vec3(uv*uLay[L].x,float(L)); a=texture(tCol,q); b=texture(tShp,q);
}
vec3 bump(vec3 N, vec3 p, vec2 uv, vec2 n2){
  return normalize(frameOf(N,p,uv)*vec3(n2,sqrt(max(0.05,1.0-dot(n2,n2)))));
}
// rain and spray: what faces up is darker, shinier, and stands in puddles where the ground is low
void soak(vec3 p, float up, float keep, inout vec3 alb, inout float rough, inout vec3 N){
  float w=uMisc.x*smoothstep(0.35,0.92,up); if(w<=0.0) return;
  float n=fbm(p.xz*0.42+3.0,4)*0.72+0.28*vnoise(p.xz*2.3); float pd=smoothstep(0.50,0.60,n+0.10*(w-0.6))*keep;
  alb*=mix(1.0,0.60-0.14*pd,w); rough=mix(rough,mix(rough*0.42+0.05,0.045,pd),w);
  N=normalize(mix(N,vec3(0,1,0),pd*w*0.965));
}
`;

const FS_STD =
  FS_SOLID +
  MATERIAL +
  /* glsl */ `
uniform vec4 uPaint; // colour of what is painted magenta; w: strength of its lamps
void main(){
  vec3 vTint_=vTint; float vGlow_=vGlow;
#ifndef STATIC
  if(vTint.r>0.98&&vTint.b>0.98&&vTint.g<0.02) vTint_=uPaint.rgb; vGlow_*=uPaint.w;
#endif
  vec3 N=normalize(vNrm); if(!gl_FrontFacing) N=-N; vec3 G=N;
  uint L=vMat.x, fl=vMat.z; float rs=float(vMat.y)/128.0, ao=float(vMat.w)/255.0, metal=0.0, rough;
  vec3 alb, emit=vec3(0);
  if(L>=64u){
    vec4 c=texture(tArt,vec3(vUV,float(L-64u))); float cut=clamp((c.a-0.5)/max(fwidth(c.a),0.02)+0.5,0.0,1.0);
    if(cut<ign(gl_FragCoord.xy,uMisc.w)*0.98+0.01) discard; alb=c.rgb*vTint_; emit=alb*vGlow_; rough=0.6*rs;
    if(vGlow_>0.01) alb*=0.4;
  }
  else {
    vec4 a,b; layer(L,vUV,a,b); float d=length(vPos-uCam.xyz);
    if(uLay[L].z>0.5&&b.a<0.5) discard;
    vec2 n2=b.xy*2.0-1.0;
    if(uLay[L].w>0.25&&d<9.0){
      vec4 a2=texture(tCol,vec3(vUV*uLay[L].x*6.3+0.37,float(L))),
        b2=texture(tShp,vec3(vUV*uLay[L].x*6.3+0.37,float(L)));
      float k=uLay[L].w*(1.0-smoothstep(3.0,9.0,d)); n2+=(b2.xy*2.0-1.0)*0.55*k;
      a.rgb*=mix(vec3(1.0),clamp(a2.rgb/max(textureLod(tCol,vec3(0.5,0.5,float(L)),12.0).rgb,vec3(0.02)),0.5,1.6),
        0.45*k);
    }
    float mv=vnoise3(vPos*0.37)*0.6+0.4*vnoise3(vPos*1.7);
    alb=a.rgb*vTint_*mix(0.80,1.14,mv); rough=clamp(a.a*rs+(mv-0.5)*0.10,0.03,1.0); metal=uLay[L].z>0.5?0.0:b.a;
    ao*=mix(1.0,b.z,0.85);
    N=bump(N,vPos,vUV,n2); if((fl&1u)!=0u) metal=1.0; emit=vTint_*vGlow_; if(vGlow_>0.01) alb*=0.25;
  }
  if((fl&8u)!=0u) soak(vPos,G.y,1.0,alb,rough,N);
  float cls=(fl&2u)!=0u?1.0:(fl&4u)!=0u?2.0:0.0;
  putSurf(alb,rough,N,cls,emit,ao,metal);
}`;

const FS_SKIN =
  FS_SOLID +
  MATERIAL +
  /* glsl */ `
const uint L_SKIN=${M.SKIN}u;
// a mark printed on the back or breast: middle and half size at rest, its place in the art, page + side + glow + on
in vec3 vBind, vBindN; uniform vec4 uDye[3]; uniform vec4 uMarkBox, uMarkUv, uMarkP;
void main(){
  vec3 N=normalize(vNrm); uint L=vMat.x, fl=vMat.z; float rs=float(vMat.y)/128.0, ao=float(vMat.w)/255.0;
  vec3 w=abs(normalize(vBindN)); w=pow(w,vec3(6.0)); w/=w.x+w.y+w.z;
  vec2 uv = w.z>max(w.x,w.y)?vBind.xy:w.x>w.y?vBind.zy:vBind.xz;
  // chosen, not mixed: noise hides the change of side and the history smooths it
  float r=ign(gl_FragCoord.xy,uMisc.w); uv = r<w.z?vBind.xy:r<w.z+w.x?vBind.zy:vBind.xz;
  float px=length(fwidth(vBind)); vec3 q=vec3(uv*uLay[L].x,float(L)); float lod=log2(max(px*uLay[L].x*512.0,1.0));
  vec4 a=textureLod(tCol,q,lod), b=textureLod(tShp,q,lod); vec2 n2=(b.xy*2.0-1.0);
  vec3 T=normalize(abs(N.y)<0.95?cross(vec3(0,1,0),N):cross(vec3(1,0,0),N)), B=cross(N,T);
  N=normalize(N+(T*n2.x+B*n2.y)*(L==L_SKIN?0.38:0.9));
  vec3 tint=vTint; uint dy=(fl>>5)&3u; if(dy>0u) tint*=uDye[dy-1u].rgb;
  vec3 alb=a.rgb*tint*mix(0.82,1.12,vnoise3(vBind*9.0)); float metal=(fl&1u)!=0u?1.0:b.a; vec3 emit=tint*vGlow;
  if(vGlow>0.01) alb*=0.2;
  float rough=clamp(a.a*rs,0.04,1.0);
  if((fl&8u)!=0u){ alb*=mix(1.0,0.72,uMisc.x); rough=mix(rough,rough*0.6,uMisc.x*sat(N.y*0.5+0.6)); }
  if(uMarkP.w>0.5&&vBindN.z*uMarkP.y>0.25){
    vec2 m=(vBind.xy-uMarkBox.xy)/uMarkBox.zw*vec2(uMarkP.y,1.0);
    if(max(abs(m.x),abs(m.y))<1.0){
      vec4 k=textureLod(tArt,vec3(mix(uMarkUv.xy,uMarkUv.zw,m*0.5+0.5),uMarkP.x),max(lod-1.5,0.0));
      alb=mix(alb,vec3(0.72,0.68,0.58),k.a*0.92); emit+=vec3(1.0,0.72,0.42)*k.a*uMarkP.z;
    }
  }
  putSurf(alb,rough,N,(fl&2u)!=0u?1.0:(fl&4u)!=0u?2.0:0.0,emit,ao*b.z,metal);
}`;

/**
 * House fronts. uv: metres along and up. Material: the wall's layer; flags: style; occlusion byte: seed.
 * Styles, four vectors each:
 *   cell w, h; window w, h     | corner radius, frame, lift of the window in its cell, depth of the room
 *   share lit, share curtained, warmth 0..1, strength | sill depth look, balcony, vertical rib every n cells, tint of the glass
 */
export const STYLES = [
  /* 0 portholes, kiln brick   */ [3.0, 3.1, 1.5, 1.5, 0.75, 0.16, 0.05, 4.2, 0.34, 0.45, 0.85, 7.0, 0.5, 0, 0, 0.0],
  /* 1 slab flats              */ [3.2, 3.0, 2.3, 1.55, 0.18, 0.07, 0.1, 5.0, 0.42, 0.5, 0.7, 7.0, 0.8, 1, 0, 0.0],
  /* 2 glazed office drum      */ [1.6, 3.8, 1.42, 2.9, 0.1, 0.05, 0.0, 9.0, 0.3, 0.2, 0.25, 6.0, 0.2, 0, 4, 0.3],
  /* 3 wide studio bands       */ [6.4, 3.6, 5.7, 1.9, 0.5, 0.1, 0.05, 7.0, 0.38, 0.3, 0.55, 8.0, 0.5, 0, 0, 0.1],
  /* 4 workshops, tall panes   */ [2.4, 4.6, 1.9, 3.5, 0.95, 0.12, 0.0, 6.5, 0.3, 0.25, 0.8, 8.0, 0.6, 0, 0, 0.0],
  /* 5 far towers              */ [2.6, 3.4, 1.7, 1.5, 0.25, 0.05, 0.0, 5.0, 0.3, 0.3, 0.6, 9.0, 0.2, 0, 0, 0.1],
  /* 6 shops at street level   */ [5.0, 4.2, 4.5, 3.1, 0.2, 0.1, -0.3, 6.0, 0.86, 0.1, 0.75, 11.0, 0.5, 0, 0, 0.0],
  /* 7 capsule stack           */ [2.2, 2.2, 1.5, 1.2, 0.55, 0.14, 0.0, 2.6, 0.4, 0.35, 0.6, 7.0, 0.7, 0, 0, 0.2],
];

const FS_FACADE =
  FS_SOLID +
  MATERIAL +
  /* glsl */ `
uniform vec4 uSty[${STYLES.length * 4}];
float rbox(vec2 p, vec2 h, float r){ vec2 q=abs(p)-h+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
vec3 lampCol(float h, float warm){
  vec3 w=mix(vec3(1.0,0.50,0.20),vec3(1.0,0.72,0.44),fract(h*7.0));
  vec3 c=h<0.5?vec3(0.55,0.86,0.80):h<0.8?vec3(0.86,0.90,1.0):h<0.92?vec3(1.0,0.42,0.40):vec3(0.62,0.48,1.0);
  return fract(h*31.0)<warm?w:c;
}
void main(){
  vec3 N=normalize(vNrm); uint L=vMat.x; int si=int(vMat.z)*4; float seed=float(vMat.w);
  vec4 s0=uSty[si], s1=uSty[si+1], s2=uSty[si+2], s3=uSty[si+3];
  vec2 id=floor(vUV/s0.xy), f=vUV-(id+0.5)*s0.xy; f.y-=s1.z; vec2 fw=fwidth(vUV); float fp=max(fw.x/s0.x,fw.y/s0.y);
  vec3 h=hash33(vec3(id,seed)); vec3 h2=hash33(vec3(id+91.0,seed+3.0)); float floorH=hash1(vec3(id.y,seed,5.0));
  float rib = s3.z>0.5 ? step(mod(id.x,s3.z),0.5) : 0.0;
  float d=rbox(f,s0.zw*0.5,s1.x); if(rib>0.5) d=1.0;
  float aa=max(fw.x,fw.y)*0.7+0.002, in1=smoothstep(aa,-aa,d);
  vec4 a,b; layer(L,vUV,a,b); vec3 wall=a.rgb*vTint*mix(0.78,1.12,vnoise3(vPos*0.12));
  float rough=clamp(a.a*float(vMat.y)/128.0,0.05,1.0); vec3 Nw=bump(N,vPos,vUV,b.xy*2.0-1.0);
  float cav=b.z;
  // soot under each window, and the frame round it
  float run=exp(-max(-(f.y+s0.w*0.5),0.0)*1.6)*step(f.y,-s0.w*0.5)*step(abs(f.x),s0.z*0.5)
    *(0.5+0.5*vnoise(vec2(vUV.x*9.0,id.y)));
  wall*=1.0-0.45*run*(1.0-fp);
  float fr=smoothstep(s1.y+aa,s1.y-aa,d)*(1.0-in1); vec3 frame=mix(vec3(0.045,0.043,0.045),vTint*0.55,h2.x*0.6); 
  vec2 gd=normalize(vec2(rbox(f+vec2(0.01,0),s0.zw*0.5,s1.x)-rbox(f-vec2(0.01,0),s0.zw*0.5,s1.x),
    rbox(f+vec2(0,0.01),s0.zw*0.5,s1.x)-rbox(f-vec2(0,0.01),s0.zw*0.5,s1.x))+1e-6);
  vec3 T=normalize(cross(vec3(0,1,0),N)), B=vec3(0,1,0);
  // does uv.x run along T or against it?
  float sx = dot(dFdx(vPos)*dFdx(vUV.x)+dFdy(vPos)*dFdy(vUV.x),T)<0.0?-1.0:1.0;
  float near=1.0-smoothstep(0.10,0.45,fp);
  vec3 Nf=normalize(N+(T*sx*gd.x+B*gd.y)*0.8*(d>s1.y*0.5?1.0:-1.0)*near); 
  vec3 alb=mix(wall,frame,fr); rough=mix(rough,0.42,fr); vec3 No=normalize(mix(Nw,Nf,fr));
  float ao=mix(cav,1.0,fr)*(1.0-0.55*smoothstep(0.16,0.0,d-s1.y)*(1.0-fr)*(1.0-in1)*near); vec3 emit=vec3(0);
  float metal=b.a*(1.0-fr);
  if(in1>0.003){
    float lit=step(h.x, s2.x*mix(0.45,1.55,floorH)); vec3 lc=lampCol(h.y,s2.z)*s2.w*mix(0.35,1.35,h.z*h.z);
    vec3 room=vec3(0);
    float reveal=smoothstep(0.0,-0.10,d);
    if(near>0.02){
      // a box behind the glass: where the line of sight ends in it
      vec3 V=normalize(vPos-uCam.xyz); vec3 r=vec3(dot(V,T)*sx,V.y,max(-dot(V,N),0.02)); vec2 hw=s0.xy*0.5;
      float D=s1.w; vec3 o0=vec3(f.x,f.y+s1.z,0.0);
      vec3 t3=vec3(((r.x>0.0?hw.x:-hw.x)-o0.x)/r.x, ((r.y>0.0?hw.y:-hw.y)-o0.y)/r.y, D/r.z);
      if(abs(r.x)<1e-5) t3.x=1e5; if(abs(r.y)<1e-5) t3.y=1e5;
      float t=min(t3.x,min(t3.y,t3.z)); vec3 p=o0+r*t;
      vec3 wp=mix(vec3(0.62,0.52,0.42),vec3(0.40,0.46,0.46),h2.y)*mix(0.55,1.0,h2.z); vec3 al;
      vec3 lp=vec3((h2.x-0.5)*hw.x,hw.y-0.25,D*0.45);
      if(t==t3.z){
        al=wp; vec2 q=vec2(p.x/hw.x,p.y/hw.y); float pic=step(abs(q.x-(h.z-0.5)),0.22)*step(abs(q.y-0.12),0.26);
        al=mix(al,hash32(id+seed).zyx*0.7+0.1,pic*step(0.35,h2.y));
        float sh=step(0.55,h.y)*step(q.y,0.35)*step(-0.6,q.y);
        al=mix(al,hash33(vec3(floor(vec2(p.x*7.0,p.y*2.4)),seed+id.x*3.0))*0.6,sh*step(abs(q.x+0.4),0.45));
      }
      else if(t==t3.y){ al = r.y>0.0 ? vec3(0.62) : vec3(0.20,0.14,0.10)*mix(0.7,1.3,step(0.5,fract(p.z*2.0+p.x))); }
      else al=wp*0.82;
      vec3 ld=lp-p; float at=1.0/(1.0+dot(ld,ld)*0.42); room=al*at*1.35;
      if(t==t3.y&&r.y>0.0) room+=smoothstep(0.42,0.30,max(abs(p.x-lp.x)*0.45,abs(p.z-lp.z)*1.6))*2.6;
      // someone, a plant, the back of a chair, on a card in the middle of the room
      float tc=D*(0.22+0.4*h2.y)/r.z;
      if(tc<t){
        vec3 q=o0+r*tc; q.x-=(h2.z-0.5)*hw.x*1.2; float fy=q.y+hw.y;
        float body=min(length(vec2(q.x,(fy-1.52)))-0.13, rbox(vec2(q.x,fy-0.9),vec2(0.21,0.46),0.16));
        float plant=length(vec2(q.x*(1.4+0.5*sin(q.y*19.0)),fy-0.75))-0.42-0.10*sin(atan(q.x,fy-0.75)*9.0);
        float k=h2.x<0.22?body:h2.x<0.55?plant:rbox(vec2(q.x,fy-0.45),vec2(0.5,0.42),0.1);
        room=mix(room,vec3(0.035,0.03,0.03)+al*0.02,smoothstep(0.02,-0.02,k));
      }
      // blinds and curtains, a hand behind the glass
      if(h.y<s2.y){
        float dr=mix(0.25,1.0,h2.y); float c=step(0.42,h2.z); float cy=(f.y+s0.w*0.5)/s0.w;
        float slat=0.5+0.5*sin(f.y*2.0*PI/0.075);
        float al2=c>0.5?step(1.0-dr,cy)*mix(0.80,0.45+0.45*slat,near):step(dr*0.55,abs(f.x)/(s0.z*0.5));
        vec3 cl=(c>0.5?vec3(0.55,0.48,0.40):mix(vec3(0.70,0.38,0.24),vec3(0.36,0.42,0.52),h.z))*(c>0.5?1.0:0.72
          +0.28*sin(f.x*26.0));
        room=mix(room,cl*0.55,al2);
      }
    }
    // a shop: shelves of goods up the back wall, lamps on cords, a counter with someone behind it
    if(si==24&&near>0.02){
      vec3 V=normalize(vPos-uCam.xyz); vec3 r=vec3(dot(V,T)*sx,V.y,max(-dot(V,N),0.02));
      vec3 o0=vec3(f.x,f.y+s1.z+s0.y*0.5,0.0); float kind=floor(h2.x*4.0);
      float tb=3.4/r.z; vec3 p=o0+r*tb; float tf=(r.y<0.0?-o0.y/r.y:(s0.y-0.15-o0.y)/r.y); vec3 c;
      if(tf<tb){
        p=o0+r*tf;
        c=r.y<0.0?mix(vec3(0.16,0.11,0.08),vec3(0.30,0.24,0.18),step(0.5,fract((p.x+p.z)*1.4)))*0.5:vec3(0.10,0.08,
          0.07);
      }
      else {
        vec2 g=vec2(p.x*mix(3.0,7.0,h2.y),p.y*2.1); vec2 gi=floor(g), gf=fract(g);
        vec3 q=hash33(vec3(gi,seed+id.x*7.0+kind)); vec3 good=0.55+0.45*cos(6.283*(q.x+vec3(0.0,0.30,0.62)+h.z));
        good=mix(good,vec3(dot(good,vec3(0.33))),0.35);
        float it=step(0.10,gf.x)*step(gf.x,0.90)*step(gf.y,0.28+0.60*q.y)*step(0.12,q.z);
        c=mix(vec3(0.075,0.055,0.045),good*0.75,it); c=mix(c,vec3(0.30,0.22,0.15),step(0.93,gf.y));
        c*=0.45+0.9*exp(-sq((gf.y-0.9)*2.0)); c*=step(p.y,3.4);
      }
      float tc=1.5/r.z;
      if(tc<min(tb,tf)){
        vec3 q=o0+r*tc; float ctr=step(q.y,1.05)*step(abs(q.x-(h2.z-0.5)*1.2),1.5);
        c=mix(c,mix(vec3(0.22,0.12,0.08),vec3(0.10,0.20,0.20),h2.y)*(0.6+0.7*step(1.0,q.y)),ctr);
        float mx=q.x-(h.z-0.5)*1.6;
        float man=min(length(vec2(mx,q.y-1.62))-0.13,rbox(vec2(mx,q.y-1.05),vec2(0.24,0.46),0.18));
        c=mix(c,vec3(0.02),smoothstep(0.02,-0.02,man)*step(0.35,h2.x)*(1.0-ctr));
      }
      float tl=1.0/r.z; vec3 q=o0+r*tl; float lx=abs(mod(q.x+0.8,1.6)-0.8);
      float bulb=smoothstep(0.13,0.10,length(vec2(lx,q.y-2.55)));
      c+=bulb*4.0+0.10*exp(-dot(vec2(lx,q.y-2.55),vec2(lx,q.y-2.55))*3.0); c+=step(lx,0.012)*step(2.6,q.y)*0.02;
      room=mix(c*1.15,room,step(h.y,s2.y));
    }
    float mean=0.20; vec3 em=lc*mix(vec3(mean),room,near)*lit; em+=(1.0-lit)*lc*0.010;
    vec3 gl=mix(vec3(0.018,0.022,0.026),vec3(0.02,0.045,0.05),s3.w); emit=em*in1*mix(1.0,0.6+0.4*reveal,near);
    alb=mix(alb,gl,in1); rough=mix(rough,0.055+0.05*h2.x,in1);
    No=normalize(mix(No,normalize(N+(T*(h.x-0.5)+B*(h.z-0.5))*0.018),in1)); metal*=1.0-in1; ao=mix(ao,1.0,in1);
  }
  soak(vPos,N.y,0.6,alb,rough,No);
  putSurf(alb,rough,No,0.0,emit,ao,metal);
}`;

/** The road. uv: metres right of the middle, metres along. Tint red: hatching, green: worn patches; blue: tunnel (dry). */
const FS_ROAD =
  FS_SOLID +
  MATERIAL +
  /* glsl */ `
uniform vec4 uLine[16]; uniform vec4 uRoadC; // each line: where, half width, dash on, dash period (0: solid)
const vec3 OCHRE=vec3(1.0,0.74,0.17);
float ln(float x, float w, float aa){ return smoothstep(w+aa,w-aa,abs(x)); }
void main(){
  vec3 N=normalize(vNrm); vec2 u=vUV; float x=u.x, s=u.y; float ax=fwidth(x)*0.7+0.004, as=fwidth(s)*0.7+0.004;
  vec4 a,b,a2,b2; layer(1u,u,a,b); layer(1u,u.yx*0.31+0.7,a2,b2);
  float big=fbm(u*vec2(0.21,0.045),4), mid=fbm(u*0.9+9.0,4);
  vec3 alb=mix(a.rgb,a2.rgb,0.35)*mix(1.2,2.1,big)*vec3(0.84,1.0,1.12); float rough=mix(a.a,a2.a,0.3);
  vec2 n2=(b.xy*2.0-1.0)*0.8+(b2.xy*2.0-1.0)*0.25; float ao=b.z;
  // where wheels run the stone is polished; down the middle of a lane oil has dripped
  float lane=mod(x-uRoadC.x,uRoadC.y)-uRoadC.y*0.5; float tr=exp(-sq((abs(lane)-0.82)/0.30));
  float oil=exp(-sq(lane/0.34))*smoothstep(0.35,0.8,vnoise(vec2(x*2.0,s*0.35)));
  if(abs(x-uRoadC.z)>uRoadC.w){tr=0.0;oil=0.0;}
  rough-=0.13*tr*mid; alb*=1.0-0.18*tr-0.38*oil; n2*=1.0-0.45*tr;
  // squares cut out and filled again, their seams sealed
  vec2 pc=vec2(3.5,23.0); vec2 pi=floor(u/pc+0.5*vec2(0,1)); vec3 h=hash33(vec3(pi,3.0));
  vec2 pf=(u/pc+0.5*vec2(0,1)-pi-0.5)*pc; vec2 ph=vec2(1.5,2.0+7.0*h.y); vec2 pq=abs(pf-vec2((h.z-0.5)*0.4,0.0))-ph;
  float pd=max(pq.x,pq.y);
  if(h.x<0.24){
    float k=smoothstep(as,-as,pd); alb*=mix(1.0,h.y<0.5?0.62:1.32,k); float seam=smoothstep(0.05+as,0.03,abs(pd));
    alb*=1.0-0.6*seam; rough=mix(rough,0.34,seam);
  }
  // tar snakes over cracks
  float ck=abs(fbm(u*vec2(0.55,0.16)+21.0,5)-0.5);
  float cr=smoothstep(0.006+as*0.02,0.002,ck)*step(0.56,vnoise(u*0.13+4.0)); alb*=1.0-0.55*cr;
  rough=mix(rough,0.30,cr);
  // joints of the deck
  float jt=abs(mod(s,48.0)-24.0); float jn=smoothstep(0.24+as,0.24-as,jt); float jm=smoothstep(0.10+as,0.10-as,jt);
  alb=mix(alb,vec3(0.10,0.10,0.105),jn); rough=mix(rough,0.40,jn); float metal=jn*(1.0-jm)*0.9;
  alb=mix(alb,vec3(0.01),jm);
  // paint
  float wear=smoothstep(0.30,0.52,fbm(u*vec2(5.0,3.0)+3.0,4)+0.10-0.10*tr)*mix(0.75,1.0,b.w+0.6); vec3 paint=vec3(0);
  float pk=0.0;
  for(int i=0;i<16;i++){
    vec4 q=uLine[i]; if(q.y<=0.0) break; float k=ln(x-q.x,q.y,ax)*(1.0-step(0.45,vTint.r));
    if(q.w>0.0) k*=smoothstep(q.z+as,q.z-as,abs(mod(s,q.w)-q.w*0.5)); if(k>pk){ pk=k; paint=vec3(0.62,0.60,0.54);}
  }
  float hz=smoothstep(0.45,0.55,vTint.r)*smoothstep(-as,as,sin((s+x*0.9)*2.0*PI/3.2)*0.35);
  if(hz>pk){pk=hz; paint=OCHRE;} if(vTint.g>0.5){pk=1.0; paint=OCHRE;}
  pk*=mix(wear,1.0,step(paint.b,0.3)*0.72); alb=mix(alb,paint*mix(0.75,1.05,mid),pk*0.92);
  rough=mix(rough,0.46,pk*0.8); n2*=1.0-0.4*pk;
  // glass studs between lanes throw light back
  vec3 emit=vec3(0); vec3 V=normalize(uCam.xyz-vPos);
  float sx=mod(x-uRoadC.x+uRoadC.y*0.5,uRoadC.y)-uRoadC.y*0.5, ss=mod(s+6.0,12.0)-6.0;
  float st=smoothstep(0.055+ax,0.055-ax,abs(sx))*smoothstep(0.05+as,0.05-as,abs(ss))*step(abs(x-uRoadC.z),uRoadC.w);
  emit+=vec3(1.0,0.62,0.30)*st*(0.5+uGrade.y)*1.6*step(0.02,uRoadC.w);
  N=bump(N,vPos,vUV,n2);
  float dry=vTint.b; float wet=uMisc.x*(1.0-dry);
  if(wet>0.0){
    float n=fbm(u*vec2(0.34,0.075)+5.0,5)*0.75+0.25*vnoise(u*vec2(1.7,0.8));
    float ed=smoothstep(uRoadC.w-1.6,uRoadC.w+0.6,abs(x-uRoadC.z));
    float pd=smoothstep(0.49,0.585,n+0.16*ed+0.05*tr-0.05*(1.0-wet)); alb*=mix(1.0,0.62-0.10*pd,wet*(1.0-0.75*pk));
    rough=mix(rough,mix(rough*0.36,0.05,pd),wet); N=normalize(mix(N,vec3(0,1,0),wet*mix(0.25,0.975,pd)));
    metal*=1.0-pd*wet;
  }
  putSurf(alb,rough,N,0.0,emit,ao,metal);
}`;

/** Screens. uv 0..1; tint; glow; material layer: playlist (0 wide, 1 tall); flags: how many lamps down (0: picture is still); occlusion byte: seed. */
const FS_SCREEN =
  FS_SOLID +
  MATERIAL +
  /* glsl */ `
// rect of each picture; pages packed four to a vector; uAdN: count per list
uniform vec4 uAd[32]; uniform vec4 uAdP[8];
uniform vec4 uAdN;
vec3 ad(int i, vec2 q){ vec4 r=uAd[i]; return texture(tArt,vec3(mix(r.xy,r.zw,q),uAdP[i>>2][i&3])).rgb; }
void main(){
  int list=int(vMat.x), base=list==0?0:int(uAdN.x), n=list==0?int(uAdN.x):int(uAdN.y); float seed=float(vMat.w);
  float T=uCam.w/9.0+seed*0.618; float k=floor(T), ph=fract(T)*9.0; vec2 q=vUV;
  int i0=int(mod(k*3.0+seed*5.0,float(n))), i1=int(mod((k-1.0)*3.0+seed*5.0,float(n)));
  float gx=step(0.965,hash1(vec3(floor(uCam.w*11.0),seed,floor(q.y*24.0))))*step(0.72,
    hash1(vec3(floor(uCam.w*0.7),seed,2.0)));
  q.x+=gx*0.05*(hash1(vec3(floor(q.y*24.0),uCam.w*9.0,1.0))-0.5);
  q=clamp(q,0.002,0.998); float wipe=smoothstep(0.0,0.08,ph*1.5-(1.0-q.y)-0.06*hash1(vec2(floor(q.x*40.0),k)));
  vec3 c = ph<1.0 ? mix(ad(base+i1,q),ad(base+i0,q),wipe) : ad(base+i0,q);
  if(ph<1.0) c+=vec3(0.7,0.95,1.0)*0.5*exp(-sq((ph*1.5-(1.0-q.y))*22.0));
  // the lamps it is made of, seen from close to
  vec2 g=vec2(list==0?224.0:112.0,list==0?112.0:224.0), cell=fract(vUV*g)-0.5;
  float fp=max(fwidth(vUV.x)*g.x,fwidth(vUV.y)*g.y);
  float dots=mix(smoothstep(0.46,0.30,length(cell))*2.1,1.0,smoothstep(0.25,0.75,fp));
  float roll=0.94+0.06*sin(vUV.y*7.0-uCam.w*3.1+seed); vec3 N=normalize(vNrm);
  float face=pow(abs(dot(N,normalize(uCam.xyz-vPos))),0.35);
  c=pow(c,vec3(1.12)); vec3 e=c*vTint*vGlow*dots*roll*mix(0.55,1.0,face);
  putSurf(vec3(0.012),0.16,N,0.0,e,1.0,0.0);
}`;

const FS_WATER =
  FS_SOLID +
  MATERIAL +
  /* glsl */ `
// crests of noise, longer across the wind than along it, five sizes from five directions; the ground they are taken from
// is pushed about first, or far off the grid of the noise would show. fw: how wide a dot of the picture is out there
const vec4 SWELL[5]=vec4[5](vec4(0.93,0.37,0.150,0.80),vec4(0.71,-0.70,0.213,0.72),vec4(0.99,-0.12,0.41,0.42),
  vec4(0.52,0.85,0.79,0.25),vec4(0.85,-0.53,1.55,0.14)); // direction, crests a metre, height
float wv(vec2 p, float t, float fw){
  float h=0.0;
  for(int i=0;i<5;i++){
    vec4 w=SWELL[i]; float k=1.0-smoothstep(0.10,0.45,fw*w.z); if(k<=0.0) break;
    vec2 q=vec2(dot(p,w.xy)*w.z-t*(0.30+0.16*float(i)),dot(p,vec2(-w.y,w.x))*w.z*0.52)+float(i)*17.3;
    h+=w.w*k*(1.0-abs(2.0*vnoise(q)-1.0));
  }
  return h;
}
void main(){
  float sc=float(vMat.y)/128.0, t=uCam.w, d=length(vPos-uCam.xyz); vec2 p=vPos.xz*sc; float e=max(0.03,d*0.0022);
  float fw=length(fwidth(p)); // waves too small to be seen from here are left out
  p+=7.0*(vec2(vnoise(p*0.071+3.0),vnoise(p*0.071+41.0))-0.5)+2.6*(vec2(vnoise(p*0.19+9.0),vnoise(p*0.19+77.0))-0.5);
  float h0=wv(p,t,fw), hx=wv(p+vec2(e,0),t,fw), hz=wv(p+vec2(0,e),t,fw);
  float amp=0.050*vTint.r*exp(-d*0.0052); vec3 N=normalize(vec3(-(hx-h0)/e*amp,1.0,-(hz-h0)/e*amp));
  float fm=smoothstep(0.60,0.80,fbm(vPos.xz*0.6+vec2(t*0.05,0.0),5))*vTint.g;
  vec3 alb=mix(vec3(0.006,0.016,0.020),vec3(0.35,0.36,0.34),fm*0.55);
  // what the waves too small to be seen do to a reflection is roughness; past 0.62 no ray is sent after it (FS_SSR),
  // which out there would only find its own grain
  putSurf(alb,mix(0.05+0.59*smoothstep(25.0,170.0,d),0.6,fm),N,0.0,vec3(0),1.0,0.0);
}`;

/** The programs by name, each with what it needs set before drawing. */
export function makeSurfaces({ materials, book, screens, road }) {
  const mats = (p) => {
    p.tex('tCol', materials.color).tex('tShp', materials.shape).tex('tArt', book.tex);
    if (p.loc.uLay) p.v4('uLay', materials.info);
  };
  const sty = new Float32Array(STYLES.flat());
  return {
    std: { fs: FS_STD, moving: true, bind: mats },
    skin: { fs: FS_SKIN, skin: true, bind: (p) => mats(p) },
    facade: {
      fs: FS_FACADE,
      bind: (p) => {
        mats(p);
        p.v4('uSty', sty);
      },
    },
    road: {
      fs: FS_ROAD,
      bind: (p) => {
        mats(p);
        p.v4('uLine', road.lines);
        p.f('uRoadC', ...road.lane);
      },
    },
    screen: {
      fs: FS_SCREEN,
      moving: true,
      bind: (p) => {
        mats(p);
        p.v4('uAd', screens.rects).v4('uAdP', screens.pages).f('uAdN', screens.wide, screens.tall, 0, 0);
      },
    },
    water: { fs: FS_WATER, bind: mats },
  };
}

/** The pictures of the playlists as the screens' shader wants them. */
export function screenTable(book, lists) {
  const names = [...lists.wide, ...lists.tall],
    rects = new Float32Array(32 * 4),
    pages = new Float32Array(32);
  names.forEach((n, i) => {
    const a = book.a[n];
    rects.set([a.u0, a.v0, a.u1, a.v1], i * 4);
    pages[i] = a.page;
  });
  return { rects, pages, wide: lists.wide.length, tall: lists.tall.length };
}
