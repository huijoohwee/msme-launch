const cacheName='msme-launch-' + BUILD_ID;
const scope=self.registration.scope;
const urls=CORE.map(path=>new URL(path,scope).href);
const indexUrl=new URL('assets/'+BUILD_ID+'/index.html',scope).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const existing=await cache.match(indexUrl);
    try {
      await cache.addAll(urls);
    } catch (error) {
      if (!existing) await caches.delete(cacheName);
      throw error;
    }
    // The replacement only takes control once its whole initial bundle is saved.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const previous=(await caches.keys()).filter(key=>key.startsWith('msme-launch-') && key!==cacheName);
    // A tab from the preceding edition can still request its immutable chunks.
    await Promise.all(previous.slice(0,-1).map(key=>caches.delete(key)));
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
      return (await cache.match(indexUrl)) || fetch(req);
    }
    const stored=await cache.match(req) || (url.pathname.includes('/assets/') && await caches.match(req));
    if (stored) return stored;
    const response=await fetch(req);
    if(response.ok && url.pathname.includes('/assets/'+BUILD_ID+'/')) await cache.put(req,response.clone());
    return response;
  })());
});
