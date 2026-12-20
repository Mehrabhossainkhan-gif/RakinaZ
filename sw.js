const SHELL_CACHE = "shell-v2";
const DATA_CACHE = "data-v2";
const CURRENT_CACHES = new Set([SHELL_CACHE, DATA_CACHE]);
const APP_BASE_URL = new URL("./", self.location.href);
const VERSION_URL = new URL("data/version.json", APP_BASE_URL);
const DATA_DIRECTORY_URL = new URL("data/", APP_BASE_URL);
const SHELL_FILES = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/app.js",
  "./js/data.js",
  "./js/search.js",
  "./js/browse.js",
  "./js/router.js",
  "./js/offline.js",
  "./manifest.json",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
];
const DATA_FILES = [
  "./data/version.json",
  "./data/generics.json",
  "./data/brands.json",
  "./data/products.json",
  "./data/classes.json",
  "./data/conditions.json",
  "./data/monographs.json",
  "./data/regimens.json",
  "./data/renal-rules.json",
  "./data/hepatic-rules.json",
  "./data/interactions.json",
  "./data/sources.json",
  "./data/README.md",
];

function appUrl(path) {
  return new URL(path, APP_BASE_URL).href;
}

function isAppRequest(url) {
  return url.origin === APP_BASE_URL.origin && url.pathname.startsWith(APP_BASE_URL.pathname);
}

function isDataRequest(url) {
  return url.pathname.startsWith(DATA_DIRECTORY_URL.pathname);
}

async function notifyClients() {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage({ type: "OFFLINE_READY" });
  }
}

async function hasOfflineShell() {
  const shellCache = await caches.open(SHELL_CACHE);
  const dataCache = await caches.open(DATA_CACHE);
  const [indexPage, versionData] = await Promise.all([
    shellCache.match(appUrl("./index.html")),
    dataCache.match(VERSION_URL.href),
  ]);
  return Boolean(indexPage && versionData);
}

async function reportOfflineStatus(source) {
  if (await hasOfflineShell()) {
    source.postMessage({ type: "OFFLINE_READY" });
  }
}

async function networkFirstVersion(request) {
  const dataCache = await caches.open(DATA_CACHE);
  let response;

  try {
    response = await fetch(request);
  } catch {
    const cachedResponse = await dataCache.match(request);
    return cachedResponse ?? new Response("Offline data version unavailable.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  if (response.ok) {
    await dataCache.put(request, response.clone());
    return response;
  }

  if (response.status >= 500) {
    const cachedResponse = await dataCache.match(request);
    if (cachedResponse) return cachedResponse;
  }

  return response;
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cachedResponse = await cache.match(request);
  if (cachedResponse) return cachedResponse;

  try {
    return await fetch(request);
  } catch {
    return new Response("This resource is unavailable offline.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

async function navigationResponse(request) {
  const shellCache = await caches.open(SHELL_CACHE);
  const cachedPage = await shellCache.match(request);
  if (cachedPage) return cachedPage;

  const appShell = await shellCache.match(appUrl("./index.html"));
  if (appShell) return appShell;

  return new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline</title><body><main><h1>Offline</h1><p>The app shell is not available yet. Connect once to prepare offline access.</p><a href="./index.html#/search">Return to Search</a></main></body></html>',
    {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    },
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const shellCache = await caches.open(SHELL_CACHE);
    const dataCache = await caches.open(DATA_CACHE);
    await shellCache.addAll(SHELL_FILES.map(appUrl));
    await dataCache.addAll(DATA_FILES.map(appUrl));
    await notifyClients();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    const outdatedCaches = cacheNames.filter((name) =>
      (name.startsWith("shell-") || name.startsWith("data-")) && !CURRENT_CACHES.has(name),
    );
    await Promise.all(outdatedCaches.map((name) => caches.delete(name)));
    await self.clients.claim();
    await notifyClients();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
    return;
  }

  if (event.data === "GET_OFFLINE_STATUS" && event.source) {
    event.waitUntil(reportOfflineStatus(event.source));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (!isAppRequest(requestUrl)) return;

  if (request.mode === "navigate") {
    event.respondWith(navigationResponse(request));
    return;
  }

  if (requestUrl.pathname === VERSION_URL.pathname) {
    event.respondWith(networkFirstVersion(request));
    return;
  }

  event.respondWith(cacheFirst(request, isDataRequest(requestUrl) ? DATA_CACHE : SHELL_CACHE));
});
