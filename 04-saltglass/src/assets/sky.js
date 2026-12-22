// The sky over the harbour, from a low sun in salt haze to night, baked into one equirectangular picture whose
// blurred levels also light the scene and colour the fog. TIMES is the only place where the light of an hour is set.

import { Program, Texture, Target } from '../engine/gl.js';
import { VS_FULL, MATHS } from '../engine/glsl.js';
import { lerp, norm } from '../engine/math.js';

/**
 * The hours of the evening. az, el: where the key light stands, degrees (az from north, clockwise; north is -z).
 * After dusk the key is the moon. Colours are linear light.
 */
export const TIMES = [
  {
    clock: 17.35,
    az: 316,
    el: 10.5,
    key: [36, 22, 11.5],
    zen: [0.19, 0.3, 0.42],
    sunward: [2.6, 1.62, 0.86],
    away: [0.55, 0.84, 0.96],
    belt: [0.64, 0.72, 0.76],
    cloud: 0.5,
    lit: [2.6, 1.75, 1.15],
    dark: [0.34, 0.38, 0.42],
    city: [0.02, 0.014, 0.01],
    stars: 0,
    disc: 260,
  },
  {
    clock: 17.75,
    az: 320,
    el: 4.2,
    key: [22, 9.8, 3.9],
    zen: [0.085, 0.15, 0.27],
    sunward: [2.2, 0.98, 0.42],
    away: [0.25, 0.39, 0.51],
    belt: [0.44, 0.33, 0.38],
    cloud: 0.53,
    lit: [2.5, 0.95, 0.52],
    dark: [0.12, 0.125, 0.17],
    city: [0.05, 0.03, 0.022],
    stars: 0.02,
    disc: 190,
  },
  {
    clock: 18.15,
    az: 324,
    el: -1.5,
    key: [0, 0, 0],
    zen: [0.02, 0.04, 0.13],
    sunward: [0.8, 0.25, 0.13],
    away: [0.055, 0.074, 0.16],
    belt: [0.15, 0.075, 0.15],
    cloud: 0.55,
    lit: [0.62, 0.17, 0.13],
    dark: [0.034, 0.034, 0.064],
    city: [0.11, 0.055, 0.036],
    stars: 0.25,
    disc: 0,
  },
  {
    clock: 18.7,
    az: 118,
    el: 31,
    key: [0.3, 0.42, 0.66],
    zen: [0.0052, 0.0086, 0.022],
    sunward: [0.035, 0.034, 0.048],
    away: [0.03, 0.029, 0.045],
    belt: [0.026, 0.02, 0.032],
    cloud: 0.5,
    lit: [0.075, 0.085, 0.12],
    dark: [0.02, 0.018, 0.028],
    city: [0.16, 0.082, 0.056],
    stars: 0.8,
    disc: 9,
    moon: 1,
  },
];

/** The light at an hour of the clock. */
export function hourOf(clock) {
  const T = TIMES;
  let i = 0;
  while (i < T.length - 2 && clock > T[i + 1].clock) i++;
  const a = T[i],
    b = T[i + 1],
    t = Math.min(1, Math.max(0, (clock - a.clock) / (b.clock - a.clock)));
  const o = {};
  for (const k in a)
    o[k] = Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t)) : lerp(a[k], b[k] ?? a[k], t);
  o.moon = 0;
  if (b.moon) {
    // between dusk and night there is no key light; the moon comes up in the second half
    const m = Math.max(0, (t - 0.45) / 0.55);
    o.az = t < 0.45 ? a.az : b.az;
    o.el = t < 0.45 ? a.el - t * 8 : b.el;
    o.key = b.key.map((v) => v * m);
    o.disc = b.disc * m;
    o.moon = t < 0.45 ? 0 : 1;
  }
  const A = (o.az * Math.PI) / 180,
    E = (o.el * Math.PI) / 180;
  o.dir = norm([Math.sin(A) * Math.cos(E), Math.sin(E), -Math.cos(A) * Math.cos(E)]);
  const glowAz = ((o.moon ? 326 : o.az) * Math.PI) / 180; // where the sky stays bright after the sun has gone
  o.glow = [Math.sin(glowAz), 0, -Math.cos(glowAz)];
  return o;
}

