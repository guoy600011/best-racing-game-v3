// opponents.js — AI drivers and the rubber band. One job: four cars that
// race the line, brake for the corners, and keep the field close for a
// whole race — leaders ease off when they pull away, trailers push when
// they fall behind — so no race is decided on the first straight.
(function () {
  'use strict';
  const C = window.DUSK;

  function makeRival(color, skill) {
    // skill 0..1: top speed fraction and how late it brakes.
    const car = window.Car.makeCar(C.cars[0], color);
    car.skill = skill;
    car.lookahead = 0;
    return car;
  }

  // Steer toward a point on the racing line ahead; brake for the corner
  // after it. Returns an input object in the same shape car.js takes.
  function drive(ai, player, dt) {
    const T = window.Track;
    const speed = ai.speed;
    // Look further ahead the faster we go.
    const aheadUnits = 60 + speed * 1.1;
    const aheadSamples = Math.max(4, Math.round(aheadUnits / (T.totalLen / T.N)));
    const targetIdx = T.wrap(ai.idx + aheadSamples);
    const tp = T.pointAt(targetIdx);
    // A little lateral personality per car, so they do not all queue.
    const tan = T.tangentAt(targetIdx);
    const lat = ai.lane || 0;
    const tx = tp.x - tan.y * lat, ty = tp.y + tan.x * lat;

    const dx = tx - ai.x, dy = ty - ai.y;
    const want = Math.atan2(dy, dx);
    let diff = want - ai.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Corner speed: what the bend ahead allows, then the rubber band.
    const corner = T.cornerSpeed(targetIdx, 52);
    let target = Math.min(ai.spec.topSpeed * (0.88 + 0.1 * ai.skill), corner);
    const gap = (ai.lap - player.lap) * T.N + (ai.prog - player.prog); // samples
    if (gap > 130) target *= 0.93;       // well ahead: ease off
    else if (gap < -130) target *= 1.07; // well behind: push
    if (ai.finished) target *= 0.9;

    const input = { up: 0, down: 0, left: 0, right: 0 };
    if (speed < target - 2) input.up = 1;
    else if (speed > target + 6) input.down = 0.6;
    if (diff > 0.08) input.right = Math.min(1, diff * 1.6);
    else if (diff < -0.08) input.left = Math.min(1, -diff * 1.6);
    // If we are badly off line, steer harder and lift.
    if (Math.abs(diff) > 0.9) { input.up = 0.3; }
    return input;
  }

  function step(ai, player, dt) {
    window.Car.step(ai, drive(ai, player, dt), dt);
  }

  window.Opponents = { makeRival, step };
})();
