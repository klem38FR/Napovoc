// Chef d'orchestre : boucle de jeu, interface, commandes vocales, souris et clavier.
import { Rendu, sol, peintSol } from './rendu.js';
import { SCENARIOS } from './scenarios.js';
import { comprends, complet, meilleure, execute } from './ordres.js';
import { LIEUX, TAILLE } from './carte.js';
import { Voix } from './voix.js';
import { Sons } from './sons.js';
import { FORMATIONS, ecart } from './bataille.js';

const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const rendu = new Rendu($('toile')), sons = new Sons();
let b = null, nom = 'manoeuvre', niveau = 1, sel = [], survol = null, pause = false, vitesse = 1, enjeu = false, etape = 0, etapeT = 0, avantDernier = 0, suiviVue = null, essais = 0;
const memo = { lit(k) { try { return localStorage.getItem('napovoc.' + k); } catch { return null; } }, ecrit(k, v) { try { localStorage.setItem('napovoc.' + k, v); } catch { /* stockage indisponible */ } } };

// ------------------------------------------------------------------ accueil
for (const [k, s] of Object.entries(SCENARIOS)) {
  const q = el('button'); q.type = 'button'; q.setAttribute('role', 'radio'); q.dataset.k = k; q.append(el('b', '', s.titre), el('em', '', s.duree), el('span', '', s.sous));
  q.onclick = () => choisit(k); $('scenarios').append(q);
}
function choisit(k) { nom = k; for (const q of $('scenarios').children) q.setAttribute('aria-checked', q.dataset.k === k); if (rendu.homme?.tex) prepare(); }
for (const q of $('niveau').children) q.onclick = () => { niveau = +q.dataset.v; for (const o of $('niveau').children) o.setAttribute('aria-checked', o === q); };
function prepare() { rendu.nettoie(); b = SCENARIOS[nom].creer({ niveau, graine: 1 + (Math.random() * 1e9 | 0) }); sel = []; survol = null; const n = b.napoleon(); Object.assign(rendu.but, { x: n.x, z: n.z - 3, d: 13, h: .13, cap: .35 }); Object.assign(rendu.vue, rendu.but); b.avance(.05); b.evts.length = 0; }

// ------------------------------------------------------------------ voix
const fait = new Set(); let attente = null;
const voix = new Voix(recoit, (e, d) => {
  $('parametres').classList.toggle('ecoute', e === 'ecoute'); suitParametres(e, d);
  const m = $('micro'); m.className = e === 'ecoute' ? 'ecoute' : e === 'absent' || e === 'refus' ? 'coupe' : '';
  const t = { ecoute: 'Je vous écoute, Sire', pret: 'Cliquez sur le micro ou touche M pour parler', arret: 'Micro arrêté, cliquez pour reprendre', refus: 'Micro refusé : autorisez-le dans le navigateur, ou écrivez vos ordres', absent: 'Pas de reconnaissance vocale ici : ouvrez le jeu dans Chrome ou Edge, ou écrivez vos ordres', erreur: 'Écoute impossible' + (d ? ' : ' + d : '') }[e];
  if (enjeu) { montre(t, e !== 'ecoute'); repond(voix.perdu && e === 'ecoute' ? 'Micro choisi introuvable, j’écoute le micro par défaut' : '', 'mauvais'); } avisMicro();
});
function avisMicro() { $('avismicro').textContent = voix.possible ? 'Parlez en français, au casque de préférence : le micro entend aussi les canons.' : 'Ce navigateur ne sait pas écouter. Ouvrez le jeu dans Chrome ou Edge, ou jouez au clavier et à la souris.'; }
function montre(t, prov) { $('entendu').textContent = t; $('entendu').classList.toggle('provisoire', !!prov); }
function repond(t, ton = 'bon') { const r = $('reponse'); r.textContent = t; r.className = ton; if (ligne && t) resultat(t, ton); }

// Transcription : chaque phrase entendue, puis l'ordre compris. « ligne » est la phrase en cours.
let ligne = null;
function transcrit(texte, final) {
  if (!ligne) { ligne = el('li'); ligne.append(el('span'), el('b')); $('phrases').append(ligne); while ($('phrases').children.length > 5) $('phrases').firstChild.remove(); }
  ligne.firstChild.textContent = `«\u00a0${texte}\u00a0»`; ligne.classList.toggle('provisoire', !final);
}
function resultat(t, ton) { ligne.lastChild.textContent = t; ligne.classList.remove('bon', 'mauvais'); ligne.classList.add(ton); }
function finPhrase() { if (ligne && !ligne.lastChild.textContent) resultat('Compris', 'bon'); ligne = null; }

