// Simulation de la bataille : unités, hommes, tirs, mêlée, moral. Aucune dépendance au rendu.
import { hauteur, OBSTACLES, LIEUX, BORD, lieuEn } from './carte.js';

const PI = Math.PI, TAU = PI * 2;
export const ecart = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const vers = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Valeurs d'équilibrage du jeu (et non données historiques).
export const CORPS = {
  fusiliers: { type: 'infanterie', n: 96, pas: 2.6, charge: 5.2, portee: 95, precision: 1, melee: 1, qualite: 1, titre: 'Infanterie de ligne' },
  garde: { type: 'infanterie', n: 84, pas: 2.6, charge: 5.2, portee: 95, precision: 1.25, melee: 1.5, qualite: 1.6, titre: 'Grenadiers de la Garde' },
  voltigeurs: { type: 'infanterie', n: 80, pas: 3, charge: 5.6, portee: 110, precision: 1.35, melee: .85, qualite: 1, titre: 'Voltigeurs' },
  cuirassiers: { type: 'cavalerie', n: 40, pas: 5, charge: 11.5, melee: 1.5, qualite: 1.3, titre: 'Cuirassiers' },
  hussards: { type: 'cavalerie', n: 40, pas: 6, charge: 13.5, melee: 1, qualite: 1, titre: 'Hussards' },
  batterie: { type: 'artillerie', n: 18, pieces: 3, pas: 1.7, charge: 2.1, portee: 300, precision: 1, melee: .5, qualite: 1, titre: 'Batterie de 12' },
  etatmajor: { type: 'napoleon', n: 1, pas: 6, charge: 11, melee: 1, qualite: 9, titre: "L'Empereur" },
  a_ligne: { type: 'infanterie', n: 108, pas: 2.4, charge: 4.9, portee: 95, precision: .85, melee: .9, qualite: .9, titre: 'Infanterie autrichienne' },
  a_cuirassiers: { type: 'cavalerie', n: 40, pas: 5, charge: 11.5, melee: 1.35, qualite: 1.15, titre: 'Cuirassiers autrichiens' },
  a_hussards: { type: 'cavalerie', n: 40, pas: 6, charge: 13, melee: .95, qualite: 1, titre: 'Hussards autrichiens' },
  a_batterie: { type: 'artillerie', n: 18, pieces: 3, pas: 1.6, charge: 2, portee: 285, precision: .85, melee: .5, qualite: .95, titre: 'Batterie autrichienne' },
};
const MODELES = {
  fusiliers: ['fusilier', 'officier', 'porte_aigle', 'tambour'], garde: ['garde', 'officier', 'porte_aigle', 'tambour'], voltigeurs: ['voltigeur', 'officier', 'porte_aigle', 'tambour'],
  a_ligne: ['a_fusilier', 'a_officier', 'a_enseigne', 'a_tambour'], cuirassiers: ['cuirassier'], hussards: ['hussard'], a_cuirassiers: ['a_cuirassier'], a_hussards: ['a_hussard'],
  batterie: ['artilleur', 'pointeur'], a_batterie: ['a_artilleur', 'a_pointeur'], etatmajor: ['napoleon'],
};
export const FORMATIONS = { ligne: 'en ligne', colonne: 'en colonne', carre: 'en carré', tirailleurs: 'en tirailleurs' };
// place des servants autour d'une pièce : x à droite, z vers l'avant, rôle
const SERVANTS = [[-1.25, 1.75, 'ecouvillon'], [1.3, -1.35, 'boutefeu'], [1.35, 1.5, 'servant'], [-1.4, -1.3, 'servant'], [-.9, -3.6, 'servant'], [1.0, -4.2, 'servant']];

/** Places dans la formation : x à droite, z vers l'avant, dc = cap relatif. */
export function places(type, formation, n) {
  const p = [];
  const cav = type === 'cavalerie';
  if (formation === 'carre' && !cav) {
    const cote = Math.max(2, Math.ceil(n / 12)), e = .95, R = cote * e / 2 + .6;
    for (let i = 0; i < n; i++) {
      const rang = Math.floor(i / (cote * 4)), k = i % (cote * 4), f = Math.floor(k / cote), u = ((k % cote) - (cote - 1) / 2) * e, r = R - rang * .95;
      const u2 = u * (r / R);
      const [x, z, dc] = f === 0 ? [u2, r, 0] : f === 1 ? [r, -u2, PI / 2] : f === 2 ? [-u2, -r, PI] : [-r, u2, -PI / 2];
      p.push({ x, z, dc, rang });
    }
    return p;
  }
  let files, ex, ez;
  if (formation === 'colonne') { files = cav ? 4 : 12; ex = cav ? 1.7 : .9; ez = cav ? 3.4 : 1.35; }
  else if (formation === 'tirailleurs') { files = Math.ceil(n / (cav ? 1 : 2)); ex = cav ? 3.2 : 2.6; ez = 7; }
  else { files = Math.ceil(n / (cav ? 2 : 3)); ex = cav ? 1.55 : .84; ez = cav ? 3.5 : 1.15; }
  const rangs = Math.ceil(n / files);
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / files), nb = r === rangs - 1 ? n - r * files : files, f = i % files;
    const jit = formation === 'tirailleurs' ? [Math.sin(i * 12.9) * .9, Math.cos(i * 7.3) * 2.2] : [0, 0];
    p.push({ x: (f - (nb - 1) / 2) * ex + jit[0] + (formation === 'tirailleurs' && r % 2 ? ex / 2 : 0), z: ((rangs - 1) / 2 - r) * ez + jit[1], dc: 0, rang: r });
  }
  return p;
}

