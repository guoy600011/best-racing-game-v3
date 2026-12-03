// audio.js — procedural WebAudio only. One job: engine hum pitched with
// speed, drift noise, countdown beeps and a finish fanfare. No audio
// files, nothing fetched. Silent until the first gesture creates the
// context, so a hosted page never complains.
(function () {
  'use strict';
  let ctx = null, engine = null, engineGain = null, noiseGain = null, muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      // Looped noise for the drift scrape.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      src.connect(bp); bp.connect(noiseGain); noiseGain.connect(ctx.destination);
      src.start();
      return true;
    } catch (e) { return false; }
  }

  function beep(freq, dur, when) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  window.Audio = {
    unlock: ensure,
    setMuted: (m) => { muted = m; if (engineGain) engineGain.gain.value = 0; },
    isMuted: () => muted,
    // Called every frame while racing.
    update: (speed, topSpeed, drifting, racing) => {
      if (!ctx || muted) return;
      if (ctx.state === 'suspended') ctx.resume();
      const f = 52 + (speed / Math.max(1, topSpeed)) * 165;
      engine.frequency.setTargetAtTime(f, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.045 : 0, ctx.currentTime, 0.1);
      noiseGain.gain.setTargetAtTime(drifting ? 0.10 : 0, ctx.currentTime, 0.08);
    },
    countBeep: () => beep(880, 0.14, 0),
    goBeep: () => beep(1318, 0.35, 0),
    fanfare: () => {
      beep(523, 0.16, 0); beep(659, 0.16, 0.16);
      beep(784, 0.16, 0.32); beep(1046, 0.4, 0.48);
    },
  };
})();
