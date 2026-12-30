"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { ROOT_DIR, loadGameModules } = require("./helpers");

test("Renderer.clampKoRenderX mantem sprite inteiro dentro da tela nas duas bordas", () => {
  const { MK } = loadGameModules(["js/renderer.js"]);
  const clamp = MK.Renderer.clampKoRenderX;

  // Sprite largo de KO (190px) numa tela de 640px com margem padrao 4px -> min=99, max=541
  assert.equal(clamp(23, 190, 640), 99);
  assert.equal(clamp(-10, 190, 640), 99);
  assert.equal(clamp(617, 190, 640), 541);
  assert.equal(clamp(700, 190, 640), 541);
  assert.equal(clamp(320, 190, 640), 320);

  // Sprite maior que a tela -> centraliza
  assert.equal(clamp(50, 700, 640), 320);

  // Margem customizada
  assert.equal(clamp(0, 100, 640, 10), 60);
  assert.equal(clamp(640, 100, 640, 10), 580);
});

test("Renderer._drawFighter e _drawGroundShadow aplicam clamp apenas em KO/DOWN/GETUP no chao", () => {
  const { MK } = loadGameModules(["js/renderer.js"]);
  MK.FighterState = { IDLE: 0, DOWN: 8, GETUP: 9, KO: 7, HURT: 6, ATTACK: 4 };
  MK.FIGHTER_CONSTANTS = { BODY_H: 96 };

  const defeatImg = { naturalWidth: 570, naturalHeight: 384, width: 570, height: 384 };
  MK.Animator = {
    TARGET_HEIGHT: 128,
    DEG: Math.PI / 180,
    analyze: () => ({ refH: 384 }),
    resolve: () => ({ img: defeatImg, dx: 0, dy: 0, rot: 0, alpha: 1, flip: false, trail: false })
  };

  const translated = [];
  const shadowRects = [];
  const ctx = {
    save() {},
    restore() {},
    translate(x) { translated.push(x); },
    scale() {},
    rotate() {},
    drawImage() {},
    fillRect(x, y, w) { shadowRects.push({ x, w }); },
    fillStyle: "",
    globalAlpha: 1
  };

  const renderer = Object.create(MK.Renderer.prototype);
  renderer.world = { VIEW_W: 640, VIEW_H: 360, FLOOR_Y: 300 };
  renderer._animClock = 0;
  renderer._victoryStart = new WeakMap();
  renderer._ghosts = new WeakMap();
  renderer._drawGhosts = () => {};
  renderer._drawAttackFx = () => {};
  renderer._drawStatus = () => {};

  const fighter = {
    x: 23,
    y: 252,
    facing: 1,
    isOnFloor: true,
    state: MK.FighterState.KO,
    stateTime: 1.0,
    assets: { animations: { defeat: [defeatImg] } },
    characterMeta: { accentColor: "#ff0" }
  };

  // KO no chao -> drawW = 190, halfW = 95, pad = 4 -> feetX clampado em 99
  renderer._drawFighter(ctx, fighter);
  assert.equal(translated[0], 99);

  // Sombra acompanha o mesmo centro clampado (99 -> arredondado para multiplo de 2 = 100)
  renderer._drawGroundShadow(ctx, fighter);
  const shadowCenter = shadowRects[0].x + shadowRects[0].w * 0.5;
  assert.equal(shadowCenter, 100);

  // DOWN no lado direito (x=617 -> clampado em 541)
  translated.length = 0;
  fighter.x = 617;
  fighter.state = MK.FighterState.DOWN;
  renderer._drawFighter(ctx, fighter);
  assert.equal(translated[0], 541);

  // Em IDLE nao deve clamp-ar para dentro
  translated.length = 0;
  fighter.x = 23;
  fighter.state = MK.FighterState.IDLE;
  renderer._drawFighter(ctx, fighter);
  assert.equal(translated[0], 23);

  // KO no ar (ainda caindo) nao deve clamp-ar
  translated.length = 0;
  fighter.x = 23;
  fighter.state = MK.FighterState.KO;
  fighter.isOnFloor = false;
  renderer._drawFighter(ctx, fighter);
  assert.equal(translated[0], 23);
});

