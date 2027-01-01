// Compréhension des ordres : du texte reconnu (souvent imparfait) vers des actions.
// 1. normaliser  2. découper en jetons connus (avec tolérance)  3. replier en commandes.

export const normalise = s => ' ' + s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’']/g, ' ').replace(/-/g, ' ')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/(\d)\s*(?:er|ere|re|eme|e|nd|nde)\b/g, '$1').replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)(?=\d)/g, '$1 ').replace(/\s+/g, ' ').trim() + ' ';

// [motif, jeton]. Le premier motif qui s'applique à la position courante gagne.
const L = [];
const mot = (motifs, j) => { for (const m of [].concat(motifs)) L.push([new RegExp('^(?:' + m + ')(?= )'), j]); };

// --- interface et temps
mot(['pause', 'mettez? (?:le jeu )?en pause', 'suspendez'], { t: 'sys', a: 'pause' });
mot(['repren(?:ez|dre|ds)(?: la bataille| le combat| le jeu)?', 'reprise', 'continuez la bataille'], { t: 'sys', a: 'reprise' });
mot(['accelere[zr]?(?: le temps)?', 'temps rapide', 'plus vite le temps'], { t: 'sys', a: 'vite' });
mot(['temps normal', 'vitesse normale', 'ralenti(?:ssez|r|s|t)?(?: le temps)?'], { t: 'sys', a: 'normal' });
mot(['(?:vue|vu) d ensemble', 'vue generale', 'montre[zr]?(?: moi)? (?:le champ de bataille|la bataille|tout)', 'prenez de la hauteur'], { t: 'sys', a: 'ensemble' });
mot(['montre[zr]?(?: moi)?', 'camera(?: sur)?', 'regarde[zr]?', 'voir', 'vue sur', 'suivez du regard'], { t: 'vue' });
mot(['(?:aide|liste des ordres|quels ordres)'], { t: 'sys', a: 'aide' });
mot(['parametres?', 'reglages?', 'options'], { t: 'sys', a: 'parametres' });
mot(['annule[zr]?', 'deselectionne[zr]?', 'personne'], { t: 'sys', a: 'aucun' });

// --- enchaînement
mot(['et puis', 'puis', 'ensuite', 'et ensuite', 'apres quoi', 'apres cela', 'apres ca'], { t: 'puis' });

// --- charge, attaque, contournement (avant « infanterie », car « chargez l'infanterie »)
mot(['baionnettes? au canon(?: et chargez)?', 'a la baionnette', '(?:au )?pas de charge', 'sonnez la charge', '(?:et )?charge[zrs]?', 'chargeait', 'charger?', 'sabre[zr]?(?: les)?', 'enfonce[zr]?(?: les)?', 'a l assaut', 'assaut', 'sabre au clair'], { t: 'verbe', a: { t: 'charger' } });
mot(['contourn(?:ez|er|e|ement|ait|es)', 'deborde[zr]?', 'debordement', 'prene[zr] (?:les |le |la |l )?(?:a revers|de flanc|en flanc|par le flanc)', 'flanque[zr]?', '(?:a|attaquez? a) revers', 'par derriere', 'encercle[zr]?', 'enveloppe[zr]?'], { t: 'verbe', a: { t: 'contourner' } });
mot(['attaque[zrs]?', 'attaquait', 'a l attaque', 'engage[zr]?', 'combatte[zr]', 'sus a', 'detruise[zr]', 'ecrase[zr]?'], { t: 'verbe', a: { t: 'attaquer' } });

