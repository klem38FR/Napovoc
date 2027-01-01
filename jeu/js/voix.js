// Écoute du micro en français. Le micro choisi est ouvert une seule fois et sert à la fois
//  - au niveau sonore affiché par le logo ;
//  - à la reconnaissance (API Web Speech du navigateur), sur l'ordinateur si la voix française y est installée, sinon par son service en ligne.
// La reconnaissance donne des textes provisoires puis définitifs ; le reste du jeu n'en sait rien.
const LEXIQUE = ['infanterie', 'cavalerie', 'artillerie', 'en carré', 'en ligne', 'en colonne', 'en tirailleurs', 'chargez', 'tirez', 'contournez', 'retraite', 'avancez', 'halte', 'feu', 'cessez le feu', 'ralliement', 'la garde', 'cuirassiers', 'hussards', 'voltigeurs', 'ennemie', 'le moulin', 'la colline', "vive l'Empereur"];
const FRANCAIS = { langs: ['fr-FR'], processLocally: true };

export class Voix {
  /** surTexte({texte, variantes, final}), surEtat(etat, detail) ; etat : pret, ecoute, arret, refus, absent, erreur */
  constructor(surTexte, surEtat) {
    this.surTexte = surTexte; this.surEtat = surEtat; this.voulu = false; this.actif = false; this.micro = '';
    this.SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    /** Le navigateur sait-il écouter le micro choisi ? null tant qu'on n'a pas essayé (Chrome et Edge 135, Firefox 160). */
    this.suitMicro = null;
    /** Voix française sur l'ordinateur (Chrome et Edge 139) : absent, telechargeable, telechargement, pret. */
    this.surPlace = 'absent';
  }
  get possible() { return !!this.SR; }
  async verifie() {
    let e; try { e = await this.SR?.available?.(FRANCAIS); } catch { /* non géré */ }
    if (this.surPlace !== 'telechargement') this.surPlace = { available: 'pret', downloadable: 'telechargeable', downloading: 'telechargement' }[e] ?? 'absent';
    return this.surPlace;
  }
  /** À appeler directement depuis un clic. Renvoie vrai si la voix est installée. */
  async installe() {
    this.surPlace = 'telechargement'; let ok = false;
    try { ok = await this.SR.install(FRANCAIS); } catch { /* refusé */ }
    this.surPlace = ok ? 'pret' : 'telechargeable'; if (ok) { this.sansLocal = false; if (this.voulu) this.rec?.abort(); }   // l'écoute reprend aussitôt, sur place
    return ok;
  }
  recoit(texte, variantes, final) { if (texte?.trim()) this.surTexte({ texte: texte.trim(), variantes, final }); }
  echoue(etat, detail) { this.voulu = this.actif = false; this.rec?.abort(); this.ferme(); this.surEtat(etat, detail); }

  /** Micros branchés : [{id, nom}]. Les noms restent vides tant que l'accès n'a pas été accordé. */
  async micros() {
    const l = (await navigator.mediaDevices?.enumerateDevices?.() ?? []).filter(d => d.kind === 'audioinput');
    return l.filter(d => d.deviceId && !['default', 'communications'].includes(d.deviceId)).map(d => ({ id: d.deviceId, nom: d.label }));
  }
  /** Change de micro, tout de suite si l'écoute est en cours. */
  async choisit(id) { this.micro = id; if (!this.voulu) return; this.arrete(true); this.demarre(); }

