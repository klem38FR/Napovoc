// Les batailles jouables. Affrontements imaginaires, décor inspiré de la campagne d'Autriche de 1809.
import { Bataille } from './bataille.js';
import { IA } from './ia.js';
const PI = Math.PI;

function rapport(b) {
  const f = b.bilan('fr'), a = b.bilan('at');
  if (b.t < 5) return null;
  if (a.actives === 0 || a.vifs < a.total * .2) return 'victoire';
  if (f.actives === 0 || f.vifs < f.total * .17) return 'defaite';
  return null;
}

export const SCENARIOS = {
  manoeuvre: {
    titre: 'Champ de manœuvre', sous: 'Apprendre à commander à la voix, pas à pas', duree: '5 min', repos: true,
    creer(o) {
      const b = new Bataille({ ...o, niveau: 0, regle: null });
      b.ajoute('fusiliers', 'fr', -30, 150, PI); b.ajoute('garde', 'fr', 12, 150, PI); b.ajoute('hussards', 'fr', 70, 165, PI); b.ajoute('batterie', 'fr', -75, 160, PI);
      b.ajoute('etatmajor', 'fr', -8, 192, PI);
      b.ajoute('a_ligne', 'at', -8, -50, 0);
      return b;
    },
    etapes: [
      { dire: 'Infanterie 1', but: 'Sélectionnez un régiment en disant son nom.', ok: (b, s) => s.some(u => u.type === 'infanterie' && u.numero === 1) },
      { dire: 'En avant', but: "L'unité sélectionnée obéit à l'ordre qui suit.", ok: b => b.unites[0].z < 146 },
      { dire: 'Infanterie 1 en carré', but: 'On peut tout dire en une phrase. Le carré arrête la cavalerie.', ok: b => b.unites[0].formation === 'carre' },
      { dire: 'Artillerie 1, tirez sur l’infanterie ennemie', but: 'Désignez une cible par son nom, suivi de « ennemie ».', ok: b => b.unites[3].tues > 0 },
      { dire: 'Cavalerie 1, contournez par la droite', but: 'La cavalerie prend l’ennemi à revers.', ok: b => b.unites[2].ordre.t === 'contourner' || b.unites[2].melee > 0 || b.unites[2].tues > 0 },
      { dire: 'Cavalerie 1, retraite', but: 'Dégagez-la avant qu’elle ne s’épuise.', ok: b => !!b.unites[2].ordre.retraite },
      { dire: 'Toute l’infanterie, en ligne, puis attaquez', but: '« Puis » enchaîne deux ordres, « toute l’infanterie » les groupe.', ok: b => b.unites.slice(0, 2).every(u => u.ordre.t === 'attaquer' || u.cible || u.tues > 0) },
      { dire: 'Vive l’Empereur !', but: 'Rendez courage à l’armée.', ok: b => b.acclam > 0 },
    ],
  },
  marchfeld: {
    titre: 'La plaine du Marchfeld', sous: 'Bataille rangée : 8 unités contre 9', duree: '5 à 10 min',
    consigne: 'Brisez l’armée autrichienne. La colline, à droite, domine la plaine.',
    creer(o) {
      const b = new Bataille({ ...o, regle: rapport });
      b.ajoute('fusiliers', 'fr', -62, 142, PI); b.ajoute('fusiliers', 'fr', -16, 138, PI); b.ajoute('voltigeurs', 'fr', 78, 128, PI); b.ajoute('garde', 'fr', 4, 176, PI);
      b.ajoute('cuirassiers', 'fr', 122, 158, PI); b.ajoute('hussards', 'fr', -130, 156, PI); b.ajoute('batterie', 'fr', 24, 148, PI); b.ajoute('batterie', 'fr', -104, 140, PI); b.ajoute('etatmajor', 'fr', -14, 208, PI);
      for (const [x, z, t] of [[-120, -165, 75], [-60, -185, 15], [0, -190, 30], [60, -185, 20], [120, -165, 110]]) { const u = b.ajoute('a_ligne', 'at', x, z, 0); u.reveil = t; }
      b.ajoute('a_cuirassiers', 'at', 175, -160, 0).reveil = 150; b.ajoute('a_hussards', 'at', -185, -160, 0).reveil = 95;
      b.ajoute('a_batterie', 'at', -30, -138, 0); b.ajoute('a_batterie', 'at', 90, -130, 0);
      b.ia = new IA(b, 'attaque'); return b;
    },
  },
  moulin: {
    titre: 'Tenir le moulin', sous: 'Défense : trois vagues, puis les renforts', duree: '5 à 10 min',
    consigne: 'Gardez au moins une unité près du moulin. Les cuirassiers arrivent à la cinquième minute.',
    creer(o) {
      const b = new Bataille({ ...o, regle: null });
      b.ajoute('fusiliers', 'fr', -205, 96, PI); b.ajoute('garde', 'fr', -160, 98, PI); b.ajoute('batterie', 'fr', -182, 92, PI); b.ajoute('hussards', 'fr', -235, 130, PI); b.ajoute('etatmajor', 'fr', -170, 146, PI);
      const vague = [[0, [['a_ligne', -230, -120], ['a_ligne', -165, -130]]], [95, [['a_ligne', -120, -130], ['a_hussards', -60, -120], ['a_batterie', -190, -110]]], [210, [['a_ligne', -210, -150], ['a_ligne', -140, -150], ['a_cuirassiers', -40, -110]]]];
      let perdu = 0;
      b.sc.regle = b => {
        while (vague.length && b.t >= vague[0][0]) { for (const [c, x, z] of vague.shift()[1]) b.ajoute(c, 'at', x, z, 0); if (b.t > 5) b.dit(null, 'Une nouvelle vague autrichienne sort de la plaine', 'mauvais'); }
        if (b.t > 300 && !b.renfort) { b.renfort = true; const u = b.ajoute('cuirassiers', 'fr', -60, 240, PI), v = b.ajoute('fusiliers', 'fr', -110, 245, PI); b.emet('renfort', {}); b.dit(u, `Les renforts arrivent : ${u.nom} et ${v.nom}`, 'bon'); }
        const tient = b.unites.some(u => u.camp === 'fr' && u.combative && u.type !== 'napoleon' && Math.hypot(u.x + 182, u.z - 110) < 75);
        perdu = tient ? 0 : perdu + .05; if (perdu > 25) return 'defaite';
        const r = rapport(b); return r === 'victoire' && vague.length ? null : r;
      };
      b.ia = new IA(b, 'attaque'); return b;
    },
  },
};