test("Service Worker separa cache de app e midia, limpa versoes antigas e respeita limite FIFO", async () => {
  const swPath = path.join(ROOT_DIR, "sw.js");
  const swCode = fs.readFileSync(swPath, "utf8");

  // Valida que todos os arquivos de APP_SHELL existem
  const appMatch = swCode.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(appMatch, "APP_SHELL deve existir em sw.js");
  const shellEntries = Array.from(appMatch[1].matchAll(/"([^"]+)"/g), (m) => m[1]);
  for (const rel of shellEntries) {
    if (rel === "./") continue;
    const abs = path.join(ROOT_DIR, rel);
    assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 0, `Arquivo ausente no APP_SHELL: ${rel}`);
  }

  // Mock completo de CacheStorage / ServiceWorkerGlobalScope
  const store = new Map(); // cacheName -> Map<url, Response>
  function getCache(name) {
    if (!store.has(name)) store.set(name, new Map());
    const map = store.get(name);
    return {
      async addAll(list) {
        for (const u of list) {
          map.set(new URL(u, "https://example.test/").href, new MockResponse("shell", 200));
        }
      },
      async match(req) {
        const key = typeof req === "string" ? new URL(req, "https://example.test/").href : req.url;
        return map.get(key) || undefined;
      },
      async put(req, res) {
        const key = typeof req === "string" ? new URL(req, "https://example.test/").href : req.url;
        map.set(key, res);
      },
      async delete(req) {
        const key = typeof req === "string" ? req : req.url;
        return map.delete(key);
      },
      async keys() {
        return Array.from(map.keys()).map((u) => ({ url: u }));
      }
    };
  }

  class MockResponse {
    constructor(body, init = 200, type = "basic") {
      const status = typeof init === "object" && init !== null ? init.status : init;
      this.body = body;
      this.status = status;
      this.statusText = typeof init === "object" && init !== null ? init.statusText || "" : "";
      this.ok = status >= 200 && status < 300;
      this.type = type;
    }
    clone() {
      return new MockResponse(this.body, this.status, this.type);
    }
  }

  const events = new Map();
  let fetchShouldFail = false;

  const sandbox = {
    URL,
    Response: MockResponse,
    console,
    location: { origin: "https://example.test" },
    clients: { async claim() {} },
    skipWaiting: async () => {},
    caches: {
      async open(name) { return getCache(name); },
      async keys() { return Array.from(store.keys()); },
      async delete(name) { return store.delete(name); },
      async match(req) {
        const key = typeof req === "string" ? new URL(req, "https://example.test/").href : req.url;
        for (const map of store.values()) {
          if (map.has(key)) return map.get(key);
        }
        return undefined;
      }
    },
    fetch: async (req) => {
      if (fetchShouldFail) throw new Error("network down");
      return new MockResponse(`data:${req.url}`, 200, "basic");
    },
    addEventListener(name, fn) {
      events.set(name, fn);
    }
  };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(swCode, sandbox, { filename: "sw.js" });

  // Cria caches legados para verificar limpeza no activate
  store.set("mortal-kode-v1", new Map([["https://example.test/old", new MockResponse("old")]]));
  store.set("mortal-kode-v2", new Map([["https://example.test/old2", new MockResponse("old2")]]));

  // Install
  let pending;
  events.get("install")({ waitUntil: (p) => { pending = p; } });
  await pending;

  // Activate remove caches antigos
  events.get("activate")({ waitUntil: (p) => { pending = p; } });
  await pending;
  assert.equal(store.has("mortal-kode-v1"), false);
  assert.equal(store.has("mortal-kode-v2"), false);
  assert.equal(store.has("mortal-kode-app-v6"), true);

  // Ícone do APP_SHELL é servido do cache de app sem poluir o cache de mídia
  let respPromise;
  events.get("fetch")({
    request: { method: "GET", url: "https://example.test/assets/icons/icon-192.png", mode: "no-cors" },
    respondWith: (p) => { respPromise = p; }
  });
  const iconResp = await respPromise;
  assert.equal(iconResp.status, 200);
  assert.equal((store.get("mortal-kode-media-v1") || new Map()).size, 0);

  // Preenche 125 sprites distintos -> cache de mídia deve ficar limitado a 120 (FIFO)
  for (let i = 1; i <= 125; i++) {
    events.get("fetch")({
      request: { method: "GET", url: `https://example.test/assets/personagens/sarris/frame_${i}.webp`, mode: "no-cors" },
      respondWith: (p) => { respPromise = p; }
    });
    const r = await respPromise;
    assert.equal(r.status, 200);
  }
  const mediaMap = store.get("mortal-kode-media-v1");
  assert.equal(mediaMap.size, 120, "Cache de midia deve ficar limitado a MAX_MEDIA_ENTRIES (120)");
  assert.equal(mediaMap.has("https://example.test/assets/personagens/sarris/frame_1.webp"), false, "Entrada mais antiga deve ser removida primeiro");
  assert.equal(mediaMap.has("https://example.test/assets/personagens/sarris/frame_125.webp"), true, "Entrada mais nova deve ser preservada");

  // Offline: .js sem cache deve retornar 503 (nao index.html), e navigate deve cair no index.html
  fetchShouldFail = true;
  events.get("fetch")({
    request: { method: "GET", url: "https://example.test/js/novo-nao-cacheado.js", mode: "cors" },
    respondWith: (p) => { respPromise = p; }
  });
  const jsOffline = await respPromise;
  assert.equal(jsOffline.status, 503);

  events.get("fetch")({
    request: { method: "GET", url: "https://example.test/pagina-offline", mode: "navigate" },
    respondWith: (p) => { respPromise = p; }
  });
  const navOffline = await respPromise;
  assert.equal(navOffline.status, 200);
  assert.equal(navOffline.body, "shell");
});

