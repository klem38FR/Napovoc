// La réserve hors connexion doit contenir exactement les fichiers du jeu.
import { readdirSync, readFileSync, existsSync } from 'node:fs'; import assert from 'node:assert/strict';
const J = new URL('../jeu/', import.meta.url), sw = readFileSync(new URL('sw.js', J), 'utf8');
const liste = Function(sw.slice(sw.indexOf('const RESERVE'), sw.indexOf('const url')) + 'return FICHIERS')();
const tous = readdirSync(J, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => (f.parentPath + '/' + f.name).split('/jeu/')[1].replace(/^\/+/, '').replace(/\/\//g, '/'));
assert.deepEqual([...liste].sort(), tous.filter(f => f !== 'sw.js' && !/LICEN[CS]E|bataille\.jpg/.test(f)).sort());
const m = JSON.parse(readFileSync(new URL('manifest.webmanifest', J))); for (const i of [...m.icons, ...m.screenshots]) assert(existsSync(new URL(i.src, J)), i.src);
console.log(`hors connexion : ${liste.length} fichiers en réserve`);
