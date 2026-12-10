// Weapon crates scattered on the map, the way Mini Militia lays them out: you
// walk over one, you get that weapon, and it comes back a few seconds later.
// Timers are per second on the fixed step, never setTimeout.

import * as fx from './fx.js';
import * as audio from './audio.js';
import { WEAPONS } from './weapons.js';
import { RULES } from './config.js';

const RESPAWN = 12; // seconds on the simulation clock

// y is the crate's centre; each one floats just above a platform top.
const CRATES = [
  { x: 500, y: 886, weapon: 'rifle' },
  { x: 1100, y: 686, weapon: 'shotgun' },
  { x: 1600, y: 886, weapon: 'rifle' },
  { x: 1560, y: 606, weapon: 'shotgun' },
  { x: 2020, y: 766, weapon: 'pistol' },
];

// His maps carry their own pickup list (health and shield) and their own
// platforms. Crates are placed on top of his platforms rather than at the test
// arena's coordinates, so nothing floats in mid air on a map he designed.
const CRATE_WEAPONS = ['rifle', 'shotgun', 'sniper', 'deagle'];

function cratesFromMap(map) {
  if (!map || !map.solids) return CRATES;
  const ledges = map.solids.filter(
    (p) => p.w < map.world.width - 100 && p.h < 100 && p.w > 200,
  );
  return ledges.slice(0, CRATE_WEAPONS.length).map((p, i) => ({
    x: p.x + p.w / 2,
    y: p.y - 14,
    weapon: CRATE_WEAPONS[i % CRATE_WEAPONS.length],
  }));
}

export function init(world) {
  const crates = world.map ? cratesFromMap(world.map) : CRATES;
  const mapPickups = (world.map && world.map.mapPickups) || [];
  world.pickups = [
    ...crates.map((c, i) => ({ ...c, kind: 'weapon', active: true, timer: 0, bob: i * 0.9 })),
    // His pickups: type hp or shield, at his coordinates.
    ...mapPickups.map((c, i) => ({
      x: c.x,
      y: c.y,
      kind: c.type === 'shield' ? 'shield' : 'hp',
      active: true,
      timer: 0,
      bob: (i + 1) * 1.3,
    })),
  ];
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
      if (c.kind === 'hp') {
        // His rule: a health pack is only picked up under 50%.
        if (p.hp >= p.maxHp * RULES.healthPackBelow) continue;
        p.hp = p.maxHp;
        c.active = false;
        c.timer = RESPAWN;
        audio.pickup();
        fx.feed(world, 'Health pack', 'good');
        continue;
      }
      if (c.kind === 'shield') {
        p.guard = RULES.shieldSeconds;
        c.active = false;
        c.timer = RESPAWN;
        audio.pickup();
        fx.feed(world, 'Shield', 'good');
        continue;
      }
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
    const tint = c.kind === 'hp' ? '#2ecc71' : c.kind === 'shield' ? '#ff3ea5' : w ? w.tint : '#ffffff';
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
