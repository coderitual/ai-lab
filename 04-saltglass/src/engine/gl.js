// A thin layer over WebGL 2: the context and what it can do, programs with cached uniforms, textures and targets.

/** @returns {{gl: WebGL2RenderingContext, caps: object}|null} */
export function createContext(canvas, options = {}) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: !!options.keep,
  });
  if (!gl) return null;
  const cbf = gl.getExtension('EXT_color_buffer_float');
  const cbh = gl.getExtension('EXT_color_buffer_half_float');
  if (!cbf && !cbh) return null;
  const linearFloat = !!gl.getExtension('OES_texture_float_linear');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  let gpu = '';
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '').toLowerCase();
  } catch {
    gpu = '';
  }
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
  const pad = /macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  const caps = {
    gpu,
    software: /swiftshader|llvmpipe|software|basic render/.test(gpu),
    mobile: options.mobile ?? (/android|iphone|ipad|ipod|mobile/i.test(ua) || pad),
    apple: /iphone|ipad|ipod/i.test(ua) || pad,
    float32: !!cbf,
    linearFloat,
    aniso: aniso ? gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0,
    anisoEnum: aniso ? aniso.TEXTURE_MAX_ANISOTROPY_EXT : 0,
    drawBuffers: gl.getParameter(gl.MAX_DRAW_BUFFERS),
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    parallel: parallel ? parallel.COMPLETION_STATUS_KHR : 0,
  };
  return { gl, caps };
}

const HEAD =
  '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DArray;\nprecision highp sampler2DShadow;\nprecision highp usampler2D;\n';

export class Program {
  /**
   * @param {WebGL2RenderingContext} gl
   * @param {string} name for error messages
   * @param {string} vs
   * @param {string} fs
   * @param {Record<string, string|number|boolean>} [defines] false leaves a name out
   */
  constructor(gl, name, vs, fs, defines = {}) {
    this.gl = gl;
    this.name = name;
    let d = '';
    for (const k in defines) if (defines[k] !== false) d += `#define ${k} ${defines[k] === true ? 1 : defines[k]}\n`;
    this.src = [HEAD + d + vs, HEAD + d + fs];
    this.p = gl.createProgram();
    this.sh = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((type, i) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, this.src[i]);
      gl.compileShader(s);
      gl.attachShader(this.p, s);
      return s;
    });
    gl.linkProgram(this.p);
    this.loc = null;
    this.units = null;
  }

  /** Is the driver done with it? (True when it cannot say.) */
  ready(caps) {
    return !caps.parallel || this.gl.getProgramParameter(this.p, caps.parallel);
  }

  /** Reads the uniforms; the first use of a program does it. Sampler units are handed out here, once. */
  finish() {
    const gl = this.gl;
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      const log = this.sh
        .map((s, i) => {
          const l = gl.getShaderInfoLog(s);
          if (!l) return '';
          const lines = this.src[i].split('\n');
          const at = /ERROR: \d+:(\d+)/.exec(l);
          const n = at ? +at[1] : 0;
          return `${i ? 'fragment' : 'vertex'}: ${l}\n${lines
            .slice(Math.max(0, n - 4), n + 3)
            .map((t, j) => `${Math.max(1, n - 3) + j}: ${t}`)
            .join('\n')}`;
        })
        .join('\n');
      throw new Error(`program ${this.name}: ${gl.getProgramInfoLog(this.p)}\n${log}`);
    }
    this.src = null;
    this.loc = {};
    this.units = {};
    let unit = 0;
    gl.useProgram(this.p);
    const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(this.p, i);
      const l = gl.getUniformLocation(this.p, u.name);
      if (!l) continue; // a member of a uniform block
      const name = u.name.replace(/\[0\]$/, '');
      this.loc[name] = l;
      if (
        [
          gl.SAMPLER_2D,
          gl.SAMPLER_2D_ARRAY,
          gl.SAMPLER_2D_SHADOW,
          gl.UNSIGNED_INT_SAMPLER_2D,
          gl.SAMPLER_CUBE,
          gl.SAMPLER_3D,
        ].includes(u.type)
      ) {
        this.units[name] = {
          unit,
          target:
            {
              [gl.SAMPLER_2D_ARRAY]: gl.TEXTURE_2D_ARRAY,
              [gl.SAMPLER_CUBE]: gl.TEXTURE_CUBE_MAP,
              [gl.SAMPLER_3D]: gl.TEXTURE_3D,
            }[u.type] || gl.TEXTURE_2D,
        };
        gl.uniform1i(l, unit++);
      }
    }
    const b = gl.getUniformBlockIndex(this.p, 'Frame');
    if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(this.p, b, 0);
  }

  use() {
    if (!this.loc) this.finish();
    this.gl.useProgram(this.p);
    return this;
  }
  tex(name, texture) {
    const u = this.units[name];
    if (!u) return this;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + u.unit);
    gl.bindTexture(u.target, texture && texture.t ? texture.t : texture);
    return this;
  }
  f(name, ...v) {
    const l = this.loc[name];
    if (l) this.gl[`uniform${v.length}f`](l, ...v);
    return this;
  }
  i(name, v) {
    const l = this.loc[name];
    if (l) this.gl.uniform1i(l, v);
    return this;
  }
  m4(name, m) {
    const l = this.loc[name];
    if (l) this.gl.uniformMatrix4fv(l, false, m);
    return this;
  }
  v4(name, arr) {
    const l = this.loc[name];
    if (l) this.gl.uniform4fv(l, arr);
    return this;
  }
}

