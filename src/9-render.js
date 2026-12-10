// Renderer. Reads the world state and draws it; never changes it. Positions are
// interpolated between the last two fixed steps so motion stays smooth on a
// 120 Hz screen while physics still runs at 60 Hz.

import { PHYS, RENDER, SOLDIER, WORLD } from './config.js';
import * as Weapons from './weapons.js';
import * as Pickups from './pickups.js';
import * as Bots from './bots.js';
import * as fx from './fx.js';
import * as Art from './art.js';
import * as Sprites from './sprites.js';

const SKY_TOP = '#141d2b';
const SKY_BOTTOM = '#2b3a4d';
const HILL_FAR = '#1c2a3a';
const HILL_NEAR = '#22344a';
const ROCK = '#3d4a5c';
const ROCK_TOP = '#55677d';
const ROCK_SHADE = '#2a3543';
const BODY = '#1dd1a1';
const BODY_DARK = '#12a37c';
const GUN = '#9aa7b8';
const GUN_DARK = '#5c6878';
const VISOR = '#ffd166';
const AIM = 'rgba(255, 91, 91, 0.55)';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let dpr = 1;
  let viewW = canvas.clientWidth || 800;
  let viewH = canvas.clientHeight || 450;
  let sky = null;
  // His reference: the soldier is 9.5% of the frame height. A fixed zoom cannot
  // hold that on a phone and on a desktop at once, so the zoom follows the
  // viewport instead.
  function zoomFor(h) {
    const target = h * 0.095;
    return Math.max(0.55, Math.min(2.0, target / SOLDIER.height));
  }

  let wallColor = null;
  let wallTop = null;
  let wallShade = null;
  const puffs = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, SKY_TOP);
    sky.addColorStop(1, SKY_BOTTOM);
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));

  // His ruling, 10 Dec: the flame does not come out of the back. It comes from
  // under the leg, and that is what lifts him. So the emitter sits low, at the
  // rear, on the leg side, and the plume streams opposite the direction of
  // travel: down while rising, back while flying forward, along the travel line
  // when climbing forward.
  const plumeAnchor = (e, px, py) => {
    const facing = (e.facing || 1) >= 0 ? 1 : -1;
    return {
      x: px - facing * 3, // rear of the body, on the leg side
      y: py + SOLDIER.height / 2 - 4, // shin band, just above the boot
    };
  };

  const plumeDir = (e) => {
    const vx = e.vx || 0;
    const vy = e.vy || 0;
    const sp = Math.hypot(vx, vy);
    if (sp > 30) return { x: -vx / sp, y: -vy / sp }; // opposite the travel
    return { x: 0, y: 1 }; // standing on the thrust: straight down
  };

  // Remote players. The room sends positions at 20 Hz while we draw at up to
  // 60, so each peer is drawn part way between its last two snapshots; without
  // that they step instead of move. They are drawn here, in the same pass and
  // the same order as everyone else, so there is still one draw order.
  function drawPeers(ctx, world) {
    const peers = (world.net && world.net.peers) || [];
    if (!peers.length) return;
    const now = Date.now();
    for (const peer of peers) {
      const age = Math.min(1, (now - (peer.at || now)) / 50);
      const ix = (peer.px || peer.x) + ((peer.x - (peer.px || peer.x)) * age);
      const iy = (peer.py || peer.y) + ((peer.y - (peer.py || peer.y)) * age);
      const left = ix;
      const top = iy;
      const ok = peer.sprite && Sprites.isReady() &&
        Sprites.drawEntity(ctx, peer, left, top, SOLDIER.height, {
          dt: 1 / 60,
          flying: !peer.onGround,
          firing: false,
          weapon: peer.weapon,
        });
      if (!ok) {
        const ART_FEET = 25;
        const ART_TOP = -34;
        const artScale = SOLDIER.height / (ART_FEET - ART_TOP);
        Art.drawSoldier(ctx, {
          x: left + SOLDIER.width / 2,
          y: top + SOLDIER.height - ART_FEET * artScale,
          scale: artScale,
          angle: peer.aim || 0,
          vx: peer.vx || 0,
          vy: peer.vy || 0,
          flying: false,
          firing: false,
          weapon: 'M4A1',
          cfg: peer.char && peer.char.cfg ? peer.char.cfg : null,
          isBot: true,
        });
      }
      // name tag, small and above the head
      if (peer.name) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(left - 2, top - 14, SOLDIER.width + 4, 11);
        ctx.fillStyle = '#dfe6e9';
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(peer.name).slice(0, 12), left + SOLDIER.width / 2, top - 6);
        ctx.textAlign = 'start';
      }
    }
  }

  function drawPlume(e, px, py, dt) {
    if (!RENDER.smoke) return;
    const a = plumeAnchor(e, px, py);
    const d = plumeDir(e);
    const thrust = Math.min(1, Math.max(0.35, (e.thrustStrength ?? 1)));
    const len = SOLDIER.height * (0.75 + 0.25 * thrust) * (0.9 + Math.random() * 0.2);
    const tailX = a.x + d.x * len;
    const tailY = a.y + d.y * len;
    const nx = -d.y;
    const ny = d.x;
    const w0 = 2.6; // narrow at the emitter
    const w1 = 6.5; // opens toward the tail
    const grad = ctx.createLinearGradient(a.x, a.y, tailX, tailY);
    grad.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 214, 120, 0.7)');
    grad.addColorStop(1, 'rgba(190, 205, 235, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
    ctx.lineTo(tailX + nx * w1, tailY + ny * w1);
    ctx.lineTo(tailX - nx * w1, tailY - ny * w1);
    ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
    ctx.closePath();
    ctx.fill();
    // a soft white core so the plume reads at 1.5x zoom
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x + d.x * len * 0.55, a.y + d.y * len * 0.55);
    ctx.stroke();
    emitSmoke(tailX, tailY, d, dt);
  }

  function emitSmoke(x, y, d, dt) {
    if (!RENDER.smoke) return;
    if (puffs.length < 90) {
      puffs.push({
        x: x + (Math.random() - 0.5) * 6,
        y,
        vx: d.x * (30 + Math.random() * 40) + (Math.random() - 0.5) * 20,
        vy: d.y * (30 + Math.random() * 40) + (Math.random() - 0.5) * 20,
        life: 0,
        max: RENDER.smokeLife * (0.7 + Math.random() * 0.6),
        r: 2.0 + Math.random() * 1.6,
      });
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      if (p.life >= p.max) puffs.splice(i, 1);
    }
  }

  function mixHex(a, b, t) {
    const pa = [1, 3, 5].map((i) => parseInt(a.substr(i, 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.substr(i, 2), 16));
    const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function drawPlatform(p) {
    ctx.fillStyle = wallColor || ROCK;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = wallShade || ROCK_SHADE;
    ctx.fillRect(p.x, p.y + Math.min(6, p.h), p.w, Math.max(0, p.h - 6));
    ctx.fillStyle = wallTop || ROCK_TOP;
    ctx.fillRect(p.x, p.y, p.w, Math.min(4, p.h));
  }

  function drawSoldier(x, y, facing, aimAngle, thrusting) {
    const w = SOLDIER.width;
    const h = SOLDIER.height;
    const left = x - w / 2;
    const top = y - h / 2;

    // jetpack on the back
    ctx.fillStyle = '#6b7c93';
    ctx.fillRect(facing > 0 ? left - 7 : left + w + 1, top + 12, 6, 18);

    // legs
    ctx.fillStyle = BODY_DARK;
    ctx.fillRect(left + 5, top + h - 12, 6, 12);
    ctx.fillRect(left + w - 11, top + h - 12, 6, 12);

    // torso
    ctx.fillStyle = BODY;
    ctx.fillRect(left + 3, top + 14, w - 6, h - 24);

    // head + visor: the visor looks where the gun points
    const aim = aimAngle || 0;
    const ax = Math.cos(aim);
    const ay = Math.sin(aim);
    ctx.fillStyle = BODY;
    ctx.fillRect(left + 6, top, w - 12, 15);
    ctx.fillStyle = VISOR;
    ctx.fillRect(left + w / 2 + ax * 6 - 3, top + 4 + ay * 4, 6, 5);

    // the gun itself, drawn from the shoulder out to the muzzle point
    const m = Weapons.muzzlePoint({ x, y, aimAngle: aim });
    ctx.save();
    ctx.translate(m.cx + ax * 6, m.cy + ay * 6);
    ctx.rotate(aim);
    ctx.fillStyle = GUN;
    ctx.fillRect(0, -2.5, Weapons.MUZZLE_LENGTH - 6, 5);
    ctx.fillStyle = GUN_DARK;
    ctx.fillRect(Weapons.MUZZLE_LENGTH - 12, -2.5, 4, 5);
    ctx.restore();

    // boots glow while the jetpack fires (smoke comes out of the feet)
    if (thrusting) {
      ctx.fillStyle = 'rgba(255, 176, 96, 0.85)';
      ctx.fillRect(left + 4, top + h - 3, w - 8, 3);
    }
  }

  function drawAim(x, y, angle) {
    const m = Weapons.muzzlePoint({ x, y, aimAngle: angle });
    const muzzleX = m.x;
    const muzzleY = m.y;
    ctx.strokeStyle = AIM;
    ctx.lineWidth = 2;
    for (let i = 0; i < RENDER.aimLines; i++) {
      const start = 18 + i * (RENDER.aimLineLength + RENDER.aimLineGap);
      ctx.beginPath();
      ctx.moveTo(muzzleX + Math.cos(angle) * start, muzzleY + Math.sin(angle) * start);
      ctx.lineTo(
        muzzleX + Math.cos(angle) * (start + RENDER.aimLineLength),
        muzzleY + Math.sin(angle) * (start + RENDER.aimLineLength)
      );
      ctx.stroke();
    }
    if (RENDER.laser) {
      ctx.strokeStyle = 'rgba(255, 71, 87, 0.35)';
      ctx.beginPath();
      ctx.moveTo(muzzleX, muzzleY);
      ctx.lineTo(muzzleX + Math.cos(angle) * 320, muzzleY + Math.sin(angle) * 320);
      ctx.stroke();
    }
  }

  function draw(state, alpha, dt) {
    const { player, solids, cam, world } = state;
    const px = player.prevX + (player.x - player.prevX) * alpha;
    const py = player.prevY + (player.y - player.prevY) * alpha;
    const zoom = zoomFor(viewH);

    // His map brings its own palette. When it does, the sky and the platforms
    // use his colours; when it does not, ours stay.
    const mapStyle = world && world.map ? world.map : null;
    if (mapStyle && mapStyle.bgTop) {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      g.addColorStop(0, mapStyle.bgTop);
      g.addColorStop(1, mapStyle.bgBottom || mapStyle.bgTop);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = sky || SKY_BOTTOM;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    wallColor = mapStyle && mapStyle.wallColor ? mapStyle.wallColor : null;
    wallTop = wallColor ? mixHex(wallColor, '#ffffff', 0.22) : null;
    wallShade = wallColor ? mixHex(wallColor, '#000000', 0.25) : null;

    ctx.save();
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(zoom, zoom);
    const kick = world ? fx.shakeOffset(world) : { x: 0, y: 0 };
    ctx.translate(-cam.x + kick.x, -cam.y + kick.y);

    // parallax hills, clamped so they never reveal the world edge
    const farX = (cam.x - WORLD.width / 2) * 0.15;
    const nearX = (cam.x - WORLD.width / 2) * 0.3;
    ctx.fillStyle = HILL_FAR;
    for (let i = -1; i < 6; i++) {
      const hx = cam.x - viewW + i * (viewW * 0.45) - farX;
      ctx.beginPath();
      ctx.moveTo(hx, cam.y + viewH);
      ctx.lineTo(hx + viewW * 0.22, cam.y + viewH * 0.12);
      ctx.lineTo(hx + viewW * 0.45, cam.y + viewH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = HILL_NEAR;
    for (let i = -1; i < 6; i++) {
      const hx = cam.x - viewW + i * (viewW * 0.4) - nearX;
      ctx.beginPath();
      ctx.moveTo(hx, cam.y + viewH);
      ctx.lineTo(hx + viewW * 0.2, cam.y + viewH * 0.3);
      ctx.lineTo(hx + viewW * 0.4, cam.y + viewH);
      ctx.closePath();
      ctx.fill();
    }

    for (const p of solids) drawPlatform(p);

    // one camera transform for the whole frame: entities draw inside it
    if (world) {
      Bots.draw(ctx, world);
      drawPeers(ctx, world);
      Pickups.draw(ctx, world);
      Weapons.draw(ctx, world);
      fx.draw(ctx, world);
    }

    if (player.thrusting) drawPlume(player, px, py, dt);
    for (const p of puffs) {
      const t = p.life / p.max;
      ctx.fillStyle = `rgba(214, 219, 226, ${0.45 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + t * 1.8), 0, Math.PI * 2);
      ctx.fill();
    }

    drawAim(px, py, player.aimAngle);
    const ch = world.character;
    const sprId = ch && ch.sprite;
    const drawnAsSprite = !!(sprId && Sprites.isReady() &&
      Sprites.drawEntity(ctx, player, px, py, SOLDIER.height, {
        dt,
        flying: !!player.thrusting || !player.onGround,
        firing: !!(world.weapons && world.weapons.cooldown > 0),
        weapon: Weapons.currentWeapon(world),
      }));
    if (!drawnAsSprite) {
      // art.js draws in its own local units: the boots end at +25 and the hat
      // spikes reach -34, so the figure is 59 units tall with its origin at the
      // hip. Scale it to the collision height and place that origin so the
      // boots land exactly on the collision bottom, which is the surface he
      // stands on. Without this he floats above the ground by a few pixels.
      const ART_FEET = 25;
      const ART_TOP = -34;
      const artScale = SOLDIER.height / (ART_FEET - ART_TOP);
      const artY = py + SOLDIER.height - ART_FEET * artScale;
      Art.drawSoldier(ctx, {
      x: px,
      y: artY,
      scale: artScale,
      angle: player.aimAngle,
      vx: player.vx,
      vy: player.vy,
      flying: !!player.thrusting || !player.onGround,
      firing: !!(world.weapons && world.weapons.cooldown > 0),
      weapon: Weapons.currentWeapon(world).name,
      cfg: world.character && world.character.cfg,
      isBot: false,
      });
    }

    ctx.restore();
  }

  return {
    draw,
    resize,
    get viewW() {
      return viewW;
    },
    get viewH() {
      return viewH;
    },
    get zoom() {
      return zoomFor(viewH);
    },
  };
}
