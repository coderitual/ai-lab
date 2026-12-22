// Puts the state of the game on stage: turns numbers into matrices, bones and lamps for the renderer. Reads the game,
// never changes it.

import { buildBike, bikeParts, SPEC } from '../assets/bike.js';
import { buildFigure, Skeleton, poseWalk } from '../assets/figure.js';
import { buildHead, FACES } from '../assets/faces.js';
import { gateFrame, gateLeaf, BAY } from '../assets/city.js';
import { RIDER, poseRide } from '../assets/rider.js';
import { buildCars } from '../assets/cars.js';
import { buildTool, VIALS, MUZZLE, SIGHT } from '../assets/tool.js';
import { doorLeaf, kilnFrame, PLAN } from '../assets/kilnhouse.js';
import { KIT } from '../assets/kitroom.js';
import { Z } from '../assets/World.js';
import { Mesh, GpuMesh, F_COAT } from '../engine/mesh.js';
import { M } from '../assets/materials.js';
import { LIGHT, colorOf } from '../assets/kit.js';
import {
  frameAt,
  chain,
  rotX,
  rotY,
  rotZ,
  translate,
  scaleM,
  place,
  xf,
  xd,
  norm,
  lerp,
  smooth,
  DEG,
} from '../engine/math.js';
import { T_POINT, T_SPOT } from '../engine/lights.js';

const OUT = Z.CITY | Z.QUAY,
  ALL = 0xffff;

