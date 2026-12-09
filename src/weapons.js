// Weapons: firing, bullets, grenades, damage.
//
// Every timing number is per second (fireInterval, fuse, bullet speed, lifetime)
// and the fixed 1/60 s step converts it, so the same weapon does the same damage
// on a 60 Hz phone and a 120 Hz one.
//
// Damage lives on the weapon, once per pellet, not on the spawned bullet: a
// shotgun blast of 6 pellets is 6 x its damage, not the total spread across
// them. A bullet is removed on the hit that lands, so damage can never apply
// twice. A bullet bounces off a wall at most once (a grazing ricochet) and is
// consumed on the next contact, so nothing bounces forever.

import { SOLDIER } from './config.js';
import { lineBlocked, segmentHitsRect } from './collision.js';
import * as fx from './fx.js';
import * as audio from './audio.js';

export const WEAPONS = [
  { id: 'pistol', name: 'Pistol', damage: 26, pellets: 1, fireInterval: 0.2, speed: 1500, spread: 0.015, life: 0.9, tint: '#ffd166' },
  { id: 'rifle', name: 'Rifle', damage: 15, pellets: 1, fireInterval: 0.1, speed: 1900, spread: 0.035, life: 0.9, tint: '#9ae6b4' },
  { id: 'shotgun', name: 'Shotgun', damage: 11, pellets: 6, fireInterval: 0.75, speed: 1300, spread: 0.13, life: 0.6, tint: '#f6ad55' },
];

// His mod rules, kept behind a toggle instead of baked in.
export const MOD = {
  enabled: false,
  damage: 34, // 34 x 3 = 102, so three hits kill
  fireInterval: 0.045,
  infiniteGrenades: true, // grenades are free either way in this build
};

const GRENADE = {
  fuse: 1.6,
  radius: 150,
  damage: 85,
  throwSpeed: 620,
  gravity: 2100,
  cooldown: 1.2,
};

export function init(world) {
  world.weapons = {
    bullets: [],
    grenades: [],
    cooldown: 0,
    grenadeCooldown: 0,
    index: 0,
    kills: 0,
  };
  world.feed = [];
  world.score = world.score || { kills: 0, deaths: 0 };
}

export function currentWeapon(world) {
  return WEAPONS[world.weapons.index % WEAPONS.length];
}

export function cycleWeapon(world) {
  world.weapons.index = (world.weapons.index + 1) % WEAPONS.length;
  world.weapons.cooldown = 0.15;
  audio.pickup();
  fx.feed(world, `Weapon: ${currentWeapon(world).name}`, 'info');
}

// One definition of where the gun ends. entity.x / entity.y is the soldier's
// CENTRE (physics and render agree on that), so the gun sits at chest height
// and points along the aim. Bullets, the muzzle flash, the casings, the aim
// lines and the drawn gun all read this, so they can never drift apart.
export const MUZZLE_LENGTH = 16; // his hands sit 6 to 16 px out from the centre

export function muzzlePoint(entity) {
  const angle = entity.aimAngle || 0;
  const cx = entity.x;
  const cy = entity.y + 3; // his art holds the gun at belly height
  return {
    x: cx + Math.cos(angle) * MUZZLE_LENGTH,
    y: cy + Math.sin(angle) * MUZZLE_LENGTH,
    cx,
    cy,
    angle,
  };
}

export function spawnBullet(world, x, y, angle, weapon, owner) {
  world.weapons.bullets.push({
    x,
    y,
    vx: Math.cos(angle) * weapon.speed,
    vy: Math.sin(angle) * weapon.speed,
    damage: MOD.enabled ? MOD.damage : weapon.damage,
    life: weapon.life,
    owner,
    tint: weapon.tint,
    bounces: 1,
  });
}

function fire(world, entity, weapon, owner) {
  const m = muzzlePoint(entity);
  const angle = m.angle;
  for (let i = 0; i < weapon.pellets; i++) {
    const jitter = (Math.random() - 0.5) * 2 * weapon.spread;
    spawnBullet(world, m.x, m.y, angle + jitter, weapon, owner);
  }
  fx.muzzleFlash(world, m.x, m.y, angle, weapon.tint);
  fx.casing(world, m.cx, m.cy, entity.facing || 1);
  if (owner === 'player') audio.shot(weapon.id);
}

function hitsEntity(x1, y1, x2, y2, e) {
  return segmentHitsRect(x1, y1, x2, y2, e);
}

// Which axis did this bullet cross to reach the wall? Used for a cheap ricochet.
function bounceAxis(px, py, b) {
  const hitX = lineBlocked(px, py, b.x, py, b.solids || []);
  const hitY = lineBlocked(px, py, px, b.y, b.solids || []);
  return { hitX, hitY };
}

export function throwGrenade(world, entity, angle) {
  const w = world.weapons;
  if (w.grenadeCooldown > 0) return false;
  w.grenadeCooldown = GRENADE.cooldown;
  const m = muzzlePoint(entity);
  const cx = m.x;
  const cy = m.y;
  w.grenades.push({
    x: cx + Math.cos(angle) * 22,
    y: cy + Math.sin(angle) * 22,
    vx: Math.cos(angle) * GRENADE.throwSpeed,
    vy: Math.sin(angle) * GRENADE.throwSpeed - 120,
    fuse: GRENADE.fuse,
    owner: entity.isBot ? 'bot' : 'player',
  });
  audio.pickup();
  return true;
}

