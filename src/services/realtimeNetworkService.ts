import { GameType } from '../types/game';

export type NetworkMessageType =
  | 'ROOM_ANNOUNCE' | 'ROOM_LOOKUP' | 'ROOM_FOUND' | 'GUEST_JOIN' | 'GUEST_PRESENCE' | 'JOIN_REPLY' | 'GUEST_LEAVE' | 'HOST_LEAVE'
  | 'GAME_START' | 'GAME_MOVE' | 'GAME_CHAT' | 'GAME_REMATCH' | 'GAME_LEAVE';

export interface NetworkMessage {
  type: NetworkMessageType;
  pin: string;
  senderId: string;
  senderName: string;
  timestamp: number;
  messageId?: string;
  // The six games define their own payloads.
  data?: any;
}

export interface RoomListing {
  pin: string;
  hostId: string;
  hostName: string;
  gameType: GameType;
  occupied: boolean;
  session: string;
}

const cloud = 'https://ntfy.sh';
const deviceId = newNetworkId();
const matches = new Map<string, { endpoint?: string; peer: string; next?: string; leave?: Promise<boolean>; peerLeft?: boolean }>();
const sendQueues = new Map<string, Promise<boolean>>();

export function newNetworkId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

export function getLocalDeviceId(): string {
  return deviceId;
}

export function getRoomTopic(pin: string): string {
  return 'dg_hub_room_' + pin;
}

export function registerMatch(key: string, peer: string, endpoint?: string): void {
  matches.set(key, { endpoint, peer });
  const oldest = matches.keys().next().value;
  if (matches.size > 32 && oldest) matches.delete(oldest);
}

export function registerNextMatch(currentKey: string, nextKey: string): boolean {
  const current = matches.get(currentKey);
  if (!current) return false;
  if (current.leave || current.peerLeft) return false;
  current.next = nextKey;
  registerMatch(nextKey, current.peer, current.endpoint);
  return true;
}

export function publishMatchLeave(key: string, senderName: string): void {
  const current = matches.get(key);
  if (!current || current.next || current.leave || current.peerLeft) return;
  current.leave = publishRealtimeMessage(key, { type: 'GAME_LEAVE', senderName });
}

export function markMatchPeerLeft(key: string): void {
  const current = matches.get(key);
  if (current) current.peerLeft = true;
}

export function parseLanEndpoint(input: string): string | undefined {
  const match = /^(?:(https?):\/\/)?(localhost|\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?\/?$/i.exec(input.trim());
  if (!match) return undefined;
  const [, scheme = 'http', host, rawPort] = match;
  const octets = host.split('.').map(Number);
  const [a, b] = octets;
  const local = host.toLowerCase() === 'localhost' || (octets.every((value) => value <= 255) &&
    (a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)));
  const protocol = scheme.toLowerCase();
  const port = Number(rawPort ?? (protocol === 'http' ? 8787 : 443));
  if (!local || port < 1 || port > 65535) return undefined;
  const hostname = octets.length === 4 ? octets.join('.') : 'localhost';
  return protocol + '://' + hostname + ':' + port;
}

async function fetchWithTimeout(url: string, init?: RequestInit, timeout = 5000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function listLanRooms(endpoint: string): Promise<RoomListing[]> {
  const response = await fetchWithTimeout(endpoint + '/rooms').catch(() => {
    throw new Error('Không kết nối được máy chủ LAN. Kiểm tra Wi-Fi và địa chỉ máy chủ.');
  });
  if (!response.ok) throw new Error('Không mở được danh sách LAN.');
  const result = await response.json();
  if (!Array.isArray(result)) throw new Error('Địa chỉ này không phải máy chủ phòng LAN.');
  return result;
}

export function publishRealtimeMessage(
  key: string,
  msg: Omit<NetworkMessage, 'timestamp' | 'senderId' | 'pin'>,
  endpoint = matches.get(key)?.endpoint
): Promise<boolean> {
  if (!matches.has(key) && !/^\d{4,6}$/.test(key)) return Promise.resolve(false);
  if (matches.get(key)?.peerLeft) return Promise.resolve(false);
  const queueKey = (endpoint || cloud) + '/' + key;
  const previous = sendQueues.get(queueKey) ?? Promise.resolve(true);
  const send = previous.then(async () => {
    const canRetry = msg.type === 'GAME_MOVE' || msg.type === 'GAME_LEAVE' || msg.type === 'GAME_REMATCH';
    const payload: NetworkMessage = {
      ...msg, pin: key, senderId: deviceId, timestamp: Date.now(), messageId: newNetworkId(),
    };
    const init: RequestInit = {
      method: 'POST',
      ...(msg.type === 'GAME_LEAVE' ? { keepalive: true } : {}),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: getRoomTopic(key), message: JSON.stringify(payload) }),
    };
    for (let attempt = 0; attempt < (canRetry ? 2 : 1); attempt++) {
      try {
        const response = await fetchWithTimeout(endpoint || cloud, init);
        if (response.ok) return true;
        if (response.status !== 408 && response.status < 500) return false;
      } catch {
        // Retry only operations with a stable deduplication identifier.
      }
    }
    return false;
  });
  sendQueues.set(queueKey, send);
  void send.then(() => {
    if (sendQueues.get(queueKey) === send) sendQueues.delete(queueKey);
  });
  return send;
}

function readMessage(raw: string, key: string): { id: string; message: NetworkMessage } | undefined {
  try {
    const event = JSON.parse(raw);
    if (event.event !== 'message' || typeof event.id !== 'string') return undefined;
    const message = JSON.parse(event.message) as NetworkMessage;
    if (message?.pin === key && typeof message.senderId === 'string' &&
        typeof message.senderName === 'string' && typeof message.type === 'string') {
      return { id: event.id, message };
    }
  } catch {
    // Ignore malformed messages.
  }
}

