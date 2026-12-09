// Mini Malita - stage 1 bootstrap.
//
// The loop: a fixed 1/60 s physics step driven by an accumulator, and a render
// that interpolates between the last two steps. On a 120 Hz phone the physics
// still advances 60 times a second, so the game does not run at double speed.

import { PHYS, RENDER, SOLDIER } from './config.js';
import { createFixedLoop } from './loop.js';
import { loadMap } from './maps.js';
import { createSoldier, stepSoldier } from './physics.js';
import { createCamera, updateCamera } from './camera.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import * as Weapons from './weapons.js';
import * as Bots from './bots.js';
import * as Network from './network.js';

const canvas = document.getElementById('gameCanvas');
const map = loadMap();
const player = createSoldier(map.spawn.x, map.spawn.y);
const cam = createCamera(map.world);
const renderer = createRenderer(canvas);

const hud = createHud({
  hpFill: document.getElementById('hp-fill'),
  fuelFill: document.getElementById('fuel-fill'),
  statusText: document.getElementById('status-text'),
  debugText: document.getElementById('debug-text'),
});

const input = createInput({
  canvas,
  moveZone: document.getElementById('joy-move'),
  moveStick: document.getElementById('stick-move'),
  aimZone: document.getElementById('joy-aim'),
  aimStick: document.getElementById('stick-aim'),
  jetpackButton: document.getElementById('btn-jetpack'),
});

const world = {
  map,
  solids: map.solids,
  world: map.world,
  player,
  entities: [],
  time: 0,
  camera: cam,
};

Weapons.init(world);
Bots.init(world);
Network.init(world);

hud.setStatus('المرحلة 1: الفيزياء والطيران');
const mapLabel = document.getElementById('map-name');
if (mapLabel) mapLabel.textContent = map.name;

function respawn() {
  player.x = map.spawn.x;
  player.y = map.spawn.y;
  player.prevX = player.x;
  player.prevY = player.y;
  player.vx = 0;
  player.vy = 0;
  player.fuel = 1;
  player.hp = player.maxHp;
  player.dead = false;
  player.fallDamage = 0;
}

// Screen position of the soldier, for mouse aim and for the render pass.
function focusOnScreen(alpha) {
  const px = player.prevX + (player.x - player.prevX) * alpha;
  const py = player.prevY + (player.y - player.prevY) * alpha;
  return {
    x: renderer.viewW / 2 + (px - cam.x) * RENDER.zoom,
    y: renderer.viewH / 2 + (py - cam.y) * RENDER.zoom,
    px,
    py,
  };
}

function step(dt) {
  const focus = focusOnScreen(1);
  const snap = input.sample(focus.x, focus.y);
  world.input = snap;

  if (snap.aimActive) {
    player.aimAngle = snap.aimAngle;
  } else {
    player.aimAngle = player.facing > 0 ? 0 : Math.PI;
  }
  if (snap.moveX !== 0) player.facing = snap.moveX > 0 ? 1 : -1;

  stepSoldier(player, snap, world.solids, dt);

  world.time += dt;
  Weapons.update(world, dt);
  Bots.update(world, dt);
  Network.update(world, dt);

  if (player.dead) respawn();
}

const loop = createFixedLoop(step);
let last = performance.now() / 1000;
let fps = 60;
let fpsAccum = 0;
let fpsFrames = 0;

function frame(nowMs) {
  const now = nowMs / 1000;
  const frameTime = now - last;
  last = now;

  const alpha = loop.advance(frameTime);
  const focus = focusOnScreen(alpha);
  updateCamera(cam, focus.px, focus.py, renderer.viewW / RENDER.zoom, renderer.viewH / RENDER.zoom);

  renderer.draw({ player, solids: world.solids, cam, world }, alpha, frameTime);

  fpsAccum += frameTime;
  fpsFrames++;
  if (fpsAccum >= 0.4) {
    fps = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0;
    fpsFrames = 0;
  }
  hud.update(player, fps);

  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    loop.reset();
    last = performance.now() / 1000;
  }
});

// Handy while testing on a phone: open the browser console, or call
// __miniGame.reset() to drop the soldier back on the spawn point.
window.__miniGame = {
  world,
  player,
  cam,
  renderer,
  input,
  PHYS,
  SOLDIER,
  reset: respawn,
  get fps() {
    return fps;
  },
};

requestAnimationFrame((t) => {
  last = t / 1000;
  frame(t);
});
