self.addEventListener('install',event=>event.waitUntil(caches.open('tr-offline-1').then(c=>c.add('/offline.html'))))
self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')))})
