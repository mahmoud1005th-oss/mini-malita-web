// Stage 2: weapons, grenades and melee.
//
// main.js already calls init/update/draw here every step, so this file can be
// replaced with the real implementation and nothing else has to change.
// Contract:
//   init(world)          once, after the world exists
//   update(world, dt)    once per fixed 1/60 s step
//   draw(ctx, world)     once per rendered frame, inside the camera transform
// Stage 2 adds: bullets, muzzle flash, grenades (blue gas, touch), melee, the
// three-line aim already drawn in render.js, ammo-free firing.

export const enabled = false;

export function init(world) {
  world.weapons = { bullets: [], grenades: [], melee: null };
}

export function update(world, dt) {}

export function draw(ctx, world) {}