// --- feu
mot(['cesse[zrs]?(?: le)?(?: feu| tir| de tirer)', 'ces(?:sez)? le feu', 'halte au feu', 'ne tire[zr] (?:plus|pas)', 'arrete[zr]?(?: de| le)? (?:tirer|feu|tir)'], { t: 'verbe', a: { t: 'cesser' } });
mot(['attende[zr] (?:mon|l) (?:ordre|signal)', 'retene[zr] (?:le|votre|vos) (?:feu|tirs?)', 'pas encore', 'apprete[zr](?: vos armes| vous)?', 'preparez? (?:vos armes|le feu|a tirer)', 'en joue', 'visez et attendez'], { t: 'verbe', a: { t: 'attente' } });
mot(['feu a volonte', 'tire[zr] a volonte', 'ouvre[zr] le feu', 'tire[zrs]?', 'tirait', 'tir', 'bombarde[zr]?', 'canonne[zr]?', 'pilonne[zr]?', 'mitraille[zr]?', 'vise[zr]?', 'faites? (?:donner|tonner) (?:le|les) canons?'], { t: 'verbe', a: { t: 'tirer' } });
mot(['feux?', 'faites feu', 'salve', 'feu de (?:salve|peloton|bataillon)'], { t: 'verbe', a: { t: 'feu' } });

// --- formations
const F = '(?:forme[zr]?(?: vous)?|(?:mettez|mettre|mets|placez|passez)(?: vous)?|rangez vous|deploye[zr](?: vous)?)?';
const form = (m, f) => mot([].concat(m).map(x => (F + ' ?(?:en |le |la |les |un |une |vos )?' + x)), { t: 'verbe', a: { t: 'former', f } });
form(['(?:carres?|carrees?|quarre|carre de bataillon|bataillon carre)', 'caree?', 'car[rt]s'], 'carre');
form(['colonnes?(?: d attaque| de marche| par pelotons?)?', 'colone'], 'colonne');
form(['(?:lignes?|ligne de bataille|bataille)'], 'ligne');
form(['(?:tirailleurs?|ordre disperse|tirailleur en avant|dispersion)', 'tirailler'], 'tirailleurs'); mot(['disperse[zr](?: vous)?', 'deploye[zr](?: vous)?'], { t: 'verbe', a: { t: 'former', f: 'tirailleurs' } });

// --- mouvements
mot(['(?:battez en |en |sonnez la |faites )?retraites?(?: generale)?', 'repli(?:ez|er|e)?(?: vous)?', 'reple(?:y|i)ez(?: vous)?', 'retire[zr](?: vous)?', 'fuye[zr]', 'decroche[zr]?', 'desengage[zr](?: vous)?'], { t: 'verbe', a: { t: 'retraite' } });
mot(['recule[zrs]?', 'en arriere', 'un pas en arriere', 'arriere'], { t: 'verbe', a: { t: 'reculer' } });
mot(['halte(?: la)?', 'stop', 'arrete[zr](?: vous)?', 'ne bouge[zr] (?:plus|pas)', 'immobiles?', 'halt'], { t: 'verbe', a: { t: 'halte' } });
mot(['tene[zr](?: bon| la position| la ligne| ferme| position)?', 'reste[zr](?: en position| ou vous etes)?', 'defende[zr](?: la position| vous)?', 'garde[zr] (?:la |votre )?position', 'position defensive'], { t: 'verbe', a: { t: 'halte' }, lieu: { t: 'aller' } });
mot(['demi tours?', 'retourne[zr](?: vous)?', 'faites demi tour', 'volte face'], { t: 'verbe', a: { t: 'demiTour' } });
mot(['(?:pivote[zr]?|tourne[zr]?(?: vous)?|quart de tour|conversion|face)'], { t: 'verbe', a: { t: 'pivoter' } });
mot(['rallie[zrs]?(?: vous)?', 'ralliements?', 'rassemble[zr](?: vous)?', 'rassemblement', 'reforme[zr](?: vous)?(?: les rangs)?', 'ressaisisse[zr] vous', 'reprene[zr] vous', 'revene[zr]'], { t: 'verbe', a: { t: 'rallier' } });
mot(['suive[zr]', 'suivre', 'soutene[zr]', 'appuye[zr]', 'accompagne[zr]', 'escorte[zr]', 'protege[zr]'], { t: 'verbe', a: { t: 'suivre' } });
mot(['viv(?:e|es|ent)? (?:l |la |le )?(?:empereur|en pereur|france|napoleon)', 'vive', 'pour l empereur', 'pour la france', 'hourr?a', 'courage(?: soldats)?'], { t: 'verbe', a: { t: 'acclamer' }, seul: true });
mot(['avance[zrs]?', 'avancee', 'en avant(?: marche)?', 'marche[zr]?', 'progresse[zr]?', 'alle[zr]', 'va', 'deplace[zr](?: vous)?', 'porte[zr] vous', 'rende[zr] vous', 'monte[zr]?', 'occupe[zr]?', 'prene[zr]', 'dirige[zr] vous', 'rejoigne[zr]', 'emparez vous', 'en route', 'venez'], { t: 'verbe', a: { t: 'direction', d: 'avant' }, lieu: { t: 'aller' } });
mot(['au trot', 'au galop', 'vite', 'pas accelere', 'au pas de course', 'plus vite', 'rapidement', 'depeche[zr](?: vous)?'], { t: 'vite' });

