// shots.js — deterministic staged screenshots. One job: when the page is
// opened with ?shot=<name>&seed=1, put the game in exactly the scene
// that shot needs, with fixed numbers (no Math.random), render one frame
// and raise window.__shotReady. Real renders of the game's own code.
(function () {
  'use strict';
  const C = window.DUSK;

  // Small seeded RNG so staged scenes are identical every run.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Put a car on the racing line at a lap fraction, at a speed, heading
  // along the track. Returns the car, placed.
  function placeOnLine(car, frac, speed, lateral) {
    const T = window.Track;
    const idx = T.wrap(T.startIdx + Math.round(frac * T.N));
    const p = T.pointAt(idx), t = T.tangentAt(idx);
    car.x = p.x - t.y * (lateral || 0);
    car.y = p.y + t.x * (lateral || 0);
    car.angle = Math.atan2(t.y, t.x);
    car.idx = idx;
    car.prog = T.progress(idx);
    car.speed = speed;
    car.vx = Math.cos(car.angle) * speed;
    car.vy = Math.sin(car.angle) * speed;
    return car;
  }

  // A curved skid-mark trail behind a car: samples along the line it just
  // drove, offset to the rear wheels.
  function skidTrail(game, car, count, stepBack) {
    const T = window.Track;
    const rnd = mulberry32(7);
    for (let k = 1; k <= count; k++) {
      const idx = T.wrap(car.idx - k * stepBack);
      const p = T.pointAt(idx), t = T.tangentAt(idx);
      const nx = -t.y, ny = t.x;
      const wob = Math.sin(k * 0.5) * 6;
      for (const side of [-9, 9]) {
        const x1 = p.x + nx * (side + wob), y1 = p.y + ny * (side + wob);
        const x2 = p.x + nx * (side + wob) - t.x * 5, y2 = p.y + ny * (side + wob) - t.y * 5;
        game.skids.push({ x1, y1, x2, y2, life: 0.9 - (k / count) * 0.4 });
      }
      if (k % 3 === 0) {
        game.parts.push({
          x: p.x + (rnd() - 0.5) * 30, y: p.y + (rnd() - 0.5) * 30,
          size: 8 + rnd() * 8, life: 0.7,
        });
      }
    }
  }

  // Stage one named scene. game is the live game object from main.js.
  function stage(game, name) {
    const T = window.Track;
    const player = game.player;
    game.state = 'racing';
    game.raceTime = 0;
    if (name === 'cover') {
      // Final lap on Ember Hollow, metres from the finish: the player
      // leads a tight pack onto the start straight, the checkered
      // gantry just ahead of the cars, lap counter on 3/3 and speed
      // high — track, car, lap, speed and finish line in one frame.
      window.Tracks.setActive(1);
      player.lap = 2;
      placeOnLine(player, 0.98, 68, -14);
      game.raceTime = 171.2;
      player.bestLap = 58.2;
      const r1 = game.rivals[0], r2 = game.rivals[1];
      placeOnLine(r1, 0.965, 66, 24);
      placeOnLine(r2, 0.955, 64, -40);
      r1.lap = 2; r2.lap = 2;
      game.rivals[2].lap = 2; game.rivals[3].lap = 2;
      placeOnLine(game.rivals[2], 0.94, 65, 30);
      placeOnLine(game.rivals[3], 0.975, 67, -6);
      game.skids.length = 0;
      skidTrail(game, player, 14, 2);
    } else if (name === 'start') {
      // Countdown lights on Sunspire Ring, five cars on the grid.
      window.Tracks.setActive(2);
      game.state = 'countdown';
      game.countdown = 0.4;
      game.countLight = 0;
      game.raceTime = 0;
      game.placeOnGrid();
    } else if (name === 'drift') {
      // Hairpin drift on Ember Hollow: skid marks, dust, speed lines,
      // kerbs in frame.
      window.Tracks.setActive(1);
      player.lap = 0;
      const h = window.Track.hairpins[0];
      const frac = window.Track.progress(h) / window.Track.N;
      placeOnLine(player, frac, 52, -10);
      player.drifting = true;
      player.steerVis = 1;
      game.raceTime = 34.8;
      game.skids.length = 0;
      skidTrail(game, player, 22, 2);
      placeOnLine(game.rivals[0], frac - 0.02, 48, 26);
      placeOnLine(game.rivals[1], frac - 0.05, 50, -34);
    } else if (name === 'standings') {
      // Championship decided on Sunspire Ring: the standings screen
      // after three races, with the cars parked past the gantry.
      window.Tracks.setActive(2);
      game.mode = 'champ';
      game.champ = { raceIndex: 2, points: [26, 20, 18, 16, 12] };
      game.state = 'standings';
      game.raceTime = 182.6;
      player.lap = 2;
      player.bestLap = 52.4;
      placeOnLine(player, 0.02, 0, 0);
      placeOnLine(game.rivals[0], 0.01, 0, 26);
      placeOnLine(game.rivals[1], 0.005, 0, -26);
      placeOnLine(game.rivals[2], 0.0, 0, 14);
      placeOnLine(game.rivals[3], 0.995, 0, -14);
      game.standings = [
        { name: 'You (Coupe)', color: player.color, points: 26, isPlayer: true },
        { name: 'Violet GT', color: '#7a4fd0', points: 20, isPlayer: false },
        { name: 'Green Hatch', color: '#2ecc71', points: 18, isPlayer: false },
        { name: 'Pink Coupe', color: '#e87ab0', points: 16, isPlayer: false },
        { name: 'Grey GT', color: '#8a97a5', points: 12, isPlayer: false },
      ];
    }
    // One render, then the shot is ready. Positions first, so the HUD
    // shows the staged running order instead of the boot default.
    const order = [...game.cars].sort((a, b) =>
      (b.lap * window.Track.N + b.prog) - (a.lap * window.Track.N + a.prog));
    game.position = order.indexOf(game.player) + 1;
    game.renderFrame();
    window.__shotReady = true;
  }

  window.Shots = { stage, mulberry32, placeOnLine };
})();
