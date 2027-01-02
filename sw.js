// Solo avisos: la app siempre se carga de la red.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Daily', { body: d.body || 'Hay cosas nuevas para ver.', icon: 'icono-512-2.png', tag: 'daily' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const c = await self.clients.matchAll({ type: 'window' });
    return c[0] ? c[0].focus() : self.clients.openWindow('./');
  })());
});
