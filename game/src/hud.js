// hud.js — the interface that stays off the road. One job: lap, position,
// speed, timer, best lap and the mini-map — drawn in screen space after
// the world, plus the menu, countdown lights and results panel.
(function () {
  'use strict';
  const C = window.DUSK;

  function fmtTime(sec) {
    if (!isFinite(sec) || sec <= 0) return '--:--.-';
    const m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(12,16,22,0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawHud(ctx, state) {
    const p = state.player;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Top-left: race facts. Panel and type sized so the lap and the
    // speed still read when the screenshot is shrunk to a contact sheet.
    panel(ctx, 16, 14, 300, 112);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP ' + Math.min(p.lap + 1, C.laps) + '/' + C.laps, 30, 52);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('P' + state.position + '/5', 200, 52);
    ctx.fillStyle = '#cfd6de';
    ctx.font = '18px sans-serif';
    ctx.fillText('TIME  ' + fmtTime(state.raceTime), 30, 82);
    ctx.fillText('BEST  ' + fmtTime(p.bestLap), 30, 106);
    // Bottom-right: speed, big enough to read at thumbnail size.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(Math.round(p.speed * 2.2) + '', C.viewW - 86, C.viewH - 30);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('km/h', C.viewW - 30, C.viewH - 30);
    if (p.drifting) {
      ctx.fillStyle = '#ff9a3c';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('DRIFT', C.viewW - 30, C.viewH - 64);
    }
    if (p.offTrack) {
      ctx.fillStyle = '#ff5a4a';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('OFF TRACK', C.viewW - 30, C.viewH - 92);
    }
    drawMinimap(ctx, state);
    // Top-centre: which circuit this is, and the championship race.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12,16,22,0.72)';
    const label = window.Track.name.toUpperCase() + (state.champRace ? '  ·  RACE ' + state.champRace + '/3' : '');
    ctx.font = 'bold 20px sans-serif';
    const lw = ctx.measureText(label).width + 28;
    ctx.fillRect(C.viewW / 2 - lw / 2, 14, lw, 34);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText(label, C.viewW / 2, 37);
    ctx.restore();
  }

  function drawMinimap(ctx, state) {
    const T = window.Track;
    const mw = 190, mh = 128, mx = C.viewW - mw - 16, my = 14;
    panel(ctx, mx, my, mw, mh);
    // Fit the whole circuit in the box.
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const pt of T.pts) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const s = Math.min((mw - 24) / (maxX - minX), (mh - 24) / (maxY - minY));
    const ox = mx + 12 - minX * s, oy = my + 12 - minY * s;
    const X = (x) => ox + x * s, Y = (y) => oy + y * s;
    ctx.strokeStyle = '#e8e6df';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(X(T.pts[0].x), Y(T.pts[0].y));
    for (let i = 1; i < T.N; i++) ctx.lineTo(X(T.pts[i].x), Y(T.pts[i].y));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Start line tick.
    const sp = T.pts[T.startIdx];
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(X(sp.x) - 3, Y(sp.y) - 3, 6, 6);
    // Cars.
    for (const car of state.cars) {
      ctx.fillStyle = car === state.player ? '#fff' : car.color;
      ctx.beginPath();
      ctx.arc(X(car.x), Y(car.y), car === state.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCountdown(ctx, count) {
    const cx = C.viewW / 2, cy = 150;
    ctx.save();
    panel(ctx, cx - 130, cy - 46, 260, 92);
    const colors = ['#d23b2e', '#d23b2e', '#d23b2e', '#2ecc71'];
    const labels = ['3', '2', '1', 'GO'];
    for (let i = 0; i < 4; i++) {
      const on = i === count;
      ctx.fillStyle = on ? colors[i] : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(cx - 84 + i * 56, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], cx - 84 + i * 56, cy + 6);
    }
    ctx.restore();
  }

  function drawMenu(ctx, state) {
    const W = C.viewW, H = C.viewH;
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('DUSKLINE GRAND PRIX', W / 2, 88);
    ctx.fillStyle = '#e8e6df';
    ctx.font = '20px sans-serif';
    ctx.fillText('Three circuits. Three races. One champion.', W / 2, 120);
    // Car cards.
    const cards = state.carCards;
    for (let i = 0; i < 3; i++) {
      const card = cards[i], spec = C.cars[i];
      ctx.fillStyle = state.selectedCar === i ? 'rgba(255,217,74,0.22)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.strokeStyle = state.selectedCar === i ? '#ffd94a' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = state.selectedCar === i ? 3 : 1;
      ctx.strokeRect(card.x + 0.5, card.y + 0.5, card.w, card.h);
      // Silhouette.
      ctx.save();
      ctx.translate(card.x + card.w / 2, card.y + 54);
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 74, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c2733';
      ctx.beginPath();
      ctx.ellipse(4, -4, 30, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(spec.name, card.x + card.w / 2, card.y + 116);
      ctx.fillStyle = '#cfd6de';
      ctx.font = '15px sans-serif';
      ctx.fillText(spec.blurb, card.x + card.w / 2, card.y + 140);
      // Stat bars: top speed / grip / braking.
      const stats = [
        ['Top speed', spec.topSpeed / 84],
        ['Grip', spec.grip / 1.1],
        ['Braking', spec.brake / 58],
      ];
      stats.forEach((st, j) => {
        const y = card.y + 162 + j * 22;
        ctx.fillStyle = '#cfd6de';
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(st[0], card.x + 18, y + 4);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(card.x + 96, y - 6, 120, 9);
        ctx.fillStyle = '#ffd94a';
        ctx.fillRect(card.x + 96, y - 6, 120 * Math.min(1, st[1]), 9);
      });
    }
    // Track cards: pick the circuit for a single race.
    const tcards = state.trackCards;
    for (let i = 0; i < 3; i++) {
      const card = tcards[i], t = window.Tracks.list[i];
      ctx.fillStyle = state.selectedTrack === i ? 'rgba(255,217,74,0.22)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.strokeStyle = state.selectedTrack === i ? '#ffd94a' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = state.selectedTrack === i ? 3 : 1;
      ctx.strokeRect(card.x + 0.5, card.y + 0.5, card.w, card.h);
      // Mini circuit shape.
      const pts = window.Tracks.shape(i);
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const pt of pts) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      const s = Math.min(100 / (maxX - minX), 62 / (maxY - minY));
      const ox = card.x + 56 - (minX + maxX) / 2 * s, oy = card.y + 65 - (minY + maxY) / 2 * s;
      ctx.strokeStyle = '#e8e6df';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ox + pts[0].x * s, oy + pts[0].y * s);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(ox + pts[k].x * s, oy + pts[k].y * s);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(t.name, card.x + 118, card.y + 42);
      // Blurb on two short lines so it stays inside the card.
      const blurbLines = t.blurb.split(' · ');
      ctx.fillStyle = '#cfd6de';
      ctx.font = '13px sans-serif';
      ctx.fillText(blurbLines[0], card.x + 118, card.y + 64);
      if (blurbLines[1]) ctx.fillText(blurbLines[1], card.x + 118, card.y + 84);
    }
    // Two ways to race: one circuit, or all three for the championship.
    const b = state.startButton, cb = state.champButton;
    ctx.fillStyle = '#e8452c';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(cb.x, cb.y, cb.w, cb.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('START RACE', b.x + b.w / 2, b.y + 40);
    ctx.fillStyle = '#1c2733';
    ctx.fillText('CHAMPIONSHIP', cb.x + cb.w / 2, cb.y + 40);
    ctx.fillStyle = '#cfd6de';
    ctx.font = '16px sans-serif';
    ctx.fillText('Arrows or WASD to drive · P pause · R restart · M mute', W / 2, b.y + 96);
    ctx.restore();
  }

  function drawResults(ctx, state) {
    const W = C.viewW, H = C.viewH;
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,0.78)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 260, 130, 520, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('RACE COMPLETE', W / 2, 190);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#e8e6df';
    ctx.fillText(window.Track.name + ' · ' + C.laps + ' laps' + (state.champRace ? ' · Championship race ' + state.champRace + '/3' : ''), W / 2, 224);
    const rows = state.results;
    rows.forEach((r, i) => {
      const y = 268 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = r.isPlayer ? '#ffd94a' : '#fff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText((i + 1) + '.', W / 2 - 220, y);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(W / 2 - 168, y - 7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.isPlayer ? '#ffd94a' : '#e8e6df';
      ctx.fillText(r.name, W / 2 - 148, y);
      ctx.textAlign = 'right';
      if (r.pts !== undefined) ctx.fillText(r.pts + ' pts', W / 2 + 120, y);
      ctx.fillText(r.time, W / 2 + 220, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfd6de';
    ctx.font = '16px sans-serif';
    if (state.champRace && state.champRace < 3) {
      ctx.fillText('Championship: ' + state.champLine, W / 2, 268 + rows.length * 52 + 8);
      ctx.fillText('Press Enter for race ' + (state.champRace + 1) + ' · R to race again', W / 2, 268 + rows.length * 52 + 34);
    } else {
      ctx.fillText('Press R to race again', W / 2, 268 + rows.length * 52 + 8);
    }
    ctx.restore();
  }

  function drawStandings(ctx, state) {
    const W = C.viewW, H = C.viewH;
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,0.78)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 280, 110, 560, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('CHAMPIONSHIP', W / 2, 168);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#e8e6df';
    ctx.fillText('Duskline Coast · Ember Hollow · Sunspire Ring', W / 2, 202);
    const rows = state.standings;
    rows.forEach((r, i) => {
      const y = 248 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = r.isPlayer ? '#ffd94a' : '#fff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText((i + 1) + '.', W / 2 - 240, y);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(W / 2 - 188, y - 7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.isPlayer ? '#ffd94a' : '#e8e6df';
      ctx.fillText(r.name, W / 2 - 168, y);
      ctx.textAlign = 'right';
      ctx.fillText(r.points + ' pts', W / 2 + 240, y);
    });
    ctx.textAlign = 'center';
    const champ = rows[0];
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(champ.isPlayer ? 'YOU WIN THE CHAMPIONSHIP' : champ.name + ' WINS THE CHAMPIONSHIP', W / 2, 248 + rows.length * 52 + 14);
    ctx.fillStyle = '#cfd6de';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press R to race again · Enter for the menu', W / 2, 248 + rows.length * 52 + 44);
    ctx.restore();
  }

  function drawPaused(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,0.6)';
    ctx.fillRect(0, 0, C.viewW, C.viewH);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', C.viewW / 2, C.viewH / 2);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#cfd6de';
    ctx.fillText('P to resume · R to restart', C.viewW / 2, C.viewH / 2 + 36);
    ctx.restore();
  }

  window.Hud = { drawHud, drawCountdown, drawMenu, drawResults, drawStandings, drawPaused, fmtTime };
})();
