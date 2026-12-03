// render.js — canvas drawing. One job: turn the race state into a frame
// that reads as a racing game at thumbnail size — road, cars, kerbs,
// gantry, skid marks, dust, speed lines — with the HUD drawn by hud.js.
(function () {
  'use strict';
  const C = window.DUSK;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // The whole circuit as one path, for stroking road and edges.
  function roadPath(ctx) {
    const T = window.Track;
    ctx.beginPath();
    ctx.moveTo(T.pts[0].x, T.pts[0].y);
    for (let i = 1; i < T.N; i++) ctx.lineTo(T.pts[i].x, T.pts[i].y);
    ctx.closePath();
  }

  function drawScenery(ctx) {
    const T = window.Track;
    const th = T.theme;
    if (T.scenery === 'forest') {
      // Ember Hollow: deep forest floor, autumn trees crowding the road.
      ctx.fillStyle = th.grass;
      ctx.fillRect(-1600, -900, 3400, 1900);
      ctx.fillStyle = th.patch;
      for (let i = 0; i < 26; i++) {
        const x = -1500 + ((i * 613) % 3000), y = -850 + ((i * 397) % 1700);
        ctx.beginPath();
        ctx.ellipse(x, y, 260 + (i % 5) * 60, 130 + (i % 3) * 50, (i % 7) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Trees: deterministic clusters, drawn under the road so the ones
      // on the tarmac never show.
      const leaf = ['#c96a1e', '#d98a26', '#a83c1e', '#7a9a2e'];
      for (let i = 0; i < 110; i++) {
        const x = -1500 + ((i * 271) % 3000), y = -850 + ((i * 499) % 1700);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(x - 2, y - 2, 5, 5);
        ctx.fillStyle = leaf[i % 4];
        ctx.beginPath();
        ctx.arc(x, y - 8, 13 + (i % 4) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (T.scenery === 'desert') {
      // Sunspire Ring: open sand, dune swells, scattered rocks.
      ctx.fillStyle = th.grass;
      ctx.fillRect(-1600, -900, 3400, 1900);
      ctx.fillStyle = th.patch;
      for (let i = 0; i < 22; i++) {
        const x = -1500 + ((i * 613) % 3000), y = -850 + ((i * 397) % 1700);
        ctx.beginPath();
        ctx.ellipse(x, y, 300 + (i % 5) * 70, 110 + (i % 3) * 40, (i % 7) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = th.sand;
      for (let i = 0; i < 40; i++) {
        const x = -1500 + ((i * 337) % 3000), y = -850 + ((i * 211) % 1700);
        ctx.beginPath();
        ctx.arc(x, y, 4 + (i % 5) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    // Duskline Coast: grass, beach south, cliffs north, sea below.
    ctx.fillStyle = th.grass;
    ctx.fillRect(-1600, -900, 3400, 1900);
    // Mown patches, so the grass is not a flat sheet.
    ctx.fillStyle = th.patch;
    for (let i = 0; i < 26; i++) {
      const x = -1500 + ((i * 613) % 3000), y = -850 + ((i * 397) % 1700);
      ctx.beginPath();
      ctx.ellipse(x, y, 260 + (i % 5) * 60, 130 + (i % 3) * 50, (i % 7) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Beach sand along the south edge, cliffs along the north.
    ctx.fillStyle = th.sand;
    ctx.fillRect(-1600, 560, 3400, 340);
    ctx.fillStyle = th.sandEdge;
    ctx.fillRect(-1600, 560, 3400, 10);
    ctx.fillStyle = '#6f6a63';
    ctx.fillRect(-1600, -900, 3400, 130);
    ctx.fillStyle = '#7d7870';
    for (let i = 0; i < 14; i++) {
      const x = -1500 + i * 230;
      ctx.beginPath();
      ctx.moveTo(x, -770); ctx.lineTo(x + 90, -900); ctx.lineTo(x + 190, -770);
      ctx.closePath(); ctx.fill();
    }
    // Sea shimmer below the beach.
    ctx.fillStyle = '#2e6f8e';
    ctx.fillRect(-1600, 700, 3400, 200);
    ctx.fillStyle = '#3a86a8';
    for (let i = 0; i < 10; i++) ctx.fillRect(-1500 + i * 320, 730 + (i % 3) * 40, 180, 5);
  }

  function drawKerbs(ctx) {
    const T = window.Track;
    for (const h of T.hairpins) {
      for (let k = -14; k <= 14; k++) {
        const i = T.wrap(h + k);
        const p = T.pts[i], t = T.tang[i];
        const nx = -t.y, ny = t.x;
        for (const side of [-1, 1]) {
          const cx = p.x + nx * side * (C.roadHalfWidth - 4);
          const cy = p.y + ny * side * (C.roadHalfWidth - 4);
          ctx.fillStyle = ((k + (side > 0 ? 1 : 0)) % 2 === 0) ? '#d23b2e' : '#f5f2ea';
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(Math.atan2(t.y, t.x));
          ctx.fillRect(-5, -5, 10, 10);
          ctx.restore();
        }
      }
    }
  }

  function drawChevrons(ctx) {
    const T = window.Track;
    ctx.fillStyle = '#ffd94a';
    for (const h of T.hairpins) {
      for (const back of [34, 52, 70]) {
        const i = T.wrap(h - back);
        const p = T.pts[i], t = T.tang[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(t.y, t.x));
        ctx.beginPath();
        ctx.moveTo(-14, -30); ctx.lineTo(0, 0); ctx.lineTo(-14, 30);
        ctx.lineTo(-4, 30); ctx.lineTo(10, 0); ctx.lineTo(-4, -30);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawBridge(ctx) {
    // The crossover: only Duskline has one. The diagonal branch runs
    // over the other one. Draw its road again, with a soft shadow first,
    // so it reads as a bridge.
    const T = window.Track;
    if (!T.hasBridge) return;
    const w = 16;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = -w; k <= w; k++) {
      const p = T.pts[T.wrap(T.crossIdx + k)];
      if (k === -w) ctx.moveTo(p.x + 7, p.y + 11); else ctx.lineTo(p.x + 7, p.y + 11);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = C.roadHalfWidth * 2 + 6;
    ctx.stroke();
    ctx.beginPath();
    for (let k = -w; k <= w; k++) {
      const p = T.pts[T.wrap(T.crossIdx + k)];
      if (k === -w) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = '#4a4f5c';
    ctx.lineWidth = C.roadHalfWidth * 2;
    ctx.stroke();
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.beginPath();
    for (let k = -w; k <= w; k++) {
      const p = T.pts[T.wrap(T.crossIdx + k)];
      if (k === -w) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawGantry(ctx) {
    const T = window.Track;
    const p = T.pts[T.startIdx], t = T.tang[T.startIdx];
    const ang = Math.atan2(t.y, t.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    // Posts.
    ctx.fillStyle = '#22242a';
    ctx.fillRect(-8, -C.roadHalfWidth - 8, 16, 14);
    ctx.fillRect(-8, C.roadHalfWidth - 6, 16, 14);
    // Checkered banner across the road.
    const sq = 11;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 10; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f2ea';
        ctx.fillRect(-sq, -C.roadHalfWidth + c * sq, sq * 2, sq);
      }
    }
    ctx.fillStyle = '#e8452c';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(T.short, 0, -C.roadHalfWidth - 14);
    ctx.restore();
  }

  function drawSkids(ctx, skids) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const s of skids) {
      ctx.strokeStyle = 'rgba(20,18,16,' + (0.55 * s.life).toFixed(2) + ')';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCar(ctx, car, isPlayer, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 19, 11, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    if (isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Wheels.
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-13, -11, 9, 5); ctx.fillRect(4, -11, 9, 5);
    ctx.fillRect(-13, 6, 9, 5); ctx.fillRect(4, 6, 9, 5);
    // Body.
    ctx.fillStyle = car.color;
    roundRect(ctx, -17, -9, 34, 18, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, -17, -9, 34, 7, 6);
    ctx.fill();
    // Cockpit + wing.
    ctx.fillStyle = '#1c2733';
    roundRect(ctx, -4, -6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,220,255,0.75)';
    roundRect(ctx, -2, -5, 7, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-17, -10, 4, 20);
    ctx.restore();
    // Drifting dust is drawn by the caller from the particle list.
  }

  function drawDust(ctx, parts) {
    for (const p of parts) {
      ctx.fillStyle = 'rgba(214,196,150,' + (0.5 * p.life).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSpeedLines(ctx, car, time) {
    if (car.speed < 52) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,' + Math.min(0.5, (car.speed - 52) / 60).toFixed(2) + ')';
    ctx.lineWidth = 2;
    const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
    for (let i = 0; i < 8; i++) {
      const seed = (time * 997 + i * 131) % 100 / 100;
      const along = 60 + seed * 130;
      const side = ((i * 37) % 90) - 45;
      const x = car.x + fx * along - fy * side, y = car.y + fy * along + fx * side;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + fx * 34, y + fy * 34);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Full frame. state: {cars, player, skids, parts, time}.
  function draw(ctx, state) {
    const W = C.viewW, H = C.viewH;
    const p = state.player;
    const zoom = C.cameraZoom;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = window.Track.theme.grass;
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(zoom, 0, 0, zoom, W / 2 - p.x * zoom, H / 2 - p.y * zoom);

    drawScenery(ctx);
    // Road: pale edge, asphalt, centre dashes — colours from the track.
    const th = window.Track.theme;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    roadPath(ctx);
    ctx.strokeStyle = th.edge; ctx.lineWidth = C.roadHalfWidth * 2 + 8; ctx.stroke();
    roadPath(ctx);
    ctx.strokeStyle = th.road; ctx.lineWidth = C.roadHalfWidth * 2; ctx.stroke();
    roadPath(ctx);
    ctx.strokeStyle = th.dash; ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawKerbs(ctx);
    drawChevrons(ctx);
    drawBridge(ctx);
    drawSkids(ctx, state.skids);
    drawGantry(ctx);
    for (const car of state.cars) drawCar(ctx, car, car === p, state.time);
    drawDust(ctx, state.parts);
    drawSpeedLines(ctx, p, state.time);
    ctx.restore();
  }

  window.Render = { draw, drawCar };
})();
