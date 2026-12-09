// Fixed-timestep loop with an accumulator.
//
// Physics always advances in whole 1/60 s steps no matter how often the screen
// paints. A 120 Hz phone gets twice as many frames but the same number of
// steps, so nothing moves twice as fast. Rendering interpolates between the two
// most recent steps using the leftover accumulator (alpha).

import { PHYS } from './config.js';

export function createFixedLoop(stepFn, { step = PHYS.step, maxSteps = PHYS.maxStepsPerFrame } = {}) {
  let acc = 0;

  function advance(frameTime) {
    // After a tab switch or a stall, do not try to catch up: cap the catch-up.
    if (frameTime > 0.25) frameTime = 0.25;
    acc += frameTime;

    let steps = 0;
    while (acc >= step && steps < maxSteps) {
      stepFn(step);
      acc -= step;
      steps++;
    }
    // Ran out of catch-up budget: drop the backlog instead of spiralling.
    if (steps === maxSteps) acc = 0;

    return acc / step;
  }

  return {
    advance,
    reset() {
      acc = 0;
    },
    get alpha() {
      return acc / step;
    },
    get step() {
      return step;
    },
  };
}
