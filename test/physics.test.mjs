// Headless checks for the stage-1 physics. Run: npm test
// These run the real modules in Node, no browser needed.

import { PHYS, RULES, SOLDIER, WORLD } from '../src/config.js';
import { createSoldier, stepSoldier } from '../src/physics.js';
import { createCamera, updateCamera } from '../src/camera.js';
import { createFixedLoop } from '../src/loop.js';

const NO_INPUT = { moveX: 0, thrust: 0, aimAngle: 0, firing: false, aimActive: false };
const results = [];

function check(name, fn) {
  try {
    fn();
    results.push(['PASS', name, '']);
  } catch (err) {
    results.push(['FAIL', name, err.message]);
  }
}

function near(actual, expected, tol, label) {
  if (Math.abs(actual - expected) > tol) {
    throw new Error(`${label}: expected ${expected} +/- ${tol}, got ${actual}`);
  }
}

function ok(cond, label) {
  if (!cond) throw new Error(label);
}

const FLOOR = [{ x: 0, y: 1000, w: WORLD.width, h: 200 }];
const GROUND_Y = 1000 - SOLDIER.height; // resting y

// ---------------------------------------------------------------- constants
check('physics constants match the tuned spec (48 px soldier)', () => {
  const spec = {
    gravity: 2100,
    jetThrust: 3500,
    maxRise: 900,
    takeoffPulseMin: 610,
    takeoffPulseMax: 1150,
    walk: 420,
    groundAccel: 1900,
    terminalFall: 1300,
    lethalFall: 2000,
  };
  const scale = SOLDIER.height / 48;
  for (const [k, v] of Object.entries(spec)) {
    near(PHYS[k], v * scale, 1e-9, k);
  }
  near(PHYS.thrustToGravity, 3500 / 2100, 1e-9, 'thrustToGravity');
  near(PHYS.groundFrictionPerTick, 0.8, 1e-12, 'groundFrictionPerTick');
  near(PHYS.airFrictionPerTick, 0.99, 1e-12, 'airFrictionPerTick');
  near(PHYS.airControlThrusting, 0.85, 1e-12, 'airControlThrusting');
  near(PHYS.airControlFalling, 0.55, 1e-12, 'airControlFalling');
  near(PHYS.fuelSeconds, 5, 1e-12, 'fuelSeconds');
  near(PHYS.step, 1 / 60, 1e-12, 'step');
});

// ------------------------------------------------------- frame-rate parity
check('1 s at 60 fps and 1 s at 120 fps end in the same place', () => {
  function run(frames, frameTime, input) {
    const e = createSoldier(400, GROUND_Y);
    let steps = 0;
    const loop = createFixedLoop((dt) => {
      stepSoldier(e, input, FLOOR, dt);
      steps++;
    });
    for (let i = 0; i < frames; i++) loop.advance(frameTime);
    return { e, steps };
  }
  const input = { ...NO_INPUT, moveX: 1, thrust: 0.6 };
  const a = run(60, 1 / 60, input);
  const b = run(120, 1 / 120, input);
  ok(a.steps === b.steps, `step count differs: ${a.steps} vs ${b.steps}`);
  ok(a.steps >= 59, `expected ~60 steps, got ${a.steps}`);
  near(b.e.x, a.e.x, 0.01, 'x after 1 s');
  near(b.e.y, a.e.y, 0.01, 'y after 1 s');
});

check('4 s of frames at 30 fps, 60 fps and 144 fps agree', () => {
  function run(fps) {
    const e = createSoldier(400, GROUND_Y);
    const loop = createFixedLoop((dt) => stepSoldier(e, { ...NO_INPUT, moveX: 1 }, FLOOR, dt));
    const frames = Math.round(4 * fps);
    for (let i = 0; i < frames; i++) loop.advance(1 / fps);
    return e;
  }
  const a = run(30);
  const b = run(60);
  const c = run(144);
  near(b.x, a.x, 8, '30 fps vs 60 fps x'); // within one step of drift
  near(c.x, a.x, 8, '30 fps vs 144 fps x');
});

