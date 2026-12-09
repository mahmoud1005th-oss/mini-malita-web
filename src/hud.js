// HUD: health, jetpack fuel, weapon, score, kill feed and a small debug line.

import { currentWeapon } from './weapons.js';

export function createHud({ hpFill, fuelFill, statusText, debugText, feedBox, weaponLabel, scoreLabel }) {
  let lastFeed = '';

  function update(player, fps, world) {
    if (hpFill) {
      const pct = Math.round((player.hp / player.maxHp) * 100);
      hpFill.style.width = `${pct}%`;
      hpFill.style.background = pct < 30 ? '#e74c3c' : '#2ecc71';
    }
    if (fuelFill) {
      fuelFill.style.width = `${Math.round(player.fuel * 100)}%`;
      fuelFill.style.background = player.fuel < 0.25 ? '#e74c3c' : '#f39c12';
    }
    if (weaponLabel && world?.weapons) {
      const who = world.character ? ` · ${world.character.name}` : '';
      weaponLabel.textContent = currentWeapon(world).name + who;
    }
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
    if (debugText) {
      debugText.textContent =
        `${fps} fps · ${Math.round(Math.abs(player.vx))} px/s · ` +
        `vy ${Math.round(player.vy)} · ${player.onGround ? 'ground' : 'air'}`;
    }
  }

  function setStatus(text) {
    if (statusText) statusText.textContent = text;
  }

  return { update, setStatus };
}
