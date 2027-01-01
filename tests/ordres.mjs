import assert from 'node:assert/strict';
import { comprends, complet, meilleure, execute } from '../jeu/js/ordres.js';
import { SCENARIOS } from '../jeu/js/scenarios.js';
import { LIEUX } from '../jeu/js/carte.js';
// notation courte : unités > actions
const code = t => comprends(t).cmds.map(k => k.sys ? '#' + k.sys : (k.vue ? 'vue:' : '') + (k.sel ?? []).map(d => d.tous ? 'tous' : d.nap ? 'nap' : (d.corps ?? d.type).slice(0, 3) + d.nums.join('')).join('+') + (k.lieu ? '@' + k.lieu : '') + (k.cible ? '!' + (k.cible.type ?? '').slice(0, 3) + (k.cible.num ?? '') : '')
  + (k.actions.length ? '>' : '') + k.actions.map(a => (a.enchaine ? '~' : '') + a.t + (a.f ? ':' + a.f : '') + (a.d ? ':' + a.d : '') + (a.cote ? ':' + a.cote : '') + (a.lieu ? '@' + a.lieu : '') + (a.nap ? '@nap' : '') + (a.cible ? '!' + (a.cible.corps ?? a.cible.type ?? '').slice(0, 3) + (a.cible.num ?? '') : '') + (a.unite ? '=' + a.unite.type.slice(0, 3) + (a.unite.num ?? '') : '')).join(',')).join(' | ');