// --- directions et lieux
mot(['(?:par |sur |vers |a |de |du )?(?:la |leur |le |votre |son )?(?:flanc |cote |aile )?gauche'], { t: 'cote', c: 'gauche' });
mot(['(?:par |sur |vers |a |de |du )?(?:la |leur |le |votre |son )?(?:flanc |cote |aile )?droite?'], { t: 'cote', c: 'droite' });
for (const [k, m] of Object.entries({ village: '(?:village|eglise|bourg|hameau|vil(?:l)?ages)', colline: '(?:collines?|hauteurs?|butte|crete|mont|plateau)', bois: '(?:bois|foret|arbres)', moulin: '(?:moulins?|moulain)', ferme: '(?:fermes?)' }))
  mot(['(?:vers |jusqu |dans |sur |pres |derriere |a |au |aux |la |le |les |du |de |l )*' + m], { t: 'lieu', l: k });
mot(['(?:vers |aupres |pres |autour |derriere )?(?:de |d |a |l )*(?:napoleon|empereur|moi)'], { t: 'nap' });

// --- troupes
mot(['(?:toute |tout )(?:l |la )?armee', 'tout le monde', 'toutes? (?:les |mes )?(?:unites|troupes)', 'tous', 'armee(?: francaise)?', 'soldats', 'a tous', 'grande armee', 'ensemble des troupes'], { t: 'tous' });
const art = '(?:toutes? )?(?:l |la |les |le |notre |nos |mon |ma |mes |leurs? |cette |aux |au |a l |a la |sur l |sur la |sur les |sur le |contre l |contre la |contre les |regiments? d |regiment de |une |de l |de la |du |des )?';
mot([art + '(?:vieille |vieux |vieil )?garde(?: imperiale)?', art + 'grenadiers?(?: de la garde)?', art + 'grognards?'], { t: 'troupe', corps: 'garde' });
mot([art + 'voltigeurs?'], { t: 'troupe', corps: 'voltigeurs' });
mot([art + 'cuirass?iers?', art + 'cuirasses?'], { t: 'troupe', corps: 'cuirassiers' });
mot([art + '(?:hussards?|us ?sards?|houssards?)'], { t: 'troupe', corps: 'hussards' });
mot([art + '(?:infanteries?|enfanteries?|infante(?: rie)?|en fanterie|fantassins?|fusiliers?|infantry|un fanterie|l infanterie|fanterie|fanteries?)(?: de ligne)?'], { t: 'troupe', type: 'infanterie' });
mot([art + '(?:cavaleries?|cavaliers?|cavalier rit|cavalerie legere|cavalerie lourde|chevaux|cavale rit|cava lerie)'], { t: 'troupe', type: 'cavalerie' });
mot([art + '(?:artilleries?|artilleurs?|artie lerie|arti(?:l)?lerie|canons?|batteries?|pieces)'], { t: 'troupe', type: 'artillerie' });
mot(['ennemi(?:e|s|es)?', 'adverses?', 'd en face', 'autrichien(?:ne|s|nes)?', 'adversaires?', '(?:de|a|sur|contre) l (?:ennemi|adversaire)', 'les autrichiens', 'l ennemi', 'en nemi'], { t: 'ennemi' });
mot(['numero'], { t: 'rien' });
mot(['et', 'avec', 'ainsi que'], { t: 'et' });