function recoit({ texte, variantes, final }) {
  if ($('parametres').open) { $('ptexte').textContent = `«\u00a0${texte}\u00a0»`; return; }   // essai du micro : rien n'est exécuté
  if (!enjeu) return;
  transcrit(texte, final); sons.baisse(true); clearTimeout(recoit.d); recoit.d = setTimeout(() => sons.baisse(false), 900);
  montre('« ' + texte + ' »', !final); clearTimeout(attente);
  const r = meilleure(variantes);
  if (final) { applique(r, true); fait.clear(); finPhrase(); return; }
  // n'attend pas la fin de phrase si l'ordre provisoire est complet et stable
  if (complet(r)) attente = setTimeout(() => applique(r, false), 480);
}
/** Exécute en ignorant ce qui l'a déjà été pour la même phrase (texte provisoire puis définitif). */
function applique(r, final) {
  const neufs = r.cmds.filter(c => { const k = JSON.stringify(c); if (fait.has(k)) return false; if (c.sys || c.actions?.length || final) { fait.add(k); return true; } return false; });
  if (!r.cmds.length) { if (final) { essais++; repond(essais % 3 === 0 ? 'Ordre non compris. Dites « aide » pour la liste des ordres' : 'Ordre non compris, Sire', 'mauvais'); } return; }
  if (!neufs.length) return;
  ordonne({ cmds: neufs });
}
function ordonne(r) {
  const R = execute(b, r, sel, LIEUX); if (R.ok) essais = 0;
  if (R.sel !== sel) selectionne(R.sel, true);
  for (const s of R.sys) systeme(s);
  if (R.vue) vers(R.vue);
  const mal = R.retours.find(q => q.ton === 'mauvais'), bon = R.retours.filter(q => q.ton === 'bon');
  if (bon.length) { repond(bon.map(q => q.texte).join('  ')); sons.sonnerie(bon.at(-1).action ?? 'ordre'); } else if (mal) repond(mal.texte, 'mauvais');
  else if (r.cmds.some(c => c.sel) && !R.vue) repond(sel.length ? `${sel.length > 3 ? sel.length + ' unités' : sel.map(u => u.nom).join(', ')} : à vos ordres !` : '');
  if (bon.length && mal) repond(bon[0].texte + '  ' + mal.texte); cartes(true);
}
function dicte(t) { clearTimeout(attente); ligne = null; montre('« ' + t + ' »'); transcrit(t, true); fait.clear(); applique(comprends(t), true); fait.clear(); finPhrase(); }
function systeme(s) {
  if (s === 'pause') metPause(true); else if (s === 'reprise') metPause(false); else if (s === 'vite') metVitesse(2); else if (s === 'normal') metVitesse(1); else if (s === 'aide') aide(); else if (s === 'parametres') parametres();
  else if (s === 'aucun') selectionne([]); else if (s === 'ensemble') Object.assign(rendu.but, { x: 0, z: 20, d: 300, h: .8, cap: 0 });
}
function metPause(v) { pause = v; document.body.classList.toggle('pause', v); $('bpause').textContent = v ? 'Reprendre' : 'Pause'; if (v) repond('Bataille en pause : vous pouvez encore donner des ordres'); else if (enjeu) repond('La bataille reprend'); }
function metVitesse(v) { vitesse = v; $('bvite').textContent = '×' + v; }

// ------------------------------------------------------------------ sélection et caméra
const AIDE_TYPE = { infanterie: ['en avant', 'attaquez', 'en carré', 'en ligne', 'en colonne', 'feu', 'chargez', 'retraite'], cavalerie: ['chargez', 'contournez par la gauche', 'contournez par la droite', 'en avant', 'à la colline', 'retraite'], artillerie: ['tirez', 'tirez sur la cavalerie ennemie', 'cessez le feu', 'en avant', 'pivotez à gauche', 'reculez'], napoleon: ['vive l’Empereur', 'à la colline', 'en avant', 'retraite'], rien: ['infanterie 1', 'cavalerie 1', 'artillerie 1', 'la garde', 'toute l’armée', 'vive l’Empereur'] };
function idees() { const t = !sel.length ? 'rien' : sel.every(u => u.type === sel[0].type) ? sel[0].type : 'infanterie'; const d = $('idees'); if (d.dataset.t === t) return; d.dataset.t = t; d.replaceChildren(...AIDE_TYPE[t].map(x => { const q = el('button', '', x); q.type = 'button'; q.onclick = () => dicte(x); return q; })); }
function selectionne(l, vue) { sel = l.filter(u => u.active); idees(); cartes(true); if (vue && sel.length) { const p = rendu.projette(sel[0].x, sol(sel[0].x, sel[0].z), sel[0].z); if (!p || p[0] < 40 || p[0] > innerWidth - 40 || p[1] < 50 || p[1] > innerHeight - 190) vers(sel.length > 3 ? null : sel[0]); } }
function vers(o) { if (!o) { systeme('ensemble'); return; } rendu.but.x = o.x; rendu.but.z = o.z - (o.camp === 'fr' ? 12 : 0); rendu.but.d = Math.min(Math.max(rendu.but.d, 48), 110); rendu.but.h = Math.max(.3, Math.min(.7, rendu.but.h)); }