const cas = {
  'i 1': 'inf1', 'I1': 'inf1', 'y 1': 'inf1', 'i deux': 'inf2', 'C 1': 'cav1', "c'est un": 'cav1', 'c2': 'cav2', "c'est deux": 'cav2', 'a 1': 'art1', 'à un': 'art1', 'A2': 'art2', 'à deux': 'art2', 'i quatre': 'inf4',
  'i 1 en carré': 'inf1>former:carre', "c'est un chargez": 'cav1>charger', 'à deux tirez': 'art2>tirer', 'i 1 et 2 en ligne': 'inf12>former:ligne', 'i 1 i 3 retraite': 'inf1+inf3>retraite', 'i 1 et c 2 en avant': 'inf1+cav2>direction:avant', 'c 1 contournez i 2 ennemie': 'cav1>contourner!inf2', 'i 2 en carré c 1 chargez': 'inf2>former:carre | cav1>charger',
  "c'est un beau jour": '', 'il y a un problème': '', "c'est une bonne idée": '', 'à un moment donné': '', 'infanterie 1 avancez à 100 mètres': 'inf1>direction:avant', 'à gauche': '>direction:gauche',
  'Infanterie 1': 'inf1', 'cavalerie deux': 'cav2', 'artillerie un': 'art1', "l'infanterie numéro 3": 'inf3', 'première infanterie': 'inf1', 'Infanterie 1, en carré !': 'inf1>former:carre', 'infanterie une formez le carré': 'inf1>former:carre',
  'infanterie hein en carrés': 'inf1>former:carre', 'infanterie de en carré': 'inf2>former:carre', 'infanterie 12 en colonne': 'inf12>former:colonne', 'infanterie 1 et 2 en ligne': 'inf12>former:ligne', 'infanterie 1 et cavalerie 2 retraite': 'inf1+cav2>retraite',
  'chargez': '>charger', 'charger': '>charger', 'retraite': '>retraite', 'repliez-vous': '>retraite', 'tirez': '>tirer', 'feu': '>feu', 'feu à volonté': '>tirer', 'cessez le feu': '>cesser', 'attendez mon ordre': '>attente', 'contournez': '>contourner', 'halte': '>halte',
  'Cavalerie 2 chargez': 'cav2>charger', 'cavalerie 1 contournez par la droite': 'cav1>contourner:droite', "cavalerie 1 contournez l'infanterie ennemie 2 par la gauche": 'cav1>contourner:gauche!inf2', "cavalerie 1 chargez l'artillerie ennemie": 'cav1>charger!art', 'artillerie 1 tirez sur la cavalerie': 'art1>tirer!cav',
  'Artillerie 1, tirez sur l’infanterie ennemie': 'art1>tirer!inf', "attaquez l'infanterie autrichienne 3": '>attaquer!inf3', 'infanterie 1 attaquez cavalerie 2': 'inf1>attaquer!cav2', 'infanterie 1 en carré cavalerie 2 chargez': 'inf1>former:carre | cav2>charger', 'infanterie 1 chargez cavalerie 2 contournez': 'inf1>charger | cav2>contourner',
  'infanterie 2 avancez': 'inf2>direction:avant', 'infanterie 2 en avant puis en ligne': 'inf2>direction:avant,~former:ligne', 'Toute l’infanterie, en ligne, puis attaquez': 'inf>former:ligne,~attaquer', 'infanterie 1 allez au village': 'inf1>aller@village', 'cavalerie 2 à la colline': 'cav2>aller@colline', 'infanterie 3 tenez le moulin': 'inf3>aller@moulin', 'tenez la position': '>halte',
  'tout le monde en avant': 'tous>direction:avant', 'toute la cavalerie chargez': 'cav>charger', "toute l'armée retraite": 'tous>retraite', 'la garde en avant': 'gar>direction:avant', 'les cuirassiers chargez': 'cui>charger', 'hussards à gauche': 'hus>direction:gauche', 'voltigeurs en tirailleurs': 'vol>former:tirailleurs', 'infanterie 1 dispersez-vous': 'inf1>former:tirailleurs',
  "Vive l'Empereur": '>acclamer', 'ralliement': '>rallier', 'infanterie 1 ralliez-vous': 'inf1>rallier', 'infanterie 1 demi-tour': 'inf1>demiTour', 'pivotez à gauche': '>pivoter:gauche', 'infanterie 2 suivez la cavalerie 1': 'inf2>suivre=cav1', 'napoléon allez à la colline': 'nap>aller@colline', "infanterie 1 repliez-vous vers l'empereur": 'inf1>aller@nap',
  'pause': '#pause', 'paramètres': '#parametres', 'reprenez': '#reprise', "vue d'ensemble": '#ensemble', 'montrez cavalerie 1': 'vue:cav1', 'montrez le village': 'vue:@village', 'accélérez le temps': '#vite',
  'enfanterie un en carré': 'inf1>former:carre', 'infenterie 1 avancé': 'inf1>direction:avant', 'cavallerie 2 chargés': 'cav2>charger', 'infanterie 1 attaquez par la gauche': 'inf1>contourner:gauche', 'infanterie 1 baïonnette au canon chargez': 'inf1>charger', 'infanterie 1 reculez': 'inf1>reculer', 'artillerie 2 bombardez infanterie 4': 'art2>tirer!inf4', 'artillerie 1 cessez le feu': 'art1>cesser',
  'infanterie 1 en marche': 'inf1>direction:avant', 'bonjour il fait beau': '', "infanterie 1 occupez le village puis formez le carré": 'inf1>aller@village,~former:carre', "l'artillerie visez la cavalerie ennemie": 'art>tirer!cav', 'chargez les cuirassiers autrichiens': '>charger!cui', "infanterie 1 tirez sur l'ennemi": 'inf1>tirer!',
};
let ko = 0; for (const [t, a] of Object.entries(cas)) { const r = code(t); if (r !== a) { ko++; console.log(`✗ « ${t} »\n   attendu ${a}\n   obtenu  ${r}`); } }
assert.equal(meilleure(['infanterie un encart et', 'infanterie 1 en carré']).texte, 'infanterie 1 en carré');
assert(complet(comprends('infanterie 1 en carré'))); assert(!complet(comprends('infanterie 1')));
const b = SCENARIOS.marchfeld.creer({}); let r = execute(b, comprends('infanterie 1 en carré'), [], LIEUX);
assert.equal(r.sel[0].nom, 'Infanterie 1'); assert.equal(b.unites[0].formation, 'carre');
r = execute(b, comprends('chargez la cavalerie ennemie 2'), [b.unites[4]], LIEUX); assert.equal(b.unites[4].ordre.cible.corps, 'a_hussards');
r = execute(b, comprends('cavalerie 1 en carré'), [], LIEUX); assert.match(r.retours[0].texte, /cavalerie/);
r = execute(b, comprends('infanterie 2 en avant puis en colonne'), [], LIEUX); assert.equal(b.unites[1].file.length, 1);
console.log(`${Object.keys(cas).length - ko}/${Object.keys(cas).length} phrases comprises`); process.exit(ko ? 1 : 0);