const FS_SKY =
  MATHS +
  /* glsl */ `
in vec2 vUV; out vec4 o;
// w: disc strength, cloud, stars, wind, moon
uniform vec4 uDir, uGlow, uZen, uSw, uAw, uBelt, uLit, uDark, uCity, uDisc;
float cl(vec2 p, int n){ return fbm(p, n); }
void main(){
  float az=(vUV.x-0.5)*2.0*PI, el=(vUV.y-0.5)*PI; vec3 d=vec3(sin(az)*cos(el), sin(el), -cos(az)*cos(el));
  // how much of the sun or the moon gets through; its disc is drawn with the picture, where it can be sharp
  float clear=d.y>0.0?1.0:0.0;
  float y=max(d.y,0.0); vec2 h=normalize(d.xz); float s=dot(h,uGlow.xz)*0.5+0.5, sp=pow(s,5.0);
  vec3 hor=mix(uAw.rgb,uSw.rgb,sp), c=mix(hor,uZen.rgb,1.0-exp(-y*mix(4.6,3.0,sp)));
  c=mix(c,uBelt.rgb,exp(-sq((y-0.13)/0.085))*(0.30+0.35*(1.0-s)));
  float g=max(dot(d,uDir.xyz),0.0); c+=uDir.w*uDisc.rgb*0.004*(pow(g,28.0)*0.9+pow(g,260.0)*4.0);
  // long rolls of cloud off the sea, thin at the edges, lit from under
  if(d.y>0.0){
    vec2 p=d.xz/(d.y+0.10); vec2 w=vec2(dot(p,vec2(0.80,0.60)),dot(p,vec2(-0.60,0.80))); w=w*vec2(0.55,1.75)+uLit.w;
    float warp=cl(w*0.7+3.0,4); float n=cl(w+warp*1.4,7), n2=cl(w*2.7+warp*2.2+9.0,5); float q=n*0.78+n2*0.30;
    float cov=uZen.w; float a=smoothstep(1.02-cov,1.32-cov,q+0.05); float dn=smoothstep(1.04-cov,1.55-cov,q);
    float e=cl(w+warp*1.4+vec2(dot(uGlow.xz,vec2(0.8,0.6)),dot(uGlow.xz,vec2(-0.6,0.8)))*0.10,5);
    float edge=sat((n-e)*5.0+0.45);
    vec3 cc=mix(uDark.rgb,uLit.rgb,sat(edge*mix(0.25,1.0,sp)*(1.0-0.55*dn))*mix(0.35,1.0,exp(-y*2.2)));
    cc+=uLit.rgb*pow(g,10.0)*(1.0-dn)*0.9; cc=mix(cc,hor,exp(-y*9.0)*0.75);
    c=mix(c,cc,a*0.94*smoothstep(0.0,0.05,d.y));
    vec3 q3=d*170.0; vec3 id=floor(q3); vec3 r=hash33(id);
    float st=smoothstep(0.42,0.0,length(q3-id-0.3-0.4*r))*step(0.987,r.x)*(0.3+2.6*r.y*r.y*r.y);
    c+=uAw.w*st*mix(vec3(1.0,0.75,0.55),vec3(0.65,0.8,1.0),r.z)*(1.0-a)*smoothstep(0.02,0.25,d.y)*0.6;
    clear=1.0-a*0.92;
  }
  c+=uCity.rgb*exp(-max(d.y,0.0)*7.0)*(0.75+0.5*fbm(vec2(az*3.0,1.0),3));
  if(d.y<0.0) c=mix(c,mix(uZen.rgb,uAw.rgb,0.4)*0.35,sat(-d.y*9.0));
  o=vec4(min(c,vec3(500.0)),clear);
}`;

export class Sky {
  constructor(ctx, w = 1024) {
    this.ctx = ctx;
    this.tex = new Texture(ctx, { w, h: w / 2, format: 'rgba16f', mips: true });
    const gl = ctx.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    this.fb = new Target(ctx, { color: [this.tex] });
    this.prog = new Program(gl, 'sky', VS_FULL, FS_SKY);
    this.vao = gl.createVertexArray();
    this.last = null;
  }
  /** Bakes the sky for an hour, if it has moved on enough to be seen. */
  set(clock, force = false) {
    if (!force && this.last !== null && Math.abs(clock - this.last) < 0.012) return this.hour;
    this.last = clock;
    const q = hourOf(clock),
      gl = this.ctx.gl;
    this.hour = q;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    this.fb.bind();
    const peak = Math.max(...q.key) || 1;
    this.prog
      .use()
      .f('uDir', ...q.dir, q.disc)
      .f('uGlow', ...q.glow, 0)
      .f('uZen', ...q.zen, q.cloud)
      .f('uSw', ...q.sunward, 0)
      .f('uAw', ...q.away, q.stars)
      .f('uBelt', ...q.belt, 0)
      .f('uLit', ...q.lit, clock * 0.55)
      .f('uDark', ...q.dark, q.moon)
      .f('uCity', ...q.city, 0)
      .f('uDisc', q.key[0] / peak, q.key[1] / peak, q.key[2] / peak, 0);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.tex.mipmap();
    return q;
  }
}