// --- nombres, avec les homophones courants de la dictée
const N = [['1', 'un', 'une', 'hein', 'in', 'hun', 'premiere?s?', 'ain', 'as'], ['2', 'deux', 'd eux', 'deu', 'deuxiemes?', 'seconde?s?'], ['3', 'trois', 'troie', 'troisiemes?', 'troyes'], ['4', 'quatre', 'quatriemes?', 'cat', 'quatres'], ['5', 'cinq', 'cinquieme', 'saint(?= )', 'sain'], ['6', 'six', 'sixieme', 'cis'], ['7', 'sept', 'cet', 'septieme']];
N.forEach((m, i) => mot(m, { t: 'nombre', n: i + 1 }));
mot(['(?:de )?(?:50|5 0|cinquante) (?:metres|pas)'], { t: 'metres', m: 50 }); mot(['(?:de )?(?:100|1 0 0|cent) (?:metres|pas)'], { t: 'metres', m: 100 });
mot(['de(?= (?!la |l |ligne ))', 'de $'], { t: 'peutEtre2' });

// mots pour le rattrapage approché
const VOC = { infanterie: 'infanterie', cavalerie: 'cavalerie', artillerie: 'artillerie', contournez: 'contournez', chargez: 'chargez', attaquez: 'attaquez', avancez: 'avancez', retraite: 'retraite', repliez: 'repliez', tirailleurs: 'tirailleurs', colonne: 'colonne', village: 'village', colline: 'colline', moulin: 'moulin', ralliement: 'ralliement', reculez: 'reculez', cuirassiers: 'cuirassiers', hussards: 'hussards', voltigeurs: 'voltigeurs', grenadiers: 'grenadiers', bombardez: 'bombardez', droite: 'droite', gauche: 'gauche', ennemie: 'ennemie', suivez: 'suivez', arretez: 'arretez', pivotez: 'pivotez', empereur: 'empereur' };
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 99;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[b.length];
}
function proche(m) {
  if (m.length < 5) return null; let k = null, s = m.length >= 8 ? 3 : 2;
  for (const v in VOC) { const d = lev(m, v, s - 1); if (d < s) { s = d; k = v; } }
  return k;
}

export function jetons(texte) {
  let s = normalise(texte).slice(1); const r = []; let inconnus = 0;
  while (s.trim()) {
    let b = null, n = 0;
    for (const [re, j] of L) { const m = re.exec(s); if (m && m[0].trim().length > n) { b = j; n = m[0].length; } }
    if (b) { const brut = s.slice(0, n).trim(); r.push({ ...b, brut, leur: /^(?:sur |contre |a )?(?:leurs?|aux?|sur|contre|a) /.test(brut) }); s = s.slice(n).trimStart(); continue; }
    const m = s.match(/^\S+/)[0], p = proche(m);
    if (p && p !== m) { s = p + s.slice(m.length); continue; }
    if (!/^(l|la|le|les|de|du|des|d|a|au|aux|vous|moi|s|il|te|plait|sire|je|veux|que|maintenant|donc|alors|allons|general|messieurs|c|est|sur|en|par|pour|ce|cette|leur|vos|votre)$/.test(m)) inconnus++;
    s = s.slice(m.length).trimStart();
  }
  return { j: r, inconnus };
}