test("Renderer._drawTraining exibe frame advantage com cores semanticas", () => {
  const { MK } = loadGameModules(["js/renderer.js"]);
  const drawn = [];
  MK.Sprites = {
    text: (_ctx, text, _x, _y, opts) => drawn.push({ text, color: opts.color })
  };
  const ctx = { save() {}, restore() {}, fillRect() {}, fillStyle: "" };
  const renderer = Object.create(MK.Renderer.prototype);

  renderer._drawTraining(ctx, { last: 8, combo: 1, total: 8, frameAdv: 5 });
  assert.equal(drawn[1].text, "ADV +5F");
  assert.equal(drawn[1].color, "#55ff88");

  drawn.length = 0;
  renderer._drawTraining(ctx, { last: 8, combo: 0, total: 0, frameAdv: -4 });
  assert.equal(drawn[1].text, "ADV -4F");
  assert.equal(drawn[1].color, "#ff6b6b");

  drawn.length = 0;
  renderer._drawTraining(ctx, { last: 8, combo: 1, total: 8, frameAdv: 0 });
  assert.equal(drawn[1].text, "ADV 0F");
  assert.equal(drawn[1].color, "#ffe066");

  drawn.length = 0;
  renderer._drawTraining(ctx, { last: 0, combo: 0, total: 0, frameAdv: null });
  assert.equal(drawn[1].text, "ADV --");
  assert.equal(drawn[1].color, "#7ef9ff");
});

test("Renderer.setRoundTimer suporta tempo infinito (Infinity / -1) e desenha simbolo infinito", () => {
  const { MK } = loadGameModules(["js/renderer.js"]);
  const renderer = Object.create(MK.Renderer.prototype);
  renderer.world = { VIEW_W: 640, VIEW_H: 360, FLOOR_Y: 300 };
  renderer._animClock = 0;

  renderer.setRoundTimer(Infinity);
  assert.equal(renderer._roundTimer, Infinity);

  renderer.setRoundTimer(-1);
  assert.equal(renderer._roundTimer, Infinity);

  let rects = 0;
  const ctx = {
    save() {},
    restore() {},
    fillRect() { rects += 1; },
    fillStyle: "",
    imageSmoothingEnabled: true
  };
  renderer._drawRoundTimer(ctx);
  assert.ok(rects > 20, "Deve desenhar a moldura e o glifo pixel-art de infinito");
});

test("Renderer._drawBackground aplica overscan de parallax e _drawStageVignette desenha vinheta", () => {
  const { MK } = loadGameModules(["js/renderer.js"]);
  const renderer = Object.create(MK.Renderer.prototype);
  renderer.world = { VIEW_W: 640, VIEW_H: 360, FLOOR_Y: 300 };
  renderer._bgReady = true;
  renderer._bgImage = { naturalWidth: 640, naturalHeight: 360 };

  const calls = [];
  const grad = { addColorStop() {} };
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: "",
    drawImage(_img, _sx, _sy, _sw, _sh, dx, dy, dw, dh) {
      calls.push({ kind: "drawImage", dx, dy, dw, dh });
    },
    createLinearGradient() { return grad; },
    createRadialGradient() {
      calls.push({ kind: "radialGrad" });
      return grad;
    },
    fillRect(x, y, w, h) {
      calls.push({ kind: "fillRect", x, y, w, h });
    }
  };

  renderer._drawBackground(ctx, 4);
  const bgCall = calls.find((c) => c.kind === "drawImage");
  assert.ok(bgCall, "Deve chamar drawImage para o fundo");
  assert.equal(bgCall.dx, -4);
  assert.equal(bgCall.dw, 656, "Overscan horizontal deve ser +16px");

  // Valores extremos são limitados a [-6, +6]
  calls.length = 0;
  renderer._drawBackground(ctx, 99);
  assert.equal(calls.find((c) => c.kind === "drawImage").dx, -2);

  calls.length = 0;
  renderer._drawStageVignette(ctx);
  assert.equal(calls[0].kind, "radialGrad");
  assert.equal(calls[1].kind, "fillRect");
});
