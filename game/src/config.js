// config.js — Duskline Coast tuning constants. One job: every number the
// game balances on lives here, so a tweak never means hunting through files.
(function () {
  'use strict';
  window.DUSK = {
    // World: 1 unit is roughly a metre on the tarmac.
    roadHalfWidth: 55,
    barrierMargin: 26,
    sampleCount: 720,

    // Player cars: three silhouettes, three ways to drive the same lap.
    // accel/topSpeed in units/s; steer in rad/s at full lock; grip 1 = full.
    cars: [
      { name: 'Coupe', color: '#e8452c', accel: 27, topSpeed: 74, steer: 2.7, grip: 1.0, brake: 58, blurb: 'Balanced all-rounder' },
      { name: 'Hatch', color: '#2c9be8', accel: 25, topSpeed: 66, steer: 3.1, grip: 0.82, brake: 52, blurb: 'Loves to slide' },
      { name: 'GT', color: '#f2b705', accel: 31, topSpeed: 84, steer: 2.2, grip: 1.06, brake: 46, blurb: 'Fastest, brakes late' },
    ],
    aiColors: ['#7a4fd0', '#2ecc71', '#e87ab0', '#8a97a5'],

    // Feel: how the car slides, scrapes and slows off the road.
    driftSpeed: 36,        // above this, hard steering breaks traction
    driftGrip: 0.32,       // grip while sliding (1 = glued to the heading)
    grassDrag: 26,         // extra deceleration per second off the road
    grassGrip: 0.5,
    scrapeSlow: 0.55,      // speed kept after a barrier scrape
    slipstreamBonus: 5,    // extra accel tucked behind an opponent
    slipstreamRange: 90,

    // Race.
    laps: 3,
    countdownStep: 0.8,    // seconds per light
    cameraZoom: 0.62,
    // Championship: points for 1st..5th in each race, across 3 races.
    champPoints: [10, 8, 6, 4, 2],

    // View.
    viewW: 1280,
    viewH: 800,
  };
})();
