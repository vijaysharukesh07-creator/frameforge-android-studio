const CACHE="frameforge-mobile-v19";
const CORE=["./","./index.html","./ui-bootstrap.js","./styles.css","./app.js","./rig-studio.js","./production-studio.js","./cinema-pipeline.js","./sequencing-engine.js","./movie-director.js","./production-stages.js","./manifest.webmanifest"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(u.origin===location.origin)e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});