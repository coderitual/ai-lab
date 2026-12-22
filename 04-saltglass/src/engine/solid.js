// The vertex program of everything solid, and how a surface program hands its result to the frame.

import { FRAME, MATHS } from './glsl.js';

export const MAX_BONES = 24;

export const VS_SOLID =
  FRAME +
  /* glsl */ `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aTint; layout(location=4) in uvec4 aMat;
#ifdef SKIN
layout(location=5) in uvec4 aJoint; layout(location=6) in vec4 aWeight;
uniform vec4 uBones[${MAX_BONES * 3}]; uniform vec4 uBones0[${MAX_BONES * 3}];
out vec3 vBind; out vec3 vBindN;
mat4x3 bone(uint j){ int k=int(j)*3; return transpose(mat3x4(uBones[k],uBones[k+1],uBones[k+2])); }
mat4x3 bone0(uint j){ int k=int(j)*3; return transpose(mat3x4(uBones0[k],uBones0[k+1],uBones0[k+2])); }
#endif
uniform mat4 uModel, uModel0;
out vec3 vPos, vNrm; out vec2 vUV; out vec3 vTint; out float vGlow; out vec4 vCur, vPrev; flat out uvec4 vMat;
void main(){
  vec3 p=aPos, n=aNrm.xyz, p0=aPos;
#ifdef SKIN
  vBind=aPos; vBindN=n;
  mat4x3 b=bone(aJoint.x)*aWeight.x+bone(aJoint.y)*aWeight.y+bone(aJoint.z)*aWeight.z+bone(aJoint.w)*aWeight.w;
  mat4x3 c=bone0(aJoint.x)*aWeight.x+bone0(aJoint.y)*aWeight.y+bone0(aJoint.z)*aWeight.z+bone0(aJoint.w)*aWeight.w;
  p=b*vec4(aPos,1.0); n=mat3(b)*n; p0=c*vec4(aPos,1.0);
#endif
#ifndef STATIC
  vec4 w=uModel*vec4(p,1.0), w0=uModel0*vec4(p0,1.0); n=mat3(uModel)*n;
#else
  vec4 w=vec4(p,1.0), w0=w;
#endif
  vPos=w.xyz; vNrm=n; vUV=aUV; vTint=pow(aTint.rgb,vec3(2.2)); vGlow=exp2(aTint.a*10.0)-1.0; vMat=aMat;
  vCur=uVPnj*w; vPrev=uPrevVP*w0; gl_Position=uVP*w;
}`;

/** Depth only, for shadow maps. */
export const VS_DEPTH = /* glsl */ `
layout(location=0) in vec3 aPos;
#ifdef SKIN
layout(location=5) in uvec4 aJoint; layout(location=6) in vec4 aWeight; uniform vec4 uBones[${MAX_BONES * 3}];
mat4x3 bone(uint j){ int k=int(j)*3; return transpose(mat3x4(uBones[k],uBones[k+1],uBones[k+2])); }
#endif
uniform mat4 uModel, uLight;
void main(){ vec3 p=aPos;
#ifdef SKIN
  mat4x3 b=bone(aJoint.x)*aWeight.x+bone(aJoint.y)*aWeight.y+bone(aJoint.z)*aWeight.z+bone(aJoint.w)*aWeight.w;
  p=b*vec4(aPos,1.0);
#endif
#ifndef STATIC
  gl_Position=uLight*(uModel*vec4(p,1.0));
#else
  gl_Position=uLight*vec4(p,1.0);
#endif
}`;
export const FS_DEPTH = 'void main(){}';

export const FS_SOLID =
  FRAME +
  MATHS +
  /* glsl */ `
in vec3 vPos, vNrm; in vec2 vUV; in vec3 vTint; in float vGlow; in vec4 vCur, vPrev; flat in uvec4 vMat;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
layout(location=3) out vec2 o3;
void putSurf(vec3 albedo, float rough, vec3 N, float cls, vec3 emit, float ao, float metal){
  o0=vec4(sqrt(sat3(albedo)),clamp(rough,0.03,1.0)); o1=vec4(N*0.5+0.5,cls/3.0);
  o2=vec4(min(emit*uGrade.z,vec3(4000.0)),floor(sat(ao)*63.0)+sat(metal)*0.9);
  o3=(vCur.xy/vCur.w-vPrev.xy/vPrev.w)*0.5;
}
// tangent frame from how position and uv change across the picture
mat3 frameOf(vec3 N, vec3 p, vec2 uv){
  vec3 dx=dFdx(p), dy=dFdy(p); vec2 ux=dFdx(uv), uy=dFdy(uv); vec3 a=cross(dy,N), b=cross(N,dx);
  vec3 T=a*ux.x+b*uy.x, B=a*ux.y+b*uy.y; float m=max(dot(T,T),dot(B,B));
  if(m<1e-20) return mat3(vec3(1,0,0),vec3(0,1,0),N); m=inversesqrt(m); return mat3(T*m,B*m,N);
}
`;