export async function queryRoomExists(pin: string, endpoint?: string): Promise<RoomListing | undefined> {
  if (endpoint) return (await listLanRooms(endpoint)).find((room) => room.pin === pin);
  const response = await fetchWithTimeout(
    cloud + '/' + getRoomTopic(pin) + '/json?poll=1&since=45s&refresh=' + newNetworkId(),
    { cache: 'no-store' },
  );
  if (!response.ok) throw new Error('Máy chủ phòng Internet không phản hồi.');
  const events = (await response.text()).split('\n').map((line) => readMessage(line, pin)?.message);
  const last = events.filter((event) => event?.type === 'ROOM_ANNOUNCE' || event?.type === 'HOST_LEAVE' ||
    event?.type === 'GAME_START').pop();
  if (last?.type !== 'ROOM_ANNOUNCE') return undefined;
  return { pin, hostId: last.senderId, hostName: last.senderName, gameType: last.data?.gameType,
    occupied: !!last.data?.occupied, session: last.data?.session };
}

export function probeOnlineRoom(pin: string): Promise<RoomListing | undefined> {
  const request = newNetworkId();
  return new Promise((resolve) => {
    const finish = (result?: RoomListing) => {
      clearTimeout(timeout);
      stop();
      resolve(result);
    };
    const stop = subscribeToRoom(pin, (msg) => {
      if (msg.type !== 'ROOM_FOUND' || msg.data?.target !== deviceId || msg.data.request !== request) return;
      finish({ pin, hostId: msg.senderId, hostName: msg.senderName, gameType: msg.data.gameType,
        occupied: !!msg.data.occupied, session: msg.data.session });
    });
    const timeout = setTimeout(finish, 5500);
    void publishRealtimeMessage(pin, { type: 'ROOM_LOOKUP', senderName: '', data: { request } })
      .then((sent) => { if (!sent) finish(); });
  });
}

export function subscribeToRoom(
  key: string,
  onMessage: (msg: NetworkMessage) => void,
  endpoint = matches.get(key)?.endpoint
): () => void {
  if (!matches.has(key) && !/^\d{4,6}$/.test(key)) return () => {};
  const topic = getRoomTopic(key);
  const peer = matches.get(key)?.peer;
  const seen = new Set<string>();
  const seenPayloads = new Set<string>();
  let closed = false;
  let cursor = matches.has(key) || endpoint ? 'all' : '45s';
  let socket: WebSocket | undefined;
  let socketReady = false;
  let connectTimeout: ReturnType<typeof setTimeout> | undefined;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;

  const consume = (line: string) => {
    if (closed) return;
    const event = readMessage(line, key);
    if (!event || seen.has(event.id)) return;
    cursor = event.id;
    seen.add(event.id);
    const oldest = seen.values().next().value;
    if (seen.size > 512 && oldest) seen.delete(oldest);
    const { messageId, senderId } = event.message;
    if (typeof messageId === 'string' && messageId.length <= 64) {
      const key = senderId + ':' + messageId;
      if (seenPayloads.has(key)) return;
      seenPayloads.add(key);
      const first = seenPayloads.values().next().value;
      if (seenPayloads.size > 512 && first) seenPayloads.delete(first);
    }
    if (event.message.senderId !== deviceId && (!peer || event.message.senderId === peer)) onMessage(event.message);
  };

  const pollLan = async () => {
    if (closed) return;
    const controller = new AbortController();
    request = controller;
    const timer = setTimeout(() => controller.abort(), 5000);
    // Keep HTTP connections free for moves and chat across tabs on the same LAN host.
    let delay = 300;
    try {
      const response = await fetch(endpoint + '/' + topic + '/json?since=' +
        encodeURIComponent(cursor), { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error('LAN polling failed');
      (await response.text()).split('\n').forEach(consume);
    } catch {
      delay = 1200;
    } finally {
      clearTimeout(timer);
      if (!closed) retry = setTimeout(pollLan, delay);
    }
  };

  const pollCloud = async () => {
    if (closed || socketReady) return;
    try {
      const url = cloud + '/' + topic + '/json?poll=1&since=' + encodeURIComponent(cursor) + '&refresh=' + newNetworkId();
      const response = await fetchWithTimeout(url, { cache: 'no-store' });
      if (response.ok) {
        const batch = await response.text();
        if (!socketReady) batch.split('\n').forEach(consume);
      }
    } catch {
      // Retry only while WebSocket is unavailable.
    }
    if (!closed && !socketReady) fallbackTimer = setTimeout(pollCloud, 1500);
  };

  const connectCloud = () => {
    if (closed) return;
    const reconnect = () => {
      socketReady = false;
      clearTimeout(connectTimeout);
      if (!closed && !retry) retry = setTimeout(() => {
        retry = undefined;
        connectCloud();
      }, 3500);
      if (!closed && !fallbackTimer) fallbackTimer = setTimeout(pollCloud, 0);
    };
    try {
      const ws = new WebSocket('wss://ntfy.sh/' + topic + '/ws?since=' + encodeURIComponent(cursor));
      socket = ws;
      connectTimeout = setTimeout(() => ws.close(), 4000);
      ws.onopen = () => {
        clearTimeout(connectTimeout);
        socketReady = true;
        clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      };
      ws.onmessage = (event) => consume(String(event.data));
      ws.onerror = () => ws.close();
      ws.onclose = reconnect;
    } catch {
      reconnect();
    }
  };

  if (endpoint) void pollLan();
  else connectCloud();
  return () => {
    closed = true;
    clearTimeout(retry);
    clearTimeout(connectTimeout);
    clearTimeout(fallbackTimer);
    request?.abort();
    socket?.close();
  };
}













