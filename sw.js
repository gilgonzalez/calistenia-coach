// Service worker: offline + recordatorios en segundo plano
const VERSION = 'cc-v32'; // súbelo al cambiar archivos
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/styles.css', './css/journal.css', './css/sports.css', './css/sleep.css', './fonts/mynerve.woff2', './fonts/caveatbrush.woff2',
  './js/app.js', './js/coach.js', './js/data.js', './js/store.js', './js/pose.js', './js/trainer.js', './js/chat.js', './js/mascot.js', './js/memory.js', './js/program.js', './js/exinfo.js', './js/figure.js', './js/speech.js', './js/coaches.js', './js/mygym.js', './js/mygym-map.js', './js/mygym-config.js', './js/mygym-catalog.js', './js/photos.js', './js/photo-db.js', './js/neural-voice.js', './js/voice-worker.js', './js/brain.js', './js/routines.js', './js/technique.js', './js/activities.js', './js/challenges.js', './js/guided.js', './js/journal.js', './js/journal-view.js', './js/sports.js', './js/sports-view.js', './js/media.js', './js/sleep.js', './js/sleep-view.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'cc-meta' && k !== 'cc-voices').map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Stale-while-revalidate: arranca al instante y se actualiza sola en segundo plano
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async cache => {
      const key = req.mode === 'navigate' && new URL(req.url).pathname.endsWith('/') ? './index.html' : req;
      const cached = await cache.match(key, { ignoreSearch: true });
      const network = fetch(req, { cache: 'no-cache' }).then(res => {
        if (res.ok) cache.put(key, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});

const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };

async function remind() {
  const res = await caches.match(new URL('__meta.json', self.registration.scope).href);
  if (!res) return;
  const m = await res.json();
  if (!m.reminders) return;
  const now = new Date();
  if (now.getHours() < m.reminderHour) return;
  const last = m.lastWorkout ? new Date(m.lastWorkout) : null;
  if (last && dayKey(last) === dayKey(now)) return;
  const days = last ? Math.round((now - last) / 864e5) : null;
  // Lo acordado en el chat para hoy (rutina o descanso) manda sobre los días fijos
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const planned = m.planDates?.[iso];
  if (planned === false) return;
  const trainingDay = planned ?? (m.trainingDays || []).includes(now.getDay());
  if (!trainingDay && (days == null || days < 3)) return;
  const duro = m.tone !== 'suave';
  // Otro deporte en los dos últimos días: no está parado
  const active = !!m.lastActivity && now - new Date(m.lastActivity) < 2 * 864e5;
  if (!trainingDay && active) return;
  let body;
  if (days == null) body = duro ? 'Todavía no has hecho tu primer entreno. ¿A qué esperas?' : 'Tu primer entreno te está esperando.';
  else if (days >= 5 && !active) body = duro ? `${days} días sin entrenar, ${m.name}. Esto ya es abandono. Hoy entrenas.` : `${days} días sin entrenar. Hoy es buen día para volver.`;
  else if (trainingDay) body = duro ? `Hoy toca entrenar, ${m.name}. No me hagas ir a buscarte.` : 'Hoy toca entrenar. ¡Vamos!';
  else body = duro ? `${days} días parado. Los músculos no crecen con excusas.` : `Llevas ${days} días sin entrenar.`;
  await self.registration.showNotification('Tu coach de calistenia', {
    body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'cc-reminder', renotify: false,
  });
}

self.addEventListener('periodicsync', e => {
  if (e.tag === 'cc-reminder') e.waitUntil(remind());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(list => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow('./#/home');
    }),
  );
});
