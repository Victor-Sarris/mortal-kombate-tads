"use strict";

const APP_CACHE_NAME = "mortal-kode-app-v6";
const MEDIA_CACHE_NAME = "mortal-kode-media-v1";
const MAX_MEDIA_ENTRIES = 120;
const ACTIVE_CACHES = [APP_CACHE_NAME, MEDIA_CACHE_NAME];

/**
 * Núcleo leve (app shell) pré-cacheado na instalação.
 * Sprites e músicas entram em um cache separado sob demanda, com limite de entradas.
 */
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/favicon.ico",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./css/tokens.css",
  "./css/style.css",
  "./css/game.css",
  "./css/welcome.css",
  "./css/characterSelect.css",
  "./css/online.css",
  "./css/touchControls.css",
  "./css/extras.css",
  "./css/menuScreens.css",
  "./js/fighterData.js",
  "./js/roster.js",
  "./js/characterRoster.js",
  "./js/characterLoader.js",
  "./js/collision.js",
  "./js/save.js",
  "./js/moves.js",
  "./js/combat.js",
  "./js/input.js",
  "./js/gameManager.js",
  "./js/player.js",
  "./js/sprites.js",
  "./js/animator.js",
  "./js/projectiles.js",
  "./js/arenaObjects.js",
  "./js/stageLife.js",
  "./js/finishers.js",
  "./js/campaign.js",
  "./js/renderer.js",
  "./js/ui.js",
  "./js/ai.js",
  "./js/network.js",
  "./js/touchControls.js",
  "./js/gamepad.js",
  "./js/fullscreen.js",
  "./js/extras.js",
  "./js/secrets.js",
  "./js/game.js",
  "./js/music.js",
  "./js/hitSounds.js",
  "./js/audio.js",
  "./js/welcome.js",
  "./js/characterSelect.js",
  "./js/menuScreens.js",
  "./js/main.js"
];

const RUNTIME_ASSET_EXT = /\.(?:webp|png|jpe?g|ico|mp3|ogg|woff2?)$/i;

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) {
    return 0;
  }
  const excess = keys.length - maxEntries;
  for (let i = 0; i < excess; i++) {
    await cache.delete(keys[i]);
  }
  return excess;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => trimCache(MEDIA_CACHE_NAME, MAX_MEDIA_ENTRIES))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(APP_CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    if (request.mode === "navigate") {
      const fallback = await cache.match("./index.html");
      if (fallback) {
        return fallback;
      }
    }
    return new Response("", { status: 503, statusText: "Offline" });
  }
}

async function cacheFirst(request) {
  // Ícones pré-cacheados no app shell não duplicam nem ocupam espaço no cache de mídia
  const appCache = await caches.open(APP_CACHE_NAME);
  const inApp = await appCache.match(request);
  if (inApp) {
    return inApp;
  }

  const mediaCache = await caches.open(MEDIA_CACHE_NAME);
  const cached = await mediaCache.match(request);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      await mediaCache.put(request, response.clone());
      await trimCache(MEDIA_CACHE_NAME, MAX_MEDIA_ENTRIES);
    }
    return response;
  } catch {
    return new Response("", { status: 503, statusText: "Offline" });
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") {
    return;
  }

  const url = new URL(req.url);
  // Não intercepta WebSocket, APIs externas ou servidores em outra origem
  if (url.origin !== self.location.origin) {
    return;
  }

  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith(".css")) {
    event.respondWith(networkFirst(req));
    return;
  }

  if (RUNTIME_ASSET_EXT.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
  }
});
