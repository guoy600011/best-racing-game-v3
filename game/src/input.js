// input.js — keyboard and mouse. One job: turn key presses and clicks
// into the game's input state, and nothing else.
(function () {
  'use strict';
  const keys = {};
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') window.GameInput.onPause();
    if (e.code === 'KeyR') window.GameInput.onRestart();
    if (e.code === 'KeyM') window.GameInput.onMute();
    if (e.code === 'Enter' || e.code === 'Space') window.GameInput.onConfirm();
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false;
  });
  window.addEventListener('mousedown', (e) => {
    const r = e.target.getBoundingClientRect();
    const sx = 1280 / r.width, sy = 800 / r.height;
    mouse.x = (e.clientX - r.left) * sx;
    mouse.y = (e.clientY - r.top) * sy;
    mouse.clicked = true;
    mouse.clickX = mouse.x; mouse.clickY = mouse.y;
    window.GameInput.onClick(mouse.x, mouse.y);
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  // The game fills these in at load.
  window.GameInput = {
    keys,
    mouse,
    onPause: () => {},
    onRestart: () => {},
    onMute: () => {},
    onConfirm: () => {},
    onClick: () => {},
    consumeClick: () => {
      const c = mouse.clicked;
      mouse.clicked = false;
      return c;
    },
  };
})();
