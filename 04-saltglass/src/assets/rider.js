// The courier: what they wear, and how they sit on the bike.

import { J, REST } from './figure.js';
import { SPEC } from './bike.js';
import { M } from './materials.js';
import { qAxis, qMul, add, qRot } from '../engine/math.js';
import { hex } from '../engine/mesh.js';

const lin = (c) => hex(c).map((v) => (v / 255) ** 2.2);

/** Turns a figure's dyes and the mark on its back into uniforms. */
export function dyes(cols, mark) {
  const d = new Float32Array(12);
  cols.forEach((c, i) => d.set(lin(c), i * 4));
  return (q) => {
    q.v4('uDye', d);
    if (mark)
      q.f('uMarkBox', ...mark.box)
        .f('uMarkUv', mark.a.u0, mark.a.v0, mark.a.u1, mark.a.v1)
        .f('uMarkP', mark.a.page, mark.side, mark.glow ?? 0.8, 1);
    else q.f('uMarkP', 0, 0, 0, 0);
  };
}

export const RIDER = {
  top: 'jacket',
  head: 'none',
  collar: true,
  strap: true,
  stripes: true,
  pads: true,
  legs: '#00ff00',
  boots: '#2a2622',
  gloves: '#6a4a30',
  tape: '#ffb066',
  tapeGlow: 2.6,
  cloth: M.OILSKIN,
  tune: (book) =>
    dyes(['#2f5f66', '#3a3a40', '#8a2f22'], {
      a: book.a['box.wader'],
      box: [0, 1.285, 0.125, 0.0625],
      side: -1,
      glow: 0.9,
    }),
};

const X = (a) => qAxis([1, 0, 0], a),
  Y = (a) => qAxis([0, 1, 0], a),
  Z = (a) => qAxis([0, 0, 1], a);

/**
 * On the bike. lean: of the bike, radians (+ to its right, the rider hangs into it a little); speed 0..1 crouches;
 * steer turns the grips; foot 0..1 puts the left foot on the ground; look turns the head.
 */
export function poseRide(k, o) {
  const cr = o.speed,
    l = o.lean;
  k.reset();
  const seat = SPEC.seat;
  k.root = [-l * 0.1 + (o.foot || 0) * 0.03, seat[1] - REST[0][1] + 0.115, seat[2] - 0.02 - cr * 0.05];
  const pitch = 0.42 + cr * 0.34,
    bob = Math.sin((o.time || 0) * 1.7) * 0.008;
  k.set(J.HIPS, qMul(Z(-l * 0.1), X(0.1 + cr * 0.12)))
    .set(J.SPINE, qMul(Z(-l * 0.12), X(pitch * 0.55 + bob)))
    .set(J.CHEST, qMul(Z(-l * 0.1), qMul(Y(-o.steer * 0.35), X(pitch * 0.45 + bob))));
  k.set(J.HEAD, qMul(Y((o.look || 0) - l * 0.3), qMul(Z(l * 0.45), X(-pitch * 0.86 - 0.02))));
  k.set(J.TAILL, X(-0.9 + cr * 0.3)).set(J.TAILR, X(-0.9 + cr * 0.3));
  k.solve();
  // hands on the grips, wherever the steering has put them
  const T = SPEC.headTop,
    G = SPEC.gripL,
    ax = [0, Math.cos(SPEC.rake), Math.sin(-SPEC.rake)];
  const st = qAxis(ax, o.steer);
  for (const [sg, a, b, c] of [
    [1, J.SHL, J.ELL, J.HAL],
    [-1, J.SHR, J.ELR, J.HAR],
  ]) {
    const g = add(T, qRot(st, [sg * (G[0] - 0.005) - T[0], G[1] - T[1], G[2] - T[2]]));
    const w = add(g, [sg * 0.004, 0.04, -0.062]);
    k.reach(a, b, c, w, [sg * 0.95, -0.45, -0.25], qMul(Y(-sg * 0.25), qMul(X(-1.25), Z(sg * 0.95))));
  }
  const P = SPEC.pegL,
    f = o.foot || 0;
  k.reach(
    J.HPL,
    J.KNL,
    J.ANL,
    [P[0] + 0.03 + f * 0.17, P[1] + 0.045 - f * 0.315, P[2] - 0.045 + f * 0.02],
    [0.55, 0.45, 1],
    qMul(Y(0.12 + f * 0.2), X(0.12 - f * 0.12)),
  );
  k.reach(J.HPR, J.KNR, J.ANR, [-P[0] - 0.03, P[1] + 0.045, P[2] - 0.045], [-0.55, 0.45, 1], qMul(Y(-0.12), X(0.12)));
  return k;
}