// ------------------------------------------------------------------ cartes d'unités, étiquettes, journal
const GLYPHE = { infanterie: '<rect x="1" y="1" width="20" height="12"/><path d="M1 1l20 12M21 1L1 13"/>', cavalerie: '<rect x="1" y="1" width="20" height="12"/><path d="M1 13L21 1"/>', artillerie: '<rect x="1" y="1" width="20" height="12"/><circle cx="11" cy="7" r="2.6" fill="currentColor"/>', napoleon: '<path d="M1 12C4 4 7 1 11 1s7 3 10 11c-7-3-13-3-20 0z" fill="currentColor"/>' };
const COURT = { fusiliers: 'Fusiliers', garde: 'Garde impériale', voltigeurs: 'Voltigeurs', cuirassiers: 'Cuirassiers', hussards: 'Hussards', batterie: 'Canons de 12', etatmajor: 'L’Empereur' };
const vue = new Map();
function etat(u) {
  if (u.etat === 'deroute') return 'En déroute'; if (!u.active) return 'Anéantie'; if (u.melee > 0) return 'Au corps à corps';
  const o = u.ordre.t; if (o === 'charger') return 'Charge'; if (o === 'contourner') return 'Contourne'; if (o === 'attaquer') return u.cible ? 'Fait feu' : 'Marche à l’ennemi'; if (o === 'aller') return u.ordre.retraite ? 'En retraite' : 'En marche'; if (o === 'suivre') return 'Suit';
  if (u.tir === 'cesse' && u.type !== 'cavalerie') return 'Feu suspendu'; if (u.tir === 'attente') return 'Attend « feu »'; if (u.cible && u.type !== 'cavalerie') return 'Fait feu';
  return u.type === 'artillerie' ? 'En batterie' : u.type === 'napoleon' ? 'Observe' : FORMATIONS[u.formation].replace('en', 'En');
}
function cartes(force) {
  const t = performance.now(); if (!force && t - (cartes.t ?? 0) < 250) return; cartes.t = t;
  for (const u of b.unites) {
    if (u.camp !== 'fr') continue; let v = vue.get(u);
    if (!v || !v.c) { const c = el('button', 'carte'); c.type = 'button'; c.title = u.c.titre; c.innerHTML = '<span class="n"><span></span><i></i></span><span class="k"></span><span class="e"></span><span class="m"><i></i></span>'; c.querySelector('.n span').textContent = u.nom; c.querySelector('.k').textContent = COURT[u.corps]; c.onclick = e => selectionne(e.shiftKey ? [...new Set([...sel, u])] : [u], true); c.ondblclick = () => vers(u); $('cartes').append(c); v = { ...v, c, n: c.querySelector('.n i'), e: c.querySelector('.e'), m: c.querySelector('.m i') }; vue.set(u, v); }
    v.n.textContent = u.type === 'napoleon' ? '' : u.vifs; v.e.textContent = u.type === 'napoleon' ? etat(u) : `${etat(u)}`; v.m.style.width = u.moral + '%'; v.m.className = u.moral < 38 ? 'bas' : '';
    v.c.className = 'carte' + (sel.includes(u) ? ' sel' : '') + (u.etat === 'deroute' ? ' deroute' : '') + (u.active ? '' : ' perdue'); v.c.setAttribute('aria-pressed', sel.includes(u));
  }
  const f = b.bilan('fr'), a = b.bilan('at'); $('nfr').textContent = f.vifs; $('nat').textContent = a.vifs; $('balance').firstElementChild.style.width = 100 * f.vifs / Math.max(1, f.vifs + a.vifs) + '%';
}
function etiquettes() {
  const pris = []; // étiquettes déjà posées : les suivantes montent pour ne pas se recouvrir
  for (const u of [...sel, ...b.unites.filter(u => !sel.includes(u))]) {
    let v = vue.get(u) ?? {}; if (!v.l) { v.l = el('div', 'et'); v.ls = el('span', '', u.camp === 'fr' ? u.nom : u.nom); v.lm = el('i'); v.l.append(v.ls); if (u.type !== 'napoleon') v.l.append(v.lm); $('etiquettes').append(v.l); vue.set(u, v); }
    const p = u.active && rendu.projette(u.x, sol(u.x, u.z) + (u.type === 'infanterie' || u.type === 'artillerie' ? 3.6 : 4.3) + rendu.vue.d * .018, u.z);
    if (!p || p[0] < -80 || p[0] > innerWidth + 80 || p[1] < 72 || p[1] > innerHeight) { v.l.style.display = 'none'; continue; }
    for (let i = 0; i < 4; i++) { const g = pris.find(q => Math.abs(q[0] - p[0]) < 88 && Math.abs(q[1] - p[1]) < 24); if (!g) break; p[1] = g[1] - 25; } pris.push(p);
    v.l.style.display = ''; v.l.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; v.l.className = 'et ' + (u.type === 'napoleon' ? 'nap' : u.camp) + (sel.includes(u) ? ' sel' : '') + (u.etat === 'deroute' ? ' deroute' : ''); v.lm.style.width = Math.max(4, u.moral * .5) + 'px'; v.lm.className = u.moral < 38 ? 'bas' : '';
  }
}
function journal(t, ton) { const l = el('li', ton, t); $('journal').append(l); while ($('journal').children.length > 5) $('journal').firstChild.remove(); setTimeout(() => l.remove(), 9000); }

