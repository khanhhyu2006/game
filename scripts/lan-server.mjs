import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { randomUUID } from 'node:crypto';

const topicPrefix = 'dg_hub_room_';
const roomLifetime = 45_000;
const historyLifetime = 60 * 60_000;
const topics = new Map();
const rooms = new Map();
const types = new Set([
  'ROOM_ANNOUNCE', 'GUEST_JOIN', 'GUEST_PRESENCE', 'JOIN_REPLY', 'GUEST_LEAVE', 'HOST_LEAVE',
  'GAME_START', 'GAME_MOVE', 'GAME_CHAT', 'GAME_REMATCH', 'GAME_LEAVE',
]);
const games = new Set(['coganh', 'caro', 'oanquan', 'battleship', 'findnumber', 'rps']);

function prune(now) {
  for (const [pin, room] of rooms) {
    if (now - room.updatedAt > roomLifetime) rooms.delete(pin);
  }
  for (const [topic, history] of topics) {
    if (history.waiters.size === 0 && now - history.updatedAt > historyLifetime) topics.delete(topic);
  }
}

function reply(response, code, body = '', contentType = 'application/json') {
  response.writeHead(code, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Private-Network': 'true',
  });
  response.end(body);
}

async function publish(request, response, now) {
  try {
    let body = '';
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 16_384) {
        reply(response, 413);
        return;
      }
    }
    const { topic, message } = JSON.parse(body);
    const msg = JSON.parse(message);
    if (!/^[a-z0-9]{6,64}$/.test(msg.pin) || topic !== topicPrefix + msg.pin ||
        !types.has(msg.type) || typeof msg.senderId !== 'string' || typeof msg.senderName !== 'string') {
      return reply(response, 400);
    }
    const room = rooms.get(msg.pin);
    if (msg.type === 'ROOM_ANNOUNCE') {
      if (!/^\d{6}$/.test(msg.pin) || (!games.has(msg.data?.gameType) || typeof msg.data.session !== 'string')) return reply(response, 400);
      if (room && (room.hostId !== msg.senderId || room.session !== msg.data.session)) return reply(response, 409);
      rooms.set(msg.pin, {
        pin: msg.pin, hostId: msg.senderId, hostName: msg.senderName,
        gameType: msg.data.gameType, occupied: !!msg.data.occupied, session: msg.data.session, updatedAt: now,
      });
    } else if (msg.type === 'HOST_LEAVE' || msg.type === 'GAME_START') {
      if (room?.hostId !== msg.senderId || room.session !== msg.data?.session) return reply(response, 409);
      rooms.delete(msg.pin);
    }

    const history = getHistory(topic);
    const id = randomUUID();
    const line = JSON.stringify({ event: 'message', id, message }) + '\n';

    history.events.push({ id, line });
    history.updatedAt = now;
    if (history.events.length > 1024) history.events.shift();
    for (const waiter of history.waiters) waiter(line);
    reply(response, 200, '{}');
  } catch {
    if (!response.destroyed) reply(response, 400);
  }
}

function getHistory(topic) {
  let history = topics.get(topic);
  if (!history) {
    history = { events: [], waiters: new Set(), updatedAt: Date.now() };
    topics.set(topic, history);
  }
  return history;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const now = Date.now();
  prune(now);
  if (request.method === 'OPTIONS') return reply(response, 204);
  if (request.method === 'GET' && url.pathname === '/rooms') {
    return reply(response, 200, JSON.stringify([...rooms.values()]));
  }
  if (request.method === 'POST' && url.pathname === '/') return publish(request, response, now);
  if (request.method !== 'GET' || !/^\/dg_hub_room_[a-z0-9]{6,64}\/json$/.test(url.pathname)) {
    return reply(response, 404);
  }
  const history = getHistory(url.pathname.split('/')[1]);
  const since = url.searchParams.get('since');
  const index = history.events.findIndex((event) => event.id === since);
  const pending = since ? history.events.slice(index + 1) : [];
  if (pending.length || url.searchParams.get('wait') !== '1') {
    return reply(response, 200, pending.map((event) => event.line).join(''), 'application/x-ndjson');
  }
  const cleanup = () => {
    history.waiters.delete(send);
    clearTimeout(timer);
  };
  const send = (line) => {
    cleanup();
    if (!response.destroyed) reply(response, 200, line, 'application/x-ndjson');
  };
  const timer = setTimeout(() => send(''), 15_000);
  response.once('close', cleanup);
  history.waiters.add(send);
});

server.listen(Number(process.env.LAN_ROOM_PORT || 8787), '0.0.0.0', () => {
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) {
        console.log('LAN: http://' + address.address + ':' + server.address().port);
      }
    }
  }
  console.log('Local: http://127.0.0.1:' + server.address().port);
});




