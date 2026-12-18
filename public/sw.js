self.addEventListener('install',event=>event.waitUntil(caches.open('tr-offline-3').then(c=>c.add(new Request('/offline.html',{cache:'no-store'})))))
self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')))})
