// HUD: health, jetpack fuel, stage label and a small debug line.

export function createHud({ hpFill, fuelFill, statusText, debugText }) {
  function update(player, fps) {
    if (hpFill) hpFill.style.width = `${Math.round((player.hp / player.maxHp) * 100)}%`;
    if (fuelFill) {
      fuelFill.style.width = `${Math.round(player.fuel * 100)}%`;
      fuelFill.style.background = player.fuel < 0.25 ? '#e74c3c' : '#f39c12';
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