let compteur = 0;
export class Unite {
  constructor(b, corps, camp, numero, x, z, cap, formation = 'ligne', echelle = 1) {
    Object.assign(this, { b, corps, camp, numero, x, z, cap, formation });
    const c = CORPS[corps];
    this.c = c; this.type = c.type; this.id = ++compteur;
    this.effectif0 = this.type === 'artillerie' || this.type === 'napoleon' ? c.n : Math.round(c.n * echelle / 12) * 12;
    this.moral = 85; this.fatigue = 0; this.tir = 'volonte'; this.ordre = { t: 'tenir' }; this.file = [];
    this.vitesse = 0; this.pertesRecentes = 0; this.calme = 99; this.etat = 'ordre'; this.choc = 0; this.melee = 0; this.capVoulu = cap;
    this.hommes = []; this.pieces = [];
    const M = MODELES[corps];
    for (let i = 0; i < this.effectif0; i++) {
      let modele = M[0], role = 'rang';
      if (this.type === 'infanterie' && i >= this.effectif0 - 4) { role = ['officier', 'drapeau', 'tambour', 'tambour'][i - this.effectif0 + 4]; modele = M[{ officier: 1, drapeau: 2, tambour: 3 }[role]]; }
      if (this.type === 'artillerie') { role = SERVANTS[i % 6][2]; modele = role === 'boutefeu' ? M[1] : M[0]; }
      if (this.type === 'napoleon') role = 'empereur';
      this.hommes.push({ i, modele, role, u: this, vif: true, x, z, cap, v: 0, ph: b.al(), clip: 'repos', t: 0, pret: 0, e: .96 + b.al() * .08, teinte: .9 + b.al() * .18, frappe: 0, geste: null });
    }
    if (this.type === 'artillerie') for (let i = 0; i < c.pieces; i++) this.pieces.push({ i, x, z, cap, recul: 0, recharge: 2 + b.al() * 5, roue: 0, pointage: cap, active: true, feu: 0 });
    this.forme(formation);
    for (const h of this.hommes) { const q = this.place(h); h.x = q.x; h.z = q.z; h.cap = q.cap; }
    for (const p of this.pieces) { const q = this.placePiece(p); p.x = q.x; p.z = q.z; }
  }
  get nom() {
    if (this.type === 'napoleon') return 'Napoléon';
    const t = { infanterie: 'Infanterie', cavalerie: 'Cavalerie', artillerie: 'Artillerie' }[this.type];
    return `${t} ${this.numero}`;
  }
  get vifs() { return this._n; }
  get active() { return this.etat !== 'perdue' && this._n > 0; }
  get combative() { return this.etat === 'ordre' && this._n > 0; }
  get force() { return this._n / this.effectif0; }
  get rayon() { return this._rayon; }

  /** Attribue les places : chacun prend la plus proche en évitant les croisements. */
  forme(f) {
    this.formation = f;
    const rang = this.hommes.filter(h => h.vif && h.role !== 'officier' && h.role !== 'drapeau' && h.role !== 'tambour');
    this._n = this.hommes.reduce((s, h) => s + h.vif, 0);
    if (this.type === 'artillerie') { this._rayon = 14; rang.forEach(h => { h.piece = Math.floor(h.i / 6); h.p = { x: SERVANTS[h.i % 6][0], z: SERVANTS[h.i % 6][1], dc: 0, rang: 0 }; }); return; }
    const P = places(this.type, f, rang.length), c = Math.cos(this.cap), s = Math.sin(this.cap);
    // repère local : droite = (-cos, sin), avant = (sin, cos)
    const loc = h => { const dx = h.x - this.x, dz = h.z - this.z; return [-dx * c + dz * s, dx * s + dz * c]; };
    if (f === 'carre' && this.type !== 'cavalerie') {
      const libres = new Set(P.keys());
      for (const h of rang) {
        const [lx, lz] = loc(h); let m = -1, d = 1e9;
        for (const k of libres) { const e = (P[k].x - lx) ** 2 + (P[k].z - lz) ** 2 + P[k].rang * 2; if (e < d) { d = e; m = k; } }
        libres.delete(m); h.p = P[m];
      }
    } else {
      const ordre = rang.map(h => [h, ...loc(h)]).sort((a, b) => b[2] - a[2] || a[1] - b[1]);
      const parRang = {}; P.forEach(p => (parRang[p.rang] ??= []).push(p));
      let k = 0;
      for (const r of Object.keys(parRang).sort((a, b) => a - b)) {
        const l = parRang[r].sort((a, b) => a.x - b.x), g = ordre.slice(k, k + l.length).sort((a, b) => a[1] - b[1]); k += l.length;
        g.forEach((q, i) => q[0].p = l[i]);
      }
    }
    let mx = 1, mz = 1; for (const p of P) { mx = Math.max(mx, Math.abs(p.x)); mz = Math.max(mz, Math.abs(p.z)); }
    this.demi = mx; this.prof = mz; this._rayon = Math.hypot(mx, mz);
    let t = 0;
    for (const h of this.hommes) if (h.vif && h.p === undefined || ['officier', 'drapeau', 'tambour'].includes(h.role)) {
      const ca = f === 'carre';
      h.p = h.role === 'officier' ? (ca ? { x: 1.2, z: 1, dc: 0 } : { x: mx * .35, z: mz + 1.8, dc: 0 }) : h.role === 'drapeau' ? (ca ? { x: 0, z: 0, dc: 0 } : { x: 0, z: mz + 1.3, dc: 0 })
        : ca ? { x: -1.2 + t++ * .1, z: -1.2 + t, dc: 0 } : { x: -2 - 1.2 * t++, z: -mz - 1.6, dc: 0 };
      h.p.rang = 9;
    }
  }
  place(h) {
    const c = Math.cos(this.cap), s = Math.sin(this.cap);
    if (this.type === 'artillerie') {
      const p = this.pieces[h.piece], a = Math.cos(p.cap), b = Math.sin(p.cap);
      const o = this.enMarche ? [(h.i % 2 ? .95 : -.95), -1.0 - Math.floor((h.i % 6) / 2) * .95] : [h.p.x, h.p.z];
      return { x: p.x - o[0] * a + o[1] * b, z: p.z + o[0] * b + o[1] * a, cap: this.enMarche ? p.cap : p.cap + (h.role === 'ecouvillon' && p.recharge > 2 ? PI : 0) };
    }
    return { x: this.x - h.p.x * c + h.p.z * s, z: this.z + h.p.x * s + h.p.z * c, cap: this.cap + h.p.dc };
  }
  placePiece(p) {
    const k = (p.i - (this.pieces.length - 1) / 2) * 8.5;
    return { x: this.x - k * Math.cos(this.cap), z: this.z + k * Math.sin(this.cap) };
  }
}

export class Bataille {
  constructor(sc = {}) {
    this.g = sc.graine ?? 20260101; this.unites = []; this.t = 0; this.evts = []; this.boulets = []; this.fini = null; this.sc = sc; this.echelle = sc.echelle ?? 1; this.niveau = sc.niveau ?? 1;
    this.grille = new Map(); this.acclam = -99; this.journal = [];
  }
  al() { this.g = (this.g * 16807) % 2147483647; return this.g / 2147483647; }
  ajoute(corps, camp, x, z, cap, formation) {
    const type = CORPS[corps].type, numero = this.unites.filter(u => u.camp === camp && u.type === type).length + 1;
    const u = new Unite(this, corps, camp, numero, x, z, cap, formation, this.echelle);
    this.unites.push(u); return u;
  }
  emet(t, d) { this.evts.push({ t, ...d }); }
  dit(u, texte, ton = 'info') { this.emet('message', { u, texte, ton }); }
  amis(u) { return this.unites.filter(v => v.camp === u.camp && v !== u && v.active); }
  ennemis(u) { return this.unites.filter(v => v.camp !== u.camp && v.active && v.type !== 'napoleon'); }
  napoleon() { return this.unites.find(u => u.type === 'napoleon'); }