export class Cast {
  constructor(ctx, book, tier) {
    this.ctx = ctx;
    this.movers = [];
    this.lights = [];
    this.book = book;
    const fine = { low: 0.7, medium: 0.85, high: 1 }[tier];
    // the bike and who rides it
    const b = (this.bikeMesh = buildBike(ctx, book));
    this.bike = {};
    for (const n of ['hull', 'fork', 'wheelF', 'wheelR', 'box', 'tail'])
      this.bike[n] = this.mover({
        mesh: b[n],
        surf: 'std',
        zones: OUT,
        radius: 1.6,
        noProbe: true,
        paint: [0, 0, 0, 1],
      });
    const courier = [
      buildFigure(ctx, RIDER, 0.0118 / Math.min(1, fine + 0.1)).mesh,
      buildHead(ctx, FACES.courier, { low: 0.0085, medium: 0.007, high: 0.0058 }[tier]).mesh,
    ]; // body, head: on the same bones
    this.rider = courier.map((mesh) =>
      this.mover({ mesh, surf: 'skin', zones: OUT, radius: 1.8, noProbe: true, tune: RIDER.tune(book) }),
    );
    this.rk = new Skeleton();
    this.head = this.lamp({
      type: T_SPOT,
      pos: [0, 0, 0],
      dir: [0, 0, 1],
      inner: 0.16,
      outer: 0.52,
      color: [900, 720, 480],
      range: 60,
      halo: 0.45,
      size: 0.09,
      zones: OUT,
    });
    this.back = this.lamp({
      type: T_POINT,
      pos: [0, 0, 0],
      color: [4, 0.6, 0.3],
      range: 6.5,
      halo: 1.6,
      size: 0.35,
      zones: OUT,
    });
    // traffic
    this.carMesh = buildCars(ctx, book, fine);
    this.cars = [];
    // the tool in the courier's hands
    const T = (this.toolMesh = buildTool(ctx, book, { low: 0.0056, medium: 0.0048, high: 0.0042 }[tier])),
      hold = (mesh, o = {}) =>
        this.mover({
          mesh,
          surf: 'std',
          zones: ALL & ~Z.KIT,
          radius: 1.2,
          noProbe: true,
          cast: false,
          hidden: true,
          paint: [0, 0, 0, 1],
          ...o,
        });
    this.tool = {
      body: hold(T.body),
      right: hold(T.right),
      left: hold(T.left),
      vials: VIALS.map(() => hold(T.vial)),
    };
    this.flash = this.lamp({
      type: T_POINT,
      pos: [0, 0, 0],
      color: [30, 90, 74],
      range: 9,
      halo: 0.6,
      size: 0.1,
      zones: ALL & ~Z.KIT,
      off: true,
    });
    this.glow = this.lamp({
      type: T_POINT,
      pos: [0, 0, 0],
      color: [0.006, 0.024, 0.019],
      range: 0.9,
      halo: 0,
      size: 0.05,
      zones: ALL & ~Z.KIT,
      off: true,
    });
    // the door of 14·06
    this.door = this.mover({
      mesh: doorLeaf(ctx, book),
      surf: 'std',
      zones: Z.KILN | Z.CABIN,
      radius: 1.6,
      cy: 1.1,
      noProbe: true,
      paint: [0, 0, 0, 1],
    });
    // the leaf of Tide Gate 4
    this.leaf = this.mover({
      mesh: gateLeaf(ctx, book),
      surf: 'std',
      zones: Z.CITY,
      radius: 12,
      cy: 4,
      noProbe: true,
      paint: [0, 0, 0, 1],
      far: 520,
    });
    // what hangs in the dry dock
    this.glass = {};
    for (const k of ['sea', 'coral', 'apricot', 'violet', 'lime', 'ice']) this.glass[k] = glassFloat(ctx, k);
    this.plateMesh = plate(ctx, book);
    this.line = string(ctx);
    this.targets = [];
    for (let i = 0; i < 7; i++)
      this.targets.push({
        ball: this.mover({
          mesh: this.glass.sea,
          surf: 'std',
          zones: Z.DOCK,
          radius: 0.4,
          noProbe: true,
          paint: [0, 0, 0, 1],
          hidden: true,
        }),
        plate: this.mover({
          mesh: this.plateMesh,
          surf: 'std',
          zones: Z.DOCK,
          radius: 0.5,
          noProbe: true,
          paint: [0, 0, 0, 1],
          hidden: true,
        }),
        line: this.mover({
          mesh: this.line,
          surf: 'std',
          zones: Z.DOCK,
          radius: 4,
          noProbe: true,
          cast: false,
          paint: [0, 0, 0, 1],
          hidden: true,
        }),
        lamp: this.lamp({
          type: T_POINT,
          pos: [0, 0, 0],
          color: [1, 1, 1],
          range: 5.5,
          halo: 0.7,
          size: 0.2,
          zones: Z.DOCK,
          off: true,
        }),
      });
    // the turntable of the Kit screen
    const show = (mesh, o = {}) =>
      this.mover({
        mesh,
        surf: 'std',
        zones: Z.KIT,
        radius: 1.8,
        noProbe: true,
        hidden: true,
        paint: [0, 0, 0, 1],
        ...o,
      });
    this.kit = {
      coat: courier.map((mesh) => show(mesh, { surf: 'skin', tune: RIDER.tune(book), cy: 0.9 })),
      bike: ['hull', 'fork', 'wheelF', 'wheelR', 'box', 'tail'].map((n) => show(b[n])),
      tool: [show(T.body), ...VIALS.map(() => show(T.vial))],
      box: [show(b.box)],
      vials: VIALS.map(() => show(T.vial)),
    };
    this.kk = new Skeleton();
  }

