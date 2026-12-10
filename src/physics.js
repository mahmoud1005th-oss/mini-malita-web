// Soldier physics. Pure logic: no canvas, no DOM, so it can be run and tested
// in Node. Call stepSoldier once per fixed 1/60 s step.

import { PHYS, RULES, SOLDIER, WORLD } from './config.js';
import { moveAndCollide, isOnGround } from './collision.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const approach = (cur, target, maxDelta) => {
  if (cur < target) return Math.min(cur + maxDelta, target);
  if (cur > target) return Math.max(cur - maxDelta, target);
  return target;
};

export function createSoldier(x, y) {
  return {
    x,
    y,
    prevX: x,
    prevY: y,
    w: SOLDIER.width,
    h: SOLDIER.height,
    vx: 0,
    vy: 0,
    onGround: false,
    fuel: 1, // 0..1 tank
    hp: 100,
    maxHp: 100,
    facing: 1,
    aimAngle: 0,
    thrusting: false,
    takeoffArmed: true,
    pulseTimer: 0,
    landedSpeed: 0,
    fallDamage: 0,
    dead: false,
  };
}

/**
 * input: { moveX: -1..1, thrust: 0..1, aimAngle: radians }
 */
export function stepSoldier(e, input, solids, dt = PHYS.step) {
  e.prevX = e.x;
  e.prevY = e.y;

  e.onGround = isOnGround(e, solids, WORLD);
  if (e.onGround) e.takeoffArmed = true;

  const thrustStrength = clamp(input.thrust || 0, 0, 1);
  const thrustHeld = thrustStrength > PHYS.thrustDeadZone;
  const wantsThrust = thrustHeld && e.fuel > 0;
  e.thrusting = wantsThrust;

  // ---------- horizontal ----------
  const control = e.onGround
    ? 1
    : wantsThrust
      ? PHYS.airControlThrusting
      : PHYS.airControlFalling;
  const moveX = clamp(input.moveX || 0, -1, 1);

  if (Math.abs(moveX) > PHYS.moveDeadZone) {
    e.vx = approach(e.vx, moveX * PHYS.walk, PHYS.groundAccel * control * dt);
    e.facing = moveX > 0 ? 1 : -1;
  } else if (e.onGround) {
    e.vx *= PHYS.groundFrictionPerTick; // once per 1/60 s step
    if (Math.abs(e.vx) < 1) e.vx = 0;
  } else {
    e.vx *= PHYS.airFrictionPerTick;
  }
  e.vx = clamp(e.vx, -PHYS.walk, PHYS.walk);

  // ---------- vertical: jetpack or gravity ----------
  if (wantsThrust) {
    if (e.onGround && e.takeoffArmed) {
      // One-shot takeoff pulse: 610 px/s at the lightest press up to 1150 px/s
      // at full thrust. An impulse, so it may exceed maxRise; the window below
      // lets the burst play out before sustained thrust takes over.
      e.vy = -(
        PHYS.takeoffPulseMin +
        (PHYS.takeoffPulseMax - PHYS.takeoffPulseMin) * thrustStrength
      );
      e.takeoffArmed = false;
      e.onGround = false;
      e.pulseTimer = PHYS.takeoffPulseWindow;
    } else if (e.pulseTimer > 0) {
      // Still inside the burst: no extra thrust and no rise cap, gravity bleeds
      // it back down to the sustained limit.
      e.pulseTimer = Math.max(0, e.pulseTimer - dt);
      e.vy += PHYS.gravity * dt;
    } else {
      e.vy -= PHYS.jetThrust * dt;
      e.vy = Math.max(e.vy, -PHYS.maxRise);
    }
    // His rule: the jetpack never runs dry. With unlimited fuel the tank is
    // held full, so the HUD bar reads full and no flight is ever cut short.
    if (RULES.infiniteFuel) e.fuel = 1;
    else e.fuel = Math.max(0, e.fuel - PHYS.fuelDrainPerSecond * dt);
  } else {
    e.pulseTimer = 0;
    e.vy += PHYS.gravity * dt;
    if (e.vy > PHYS.terminalFall) e.vy = PHYS.terminalFall;
    // Fuel never refills while the button is held, only when it is released.
    if (!thrustHeld) {
      const refill = e.onGround
        ? 1 / PHYS.fuelRefillGroundSeconds
        : 1 / PHYS.fuelRefillAirSeconds;
      e.fuel = Math.min(1, e.fuel + refill * dt);
    }
  }

  // ---------- integrate, one axis at a time ----------
  const contact = moveAndCollide(e, solids, dt, WORLD);

  if (contact.landed) {
    e.landedSpeed = contact.landedSpeed;
    if (contact.landedSpeed > PHYS.lethalFall) {
      e.fallDamage = contact.landedSpeed;
      e.dead = true;
    }
  }
  if (contact.landed || contact.hitY || isOnGround(e, solids, WORLD)) e.onGround = true;

  return contact;
}
