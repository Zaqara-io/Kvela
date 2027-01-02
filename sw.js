// Kvela: only push notifications. No fetch handler, so pages load from the network as before.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  if (/#game=/.test(d.url || '')) e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage({ kvInv: 1 })))); // Kvela открыта: приглашение покажется прямо в ней
  if (/#fb=/.test(d.url || '')) e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage({ kvFb: 1 })))); // новый отзыв: число на кнопке обновится сразу
  e.waitUntil(self.registration.showNotification(d.title || 'Kvela', {
    body: d.body || '', tag: d.tag || undefined, data: { url: d.url || './Kvela.html' },
    ...(d.img ? { icon: d.img, image: d.img } : {}) // постер серии: iPhone пока показывает только значок приложения
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './Kvela.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) { c.postMessage({ akOpen: url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
