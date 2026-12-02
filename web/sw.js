const cacheName='msme-launch-' + BUILD_ID;
const scope=self.registration.scope;
const urls=CORE.map(path=>new URL(path,scope).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls)));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const key of await caches.keys()) if (key.startsWith('msme-launch-') && key!==cacheName) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  const url=new URL(req.url);
  if (req.method!=='GET' || !req.url.startsWith(scope) || url.pathname.endsWith('/health.json')) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if (req.mode==='navigate') {
      // The HTML and its hashed assets are one installation. A failed update preserves the last edition.
      return (await cache.match(new URL('assets/'+BUILD_ID+'/index.html',scope).href)) || fetch(req);
    }
    const stored=await cache.match(req);
    if (stored) return stored;
    const response=await fetch(req);
    if(response.ok && url.pathname.includes('/assets/'+BUILD_ID+'/')) await cache.put(req,response.clone());
    return response;
  })());
});
