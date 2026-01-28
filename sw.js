
const CACHE_NAME = 'litio-v2-cache-v3'; // Incrementado para asegurar la actualización del SW
const BOOK_CACHE_NAME = 'litio-book-content-cache-v1'; // Caché específico para el contenido de los libros
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  // Consider adding other critical static assets if they are not covered by the above
  // or if they are fetched dynamically (like specific font files).
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Service Worker: Caching core assets.');
      return cache.addAll(ASSETS.concat([
        'https://cdn.tailwindcss.com',
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap'
      ]));
    }).then(() => self.skipWaiting())
    .catch(error => console.error('Service Worker: Failed to cache core assets during install.', error))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME && key !== BOOK_CACHE_NAME).map(key => {
          console.log('Service Worker: Deleting old cache:', key);
          return caches.delete(key);
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);
  const isGeminiApiCall = requestUrl.hostname.includes('generativelanguage.googleapis.com');

  if (isGeminiApiCall) {
    // Strategy: Cache First, Stale-While-Revalidate for Gemini API calls
    // Prioritizes speed for existing content, allows offline, and updates in background.
    event.respondWith(
      caches.open(BOOK_CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(event.request);
        const networkFetch = fetch(event.request)
          .then(async (networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              await cache.put(event.request, networkResponse.clone());
              console.log('Service Worker: Fetched and cached new Gemini API response for:', event.request.url);
            }
            return networkResponse;
          })
          .catch((error) => {
            console.warn('Service Worker: Network fetch failed for Gemini API:', event.request.url, error);
            // If network fails, and there's no cached response, throw an error
            if (!cachedResponse) {
              throw new Error('Network request failed and no cache available.');
            }
            return new Response('Failed to retrieve book content (offline or network error).', { status: 503, statusText: 'Service Unavailable' });
          });

        if (cachedResponse) {
          console.log('Service Worker: Serving Gemini API response from cache for (instant):', event.request.url);
          // Revalidate in background to update cache for next time
          event.waitUntil(networkFetch);
          return cachedResponse;
        } else {
          // No cached response, wait for network
          console.log('Service Worker: No cache, fetching Gemini API response from network for:', event.request.url);
          return networkFetch;
        }
      }).catch(error => {
        console.error('Service Worker: Failed to handle Gemini API request:', event.request.url, error);
        return new Response('Failed to retrieve book content (offline or network error).', { status: 503, statusText: 'Service Unavailable' });
      })
    );
  } else {
    // Strategy: Cache First, falling back to network for other assets
    // This prioritizes speed for static assets that don't change often.
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        // If not in cache, fetch from network and cache it for future use
        return fetch(event.request).then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return networkResponse;
        }).catch(error => {
          console.error('Service Worker: Fetch failed for non-Gemini asset:', event.request.url, error);
          // Optionally, return a fallback page for offline users (e.g., if index.html failed)
          // return caches.match('/index.html'); 
        });
      })
    );
  }
});
