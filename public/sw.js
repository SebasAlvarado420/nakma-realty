/* NAKMA Panel — service worker: notificaciones push + requisito de instalabilidad. */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "NAKMA Panel", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "NAKMA Panel", {
      body: data.body || "",
      icon: "/icons/panel-192.png",
      badge: "/icons/panel-192.png",
      vibrate: [120, 60, 120],
      data: { url: data.url || "/admin" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/admin";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        for (const win of windows) {
          if (win.url.includes("/admin") && "focus" in win) {
            win.navigate(url);
            return win.focus();
          }
        }
        return self.clients.openWindow(url);
      })
  );
});

/* Un manejador de fetch (aunque sea pasivo) es requisito para que el panel
   sea instalable como app en Android/Chrome. */
self.addEventListener("fetch", () => {});
