// Keyboard + mouse input. Keys are tracked as a set; the main loop polls
// readInput() each frame. One-shot actions go through the callback.

export function attachInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === ' ' || k === 'enter') onAction(k === ' ' ? 'drop-or-start' : 'start');
      else if (k === 'p') onAction('pause');
      else if (k === 'r') onAction('restart');
      else if (k === 'm') onAction('mute');
    }
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX / window.innerWidth;
    mouse.y = e.clientY / window.innerHeight;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => onAction('drop-or-start'));

  return {
    /** {bank, pitch, throttle} each -1..1. Mouse adds gentle steering. */
    readInput() {
      let bank = 0, pitch = 0, throttle = 0;
      if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
      if (keys.has('arrowright') || keys.has('d')) bank += 1;
      if (keys.has('arrowup')) pitch += 1;
      if (keys.has('arrowdown')) pitch -= 1;
      if (keys.has('w')) throttle += 1;
      if (keys.has('s')) throttle -= 1;
      if (mouse.active && bank === 0) bank = Math.max(-0.55, Math.min(0.55, (mouse.x - 0.5) * 1.5));
      if (mouse.active && pitch === 0) pitch = Math.max(-0.5, Math.min(0.5, (0.5 - mouse.y) * 1.2));
      return { bank, pitch, throttle };
    },
  };
}
