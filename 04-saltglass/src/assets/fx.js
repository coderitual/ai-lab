// What is neither solid nor light: steam, spray, splinters of glass, tracers, flashes. Small cards turned to the
// camera, drawn over the finished surfaces in one go. Steam is worked out from the time alone, so that a moment always
// looks the same.

import { Program } from '../engine/gl.js';
import { FRAME, MATHS } from '../engine/glsl.js';
import { LIGHT } from './kit.js';

const MAX = 700,
  F = 12;
const VS =
  FRAME +
  /* glsl */ `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; out vec2 q; out vec4 col;
flat out vec2 k; out float dz;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.0-1.0; q=c; col=aB; k=vec2(aC.w,fract(aA.x*7.3+aA.z*3.1));
  vec3 r=vec3(uView[0][0],uView[1][0],uView[2][0]),u=vec3(uView[0][1],uView[1][1],uView[2][1]); vec3 p=aA.xyz;
  if(aC.w>1.5&&aC.w<2.5){
    vec3 ax=aC.xyz, v=normalize(p+ax*0.5-uCam.xyz), s=normalize(cross(ax,v)); p+=ax*(c.y*0.5+0.5)+s*c.x*aA.w;
  }
  else { float a=aC.x; vec2 e=mat2(cos(a),sin(a),-sin(a),cos(a))*c; p+=(r*e.x+u*e.y)*aA.w; }
  gl_Position=uVP*vec4(p,1.0); dz=gl_Position.w; }`;
const FS =
  FRAME +
  MATHS +
  /* glsl */ `
in vec2 q; in vec4 col; flat in vec2 k; in float dz; out vec4 o; uniform sampler2D tLinZ;
void main(){
  float r=length(q); vec4 c=col;
  float soft=sat((texture(tLinZ,gl_FragCoord.xy*uRes.zw).r-dz)/(k.x<0.5?0.5:0.05)+(k.x<0.5?0.0:0.5));
  if(k.x<0.5){
    float n=fbm(q*1.3+k.y*40.0+vec2(0.0,-uCam.w*0.15),4); float a=smoothstep(1.0,0.15,r+0.55*(n-0.5));
    o=vec4(c.rgb*c.a*a,c.a*a)*soft*smoothstep(0.15,0.8,dz);
  }
  else if(k.x<1.5){
    float a=step(abs(q.x)+max(q.y,-0.6)*0.8,0.8); if(a<0.5) discard; o=vec4(c.rgb*(0.6+0.8*q.y*q.y),0.35)*c.a;
  }
  else if(k.x<2.5){ float a=pow(1.0-abs(q.x),2.0)*(0.25+0.75*sat(q.y*0.5+0.5)); o=vec4(c.rgb*a*c.a,0.0)*soft; }
  else if(k.x<3.5){ float a=pow(max(1.0-r,0.0),2.2); o=vec4(c.rgb*a*c.a,0.0)*soft; }
  else { float a=smoothstep(1.0,0.72,r)*c.a; o=vec4(c.rgb*a,a); } }`;

export class Fx {
  constructor(ctx) {
    this.ctx = ctx;
    const gl = ctx.gl;
    this.p = new Program(gl, 'effects', VS, FS);
    this.data = new Float32Array(MAX * F);
    this.n = 0;
    this.vao = gl.createVertexArray();
    this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    /** places that steam or spray: {at, zone, n, rise, spread, size: [from, to], life, col, a, drift} */
    this.vents = [];
  }
  begin() {
    this.n = 0;
  }
  put(p, size, col, a, kind, ax = 0, ay = 0, az = 0) {
    if (this.n >= MAX) return;
    this.data.set([p[0], p[1], p[2], size, col[0], col[1], col[2], a, ax, ay, az, kind], this.n++ * F);
  }
  puffs(time, mask, eye, far = 38) {
    for (const v of this.vents) {
      if (!(v.zone & mask) || Math.hypot(v.at[0] - eye[0], v.at[2] - eye[2]) > far) continue;
      for (let i = 0; i < v.n; i++) {
        const h = Math.sin(i * 91.7 + v.at[0]) * 43758.5,
          r = h - Math.floor(h),
          t = (time / v.life + i / v.n + r * 0.2) % 1,
          s = v.size[0] + (v.size[1] - v.size[0]) * t,
          w = time * 0.6 + i * 2.1;
        const p = [
          v.at[0] + (r - 0.5) * v.spread + Math.sin(w) * 0.12 * t + (v.drift?.[0] || 0) * t,
          v.at[1] + v.rise * t,
          v.at[2] + (((r * 7) % 1) - 0.5) * v.spread + Math.cos(w * 0.8) * 0.12 * t + (v.drift?.[1] || 0) * t,
        ];
        this.put(p, s, v.col, v.a * Math.sin(Math.min(1, t * 3) * 1.57) * (1 - t) ** 1.3, 0, r * 6 + time * 0.1);
      }
    }
  }
  jets(time, list) {
    // water squirting through seams: falling streaks
    for (const j of list)
      for (let i = 0; i < j.n; i++) {
        const h = Math.sin(i * 37.1 + j.at[0] * 3) * 9543.1,
          r = h - Math.floor(h),
          t = (time * 1.5 + r + i / j.n) % 1,
          T = t * j.life,
          P = (q) => [
            j.at[0] + (j.v[0] + (r - 0.5) * j.fan) * q,
            j.at[1] + j.v[1] * q - 4.9 * q * q,
            j.at[2] + (j.v[2] + (((r * 13) % 1) - 0.5) * j.fan) * q,
          ],
          a = P(T),
          b = P(T + 0.045);
        this.put(a, 0.012, [0.55, 0.8, 0.9], 0.55 * (1 - t * 0.6), 2, b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      }
  }
  bits(range, to) {
    for (const b of range.bits) {
      const c = LIGHT[b.col],
        k = 1 - b.age / b.life,
        p = to(b.p);
      this.put(
        p,
        b.size * (b.glass ? 1 : 0.8 + k),
        [c[0] * (b.glass ? 3.2 : 9), c[1] * (b.glass ? 3.2 : 9), c[2] * (b.glass ? 3.2 : 9)],
        Math.min(1, k * 2.5),
        b.glass ? 1 : 3,
        b.age * b.spin,
      );
    }
  }
  draw(R) {
    if (!this.n) return;
    const gl = this.ctx.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * F));
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.p.use().tex('tLinZ', R.t.linz);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.bindVertexArray(null);
  }
}
