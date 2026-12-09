// Weapon crates scattered on the map, the way Mini Militia lays them out: you
// walk over one, you get that weapon, and it comes back a few seconds later.
// Timers are per second on the fixed step, never setTimeout.

import * as fx from './fx.js';
import * as audio from './audio.js';
import { WEAPONS } from './weapons.js';

const RESPAWN = 12; // seconds on the simulation clock

// y is the crate's centre; each one floats just above a platform top.
const CRATES = [
  { x: 500, y: 886, weapon: 'rifle' },
  { x: 1100, y: 686, weapon: 'shotgun' },
  { x: 1600, y: 886, weapon: 'rifle' },
  { x: 1560, y: 606, weapon: 'shotgun' },
  { x: 2020, y: 766, weapon: 'pistol' },
];

export function init(world) {
  world.pickups = CRATES.map((c, i) => ({ ...c, active: true, timer: 0, bob: i * 0.9 }));
}

function weaponById(id) {
  return WEAPONS.find((w) => w.id === id) || null;
}

export function update(world, dt) {
  if (!world.pickups || !world.player) return;
  const p = world.player;
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;

  for (const c of world.pickups) {
    c.bob += dt * 2;
    if (!c.active) {
      c.timer -= dt;
      if (c.timer <= 0) c.active = true;
      continue;
    }
    if (p.dead) continue;
    if (px > c.x - 20 && px < c.x + 20 && py > c.y - 24 && py < c.y + 24) {
      const w = weaponById(c.weapon);
      if (!w) continue;
      c.active = false;
      c.timer = RESPAWN;
      world.weapons.index = WEAPONS.indexOf(w);
      world.weapons.cooldown = 0.15;
      audio.pickup();
      fx.sparks(world, c.x, c.y, 6, w.tint);
      fx.feed(world, `Picked up ${w.name}`, 'good');
    }
  }
}

export function draw(ctx, world) {
  if (!world.pickups) return;
  for (const c of world.pickups) {
    if (!c.active) continue;
    const w = weaponById(c.weapon);
    const tint = w ? w.tint : '#ffffff';
    const y = c.y + Math.sin(c.bob) * 2;
    ctx.save();
    ctx.translate(c.x, y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(-13, 10, 26, 5);
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(-13, -9, 26, 18);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -9, 26, 18);
    ctx.fillStyle = tint;
    ctx.fillRect(-8, -3, 16, 5);
    ctx.restore();
  }
}
