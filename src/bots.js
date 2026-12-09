// Stage 4: bots.
//
// Contract is the same as weapons.js: init(world), update(world, dt),
// draw(ctx, world). Bots reuse physics.stepSoldier with their own input object,
// so a bot walks, flies and collides exactly like the player.

export const enabled = false;

export function init(world) {
  world.bots = [];
}

export function update(world, dt) {}

export function draw(ctx, world) {}
