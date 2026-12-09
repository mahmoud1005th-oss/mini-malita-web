// Maps. Stage 1 ships one test arena; stage 3 replaces the contents of this
// file with the real maps (Outpost, Catacombs, Snow, Jungle) and supply crates.
// Solids are plain rectangles: { x, y, w, h }.

import { WORLD } from './config.js';

export function buildTestArena() {
  const solids = [
    { x: 0, y: WORLD.height - 50, w: WORLD.width, h: 50 }, // floor
    { x: 0, y: 0, w: WORLD.width, h: 40 }, // ceiling
    { x: 0, y: 0, w: 40, h: WORLD.height }, // left wall
    { x: WORLD.width - 40, y: 0, w: 40, h: WORLD.height }, // right wall

    // two touching platforms: the seam is the old stuck-spot
    { x: 300, y: 900, w: 400, h: 25 },
    { x: 700, y: 900, w: 400, h: 25 },

    { x: 850, y: 700, w: 450, h: 25 },
    { x: 1500, y: 900, w: 400, h: 25 },
    { x: 1450, y: 620, w: 260, h: 25 },
    { x: 1900, y: 780, w: 300, h: 25 },

    // a tall block to test side collisions
    { x: 1150, y: 1000, w: 90, h: 200 },
    { x: 1900, y: 1000, w: 60, h: 200 },
  ];

  return {
    name: 'test-arena',
    world: WORLD,
    solids,
    spawn: { x: 400, y: 700 },
  };
}

export function loadMap() {
  return buildTestArena();
}
