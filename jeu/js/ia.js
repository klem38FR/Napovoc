// L'état-major autrichien : chaque unité réévalue sa situation environ toutes les secondes.
import { ecart } from './bataille.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), vers = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export class IA {
  constructor(b, posture = 'attaque') { this.b = b; this.posture = posture; this.reaction = [2.4, 1.3, .7][b.niveau]; }
  avance() {
    const b = this.b;
    for (const u of b.unites) {
      if (u.camp === 'fr' || !u.combative) continue;
      u.pense ??= b.t + (u.type === 'artillerie' ? 0 : b.al() * 1.5);
      if (b.t < u.pense) continue;
      u.pense = b.t + .8 + b.al() * .6;
      u.poste ??= { x: u.x, z: u.z };
      this[u.type]?.(u);
    }
  }
  fr(u, f = () => true) { return this.b.unites.filter(v => v.camp === 'fr' && v.active && v.type !== 'napoleon' && f(v)).sort((a, c) => dist(u, a) - dist(u, c)); }
  attend(u) { return this.b.t < (u.reveil ?? 0); }

  infanterie(u) {
    const b = this.b, cav = this.fr(u, v => v.type === 'cavalerie' && v.combative)[0], dc = cav ? dist(u, cav) : 999;
    const menace = cav && dc < 95 && (cav.vitesse > 4 || dc < 45) && (Math.abs(ecart(cav.cap, vers(cav, u))) < .8 || dc < 40);
    if (u.formation === 'carre') { if (dc > 115) u.sur = (u.sur ?? 0) + 1; else u.sur = 0; if (u.sur > 4) { b.commande(u, { t: 'former', f: 'ligne' }); u.sur = 0; u.alerte = null; } return; }
    if (menace && !u.melee) { u.alerte ??= b.t + this.reaction * (.6 + b.al()); if (b.t >= u.alerte) { b.commande(u, { t: 'former', f: 'carre' }); u.alerte = null; return; } } else u.alerte = null;
    if (u.melee || this.attend(u)) return;
    const c = this.fr(u, v => v.etat === 'ordre')[0] ?? this.fr(u)[0]; if (!c) return;
    const d = dist(u, c);
    if (this.posture === 'defense' && d > 105) { if (dist(u, u.poste) > 12 && u.ordre.t === 'tenir') b.commande(u, { t: 'aller', x: u.poste.x, z: u.poste.z, cap: 0 }); return; }
    if (d < 45 && u.ordre.t !== 'charger' && (c.moral < 45 || c.type === 'artillerie' || u.vifs > c.vifs * 1.6) && u.moral > 45 && c.formation !== 'carre' && b.al() < .35) { b.commande(u, { t: 'charger', cible: c }); return; }
    if (u.ordre.t === 'charger') return;
    if (d > 170 && u.formation !== 'colonne' && this.posture === 'attaque' && dc > 160) b.commande(u, { t: 'former', f: 'colonne' });
    if (d < 150 && u.formation === 'colonne') b.commande(u, { t: 'former', f: 'ligne' });
    if (u.ordre.t !== 'attaquer' || u.ordre.cible !== c) b.commande(u, { t: 'attaquer', cible: c });
  }

  cavalerie(u) {
    const b = this.b; if (u.melee) return;
    if (u.ordre.t === 'charger' || u.ordre.t === 'contourner') {
      const c = u.ordre.cible;
      if (c.formation === 'carre' && dist(u, c) < 60 && dist(u, c) > 20 && b.al() < .6 + b.niveau * .2) { b.commande(u, { t: 'retraite' }); u.repos = b.t + 14; }
      return;
    }
    if (u.ordre.t === 'aller' || b.t < (u.repos ?? 0) || u.fatigue > 55 || this.attend(u)) return;
    let m = null, s = 1e9;
    for (const v of this.fr(u)) {
      const d = dist(u, v); let k = d;
      if (v.formation === 'carre' && v.etat === 'ordre') k += 400;
      if (v.type === 'artillerie') k -= 90; if (v.etat === 'deroute') k -= 30;
      if (v.formation === 'tirailleurs') k -= 70; if (v.type === 'cavalerie') k -= 20;
      if (v.type === 'infanterie') { k += v.moral * .5; if (Math.abs(ecart(v.cap, vers(v, u))) > 1.4) k -= 60; if (b.amis(u).some(w => w.type === 'infanterie' && dist(w, v) < 80)) k -= 40; }
      if (k < s) { s = k; m = v; }
    }
    const max = this.posture === 'defense' ? 130 : 210;
    if (m && s < max) b.commande(u, m.type !== 'cavalerie' && b.al() < .55 ? { t: 'contourner', cible: m } : { t: 'charger', cible: m });
    else if (this.posture === 'attaque') { const ami = b.amis(u).filter(w => w.type === 'infanterie' && w.combative).sort((a, c) => dist(u, a) - dist(u, c))[0]; if (ami && dist(u, ami) > 70) b.commande(u, { t: 'aller', x: ami.x + Math.sign(u.x - ami.x) * 55, z: ami.z - 25, cap: 0 }); }
  }

  artillerie(u) {
    const b = this.b;
    u.tir = b.t < [45, 28, 15][b.niveau] ? 'cesse' : 'volonte';   // laisse au joueur le temps de se ranger
    if (u.cible) { u.vide = 0; if (u.ordre.t === 'aller' && dist(u, u.cible) < 260) b.commande(u, { t: 'halte' }); return; }
    u.vide = (u.vide ?? 0) + 1;
    if (u.vide > 12 && this.posture === 'attaque' && u.ordre.t === 'tenir') { const c = this.fr(u)[0]; if (c) b.commande(u, { t: 'aller', x: u.x + (c.x - u.x) * .25, z: u.z + (c.z - u.z) * .25 }); u.vide = 0; }
  }
}
