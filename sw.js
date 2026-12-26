const CACHE_NAME = 'ar-mastitis-pro-v2.0.0';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './public/logo.png',
  './public/icon-192.png',
  './public/icon-512.png',
  './css/tokens.css',
  './css/base.css',
  './css/components.css',
  './css/print.css',
  './js/app.js',
  './js/data/researchSources.js',
  './js/data/evidenceDb.js',
  './js/data/knowledgeBase.js',
  './js/data/regulations.js',
  './js/data/medicines.js',
  './js/engine/diagnosticEngine.js',
  './js/engine/treatmentEngine.js',
  './js/i18n/index.js',
  './js/i18n/en.js',
  './js/i18n/hi.js',
  './js/db/storage.js',
  './js/utils/icons.js',
  './js/utils/imageProcessor.js',
  './js/utils/pdfExport.js',
  './js/utils/whatsapp.js',
  './js/ui/store.js',
  './js/ui/firstLaunch.js',
  './js/ui/home.js',
  './js/ui/step1.js',
  './js/ui/step2.js',
  './js/ui/step3.js',
  './js/ui/cultureUpdate.js',
  './js/ui/medicineChecklist.js',
  './js/ui/history.js',
  './js/ui/settings.js',
  './js/ui/about.js',
  './js/ui/admin.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('ar-mastitis-pro-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        fetch(event.request)
          .then((fresh) => {
            if (fresh && fresh.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, fresh));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
