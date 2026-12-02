// Keyboard and mouse input. Held keys steer and drive; one-shot presses (start,
// restart, pause, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse steers too: hold
// the left button to drive, and the pointer's position across the screen steers the car.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let mouseDown = false;
  let mouseX = 0.5;
  let mouseActive = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    mouseDown = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    mouseDown = true;
    mouseActive = true;
    mouseX = event.clientX / window.innerWidth;
  });
  window.addEventListener('pointermove', (event) => {
    if (mouseDown) mouseX = event.clientX / window.innerWidth;
  });
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  return {
    /** The drive for this step: throttle 0..1, brake 0..1, steer -1..1. */
    drive() {
      const steerKeys = (right ? 1 : 0) - (left ? 1 : 0);
      const steerMouse = mouseDown ? (mouseX - 0.5) * 2.4 : 0;
      const steer = steerKeys !== 0 ? steerKeys : Math.max(-1, Math.min(1, steerMouse));
      return {
        throttle: up || mouseDown ? 1 : 0,
        brake: down ? 1 : 0,
        steer,
      };
    },
    /** -1 for left, 1 for right, 0 for neither or both (menus and the title screen). */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
