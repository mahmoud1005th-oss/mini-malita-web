// Input: two on-screen joysticks plus a jetpack button for touch, and a
// keyboard/mouse fallback for testing on a desktop. Nothing here touches
// physics; main.js samples it once per fixed step.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createInput({
  canvas,
  moveZone,
  moveStick,
  aimZone,
  aimStick,
  jetpackButton,
}) {
  const state = {
    moveX: 0, // -1..1
    thrust: 0, // 0..1
    aimAngle: 0, // radians
    firing: false,
    aimActive: false, // true once the aim stick or the mouse has been used
  };

  const keys = new Set();
  const pointers = new Map(); // pointerId -> { kind: 'move' | 'aim', ... }
  let stickThrust = 0;
  let buttonThrust = 0;
  let mouseAim = null;
  let mouseFire = false;

  const THRUST_KEYS = new Set(['KeyW', 'ArrowUp', 'Space', 'KeyK']);
  const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
  const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);

  // ---------- joystick plumbing ----------
  function bindStick(zone, stick, kind) {
    const reset = () => {
      stick.style.transform = 'translate(0px, 0px)';
      if (kind === 'move') {
        state.moveX = 0;
        stickThrust = 0;
      } else {
        state.firing = false;
      }
    };

    zone.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      zone.setPointerCapture?.(ev.pointerId);
      pointers.set(ev.pointerId, { kind });
      handle(ev);
    });

    zone.addEventListener('pointermove', (ev) => {
      const rec = pointers.get(ev.pointerId);
      if (!rec || rec.kind !== kind) return;
      ev.preventDefault();
      handle(ev);
    });

    const end = (ev) => {
      const rec = pointers.get(ev.pointerId);
      if (!rec || rec.kind !== kind) return;
      pointers.delete(ev.pointerId);
      reset();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);

    function handle(ev) {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = ev.clientX - cx;
      let dy = ev.clientY - cy;
      const maxDist = rect.width * 0.34;
      const dist = Math.hypot(dx, dy);

      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      stick.style.transform = `translate(${dx}px, ${dy}px)`;

      if (kind === 'move') {
        state.moveX = clamp(dx / maxDist, -1, 1);
        // Push the stick up to fly. The further up, the harder the takeoff.
        stickThrust = clamp(-dy / maxDist, 0, 1);
      } else {
        state.aimAngle = Math.atan2(dy, dx);
        state.firing = true;
        state.aimActive = true;
      }
    }

    return reset;
  }

  bindStick(moveZone, moveStick, 'move');
  bindStick(aimZone, aimStick, 'aim');

  // ---------- jetpack button ----------
  if (jetpackButton) {
    const press = (ev) => {
      ev.preventDefault();
      jetpackButton.setPointerCapture?.(ev.pointerId);
      buttonThrust = 1;
      jetpackButton.classList.add('active');
    };
    const release = () => {
      buttonThrust = 0;
      jetpackButton.classList.remove('active');
    };
    jetpackButton.addEventListener('pointerdown', press);
    jetpackButton.addEventListener('pointerup', release);
    jetpackButton.addEventListener('pointercancel', release);
    jetpackButton.addEventListener('lostpointercapture', release);
  }

  // ---------- keyboard + mouse ----------
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    keys.add(ev.code);
    if (ev.code === 'Space') ev.preventDefault();
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    mouseAim = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    state.aimActive = true;
  });
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'mouse') return;
    mouseFire = true;
  });
  window.addEventListener('pointerup', () => {
    mouseFire = false;
  });

  /**
   * Merge touch and keyboard into one input snapshot. focusX/focusY is the
   * interpolated soldier centre in canvas pixels, needed for mouse aim.
   */
  function sample(focusX, focusY) {
    let moveX = state.moveX;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX = -1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX = 1;

    let thrust = Math.max(stickThrust, buttonThrust);
    for (const k of keys) if (THRUST_KEYS.has(k)) thrust = 1;

    let aimAngle = state.aimAngle;
    let firing = state.firing || mouseFire;
    if (mouseAim) {
      aimAngle = Math.atan2(mouseAim.y - focusY, mouseAim.x - focusX);
    }

    return { moveX, thrust, aimAngle, firing, aimActive: state.aimActive };
  }

  return { state, sample };
}
