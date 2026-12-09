// Headless checks for weapons and bots. Run: node test/combat.test.mjs

import { PHYS, SOLDIER } from '../src/config.js';
import { createSoldier } from '../src/physics.js';
import { lineBlocked } from '../src/collision.js';
import * as Weapons from '../src/weapons.js';
import * as Bots from '../src/bots.js';

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push(['PASS', name]);
  } catch (err) {
    results.push(['FAIL', name, err.message]);
  }
}
function ok(cond, msg) {
  if (!cond) throw new Error(msg);
}

const FLOOR = [{ x: 0, y: 1000, w: 2400, h: 200 }];
const WALL = [{ x: 600, y: 700, w: 40, h: 300 }];

function makeWorld(solids = FLOOR) {
  const player = createSoldier(400, 900);
  player.hp = 100;
  const world = { solids, player, input: { moveX: 0, thrust: 0, aimAngle: 0, firing: false, aimActive: false } };
  Weapons.init(world);
  Bots.init(world);
  return world;
}

check('line of sight is blocked by a wall and clear without one', () => {
  ok(lineBlocked(400, 850, 800, 850, WALL) === true, 'should be blocked through the wall');
  ok(lineBlocked(400, 850, 500, 850, WALL) === false, 'should be clear on the near side');
});

check('one trigger pull spawns one bullet for a single-shot weapon', () => {
  const world = makeWorld();
  world.player.aimAngle = 0;
  world.input.firing = true;
  Weapons.update(world, PHYS.step);
  ok(world.weapons.bullets.length === 1, `bullets: ${world.weapons.bullets.length}`);
});

check('a shotgun blast carries damage per pellet, not in total', () => {
  const world = makeWorld();
  world.weapons.index = 2; // shotgun
  world.player.aimAngle = 0;
  world.input.firing = true;
  Weapons.update(world, PHYS.step);
  const bullets = world.weapons.bullets;
  ok(bullets.length === 6, `pellets: ${bullets.length}`);
  const total = bullets.reduce((sum, b) => sum + b.damage, 0);
  ok(total === 66, `total damage: ${total}`);
});

check('fire rate is per second: 5 s of holding gives the expected shot count', () => {
  const world = makeWorld();
  world.player.aimAngle = Math.PI / 2; // straight down into the floor, bullets die fast
  world.input.firing = true;
  let shots = 0;
  const before = world.weapons.bullets.length;
  for (let i = 0; i < 300; i++) {
    const count = world.weapons.bullets.length;
    Weapons.update(world, PHYS.step);
    if (world.weapons.bullets.length > count) shots++;
  }
  // pistol fires every 0.2 s, so 5 s is about 25 shots
  ok(shots >= 24 && shots <= 26, `shots in 5 s: ${shots} (bullets before: ${before})`);
});

check('a player bullet damages a bot once and is removed', () => {
  const world = makeWorld();
  const bot = world.bots[0];
  bot.x = 500;
  bot.y = 900;
  bot.hp = 100;
  Weapons.spawnBullet(world, bot.x + 5, bot.y + 20, 0, { speed: 1500, damage: 26, life: 1, tint: '#fff' }, 'player');
  for (let i = 0; i < 10; i++) Weapons.update(world, PHYS.step);
  ok(bot.hp === 74, `bot hp: ${bot.hp}`);
  ok(world.weapons.bullets.length === 0, `bullets left: ${world.weapons.bullets.length}`);
});

check('a bot dies, then respawns on the simulation clock', () => {
  const world = makeWorld();
  const bot = world.bots[0];
  bot.hp = 10;
  Weapons.spawnBullet(world, bot.x + 5, bot.y + 20, 0, { speed: 1500, damage: 26, life: 1, tint: '#fff' }, 'player');
  for (let i = 0; i < 10; i++) Weapons.update(world, PHYS.step);
  ok(bot.dead === true, 'bot should be dead');
  ok(world.weapons.kills === 1, `kills: ${world.weapons.kills}`);
  for (let i = 0; i < 160; i++) Bots.update(world, PHYS.step); // 2.6 s
  ok(world.bots[0].dead === false && world.bots[0].hp === 100, 'bot should be back');
});

check('bots do not fire through a wall', () => {
  const world = makeWorld(WALL);
  const bot = world.bots[0];
  bot.x = 400;
  bot.y = 850;
  bot.fireTimer = 0;
  world.player.x = 800;
  world.player.y = 850;
  const before = world.weapons.bullets.length;
  Bots.update(world, PHYS.step);
  ok(world.weapons.bullets.length === before, 'fired through the wall');
});

check('a bot flies when the player is above it', () => {
  const world = makeWorld();
  const bot = world.bots[0];
  bot.x = 400;
  bot.y = 900;
  world.player.x = 430;
  world.player.y = 500;
  for (let i = 0; i < 30; i++) Bots.update(world, PHYS.step);
  ok(bot.y < 900, `bot did not climb, y=${bot.y}`);
});

