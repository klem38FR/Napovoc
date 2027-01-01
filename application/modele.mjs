// Télécharge le modèle vocal français (Apache-2.0) dans modele-vocal/. Trop gros pour Git : 127 Mo.
import { createHash } from 'node:crypto'; import { createReadStream, existsSync, mkdirSync, readdirSync, copyFileSync, rmSync, readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), but = join(ici, 'modele-vocal'), nom = 'sherpa-onnx-streaming-zipformer-fr-2023-04-14';
const SOMMES = JSON.parse(readFileSync(join(ici, 'modele.json')));
const somme = f => new Promise((ok, ko) => { const h = createHash('sha256'); createReadStream(f).on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', ko); });
const complet = async () => { for (const [f, s] of Object.entries(SOMMES)) if (!existsSync(join(but, f)) || await somme(join(but, f)) !== s) return false; return true; };
if (!await complet()) {
  const t = join(ici, '.modele-tmp'); mkdirSync(t, { recursive: true }); mkdirSync(but, { recursive: true });
  const courir = (c, a) => execFileSync(c, a, { cwd: t, stdio: 'inherit' });
  courir('curl', ['-fsSL', '--retry', '3', '-o', 'm.tar.bz2', `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${nom}.tar.bz2`]); courir('tar', ['-xjf', 'm.tar.bz2']);
  for (const f of readdirSync(join(t, nom))) if (f in SOMMES) copyFileSync(join(t, nom, f), join(but, f));
  rmSync(t, { recursive: true, force: true }); if (!await complet()) throw Error('modèle vocal corrompu ou modifié');
}
console.log('modèle vocal prêt');