// ------------------------------------------------------------------- fuel
// His rule is unlimited fuel, so the tank is held full and the drain path is
// dormant. These checks switch the rule off to keep the drain logic honest.
function withDrain(fn) {
  const was = RULES.infiniteFuel;
  RULES.infiniteFuel = false;
  try { fn(); } finally { RULES.infiniteFuel = was; }
}

check('a full tank gives 5.0 s of thrust in the air', () => withDrain(() => {
  const e = createSoldier(400, 100);
  e.onGround = false;
  let t = 0;
  for (let i = 0; i < 600; i++) {
    stepSoldier(e, { ...NO_INPUT, thrust: 1 }, [], PHYS.step);
    t += PHYS.step;
    if (e.fuel <= 0) break;
  }
  near(t, 5.0, 0.02, 'thrust time');
}));

check('unlimited fuel keeps the tank full through sustained thrust', () => {
  const e = createSoldier(200, 400);
  for (let i = 0; i < 600; i++) stepSoldier(e, { ...NO_INPUT, thrust: 1 }, FLOOR, PHYS.step);
  near(e.fuel, 1, 1e-12, 'fuel with unlimited fuel');
  ok(e.vy < 0 || e.y < 400, 'still climbing after 10 s of thrust');
});

check('fuel refills in 6 s on the ground, at the air rate while airborne', () => withDrain(() => {
  const ground = createSoldier(400, GROUND_Y);
  ground.fuel = 0;
  let tGround = 0;
  for (let i = 0; i < 1200; i++) {
    stepSoldier(ground, NO_INPUT, FLOOR, PHYS.step);
    tGround += PHYS.step;
    if (ground.fuel >= 1) break;
  }
  near(tGround, 6.0, 0.05, 'ground refill');

  // airborne: measure the rate over half a second of free fall
  const air = createSoldier(400, 100);
  air.fuel = 0;
  const before = air.fuel;
  for (let i = 0; i < 30; i++) stepSoldier(air, NO_INPUT, FLOOR, PHYS.step);
  near(air.fuel - before, 0.5 / 12, 0.005, 'air refill over 0.5 s');
  ok(!air.onGround, 'should still be airborne for the air-rate check');
}));

check('fuel never refills while the jetpack button is held', () => withDrain(() => {
  const e = createSoldier(400, 100);
  e.fuel = 0;
  for (let i = 0; i < 120; i++) stepSoldier(e, { ...NO_INPUT, thrust: 1 }, [], PHYS.step);
  near(e.fuel, 0, 1e-12, 'fuel with empty tank and button held');
}));

// ------------------------------------------------------------- takeoff pulse
check('takeoff pulse runs from 610 px/s to 1150 px/s', () => {
  const light = createSoldier(400, GROUND_Y);
  stepSoldier(light, { ...NO_INPUT, thrust: 0.3 }, FLOOR, PHYS.step);
  near(light.vy, -772, 1e-6, 'light press pulse');

  const full = createSoldier(400, GROUND_Y);
  stepSoldier(full, { ...NO_INPUT, thrust: 1 }, FLOOR, PHYS.step);
  near(full.vy, -1150, 1e-6, 'full press pulse');

  // the burst plays out, then sustained thrust settles at the max-rise cap
  for (let i = 0; i < 20; i++) stepSoldier(full, { ...NO_INPUT, thrust: 1 }, FLOOR, PHYS.step);
  ok(full.vy >= -PHYS.maxRise - 1e-9, `sustained thrust above the cap: ${full.vy}`);
});

check('upward speed is capped at 900 px/s', () => {
  const e = createSoldier(400, 600);
  let minVy = 0;
  for (let i = 0; i < 180; i++) {
    stepSoldier(e, { ...NO_INPUT, thrust: 1 }, [], PHYS.step);
    if (e.vy < minVy) minVy = e.vy;
  }
  near(minVy, -900, 1e-9, 'max rise');
});

