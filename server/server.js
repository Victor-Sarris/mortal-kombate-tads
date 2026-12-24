"use strict";

const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = Number(process.env.PORT) || 3001;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** @type {Map<string, { code: string, host: WebSocket | null, guest: WebSocket | null, createdAt: number }>} */
const rooms = new Map();

function generateRoomCode() {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) {
      return code;
    }
  }
  return String(Date.now()).slice(-4);
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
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
    if (room.host) {
      sendJson(room.host, { type: "peer_left", reason: "Jogador 2 desconectou" });
    }
  }

  if (!room.host && !room.guest) {
    rooms.delete(code);
  }
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Mortal-Kode WebSocket Server ativo. Conecte via ws://");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  ws._roomCode = null;
  ws._role = null;

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== "string") {
      return;
    }

    switch (msg.type) {
      case "ping": {
        sendJson(ws, { type: "pong", t: msg.t });
        break;
      }

      case "create_room": {
        cleanupSocket(ws);
        const code = generateRoomCode();
        rooms.set(code, {
          code,
          host: ws,
          guest: null,
          createdAt: Date.now()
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

      case "fx":
      case "start_match":
      case "back_to_select": {
        const room = rooms.get(ws._roomCode);
        if (!room) {
          return;
        }
        const target = ws._role === 1 ? room.guest : room.host;
        if (target) {
          sendJson(target, msg);
        }
        break;
      }
    }
  });

  ws.on("close", () => cleanupSocket(ws));
  ws.on("error", () => cleanupSocket(ws));
});

server.listen(PORT, () => {
  console.log(`[Mortal-Kode Server] WebSocket ativo na porta ${PORT}`);
});
