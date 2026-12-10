// Multiplayer: the client half of the room server in server/.
//
// Contract with the engine is the same as every other module: init(world),
// update(world, dt), draw(ctx, world).
//
// The rule this file is built around: a phone that cannot reach the server
// must play exactly like the single-player build, and must never sit on a dead
// join screen or say anything alarming. So the connect is a probe with a short
// timeout, everything network-shaped stays optional, and every failure path
// ends in status 'local' with bots. Nothing here throws into the game loop.

export const DEFAULT_PORT = 8787;
export const PROBE_MS = 2500;
// The deployed room server. The game page is served from github.io, which is a
// different host from the Worker, so "same origin" is not enough there.
// Local development still talks to its own machine, which is why this is only
// the fallback for a page served from anywhere else.
export const DEFAULT_SERVER = 'wss://mini-malita-rooms.mahmoud1005th.workers.dev/ws';

let socket = null;
let status = 'local'; // 'local' | 'connecting' | 'online'
let myId = null;
let room = null;
let sendAccum = 0;
let lastSendAt = 0;

export function netStatus() { return status; }
export function isOnline() { return status === 'online'; }
export function roomCode() { return room; }

export function serverUrl() {
  // A room code alone selects the match; the address is the server's problem.
  // On a machine running the room locally, same-origin is right. Anywhere else
  // the page is on a different host from the Worker, so it goes to the Worker.
  const host = (typeof location !== 'undefined' && location.host) ? location.host : `127.0.0.1:${DEFAULT_PORT}`;
  const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/.test(host);
  if (!local) return DEFAULT_SERVER;
  const proto = (typeof location !== 'undefined' && location.protocol === 'https:') ? 'wss:' : 'ws:';
  return `${proto}//${host}/ws`;
}

export function init(world, opts = {}) {
  world.net = { peers: [], status: 'local', id: null, room: null, snapshots: 0 };
  const code = opts.room || null;
  if (!code) return; // single player, exactly as before
  join(world, code, opts.url);
}

export function join(world, code, url) {
  if (status !== 'local' || typeof WebSocket === 'undefined') return;
  status = 'connecting';
  room = String(code).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'default';
  world.net.status = 'connecting';
  const target = `${url || serverUrl()}?room=${encodeURIComponent(room)}`;
  let settled = false;

  const fallBack = () => {
    if (settled) return;
    settled = true;
    status = 'local';
    myId = null;
    world.net.status = 'local';
    world.net.peers = [];
    try { if (socket) socket.close(); } catch { /* already gone */ }
    socket = null;
  };

  let ws;
  try {
    ws = new WebSocket(target);
  } catch {
    fallBack();
    return;
  }
  socket = ws;
  const timer = setTimeout(fallBack, PROBE_MS);

  ws.onopen = () => {
    if (settled) { try { ws.close(); } catch { /* ignore */ } return; }
    clearTimeout(timer);
    settled = true;
    status = 'online';
    world.net.status = 'online';
    world.net.room = room;
    ws.send(JSON.stringify({ t: 'join', name: opts_name(world), char: world.character && world.character.name }));
  };
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    onMessage(world, msg);
  };
  ws.onerror = fallBack;
  ws.onclose = fallBack;
}

function opts_name(world) {
  const n = world.character && world.character.name;
  return (n || 'player').slice(0, 16);
}

function onMessage(world, msg) {
  if (msg.t === 'welcome') {
    myId = msg.id;
    world.net.id = myId;
    world.net.tickHz = msg.tickHz || 20;
    world.net.map = msg.map;
    applySnapshot(world, msg.players, true);
    return;
  }
  if (msg.t === 'snap') {
    world.net.snapshots = (world.net.snapshots || 0) + 1;
    applySnapshot(world, msg.players, false);
    return;
  }
  if (msg.t === 'left') {
    world.net.peers = world.net.peers.filter((p) => p.id !== msg.id);
    return;
  }
  if (msg.t === 'meta') {
    const peer = world.net.peers.find((p) => p.id === msg.id);
    if (peer) { peer.name = msg.name; peer.char = msg.char; }
    return;
  }
  if (msg.t === 'full') {
    // Room is at capacity: play locally rather than sit on a dead screen.
    status = 'local';
    world.net.status = 'local';
  }
}

// Snapshots arrive at the room's tick rate, which is slower than the render
// rate, so each remote soldier keeps the last two states and is drawn between
// them. Without this they visibly step.
function applySnapshot(world, players, initial) {
  const now = Date.now();
  const seen = new Set();
  for (const p of players || []) {
    if (p.id === myId) continue;
    seen.add(p.id);
    let peer = world.net.peers.find((q) => q.id === p.id);
    if (!peer) {
      peer = { id: p.id, name: p.name, char: p.char, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, aim: p.aim, hp: p.hp, at: now };
      world.net.peers.push(peer);
      continue;
    }
    peer.px = peer.x; peer.py = peer.y;
    peer.x = p.x; peer.y = p.y;
    peer.vx = p.vx; peer.vy = p.vy;
    peer.aim = p.aim; peer.hp = p.hp;
    peer.at = now;
    peer.name = p.name || peer.name;
    peer.char = p.char || peer.char;
  }
  world.net.peers = world.net.peers.filter((q) => seen.has(q.id));
}

export function update(world, dt) {
  if (status !== 'online' || !socket) return;
  sendAccum += dt;
  if (sendAccum < 1 / 20) return;
  sendAccum = 0;
  lastSendAt = Date.now();
  const input = world.input || {};
  try {
    socket.send(JSON.stringify({
      t: 'in',
      mx: input.moveX || 0,
      my: input.moveY || 0,
      thrust: input.thrust ? 1 : 0,
      fire: input.firing ? 1 : 0,
      aim: world.player ? world.player.aimAngle : 0,
      weapon: world.weapons && world.weapons.current ? world.weapons.current.name : null,
    }));
  } catch {
    // A dead socket is not a game error: drop to local play and carry on.
    status = 'local';
    world.net.status = 'local';
    world.net.peers = [];
    socket = null;
  }
}

export function draw(ctx, world) {
  // Remote soldiers are drawn by the engine where it draws everyone else; this
  // stays empty so there is exactly one draw order.
}