  /** The tool before the camera. cam: from Eyes.camera(); g: the game's tool; e: how it is carried just now. */
  setTool(cam, g, e) {
    const on = g.up > 0.02 && !e.hide,
      T = this.tool,
      all = [T.body, T.right, T.left, ...T.vials];
    for (const m of all) {
      if (!on) m.fresh = true;
      m.hidden = !on;
    }
    this.flash.off = !on || g.flash <= 0;
    this.glow.off = !on;
    if (!on) return;
    const aim = smooth(0, 1, g.aim),
      L = g.load,
      hang = smooth(0, 1, g.up);
    // wider lenses would stretch it: it is drawn as if through one of 50 degrees
    const k = lerp(Math.tan(cam.fov / 2) / Math.tan(25 * DEG), Math.tan(cam.fov / 2) / Math.tan(21 * DEG), aim);
    const bob = Math.sin(e.bob * 0.5) * 0.01 * e.amp * (1 - aim * 0.8),
      dip = Math.abs(Math.cos(e.bob * 0.5)) * 0.009 * e.amp * (1 - aim * 0.8),
      br = Math.sin(e.time * 1.5) * 0.0015;
    const l = L > 0 ? Math.sin(Math.min(1, L * 1.02) * Math.PI) : 0;
    const x = lerp(-0.112, 0, aim) + bob - e.sway * 0.35,
      y =
        lerp(-0.196, -SIGHT[1] + 0.0165, aim) -
        dip +
        br -
        (1 - hang) * 0.24 -
        l * 0.075 -
        e.run * 0.05 -
        e.tuck * 0.06,
      z = lerp(0.5, 0.4, aim) - g.kick * 0.04 - e.tuck * 0.16;
    const m = chain(
      frameAt(cam.eye, cam.dir, cam.up || [0, 1, 0]),
      scaleM(k, k, 1),
      translate(x, y, z),
      rotY(lerp(-0.045, 0, aim) - e.sway * 0.8 + e.run * 0.35),
      rotX(-g.kick * 0.075 + (1 - hang) * 0.7 - l * 0.55 + e.run * 0.35 + e.tuck * -0.9),
      rotZ(l * 0.55 + e.sway * 0.9),
    );
    for (const q of [T.body, T.right, T.left]) this.put(q, m);
    VIALS.forEach((v, i) => {
      // three glasses hold the charges between them
      const full = Math.max(0, Math.min(1, (g.charges / e.max) * 3 - (2 - i))),
        q = T.vials[i];
      q.paint[3] = L > 0 && L < 0.75 ? 0.02 + Math.max(0, L - 0.5) * 3 : 0.03 + full * 1.0 + g.flash * 0.6;
      this.put(q, chain(m, translate(...v)));
    });
    this.muzzle = xf(m, MUZZLE);
    this.flash.pos = xf(m, [MUZZLE[0], MUZZLE[1], MUZZLE[2] + 0.12]);
    this.flash.color = [26 * g.flash, 90 * g.flash, 72 * g.flash];
    this.glow.pos = xf(m, [0, 0.16, 0.02]);
  }
  setDoor(ring, k) {
    const K = this.kf || (this.kf = kilnFrame(ring)),
      a = PLAN.door + k * 0.126,
      p = K.to(11.125, a, 0),
      f = K.yaw + a + Math.PI;
    this.put(this.door, frameAt(p, [Math.sin(f), 0, Math.cos(f)]));
  }
  /** k: 0 hung up over the road, 1 come down as far as it does. */
  setGate(ring, k) {
    const G = this.gf || (this.gf = gateFrame(ring));
    this.put(
      this.leaf,
      chain(place(...G.p, G.yaw), translate((BAY.x0 + BAY.x1) / 2, lerp(BAY.open, BAY.shut, k), BAY.z - 1.8)),
    );
  }
  setRange(R, F, time) {
    this.targets.forEach((q, i) => {
      const t = R.targets[i],
        on = !!t && t.gone < 0.02,
        plate = on && t.kind === 'plate',
        still = !!t && t.gone < 1.2;
      q.ball.hidden = !on || plate;
      q.lamp.off = !on || plate;
      q.plate.hidden = !(t && t.kind === 'plate' && still);
      q.line.hidden = !still;
      if (!t || !still) {
        q.ball.fresh = q.plate.fresh = q.line.fresh = true;
        return;
      }
      if (t.seen !== R.wave + t.x0 + t.z) {
        t.seen = R.wave + t.x0 + t.z;
        q.ball.fresh = q.plate.fresh = q.line.fresh = true;
      }
      const sw = Math.sin(t.a * 1.3) * t.sway,
        up = (1 - t.drop) * 2.6 + (t.dead ? t.gone * t.gone * 3 : 0),
        y = t.y + up,
        top = 3.56;
      const c = F.to(t.x + sw, y, t.z),
        face = F.yaw + Math.PI;
      const m = frameAt(c, [Math.sin(face), 0, Math.cos(face)]);
      q.ball.mesh = this.glass[t.col];
      this.put(q.ball, m);
      this.put(q.plate, chain(m, rotY(t.turn)));
      const h = Math.max(0.05, top - y - t.r),
        hung = F.to(t.x, top, t.z),
        low = F.to(t.x + sw, y + t.r, t.z),
        d = [low[0] - hung[0], low[1] - hung[1], low[2] - hung[2]];
      this.put(
        q.line,
        chain(
          frameAt(hung, [Math.sin(face), 0, Math.cos(face)]),
          rotZ(Math.atan2(sw, h)),
          scaleM(1, Math.hypot(...d), 1),
        ),
      );
      const k = LIGHT[t.col],
        s = 2.4 + Math.sin(time * 2 + t.z) * 0.2;
      q.lamp.pos = c;
      q.lamp.color = [k[0] * s, k[1] * s, k[2] * s];
    });
  }
  /** One thing on the turntable. */
  setKit(what, turn, time, charges = 1) {
    for (const k in this.kit)
      for (const m of this.kit[k]) {
        m.hidden = k !== what;
        if (m.hidden) m.fresh = true;
      }
    if (!what) return;
    const at = (y, s = 1) => chain(translate(KIT[0], KIT[1] + y, KIT[2]), rotY(turn), scaleM(s, s, s));
    if (what === 'coat') {
      const was = this.kk.was;
      poseWalk(this.kk, 0, 0, {
        time,
        seed: 2,
        stance: 0.06,
        wide: 0.05,
        handL: [0.3, 0.95, 0.16],
        handR: [-0.27, 0.9, 0.06],
        nod: 0.05,
      });
      const b = this.kk.bones();
      for (const q of this.kit.coat) {
        q.bones0 = was;
        q.bones = b;
        this.put(q, at(0));
      }
    } else if (what === 'bike') {
      const p = bikeParts(at(0), 0.32, 0, 0, [0, 0]);
      this.kit.bike.forEach((q, i) => this.put(q, p[['hull', 'fork', 'wheelF', 'wheelR', 'box', 'tail'][i]]));
    } else if (what === 'tool') {
      const m = chain(at(1.12 + Math.sin(time * 0.9) * 0.02, 3.4), rotX(-0.1), translate(0, -0.05, -0.08));
      this.put(this.kit.tool[0], m);
      VIALS.forEach((v, i) => {
        this.kit.tool[i + 1].paint[3] = 0.05 + Math.max(0, Math.min(1, charges * 3 - (2 - i)));
        this.put(this.kit.tool[i + 1], chain(m, translate(...v)));
      });
    } else if (what === 'box')
      this.put(this.kit.box[0], chain(at(1.0 + Math.sin(time * 0.9) * 0.02, 1.5), translate(0, -1.045, 0.8)));
    else
      this.kit.vials.forEach((q, i) =>
        this.put(
          q,
          chain(
            at(1.05 + Math.sin(time * 0.9 + i) * 0.03, 16),
            translate((i - 1) * 0.022, 0, 0),
            rotX(Math.PI / 2 - 0.25),
          ),
        ),
      );
  }
  mover(o) {
    const m = { model: new Float32Array(16), prev: new Float32Array(16), fresh: true, hidden: false, ...o };
    if (o.paint && !o.tune) m.tune = (q) => q.f('uPaint', ...m.paint);
    m.model[0] = m.model[5] = m.model[10] = m.model[15] = 1;
    this.movers.push(m);
    return m;
  }
  lamp(l) {
    l.zones = l.zones || OUT;
    this.lights.push(l);
    return l;
  }
  /** Moves a mover, remembering where it was for the motion blur. */
  put(m, mat) {
    if (m.fresh) {
      m.prev.set(mat);
      m.fresh = false;
    } else m.prev.set(m.model);
    m.model.set(mat);
  }
  /** After a cut nothing has moved. */
  cut() {
    for (const m of this.movers) m.fresh = true;
    this.rk.fresh = true;
  }

