// Axis-separated collision with a smallest-overlap escape.
//
// The rule that keeps a soldier from getting pinned between two touching
// platforms: resolve one axis at a time, and on each pass ignore contacts whose
// overlap on the other axis is shallower than the one being resolved. A soldier
// standing on a floor has a few hundredths of a pixel of vertical overlap with
// it and a huge horizontal overlap, so the X pass leaves that contact to the Y
// pass instead of cancelling horizontal movement.

const EPS = 0.01;

export function overlaps(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

// Solid ground under the feet (a 2 px probe), used for fuel refill and the
// takeoff pulse. Independent of whether this step happened to collide.
export function isOnGround(e, solids, bounds) {
  if (bounds && e.y + e.h >= bounds.height - 0.5) return true;
  const probe = { x: e.x + 1, y: e.y + e.h, w: e.w - 2, h: 2 };
  for (const s of solids) if (overlaps(probe, s)) return true;
  return false;
}

// Does the segment (x1,y1)-(x2,y2) touch this rectangle? Slab method. Bullets
// move up to ~32 px per step, more than a 28 px soldier is wide, so a point test
// would tunnel straight through a target.
export function segmentHitsRect(x1, y1, x2, y2, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  const axes = [
    [x1, dx, r.x, r.x + r.w],
    [y1, dy, r.y, r.y + r.h],
  ];
  for (const [start, delta, min, max] of axes) {
    if (Math.abs(delta) < 1e-9) {
      if (start < min || start > max) return false;
      continue;
    }
    let a = (min - start) / delta;
    let b = (max - start) / delta;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return t1 >= t0;
}

// Segment versus every solid: used by bots before they fire, so nobody shoots
// through a wall, and by bullets so they stop at one.
export function lineBlocked(x1, y1, x2, y2, solids) {
  for (const s of solids) {
    if (segmentHitsRect(x1, y1, x2, y2, s)) return true;
  }
  return false;
}

export function moveAndCollide(e, solids, dt, bounds) {
  const contact = { hitX: false, hitY: false, landed: false, landedSpeed: 0 };

  // ---- X pass ----
  e.x += e.vx * dt;
  for (const s of solids) {
    if (!overlaps(e, s)) continue;

    const pushRight = s.x + s.w - e.x; // move right this far to clear it
    const pushLeft = e.x + e.w - s.x; // move left this far to clear it
    const overlapX = Math.min(pushRight, pushLeft);
    const overlapY = Math.min(s.y + s.h - e.y, e.y + e.h - s.y);

    if (overlapY <= overlapX + EPS) continue; // shallower on Y: not a side hit

    if (pushRight < pushLeft) {
      e.x += pushRight;
      if (e.vx > 0) e.vx = 0;
    } else {
      e.x -= pushLeft;
      if (e.vx < 0) e.vx = 0;
    }
    contact.hitX = true;
  }

  // ---- Y pass ----
  e.y += e.vy * dt;
  for (const s of solids) {
    if (!overlaps(e, s)) continue;

    const pushDown = s.y + s.h - e.y; // move down this far to clear it
    const pushUp = e.y + e.h - s.y; // move up this far to clear it
    const overlapY = Math.min(pushDown, pushUp);
    const overlapX = Math.min(s.x + s.w - e.x, e.x + e.w - s.x);

    if (overlapX <= overlapY + EPS) continue; // shallower on X: not a floor/ceiling hit

    if (pushUp < pushDown) {
      e.y -= pushUp;
      if (e.vy > 0) {
        contact.landed = true;
        if (e.vy > contact.landedSpeed) contact.landedSpeed = e.vy;
        e.vy = 0;
      }
      contact.hitY = true;
    } else {
      e.y += pushDown;
      if (e.vy < 0) e.vy = 0;
      contact.hitY = true;
    }
  }

  // ---- world bounds ----
  if (bounds) {
    if (e.x < 0) {
      e.x = 0;
      if (e.vx < 0) e.vx = 0;
    }
    if (e.x + e.w > bounds.width) {
      e.x = bounds.width - e.w;
      if (e.vx > 0) e.vx = 0;
    }
    if (e.y < 0) {
      e.y = 0;
      if (e.vy < 0) e.vy = 0;
    }
    if (e.y + e.h > bounds.height) {
      e.y = bounds.height - e.h;
      if (e.vy > 0) {
        contact.landed = true;
        if (e.vy > contact.landedSpeed) contact.landedSpeed = e.vy;
        e.vy = 0;
      }
    }
  }

  return contact;
}
