"use strict";

const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = Number(process.env.PORT) || 3001;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const DEFAULT_HEARTBEAT_INTERVAL_MS = Number(process.env.HEARTBEAT_INTERVAL_MS) || 30_000;
const DEFAULT_CLEANUP_INTERVAL_MS = Number(process.env.CLEANUP_INTERVAL_MS) || 60_000;
const DEFAULT_ROOM_IDLE_TIMEOUT_MS = Number(process.env.ROOM_IDLE_TIMEOUT_MS) || 30 * 60 * 1000;
const DEFAULT_ROOM_WAITING_TIMEOUT_MS = Number(process.env.ROOM_WAITING_TIMEOUT_MS) || 15 * 60 * 1000;
const DEFAULT_MAX_ROOMS = Number(process.env.MAX_ROOMS) || 100;
const DEFAULT_ALLOWED_ORIGINS = Object.freeze([
  "https://victor-sarris.github.io",
  "https://pedrolucas2530.github.io"
]);
const LOCALHOST_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function normalizeOrigin(origin) {
  return String(origin || "").trim().toLowerCase().replace(/\/+$/, "");
}

function parseAllowedOrigins(raw) {
  if (Array.isArray(raw)) {
    return raw.map(normalizeOrigin).filter(Boolean);
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw.split(",").map(normalizeOrigin).filter(Boolean);
  }
  return null;
}

function isOriginAllowed(origin, allowedOrigins) {
  // Clientes CLI, health checks e testes automatizados (ws) não enviam cabeçalho Origin
  if (!origin) {
    return true;
  }
  const normalized = normalizeOrigin(origin);
  const custom = Array.isArray(allowedOrigins) ? allowedOrigins : null;
  const list = custom || DEFAULT_ALLOWED_ORIGINS;
  if (list.includes("*")) {
    return true;
  }
  if (list.includes(normalized)) {
    return true;
  }
  return !custom && LOCALHOST_ORIGIN_RE.test(normalized);
}