check('bots step through the shared physics without throwing', () => {
  const world = makeWorld();
  for (let i = 0; i < 600; i++) {
    Weapons.update(world, PHYS.step);
    Bots.update(world, PHYS.step);
  }
  for (const bot of world.bots) {
    ok(Number.isFinite(bot.x) && Number.isFinite(bot.y), 'bot position went non-finite');
    ok(bot.y + bot.h <= 1000 + 0.5, `bot fell through the floor: y=${bot.y}`);
  }
});



// ---- combat layer: grenades, ricochet limit, feed ----
import * as fx from '../src/fx.js';
import * as Pickups from '../src/pickups.js';

check('a thrown grenade exists and a blast damages a bot inside its radius', () => {
  const world = makeWorld();
  fx.init(world);
  world.player.aimAngle = 0;
  ok(Weapons.throwGrenade(world, world.player, 0) === true, 'grenade should throw');
  ok(world.weapons.grenades.length === 1, 'grenade should exist');

  const bot = world.bots[0];
  bot.x = 600;
  bot.y = 900;
  bot.hp = 100;
  world.weapons.grenades.push({ x: 610, y: 910, vx: 0, vy: 0, fuse: 0.05, owner: 'player' });
  for (let i = 0; i < 10; i++) Weapons.update(world, PHYS.step);
  ok(bot.hp < 100, `bot should be damaged, hp=${bot.hp}`);
});

check('a bullet bounces at most once and then is consumed', () => {
  const world = makeWorld([{ x: 0, y: 0, w: 2400, h: 40 }, { x: 0, y: 1000, w: 2400, h: 200 }]);
  fx.init(world);
  Weapons.spawnBullet(world, 500, 500, -Math.PI / 2, { speed: 1500, damage: 10, life: 4, tint: '#fff' }, 'player');
  let steps = 0;
  while (world.weapons.bullets.length > 0 && steps < 600) {
    Weapons.update(world, PHYS.step);
    steps++;
  }
  ok(world.weapons.bullets.length === 0, 'bullet never died: it is bouncing forever');
  ok(steps < 600, 'bullet should be gone well inside 10 s');
});

check('kill feed entries are created and expire on the sim clock', () => {
  const world = makeWorld();
  fx.init(world);
  fx.feed(world, 'You killed a bot', 'good');
  ok(world.feed.length === 1, 'feed should have one line');
  for (let i = 0; i < 260; i++) fx.stepFeed(world, PHYS.step); // 4.3 s
  ok(world.feed.length === 0, 'feed line should have expired');
});

check('walking over a crate gives that weapon and the crate respawns', () => {
  const world = makeWorld();
  fx.init(world);
  Pickups.init(world);
  const crate = world.pickups[1]; // shotgun crate
  world.player.x = crate.x - world.player.w / 2;
  world.player.y = crate.y - world.player.h / 2;
  Pickups.update(world, PHYS.step);
  ok(Weapons.currentWeapon(world).id === 'shotgun', `weapon is ${Weapons.currentWeapon(world).id}`);
  ok(crate.active === false, 'crate should be taken');
  world.player.x = 100; // walk away so the respawn is not grabbed on the spot
  for (let i = 0; i < 13 * 60; i++) Pickups.update(world, PHYS.step);
  ok(crate.active === true, 'crate should come back after 12 s');
});

check('bullets leave the gun at chest height, not from the feet', () => {
  const world = makeWorld();
  const p = world.player;
  p.aimAngle = 0;
  p.x = 500;
  p.y = 900; // centre of the soldier; feet are at 924
  world.input.firing = true;
  Weapons.update(world, PHYS.step);
  const b = world.weapons.bullets[0];
  ok(!!b, 'no bullet');
  ok(b.y < p.y, `bullet y ${b.y.toFixed(1)} should be above the centre ${p.y}`);
  ok(b.y > p.y - 20, `bullet y ${b.y.toFixed(1)} should still be on the body`);
  ok(b.x > p.x + 10, `bullet x ${b.x.toFixed(1)} should start out past the body`);
});

check('the muzzle point is the same one the gun is drawn from', () => {
  const m = Weapons.muzzlePoint({ x: 500, y: 900, aimAngle: 0 });
  ok(Math.abs(m.x - (500 + Weapons.MUZZLE_LENGTH)) < 0.001, `muzzle x ${m.x}`);
  ok(m.y < 900 && m.y > 900 - 12, `muzzle y ${m.y} should sit at chest height`);
  const down = Weapons.muzzlePoint({ x: 500, y: 900, aimAngle: Math.PI / 2 });
  ok(down.y > m.y, 'aiming down must move the muzzle down');
});

const failed = results.filter((r) => r[0] === 'FAIL');
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? ` - ${d}` : ''}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exit(1);
