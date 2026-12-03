// track.js — three circuits, one active at a time. One job: the closed
// loop the cars race on, sampled once per track, plus every question the
// game asks about it: where is the road here, how sharp is the next
// corner, where is the start line, where do the kerbs and the bridge go.
//
// The three circuits play differently on purpose:
//   Duskline Coast — a two-lobe cloverleaf with a crossover bridge,
//     beach on one side, cliffs on the other, two hairpins.
//   Ember Hollow — a tight technical forest loop: short straights, a
//     rhythm of slow corners, autumn trees crowding the road.
//   Sunspire Ring — a fast open desert ring: long straights and big
//     sweeping corners where top speed decides the race.
// window.Track always holds the active circuit. Every other file reads
// it at call time, so switching tracks only swaps what is inside it.
(function () {
  'use strict';
  const C = window.DUSK;

  // Control points, world units, y down. Each list is a closed loop the
  // Catmull-Rom spline threads through; Ember Hollow and Sunspire Ring
  // never cross themselves, Duskline crosses once, at the origin, where
  // the upper branch runs over the lower one on a bridge.
  const TRACK_DEFS = [
    {
      name: 'Duskline Coast',
      short: 'DUSKLINE',
      blurb: 'Coastal cloverleaf · bridge crossover',
      scenery: 'coast',
      hasBridge: true,
      control: [
        [0, 0], [350, -280], [760, -240], [920, 40], [660, 320], [300, 240],
        [-300, -240], [-660, -320], [-920, -40], [-760, 240], [-350, 280],
      ],
      theme: {
        grass: '#3d6b35', patch: '#467a3c', road: '#3a3f4a', edge: '#e8e6df',
        dash: '#ffd94a', sand: '#d9c48a', sandEdge: '#c9b478',
      },
      startNear: [550, -260],
    },
    {
      name: 'Ember Hollow',
      short: 'EMBER',
      blurb: 'Tight forest loop · brake late, carry speed',
      scenery: 'forest',
      hasBridge: false,
      control: [
        [0, -380], [300, -360], [480, -180], [420, 60], [560, 220],
        [360, 380], [120, 300], [-80, 420], [-340, 340], [-480, 140],
        [-360, -60], [-480, -260], [-220, -380],
      ],
      theme: {
        grass: '#2e5230', patch: '#38592f', road: '#33363e', edge: '#e8e6df',
        dash: '#ffd94a', sand: '#8a5a2e', sandEdge: '#6f4522',
      },
      startNear: [150, -370],
    },
    {
      name: 'Sunspire Ring',
      short: 'SUNSPIRE',
      blurb: 'Fast desert ring · long straights, big sweepers',
      scenery: 'desert',
      hasBridge: false,
      control: [
        [0, -300], [500, -320], [880, -140], [900, 180], [620, 360],
        [200, 380], [-300, 360], [-700, 300], [-880, 80], [-820, -220],
        [-420, -340],
      ],
      theme: {
        grass: '#c8a86a', patch: '#d4b478', road: '#43464f', edge: '#f5f2ea',
        dash: '#ffd94a', sand: '#b98d4f', sandEdge: '#a37c42',
      },
      startNear: [250, -310],
    },
  ];

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  // Build one circuit object from a definition. The object is
  // self-contained: its methods close over its own sampled arrays.
  function buildTrack(def) {
    const CONTROL = def.control;
    const N = C.sampleCount;
    const pts = [];      // {x, y} centerline samples
    const tang = [];     // unit tangent per sample
    const curv = [];     // signed curvature per sample (rad per unit)
    const cumLen = [];   // arc length to each sample
    let totalLen = 0;

    (function build() {
      const m = CONTROL.length;
      for (let j = 0; j < m; j++) {
        const p0 = CONTROL[(j - 1 + m) % m], p1 = CONTROL[j],
              p2 = CONTROL[(j + 1) % m], p3 = CONTROL[(j + 2) % m];
        const per = N / m;
        for (let k = 0; k < per; k++) {
          const t = k / per;
          pts.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t),
                     y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
        }
      }
      for (let i = 0; i < N; i++) {
        const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        tang.push({ x: dx / len, y: dy / len });
      }
      for (let i = 0; i < N; i++) {
        const a = tang[(i - 1 + N) % N], b = tang[(i + 1) % N];
        const cross = a.x * b.y - a.y * b.x;
        const seg = Math.hypot(pts[(i + 1) % N].x - pts[i].x, pts[(i + 1) % N].y - pts[i].y) || 1;
        curv.push(cross / seg);
      }
      for (let i = 0; i < N; i++) {
        if (i > 0) totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        cumLen.push(totalLen);
      }
      totalLen += Math.hypot(pts[0].x - pts[N - 1].x, pts[0].y - pts[N - 1].y);
    })();

    function wrap(i) { return ((i % N) + N) % N; }

    // Start line: the sample nearest the middle of the top straight.
    let startIdx = 0, best = Infinity;
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(pts[i].x - def.startNear[0], pts[i].y - def.startNear[1]);
      if (d < best) { best = d; startIdx = i; }
    }
    // Crossover: the sample nearest the origin that is not the start of
    // the loop (only Duskline has one; the others keep 0 and never draw it).
    let crossIdx = 0; best = Infinity;
    if (def.hasBridge) {
      for (let i = 0; i < N; i++) {
        if (Math.abs(wrap(i - 0)) < 20) continue;
        const d = Math.hypot(pts[i].x, pts[i].y);
        if (d < best) { best = d; crossIdx = i; }
      }
    }
    // Hairpins: the two sharpest corners, far apart on the loop.
    const hairpins = (function () {
      const scored = [];
      for (let i = 0; i < N; i++) scored.push({ i, c: Math.abs(curv[i]) });
      scored.sort((a, b) => b.c - a.c);
      const first = scored[0].i;
      let second = scored[0].i;
      for (const s of scored) {
        const d = Math.min(Math.abs(s.i - first), N - Math.abs(s.i - first));
        if (d > 120) { second = s.i; break; }
      }
      return [first, second].sort((a, b) => a - b);
    })();

    // Nearest centerline sample to (x, y), searching a window around a
    // previous index so a crossing branch never steals the answer.
    function nearest(x, y, lastIdx) {
      let bi = lastIdx, bd = Infinity;
      for (let k = -48; k <= 48; k++) {
        const i = wrap(lastIdx + k);
        const dx = pts[i].x - x, dy = pts[i].y - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; bi = i; }
      }
      return { idx: bi, dist: Math.sqrt(bd) };
    }

    // Progress along the lap from the start line, in samples (0..N).
    function progress(idx) { return wrap(idx - startIdx); }

    // Max cornering speed at a sample, from curvature and a lateral-g cap.
    function cornerSpeed(idx, latG) {
      const c = Math.abs(curv[wrap(idx)]);
      if (c < 1e-5) return Infinity;
      return Math.min(90, Math.sqrt(latG / c));
    }

    return {
      name: def.name, short: def.short, blurb: def.blurb,
      scenery: def.scenery, hasBridge: def.hasBridge, theme: def.theme,
      N, pts, tang, curv, totalLen, startIdx, crossIdx, hairpins,
      wrap, nearest, progress, cornerSpeed,
      pointAt: (i) => pts[wrap(i)],
      tangentAt: (i) => tang[wrap(i)],
      // Grid slots behind the start line: two rows, staggered.
      gridSlot: (slot) => {
        const row = Math.floor(slot / 2), col = slot % 2;
        const back = 55 + row * 62;
        const side = (col === 0 ? -1 : 1) * 30;
        const p = pts[startIdx];
        const t = tang[startIdx];
        return {
          x: p.x - t.x * back - t.y * side,
          y: p.y - t.y * back + t.x * side,
          angle: Math.atan2(t.y, t.x),
        };
      },
    };
  }

  // The active circuit object: built once, then refilled in place when
  // the track changes, so every file holding window.Track keeps working.
  const built = TRACK_DEFS.map(buildTrack);
  const active = built[0];

  function setActive(index) {
    const next = built[((index % built.length) + built.length) % built.length];
    if (next === active) { Tracks.activeIndex = built.indexOf(next); return active; }
    for (const k in active) delete active[k];
    for (const k in next) active[k] = next[k];
    Tracks.activeIndex = built.indexOf(next);
    return active;
  }

  const Tracks = {
    list: TRACK_DEFS.map((d, i) => ({ index: i, name: d.name, short: d.short, blurb: d.blurb, scenery: d.scenery })),
    activeIndex: 0,
    setActive,
    count: built.length,
    // Centerline points of any circuit, for the menu's mini track shapes.
    shape: (i) => built[((i % built.length) + built.length) % built.length].pts,
  };

  window.Track = active;
  window.Tracks = Tracks;
})();
