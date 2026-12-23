self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (_) { payload = { title: "Profit Pulse Trader", body: event.data ? event.data.text() : "You have a new update." }; }

  const title = payload.title || "Profit Pulse Trader";
  const options = {
    body: payload.body || "You have a new trading update.",
    tag: payload.data?.type ? "profit-pulse-" + payload.data.type : "profit-pulse-update",
    renotify: true,
    data: payload.data || { url: "/profit-pulse-trader/#live" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/profit-pulse-trader/#live", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin + "/profit-pulse-trader/") && "focus" in client) {
        await client.focus();
        client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
