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
import * as Art from './art.js';
import * as Sprites from './sprites.js';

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
  bot.sprite = Sprites.FRAMES[(i * 5 + 3) % Sprites.FRAMES.length].id; // stable per bot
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

    // His sheets hold one pose per character, so a bot drawn from a sheet is a
    // still picture unless the draw adds the motion. It bobs on the footfall,
    // leans into the direction of travel and squashes slightly on the stride,
    // all pivoted on his feet so he stays planted on the surface.
    const bspd = Math.abs(bot.vx);
    const bphase = (Date.now() / 1000) * Math.min(3.1, 0.9 + bspd / 200) * Math.PI * 2;
    const bhop = (!bot.thrusting && bot.onGround) ? Math.abs(Math.sin(bphase)) * Math.min(2.2, bspd / 180) : 0;
    const pivotX = left + SOLDIER.width / 2;
    const pivotY = top + SOLDIER.height;
    const squash = 1 - Math.min(0.05, bspd / 8000) * Math.abs(Math.cos(bphase));
    ctx.save();
    ctx.translate(pivotX, pivotY - bhop);
    ctx.rotate(Math.max(-0.09, Math.min(0.09, bot.vx / 4200)));
    ctx.scale(1, squash);
    ctx.translate(-pivotX, -pivotY);
    const botSprite = !!(bot.sprite && Sprites.isReady() &&
      Sprites.drawEntity(ctx, bot, left, top, SOLDIER.height, {
        dt: world.stepDt || 1 / 60,
        flying: !!bot.thrusting || !bot.onGround,
        firing: bot.fireTimer > (bot.weapon ? bot.weapon.fireInterval : 0) * 2,
        weapon: bot.weapon,
      }));
    ctx.restore();
    if (!botSprite) {
      const ART_FEET = 25;
      const ART_TOP = -34;
      const artScale = SOLDIER.height / (ART_FEET - ART_TOP);
      Art.drawSoldier(ctx, {
      x: left + SOLDIER.width / 2,
      y: top + SOLDIER.height - ART_FEET * artScale,
      scale: artScale,
      angle: bot.aimAngle || 0,
      vx: bot.vx,
      vy: bot.vy,
      flying: !!bot.thrusting || !bot.onGround,
      firing: false,
      weapon: (bot.weapon && bot.weapon.name) || 'M4A1',
      cfg: null,
      isBot: true,
      });
    }

    // health pip above the head
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(left + 2, top - 8, SOLDIER.width - 4, 4);
    ctx.fillStyle = '#e05a5a';
    ctx.fillRect(left + 2, top - 8, ((SOLDIER.width - 4) * Math.max(0, bot.hp)) / bot.maxHp, 4);
  }
}
