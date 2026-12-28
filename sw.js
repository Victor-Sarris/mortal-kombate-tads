"use strict";

const CACHE_NAME = "mortal-kode-v1";

/**
 * Núcleo leve (app shell) pré-cacheado na instalação.
 * Sprites e músicas entram em cache sob demanda (runtime) para não pesar o primeiro acesso.
 */
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/favicon.ico",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./css/style.css",
  "./css/game.css",
  "./css/welcome.css",
  "./css/characterSelect.css",
  "./css/online.css",
  "./css/touchControls.css",
  "./css/extras.css",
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
  "./js/main.js"
];

const RUNTIME_ASSET_EXT = /\.(?:webp|png|jpe?g|ico|mp3|ogg|woff2?)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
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
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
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
      const fallback = await caches.match("./index.html");
      if (fallback) {
        return fallback;
      }
    }
    return new Response("", { status: 503, statusText: "Offline" });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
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