  setBike(b, time, o = {}) {
    const f = [Math.sin(b.h), b.g, -Math.cos(b.h)];
    // leans about the line the tyres run on
    const m = chain(frameAt(b.p, f), rotZ(b.lean), rotX(b.pitch)),
      dip = Math.min(0.03, Math.abs(b.accel) * 0.002);
    const p = bikeParts(m, -b.steer, b.spinF, b.spinR, [b.accel < 0 ? dip : 0, b.accel > 0 ? dip : 0]);
    for (const n in this.bike) {
      this.put(this.bike[n], p[n]);
      this.bike[n].hidden = !!o.hidden;
    }
    this.bike.tail.paint[3] = b.braking ? 2.6 : 1;
    const alone = !!o.hidden || !!o.alone;
    for (const q of this.rider) q.hidden = alone;
    if (!alone) {
      const was = this.rk.was;
      poseRide(this.rk, {
        lean: b.lean,
        speed: Math.min(1, b.v / 45),
        steer: -b.steer,
        foot: b.foot,
        look: o.look || 0,
        time,
      });
      const bones = this.rk.bones();
      for (const q of this.rider) {
        q.bones0 = was;
        q.bones = bones;
        this.put(q, m);
      }
    }
    this.head.off = this.back.off = !!o.hidden || !!o.dark;
    this.head.pos = xf(m, [SPEC.lamp[0], SPEC.lamp[1], SPEC.lamp[2] + 0.12]);
    this.head.dir = norm(xd(m, [0, -0.1, 1]));
    this.back.pos = xf(m, [SPEC.tail[0], SPEC.tail[1] - 0.1, SPEC.tail[2] - 0.62]);
    this.back.color = b.braking ? [15, 2, 0.9] : [4.2, 0.6, 0.28];
    return m;
  }