  // ------------------------------------------------------------ ordres
  /** Applique une action à une unité ; renvoie un texte de refus ou null. */
  commande(u, a, suite = false) {
    (this.recus ??= new Set()).add(u.nom + ' ' + a.t);   // suivi des exercices
    if (!u.active) return `${u.nom} n'existe plus`;
    if (u.etat === 'deroute') {
      if (a.t === 'rallier') return this.rallie(u);
      return `${u.nom} est en déroute : ordonnez « ralliement »`;
    }
    if (suite && (u.ordre.t !== 'tenir' || u.file.length)) { u.file.push(a); return null; }
    if (!suite && !['tirer', 'feu', 'cesser', 'attente', 'acclamer'].includes(a.t)) u.file = [];
    const nord = u.camp === 'fr' ? -1 : 1;
    const art = u.type === 'artillerie', cav = u.type === 'cavalerie', nap = u.type === 'napoleon';
    const aller = (x, z, o = {}) => { u.ordre = { t: 'aller', x: borne(x, -BORD + 20, BORD - 20), z: borne(z, -BORD + 20, BORD - 20), ...o }; };
    if (nap && !['aller', 'halte', 'direction', 'reculer', 'retraite', 'acclamer', 'suivre'].includes(a.t)) return "L'Empereur commande, il ne combat pas";
    switch (a.t) {
      case 'former':
        if (art) return "L'artillerie reste en batterie";
        if (cav && a.f === 'carre') return 'La cavalerie ne forme pas le carré';
        u.forme(a.f); if (u.ordre.t !== 'aller' || a.f === 'carre') u.ordre = { t: 'tenir' };
        if (a.f === 'carre') u.capVoulu = u.cap;
        return null;
      case 'aller': {
        const d = a.cible ? { x: a.cible.x, z: a.cible.z } : a;
        if (u.formation === 'carre' && dist(u, d) > 12) u.forme('ligne');
        aller(d.x + (a.dx || 0), d.z + (a.dz || 0), { cap: a.cap ?? (a.garde ? u.cap : null), vite: a.vite }); return null;
      }
      case 'direction': {
        const k = a.metres ?? { infanterie: 45, cavalerie: 80, artillerie: 35, napoleon: 50 }[u.type];
        if (u.formation === 'carre') u.forme('ligne');
        const A = u.camp === 'fr' ? PI : 0;       // l'avant est toujours vers l'ennemi
        const c = A + { avant: 0, arriere: PI, gauche: PI / 2, droite: -PI / 2 }[a.d];
        aller(u.x + Math.sin(c) * k, u.z + Math.cos(c) * k, { cap: u.cap, vite: a.vite }); return null;
      }
      case 'reculer': aller(u.x, u.z - nord * (a.metres ?? 30), { cap: u.cap, recule: true }); return null;
      case 'retraite': if (u.formation === 'carre') u.forme('ligne'); aller(u.x * .9, u.z - nord * 95, { cap: nord < 0 ? PI : 0, vite: true, retraite: true }); u.melee = 0; return null;
      case 'halte': u.ordre = { t: 'tenir' }; u.capVoulu = u.cap; return null;
      case 'attaquer': case 'charger': case 'contourner': {
        const c = a.cible && a.cible.active ? a.cible : this.meilleureCible(u, a.t);
        if (!c) return 'Aucun ennemi à portée de vue';
        if (art) { u.visee = c; u.tir = 'volonte'; u.ordre = { t: 'tenir' }; u.capVoulu = vers(u, c); return a.t === 'attaquer' ? null : "L'artillerie ne charge pas, elle prend cet ennemi pour cible"; }
        if (u.formation === 'carre') u.forme(cav ? 'ligne' : 'ligne');
        u.visee = c;
        if (a.t === 'contourner') {
          const cap = vers(u, c), g = a.cote === 'gauche' ? 1 : a.cote === 'droite' ? -1 : (ecart(cap, vers(u, { x: 0, z: u.z + nord * 50 })) > 0 ? -1 : 1);
          const r = 40 + c.rayon, d = dist(u, c);
          const pt = (avance, lat) => ({ x: borne(u.x + Math.sin(cap) * avance + Math.sin(cap + g * PI / 2) * lat, -BORD + 15, BORD - 15), z: borne(u.z + Math.cos(cap) * avance + Math.cos(cap + g * PI / 2) * lat, -BORD + 15, BORD - 15) });
          u.ordre = { t: 'contourner', cible: c, points: [pt(d * .35, r * .95), pt(d, r), pt(d + r * .75, r * .55)], suite: a.suite ?? (cav ? 'charger' : 'attaquer') };
        } else u.ordre = { t: a.t, cible: c };
        return null;
      }
      case 'tirer': if (cav) return 'La cavalerie charge au sabre, elle ne tire pas'; if (a.cible) u.visee = a.cible; u.tir = 'volonte'; if (u.ordre.t === 'attaquer' || u.ordre.t === 'charger') u.ordre = { t: 'tenir' };
        if (u.visee?.active && u.formation !== 'carre') u.capVoulu = vers(u, u.visee);
        return !this.cibleTir(u, true) ? `${u.nom} : aucun ennemi à portée de tir` : null;
      case 'feu': {
        if (cav) return 'La cavalerie charge au sabre, elle ne tire pas';
        if (a.cible) u.visee = a.cible;
        if (!this.cibleTir(u, true)) return `${u.nom} : aucun ennemi à portée de tir`;
        u.salve = this.t; if (u.tir === 'cesse') u.tir = 'attente'; return null;
      }
      case 'cesser': u.tir = 'cesse'; return null;
      case 'attente': u.tir = 'attente'; return null;
      case 'demiTour': u.ordre = { t: 'tenir' }; u.capVoulu = u.cap + PI; u.tourne = true; return null;
      case 'pivoter': u.ordre = { t: 'tenir' }; u.capVoulu = u.cap + (a.cote === 'gauche' ? 1 : -1) * (a.angle ?? PI / 4); u.tourne = true; return null;
      case 'suivre': if (a.unite === u) return null; u.ordre = { t: 'suivre', unite: a.unite }; return null;
      case 'rallier': u.moral = Math.min(u.plafond, u.moral + 3); return null;
      case 'acclamer': return this.acclame(u);
    }
    return 'Ordre inconnu';
  }
  rallie(u) {
    const menace = this.ennemis(u).some(v => v.combative && dist(u, v) < 70), nap = this.napoleon(), proche = nap && dist(nap, u) < 90;
    if (u.force < .16) return `${u.nom} est anéantie, elle ne peut plus se rallier`;
    if (menace && !proche) return `${u.nom} : l'ennemi est trop près pour se rallier`;
    if (u.moral < (proche ? 6 : 15)) return `${u.nom} n'écoute plus ses officiers, attendez un peu`;
    u.etat = 'ordre'; u.moral = Math.max(u.moral, 42); this.recentre(u); u.forme('ligne'); u.ordre = { t: 'tenir' }; u.cap = u.capVoulu = u.camp === 'fr' ? PI : 0; u.file = [];
    this.dit(u, `${u.nom} se reforme autour de son aigle !`, 'bon'); return null;
  }
  acclame(u) {
    const a = 45 - (this.t - this.acclam);
    if (a > 0) return `Les hommes reprennent leur souffle (${Math.ceil(a)} s)`;
    this.acclam = this.t; const n = this.napoleon();
    this.emet('acclamation', { x: n ? n.x : u.x, z: n ? n.z : u.z });
    for (const v of this.unites) if (v.camp === 'fr' && v.combative) {
      v.moral = Math.min(v.plafond, v.moral + (n && dist(n, v) < 130 ? 22 : 9));
      if (v.vitesse < .2 && !v.melee) for (const h of v.hommes) if (h.vif && h.role === 'rang') h.geste = { clip: 'vivat', t: -this.al() * .6 };
    }
    return null;
  }
  recentre(u) { let x = 0, z = 0, n = 0; for (const h of u.hommes) if (h.vif) { x += h.x; z += h.z; n++; } if (n) { u.x = x / n; u.z = z / n; } }

