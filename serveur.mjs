// Petit serveur local du jeu (Node, sans dépendance) : node serveur.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const racine = fileURLToPath(new URL('.', import.meta.url)), port = +(process.argv[2] ?? 8123);
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg' };
createServer(async (q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  if (p === '/') { r.writeHead(302, { location: '/jeu/index.html' }).end(); return; }
  const f = normalize(join(racine, p));
  if (!['jeu', 'tests'].some(d => f.startsWith(join(racine, d) + sep))) { r.writeHead(403).end(); return; }
  try { const d = await readFile(f); r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'content-length': d.length, 'cache-control': 'no-cache' }).end(d); } catch { r.writeHead(404).end('introuvable'); }
}).listen(port, '127.0.0.1', () => console.log(`Napovoc : http://localhost:${port}/`));
