// Mini Malita - stage 1 config
//
// Every motion number is in pixels per second (px/s) or pixels per second
// squared (px/s^2), measured on a 48 px tall soldier. If you change
// SOLDIER.height, lin() rescales every px/s and px/s^2 by height/48, so the
// feel stays the same at any soldier size. Unitless values (friction,
// multipliers, seconds) are never scaled.

// His rules, stated by him, in one place so a later module cannot quietly
// overwrite one of them. Each is applied where the comment names.
export const RULES = {
  hitsToDie: 3, // every normal weapon does 34: 34 x 3 = 102
  normalDamage: 34,
  oneShotWeapons: ['sniper'], // melee and explosions one-shot too (see weapons.js)
  explosionDamage: 150, // no falloff: a grenade inside its radius kills
  fastInterval: 0.12, // every weapon is fast ...
  desertEagleInterval: 0.5, // ... except the Desert Eagle, at 500 ms
  infiniteFuel: true, // jetpack never runs dry
  infiniteAmmo: true, // no reload, no magazine
  infiniteGrenades: true,
  healthPackBelow: 0.5, // a health pack is only picked up under 50%
  respawnSeconds: 5,
  shieldSeconds: 3, // protection after a respawn
};

export const SOLDIER = { width: 28, height: 48 };

// height / 48 - the tuning reference height
export const SCALE = SOLDIER.height / 48;

const lin = (v) => v * SCALE; // px/s, px/s^2, px
const plain = (v) => v; // unitless

export const WORLD = { width: 2400, height: 1200 };

export const PHYS = {
  // Fixed physics step. Everything below is applied per step, never per
  // rendered frame, so a 60 Hz phone and a 120 Hz phone run the same game.
  step: 1 / 60,
  maxStepsPerFrame: 5,

  gravity: lin(2100),
  jetThrust: lin(3500),
  thrustToGravity: 3500 / 2100, // 1.667 - this ratio is the feel; tune it here
  maxRise: lin(900),
  takeoffPulseMin: lin(610),
  takeoffPulseMax: lin(1150),
  // The takeoff pulse is an impulse, so it is allowed to exceed maxRise while it
  // plays out. Sustained thrust is capped at maxRise.
  takeoffPulseWindow: plain(0.15),

  fuelSeconds: plain(5.0),
  fuelDrainPerSecond: 1 / 5.0, // full tank in 5 s of thrust
  fuelRefillGroundSeconds: plain(6.0),
  fuelRefillAirSeconds: plain(12.0),

  walk: lin(420), // his number, chosen over the 160-190 px/s the reference footage reads
  groundAccel: lin(1900),
  groundFrictionPerTick: plain(0.8), // per 1/60 s tick, applied once per fixed step
  airFrictionPerTick: plain(0.99),
  airControlThrusting: plain(0.85),
  airControlFalling: plain(0.55),

  terminalFall: lin(1300),
  lethalFall: lin(2000),

  moveDeadZone: 0.15,
  thrustDeadZone: 0.25,
};

export const RENDER = {
  zoom: 1.5, // the soldier is ~7% of the screen height, the Mini Militia framing
  aimLines: 3, // three short lines from the muzzle; the laser is the optional setting
  aimLineLength: 30,
  aimLineGap: 9,
  laser: false,
  smoke: true, // the jetpack leaves smoke from the boots, not fire
  smokeInterval: 0.035, // seconds between puffs while thrusting
  smokeLife: 0.55,
};