  meilleureCible(u, t) {
    let m = null, s = 1e9;
    for (const v of this.ennemis(u)) {
      let d = dist(u, v) * (1 + Math.abs(ecart(u.cap, vers(u, v))) * .35);
      if (u.visee === v) d *= .8;
      if (u.type === 'cavalerie') { if (v.formation === 'carre') d += 160; if (v.type === 'artillerie') d -= 40; if (v.etat === 'deroute') d += 20; } else if (v.etat === 'deroute') d += 120;
      if (d < s) { s = d; m = v; }
    }
    return m;
  }
  /** Une unité amie masque-t-elle la cible ? */
  masque(u, c) {
    const d = dist(u, c), a = vers(u, c);
    for (const v of this.amis(u)) {
      if (v.type === 'napoleon') continue;
      const e = dist(u, v); if (e > d - 4 || e < 3 || (u.type === 'artillerie' && e > 75)) continue;
      const k = ecart(a, vers(u, v)); if (Math.abs(k) < PI / 2 && Math.abs(Math.sin(k) * e) < Math.min(v.rayon, 14) * .7) return true;
    }
    return false;
  }
  cibleTir(u, large = false) {
    const P = u.c.portee; if (!P) return null;
    const arc = u.formation === 'carre' || u.type === 'artillerie' ? 9 : large ? 9 : .85;
    const bon = v => v.active && dist(u, v) - Math.min(v.rayon, 12) * .6 < P && Math.abs(ecart(u.cap, vers(u, v))) < arc && !this.masque(u, v) && !(v.melee > 0 && v.combative && this.amis(u).some(w => w.melee > 0 && dist(w, v) < 25));
    if (u.visee && !u.visee.active) u.visee = null;
    if (u.visee && bon(u.visee)) return u.visee;
    let m = null, s = 1e9;
    for (const v of this.ennemis(u)) if (bon(v)) {
      let d = dist(u, v) + (v.etat === 'deroute' ? 90 : 0) + Math.abs(ecart(u.cap, vers(u, v))) * 12;
      if (u.type === 'artillerie') d -= v.formation === 'carre' ? 90 : v.formation === 'colonne' ? 60 : 0;
      if (d < s) { s = d; m = v; }
    }
    return m;
  }

