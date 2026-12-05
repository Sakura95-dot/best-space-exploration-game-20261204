// Keyboard and mouse: WASD/arrows thrust, E or Space scans, P pauses,
// click a body to set a nav target, click anywhere else to clear it.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

export function createInput(canvas, onTarget) {
  const keys = new Set();
  let actions = 0;
  let click = null; // { x, y } in canvas CSS pixels, consumed by the loop

  function codeOf(e) {
    return e.code;
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(codeOf(e));
    if (e.code === 'Space' || e.code === 'Enter') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
  }

  function onKeyUp(e) {
    keys.delete(codeOf(e));
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    actions |= ACTION_CONFIRM;
    if (onTarget) onTarget(click);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function direction() {
    return {
      up: keys.has('KeyW') || keys.has('ArrowUp'),
      down: keys.has('KeyS') || keys.has('ArrowDown'),
      left: keys.has('KeyA') || keys.has('ArrowLeft'),
      right: keys.has('KeyD') || keys.has('ArrowRight'),
      scan: keys.has('KeyE') || keys.has('Space'),
    };
  }

  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }

  function takeClick() {
    const c = click;
    click = null;
    return c;
  }

  return { direction, takeActions, takeClick };
}