function createServer(options = {}) {
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_INTERVAL_MS;
  const cleanupIntervalMs = options.cleanupIntervalMs ?? DEFAULT_CLEANUP_INTERVAL_MS;
  const roomIdleTimeoutMs = options.roomIdleTimeoutMs ?? DEFAULT_ROOM_IDLE_TIMEOUT_MS;
  const roomWaitingTimeoutMs = options.roomWaitingTimeoutMs ?? DEFAULT_ROOM_WAITING_TIMEOUT_MS;
  const maxRooms = options.maxRooms ?? DEFAULT_MAX_ROOMS;
  const allowedOrigins = parseAllowedOrigins(
    options.allowedOrigins !== undefined ? options.allowedOrigins : process.env.ALLOWED_ORIGINS
  );

  /** @type {Map<string, { code: string, host: WebSocket | null, guest: WebSocket | null, createdAt: number, lastActivity: number }>} */
  const rooms = new Map();

  function generateRoomCode() {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = "";
      for (let i = 0; i < 4; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!rooms.has(code)) {
        return code;
      }
    }
    // Fallback garantido sem colisão (estende para 5 caracteres se o espaço de 4 estiver saturado)
    let fallback;
    do {
      fallback = "";
      for (let i = 0; i < 5; i++) {
        fallback += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
    } while (rooms.has(fallback));
    return fallback;
  }

  function sendJson(ws, payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(payload));
      } catch {
        // socket pode fechar abruptamente entre checagem de readyState e envio
      }
    }
  }

  function touchRoom(room) {
    if (room) {
      room.lastActivity = Date.now();
    }
  }

  function cleanupSocket(ws) {
    const code = ws._roomCode;
    if (!code) {
      return;
    }
    const room = rooms.get(code);
    ws._roomCode = null;
    ws._role = null;
    if (!room) {
      return;
    }

    if (room.host === ws) {
      room.host = null;
      if (room.guest) {
        sendJson(room.guest, { type: "peer_left", reason: "Host desconectou" });
        room.guest._roomCode = null;
        room.guest._role = null;
      }
      rooms.delete(code);
    } else if (room.guest === ws) {
      room.guest = null;
      touchRoom(room);
      if (room.host) {
        sendJson(room.host, { type: "peer_left", reason: "Jogador 2 desconectou" });
      }
    }

    if (!room.host && !room.guest) {
      rooms.delete(code);
    }
  }

  function sweepIdleRooms(now = Date.now()) {
    let removed = 0;
    for (const [code, room] of rooms.entries()) {
      const limit = room.guest ? roomIdleTimeoutMs : roomWaitingTimeoutMs;
      if (now - room.lastActivity < limit) {
        continue;
      }
      const reason = room.guest
        ? "Sala encerrada por inatividade."
        : "Sala expirada aguardando Jogador 2.";
      if (room.host) {
        sendJson(room.host, { type: "peer_left", reason });
        room.host._roomCode = null;
        room.host._role = null;
      }
      if (room.guest) {
        sendJson(room.guest, { type: "peer_left", reason });
        room.guest._roomCode = null;
        room.guest._role = null;
      }
      rooms.delete(code);
      removed += 1;
    }
    return removed;
  }

  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size, clients: wss.clients.size }));
      return;
    }
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Mortal-Kode WebSocket Server ativo. Conecte via ws://");
  });

  const maxPayload = options.maxPayload ?? 64 * 1024;
  const wss = new WebSocketServer({
    server,
    maxPayload,
    verifyClient: (info, cb) => {
      if (isOriginAllowed(info.origin, allowedOrigins)) {
        cb(true);
        return;
      }
      cb(false, 403, "Origin not allowed");
    }
  });

  wss.on("connection", (ws) => {
    ws._roomCode = null;
    ws._role = null;
    ws._isAlive = true;

    ws.on("pong", () => {
      ws._isAlive = true;
    });

    ws.on("message", (raw) => {
      ws._isAlive = true;
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== "string") {
        return;
      }

      if (ws._roomCode) {
        touchRoom(rooms.get(ws._roomCode));
      }

      switch (msg.type) {
        case "ping": {
          sendJson(ws, { type: "pong", t: msg.t });
          break;
        }

        case "create_room": {
          cleanupSocket(ws);
          if (rooms.size >= maxRooms) {
            sendJson(ws, {
              type: "error",
              message: "Servidor cheio no momento. Tente novamente em instantes."
            });
            return;
          }
          const code = generateRoomCode();
          const now = Date.now();
          rooms.set(code, {
            code,
            host: ws,
            guest: null,
            createdAt: now,
            lastActivity: now
          });
          ws._roomCode = code;
          ws._role = 1;
          sendJson(ws, { type: "room_created", code, role: 1 });
          break;
        }

        case "join_room": {
          cleanupSocket(ws);
          const code = String(msg.code || "")
            .trim()
            .toUpperCase();
          const room = rooms.get(code);
          if (!room || !room.host) {
            sendJson(ws, { type: "error", message: "Sala não encontrada." });
            return;
          }
          if (room.guest) {
            sendJson(ws, { type: "error", message: "Sala cheia (2/2)." });
            return;
          }
          room.guest = ws;
          touchRoom(room);
          ws._roomCode = code;
          ws._role = 2;
          sendJson(room.host, { type: "room_ready", code, role: 1 });
          sendJson(room.guest, { type: "room_ready", code, role: 2 });
          break;
        }

        case "leave_room": {
          cleanupSocket(ws);
          break;
        }

        case "input": {
          const room = rooms.get(ws._roomCode);
          if (!room || ws._role !== 2 || !room.host) {
            return;
          }
          sendJson(room.host, { type: "input", mask: msg.mask | 0 });
          break;
        }

        case "state": {
          const room = rooms.get(ws._roomCode);
          if (!room || ws._role !== 1 || !room.guest) {
            return;
          }
          sendJson(room.guest, msg);
          break;
        }

        case "select_sync": {
          const room = rooms.get(ws._roomCode);
          if (!room) {
            return;
          }
          const target = ws._role === 1 ? room.guest : room.host;
          if (target) {
            sendJson(target, {
              type: "select_sync",
              role: ws._role,
              slotIndex: msg.slotIndex | 0,
              skinIndex: msg.skinIndex | 0,
              locked: Boolean(msg.locked)
            });
          }
          break;
        }

        case "fx": {
          const room = rooms.get(ws._roomCode);
          if (!room || ws._role !== 1 || !room.guest) {
            return;
          }
          sendJson(room.guest, msg);
          break;
        }

        case "start_match": {
          const room = rooms.get(ws._roomCode);
          if (!room || ws._role !== 1 || !room.guest) {
            return;
          }
          const r = Number(msg.roundsToWin);
          const t = Number(msg.roundTime);
          sendJson(room.guest, {
            type: "start_match",
            p1Index: msg.p1Index | 0,
            p2Index: msg.p2Index | 0,
            p1Skin: msg.p1Skin | 0,
            p2Skin: msg.p2Skin | 0,
            stageIndex: msg.stageIndex | 0,
            roundsToWin: r === 1 || r === 2 || r === 3 ? r : 2,
            roundTime: t === 0 || t === 60 || t === 99 ? t : 99,
            items: msg.items !== false,
            intros: msg.intros !== false
          });
          break;
        }

        case "back_to_select": {
          const room = rooms.get(ws._roomCode);
          if (!room) {
            return;
          }
          const target = ws._role === 1 ? room.guest : room.host;
          if (target) {
            sendJson(target, { type: "back_to_select" });
          }
          break;
        }
      }
    });

    ws.on("close", () => cleanupSocket(ws));
    ws.on("error", () => cleanupSocket(ws));
  });

  const heartbeatTimer =
    heartbeatIntervalMs > 0
      ? setInterval(() => {
          for (const ws of wss.clients) {
            if (!ws._isAlive) {
              ws.terminate();
              continue;
            }
            ws._isAlive = false;
            try {
              ws.ping();
            } catch {
              ws.terminate();
            }
          }
        }, heartbeatIntervalMs)
      : null;

  const cleanupTimer =
    cleanupIntervalMs > 0
      ? setInterval(() => {
          sweepIdleRooms();
        }, cleanupIntervalMs)
      : null;

  if (heartbeatTimer && typeof heartbeatTimer.unref === "function") {
    heartbeatTimer.unref();
  }
  if (cleanupTimer && typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  server.on("close", () => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (cleanupTimer) clearInterval(cleanupTimer);
  });

  return { server, wss, rooms, sweepIdleRooms };
}

if (require.main === module) {
  const { server, wss } = createServer();
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`[Mortal-Kode Server] Encerrando (${signal})...`);
    for (const client of wss.clients) {
      try {
        client.close(1001, "Servidor reiniciando");
      } catch {
        // ignore
      }
    }
    const forceTimer = setTimeout(() => process.exit(0), 3000);
    if (typeof forceTimer.unref === "function") {
      forceTimer.unref();
    }
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  server.listen(PORT, () => {
    console.log(`[Mortal-Kode Server] WebSocket ativo na porta ${PORT}`);
  });
}

module.exports = { createServer, isOriginAllowed };
