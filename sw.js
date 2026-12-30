// Sempre busca a versão nova na internet; a cópia guardada só serve para abrir a tela sem conexão.
// Dados do Supabase não são guardados.
const CACHE = 'familyfinance-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || Response.error()))
  );
});

// Notificações de vencimento
self.addEventListener('push', e => {
  let aviso = {};
  try { aviso = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(aviso.titulo || 'FamilyFinance', {
    body: aviso.texto || 'Você tem contas para conferir.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'vencimentos', renotify: true
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(abertas =>
    abertas.length ? abertas[0].focus() : self.clients.openWindow('/')));
});
