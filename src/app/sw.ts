import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Never cache auth, create_order RPC, or payment proof uploads
    {
      matcher: ({ url }) =>
        url.pathname.includes("/auth/") ||
        url.pathname.includes("/rpc/create_order") ||
        url.pathname.includes("/storage/v1/object/payment-proofs") ||
        url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    // Catalog / menu / tenant data: Network First with 3s timeout
    {
      matcher: ({ url }) =>
        url.pathname.includes("/rest/v1/") ||
        url.pathname.startsWith("/beranda") ||
        url.pathname.startsWith("/stan/"),
      handler: new NetworkFirst({
        cacheName: "ecanteen-catalog-cache",
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 60,
            maxAgeSeconds: 60 * 60 * 24,
          }),
        ],
      }),
    },
    // Images & fonts: Cache First
    {
      matcher: ({ request }) =>
        request.destination === "image" || request.destination === "font",
      handler: new CacheFirst({
        cacheName: "ecanteen-media-cache",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 100,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          }),
        ],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  try {
    const payload = event.data.json() as {
      title?: string;
      body?: string;
      url?: string;
    };
    const title = payload.title ?? "E-Canteen Unpam Viktor";
    const options: NotificationOptions = {
      body: payload.body ?? "Status pesanan Anda telah diperbarui.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url ?? "/pesanan" },
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    // Ignore malformed push payload
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url ?? "/pesanan";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});

serwist.addEventListeners();
