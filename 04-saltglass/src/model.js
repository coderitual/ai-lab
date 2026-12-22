// One thing on a turntable: model.html?m=bike|cars|tool|faces|people on the dev server. A drag turns it, the wheel goes
// nearer; for scripts, __stage.shoot({ yaw, pitch, dist, at, fov, … }) draws one view. Each m has a file NAME.view.js.
import { createContext } from './engine/gl.js';
import { Renderer } from './engine/Renderer.js';
import { Rng } from './engine/rng.js';
import { Mesh, GpuMesh, F_WET } from './engine/mesh.js';
import { frameLook, DEG } from './engine/math.js';
import { T_RECT, T_SPOT } from './engine/lights.js';
import { Materials, M } from './assets/materials.js';
import { loadTypeface } from './assets/typeface.js';
import { ArtBook, drawArt, PLAYLISTS } from './assets/art.js';
import { Sky } from './assets/sky.js';
import { airAt } from './assets/air.js';
import { makeSurfaces, screenTable } from './assets/surfaces.js';
import { roadPaint } from './assets/road.js';

const q = new URLSearchParams(location.search);
const cv = document.getElementById('c');
cv.width = innerWidth;
cv.height = innerHeight;
const ctx = createContext(cv, { keep: true }),
  gl = ctx.gl;
try {
  await loadTypeface();
  const book = new ArtBook(ctx, new Rng(9).fork('art'));
  drawArt(book);
  book.upload();
  const materials = new Materials(ctx, 512);
  while (materials.step());
  const sky = new Sky(ctx);
  const R = new Renderer(ctx, {
    tier: q.get('q') || 'high',
    surfaces: makeSurfaces({ materials, book, screens: screenTable(book, PLAYLISTS), road: roadPaint() }),
    probes: 2,
  });
  R.sky = sky.tex;
  R.resize(cv.width, cv.height);
  const fl = new Mesh();
  fl.use(M.ASPHALT, 1, F_WET).tint('#ffffff').quad([-9, 0, 9], [9, 0, 9], [9, 0, -9], [-9, 0, -9]);
  const fm = new GpuMesh(ctx, fl),
    chunks = [{ mesh: fm, surf: 'std', zones: 1, far: 0, cast: true, box: fm.box }];
  const lib = await import(`./assets/${q.get('m') || 'bike'}.view.js`),
    S = await lib.default({ ctx, book, rng: new Rng(9), M });
  const lights = [
    {
      type: T_RECT,
      pos: [2.6, 3.2, 2.6],
      dir: [-0.55, -0.62, -0.55],
      axis: [0.9, 0, -0.9],
      up: [-0.4, 0.8, -0.4],
      color: [60, 44, 34],
      range: 14,
      zones: 1,
    },
    {
      type: T_RECT,
      pos: [-3.4, 2.2, -1.2],
      dir: [0.86, -0.4, 0.3],
      axis: [0.35, 0, -0.95],
      up: [0.2, 0.9, 0.1],
      color: [14, 30, 38],
      range: 14,
      zones: 1,
    },
    {
      type: T_SPOT,
      pos: [-1.5, 4.0, -3.2],
      dir: [0.35, -0.75, 0.6],
      inner: 0.4,
      outer: 0.7,
      color: [90, 60, 40],
      range: 12,
      shadow: 1,
      zones: 1,
    },
  ];
  window.__stage = {
    R,
    S,
    shoot(o = {}) {
      const hour = sky.set(18.15),
        env = airAt(hour, 18.15);
      env.exposure = o.exposure || 0.9;
      env.skyLight = 3;
      env.fog.density = 0.0005;
      env.wet = o.wet ?? 0.3;
      env.sun.on = 0;
      env.glow = 0.6;
      env.grade.auto = 0;
      const y = (o.yaw || 0) * DEG,
        p = (o.pitch ?? 12) * DEG,
        d = o.dist || 3,
        at = o.at || [0, 0.7, 0];
      const cam = {
        frame: frameLook(
          [at[0] + Math.sin(y) * Math.cos(p) * d, at[1] + Math.sin(p) * d, at[2] + Math.cos(y) * Math.cos(p) * d],
          at,
        ),
        fov: (o.fov || 34) * DEG,
        near: 0.05,
        far: 300,
      };
      const scene = {
        chunks: o.floor === false ? [] : chunks,
        movers: S.movers(o),
        mask: 1,
        probes: [],
        lights: [...lights, ...(S.lights ? S.lights(o) : [])],
      };
      const n = o.frames || 12;
      for (let i = 0; i < n; i++) R.render(scene, cam, env, { time: 4 + i / 60, cut: i === 0 });
      gl.finish();
      return `draws ${R.stats.draws} tris ${Math.round(R.stats.tris)} err ${gl.getError()}`;
    },
  };
  // by hand: a drag turns it, the wheel goes nearer
  const view = { yaw: 35, pitch: 12, dist: 3.4, ...(lib.first || {}) },
    draw = () => window.__stage.shoot({ ...view, frames: 3 });
  addEventListener('pointermove', (e) => {
    if (!e.buttons) return;
    view.yaw -= e.movementX * 0.4;
    view.pitch = Math.min(80, Math.max(-20, view.pitch + e.movementY * 0.3));
    draw();
  });
  addEventListener('wheel', (e) => {
    view.dist *= e.deltaY > 0 ? 1.1 : 0.9;
    draw();
  });
  draw();
  window.__ready = true;
} catch (e) {
  console.log('FAIL', e.message, e.stack);
  window.__fail = true;
}
