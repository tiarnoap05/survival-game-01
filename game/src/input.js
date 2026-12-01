// Keyboard and mouse input for SPORELIGHT: WASD/arrows to move, E to gather,
// Space or click to swing the torch, 1/2/3 to pick a blueprint, Q to eat,
// M to mute, R to restart after game over.
export function createInput(canvas) {
  const input = {
    keys: {},
    mouse: { x: 640, y: 360, down: false, clicked: false },
    onKey: null,
    onClick: null,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys[e.key.toLowerCase()] = true;
      if (input.onKey) input.onKey(e.key.toLowerCase());
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys[e.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', () => {
    input.keys = {};
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouse.down = true;
    input.mouse.clicked = true;
    if (input.onClick) input.onClick(input.mouse.x, input.mouse.y, e.button);
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

export function moveVector(keys) {
  let x = 0;
  let y = 0;
  if (keys['a'] || keys['arrowleft']) x -= 1;
  if (keys['d'] || keys['arrowright']) x += 1;
  if (keys['w'] || keys['arrowup']) y -= 1;
  if (keys['s'] || keys['arrowdown']) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}
