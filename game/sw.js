const cacheName='butter-alley-offline-v11';
const files=['./','index.html','style.css','catalog.js','rules.js','app.js','ui.js','audio.js','manifest.webmanifest','art/Jua.ttf','art/icon.png','art/icon-192.png','art/OFL.txt',...['toast-veggie',...Array.from({length:24},(_,i)=>'toast-'+String(i+1).padStart(2,'0')),'bagel','brioche','hashbrown','bacon','shrimp','chicken','beef','cabbage','jambon','scramble','pickles','sauce','coffee','soda','tots','jam','soup','slaw','almond','corn','seasoning','clearSoda','kiwiJar','peachJar','shop','walk-day','walk-evening','trial-clock','butter','miso','bread','golden','burnt','egg','ham','cheese','lettuce','tomato','wrapped','juice',...['cat','bunny','pup','commuter','neighbor','student','grandma','worker','reader'].flatMap(k=>['wait','late','happy'].map(m=>k+'-'+m))].map(x=>'art/'+x+'.webp')];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('butter-alley-offline-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET' || !e.request.url.startsWith(self.registration.scope))return;
  e.respondWith(caches.open(cacheName).then(async c=>{
    const hit=await c.match(e.request);
    if(hit)return hit;
    if(e.request.mode==='navigate'){const page=await c.match('index.html');if(page)return page;}
    return fetch(e.request);
  }));
});
