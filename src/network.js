// Stage 5: LAN multiplayer over a hotspot, plus APK packaging.
//
// Contract is the same as weapons.js: init(world), update(world, dt),
// draw(ctx, world). Stage 5 hosts a room on the phone that opens the hotspot
// and broadcasts it, joins from other phones on the same Wi-Fi, and sends
// inputs rather than positions so every phone runs the same physics.

export const enabled = false;
export const role = 'offline'; // 'host' | 'client' once stage 5 lands

export function init(world) {
  world.net = { peers: [] };
}

export function update(world, dt) {}

export function draw(ctx, world) {}
