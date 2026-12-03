// main.js — game loop and race state. One job: own the state machine
// (menu → countdown → racing → results), advance every car once a
// frame, keep the lap books, and hand a frame to the renderer.
(function () {
  'use strict';
  const C = window.DUSK;
  const T = window.Track;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const game = {
    state: 'menu',           // menu | countdown | racing | results | standings | paused
    prevState: 'menu',
    selectedCar: 0,
    selectedTrack: 0,
    mode: 'single',          // single | champ
    champ: null,             // { raceIndex, points[5] } while a championship runs
    standings: [],
    champLine: '',
    player: null,
    rivals: [],
    cars: [],
    raceTime: 0,
    countLight: 0,
    countdown: 0,
    time: 0,
    position: 5,
    skids: [],
    parts: [],
    results: [],
    carCards: [],
    trackCards: [],
    startButton: { x: 340, y: 560, w: 280, h: 64 },
    champButton: { x: 660, y: 560, w: 280, h: 64 },
    frame: 0,
  };

  // Menu layout, in canvas pixels.
  for (let i = 0; i < 3; i++) {
    game.carCards.push({ x: 190 + i * 320, y: 140, w: 300, h: 240 });
    game.trackCards.push({ x: 190 + i * 320, y: 400, w: 300, h: 130 });
  }

  function newGrid() {
    game.player = window.Car.makeCar(C.cars[game.selectedCar], C.cars[game.selectedCar].color);
    game.rivals = C.aiColors.map((color, i) => {
      const r = window.Opponents.makeRival(color, 0.55 + i * 0.12);
      r.spec = C.cars[i % 3];
      r.color = color;
      r.lane = [-26, 26, -14, 14][i];
      return r;
    });
    game.cars = [game.player, ...game.rivals];
    game.placeOnGrid();
  }

  game.placeOnGrid = function () {
    game.cars.forEach((car, i) => {
      const slot = T.gridSlot(i);
      car.x = slot.x; car.y = slot.y; car.angle = slot.angle;
      car.vx = 0; car.vy = 0; car.speed = 0;
      const near = T.nearest(car.x, car.y, T.startIdx);
      car.idx = near.idx;
      car.prog = T.progress(near.idx);
      car.lap = 0; car.checkpoints = 0;
      car.finished = false; car.finishTime = 0;
      car.bestLap = 0; car.lapStart = 0;
      car.drifting = false;
    });
    game.skids.length = 0;
    game.parts.length = 0;
  };

  function startRace(trackIdx, mode) {
    window.Tracks.setActive(trackIdx);
    game.mode = mode || 'single';
    newGrid();
    game.state = 'countdown';
    game.countdown = 0;
    game.countLight = 0;
    game.raceTime = 0;
    window.Audio.unlock();
    window.Audio.countBeep();
  }

  function startCountdown() {
    startRace(game.selectedTrack, 'single');
  }

  // A championship is three races, one on each circuit in order, with
  // points for 1st..5th adding up across the races.
  function startChampionship() {
    game.champ = { raceIndex: 0, points: [0, 0, 0, 0, 0] };
    startRace(0, 'champ');
  }

  function nextChampRace() {
    game.champ.raceIndex++;
    startRace(game.champ.raceIndex, 'champ');
  }

  // Championship table, best first, as {name, color, points, isPlayer}.
  function champTable() {
    const names = ['You (' + game.player.spec.name + ')', 'Violet GT', 'Green Hatch', 'Pink Coupe', 'Grey GT'];
    const rows = game.cars.map((car, i) => ({
      name: names[i], color: car.color,
      points: game.champ.points[i], isPlayer: car === game.player,
    }));
    rows.sort((a, b) => b.points - a.points);
    return rows;
  }

  function lapProgress(car) {
    return car.lap * T.N + car.prog;
  }

  function updatePositions() {
    const order = [...game.cars].sort((a, b) => lapProgress(b) - lapProgress(a));
    game.position = order.indexOf(game.player) + 1;
  }

  function crossCheckpoints(car, dt) {
    // Checkpoints at 25/50/75% of the lap must all be passed before the
    // start line counts as a lap. They only arm after the first line
    // crossing sets lapStart: the car starts behind the line at frac
    // ~0.99, so without this guard all three marks trip in the first
    // three frames and the opening crossing counts as a lap.
    if (car.lapStart === 0) return;
    const frac = car.prog / T.N;
    const want = car.checkpoints;
    if (want === 0 && frac > 0.25) car.checkpoints = 1;
    else if (want === 1 && frac > 0.5) car.checkpoints = 2;
    else if (want === 2 && frac > 0.75) car.checkpoints = 3;
  }

  function updateLap(car, dt) {
    const near = T.nearest(car.x, car.y, car.idx);
    car.idx = near.idx;
    const prevProg = car.prog;
    car.prog = T.progress(near.idx);
    crossCheckpoints(car, dt);
    // Wrapped past the start line with all checkpoints: a lap.
    if (prevProg > T.N * 0.85 && car.prog < T.N * 0.15 && car.checkpoints >= 3) {
      car.lap++;
      car.checkpoints = 0;
      const lapTime = game.raceTime - car.lapStart;
      if (car.lapStart > 0 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
      car.lapStart = game.raceTime;
      if (car.lap >= C.laps && !car.finished) {
        car.finished = true;
        car.finishTime = game.raceTime;
      }
    }
    // First crossing of the line starts the lap clock.
    if (car.lap === 0 && car.lapStart === 0 && prevProg > T.N * 0.85 && car.prog < T.N * 0.15) {
      car.lapStart = game.raceTime;
    }
  }

  function slipstreamCheck() {
    const p = game.player;
    p.slipstream = false;
    const fx = Math.cos(p.angle), fy = Math.sin(p.angle);
    for (const r of game.rivals) {
      const dx = r.x - p.x, dy = r.y - p.y;
      const along = dx * fx + dy * fy;
      const side = Math.abs(-dx * fy + dy * fx);
      if (along > 8 && along < C.slipstreamRange && side < 26) {
        p.slipstream = true;
        break;
      }
    }
  }

  function spawnSkids(car, dt) {
    if (!car.drifting) return;
    const bx = Math.cos(car.angle), by = Math.sin(car.angle);
    const nx = -by, ny = bx;
    for (const side of [-9, 9]) {
      const rx = car.x - bx * 14 + nx * side, ry = car.y - by * 14 + ny * side;
      game.skids.push({ x1: rx, y1: ry, x2: rx - car.vx * dt * 0.9, y2: ry - car.vy * dt * 0.9, life: 1 });
    }
    if (game.skids.length > 500) game.skids.splice(0, game.skids.length - 500);
    if (Math.random() < 0.5) {
      game.parts.push({
        x: car.x - bx * 16 + (Math.random() - 0.5) * 20,
        y: car.y - by * 16 + (Math.random() - 0.5) * 20,
        size: 6 + Math.random() * 8, life: 1,
      });
    }
  }

  function finishRace() {
    game.state = 'results';
    const order = [...game.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return lapProgress(b) - lapProgress(a);
    });
    game.results = order.map((car) => ({
      name: car === game.player ? 'You (' + car.spec.name + ')' : car.colorName || car.color,
      color: car.color,
      time: car.finished ? window.Hud.fmtTime(car.finishTime) : '+' + Math.round((lapProgress(order[0]) - lapProgress(car)) / 10) + 'u',
      isPlayer: car === game.player,
    }));
    // Rival display names, set once here so the panel reads like a race.
    const names = ['Violet GT', 'Green Hatch', 'Pink Coupe', 'Grey GT'];
    game.results.forEach((r, i) => {
      const car = order[i];
      if (car !== game.player) r.name = names[game.rivals.indexOf(car)] || r.name;
    });
    // Championship: points for this race's finishing order, added to the
    // running totals; the panel shows them and where you stand.
    if (game.mode === 'champ') {
      order.forEach((car, i) => {
        const pts = C.champPoints[i] || 0;
        game.champ.points[game.cars.indexOf(car)] += pts;
        game.results[i].pts = pts;
      });
      const table = champTable();
      const rank = table.findIndex((r) => r.isPlayer) + 1;
      game.champLine = 'P' + rank + ' · ' + table.find((r) => r.isPlayer).points + ' pts';
      if (game.champ.raceIndex >= 2) game.standings = table;
    }
    window.Audio.fanfare();
  }

  function update(dt) {
    game.time += dt;
    if (game.state === 'countdown') {
      game.countdown += dt;
      const light = Math.floor(game.countdown / C.countdownStep);
      if (light !== game.countLight) {
        game.countLight = light;
        if (light < 3) window.Audio.countBeep();
        else { window.Audio.goBeep(); game.state = 'racing'; }
      }
      return;
    }
    if (game.state !== 'racing') return;
    game.raceTime += dt;
    if (game.autopilot) window.__autopilot(dt);
    const keys = window.GameInput.keys;
    const input = {
      up: keys.up ? 1 : 0, down: keys.down ? 1 : 0,
      left: keys.left ? 1 : 0, right: keys.right ? 1 : 0,
    };
    slipstreamCheck();
    window.Car.step(game.player, input, dt);
    for (const r of game.rivals) window.Opponents.step(r, game.player, dt);
    for (const car of game.cars) updateLap(car, dt);
    updatePositions();
    spawnSkids(game.player, dt);
    for (const r of game.rivals) spawnSkids(r, dt);
    // Fade skid marks and dust.
    for (const s of game.skids) s.life -= dt * 0.03;
    game.skids = game.skids.filter((s) => s.life > 0.05);
    for (const p of game.parts) { p.life -= dt * 1.4; p.size += dt * 6; }
    game.parts = game.parts.filter((p) => p.life > 0);
    window.Audio.update(game.player.speed, game.player.spec.topSpeed, game.player.drifting, true);
    if (game.player.finished) finishRace();
  }

  game.renderFrame = function () {
    window.Render.draw(ctx, {
      cars: game.cars, player: game.player,
      skids: game.skids, parts: game.parts, time: game.time,
    });
    const champRace = game.mode === 'champ' ? game.champ.raceIndex + 1 : 0;
    game.champRace = champRace;
    const hudState = { player: game.player, cars: game.cars, position: game.position, raceTime: game.raceTime, champRace };
    if (game.state === 'menu') window.Hud.drawMenu(ctx, game);
    else if (game.state === 'countdown') {
      window.Hud.drawHud(ctx, { player: game.player, cars: game.cars, position: game.position, raceTime: 0, champRace });
      window.Hud.drawCountdown(ctx, game.countLight);
    } else if (game.state === 'racing' || game.state === 'paused') {
      window.Hud.drawHud(ctx, hudState);
      if (game.state === 'paused') window.Hud.drawPaused(ctx);
    } else if (game.state === 'results') {
      window.Hud.drawHud(ctx, hudState);
      window.Hud.drawResults(ctx, game);
    } else if (game.state === 'standings') {
      window.Hud.drawHud(ctx, hudState);
      window.Hud.drawStandings(ctx, game);
    }
  };

  // Menu clicks: car cards, track cards, then START or CHAMPIONSHIP.
  function hit(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  window.GameInput.onClick = (x, y) => {
    window.Audio.unlock();
    if (game.state !== 'menu') return;
    for (let i = 0; i < 3; i++) {
      if (hit(game.carCards[i], x, y)) { game.selectedCar = i; return; }
    }
    for (let i = 0; i < 3; i++) {
      if (hit(game.trackCards[i], x, y)) {
        game.selectedTrack = i;
        window.Tracks.setActive(i);
        newGrid();
        return;
      }
    }
    if (hit(game.startButton, x, y)) startCountdown();
    else if (hit(game.champButton, x, y)) startChampionship();
  };
  window.GameInput.onConfirm = () => {
    if (game.state === 'menu') startCountdown();
    else if (game.state === 'results') {
      if (game.mode === 'champ' && game.champ.raceIndex < 2) nextChampRace();
      else if (game.mode === 'champ') game.state = 'standings';
      else { game.state = 'menu'; newGrid(); }
    } else if (game.state === 'standings') { game.state = 'menu'; newGrid(); }
  };
  window.GameInput.onPause = () => {
    if (game.state === 'racing') { game.prevState = 'racing'; game.state = 'paused'; }
    else if (game.state === 'paused') game.state = game.prevState;
  };
  window.GameInput.onRestart = () => {
    if (game.state === 'racing' || game.state === 'paused' || game.state === 'results' || game.state === 'countdown') {
      if (game.mode === 'champ') startRace(game.champ.raceIndex, 'champ');
      else startCountdown();
    } else if (game.state === 'standings') {
      startChampionship();
    }
  };
  window.GameInput.onMute = () => window.Audio.setMuted(!window.Audio.isMuted());

  // Headless autopilot: holds the throttle and steers the racing line.
  // Used by the local playtest, never by the player.
  window.__autopilot = function (dt) {
    const p = game.player;
    const T2 = window.Track;
    const ahead = T2.wrap(p.idx + Math.round((50 + p.speed) / (T2.totalLen / T2.N)));
    const tp = T2.pointAt(ahead);
    const want = Math.atan2(tp.y - p.y, tp.x - p.x);
    let diff = want - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const keys = window.GameInput.keys;
    keys.up = p.speed < T2.cornerSpeed(ahead, 52) ? true : p.speed < 40;
    keys.down = p.speed > T2.cornerSpeed(ahead, 52) + 8;
    keys.left = diff < -0.06;
    keys.right = diff > 0.06;
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.frame++;
    update(dt);
    game.renderFrame();
    requestAnimationFrame(frame);
  }

  // Boot.
  newGrid();
  game.state = 'menu';
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  // ?track=N opens the menu on that circuit; ?autopilot=1 starts a race
  // and drives it — the local playtest path, and a demo for anyone
  // opening the game hands-off. ?champ=1 runs the full 3-race series.
  const trackParam = params.get('track');
  if (trackParam !== null) {
    game.selectedTrack = parseInt(trackParam, 10) || 0;
    window.Tracks.setActive(game.selectedTrack);
    newGrid();
  }
  game.autopilot = params.get('autopilot') === '1';
  if (shot) {
    window.Shots.stage(game, shot);
  } else {
    if (game.autopilot) {
      if (params.get('champ') === '1') startChampionship();
      else startCountdown();
    }
    requestAnimationFrame(frame);
  }
  window.__game = game;
})();
