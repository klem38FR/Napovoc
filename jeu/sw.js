// Hors connexion : le jeu entier est mis en réserve à la première visite.
// En ligne, chaque fichier est revérifié auprès du serveur (réponse 304 s'il n'a pas changé) : on joue toujours à la dernière version.
const RESERVE = 'napovoc', FICHIERS = [
  'index.html', 'style.css', 'manifest.webmanifest', 'sons/oignon.mp3', 'icones/192.png', 'icones/512.png', 'icones/masque.png',
  ...['bataille', 'carte', 'foule', 'ia', 'ordres', 'principal', 'rendu', 'scenarios', 'sons', 'voix'].map(n => `js/${n}.js`),
  ...['cavalier.glb', 'cavalier.json', 'decor.glb', 'homme.glb', 'homme.json'].map(n => 'modeles/' + n),
  'polices/bodoni-moda.woff2', 'polices/instrument-sans.woff2',
  ...['three.module.min.js', 'three.core.min.js', 'addons/BufferGeometryUtils.js', 'addons/GLTFLoader.js', 'addons/SkeletonUtils.js'].map(n => 'vendor/' + n),
];
const url = f => new URL(f, registration.scope).href;
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(RESERVE).then(c => c.addAll(FICHIERS.map(url)))); });
addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(RESERVE), garde = new Set(FICHIERS.map(url)); for (const r of await c.keys()) if (!garde.has(r.url)) await c.delete(r);
  await clients.claim();
})()));
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); u.search = ''; u.hash = ''; if (u.href === registration.scope) u.pathname += 'index.html';
  if (q.method !== 'GET' || !FICHIERS.some(f => url(f) === u.href)) return;
  e.respondWith((async () => {
    const c = await caches.open(RESERVE);
    try { const r = await fetch(u.href, { cache: 'no-cache' }); if (r.ok) { e.waitUntil(c.put(u.href, r.clone())); return r; } return await c.match(u.href) ?? r; }
    catch (x) { const r = await c.match(u.href); if (r) return r; throw x; }
  })());
});