  // ------------------------------------------------------------ pas de temps
  recu(k) { return !!this.recus?.has(k); }
  avance(dt) {
    if (this.fini && this.t > this.finA + 20) return;
    if (this.sc.ecole) for (const u of this.unites) u.moral = Math.max(u.moral, 60);   // à l'exercice, personne ne fuit
    this.t += dt;
    this.indexe();
    if (this.ia) this.ia.avance(dt);
    for (const u of this.unites) if (u.active) this.avanceUnite(u, dt);
    for (const u of this.unites) { if (u.type === 'artillerie') this.avancePieces(u, dt); for (const h of u.hommes) if (h.vif) this.avanceHomme(h, u, dt); else h.t += dt; }
    this.avanceBoulets(dt);
    this.seconde = (this.seconde ?? 0) + dt;
    if (this.seconde > .5) { this.seconde -= .5; this.moral(.5); }
    if (this.sc.regle && !this.fini) { const r = this.sc.regle(this); if (r) { this.fini = r; this.finA = this.t; this.emet('fin', { resultat: r }); } }
  }
  indexe() {
    const g = this.grille; g.clear();
    for (const u of this.unites) if (u.active) for (const h of u.hommes) if (h.vif) { const k = ((h.x + 400) >> 2) * 1000 + ((h.z + 400) >> 2); const l = g.get(k); l ? l.push(h) : g.set(k, [h]); }
  }
  autour(x, z, r, f) {
    const a = (x - r + 400) >> 2, b = (x + r + 400) >> 2, c = (z - r + 400) >> 2, d = (z + r + 400) >> 2;
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = this.grille.get(i * 1000 + j); if (l) for (const h of l) f(h); }
  }
  adversaire(h, r) {
    let m = null, s = r * r;
    this.autour(h.x, h.z, r, o => { if (o.vif && o.u.camp !== h.u.camp && o.u.type !== 'napoleon') { const d = (o.x - h.x) ** 2 + (o.z - h.z) ** 2; if (d < s) { s = d; m = o; } } });
    return m;
  }

  avanceUnite(u, dt) {
    u.calme += dt; u.choc = Math.max(0, u.choc - dt);
    if (u.etat === 'deroute') { this.recentre(u); u.vitesse = 4.5; return; }
    const o = u.ordre; let but = null, vite = false, recule = false;
    const fin = () => { u.ordre = { t: 'tenir' }; u.capVoulu = o.cap ?? u.cap; if (u.file.length) this.commande(u, u.file.shift()); };
    if (o.t === 'aller') { but = o; vite = o.vite; recule = o.recule; if (dist(u, o) < 1) { fin(); but = null; } }
    else if (o.t === 'suivre') { const v = o.unite; if (!v.active) fin(); else { const k = v.cap + PI, d = v.rayon + u.rayon * .5 + 10; const p = { x: v.x + Math.sin(k) * d, z: v.z + Math.cos(k) * d }; if (dist(u, p) > 6) but = p; else u.capVoulu = v.cap; vite = dist(u, p) > 60; } }
    else if (o.t === 'contourner') {
      if (!o.cible.active) fin();
      else if (!o.points.length) { u.ordre = { t: o.suite, cible: o.cible }; }
      else { but = o.points[0]; vite = u.type === 'cavalerie'; if (dist(u, but) < 7) o.points.shift(); if (u.type === 'cavalerie') vite = 'trot'; }
    } else if (o.t === 'attaquer' || o.t === 'charger') {
      const c = o.cible;
      if (!c.active || (c.etat === 'deroute' && u.type !== 'cavalerie')) { u.visee = null; fin(); }
      else {
        const d = dist(u, c), tire = o.t === 'attaquer' && u.type === 'infanterie';
        if (tire && d < u.c.portee * .62 && !this.masque(u, c)) u.capVoulu = vers(u, c);
        else { but = c; vite = o.t === 'charger' && d < (u.type === 'cavalerie' ? 110 : 60) ? 'charge' : u.type === 'cavalerie' ? 'trot' : o.t === 'charger' && u.type !== 'cavalerie' ? 'vite' : false; }
      }
    }
    // mêlée : détection du contact
    const contact = this.contact(u);
    if (contact > 2 && !(o.retraite)) {
      if (!u.melee) { u.choc = 4; this.emet('choc', { x: u.x, z: u.z, u }); }
      u.melee = 1.2;
      if (o.t === 'aller') u.ordre = { t: 'tenir' };
    } else u.melee = Math.max(0, u.melee - dt);
    if (u.melee > 0) { u.vitesse = 0; if (but && o.t === 'charger' && !(o.cible.formation === 'carre')) { const d = dist(u, but); if (d > 3) { u.x += (but.x - u.x) / d * dt * 1.2; u.z += (but.z - u.z) / d * dt * 1.2; } } if (u.ordre.t === 'tenir' && u.formation !== 'carre') this.recentreDoux(u, dt); return; }
    // cavalerie brisée sur un carré
    if (u.type === 'cavalerie' && (o.t === 'charger' || o.t === 'attaquer') && o.cible.formation === 'carre' && o.cible.combative && o.cible.type === 'infanterie') {
      if (dist(u, o.cible) < o.cible.rayon + 7) { u.brise = (u.brise ?? 0) + dt; but = null; u.vitesse = 0;
        if (u.brise > 3.5) { u.brise = 0; u.moral -= 16; this.dit(u, `${u.nom} se brise sur le carré et se replie`, u.camp === 'fr' ? 'mauvais' : 'bon'); this.commande(u, { t: 'retraite' }); return; } }
    }
    // déplacement d'ensemble
    const lent = lieuEn(u.x, u.z)?.lent ?? 1;
    let V = 0;
    if (but) {
      const d = dist(u, but), a = vers(u, but), art = u.type === 'artillerie';
      const max = (vite === 'charge' || vite === true || vite === 'vite' ? (vite === 'vite' ? u.c.charge * .75 : u.c.charge) : vite === 'trot' ? u.c.pas * 1.5 : u.c.pas) * (u.type === 'cavalerie' ? lent : .6 + .4 * lent) * (1 - u.fatigue * .0035) * (u.formation === 'colonne' ? 1.15 : u.formation === 'carre' ? .5 : 1);
      if (recule) { V = -max * .7; u.x += Math.sin(a) * max * .7 * dt; u.z += Math.cos(a) * max * .7 * dt; }
      else {
        const e = ecart(u.cap, a), tour = (u.formation === 'ligne' && u.type === 'infanterie' ? .75 : art ? .5 : 1.3) * dt;
        u.cap += borne(e, -tour, tour);
        V = max * Math.max(.0, Math.cos(borne(e * 1.15, -PI / 2, PI / 2)));
        // ralentir si les hommes traînent
        const r = this.retard(u); if (r > 5) V *= borne(1.6 - r / 9, .25, 1);
        V = Math.min(V, Math.max(.6, d * 1.5));
        u.x += Math.sin(u.cap) * V * dt + (Math.abs(e) < .5 ? (Math.sin(a) - Math.sin(u.cap)) * V * dt * .7 : 0); u.z += Math.cos(u.cap) * V * dt + (Math.abs(e) < .5 ? (Math.cos(a) - Math.cos(u.cap)) * V * dt * .7 : 0);
      }
      u.capVoulu = o.cap ?? u.cap;
      u.fatigue = borne(u.fatigue + dt * (V > u.c.pas * 1.3 ? 1.5 : .05), 0, 100);
    } else {
      u.fatigue = Math.max(0, u.fatigue - dt * .9);
      const e = ecart(u.cap, u.capVoulu); if (Math.abs(e) > .005) u.cap += borne(e, -.55 * dt, .55 * dt); else u.tourne = false;
    }
    u.vitesse += (V - u.vitesse) * Math.min(1, dt * 3);
    u.allure = vite; u.enMarche = Math.abs(u.vitesse) > .15;
    if (u.type === 'infanterie') this.feuInfanterie(u, dt);
  }
  recentreDoux(u, dt) { let x = 0, z = 0, n = 0; for (const h of u.hommes) if (h.vif) { x += h.x; z += h.z; n++; } u.x += (x / n - u.x) * dt; u.z += (z / n - u.z) * dt; }
  retard(u) { let s = 0, n = 0; for (let i = 0; i < u.hommes.length; i += 5) { const h = u.hommes[i]; if (h.vif) { const q = u.place(h); s += Math.hypot(q.x - h.x, q.z - h.z); n++; } } return n ? s / n : 0; }
  contact(u) {
    if (u.type === 'napoleon') return 0;
    let proche = false; for (const v of this.ennemis(u)) if (dist(u, v) < u.rayon + v.rayon + 8) { proche = true; break; }
    if (!proche) return 0;
    let n = 0; for (let i = 0; i < u.hommes.length; i++) { const h = u.hommes[i]; if (h.vif && ((i + (this.t * 20 | 0)) % 3 === 0)) { const a = this.adversaire(h, u.type === 'cavalerie' ? 3.2 : 2.6); if (a && a.u.etat !== 'deroute' && !(u.type === 'cavalerie' && a.u.formation === 'carre')) n += 3; } }
    return n;
  }

  // ------------------------------------------------------------ feu
  feuInfanterie(u, dt) {
    const c = (u.visTir = (this.t * 4 | 0) % 2 === u.id % 2 || !u.cible ? this.cibleTir(u) : u.cible); u.cible = c;
    if (!c) {
      // se tourner d'elle-même vers un ennemi proche quand elle est au repos
      if (u.ordre.t === 'tenir' && !u.tourne && u.formation !== 'carre' && u.calme > 1) { const v = this.cibleTir(u, true); if (v && dist(u, v) < u.c.portee) u.capVoulu = vers(u, v); }
    }
    if (u.enMarche) return;
    const salve = u.salve !== undefined && this.t - u.salve < 1.1, ok = c && (salve || (u.tir === 'volonte' && u.calme > -1));
    for (const h of u.hommes) {
      if (!h.vif || h.role !== 'rang') continue;
      if (h.pret < 1) { if (Math.abs(h.v) < .4) { h.pret += dt / (u.corps === 'garde' ? 8 : 9.5) / (1 + u.fatigue * .004); } continue; }
      if (!ok || h.v > .5) { h.tirA = undefined; continue; }
      if (u.formation === 'colonne' && h.p.rang > 1) continue;
      if (u.formation === 'carre' && Math.abs(ecart(h.cap, vers(h, c))) > .95) continue;
      if (h.tirA === undefined) h.tirA = this.t + (salve ? .55 + this.al() * .28 : .6 + this.al() * (u.premier ? 2.5 : .8));
      if (this.t >= h.tirA) { h.tirA = undefined; h.pret = -this.al() * .25; u.premier = true; this.coup(h, u, c, salve); }
    }
  }
  coup(h, u, c, salve) {
    h.geste = { clip: 'feu', t: 0, suite: 'recharge' };
    const d = Math.hypot(h.x - c.x, h.z - c.z), P = u.c.portee;
    this.emet('mousquet', { x: h.x, z: h.z, cap: vers(h, c), h });
    let p = (.012 + .135 * Math.max(0, 1 - d / P) ** 1.35) * u.c.precision * (salve ? 1.15 : 1) * (.7 + .3 * u.moral / 100);
    p *= { ligne: 1, colonne: 1.25, carre: 1.25, tirailleurs: .45 }[c.formation] ?? 1;
    if (c.type === 'artillerie') p *= .5; if (c.type === 'cavalerie') p *= 1.15;
    const l = lieuEn(c.x, c.z); if (l && c.type !== 'cavalerie') p *= l.abri;
    if (u.formation === 'tirailleurs') p *= 1.1;
    p *= 1 + borne((hauteur(h.x, h.z) - hauteur(c.x, c.z)) * .02, -.15, .2);
    if (u.camp !== 'fr') p *= this.sc.ecole ? .08 : [.4, .85, 1.15][this.niveau];
    if (this.al() < p) { const v = this.victime(c, h); if (v) this.tue(v, { de: u, cap: vers(h, v), genre: 'balle', delai: d / 330 }); }
  }
  victime(c, h) {
    let m = null, s = 1e9;
    for (let i = 0; i < 5; i++) { const v = c.hommes[this.al() * c.hommes.length | 0]; if (v.vif) { const d = Math.hypot(v.x - h.x, v.z - h.z) + this.al() * 6; if (d < s) { s = d; m = v; } } }
    return m ?? c.hommes.find(v => v.vif);
  }
  tue(v, { de, cap, genre }) {
    const u = v.u; if (!v.vif || u.type === 'napoleon') return;
    v.vif = false; u._n--; v.t = 0; v.geste = null;
    v.mort = genre === 'boulet' && u.type !== 'cavalerie' ? 'mort3' : u.type === 'cavalerie' ? 'mort1' : this.al() < .5 ? 'mort1' : 'mort2'; v.clip = v.mort; v.v = 0;
    this.emet('mort', { h: v, genre });
    u.calme = 0;
    const flanc = de && Math.abs(ecart(u.cap, vers(u, de))) > 1.9 && u.formation !== 'carre';
    u.moral -= 100 / u.effectif0 * (genre === 'boulet' ? 1.15 : genre === 'melee' ? .95 : .72) * (flanc ? 1.7 : 1) / u.c.qualite;
    if (de) de.tues = (de.tues ?? 0) + 1;
    u.trous = (u.trous ?? 0) + 1;
    if (u.trous > 5 && u.type !== 'artillerie' && u.etat === 'ordre') { u.trous = 0; u.forme(u.formation); }
    if (u._n <= 0) { u.etat = 'perdue'; this.dit(u, `${u.nom}${u.camp === 'fr' ? '' : ' autrichienne'} est anéantie`, u.camp === 'fr' ? 'mauvais' : 'bon'); }
  }

  avancePieces(u, dt) {
    const actif = u.combative;
    if (actif) {
      const c = u.cible = this.cibleTir(u);
      if (c && !u.enMarche && u.ordre.t === 'tenir' && Math.abs(ecart(u.cap, vers(u, c))) > .5 && !u.tourne) u.capVoulu = vers(u, c);
    }
    for (const p of u.pieces) {
      const serv = u.hommes.filter(h => h.vif && h.piece === p.i).length; p.active = serv > 0;
      p.recul = Math.max(0, p.recul - dt * .55); p.feu += dt;
      if (!actif) continue;
      const q = u.placePiece(p), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d > .05) { const v = Math.min(d, (u.c.pas * 1.25) * dt); p.x += (q.x - p.x) / d * v; p.z += (q.z - p.z) / d * v; p.roue += v / .73; }
      const c = u.cible, vise = c && !u.enMarche ? vers(p, c) : u.cap; p.cap += borne(ecart(p.cap, vise), -.5 * dt, .5 * dt);
      if (u.enMarche || u.melee > 0 || !serv) continue;
      p.recharge -= dt * (.45 + .55 * Math.min(1, serv / 4));
      const salve = u.salve !== undefined && this.t - u.salve < 2;
      if (p.recharge <= 0 && c && (u.tir === 'volonte' || salve) && Math.abs(ecart(p.cap, vise)) < .06) { p.recharge = 12 + this.al() * 4; this.canonne(u, p, c); }
    }
  }
  canonne(u, p, c) {
    const d = dist(p, c); p.recul = 1; p.feu = 0;
    for (const h of u.hommes) if (h.vif && h.piece === p.i) h.geste = h.role === 'boutefeu' ? { clip: 'boutefeu', t: .7 } : null;
    const mitraille = d < 125;
    this.emet('canon', { x: p.x + Math.sin(p.cap) * 2, z: p.z + Math.cos(p.cap) * 2, cap: p.cap, mitraille, camp: u.camp });
    if (mitraille) {
      for (const v of this.unites) if (v.camp !== u.camp && v.active) for (const h of v.hommes) if (h.vif) {
        const e = dist(p, h); if (e < 130 && Math.abs(ecart(p.cap, vers(p, h))) < .13 && this.al() < .2 * (1 - e / 150) * u.c.precision * (lieuEn(h.x, h.z)?.abri ?? 1)) this.tue(h, { de: u, genre: 'balle' });
      }
      return;
    }
    const k = .004 + d * .000018, portee = d + (this.al() - .5) * d * .1 - 6, cap = p.cap + (this.al() + this.al() - 1) * k * 4 / u.c.precision;
    this.boulets.push({ x: p.x, z: p.z, y: hauteur(p.x, p.z) + 1.3, cap, d: 0, portee: Math.max(40, portee), v: 190, u, bonds: 0, h0: hauteur(p.x, p.z) + 1.3, tues: 0 });
  }
  avanceBoulets(dt) {
    for (const b of this.boulets) {
      const pas = b.v * dt, x0 = b.x, z0 = b.z, sx = Math.sin(b.cap), cz = Math.cos(b.cap);
      b.d += pas; b.x += sx * pas; b.z += cz * pas;
      const sol = hauteur(b.x, b.z);
      if (!b.bonds) { const k = b.d / b.portee; b.y = b.h0 + (sol + .3 - b.h0) * k + Math.sin(PI * Math.min(1, k)) * b.portee * .03; } else { const k = (b.d - b.d1) / b.saut; b.y = sol + .3 + Math.sin(PI * Math.min(1, k)) * b.saut * .06; }
      if (b.y - sol < 2.1) {
        const n = Math.ceil(pas / 1.5);
        for (let i = 0; i < n && b.tues < 4; i++) { const x = x0 + sx * pas * i / n, z = z0 + cz * pas * i / n; this.autour(x, z, 1.1, h => { if (h.vif && h.u.camp !== b.u.camp && Math.hypot(h.x - x, h.z - z) < (h.u.type === 'cavalerie' ? 1.05 : .8) && this.al() < .4 && b.tues < 4) { b.tues++; this.tue(h, { de: b.u, genre: 'boulet' }); } }); }
      }
      const but = b.bonds ? b.d1 + b.saut : b.portee;
      if (b.d >= but) { this.emet('impact', { x: b.x, z: b.z, cap: b.cap, fort: !b.bonds }); b.bonds++; b.d1 = b.d; b.v *= .58; b.saut = b.v * .22; if (b.bonds > 3 || b.v < 30) b.mort = true; }
      if (Math.abs(b.x) > 320 || Math.abs(b.z) > 320) b.mort = true;
    }
    this.boulets = this.boulets.filter(b => !b.mort);
  }

  // ------------------------------------------------------------ hommes
  avanceHomme(h, u, dt) {
    const cav = u.type === 'cavalerie' || u.type === 'napoleon';
    let bx, bz, bcap, vmax, combat = null;
    if (h.geste) { h.geste.t += dt; }
    if (u.etat === 'deroute') {
      const s = u.camp === 'fr' ? 1 : -1; h.fuite ??= (this.al() - .5) * 1.3;
      bcap = (s > 0 ? 0 : PI) + h.fuite * (.6 + .4 * Math.sin(this.t * .7 + h.ph * 9)); bx = h.x + Math.sin(bcap) * 9; bz = h.z + Math.cos(bcap) * 9; vmax = (cav ? 9 : 4.4) * (.85 + h.ph * .35);
      const a = cav ? null : null; if (a) combat = a;
      if (Math.abs(h.x) > BORD + 8 || Math.abs(h.z) > BORD + 8) { h.vif = false; h.parti = true; u._n--; u.fuyards = (u.fuyards ?? 0) + 1; if (u._n <= 0) u.etat = 'perdue'; return; }
    } else {
      const q = u.place(h); bx = q.x; bz = q.z; bcap = q.cap;
      vmax = cav ? Math.max(3.2, Math.abs(u.vitesse) * 1.35 + 1.5) : Math.max(u.type === 'artillerie' ? 2.6 : 3, Math.abs(u.vitesse) * 1.35 + 1);
      if (u.melee > 0 && u.type !== 'napoleon') {
        const carre = u.formation === 'carre';
        if (!(h.adv?.vif) || (h.cherche ?? 0) < this.t) { h.adv = this.adversaire(h, carre ? 3.4 : cav ? 16 : 11); h.cherche = this.t + .4 + this.al() * .4; }
        combat = h.adv;
        if (combat && !carre) { const d = Math.hypot(combat.x - h.x, combat.z - h.z), p = cav ? 2.1 : 1.45, c = vers(h, combat); bcap = c; if (d > p) { bx = combat.x - Math.sin(c) * p; bz = combat.z - Math.cos(c) * p; vmax = u.choc > 0 ? u.c.charge : cav ? 5 : 3.2; } else { bx = h.x; bz = h.z; } }
        else if (combat) bcap = vers(h, combat);
      }
    }
    // cavaliers tenus à distance par les baïonnettes d'un carré
    const dx = bx - h.x, dz = bz - h.z, d = Math.hypot(dx, dz);
    let v = 0;
    const seuil = h.v > .3 ? .12 : .45;
    if (d > seuil) {
      v = Math.min(vmax, d * 2.6 + .25); const acc = cav ? 7 : 6; v = Math.min(v, h.v + acc * dt); 
      const k = Math.min(1, v * dt / d); h.x += dx * k; h.z += dz * k;
      const a = Math.atan2(dx, dz), recule = Math.abs(ecart(a, bcap)) > 2.2 && v < 2.2;
      const e = ecart(h.cap, recule || (d < 1 && !u.enMarche) ? bcap : a); h.cap += borne(e, -7 * dt, 7 * dt); h.sens = recule ? -1 : 1;
    } else { const e = ecart(h.cap, bcap); h.cap += borne(e, -4 * dt, 4 * dt); }
    h.v = v;
    for (const o of OBSTACLES) { const ox = h.x - o.x, oz = h.z - o.z, q = ox * ox + oz * oz; if (q < o.r * o.r) { const k = o.r / (Math.sqrt(q) || .1); h.x = o.x + ox * k; h.z = o.z + oz * k; if (v > .5) { const t = Math.atan2(ox, oz) + (ecart(Math.atan2(ox, oz), Math.atan2(dx, dz)) > 0 ? 1 : -1) * PI / 2; h.x += Math.sin(t) * v * dt; h.z += Math.cos(t) * v * dt; } } }
    if (combat && u.etat === 'ordre') {
      const e = Math.hypot(combat.x - h.x, combat.z - h.z);
      h.frappe -= dt;
      if (e < (cav ? 2.9 : u.formation === 'carre' ? 3.2 : 2.2) && h.frappe <= 0) {
        h.frappe = (cav ? 1.5 : 1.3) * (.8 + this.al() * .5); h.geste = { clip: cav ? 'melee' : h.role === 'rang' ? 'estoc' : null, t: 0 }; if (!h.geste.clip) h.geste = null;
        if (this.al() < .25) this.emet('fer', { x: h.x, z: h.z });
        if (this.al() < this.chance(u, combat.u)) this.tue(combat, { de: u, genre: 'melee' });
      }
    }
    this.anime(h, u, dt, cav, combat);
  }
  chance(u, v) {
    let p = .085 * u.c.melee / Math.sqrt(v.c.melee) * (1 - u.fatigue * .004) * (.6 + .4 * u.moral / 100);
    if (u.type === 'cavalerie' && v.type === 'infanterie') p = v.formation === 'carre' ? .02 : .19 * u.c.melee * (v.formation === 'tirailleurs' ? 1.5 : 1) * (u.choc > 0 ? 1.5 : .8);
    if (u.type === 'infanterie' && v.type === 'cavalerie') p = (u.formation === 'carre' ? .22 : u.formation === 'tirailleurs' ? .035 : .065) * u.c.melee;
    if (v.type === 'artillerie') p = u.type === 'cavalerie' ? .36 : .2;
    if (v.etat === 'deroute') p *= 1.5;
    if (u.type === 'infanterie' && v.type === 'infanterie') { if (u.choc > 0 && u.ordre.t === 'charger') p *= 1.5; if (v.formation === 'tirailleurs') p *= 1.4; if (u.formation === 'colonne') p *= 1.15; }
    if (Math.abs(ecart(v.cap, vers(v, u))) > 1.7 && v.formation !== 'carre') p *= 1.35;
    if (u.camp !== 'fr') p *= this.sc.ecole ? .15 : [.45, .85, 1.15][this.niveau];
    return p;
  }
  anime(h, u, dt, cav, combat) {
    const v = h.v; let c, pre = '';
    if (h.geste && h.geste.clip && v < .6) { h.clip = h.geste.clip; h.t = h.geste.t; const D = DUREES[(cav ? 'c:' : '') + h.clip] ?? 1; if (h.geste.t > D) h.geste = h.geste.suite ? { clip: h.geste.suite, t: 0 } : null; if (h.t < 0) h.clip = 'repos'; return; }
    if (v >= .6 && h.geste?.clip !== 'feu') h.geste = null;
    if (u.type === 'napoleon') { c = v > .4 ? 'n_galop' : (Math.sin(this.t * .09) > .25 ? 'n_lunette' : 'n_repos'); h.clip = c; h.dph = v > .4 ? v / 5 : null; }
    else if (cav) {
      const ch = u.ordre.t === 'charger' && u.allure === 'charge' && u.etat === 'ordre';
      if (v > .35) { c = v < 2.7 ? 'marche' : v < 6.6 ? 'trot' : ch ? 'charge' : 'galop'; h.dph = v / { marche: 1.7, trot: 3.1, galop: 5, charge: 5.4 }[c]; } else { c = u.brise > 0 && h.p.rang === 0 ? 'cabre' : 'repos'; h.dph = null; }
      h.clip = c;
    } else if (u.type === 'artillerie') {
      const p = u.pieces[h.piece];
      if (u.etat === 'deroute') { c = 'deroute'; h.dph = v / 2.7; } else if (u.enMarche && v > .3) { c = 'pousse'; h.dph = v / 1.5; } else if (v > .4) { c = 'pousse'; h.dph = v / 1.5; }
      else { h.dph = null; c = h.role === 'ecouvillon' ? (p.recharge > 3 && p.recharge < 9.5 && u.cible ? 'ecouvillon' : 'a_repos') : h.role === 'boutefeu' ? 'b_repos' : 'a_repos'; }
      h.clip = c;
    } else {
      pre = { officier: 'o_', drapeau: 'p_', tambour: 't_' }[h.role] ?? '';
      const ch = (u.ordre.t === 'charger' && u.allure) || u.melee > 0;
      if (u.etat === 'deroute') { c = pre === 'p_' ? 'p_course' : 'deroute'; h.dph = v / 2.7; }
      else if (v > .35) { c = pre + (v > 3.9 || (ch && v > 2.4) ? 'course' : 'marche'); h.dph = v / (c.endsWith('course') ? 2.9 : 1.75) * (h.sens ?? 1); }
      else {
        h.dph = null;
        if (pre) c = pre + 'repos';
        else if (u.formation === 'carre') c = h.p.rang === 0 && h.pret < 1.01 ? 'genou' : 'croise';
        else if (combat) c = 'croise';
        else if (u.cible && h.pret >= 1 && u.tir !== 'cesse') { c = 'joue'; if (h.clip !== 'joue') h.t = 0; }
        else c = 'repos';
      }
      if (c === 'joue') { h.t += dt; h.clip = c; return; }
      h.clip = c;
    }
    if (h.dph != null) h.ph = (h.ph + h.dph * dt + 10) % 1; else h.t += dt;
  }

  // ------------------------------------------------------------ moral
  moral(dt) {
    const nap = this.napoleon();
    for (const u of this.unites) {
      if (!u.active || u.type === 'napoleon') continue;
      u.plafond = 100 - 55 * (1 - u.force);
      const proche = this.ennemis(u).some(v => v.combative && dist(u, v) < 90);
      if (u.etat === 'deroute') {
        if (!proche && u.calme > 4) u.moral += dt * 1.6;
        if (u.camp !== 'fr' && u.moral > 32 && u.force > .3) { u.etat = 'ordre'; this.recentre(u); u.forme('ligne'); u.ordre = { t: 'tenir' }; u.cap = u.capVoulu = 0; this.dit(u, `${u.nom} autrichienne se rallie`, 'info'); }
        continue;
      }
      if (u.calme > 6) u.moral += dt * (proche ? .25 : .7);
      if (u.camp === 'fr' && nap && dist(nap, u) < 65) u.moral += dt * .9;
      if (u.melee > 0) { u.moral -= dt * (u.type === 'infanterie' && u.formation !== 'carre' && this.ennemis(u).some(v => v.type === 'cavalerie' && v.melee > 0 && dist(u, v) < 30) ? 2.6 : .5) / u.c.qualite; }
      u.moral = borne(u.moral, 0, u.plafond);
      if (u.moral < 17 || u.force < .14) this.rompt(u);
    }
  }
  rompt(u) {
    u.etat = 'deroute'; u.file = []; u.ordre = { t: 'tenir' }; u.melee = 0; for (const h of u.hommes) { h.fuite = undefined; h.geste = null; }
    this.emet('deroute', { u });
    this.dit(u, u.camp === 'fr' ? `${u.nom} est en déroute !` : `${u.nom} autrichienne s'enfuit !`, u.camp === 'fr' ? 'mauvais' : 'bon');
    for (const v of this.unites) if (v.combative && v !== u && dist(u, v) < 90) v.moral += v.camp === u.camp ? -6 / v.c.qualite : 5;
  }
  bilan(camp) {
    let n = 0, t = 0, actives = 0, morts = 0; for (const u of this.unites) if (u.camp === camp && u.type !== 'napoleon') { t += u.effectif0; n += u.vifs; actives += u.combative; morts += u.hommes.filter(h => !h.vif && !h.parti).length; }
    return { vifs: n, total: t, actives, morts };
  }
}
export const DUREES = { feu: .6, recharge: 5.6, estoc: 1.3, vivat: 2, boutefeu: 1.6, 'c:melee': 1.5, 'c:vivat': 1.8, 'c:n_ordre': 1.9 };
