import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      plugins: [{
        name: "ramayaatri-offline-app-shell",
        generateBundle(_options, bundle) {
          const shellFiles = ["/manifest.webmanifest", "/icon.svg", ...Object.values(bundle)
            .filter((file) => file.type === "asset"
              ? file.fileName === "index.html" || file.fileName.endsWith(".css") || file.fileName.endsWith(".svg") || file.fileName.endsWith(".webmanifest")
              : file.isEntry)
            .map((file) => `/${file.fileName}`)];
          const worker = `
const CACHE = "ramayaatri-app-shell-v1";
const APP_ASSETS = ${JSON.stringify(shellFiles)};
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("ramayaatri-app-shell-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE).then((cache) => cache.put("/index.html", response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match("/index.html")) || Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()));
    return response;
  })));
});
`;
          this.emitFile({ type: "asset", fileName: "sw.js", source: worker });
        },
      }],
    },
  },
});
