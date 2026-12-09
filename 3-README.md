# Mini Malita - web build

مرحلة 1: الأساس، الفيزياء، الطيران بالجيت باك، والتحكم باللمس.

Stage 1 of the five-file plan: base, physics, jetpack, touch controls. Stages 2
to 5 (weapons, maps, bots, LAN + APK) drop into their own module files without
a rewrite.

Open the published page on a phone in landscape and the game runs, no install.

## Play

- Left stick: walk. Push it up to fly.
- Right button (طيران): jetpack. Hold it to keep flying.
- Right stick: aim. The three short lines are the aim; a laser is an optional
  setting in `src/config.js`.
- Desktop: A/D or arrows to walk, W/Space/Up to fly, mouse to aim, click to fire.

## Module map

```
index.html          shell: canvas, HUD, joysticks, jetpack button
styles.css          HUD and control styling
src/config.js       every tuning number in one place
src/loop.js         fixed 1/60 s step with an accumulator, returns render alpha
src/input.js        two touch joysticks + jetpack button + keyboard/mouse
src/physics.js      soldier: gravity, thrust, fuel, walk, air control
src/collision.js    axis-separated collision, smallest-overlap escape
src/camera.js       follow camera clamped to the world
src/render.js       draws the world, interpolated between fixed steps
src/hud.js          health, fuel, stage label, debug line
src/maps.js         stage 3 lands here (test arena for now)
src/weapons.js      stage 2 lands here (empty hooks, already called)
src/bots.js         stage 4 lands here (empty hooks, already called)
src/network.js      stage 5 lands here (empty hooks, already called)
src/main.js         bootstrap and wiring
test/physics.test.mjs  headless checks: npm test
```

`weapons.js`, `bots.js` and `network.js` are already called from `main.js` every
fixed step with `init(world)`, `update(world, dt)` and `draw(ctx, world)`. Drop
the real code in and nothing else changes.

## Physics numbers

Pixels per second, on a 48 px tall soldier. `src/config.js` rescales every
px/s and px/s^2 by `SOLDIER.height / 48` if the soldier size changes.

| Value | Number |
| --- | --- |
| gravity | 2100 px/s^2 |
| jetpack thrust | 3500 px/s^2 (ratio to gravity 1.667, the feel) |
| max rise | 900 px/s |
| takeoff pulse from the ground | 610 to 1150 px/s, by how hard you press |
| fuel | 5.0 s of thrust, drains 20 %/s |
| fuel refill | full in 6 s on the ground, 12 s in the air, never while held |
| walk | 290 px/s |
| ground accel | 1900 px/s^2 |
| ground friction | 0.80 per 1/60 s tick |
| air friction | 0.99 per 1/60 s tick |
| air control | 0.85 thrusting, 0.55 falling |
| terminal fall | 1300 px/s |
| lethal fall | 2000 px/s (unreachable while terminal fall is 1300) |

No jump button and no double jump: vertical movement is the jetpack alone. No
dash.

## Why the fixed step

Physics runs in whole 1/60 s steps no matter how often the screen paints, so a
120 Hz phone plays at the same speed as a 60 Hz one. The render interpolates
between the last two steps, so motion stays smooth on a high-refresh screen.
Friction is written per tick because the step is fixed.

## Four things fixed from the first draft

1. Delta time: fixed 60 Hz step with an accumulator, interpolated render.
2. Fuel is 5.0 s of thrust, not about 2.2 s.
3. Collision resolves one axis at a time with a smallest-overlap escape, so a
   soldier standing across two touching platforms is never pinned.
4. The camera is clamped to the world, so no frame ever shows outside the map.

## Test

```
npm test
```

Runs the physics, collision and camera modules headless in Node: frame-rate
parity, fuel timing, the takeoff pulse, walk and fall caps, the platform-seam
case, wall stops, and camera clamping.
