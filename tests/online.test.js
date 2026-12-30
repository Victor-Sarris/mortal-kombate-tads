"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { ROOT_DIR, loadGameModules } = require("./helpers");

let WebSocket = null;
try {
  ({ WebSocket } = require(path.join(ROOT_DIR, "server/node_modules/ws")));
} catch {
  // ws opcional fora de server/; testes do servidor sao ignorados se nao instalado
}

function waitMessage(ws, predicate, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timeout aguardando mensagem WebSocket"));
    }, timeoutMs);

    function onMessage(raw) {
      const msg = JSON.parse(raw.toString());
      if (!predicate || predicate(msg)) {
        cleanup();
        resolve(msg);
      }
    }
    function cleanup() {
      clearTimeout(timer);
      ws.off("message", onMessage);
    }
    ws.on("message", onMessage);
  });
}

test("NetworkManager envia e recebe select_sync e dispara onRoomReady", () => {
  const { MK, sandbox } = loadGameModules(["js/network.js"]);
  sandbox.WebSocket = { OPEN: 1 };
  const net = MK.NetworkManager;

  const sent = [];
  let roomReadyMsg = null;
  let syncMsg = null;

  net.ws = { readyState: 1, send: (raw) => sent.push(JSON.parse(raw)) };
  net.connected = true;
  net.onRoomReady = (m) => { roomReadyMsg = m; };
  net.onSelectSync = (m) => { syncMsg = m; };

  // Simula room_ready como Guest (role 2)
  net._handleMessage({ type: "room_ready", code: "ABCD", role: 2 });
  assert.equal(net.isGuest(), true);
  assert.equal(roomReadyMsg.code, "ABCD");

  // Guest envia sua escolha de lutador + skin + locked
  net.sendSelectSync({ slotIndex: 3, skinIndex: 1, locked: true });
  assert.deepEqual(sent[0], {
    type: "select_sync",
    role: 2,
    slotIndex: 3,
    skinIndex: 1,
    locked: true
  });

  // Recebe select_sync do Host
  net._handleMessage({ type: "select_sync", role: 1, slotIndex: 0, skinIndex: 0, locked: true });
  assert.equal(syncMsg.role, 1);
  assert.equal(syncMsg.locked, true);
});

test("Servidor WebSocket retransmite select_sync entre Host e Guest e limpa salas ociosas", {
  skip: !WebSocket ? "Dependencia server/node_modules/ws nao instalada" : false
}, async () => {
  const { createServer } = require(path.join(ROOT_DIR, "server/server.js"));
  const instance = createServer({
    heartbeatIntervalMs: 0,
    cleanupIntervalMs: 0,
    roomIdleTimeoutMs: 1000,
    roomWaitingTimeoutMs: 500
  });

  await new Promise((resolve) => instance.server.listen(0, "127.0.0.1", resolve));
  const port = instance.server.address().port;
  const wsUrl = `ws://127.0.0.1:${port}`;

  const host = new WebSocket(wsUrl);
  const guest = new WebSocket(wsUrl);
  await Promise.all([
    new Promise((r) => host.once("open", r)),
    new Promise((r) => guest.once("open", r))
  ]);

  try {
    // 1. Host cria sala e Guest entra
    const createdPromise = waitMessage(host, (m) => m.type === "room_created");
    host.send(JSON.stringify({ type: "create_room" }));
    const created = await createdPromise;
    assert.equal(created.role, 1);
    assert.equal(instance.rooms.size, 1);

    const hostReady = waitMessage(host, (m) => m.type === "room_ready");
    const guestReady = waitMessage(guest, (m) => m.type === "room_ready");
    guest.send(JSON.stringify({ type: "join_room", code: created.code }));
    await Promise.all([hostReady, guestReady]);

    // 2. Guest envia select_sync -> Host recebe com role=2
    const hostSyncPromise = waitMessage(host, (m) => m.type === "select_sync");
    guest.send(JSON.stringify({ type: "select_sync", slotIndex: 5, skinIndex: 2, locked: true }));
    const receivedByHost = await hostSyncPromise;
    assert.deepEqual(receivedByHost, {
      type: "select_sync",
      role: 2,
      slotIndex: 5,
      skinIndex: 2,
      locked: true
    });

    // 3. Limpeza de sala ociosa remove a sala e notifica ambos
    const hostIdleNotice = waitMessage(host, (m) => m.type === "peer_left");
    const guestIdleNotice = waitMessage(guest, (m) => m.type === "peer_left");
    const removed = instance.sweepIdleRooms(Date.now() + 2000);
    assert.equal(removed, 1);
    assert.equal(instance.rooms.size, 0);
    const [hMsg, gMsg] = await Promise.all([hostIdleNotice, guestIdleNotice]);
    assert.match(hMsg.reason, /inatividade/i);
    assert.match(gMsg.reason, /inatividade/i);
  } finally {
    host.close();
    guest.close();
    await new Promise((resolve) => instance.server.close(resolve));
  }
});

