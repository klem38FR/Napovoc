// Ambiance sonore : bruits de bataille synthétisés, musique enregistrée par outils/musique.py.
const MARCHE = { url: 'sons/oignon.mp3', debut: .25, duree: 66.92308 }; // la boucle est entourée d'une marge qui la prolonge de chaque côté
export class Sons {
  constructor() { this.vol = .7; this.volMus = .5; this.joue = false; this.pret = false; this.dernier = {}; }
  demarre() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.maitre = C.createGain(); this.duck = C.createGain(); const comp = C.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
    this.duck.connect(comp).connect(this.maitre).connect(C.destination); this.maitre.gain.value = this.vol;
    const n = this.bruit = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // réverbération de plaine
    const ir = C.createBuffer(2, C.sampleRate * 2.2, C.sampleRate); for (const k of [0, 1]) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.5; }
    this.echo = C.createConvolver(); this.echo.buffer = ir; const g = C.createGain(); g.gain.value = .3; this.echo.connect(g).connect(this.duck);
    const gm = this.gmus = C.createGain(); gm.gain.value = 0; gm.connect(this.duck);
    this.pret = true;
  }
  volume(v) { this.vol = v; if (this.maitre) this.maitre.gain.value = v; }
  volumeMusique(v) { this.volMus = v; this.regleMusique(); }
  regleMusique() { if (this.gmus) this.gmus.gain.setTargetAtTime(this.joue && !document.hidden ? this.volMus * .75 : 0, this.ctx.currentTime, .25); }
  /** Lance ou arrête la musique ; elle repart du début à chaque bataille. */
  async musique(oui) {
    this.joue = oui; this.regleMusique(); const C = this.ctx; if (!C) return;
    if (!oui) { const s = this.source; this.source = null; s?.stop(C.currentTime + 1.5); return; }
    try { this.morceau ??= fetch(MARCHE.url).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(a => C.decodeAudioData(a)); const m = await this.morceau; if (!this.joue || this.source) return; const s = this.source = C.createBufferSource(); s.buffer = m; s.loop = true; s.loopStart = MARCHE.debut; s.loopEnd = MARCHE.debut + MARCHE.duree; s.connect(this.gmus); s.start(0, MARCHE.debut); } catch (e) { this.morceau = null; console.warn('musique', e); }
  }
  /** Baisse la bataille pendant que le joueur parle. */
  baisse(oui) { if (this.pret) this.duck.gain.setTargetAtTime(oui ? .22 : 1, this.ctx.currentTime, oui ? .05 : .35); }
  limite(k, n, t = .12) { const m = this.ctx.currentTime, l = (this.dernier[k] ??= []); while (l.length && m - l[0] > t) l.shift(); if (l.length >= n) return true; l.push(m); return false; }
  /** place(x,z) donne [gain, pan, distance] selon la caméra. */
  souffle(type, f0, f1, dur, g, pan, dist, att = .002, Q = .7) {
    const C = this.ctx, t = C.currentTime + dist / 340 * .6, s = C.createBufferSource(); s.buffer = this.bruit; const f = C.createBiquadFilter(), a = C.createGain(), p = C.createStereoPanner(); f.type = type; f.Q.value = Q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(Math.max(.0002, g), t + att); a.gain.exponentialRampToValueAtTime(.0001, t + dur); p.pan.value = pan;
    s.connect(f).connect(a).connect(p); p.connect(this.duck); p.connect(this.echo); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  evenement(e, place) {
    if (!this.pret) return; const [g, pan, d] = place(e.x ?? 0, e.z ?? 0);
    if (e.t === 'mousquet') { if (this.limite('m', 7)) return; this.souffle('lowpass', (3800 + Math.random() * 2500) * (.35 + g * .65), 260, .16 + Math.random() * .12, .5 * g, pan, d); }
    else if (e.t === 'canon') { if (this.limite('c', 3)) return; this.souffle('lowpass', 900, 60, 1.3, 1.5 * Math.max(.35, g), pan, d); this.grave(95, 28, .8, 1.3 * Math.max(.3, g), d); }
    else if (e.t === 'impact') { if (this.limite('i', 3)) return; this.souffle('lowpass', 700, 80, .4, .7 * g, pan, d); }
    else if (e.t === 'fer') { if (this.limite('f', 3, .15)) return; this.souffle('bandpass', 3200 + Math.random() * 2600, 2600, .14, .28 * g, pan, d, .001, 14); }
    else if (e.t === 'choc') this.foule(g * .8, 1.4);
    else if (e.t === 'deroute') this.foule(g * .5, 1.8);
    else if (e.t === 'acclamation') { this.foule(1, 2.6); setTimeout(() => this.foule(.9, 2.4), 900); }
  }
  grave(f0, f1, dur, g, d) { const C = this.ctx, t = C.currentTime + d / 340 * .6, o = C.createOscillator(), a = C.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .5); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(a).connect(this.duck); o.start(t); o.stop(t + dur); }
  foule(g, dur) { if (!this.pret || this.limite('h', 2, 1.2)) return; for (const [f, q, k] of [[520, 5, 1], [880, 6, .7], [1500, 5, .3]]) { const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.bruit; s.loop = true; const b = C.createBiquadFilter(), a = C.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * .8, t); b.frequency.linearRampToValueAtTime(f * 1.1, t + dur * .4); b.frequency.linearRampToValueAtTime(f * .75, t + dur); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(g * k * .6, t + .2); a.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(a).connect(this.echo); a.connect(this.duck); s.start(t); s.stop(t + dur + .1); } }
  caisse(t, g) { const C = this.ctx, s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(); s.buffer = this.bruit; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .6; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + .09); s.connect(f).connect(a).connect(this.duck); s.start(t, Math.random()); s.stop(t + .12); const o = C.createOscillator(), b = C.createGain(); o.frequency.value = 185; b.gain.setValueAtTime(g * .8, t); b.gain.exponentialRampToValueAtTime(.0001, t + .07); o.connect(b).connect(this.duck); o.start(t); o.stop(t + .09); }
  /** Batterie de marche tant que des troupes avancent ; la musique a déjà ses tambours. */
  tambours(actif) {
    if (!this.pret) return; const t = this.ctx.currentTime; if (!actif || (this.source && this.volMus > 0)) { this.tt = 0; return; } if (!this.tt) this.tt = t + .05; const M = [1, 0, .5, .5, 1, 0, .6, 0, 1, .4, .5, .5, 1, .5, .7, .5]; this.ti ??= 0;
    while (this.tt < t + .25) { const g = M[this.ti++ % 16]; if (g) this.caisse(this.tt, g * .07); this.tt += .145; }
  }
  /** Sonnerie brève selon l'ordre donné. */
  sonnerie(t) {
    if (!this.pret || this.limite('s', 1, .8)) return;
    const S = { charger: [[392, .12], [523, .12], [659, .12], [784, .34], [659, .12], [784, .5]], retraite: [[659, .2], [523, .2], [392, .5]], rallier: [[392, .15], [523, .15], [659, .3], [523, .15], [659, .4]], fin: [[392, .2], [523, .2], [659, .2], [784, .6], [659, .2], [1047, .9]] }[t];
    if (!S) { const c = this.ctx.currentTime; for (let i = 0; i < 5; i++) this.caisse(c + i * .055, .05 + i * .025); return; }
    let c = this.ctx.currentTime + .02; for (const [f, d] of S) { const C = this.ctx, a = C.createGain(), k = C.createBiquadFilter(); k.type = 'lowpass'; k.frequency.setValueAtTime(700, c); k.frequency.linearRampToValueAtTime(2600, c + .05); a.gain.setValueAtTime(.0001, c); a.gain.linearRampToValueAtTime(.085, c + .025); a.gain.setValueAtTime(.08, c + d * .75); a.gain.linearRampToValueAtTime(.0001, c + d); for (const e of [-3, 3]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = e; o.connect(k); o.start(c); o.stop(c + d + .02); } k.connect(a); a.connect(this.duck); a.connect(this.echo); c += d; }
  }
}
