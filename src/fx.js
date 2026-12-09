// Visual effects: muzzle flash, brass casings, impact sparks, ricochet sparks
// and camera shake. Everything is a particle with a lifetime in seconds, moved
// by the fixed step, so effects run at the same speed on every phone.

const MAX_PARTICLES = 260;

export function init(world) {
  world.fx = { particles: [], shake: 0 };
}

export function shake(world, amount) {
  if (!world.fx) init(world);
  world.fx.shake = Math.min(16, world.fx.shake + amount);
}

export function muzzleFlash(world, x, y, angle, tint) {
  if (!world.fx) init(world);
  world.fx.particles.push({
    kind: 'flash',
    x,
    y,
    vx: Math.cos(angle) * 40,
    vy: Math.sin(angle) * 40,
    life: 0.06,
    max: 0.06,
    tint: tint || '#ffe9a8',
    angle,
  });
  shake(world, 1.2);
}

export function casing(world, x, y, facing) {
  if (!world.fx) init(world);
  world.fx.particles.push({
    kind: 'casing',
    x,
    y,
    vx: -facing * (60 + Math.random() * 90),
    vy: -140 - Math.random() * 120,
    life: 1.1,
    max: 1.1,
    rot: Math.random() * 6,
    spin: (Math.random() - 0.5) * 18,
    tint: '#d8b25a',
  });
}

export function sparks(world, x, y, count, tint, speed = 260) {
  if (!world.fx) init(world);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random());
    world.fx.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.22 + Math.random() * 0.2,
      max: 0.42,
      tint: tint || '#ffd166',
    });
  }
}

export function smoke(world, x, y, count = 6, tint = 'rgba(214,219,226,') {
  if (!world.fx) init(world);
  for (let i = 0; i < count; i++) {
    world.fx.particles.push({
      kind: 'smoke',
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 80,
      vy: -20 - Math.random() * 60,
      life: 0.6 + Math.random() * 0.4,
      max: 1,
      r: 6 + Math.random() * 8,
      tint,
    });
  }
}

export function step(world, dt) {
  const fx = world.fx;
  if (!fx) return;
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 22);

  const list = fx.particles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    if (p.kind === 'casing') {
      p.vy += 1600 * dt; // casings fall
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.vx *= 0.99;
    } else if (p.kind === 'smoke') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
    } else if (p.kind !== 'flash') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }
  if (list.length > MAX_PARTICLES) list.splice(0, list.length - MAX_PARTICLES);
}

export function draw(ctx, world) {
  const fx = world.fx;
  if (!fx) return;
  for (const p of fx.particles) {
    const t = Math.max(0, p.life / p.max);
    if (p.kind === 'flash') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.tint;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (p.kind === 'casing') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.tint;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.fillRect(-3, -1.5, 6, 3);
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `${p.tint}${(0.35 * t).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.tint;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      ctx.globalAlpha = 1;
    }
  }
}

export function shakeOffset(world) {
  const s = world.fx ? world.fx.shake : 0;
  if (s <= 0) return { x: 0, y: 0 };
  return { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s };
}

// Kill feed: short lines the HUD shows top-right. Driven by the fixed step so
// entries expire at the same rate whatever the frame rate.
export function feed(world, text, tone = 'neutral') {
  if (!world.feed) world.feed = [];
  world.feed.unshift({ text, tone, life: 4 });
  if (world.feed.length > 5) world.feed.pop();
}

export function stepFeed(world, dt) {
  const list = world.feed;
  if (!list) return;
  for (let i = list.length - 1; i >= 0; i--) {
    list[i].life -= dt;
    if (list[i].life <= 0) list.splice(i, 1);
  }
}