// Noms courts : « i 1 », « c 2 », « a 1 », tels que la dictée les écrit (« c'est un », « à deux », « y 1 »...).
const COURT = / (?:(i|y|hi|ih)|(c|c est|ces|ses|s est|sait|cet|assez)|(a|ah|ha)) (1|un|une|hein|2|deux|3|trois|troie|4|quatre)(?= (?!\d))/g;
const CHIFFRE = { un: 1, une: 1, hein: 1, deux: 2, trois: 3, troie: 3, quatre: 4 };
function developpe(s) {
  return s.replace(COURT, (m, i, c, a, n, pos) => / (?:infanterie|cavalerie|artillerie)$/.test(s.slice(0, pos)) ? m : ` ${i ? 'infanterie' : c ? 'cavalerie' : 'artillerie'} ${CHIFFRE[n] ?? n}`);
}
/** Les noms courts ressemblent à des mots ordinaires : ils ne comptent que si toute la phrase est alors comprise. */
export function comprends(texte) {
  const s = normalise(texte), d = developpe(s);
  if (d !== s) { const r = analyse(d); if (r.cmds.length && !r.inconnus) return r; }
  return analyse(texte);
}

/**
 * Transforme une phrase en commandes.
 * { sel: [désignations] | null, actions: [{..., suite}] } ou { sys } ; `score` classe les variantes reconnues.
 */
