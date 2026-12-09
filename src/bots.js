// Bots.
//
// A bot runs the same physics.stepSoldier as the player, so it walks with the
// same acceleration, flies on the same fuel and collides the same way. Every
// timer here is in seconds and driven by the fixed step, so nothing keeps
// counting while the game is paused.

import { SOLDIER } from './config.js';
import { createSoldier, stepSoldier } from './physics.js';
import { lineBlocked } from './collision.js';
import { WEAPONS, spawnBullet, muzzlePoint } from './weapons.js';

// Spawn points in the stage-1 test arena; maps.js will supply these per map.
const SPAWNS = [
  { x: 1500, y: 760 },
  { x: 900, y: 560 },
  { x: 1950, y: 620 },
];

export function init(world) {
  world.bots = [];
  for (let i = 0; i < SPAWNS.length; i++) spawnBot(world, i);
}

function spawnBot(world, i) {
  const spot = SPAWNS[i % SPAWNS.length];
  const bot = createSoldier(spot.x, spot.y);
  bot.isBot = true;
  bot.hp = 100;
  bot.maxHp = 100;
  bot.dead = false;
  bot.weapon = WEAPONS[i % WEAPONS.length]; // a pool, so they are not identical
  bot.fireTimer = 1.2 + Math.random() * 1.2;
  bot.aimJitter = (Math.random() - 0.5) * 0.1;
  bot.aimTimer = 0.4 + Math.random() * 0.6;
  bot.respawnTimer = 0;
  bot.patrolDir = i % 2 === 0 ? 1 : -1;
  bot.patrolTimer = 1.5 + Math.random();
  world.bots[i] = bot;
  return bot;
}

export function update(world, dt) {
  const player = world.player;
  const bots = world.bots || [];

  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];

    if (bot.dead || bot.hp <= 0) {
      bot.respawnTimer -= dt; // simulation clock, never setTimeout
      if (bot.respawnTimer <= 0) spawnBot(world, i);
      continue;
    }

    const dx = player.x - player.w / 2 - bot.x;
    const dy = player.y - player.h / 2 - bot.y;
    const dist = Math.hypot(dx, dy);

    const input = {
      moveX: 0,
      thrust: 0,
      aimAngle: Math.atan2(dy, dx),
      firing: false,
      aimActive: true,
    };

    if (dist > 260) input.moveX = Math.sign(dx);
    else if (dist < 140) input.moveX = -Math.sign(dx);

    if (dy < -90 && bot.fuel > 0.15) input.thrust = 1; // the player is above: fly

    if (dist > 900) {
      bot.patrolTimer -= dt;
      if (bot.patrolTimer <= 0) {
        bot.patrolDir *= -1;
        bot.patrolTimer = 1.5 + Math.random() * 1.5;
      }
      input.moveX = bot.patrolDir;
      input.thrust = 0;
    }

    bot.aimAngle = input.aimAngle;
    // Bots are not aimbots: the error drifts, so a moving player is missed
    // often and an idle one is still hit.
    bot.aimTimer -= dt;
    if (bot.aimTimer <= 0) {
      bot.aimJitter = (Math.random() - 0.5) * 0.16;
      bot.aimTimer = 0.45 + Math.random() * 0.6;
    }
    bot.facing = Math.cos(bot.aimAngle) >= 0 ? 1 : -1; // body follows the gun

    bot.fireTimer -= dt;
    const guarded = player.guard > 0; // brief protection after a respawn
    if (!player.dead && !guarded && dist < 650 && bot.fireTimer <= 0) {
      const clear = !lineBlocked(
        bot.x + bot.w / 2,
        bot.y + bot.h / 2,
        player.x + player.w / 2,
        player.y + player.h / 2,
        world.solids
      );
      if (clear) {
        const m = muzzlePoint(bot);
        spawnBullet(world, m.x, m.y, m.angle + bot.aimJitter, bot.weapon, 'bot');
        bot.fireTimer = bot.weapon.fireInterval * (2.2 + Math.random() * 1.3);
      }
    }

    stepSoldier(bot, input, world.solids, dt);
  }
}

export function draw(ctx, world) {
  for (const bot of world.bots || []) {
    if (bot.dead || bot.hp <= 0) continue;
    const left = bot.x;
    const top = bot.y;

    if (bot.thrusting) {
      ctx.fillStyle = 'rgba(214, 219, 226, 0.35)';
      ctx.beginPath();
      ctx.arc(left + SOLDIER.width / 2, top + SOLDIER.height + 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#e05a5a';
    ctx.fillRect(left + 3, top + 14, SOLDIER.width - 6, SOLDIER.height - 24);
    ctx.fillRect(left + 6, top, SOLDIER.width - 12, 15);
    // visor and gun both look along the aim, never along the last step
    const aim = bot.aimAngle || 0;
    const ax = Math.cos(aim);
    const ay = Math.sin(aim);
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(left + SOLDIER.width / 2 + ax * 6 - 3, top + 4 + ay * 4, 6, 5);
    const m = muzzlePoint(bot);
    ctx.save();
    ctx.translate(m.cx + ax * 6, m.cy + ay * 6);
    ctx.rotate(aim);
    ctx.fillStyle = '#8b98a8';
    ctx.fillRect(0, -2, 16, 4);
    ctx.restore();

    // health pip above the head
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(left + 2, top - 8, SOLDIER.width - 4, 4);
    ctx.fillStyle = '#e05a5a';
    ctx.fillRect(left + 2, top - 8, ((SOLDIER.width - 4) * Math.max(0, bot.hp)) / bot.maxHp, 4);
  }
}