function explode(world, g) {
  const cx = g.x;
  const cy = g.y;
  fx.sparks(world, cx, cy, 26, '#ffb347', 420);
  fx.smoke(world, cx, cy, 14, 'rgba(120,120,120,');
  fx.shake(world, 12);
  audio.explosion();

  const player = world.player;
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;
  if (!player.dead && Math.hypot(pcx - cx, pcy - cy) < GRENADE.radius) {
    const falloff = 1 - Math.hypot(pcx - cx, pcy - cy) / GRENADE.radius;
    player.hp -= GRENADE.damage * falloff;
    audio.hurt();
    if (player.hp <= 0) {
      player.hp = 0;
      player.dead = true;
    }
  }

  for (const bot of world.bots || []) {
    if (bot.dead || bot.hp <= 0) continue;
    const bx = bot.x + bot.w / 2;
    const by = bot.y + bot.h / 2;
    const d = Math.hypot(bx - cx, by - cy);
    if (d < GRENADE.radius) {
      bot.hp -= GRENADE.damage * (1 - d / GRENADE.radius);
      if (bot.hp <= 0) {
        bot.dead = true;
        bot.respawnTimer = 2.5;
        world.weapons.kills++;
        world.score.kills++;
        fx.feed(world, 'You blew up a bot', 'good');
      }
    }
  }
}

function stepGrenades(world, dt) {
  const w = world.weapons;
  for (let i = w.grenades.length - 1; i >= 0; i--) {
    const g = w.grenades[i];
    g.fuse -= dt;
    g.vy += GRENADE.gravity * dt;

    const nx = g.x + g.vx * dt;
    const ny = g.y + g.vy * dt;
    const hitX = lineBlocked(g.x, g.y, nx, g.y, world.solids);
    const hitY = lineBlocked(g.x, g.y, g.x, ny, world.solids);
    if (hitX) g.vx *= -0.45;
    else g.x = nx;
    if (hitY) {
      g.vy *= -0.42;
      g.vx *= 0.7;
    } else g.y = ny;

    if (g.fuse <= 0) {
      explode(world, g);
      w.grenades.splice(i, 1);
    }
  }
}

export function update(world, dt) {
  const w = world.weapons;
  const player = world.player;
  const snap = world.input || {};

  if (w.cooldown > 0) w.cooldown -= dt;
  if (w.grenadeCooldown > 0) w.grenadeCooldown -= dt;

  const weapon = currentWeapon(world);
  if (snap.firing && !player.dead && w.cooldown <= 0) {
    fire(world, player, weapon, 'player');
    w.cooldown = MOD.enabled ? MOD.fireInterval : weapon.fireInterval;
  }
  if (snap.grenade && !player.dead) throwGrenade(world, player, player.aimAngle);

  stepGrenades(world, dt);

  const bullets = w.bullets;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    const px = b.x;
    const py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    let dead = b.life <= 0;

    if (!dead && lineBlocked(px, py, b.x, b.y, world.solids)) {
      // one grazing bounce, then gone
      if (b.bounces > 0) {
        const hitX = lineBlocked(px, py, b.x, py, world.solids);
        const hitY = lineBlocked(px, py, px, b.y, world.solids);
        if (hitX) b.vx *= -0.55;
        if (hitY) b.vy *= -0.55;
        if (!hitX && !hitY) b.vx *= -0.55;
        b.x = px;
        b.y = py;
        b.bounces -= 1;
        fx.sparks(world, px, py, 5, '#ffd166', 200);
      } else {
        fx.sparks(world, b.x, b.y, 4, '#c9c9c9', 160);
        dead = true;
      }
    }

    if (!dead && b.owner === 'player') {
      for (const bot of world.bots || []) {
        if (bot.dead || bot.hp <= 0) continue;
        if (hitsEntity(px, py, b.x, b.y, bot)) {
          bot.hp -= b.damage;
          fx.sparks(world, b.x, b.y, 4, '#ff6b6b', 180);
          audio.hit();
          if (bot.hp <= 0) {
            bot.dead = true;
            bot.respawnTimer = 2.5; // seconds on the simulation clock
            w.kills++;
            world.score.kills++;
            fx.feed(world, 'You killed a bot', 'good');
          }
          dead = true;
          break;
        }
      }
    } else if (!dead && b.owner === 'bot' && !player.dead) {
      if (hitsEntity(px, py, b.x, b.y, player)) {
        player.hp -= b.damage;
        fx.sparks(world, b.x, b.y, 4, '#ff6b6b', 180);
        audio.hurt();
        fx.shake(world, 3);
        if (player.hp <= 0) {
          player.hp = 0;
          player.dead = true;
        }
        dead = true;
      }
    }

    if (dead) bullets.splice(i, 1);
  }
}

export function draw(ctx, world) {
  const w = world.weapons;
  if (!w) return;
  for (const b of w.bullets) {
    ctx.strokeStyle = b.tint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.008, b.y - b.vy * 0.008);
    ctx.stroke();
  }
  for (const g of w.grenades) {
    ctx.fillStyle = '#4a5568';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = g.fuse < 0.5 ? '#ff6b6b' : '#f6e05e';
    ctx.fillRect(g.x - 1.5, g.y - 9, 3, 4);
  }
}
