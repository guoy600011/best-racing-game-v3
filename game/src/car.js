// car.js — player car physics. One job: turn steering, throttle and brake
// inputs into a car that accelerates, brakes, slides and scrapes the way
// the track asks it to. Arcade, not sim: velocity chases the heading,
// and hard steering at speed breaks traction into a drift.
(function () {
  'use strict';
  const C = window.DUSK;

  function makeCar(spec, color) {
    return {
      spec, color,
      x: 0, y: 0, angle: 0,
      vx: 0, vy: 0, speed: 0,
      lap: 0, idx: 0, prog: 0,           // race bookkeeping
      checkpoints: 0, finished: false, finishTime: 0,
      bestLap: 0, lapStart: 0,
      drifting: false, offTrack: false, scraping: false,
      slipstream: false,
      steerVis: 0,                       // smoothed steering, for the render
    };
  }

  // One physics step. input: {up, down, left, right} in 0..1.
  // dt in seconds. Returns nothing; the car is mutated.
  function step(car, input, dt) {
    const s = car.spec;
    const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
    // Forward speed along the heading.
    let fwd = car.vx * fx + car.vy * fy;
    const spd = Math.hypot(car.vx, car.vy);

    // Steering: full lock at low speed, less as speed rises.
    const steerRange = s.steer * (1 / (1 + spd * 0.012));
    const steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    car.steerVis += (steerIn - car.steerVis) * Math.min(1, dt * 10);
    car.angle += steerIn * steerRange * dt * (fwd >= 0 ? 1 : -1) * Math.min(1, Math.abs(fwd) / 8 + 0.2);

    // Throttle / brake.
    if (input.up) fwd += s.accel * dt;
    if (input.down) fwd -= (fwd > 1 ? s.brake : s.accel * 0.55) * dt;
    if (!input.up && !input.down) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 7 * dt);
    if (car.slipstream && input.up) fwd += C.slipstreamBonus * dt;

    // Track surface where the car stands.
    const near = window.Track.nearest(car.x, car.y, car.idx);
    car.idx = near.idx;
    const off = near.dist > C.roadHalfWidth;
    car.offTrack = off;
    if (off) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), C.grassDrag * dt);

    // Top speed, lower off the road.
    const top = off ? s.topSpeed * 0.55 : s.topSpeed;
    if (fwd > top) fwd = top;
    if (fwd < -12) fwd = -12;

    // Drift: hard steering at speed breaks the rear loose.
    const hardTurn = Math.abs(steerIn) > 0.6 && spd > C.driftSpeed;
    car.drifting = hardTurn && !off;
    const grip = car.drifting ? C.driftGrip * s.grip : s.grip * (off ? C.grassGrip : 1);
    const nfx = Math.cos(car.angle), nfy = Math.sin(car.angle);
    const k = Math.min(1, grip * 6 * dt);
    car.vx += (nfx * fwd - car.vx) * k;
    car.vy += (nfy * fwd - car.vy) * k;
    car.speed = Math.hypot(car.vx, car.vy);

    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Barrier: the world ends a little past the road edge.
    const after = window.Track.nearest(car.x, car.y, car.idx);
    car.idx = after.idx;
    const limit = C.roadHalfWidth + C.barrierMargin;
    car.scraping = false;
    if (after.dist > limit) {
      const p = window.Track.pointAt(after.idx);
      const nx = (car.x - p.x) / after.dist, ny = (car.y - p.y) / after.dist;
      car.x = p.x + nx * limit;
      car.y = p.y + ny * limit;
      // Kill the velocity component pointing into the barrier.
      const into = car.vx * nx + car.vy * ny;
      if (into > 0) {
        car.vx -= nx * into * 1.4;
        car.vy -= ny * into * 1.4;
        car.speed *= C.scrapeSlow;
        car.scraping = true;
      }
    }
  }

  window.Car = { makeCar, step };
})();