  setTraffic(tr, hide) {
    while (this.cars.length < tr.cars.length) {
      const c = tr.cars[this.cars.length],
        M = this.carMesh[c.kind],
        pa = [...c.paint, 1],
        both = { surf: 'std', zones: OUT, radius: c.L * 0.62, cy: 0.8, noProbe: true, paint: pa, lod: 1 };
      this.cars.push({
        near: this.mover({ ...both, mesh: M.near, far: 52 }),
        far: this.mover({ ...both, mesh: M.far, min: 52, far: 460, lod: 2, cast: false }),
        M,
        lampR: this.lamp({ type: T_POINT, pos: [0, 0, 0], color: [7, 1, 0.45], range: 7, halo: 1.3, size: 0.35 }),
        lampF: this.lamp({
          type: T_SPOT,
          pos: [0, 0, 0],
          dir: [0, 0, 1],
          inner: 0.2,
          outer: 0.6,
          color: [420, 350, 250],
          range: 34,
          halo: c.dir < 0 ? 0.9 : 0.4,
          size: 0.12,
        }),
      });
    }
    tr.cars.forEach((c, i) => {
      const q = this.cars[i],
        e = tr.under(c, T),
        h = e.h + (c.dir < 0 ? Math.PI : 0) + c.slip * 0.9,
        p = tr.where(c);
      const m = chain(
        frameAt(p, [Math.sin(h), e.g * c.dir, -Math.cos(h)]),
        rotZ(-e.bank * c.dir),
        rotX(c.brake * 0.012),
      );
      // a car taken out of sight and dealt in again elsewhere has not streaked across the picture
      const was = q.near.model,
        jump = Math.hypot(was[12] - m[12], was[14] - m[14]) > 12;
      for (const k of [q.near, q.far]) {
        k.hidden = c.off || !!hide;
        if (jump) k.fresh = true;
        this.put(k, m);
      }
      q.near.paint[3] = 1; // its lamps; braking shows in the light behind it
      q.lampR.off = q.lampF.off = c.off || !!hide;
      q.lampR.pos = xf(m, [0, q.M.rear[1], q.M.rear[2] - 0.45]);
      const br = 1 + c.brake * 2.2;
      q.lampR.color = [7 * br, 1.0 * br, 0.45 * br];
      q.lampF.pos = xf(m, [0, q.M.front[0][1], q.M.front[0][2]]);
      q.lampF.dir = norm(xd(m, [0, -0.09, 1]));
    });
  }
}
const T = {};

