// Follow camera, clamped to the world so the view never shows outside it.
// Pure logic: no canvas, no DOM.

export function createCamera(world, zoom = 1) {
  return { x: world.width / 2, y: world.height / 2, world, zoom };
}

/**
 * targetX/targetY are the interpolated focus point in world pixels.
 * viewW/viewH are the visible world size (canvas size / zoom).
 */
export function updateCamera(cam, targetX, targetY, viewW, viewH) {
  const { width, height } = cam.world;

  if (viewW >= width) cam.x = width / 2;
  else cam.x = Math.min(Math.max(targetX, viewW / 2), width - viewW / 2);

  if (viewH >= height) cam.y = height / 2;
  else cam.y = Math.min(Math.max(targetY, viewH / 2), height - viewH / 2);

  return cam;
}
