// Mini Malita - stage 1 bootstrap.
//
// The loop: a fixed 1/60 s physics step driven by an accumulator, and a render
// that interpolates between the last two steps. On a 120 Hz phone the physics
// still advances 60 times a second, so the game does not run at double speed.

import { PHYS, RENDER, SOLDIER, RULES } from './config.js?v=10';
import { createFixedLoop } from './loop.js?v=10';
import { loadMap } from './maps.js?v=10';
import { createSoldier, stepSoldier } from './physics.js?v=10';
import { createCamera, updateCamera } from './camera.js?v=10';
import { createRenderer } from './render.js?v=10';
import { createInput } from './input.js?v=10';
import { createHud } from './hud.js?v=10';
import * as fx from './fx.js?v=10';
import * as audio from './audio.js?v=10';
import * as Weapons from './weapons.js?v=10';
import { cycleWeapon } from './weapons.js?v=10';
import * as Pickups from './pickups.js?v=10';
import * as Art from './art.js?v=10';
import * as Sprites from './sprites.js?v=10';
import * as Bots from './bots.js?v=10';
import * as Network from './network.js?v=10';

const canvas = document.getElementById('gameCanvas');
const map = loadMap();
const player = createSoldier(map.spawn.x, map.spawn.y);
const cam = createCamera(map.world);
const renderer = createRenderer(canvas);

const hud = createHud({
  hpFill: document.getElementById('hp-fill'),
  armourFill: document.getElementById('armour-fill'),
  fuelFill: document.getElementById('fuel-fill'),
  timerLabel: document.getElementById('timer-label'),
  statusText: document.getElementById('status-text'),
  debugText: document.getElementById('debug-text'),
  netChip: document.getElementById('net-chip'),
  feedBox: document.getElementById('kill-feed'),
  weaponLabel: document.getElementById('weapon-label'),
  ammoLabel: document.getElementById('ammo-label'),
  grenadeLabel: document.getElementById('grenade-label'),
  bannerBox: document.getElementById('banner'),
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
world.matchTimer = 15 * 60; // the match clock the HUD counts down from
// Roster: his ruling, 10 Dec. Ten named characters, inspired by the 24 cut
// images. The ten presets ARE the roster; the cut sprites stay in the repo as
// the style reference the presets are drawn toward, not as selectable entries.
Sprites.load();
const ROSTER = [...Art.CHARACTERS];
world.roster = ROSTER;
world.character = ROSTER[0];
Pickups.init(world);
Bots.init(world);
// A room code in the URL is the only thing that turns multiplayer on. Without
// one the game is exactly the single-player build, and network.js keeps it that
// way even if a room is asked for and the server cannot be reached.
const roomFromUrl = new URLSearchParams(location.search).get('room');
Network.init(world, roomFromUrl ? { room: roomFromUrl } : {});
fx.init(world);

// Browsers keep audio asleep until the player touches the screen.
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

let grenadeQueued = false;
const grenadeButton = document.getElementById('btn-grenade');
if (grenadeButton) {
  grenadeButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    grenadeQueued = true;
    grenadeButton.classList.add('active');
  });
  const release = () => grenadeButton.classList.remove('active');
  grenadeButton.addEventListener('pointerup', release);
  grenadeButton.addEventListener('pointercancel', release);
}
const charButton = document.getElementById('btn-char');
if (charButton) {
  charButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const i = ROSTER.indexOf(world.character);
    world.character = ROSTER[(i + 1) % ROSTER.length];
    fx.feed(world, world.character.name, 'info');
  });
}
const weaponButton = document.getElementById('btn-weapon');
if (weaponButton) {
  weaponButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    cycleWeapon(world);
  });
}

hud.setStatus('مرحلة 2: أسلحة وقتال');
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
  player.guard = RULES.shieldSeconds; // his rule: 3 s of protection after a respawn
  world.respawnTimer = 0;
}

// Screen position of the soldier, for mouse aim and for the render pass.
function focusOnScreen(alpha) {
  const px = player.prevX + (player.x - player.prevX) * alpha;
  const py = player.prevY + (player.y - player.prevY) * alpha;
  return {
    x: renderer.viewW / 2 + (px - cam.x) * renderer.zoom,
    y: renderer.viewH / 2 + (py - cam.y) * renderer.zoom,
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
    // while aiming the body follows the gun, not the last step
    player.facing = Math.cos(snap.aimAngle) >= 0 ? 1 : -1;
  } else {
    player.aimAngle = player.facing > 0 ? 0 : Math.PI;
    if (snap.moveX !== 0) player.facing = snap.moveX > 0 ? 1 : -1;
  }

  snap.grenade = grenadeQueued;
  grenadeQueued = false;

  stepSoldier(player, snap, world.solids, dt);

  if (player.guard > 0) player.guard = Math.max(0, player.guard - dt);

  world.time += dt;
  // The match clock runs whether or not the player is waiting to respawn.
  if (world.matchTimer > 0) world.matchTimer = Math.max(0, world.matchTimer - dt);
  Weapons.update(world, dt);
  Pickups.update(world, dt);
  Bots.update(world, dt);
  Network.update(world, dt);
  fx.step(world, dt);
  fx.stepFeed(world, dt);

  if (player.dead) {
    if (!world.respawnTimer) {
      world.respawnTimer = RULES.respawnSeconds; // his rule: 5 s, on the simulation clock
      world.score.deaths++;
      fx.feed(world, 'You were killed', 'bad');
      fx.smoke(world, player.x + player.w / 2, player.y + player.h / 2, 10, 'rgba(200,80,80,');
    } else {
      world.respawnTimer -= dt;
      if (world.respawnTimer <= 0) respawn();
    }
  }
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
  updateCamera(cam, focus.px, focus.py, renderer.viewW / renderer.zoom, renderer.viewH / renderer.zoom);

  renderer.draw({ player, solids: world.solids, cam, world }, alpha, frameTime);

  fpsAccum += frameTime;
  fpsFrames++;
  if (fpsAccum >= 0.4) {
    fps = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0;
    fpsFrames = 0;
  }
  hud.update(player, fps, world, frameTime);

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
