const CACHE_NAME = 'ar-mastitis-pro-v1.1.0';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './public/icon-192.png',
  './public/icon-512.png',
  './public/logo.png',
  './css/tokens.css',
  './css/base.css',
  './css/components.css',
  './css/print.css',
  './js/app.js',
  './js/data/researchSources.js',
  './js/data/regulations.js',
  './js/data/medicines.js',
  './js/data/knowledgeBase.js',
  './js/engine/diagnosticEngine.js',
  './js/engine/treatmentEngine.js',
  './js/i18n/en.js',
  './js/i18n/hi.js',
  './js/i18n/index.js',
  './js/db/storage.js',
  './js/utils/icons.js',
  './js/utils/imageProcessor.js',
  './js/utils/pdfExport.js',
  './js/utils/whatsapp.js',
  './js/ui/store.js',
  './js/ui/firstLaunch.js',
  './js/ui/medicineChecklist.js',
  './js/ui/home.js',
  './js/ui/step1.js',
  './js/ui/step2.js',
  './js/ui/step3.js',
  './js/ui/history.js',
  './js/ui/settings.js',
  './js/ui/about.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