// --------------------------------------------------------------- movement
check('walk speed tops out at 420 px/s', () => {
  const e = createSoldier(100, GROUND_Y);
  for (let i = 0; i < 120; i++) stepSoldier(e, { ...NO_INPUT, moveX: 1 }, FLOOR, PHYS.step);
  near(e.vx, 420, 1e-9, 'walk');
});

check('terminal fall speed is 1300 px/s', () => {
  const e = createSoldier(400, 0);
  let maxVy = 0;
  for (let i = 0; i < 60; i++) {
    stepSoldier(e, NO_INPUT, FLOOR, PHYS.step);
    if (e.vy > maxVy) maxVy = e.vy;
  }
  near(maxVy, 1300, 1e-9, 'terminal fall');
});

// -------------------------------------------------------------- collision
check('soldier walks across two touching platforms without sticking', () => {
  const solids = [
    { x: 300, y: 900, w: 400, h: 25 },
    { x: 700, y: 900, w: 400, h: 25 },
  ];
  const e = createSoldier(700 - SOLDIER.width / 2, 900 - SOLDIER.height);
  for (let i = 0; i < 45; i++) stepSoldier(e, { ...NO_INPUT, moveX: 1 }, solids, PHYS.step);
  ok(e.x > 850, `stuck at x=${e.x}, expected to cross the seam at x=700`);
  ok(e.onGround, 'should still be standing on the platforms');

  const back = createSoldier(700 - SOLDIER.width / 2, 900 - SOLDIER.height);
  for (let i = 0; i < 45; i++) stepSoldier(back, { ...NO_INPUT, moveX: -1 }, solids, PHYS.step);
  ok(back.x < 560, `stuck going left at x=${back.x}`);
});

check('a wall stops horizontal movement', () => {
  const solids = [...FLOOR, { x: 1000, y: 700, w: 60, h: 300 }];
  const e = createSoldier(800, GROUND_Y);
  for (let i = 0; i < 120; i++) stepSoldier(e, { ...NO_INPUT, moveX: 1 }, solids, PHYS.step);
  ok(e.x + e.w <= 1000 + 0.01, `went through the wall: right edge at ${e.x + e.w}`);
});

check('landing on a platform zeroes downward speed and reports the impact', () => {
  const solids = [{ x: 0, y: 800, w: 800, h: 40 }];
  const e = createSoldier(400, 500);
  let landed = null;
  for (let i = 0; i < 120; i++) {
    const c = stepSoldier(e, NO_INPUT, solids, PHYS.step);
    if (c.landed) {
      landed = c;
      break;
    }
  }
  ok(landed, 'never landed');
  near(e.y, 800 - SOLDIER.height, 0.01, 'resting on the platform');
  near(e.vy, 0, 1e-12, 'vy after landing');
  ok(landed.landedSpeed > 0, 'impact speed recorded');
});

// ----------------------------------------------------------------- camera
check('camera is clamped to the world bounds', () => {
  const cam = createCamera(WORLD, 1);
  updateCamera(cam, 10, 10, 800, 400);
  near(cam.x, 400, 1e-9, 'left edge x');
  near(cam.y, 200, 1e-9, 'top edge y');

  updateCamera(cam, WORLD.width - 5, WORLD.height - 5, 800, 400);
  near(cam.x, WORLD.width - 400, 1e-9, 'right edge x');
  near(cam.y, WORLD.height - 200, 1e-9, 'bottom edge y');

  updateCamera(cam, 1200, 600, 800, 400);
  near(cam.x, 1200, 1e-9, 'centre x');
  near(cam.y, 600, 1e-9, 'centre y');

  // a view wider than the world is centred instead of clamped off-world
  updateCamera(cam, 10, 10, WORLD.width + 500, WORLD.height + 500);
  near(cam.x, WORLD.width / 2, 1e-9, 'wide view x');
  near(cam.y, WORLD.height / 2, 1e-9, 'wide view y');
});

// ------------------------------------------------------------------ report
const failed = results.filter((r) => r[0] === 'FAIL');
for (const [status, name, detail] of results) {
  console.log(`${status}  ${name}${detail ? ` - ${detail}` : ''}`);
}
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exit(1);