function analyse(texte) {
  const { j, inconnus } = jetons(texte); const cmds = []; let score = -inconnus * .6, c = null;
  const nouvelle = () => { c = { sel: null, actions: [] }; cmds.push(c); return c; };
  const suivantVerbe = i => { for (let k = i; k < j.length; k++) { if (j[k].t === 'verbe' && !j[k].seul) return true; if (j[k].t === 'sys' || j[k].t === 'puis') return false; } return false; };
  let suite = false, vue = false;
  const derniere = () => c?.actions.at(-1);
  for (let i = 0; i < j.length; i++) {
    const q = j[i];
    if (q.t === 'sys') { cmds.push({ sys: q.a }); c = null; score += 1; continue; }
    if (q.t === 'vue') { c = nouvelle(); c.vue = true; vue = true; score += .5; continue; }
    if (q.t === 'puis') { suite = true; continue; }
    if (q.t === 'troupe' || q.t === 'tous' || q.t === 'ennemi') {
      // rassembler « infanterie 1 et 2 ennemie »
      let d = { ...q, nums: [] }, k = i + 1, ennemi = q.t === 'ennemi';
      if (i && j[i - 1].t === 'nombre' && !j[i - 1].pris) { d.nums.push(j[i - 1].n); j[i - 1].pris = true; }
      for (; k < j.length; k++) {
        if (j[k].t === 'nombre') { d.nums.push(j[k].n); j[k].pris = true; }
        else if (j[k].t === 'peutEtre2' && !d.nums.length) d.nums.push(2);
        else if (j[k].t === 'et' && j[k + 1]?.t === 'nombre' && !(j[k + 2]?.t === 'troupe')) continue;
        else if (j[k].t === 'ennemi') ennemi = true;
        else if (j[k].t === 'rien') continue;
        else break;
      }
      const a = derniere(), prend = a && ['charger', 'contourner', 'attaquer', 'tirer', 'feu', 'direction'].includes(a.t) && !a.cible && !a.fige;
      // après un verbe d'attaque, une troupe sans nouveau verbe derrière elle est une cible
      const estCible = ennemi || (prend && (q.leur || !suivantVerbe(k)) && q.t === 'troupe');
      if (estCible) {
        const cible = { type: q.type, corps: q.corps, num: d.nums[0] };
        if (a && !a.cible) { a.cible = cible; if (a.t === 'direction') { a.t = 'aller'; delete a.d; } }
        else if (a && a.cible && ennemi) a.cible = { ...a.cible, ...Object.fromEntries(Object.entries(cible).filter(e => e[1])) };
        else if (c?.vue) c.cible = cible; else { c ??= nouvelle(); c.cibleAvant = cible; }
        score += 1.5; i = k - 1; continue;
      }
      if (a && a.t === 'suivre' && !a.unite) { a.unite = { type: q.type, corps: q.corps, num: d.nums[0] }; score += 1; i = k - 1; continue; }
      const des = q.t === 'tous' ? { tous: true } : { type: q.type, corps: q.corps, nums: d.nums };
      if (!c || c.actions.length || (c.vue && c.sel)) nouvelle();
      (c.sel ??= []).push(des); suite = false; score += 1 + d.nums.length * .5; i = k - 1; continue;
    }
    if (q.t === 'verbe') {
      c ??= nouvelle(); const p = derniere();
      const a = { ...q.a }; if (q.lieu) a._lieu = q.lieu;
      // « attaquez par la gauche », « chargez à la baïonnette » : un seul ordre
      if (p && !suite && p.t === 'attaquer' && a.t === 'charger') { p.t = 'charger'; score += .5; continue; }
      if (p && !suite && p.t === 'charger' && ['charger', 'attaquer'].includes(a.t)) continue;
      if (p && !suite && p.t === 'contourner' && ['charger', 'attaquer'].includes(a.t)) { p.suite = a.t; continue; }
      if (p && !suite && p.t === a.t && p.f === a.f && !p.cible) continue;
      if (p && !suite && p.t === 'tirer' && a.t === 'feu') continue;
      if (p && !suite && p.t === 'retraite' && a.t === 'reculer') continue;
      if (p && !suite && p.t === 'feu' && a.t === 'tirer') { p.t = 'tirer'; continue; }
      if (suite) a.suite = a.t === 'contourner' ? undefined : a.suite, a.enchaine = true;
      // un ordre de mouvement suivi d'une formation s'enchaîne naturellement
      else if (p && ['direction', 'aller', 'contourner'].includes(p.t) && ['former', 'attaquer', 'charger', 'demiTour', 'pivoter'].includes(a.t)) a.enchaine = true;
      suite = false;
      if (c.cibleAvant && !a.cible) a.cible = c.cibleAvant;
      c.actions.push(a); score += 1.5; continue;
    }
    const a = derniere();
    if (q.t === 'cote') {
      score += .7;
      if (a && ['contourner', 'attaquer', 'charger'].includes(a.t)) { if (a.t !== 'contourner') { a.suite = a.t; a.t = 'contourner'; } a.cote = q.c; }
      else if (a && a.t === 'pivoter') a.cote = q.c; else if (a && a.t === 'direction') a.d = q.c; else if (a && a.t === 'suivre') { /* rien */ }
      else { c ??= nouvelle(); c.actions.push({ t: 'direction', d: q.c, enchaine: suite }); suite = false; }
    } else if (q.t === 'lieu') {
      score += 1;
      if (a?.t === 'direction' || a?._lieu) { delete a.d; a.t = 'aller'; a.lieu = q.l; } else if (c?.vue) c.lieu = q.l; else if (!a || ['former', 'halte', 'retraite', 'reculer'].includes(a.t)) {
        if (a?.t === 'retraite' || a?.t === 'reculer') { a.t = 'aller'; a.lieu = q.l; a.vite = true; } else { c ??= nouvelle(); c.actions.push({ t: 'aller', lieu: q.l, enchaine: suite }); suite = false; }
      } else if (!a.cible && ['attaquer', 'charger', 'tirer'].includes(a.t)) { a.surLieu = q.l; }
    } else if (q.t === 'nap') { score += .5; if (a?.t === 'direction') { delete a.d; a.t = 'aller'; a.nap = true; } else if (a?.t === 'suivre') a.nap = true; else if (a?.t === 'retraite') { a.t = 'aller'; a.nap = true; a.vite = true; } else if (!a) { if (!c || c.actions.length) nouvelle(); (c.sel ??= []).push({ nap: true }); } }
    else if (q.t === 'vite') { if (a) a.vite = true; else if (c?.sel) c.vite = true; }
    else if (q.t === 'metres') { if (a) a.metres = q.m; }
    else if (q.t === 'nombre' && !q.pris) { if (c?.sel && !c.actions.length) c.sel.at(-1).nums?.push(q.n); else score -= .1; }
  }
  for (const k of cmds) for (const a of k.actions ?? []) { delete a._lieu; if (a.t === 'pivoter' && !a.cote) a.cote = 'droite'; if (a.enchaine === false) delete a.enchaine; if (a.t === 'contourner' && a.suite === undefined) delete a.suite; if (k.vite) a.vite = true; }
  const utiles = cmds.filter(k => k.sys || k.vue || k.sel || k.actions?.length);
  return { cmds: utiles, score: utiles.length ? score : -9, inconnus };
}

