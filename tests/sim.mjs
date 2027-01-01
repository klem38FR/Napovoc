// Joue des batailles sans affichage : équilibre, absence de NaN, vitesse.
import { SCENARIOS } from '../jeu/js/scenarios.js';
import { IA } from '../jeu/js/ia.js';
function joue(nom, { niveau = 1, graine = 1, actif = false, max = 900 } = {}) {
  const b = SCENARIOS[nom].creer({ niveau, graine: graine * 7919 }); const t0 = performance.now(); let n = 0;
  const log = [];
  if (actif) { // un commandement français élémentaire : la même IA, retournée
    b.pense = 0;
  }
  while (!b.fini && b.t < max) {
    b.avance(.05); n++;
    if (actif && n % 40 === 0) for (const u of b.unites) if (u.camp === 'fr' && u.combative && !u.melee) {
      const e = b.ennemis(u).filter(v => v.combative).sort((a, c) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(c.x - u.x, c.z - u.z)); const d = v => Math.hypot(v.x - u.x, v.z - u.z);
      const cav = e.find(v => v.type === 'cavalerie');
      if (u.type === 'infanterie') { if (cav && d(cav) < 90) { if (u.formation !== 'carre') b.commande(u, { t: 'former', f: 'carre' }); } else if (u.formation === 'carre') b.commande(u, { t: 'former', f: 'ligne' }); }
      if (u.type === 'cavalerie' && u.ordre.t === 'tenir' && u.fatigue < 30) { const c = e.find(v => v.formation !== 'carre' && d(v) < 150 && (v.moral < 60 || v.type !== 'infanterie')); if (c) b.commande(u, { t: 'charger', cible: c }); }
    }
    if (actif && n % 400 === 0) for (const u of b.unites) if (u.camp === 'fr' && u.etat === 'deroute') b.commande(u, { t: 'rallier' });
    for (const e of b.evts) if (e.t === 'message') log.push(`${b.t.toFixed(0)}s ${e.texte}`); b.evts.length = 0;
  }
  for (const u of b.unites) for (const h of u.hommes) if (!(h.x > -400 && h.x < 400 && h.z > -400 && h.z < 400)) throw Error('homme hors carte ' + u.nom + h.x);
  const f = b.bilan('fr'), a = b.bilan('at');
  console.log(nom, 'niv', niveau, actif ? 'joué' : 'passif', b.fini ?? 'aucun', b.t.toFixed(0) + 's', `FR ${f.vifs}/${f.total} AT ${a.vifs}/${a.total}`, ((performance.now() - t0) / n).toFixed(2) + ' ms/pas');
  return { b, log };
}
const s = process.argv[2] ?? 'marchfeld';
if (process.argv[3] === 'log') console.log(joue(s, { actif: true }).log.join('\n'));
else for (const actif of [false, true]) for (const niveau of [0, 1, 2]) for (const graine of [1, 2]) joue(s, { actif, niveau, graine });