/** Texture formats by short name: [internal, format, type, linear filtering allowed]. */
function formats(gl, caps) {
  return {
    rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true],
    srgb8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, true],
    r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE, true],
    rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE, true],
    rgb10: [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, true],
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true],
    rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT, true],
    r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT, true],
    r32f: caps.float32 ? [gl.R32F, gl.RED, gl.FLOAT, false] : [gl.R16F, gl.RED, gl.HALF_FLOAT, false],
    rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT, false],
    depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, false],
    depth16: [gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, false],
    r16ui: [gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, false],
    rg16ui: [gl.RG16UI, gl.RG_INTEGER, gl.UNSIGNED_SHORT, false],
  };
}

export class Texture {
  /** @param {{w:number,h:number,layers?:number,format:string,mips?:boolean|number,filter?:'linear'|'nearest',wrap?:'repeat'|'clamp',compare?:boolean,aniso?:number,data?:any}} o */
  constructor(ctx, o) {
    const { gl, caps } = ctx;
    this.ctx = ctx;
    const f = formats(gl, caps)[o.format];
    this.o = o;
    this.w = o.w;
    this.h = o.h;
    this.fmt = f;
    this.target = o.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    this.t = gl.createTexture();
    this.levels = o.mips === true ? 1 + Math.floor(Math.log2(Math.max(o.w, o.h))) : o.mips || 1;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(this.target, this.t);
    if (o.layers) gl.texStorage3D(this.target, this.levels, f[0], o.w, o.h, o.layers);
    else gl.texStorage2D(this.target, this.levels, f[0], o.w, o.h);
    if (o.data) gl.texSubImage2D(this.target, 0, 0, 0, o.w, o.h, f[1], f[2], o.data);
    const lin = o.filter !== 'nearest' && (f[3] || o.compare);
    gl.texParameteri(this.target, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(
      this.target,
      gl.TEXTURE_MIN_FILTER,
      this.levels > 1 ? (lin ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_NEAREST) : lin ? gl.LINEAR : gl.NEAREST,
    );
    const wr = o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(this.target, gl.TEXTURE_WRAP_S, wr);
    gl.texParameteri(this.target, gl.TEXTURE_WRAP_T, wr);
    if (o.compare) {
      gl.texParameteri(this.target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(this.target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    if (o.aniso && caps.aniso) gl.texParameterf(this.target, caps.anisoEnum, Math.min(o.aniso, caps.aniso));
  }
  upload(data, w = this.w, h = this.h, x = 0, y = 0) {
    const gl = this.ctx.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(this.target, this.t);
    gl.texSubImage2D(this.target, 0, x, y, w, h, this.fmt[1], this.fmt[2], data);
  }
  uploadLayer(source, layer) {
    const gl = this.ctx.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(this.target, this.t);
    gl.texSubImage3D(this.target, 0, 0, 0, layer, this.w, this.h, 1, this.fmt[1], this.fmt[2], source);
  }
  mipmap() {
    const gl = this.ctx.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(this.target, this.t);
    gl.generateMipmap(this.target);
  }
  free() {
    this.ctx.gl.deleteTexture(this.t);
  }
}

export class Target {
  /** @param {{color?: any[], depth?: any, layer?: number, level?: number}} o textures of one size */
  constructor(ctx, { color = [], depth = null, layer = 0, level = 0 }) {
    const { gl } = ctx;
    this.gl = gl;
    this.color = color;
    this.depth = depth;
    this.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    const attach = (point, t) => {
      if (t.target === gl.TEXTURE_2D_ARRAY) gl.framebufferTextureLayer(gl.FRAMEBUFFER, point, t.t, level, layer);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, t.t, level);
    };
    this.parts = color.map((_, i) => gl.COLOR_ATTACHMENT0 + i);
    color.forEach((t, i) => attach(this.parts[i], t));
    if (depth) attach(gl.DEPTH_ATTACHMENT, depth);
    gl.drawBuffers(color.length ? this.parts : [gl.NONE]);
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (s !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error(`target incomplete: 0x${s.toString(16)} (${color.map((c) => c.o.format)})`);
    const any = color[0] || depth;
    this.w = Math.max(1, any.w >> level);
    this.h = Math.max(1, any.h >> level);
  }
  bind(vx = 0, vy = 0, vw = this.w, vh = this.h) {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.fb);
    this.gl.viewport(vx, vy, vw, vh);
    return this;
  }
  /** The same for a pass that covers all of it: phones draw in tiles, and need not fetch what was there before. */
  fresh() {
    this.bind();
    this.gl.invalidateFramebuffer(this.gl.FRAMEBUFFER, this.parts);
    return this;
  }
  free() {
    this.gl.deleteFramebuffer(this.fb);
  }
}