/** A net float to shoot at: glass in a mesh of cord. */
function glassFloat(ctx, col) {
  const m = new Mesh(2048, 6144),
    R = 0.205;
  m.use(M.PLAIN, 0.1, F_COAT).tint(colorOf(col), 1.5).sphere([0, 0, 0], R, 22, 14);
  m.use(M.CLOTH).tint('#c8b48a');
  for (let k = 0; k < 4; k++)
    m.at(rotY((k / 4) * Math.PI), (g) =>
      g.tube(
        [...Array(26)].map((_, i) => [
          Math.cos((i / 26) * 6.2832) * R * 1.02,
          Math.sin((i / 26) * 6.2832) * R * 1.02,
          0,
        ]),
        0.0055,
        5,
        { closed: true },
      ),
    );
  for (const y of [-0.45, 0, 0.45]) {
    const r = Math.sqrt(1 - y * y) * R * 1.02;
    m.tube(
      [...Array(26)].map((_, i) => [Math.cos((i / 26) * 6.2832) * r, y * R * 1.02, Math.sin((i / 26) * 6.2832) * r]),
      0.0055,
      5,
      { closed: true },
    );
  }
  m.use(M.STEEL)
    .tint('#b89a5c')
    .cyl([0, R * 0.98, 0], [0, R * 1.2, 0], 0.02, 0.014, 8);
  return new GpuMesh(ctx, m);
}
/** A painted steel plate that rings and spins. */
function plate(ctx, book) {
  const m = new Mesh(1024, 3072),
    R = 0.27,
    a = book.a.tgt;
  m.at(rotX(Math.PI / 2), (g) => {
    g.use(M.STEEL, 1.1)
      .tint('#8a8478')
      .lathe(
        [
          [0.001, -0.012],
          [R, -0.012],
          [R + 0.006, 0],
          [R, 0.012],
          [0.001, 0.012],
        ],
        { seg: 30, crease: 0.6 },
      );
  });
  if (a)
    for (const s of [1, -1])
      m.at(chain(rotY(s > 0 ? 0 : Math.PI), translate(0, 0, 0.0135)), (g) => {
        const was = g.mat;
        g.mat = { layer: 64 + a.page, rough: 0.9, flags: 0, uv: 1 };
        const h = R * 0.96;
        g.tint('#ffffff').quad([-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0], {
          uv: [
            [a.u0, a.v0],
            [a.u1, a.v0],
            [a.u1, a.v1],
            [a.u0, a.v1],
          ],
        });
        g.mat = was;
      });
  m.use(M.STEEL)
    .tint('#b89a5c')
    .cyl([0, R * 0.98, 0], [0, R * 1.12, 0], 0.016, 0.012, 8);
  return new GpuMesh(ctx, m);
}
/** A line one metre long, hanging down from the origin. */
function string(ctx) {
  const m = new Mesh(64, 192);
  m.use(M.CLOTH).tint('#8a8070').cyl([0, -1, 0], [0, 0, 0], 0.006, 0.006, 5, 0);
  return new GpuMesh(ctx, m);
}