// ------------------------------------------------------------------ minicarte
const mc = $('minicarte').getContext('2d'), fond = document.createElement('canvas'); fond.width = fond.height = 340;
{ const s = peintSol(512), e = 512 * (TAILLE / (TAILLE * 1.5)), o = (512 - e) / 2, g = fond.getContext('2d'); g.drawImage(s, o, o, e, e, 0, 0, 340, 340); g.fillStyle = '#3f4a24'; g.beginPath(); g.arc((196 + 320) * 340 / 640, (92 + 320) * 340 / 640, 28, 0, 7); g.fill(); g.font = '600 17px Instrument Sans,sans-serif'; g.textAlign = 'center'; for (const l of Object.values(LIEUX)) { const n = l.nom.replace(/^l[ea] /, ''), x = (l.x + 320) * 340 / 640, y = (l.z + 320) * 340 / 640 + 5; g.lineWidth = 4; g.strokeStyle = '#10332acc'; g.strokeText(n, x, y); g.fillStyle = '#fff'; g.fillText(n, x, y); } }
function minicarte() {
  const k = 340 / TAILLE, P = v => (v + TAILLE / 2) * k; mc.drawImage(fond, 0, 0);
  for (const u of b.unites) if (u.active) { mc.save(); mc.translate(P(u.x), P(u.z)); mc.rotate(-u.cap); mc.globalAlpha = u.etat === 'deroute' ? .45 : 1; mc.fillStyle = u.type === 'napoleon' ? '#e3c16a' : u.camp === 'fr' ? '#2b4bb0' : '#f6f1e4'; mc.strokeStyle = sel.includes(u) ? '#ffe08a' : u.camp === 'fr' ? '#0b1a48' : '#8d1720'; mc.lineWidth = sel.includes(u) ? 4 : 2; const l = u.type === 'napoleon' ? 7 : u.formation === 'carre' ? 11 : u.formation === 'colonne' ? 9 : 19, h = u.type === 'napoleon' ? 7 : u.formation === 'colonne' ? 15 : 10; mc.beginPath(); if (u.type === 'cavalerie') { mc.moveTo(-l / 2, -h / 2); mc.lineTo(l / 2, -h / 2); mc.lineTo(0, h * .8); mc.closePath(); } else if (u.type === 'artillerie') mc.arc(0, 0, 6, 0, 7); else mc.rect(-l / 2, -h / 2, l, h); mc.fill(); mc.stroke(); mc.restore(); }
  const v = rendu.vue, a = .5, r = Math.max(26, v.d * 1.1) * k; mc.strokeStyle = '#fffc'; mc.lineWidth = 2; const ox = P(v.x + Math.sin(v.cap) * v.d * .8), oz = P(v.z + Math.cos(v.cap) * v.d * .8); mc.beginPath(); for (const s of [-a, a]) { mc.moveTo(ox, oz); mc.lineTo(ox - Math.sin(v.cap + s) * r * 1.7, oz - Math.cos(v.cap + s) * r * 1.7); } mc.stroke();
}
{ const f = e => { const q = $('minicarte').getBoundingClientRect(); rendu.but.x = ((e.clientX - q.left) / q.width - .5) * TAILLE; rendu.but.z = ((e.clientY - q.top) / q.height - .5) * TAILLE; }; $('minicarte').onpointerdown = e => { f(e); $('minicarte').setPointerCapture(e.pointerId); }; $('minicarte').onpointermove = e => e.buttons && f(e); }

