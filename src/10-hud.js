// HUD: health and armour top left with the kill feed under them, the match
// timer top centre, weapon, ammo and grenade count top right. Every element is
// positioned in the stylesheet, never by document order, because the page is
// rtl.

import { RULES } from './config.js';
import { currentWeapon } from './weapons.js';

const INF = '\u221e'; // infinite ammo and grenades are his rules

export function createHud({
  hpFill,
  armourFill,
  fuelFill,
  timerLabel,
  statusText,
  debugText,
  netChip,
  feedBox,
  weaponLabel,
  ammoLabel,
  grenadeLabel,
  bannerBox,
  scoreLabel,
}) {
  let lastFeed = '';
  let lastBanner = '';
  let bannerTimer = 0;

  let lastOnline = null;
  let lastRoom = null;

  function update(player, fps, world, dt = 0) {
    if (hpFill) {
      const pct = Math.round((player.hp / player.maxHp) * 100);
      hpFill.style.width = `${Math.max(0, pct)}%`;
    }
    if (armourFill) {
      // The magenta bar is the spawn shield, his rule: 3 s of protection.
      const pct = Math.round(((player.guard || 0) / RULES.shieldSeconds) * 100);
      armourFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      armourFill.style.opacity = pct > 0 ? '1' : '0.2';
    }
    if (fuelFill) {
      // Unlimited fuel, his rule, so the bar reads full and never drains.
      fuelFill.style.width = `${Math.round((RULES.infiniteFuel ? 1 : player.fuel) * 100)}%`;
    }
    if (timerLabel && world) {
      const t = Math.max(0, world.matchTimer || 0);
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(Math.floor(t % 60)).padStart(2, '0');
      timerLabel.textContent = `${mm}:${ss}`;
    }
    if (weaponLabel && world?.weapons) {
      weaponLabel.textContent = currentWeapon(world).name;
    }
    if (ammoLabel) ammoLabel.textContent = RULES.infiniteAmmo ? INF : '0';
    if (grenadeLabel) grenadeLabel.textContent = RULES.infiniteGrenades ? INF : '0';
    if (scoreLabel && world?.score) {
      scoreLabel.textContent = `K ${world.score.kills}  D ${world.score.deaths}`;
    }
    if (feedBox && world?.feed) {
      const signature = world.feed.map((f) => f.text).join('|');
      if (signature !== lastFeed) {
        lastFeed = signature;
        feedBox.innerHTML = world.feed
          .map((f) => `<div class="feed-line ${f.tone}">${f.text}</div>`)
          .join('');
      }
    }
    if (bannerBox && world?.feed) {
      const newest = world.feed[0];
      const text = newest ? newest.text : '';
      if (text !== lastBanner) {
        lastBanner = text;
        bannerTimer = text ? 2.2 : 0;
        bannerBox.textContent = text;
        bannerBox.classList.toggle('show', !!text);
      } else if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) bannerBox.classList.remove('show');
      }
    }
    if (netChip) {
      const net = world.net || {};
      const online = net.status === 'online';
      if (online !== lastOnline || (online && net.room !== lastRoom)) {
        lastOnline = online;
        lastRoom = net.room;
        netChip.hidden = !online;
        netChip.textContent = online ? `\u063a\u0631\u0641\u0629 ${net.room || ''} \u00b7 ${(net.peers || []).length + 1}` : '';
      }
    }
    if (debugText) {
      debugText.textContent =
        `${fps} fps \u00b7 ${Math.round(Math.abs(player.vx))} px/s \u00b7 ` +
        `vy ${Math.round(player.vy)} \u00b7 ${player.onGround ? 'ground' : 'air'}`;
    }
  }

  function setStatus(text) {
    if (statusText) statusText.textContent = text;
  }

  return { update, setStatus };
}