/** Choisit la meilleure transcription parmi les variantes du moteur vocal. */
export function meilleure(variantes) {
  let m = null; for (const [i, t] of variantes.entries()) { const r = comprends(t); r.texte = t; r.score -= i * .25; if (!m || r.score > m.score) m = r; }
  return m;
}
/** Un ordre est-il complet (exécutable sans attendre la fin de la phrase) ? */
export const complet = r => r.cmds.length > 0 && r.inconnus === 0 && r.cmds.every(k => k.sys || k.actions?.length);

// ------------------------------------------------------------------ exécution
const choisit = (b, d, camp) => b.unites.filter(u => u.camp === camp && u.active && (d.tous ? u.type !== 'napoleon' : d.nap ? u.type === 'napoleon' : d.corps ? u.corps === d.corps || u.corps === 'a_' + d.corps : u.type === d.type) && (!d.nums?.length || d.nums.includes(d.corps ? rang(b, u) : u.numero)));
const rang = (b, u) => b.unites.filter(v => v.corps === u.corps).indexOf(u) + 1;
const PHRASE = { former: a => ({ ligne: 'en ligne', colonne: 'en colonne', carre: 'formez le carré', tirailleurs: 'en tirailleurs' })[a.f], charger: () => 'chargez', attaquer: () => 'attaquez', contourner: a => 'contournez' + (a.cote ? ` par la ${a.cote}` : ''), tirer: () => 'feu à volonté', feu: () => 'feu', cesser: () => 'cessez le feu', attente: () => 'retenez le feu',
  retraite: () => 'en retraite', reculer: () => 'reculez', halte: () => 'halte', demiTour: () => 'demi-tour', pivoter: a => `pivotez à ${a.cote}`, suivre: () => 'suivez', rallier: () => 'ralliement', acclamer: () => 'Vive l’Empereur', direction: a => ({ avant: 'en avant', arriere: 'en arrière', gauche: 'à gauche', droite: 'à droite' })[a.d], aller: () => 'en marche' };

/**
 * Exécute les commandes sur la bataille. `sel` est la sélection courante (tableau d'unités).
 * Renvoie { sel, sys, vue, retours:[{texte, ton}], ok }.
 */