// ------------------------------------------------------------------ souris et clavier
const T = $('toile'), touches = new Set(), doigts = new Map(); let bouge = 0, pince = 0;
function uniteEn(x, y) { let m = null, s = 44; for (const u of b.unites) if (u.active) { const p = rendu.projette(u.x, sol(u.x, u.z) + 1.5, u.z); if (!p) continue; let d = Math.hypot(p[0] - x, p[1] - y); const q = rendu.pointe(x, y); if (q) { const dx = q.x - u.x, dz = q.z - u.z, c = Math.cos(u.cap), n = Math.sin(u.cap), lx = Math.abs(-dx * c + dz * n), lz = Math.abs(dx * n + dz * c); if (lx < (u.demi ?? 13) + 1.5 && lz < (u.prof ?? 5) + 2.5) d = Math.min(d, 5); } if (d < s) { s = d; m = u; } } return m; }
T.onpointerdown = e => { T.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); bouge = 0; document.activeElement?.blur?.(); };
T.onpointermove = e => {
  const d = doigts.get(e.pointerId); if (!d) { if (enjeu && b && !(T._s && performance.now() - T._s < 60)) { T._s = performance.now(); survol = uniteEn(e.clientX, e.clientY); T.style.cursor = survol ? 'pointer' : ''; } return; }
  if (!enjeu) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; bouge += Math.abs(dx) + Math.abs(dy); d[0] = e.clientX; d[1] = e.clientY; const v = rendu.but;
  if (doigts.size === 2) { const [p, q] = [...doigts.values()], l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pince) v.d *= pince / l; pince = l; return; }
  if (bouge < 6) return;
  if (e.buttons & 6) { v.cap -= dx * .005; v.h += dy * .004; } else { const k = v.d * .0016, c = Math.cos(v.cap), s = Math.sin(v.cap); v.x -= (dx * c + dy * s) * k; v.z -= (-dx * s + dy * c) * k; }
};
T.onpointerup = T.onpointercancel = e => {
  const unique = doigts.size === 1; doigts.delete(e.pointerId); pince = 0; if (!enjeu || bouge > 6 || !unique || e.type === 'pointercancel') return; const u = uniteEn(e.clientX, e.clientY);
  if (e.button === 2 || (e.pointerType === 'touch' && sel.length && (!u || u.camp !== 'fr'))) {
    if (!sel.length) return; const p = rendu.pointe(e.clientX, e.clientY); let ok = false, err = null; const larg = sel.reduce((s, q) => s + (q.demi ?? 12) * 2 + 8, 0); let pos = -larg / 2;
    for (const q of [...sel].sort((a, c) => a.x - c.x)) { const l = (q.demi ?? 12) * 2 + 8, r = u && u.camp !== 'fr' ? b.commande(q, { t: q.type === 'cavalerie' ? 'charger' : 'attaquer', cible: u }) : p ? b.commande(q, { t: 'aller', x: p.x + (sel.length > 1 ? pos + l / 2 : 0), z: p.z }) : null; pos += l; r ? err = r : ok = true; }
    if (ok) { sons.sonnerie('ordre'); repond(u && u.camp !== 'fr' ? 'À l’attaque !' : 'En marche !'); } else if (err) repond(err, 'mauvais'); cartes(true);
  } else selectionne(u && u.camp === 'fr' ? (e.shiftKey ? [...new Set([...sel, u])] : [u]) : []);
};
T.oncontextmenu = e => e.preventDefault(); T.ondblclick = e => { const u = enjeu && uniteEn(e.clientX, e.clientY); if (u) vers(u); };
T.addEventListener('wheel', e => { e.preventDefault(); if (enjeu) rendu.but.d *= Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * .0016); }, { passive: false });
const DEP = { ArrowUp: 'h', KeyW: 'h', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'g', KeyA: 'g', ArrowRight: 'd', KeyD: 'd', KeyQ: 'tg', KeyE: 'td' };
addEventListener('keydown', e => {
  if (!enjeu || e.target.matches('input') || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (DEP[e.code]) { touches.add(DEP[e.code]); e.preventDefault(); return; }
  if (e.repeat) return; if (e.key.toLowerCase() === 'm') { bascule(); e.preventDefault(); } else if (e.code === 'Space' && !e.target.matches('button')) { metPause(!pause); e.preventDefault(); } else if (e.key === 'Enter' && !e.target.matches('button')) { $('texte').focus(); e.preventDefault(); } else if (e.key === 'Escape') selectionne([]);
});
addEventListener('keyup', e => touches.delete(DEP[e.code])); addEventListener('blur', () => touches.clear()); addEventListener('resize', () => rendu.taille());
function deplace(dt) { const v = rendu.but, k = v.d * 1.1 * dt + 6 * dt, c = Math.cos(v.cap), s = Math.sin(v.cap); let x = 0, z = 0; if (touches.has('h')) z--; if (touches.has('b')) z++; if (touches.has('g')) x--; if (touches.has('d')) x++; if (touches.has('tg')) v.cap += dt * 1.3; if (touches.has('td')) v.cap -= dt * 1.3; v.x += (x * c + z * s) * k; v.z += (-x * s + z * c) * k; }

const bascule = () => { sons.demarre(); voix.voulu ? voix.arrete() : voix.demarre(); };
$('micro').onclick = bascule; $('saisie').onsubmit = e => { e.preventDefault(); const t = $('texte').value.trim(); if (t) dicte(t); $('texte').value = ''; };
$('bpause').onclick = () => metPause(!pause); $('bvite').onclick = () => metVitesse(vitesse === 1 ? 2 : vitesse === 2 ? 4 : 1); $('baide').onclick = aide; $('bsortie').onclick = quitte; $('vol').oninput = e => { sons.volume(+e.target.value); memo.ecrit('vol', e.target.value); }; $('volmus').oninput = e => { sons.volumeMusique(+e.target.value); memo.ecrit('musique', e.target.value); }; document.addEventListener('visibilitychange', () => sons.regleMusique());

// ------------------------------------------------------------------ aide, leçon, fin
const AIDES = [['Désigner', '« Infanterie 1 » ou « i 1 », « cavalerie 2 » ou « c 2 », « artillerie 1 » ou « a 1 », « artillerie 1 et 2 », « la garde », « les cuirassiers », « toute l’infanterie », « tout le monde ».'], ['Former', '« En ligne » pour le feu, « en colonne » pour la marche, « en carré » contre la cavalerie, « en tirailleurs » pour offrir moins de prise.'], ['Attaquer', '« Attaquez », « chargez », « baïonnette au canon », « contournez par la gauche ».'], ['Tirer', '« Tirez », « feu » pour une salve, « attendez mon ordre », « cessez le feu ».'], ['Bouger', '« En avant », « à droite », « reculez », « halte », « retraite », « demi-tour », « pivotez à gauche ».'], ['Lieux', '« Allez au village », « à la colline », « au bois », « au moulin », « à la ferme ».'], ['Viser', 'Ajoutez « ennemie » : « chargez l’artillerie ennemie », « tirez sur la cavalerie ennemie 2 ».'], ['Enchaîner', '« Infanterie 1 en avant puis en carré ». Plusieurs unités dans la même phrase conviennent aussi.'], ['Soutenir', '« Ralliement » pour les fuyards, « vive l’Empereur » pour le courage, « suivez la cavalerie 1 ».'], ['Jeu', '« Pause », « reprenez », « accélérez le temps », « vue d’ensemble », « montrez cavalerie 1 ».'], ['Souris', 'Clic : choisir. Clic droit : marcher ou attaquer. Glisser : déplacer la vue. Clic droit glissé : tourner. Molette : zoom.'], ['Clavier', 'M : micro. Espace : pause. Entrée : écrire un ordre. Flèches : déplacer la vue.']];
$('aidec').append(...AIDES.map(([t, x]) => { const d = el('div'); d.append(el('h3', '', t), el('p', '', x.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»'))); return d; }));
function aide() { avantDernier = pause; if (!$('aide').open) { metPause(true); $('aide').showModal(); $('aide').scrollTop = 0; } } $('aide').onclose = () => metPause(!!avantDernier && avantDernier !== 0);
function lecon() {
  const s = SCENARIOS[nom].etapes, L = $('lecon'); L.hidden = !s; document.body.classList.toggle('avec-lecon', !!s); if (!s) return;
  if (etape >= s.length) { L.replaceChildren(el('b', '', 'Armée prête'), el('p', '', 'Vous savez commander. Continuez à manœuvrer, ou quittez pour livrer une vraie bataille.')); return; }
  L.replaceChildren(el('small', '', `Exercice ${etape + 1} sur ${s.length}, dites :`), el('b', '', `« ${s[etape].dire} »`), el('p', '', s[etape].but));
}
function suiviLecon(dt) { const s = SCENARIOS[nom].etapes; if (!s || etape >= s.length) return; if (s[etape].ok(b, sel)) { etapeT += dt; if (etapeT > .7) { etape++; etapeT = 0; b.recus?.clear(); lecon(); sons.sonnerie(etape >= s.length ? 'fin' : 'ordre'); } } else etapeT = 0; }
function finit(res) {
  const g = res === 'victoire', f = b.bilan('fr'), a = b.bilan('at'); sons.musique(false); sons.sonnerie(g ? 'fin' : 'retraite'); metPause(false);
  $('fint').textContent = g ? 'Victoire !' : 'La bataille est perdue'; $('finp').textContent = g ? 'L’armée autrichienne quitte le champ de bataille.' : 'L’armée se retire. Les régiments se reformeront, Sire.';
  const r = (c, t = 'td') => { const q = el('tr'); q.append(...c.map(x => el(t, '', x))); return q; }; const meil = b.unites.filter(u => u.camp === 'fr' && u.tues).sort((x, y) => y.tues - x.tues)[0];
  $('fintab').replaceChildren(r(['', 'France', 'Autriche'], 'th'), r(['Engagés', f.total, a.total]), r(['Hors de combat', f.morts, a.morts]), r(['Encore en ligne', f.vifs, a.vifs]), r(['Durée', `${b.t / 60 | 0} min ${Math.round(b.t % 60)} s`, ''])); if (meil) $('finp').textContent += ` ${meil.nom} s’est le mieux battue (${meil.tues} ennemis hors de combat).`;
  setTimeout(() => enjeu && $('fin').showModal(), 3500);
}
$('fin').onclose = quitte;
function quitte() { enjeu = false; sons.musique(false); veille(); voix.arrete(); metPause(false); metVitesse(1); $('jeu').hidden = true; $('accueil').hidden = false; document.body.classList.add('titre'); document.body.classList.remove('avec-lecon'); rendu.taille(); prepare(); }
function lance(micro) {
  if (micro && memo.lit('voixlocale') && voix.SR?.install && voix.surPlace !== 'pret') voix.installe();   // déjà demandée : Chrome la réactive sans la retélécharger
  sons.demarre(); sons.musique(true); if (micro) voix.demarre(); veille(); prepare(); enjeu = true; etape = 0; vue.clear(); $('cartes').replaceChildren(); $('etiquettes').replaceChildren(); $('journal').replaceChildren(); $('phrases').replaceChildren(); ligne = null; document.body.classList.remove('titre'); rendu.taille(); $('accueil').hidden = true; $('jeu').hidden = false; $('idees').dataset.t = '';
  const n = b.napoleon(); Object.assign(rendu.but, { x: n.x, z: n.z - 48, d: 74, h: .36, cap: 0 }); montre(micro ? 'Autorisez le micro si le navigateur le demande' : 'Cliquez sur le micro ou touche M pour parler', true); repond(SCENARIOS[nom].consigne ?? 'Suivez les exercices, à votre rythme'); idees(); cartes(true); lecon();
}
$('jouer').onclick = () => lance(true); $('sansmicro').onclick = () => lance(false);

// ------------------------------------------------------------------ paramètres et logo du micro
let avantParam = null, silence = 0;
function parametres() {
  if ($('parametres').open) return; avantParam = { pause, ecoute: voix.voulu }; if (enjeu) metPause(true); clearTimeout(attente);
  $('ptexte').textContent = ''; $('parametres').showModal(); suitParametres(voix.actif ? 'ecoute' : 'pret'); $('parametres').scrollTop = 0;
}
$('parametres').onclose = () => { if (voix.voulu && !(avantParam.ecoute && enjeu)) voix.arrete(); if (enjeu) metPause(avantParam.pause); };
async function listeMicros() {
  const { liste, systeme, appels } = await voix.micros(), c = $('choixmicro'), o = (v, t) => { const q = el('option', '', t); q.value = v; return q; };
  const g = el('optgroup'); g.label = 'Micros branchés'; g.append(...liste.map(m => o(m.id, m.nom)));
  c.replaceChildren(o('', 'Micro par défaut du système' + (systeme ? ' : ' + systeme.nom : '')), ...(appels ? [o('communications', 'Micro par défaut pour les appels : ' + appels.nom)] : []), ...(liste.length ? [g] : []));
  if (voix.micro && !c.querySelector(`option[value="${CSS.escape(voix.micro)}"]`)) c.append(o(voix.micro, liste.length ? 'Micro choisi, débranché' : 'Micro choisi précédemment')); c.value = voix.micro;
  $('voirmicros').hidden = !!liste.length || !navigator.mediaDevices; $('pecoute').textContent = voix.actif && voix.nomEcoute ? 'Micro écouté : ' + voix.nomEcoute : '';
  return liste.length;
}
async function suitParametres(e, d) {
  if (!$('parametres').open) return;
  silence = 0; const t = $('testmicro'); t.textContent = e === 'ecoute' ? 'Arrêter le test' : 'Tester le micro'; t.hidden = !voix.possible;
  if (e === 'refus') $('ptexte').textContent = 'Accès au micro refusé'; else if (e === 'erreur') $('ptexte').textContent = 'Écoute impossible' + (d ? ' : ' + d : ''); else if (e === 'ecoute') $('ptexte').textContent = voix.perdu ? 'Micro choisi introuvable, j’écoute le micro par défaut. Parlez.' : 'Parlez : le texte entendu s’affiche ici.'; else if (e === 'pret') $('ptexte').textContent = '';
  horsLigne(); const n = await listeMicros();
  $('pnote').textContent = !voix.possible ? 'Ce navigateur ne sait pas reconnaître la voix. Ouvrez le jeu dans Chrome ou Edge.' : voix.suitMicro === false ? 'Attention : ce navigateur reconnaît la voix avec son propre micro par défaut, quel que soit le choix fait ici. Mettez Chrome ou Edge à jour, ou changez le micro dans les réglages du navigateur.' : !n ? 'Le navigateur ne donne la liste des micros qu’après votre autorisation.' : '';
}
async function horsLigne() {
  const e = await voix.verifie(); $('horsligne').hidden = !voix.possible; $('linstalle').hidden = e === 'pret' || e === 'absent'; $('linstalle').disabled = e === 'telechargement'; $('linstalle').textContent = e === 'telechargement' ? 'Téléchargement…' : 'Télécharger la voix';
  $('letat').textContent = e === 'pret' ? (voix.sansLocal ? 'Installée, mais le navigateur ne parvient pas à l’utiliser : la voix passe par son service en ligne.' : 'Installée : votre voix est reconnue sur cet appareil.') : e === 'absent' ? 'Non proposée par ce navigateur. Sans Internet, écrivez vos ordres ou utilisez la souris.' : 'Chrome reconnaîtra votre voix sur cet appareil, sans envoyer le son en ligne.';
}
$('linstalle').onclick = async () => { const p = voix.installe(); horsLigne(); const ok = await p; if (ok) memo.ecrit('voixlocale', 'oui'); await horsLigne(); if (!ok) $('letat').textContent = 'Le téléchargement n’a pas abouti. Réessayez plus tard.'; };
$('bparam').onclick = $('aparam').onclick = parametres;
$('testmicro').onclick = () => { if (voix.voulu) voix.arrete(); else voix.demarre(); };
$('choixmicro').onchange = e => { memo.ecrit('micro', e.target.value); voix.choisit(e.target.value); if (!voix.voulu) suitParametres('pret'); };
const revoitMicros = () => { voix.suit(); if ($('parametres').open) listeMicros(); };
navigator.mediaDevices?.addEventListener?.('devicechange', revoitMicros); addEventListener('focus', revoitMicros);
$('voirmicros').onclick = async () => { const ok = await voix.autorise(); await suitParametres(voix.actif ? 'ecoute' : 'pret'); if (!ok) $('pnote').textContent = 'Accès refusé ou aucun micro. Autorisez le micro avec l’icône à gauche de l’adresse du site, puis réessayez.'; };
voix.micro = memo.lit('micro') ?? '';
function montreTranscription(v) { $('transcription').hidden = !v; $('voirtexte').checked = v; }
montreTranscription(memo.lit('transcription') !== 'non'); $('voirtexte').onchange = e => { montreTranscription(e.target.checked); memo.ecrit('transcription', e.target.checked ? 'oui' : 'non'); };

/** Couronne de raies autour du micro : leur longueur suit le son reçu, bande par bande. */
const RAIES = 20, ondes = [...document.querySelectorAll('.ondes')].map(c => ({ c, x: c.getContext('2d'), v: new Float32Array(RAIES) }));
function dessineOndes(dt) {
  const m = voix.mesure(RAIES), test = $('parametres').open;
  for (const o of ondes) {
    if (!o.c.offsetParent && !test) continue;
    const { x, v } = o; x.clearRect(0, 0, 176, 176); if (!m) { v.fill(0); continue; }
    x.lineWidth = 5; x.lineCap = 'round'; x.strokeStyle = m.niveau > .2 ? '#e3c16a' : '#7f9d91';
    x.beginPath();
    for (let i = 0; i < RAIES * 2; i++) {     // graves en bas, aigus en haut, symétrique
      const k = i < RAIES ? i : RAIES * 2 - 1 - i; if (i < RAIES) v[k] = Math.max(m.bandes[k], v[k] - dt * 3);
      const a = Math.PI / 2 + (i + .5) / RAIES * Math.PI, r0 = 54, r1 = r0 + 1 + v[k] * 30; x.moveTo(88 + Math.cos(a) * r0, 88 + Math.sin(a) * r0); x.lineTo(88 + Math.cos(a) * r1, 88 + Math.sin(a) * r1);
    }
    x.stroke();
  }
  if (test && m) { silence = m.niveau > .15 ? -1e9 : silence + dt; if (silence > 4) { silence = -1e9; $('ptexte').textContent = 'Aucun son reçu : parlez plus fort ou choisissez un autre micro.'; } }
}
{ let t = performance.now(); (function f(n) { requestAnimationFrame(f); dessineOndes(Math.min(.1, (n - t) / 1000)); t = n; })(t); }

// ------------------------------------------------------------------ application installable (PWA)
if (!window.__test || window.__sw) navigator.serviceWorker?.register('sw.js').catch(e => console.warn('hors ligne indisponible', e));
let invite = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; $('installer').hidden = false; });
$('installer').onclick = async () => { const i = invite; invite = null; $('installer').hidden = true; i.prompt(); if ((await i.userChoice).outcome === 'accepted') navigator.storage?.persist?.(); };
addEventListener('appinstalled', () => { $('installer').hidden = true; });
/** On commande à la voix, sans toucher l'appareil : l'écran ne doit pas s'éteindre pendant la bataille. */
let verrou = null; async function veille() { if (!enjeu) { verrou?.release().catch(() => {}); verrou = null; } else if (document.visibilityState === 'visible' && !(verrou && !verrou.released)) try { verrou = await navigator.wakeLock?.request('screen'); } catch { /* batterie faible */ } }
document.addEventListener('visibilitychange', veille);

// ------------------------------------------------------------------ boucle
function place(x, z) { const v = rendu.vue, cx = rendu.cam.position.x, cz = rendu.cam.position.z, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), l = (dx * Math.cos(v.cap) - dz * Math.sin(v.cap)) / (d + 1); return [Math.min(1, 26 / (d + 12)), Math.max(-.85, Math.min(.85, l)), d]; }
let t0 = performance.now(), mes = 0, nIm = 0, somme = 0, tourn = 0;
function boucle(t) {
  requestAnimationFrame(boucle); const brut = (t - t0) / 1000; t0 = t; const dt = Math.min(.1, brut);
  if (!b) return;
  if (enjeu) deplace(dt); else { tourn += dt; rendu.but.cap = .5 + Math.sin(tourn * .07) * .45; }
  if (!pause) { let r = dt * vitesse; while (r > 1e-4) { const p = Math.min(.05, r); b.avance(p); r -= p; } }
  for (const e of b.evts) { rendu.evenement(e); if (enjeu) { sons.evenement(e, place); if (e.t === 'message') { journal(e.texte, e.ton); if (e.u && !e.u.active) sel = sel.filter(u => u.active); } if (e.t === 'fin') finit(e.resultat); } } b.evts.length = 0;
  rendu.image(b, pause ? Math.min(dt, .0001) : dt, { selection: enjeu ? sel : [], survol });
  if (enjeu) { etiquettes(); cartes(); if ((mes++ & 3) === 0) minicarte(); if (!pause) suiviLecon(dt); sons.tambours(!pause && b.unites.some(u => u.camp === 'fr' && u.type === 'infanterie' && u.combative && u.enMarche && u.vitesse > .8)); }
  // qualité adaptative : mesurée par tranches de 90 images
  if (document.visibilityState === 'visible' && brut < .5) { somme += brut; if (++nIm === 90) { const m = somme / 90; if (m > .030 && rendu.qualite > 0 && !window.__test) rendu.regle(rendu.qualite - 1); nIm = 0; somme = 0; } }
}
{ const v = memo.lit('vol'); if (v) $('vol').value = v; sons.volume(+$('vol').value); const m = memo.lit('musique'); if (m) $('volmus').value = m; sons.volumeMusique(+$('volmus').value); }
choisit('manoeuvre'); avisMicro(); setTimeout(avisMicro, 1500);
rendu.charge(p => { $('jouer').textContent = `Chargement ${Math.round(p * 100)} %`; }).then(() => { prepare(); $('jouer').disabled = $('sansmicro').disabled = false; $('jouer').textContent = 'Aux armes !'; requestAnimationFrame(boucle); }).catch(e => { console.error(e); $('jouer').textContent = 'Échec du chargement'; $('avismicro').textContent = location.protocol === 'file:' ? 'Le jeu ne peut pas être ouvert directement comme un fichier : lancez « node serveur.mjs ».' : 'Rechargez la page. Détail : ' + e.message; });
window.__jeu = { get b() { return b; }, rendu, voix, sons, dicte, lance, recoit, get sel() { return sel; }, set nom(v) { choisit(v); } };