test("Servidor WebSocket restringe start_match e fx ao Host e sanitiza back_to_select", {
  skip: !WebSocket ? "Dependencia server/node_modules/ws nao instalada" : false
}, async () => {
  const { createServer } = require(path.join(ROOT_DIR, "server/server.js"));
  const instance = createServer({ heartbeatIntervalMs: 0, cleanupIntervalMs: 0 });
  await new Promise((resolve) => instance.server.listen(0, "127.0.0.1", resolve));
  const wsUrl = `ws://127.0.0.1:${instance.server.address().port}`;
  const host = new WebSocket(wsUrl);
  const guest = new WebSocket(wsUrl);
  await Promise.all([
    new Promise((r) => host.once("open", r)),
    new Promise((r) => guest.once("open", r))
  ]);
  try {
    const createdPromise = waitMessage(host, (m) => m.type === "room_created");
    host.send(JSON.stringify({ type: "create_room" }));
    const created = await createdPromise;
    const hostReady = waitMessage(host, (m) => m.type === "room_ready");
    const guestReady = waitMessage(guest, (m) => m.type === "room_ready");
    guest.send(JSON.stringify({ type: "join_room", code: created.code }));
    await Promise.all([hostReady, guestReady]);

    const receivedByHost = [];
    const hostBackPromise = waitMessage(host, (m) => {
      receivedByHost.push(m);
      return m.type === "back_to_select";
    });
    guest.send(JSON.stringify({ type: "start_match", p1Index: 0, p2Index: 1 }));
    guest.send(JSON.stringify({ type: "fx", kind: "hit", x: 10, y: 20 }));
    guest.send(JSON.stringify({ type: "back_to_select", injected: true }));

    const backMsg = await hostBackPromise;
    assert.deepEqual(backMsg, { type: "back_to_select" });
    assert.equal(receivedByHost.some((m) => m.type === "start_match" || m.type === "fx"), false);

    const guestStartPromise = waitMessage(guest, (m) => m.type === "start_match");
    host.send(JSON.stringify({ type: "start_match", p1Index: 0, p2Index: 1, stageIndex: 0 }));
    assert.equal((await guestStartPromise).type, "start_match");

    const guestFxPromise = waitMessage(guest, (m) => m.type === "fx");
    host.send(JSON.stringify({ type: "fx", kind: "hit", x: 120, y: 240 }));
    assert.equal((await guestFxPromise).kind, "hit");
  } finally {
    host.close();
    guest.close();
    await new Promise((resolve) => instance.server.close(resolve));
  }
});

test("NetworkManager detecta URL local vs Fly.io e ignora ws:// salvo em HTTPS", () => {
  const { MK, sandbox } = loadGameModules(["js/network.js"]);
  const net = MK.NetworkManager;

  const store = new Map();
  sandbox.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  sandbox.location = { hostname: "localhost", protocol: "http:" };
  assert.equal(net.getDefaultServerUrl(), "ws://localhost:3001");
  assert.equal(net.getServerUrl(), "ws://localhost:3001");

  sandbox.location = { hostname: "victor-sarris.github.io", protocol: "https:" };
  assert.equal(net.getDefaultServerUrl(), "wss://mortal-kode-ws.fly.dev");
  assert.equal(net.getServerUrl(), "wss://mortal-kode-ws.fly.dev");

  // URL ws:// antiga salva no localStorage deve ser ignorada em HTTPS
  store.set("mk_online_server_url", "ws://localhost:3001");
  assert.equal(net.getServerUrl(), "wss://mortal-kode-ws.fly.dev");

  // URL wss:// customizada salva deve ser respeitada
  store.set("mk_online_server_url", "wss://custom.fly.dev");
  assert.equal(net.getServerUrl(), "wss://custom.fly.dev");
});

test("NetworkManager.sendState respeita intervalo de ~60Hz (16ms)", () => {
  const { MK, sandbox } = loadGameModules(["js/network.js"]);
  sandbox.WebSocket = { OPEN: 1 };
  let now = 100;
  sandbox.performance = { now: () => now };

  const sent = [];
  const net = MK.NetworkManager;
  net.ws = { readyState: 1, send: (raw) => sent.push(JSON.parse(raw)) };
  net.role = 1;
  net.peerConnected = true;

  net.sendState({ rn: 1 });
  now = 110;
  net.sendState({ rn: 2 });
  now = 116;
  net.sendState({ rn: 3 });

  assert.equal(sent.length, 2);
  assert.equal(sent[0].rn, 1);
  assert.equal(sent[0].type, "state");
  assert.equal(sent[1].rn, 3);
});

test("Servidor WebSocket rejeita novas salas ao atingir maxRooms", {
  skip: !WebSocket ? "Dependencia server/node_modules/ws nao instalada" : false
}, async () => {
  const { createServer } = require(path.join(ROOT_DIR, "server/server.js"));
  const instance = createServer({ heartbeatIntervalMs: 0, cleanupIntervalMs: 0, maxRooms: 1 });
  await new Promise((resolve) => instance.server.listen(0, "127.0.0.1", resolve));
  const wsUrl = `ws://127.0.0.1:${instance.server.address().port}`;
  const c1 = new WebSocket(wsUrl);
  const c2 = new WebSocket(wsUrl);
  await Promise.all([
    new Promise((r) => c1.once("open", r)),
    new Promise((r) => c2.once("open", r))
  ]);
  try {
    const createdPromise = waitMessage(c1, (m) => m.type === "room_created");
    c1.send(JSON.stringify({ type: "create_room" }));
    await createdPromise;
    assert.equal(instance.rooms.size, 1);

    const errPromise = waitMessage(c2, (m) => m.type === "error");
    c2.send(JSON.stringify({ type: "create_room" }));
    const err = await errPromise;
    assert.match(err.message, /cheio/i);
    assert.equal(instance.rooms.size, 1);
  } finally {
    c1.close();
    c2.close();
    await new Promise((resolve) => instance.server.close(resolve));
  }
});