export function execute(b, r, sel, LIEUX) {
  const R = { sel, sys: [], vue: null, retours: [], ok: 0 };
  for (const k of r.cmds) {
    if (k.sys) { R.sys.push(k.sys); R.ok++; continue; }
    if (k.vue) {
      if (k.cible) R.vue = b.unites.filter(u => u.camp !== 'fr' && u.active && (!k.cible.type || u.type === k.cible.type) && (!k.cible.num || u.numero === k.cible.num))[0]; else if (k.lieu) R.vue = LIEUX[k.lieu]; else if (k.sel) { const u = k.sel.flatMap(d => choisit(b, d, 'fr')); R.vue = u[0]; if (u.length) R.sel = u; } else R.vue = R.sel[0];
      R.ok += R.vue ? 1 : 0; if (!R.vue) R.retours.push({ texte: 'Je ne vois pas cette unité', ton: 'mauvais' }); continue;
    }
    if (k.sel) {
      const u = [...new Set(k.sel.flatMap(d => choisit(b, d, 'fr')))];
      if (!u.length) { const d = k.sel[0]; R.retours.push({ texte: `Aucune unité « ${(d.corps ?? d.type ?? 'armée')}${d.nums?.length ? ' ' + d.nums.join(', ') : ''} » disponible`, ton: 'mauvais' }); continue; }
      R.sel = u; R.ok++;
    }
    if (!k.actions.length) continue;
    const global = k.actions.every(a => a.t === 'acclamer');
    let cibles = R.sel.filter(u => u.active);
    if (!cibles.length) { if (global) cibles = [b.napoleon() ?? b.unites[0]]; else { R.retours.push({ texte: 'À quelle unité, Sire ? Dites par exemple « infanterie 1 »', ton: 'mauvais' }); continue; } }
    for (const a0 of k.actions) {
      if (a0.t === 'acclamer') { const e = b.acclame(b.napoleon() ?? cibles[0]); R.retours.push(e ? { texte: e, ton: 'mauvais' } : { texte: 'Vive l’Empereur !', ton: 'bon' }); R.ok++; continue; }
      const refus = new Map(), fait = [];
      const larg = cibles.reduce((s, u) => s + (u.demi ?? 12) * 2 + 8, 0); let pos = -larg / 2;
      const mx = cibles.reduce((s, u) => s + u.x, 0) / cibles.length, ordre = [...cibles].sort((p, q) => p.x - q.x);
      for (const u of ordre) {
        const a = { ...a0 }; const l = (u.demi ?? 12) * 2 + 8, dec = pos + l / 2; pos += l;
        if (a.cible) {
          const c = a.cible, liste = b.ennemis(u).filter(v => (!c.type || v.type === c.type) && (!c.corps || v.corps === 'a_' + c.corps) && (!c.num || v.numero === c.num)).sort((p, q) => (p.etat === 'deroute') - (q.etat === 'deroute') || Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z));
          if (!liste.length) { refus.set('Cet ennemi est introuvable sur le champ de bataille', 1); continue; } a.cible = liste[0];
        } else if (a.surLieu) { const L1 = LIEUX[a.surLieu]; const v = b.ennemis(u).filter(v => Math.hypot(v.x - L1.x, v.z - L1.z) < L1.r + 40)[0]; if (v) a.cible = v; else { a.t = 'aller'; a.lieu = a.surLieu; } }
        if (a.t === 'aller') {
          if (a.lieu) { const g = LIEUX[a.lieu]; Object.assign(a, { x: g.x + (cibles.length > 1 ? dec : 0), z: g.z + (a.lieu === 'colline' || a.lieu === 'moulin' ? -6 : a.lieu === 'ferme' || a.lieu === 'village' ? -14 : 0), cap: Math.PI }); if (cibles.length === 1 && (a.lieu === 'ferme')) a.z -= 8; }
          else if (a.nap) { const n = b.napoleon(); if (!n || n === u) continue; Object.assign(a, { x: n.x + dec, z: n.z - 22, cap: Math.PI }); }
        }
        if (a.t === 'suivre') { const d = a.nap ? { nap: true } : a.unite; const v = d && choisit(b, { ...d, nums: d.num ? [d.num] : [] }, 'fr').filter(v => v !== u)[0]; if (!v) { refus.set('Qui faut-il suivre ?', 1); continue; } a.unite = v; }
        if (a.t === 'direction' && a.enchaine === undefined && a.metres) a.metres = a.metres;
        const e = b.commande(u, a, !!a.enchaine);
        if (e) refus.set(e, 1); else fait.push(u);
      }
      if (fait.length) { R.ok++; const noms = fait.length > 3 ? `${fait.length} unités` : fait.map(u => u.nom).join(', '); const c = a0.cible && fait[0]?.visee ? '' : a0.lieu ? ` vers ${LIEUX[a0.lieu].nom}` : ''; R.retours.push({ texte: `${noms} : ${PHRASE[a0.t]?.(a0) ?? a0.t}${c} !`, ton: 'bon', unites: fait, action: a0.t }); }
      for (const e of refus.keys()) R.retours.push({ texte: e, ton: 'mauvais' });
    }
  }
  return R;
}
