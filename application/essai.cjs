// Essai automatique de l'application installée : --essai=<dossier de sortie>
// Lance une bataille, injecte des ordres parlés (fichiers WAV) à la place du micro, vérifie que les unités obéissent.
const fs = require('node:fs'), path = require('node:path'), { app } = require('electron');
const ORDRES = [['infanterie-un-en-carre', b => 'carre' === b[0].formation], ['cavalerie-deux-chargez', b => b[5].ordre === 'charger'], ['artillerie-un-cessez-le-feu', b => b[6].tir === 'cesse']];
module.exports = async (fen, dossier) => {
  fs.mkdirSync(dossier, { recursive: true });
  const note = [], dit = t => { note.push(t); fs.writeFileSync(path.join(dossier, 'essai.txt'), note.join('\n') + '\n'); console.log(t); }, js = c => fen.webContents.executeJavaScript(c), dort = ms => new Promise(r => setTimeout(r, ms));
  fen.webContents.on('console-message', e => { if (e.level === 'error') dit('erreur page : ' + e.message); });
  dit('application démarrée'); let code = 1; const limite = setTimeout(() => { dit('ÉCHEC : délai dépassé'); fin(); }, 230000);
  const fin = () => { clearTimeout(limite); app.exit(code); };
  try {
    { // vitesse de la reconnaissance seule, avant que le jeu n'occupe le processeur
      const d = fs.readFileSync(path.join(__dirname, 'essai', ORDRES[0][0] + '.wav')), k = d.indexOf('data') + 8, n = (d.length - k) >> 1, son = Float32Array.from({ length: n }, (_, i) => d.readInt16LE(k + i * 2) / 32768), m = require('./ecoute.cjs').ouvre(fen.modele), t = Date.now();
      for (let i = 0; i < n; i += 1600) m.entend(son.slice(i, i + 1600), 16000); dit(`reconnaissance seule : ${((Date.now() - t) / (n / 16)).toFixed(2)} s de calcul par seconde de parole`);
    }
    for (let i = 0; await js("document.getElementById('jouer')?.disabled !== false"); i++) { if (i > 300) throw Error('chargement du jeu trop long'); await dort(200); }
    dit('jeu chargé, rendu : ' + await js("(()=>{const g=document.createElement('canvas').getContext('webgl2'),x=g.getExtension('WEBGL_debug_renderer_info');return x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'?'})()"));
    await js(`(() => { const ctx = new AudioContext(), d = ctx.createMediaStreamDestination(); window.__dis = async b64 => { const t = await ctx.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer), s = ctx.createBufferSource(); s.buffer = t; s.connect(d); s.start(); };
      navigator.mediaDevices.getUserMedia = async () => { await ctx.resume(); return d.stream; }; __jeu.rendu.regle(0); __jeu.nom = 'marchfeld'; window.__im = 0; (function f() { __im++; requestAnimationFrame(f); })(); document.getElementById('jouer').click(); })()`, true);
    await dort(3000); dit('micro : ' + await js("document.getElementById('entendu').textContent")); let ok = 0;
    // sans carte graphique, le dessin 3D par le processeur prend toute la machine : une fois la première image vérifiée, il est suspendu pendant l'écoute
    dit(`affichage 3D : ${await js('__im')} images en 3 s, suspendu pendant les ordres`); await js("__jeu.rendu.image = () => {}; 0");
    for (const [f, verifie] of ORDRES) {
      await js(`__dis('${fs.readFileSync(path.join(__dirname, 'essai', f + '.wav')).toString('base64')}')`, true); let bon = false, entendu = '', son = 0; const t = Date.now(), im = await js('__im');
      for (let i = 0; i < 120 && !bon; i++) { await dort(250); son = Math.max(son, await js('__jeu.voix.mesure(20)?.niveau ?? 0')); entendu = await js("document.getElementById('entendu').textContent + ' -> ' + document.getElementById('reponse').textContent"); bon = verifie(await js('__jeu.b.unites.map(u => ({ formation: u.formation, ordre: u.ordre.t, tir: u.tir }))')); }
      const T = (Date.now() - t) / 1000; dit(`${bon ? 'ok   ' : 'ÉCHEC'} ${f} : ${entendu} (niveau sonore ${son.toFixed(2)}, ${T.toFixed(1)} s, ${((await js('__im') - im) / T).toFixed(1)} images/s)`); ok += bon && son > .2; await dort(1200);
    }
    const lignes = await js("[...document.querySelectorAll('#phrases li')].map(l => l.innerText.replace(/\\n/g, ' => '))"); dit('transcription : ' + lignes.join(' ; ')); if (lignes.length !== ORDRES.length) ok = 0;
    await js('delete __jeu.rendu.image'); await dort(5000);
    fs.writeFileSync(path.join(dossier, 'bataille.png'), (await fen.webContents.capturePage()).toPNG()); code = ok === ORDRES.length ? 0 : 1; dit(`${ok}/${ORDRES.length} ordres parlés exécutés`);
  } catch (e) { dit('ÉCHEC : ' + e.stack); }
  fin();
};
