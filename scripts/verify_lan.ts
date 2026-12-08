/// <reference types="node" />
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  getLocalDeviceId, getRoomTopic, listLanRooms, parseLanEndpoint, publishRealtimeMessage,
  queryRoomExists, registerMatch, subscribeToRoom,
} from '../src/services/realtimeNetworkService';

async function verifyLan() {
  assert.equal(parseLanEndpoint('192.168.1.20'), 'http://192.168.1.20:8787');
  assert.equal(parseLanEndpoint('https://example.org'), undefined);
  const server = spawn(process.execPath, ['scripts/lan-server.mjs'], {
    env: { ...process.env, LAN_ROOM_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const endpoint = await new Promise<string>((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('LAN test server did not start')), 5000);
      server.once('exit', () => { clearTimeout(timer); reject(new Error('LAN test server exited')); });
      server.stdout.on('data', (chunk) => {
        output += String(chunk);
        const url = output.match(/Local: (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
        if (url) {
          clearTimeout(timer);
          resolve(url);
        }
      });
    });
    const pin = '374519';
    const session = 'regression-session';
    const data = { session, gameType: 'caro', occupied: false };
    assert.equal(await queryRoomExists(pin, endpoint), undefined);
    assert.equal(await publishRealtimeMessage(pin, { type: 'ROOM_ANNOUNCE', senderName: 'Host', data }, endpoint), true);
    assert.deepEqual((await listLanRooms(endpoint)).map((room) => room.pin), [pin]);
    assert.equal((await queryRoomExists(pin, endpoint))?.hostId, getLocalDeviceId());
    const publishPeer = (key: string, senderId: string, type: string, payload: object, messageId?: string) => fetch(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        topic: getRoomTopic(key),
        message: JSON.stringify({ pin: key, senderId, senderName: 'Guest', type, data: payload, messageId }),
      }),
    });
    assert.equal((await publishPeer(pin, 'guest', 'ROOM_ANNOUNCE', data)).status, 409);
    assert.equal((await publishPeer(pin, 'guest', 'GAME_START', { session })).status, 409);

    const matchKey = 'caromatchtest';
    registerMatch(matchKey, 'guest', endpoint);
    const received: number[] = [];
    let done: (() => void) | undefined;
    const complete = new Promise<void>((resolve) => { done = resolve; });
    const stop = subscribeToRoom(matchKey, (msg) => {
      received.push(msg.data.move);
      if (received.length === 2) done?.();
    });
    try {
      await publishPeer(matchKey, 'other', 'GAME_MOVE', { move: 99 });
      await publishPeer(matchKey, 'guest', 'GAME_MOVE', { move: 1 }, 'move-1');
      await publishPeer(matchKey, 'guest', 'GAME_MOVE', { move: 1 }, 'move-1');
      await publishPeer(matchKey, 'guest', 'GAME_MOVE', { move: 2 });
      const timeout = setTimeout(() => done?.(), 2000);
      await complete;
      clearTimeout(timeout);
      assert.deepEqual(received, [1, 2]);
      assert.equal(await publishRealtimeMessage(pin, { type: 'GAME_START', senderName: 'Host', data: { session } }, endpoint), true);
      assert.equal(await queryRoomExists(pin, endpoint), undefined);
    } finally {
      stop();
    }
    console.log('PASS LAN discovery, PIN collision, room ownership, closing on start and ordered, deduplicated peer delivery');
  } finally {
    if (server.exitCode === null) {
      server.kill();
      await once(server, 'exit');
    }
  }
}

void verifyLan().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