  /** À appeler depuis un clic ou une touche. */
  async demarre() {
    if (!this.possible) { this.surEtat('absent'); return; }
    this.voulu = true; const tour = this.tour = (this.tour ?? 0) + 1, perime = () => tour !== this.tour || !this.voulu;
    const veut = id => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, ...(id ? { deviceId: { exact: id } } : {}) } });
    let flux = null; this.perdu = false;
    try {
      try { flux = await veut(this.micro); } catch (e) { if (!this.micro || e.name === 'NotAllowedError') throw e; flux = await veut(''); this.perdu = true; }   // micro choisi débranché
    } catch (e) {
      if (perime()) return;
      if (e.name === 'NotAllowedError') { this.echoue('refus'); return; }
      if (e.name === 'NotFoundError') { this.echoue('erreur', 'aucun micro détecté'); return; }
      // autre panne : le navigateur peut encore écouter sans nous
    }
    if (perime()) { flux?.getTracks().forEach(t => t.stop()); return; }
    try { if (flux) this.ouvre(flux); } catch { /* pas de niveau sonore, mais l'écoute reste possible */ }
    await this.verifie(); if (!perime()) this.lance();
  }
  ouvre(flux) {
    this.ferme(); this.flux = flux; this.piste = flux.getAudioTracks()[0];
    this.piste.onended = () => this.echoue('arret');
    const c = this.ctx = new AudioContext(), source = c.createMediaStreamSource(flux); c.resume();
    const a = this.analyse = c.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = .55; source.connect(a); this.onde = new Float32Array(a.fftSize); this.raies = new Uint8Array(a.frequencyBinCount);
  }
  ferme() { if (this.piste) this.piste.onended = null; this.flux?.getTracks().forEach(t => t.stop()); this.ctx?.close(); this.flux = this.piste = this.ctx = this.analyse = null; }

  /** Niveau du son reçu, de 0 (-60 dB) à 1 (-12 dB), et spectre de la voix (80 à 4000 Hz) en n bandes de 0 à 1. */
  mesure(n) {
    const a = this.analyse; if (!a) return null;
    a.getFloatTimeDomainData(this.onde); let s = 0; for (const v of this.onde) s += v * v;
    const niveau = Math.max(0, Math.min(1, (10 * Math.log10(s / this.onde.length + 1e-12) + 60) / 48));
    a.getByteFrequencyData(this.raies); const pas = this.ctx.sampleRate / a.fftSize, bandes = [];
    for (let i = 0; i < n; i++) { const d = Math.floor(80 * 50 ** (i / n) / pas), f = Math.max(d + 1, Math.ceil(80 * 50 ** ((i + 1) / n) / pas)); let m = 0; for (let k = d; k < f; k++) m = Math.max(m, this.raies[k]); bandes.push(m / 255 * Math.min(1, niveau * 2.5)); }
    return { niveau, bandes };
  }

  lance() {
    if (this.rec) return; const r = this.rec = new this.SR(); r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 5;
    const local = this.surPlace === 'pret' && !this.sansLocal;
    if (local) { r.processLocally = true; if (!this.sansPhrases && window.SpeechRecognitionPhrase) try { r.phrases = LEXIQUE.map(p => new window.SpeechRecognitionPhrase(p, 4)); } catch { /* non géré */ } }
    let avecPiste = false;
    r.onstart = () => { this.actif = true; this.debut = performance.now(); this.surEtat('ecoute'); };
    r.onresult = e => { if (this.rec !== r || !this.voulu) return; for (let i = e.resultIndex; i < e.results.length; i++) { const q = e.results[i]; this.recoit(q[0].transcript, Array.from(q, a => a.transcript), q.isFinal); } };
    r.onerror = e => {
      if (this.rec !== r) return;
      if (e.error === 'phrases-not-supported') this.sansPhrases = true;
      else if (local && ['service-not-allowed', 'language-not-supported', 'network'].includes(e.error)) this.sansLocal = true;   // nouvel essai en ligne
      else if (avecPiste && ['audio-capture', 'service-not-allowed', 'language-not-supported'].includes(e.error)) { this.sansPiste = true; this.suitMicro = false; }   // nouvel essai sur le micro par défaut
      else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.echoue('refus', e.error);
      else if (e.error === 'audio-capture') this.echoue('erreur', 'aucun micro détecté');
      else if (e.error === 'language-not-supported') this.echoue('erreur', 'le français n’est pas géré par ce navigateur');
      else if (e.error === 'network') { this.reseau = (this.reseau ?? 0) + 1; if (this.reseau > 2) { this.reseau = 0; this.echoue('erreur', navigator.onLine ? 'le service vocal du navigateur est injoignable' : 'pas d’Internet. Installez la voix hors ligne dans les paramètres, ou écrivez vos ordres'); } }
    };
    r.onend = () => { if (this.rec !== r) return; this.rec = null; this.actif = false; if (this.voulu) setTimeout(() => this.voulu && this.lance(), performance.now() - (this.debut ?? 0) < 900 ? 700 : 60); };
    try {
      if (this.piste && !this.sansPiste) {
        // Un navigateur qui accepte une piste refuse cet objet (TypeError) ; un ancien l'ignore et démarre sur le micro par défaut.
        try { r.start({}); this.suitMicro = false; return; } catch (e) { if (!(e instanceof TypeError)) throw e; }
        this.suitMicro = avecPiste = true; r.start(this.piste);
      } else { this.suitMicro = false; r.start(); }
    } catch (e) { this.rec = null; this.echoue('erreur', e.message); }
  }
  arrete(muet) { this.voulu = this.actif = false; const r = this.rec; this.rec = null; r?.abort(); this.ferme(); if (!muet) this.surEtat('pret'); }
}
