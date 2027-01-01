// Écoute du micro en français. Trois moteurs, essayés dans cet ordre :
//  1. le moteur hors ligne de l'application de bureau (application/ecoute.cjs) ;
//  2. la dictée de claude.ai quand la page est ouverte comme artefact ;
//  3. l'API Web Speech du navigateur (Chrome, Edge, Safari).
// Tous donnent des textes provisoires puis définitifs ; le reste du jeu n'en sait rien.
const LEXIQUE = ['infanterie', 'cavalerie', 'artillerie', 'en carré', 'en ligne', 'en colonne', 'en tirailleurs', 'chargez', 'tirez', 'contournez', 'retraite', 'avancez', 'halte', 'feu', 'cessez le feu', 'ralliement', 'la garde', 'cuirassiers', 'hussards', 'voltigeurs', 'ennemie', 'le moulin', 'la colline', "vive l'Empereur"];

export class Voix {
  /** surTexte({texte, variantes, final}), surEtat(etat, detail) ; etat : pret, ecoute, arret, refus, absent, erreur */
  constructor(surTexte, surEtat) {
    this.surTexte = surTexte; this.surEtat = surEtat; this.voulu = false; this.sourd = 0;
    this.SR = window.SpeechRecognition || window.webkitSpeechRecognition; this.dictee = null;
    if (window.napovoc) { this.dictee = this.local(surEtat); this.dictee.onPartial(({ text }) => this.recoit(text, [text], false)); this.dictee.onFinal(({ text }) => this.recoit(text, [text], true)); return; }
    window.claude?.use?.('dictation').then(d => {
      if (!d) return; this.dictee = d;
      d.onPartial(({ text }) => this.recoit(text, [text], false)); d.onFinal(({ text }) => this.recoit(text, [text], true));
      d.onState(({ state, reason }) => { if (state === 'listening') { this.actif = true; surEtat('ecoute'); } else if (state === 'idle') { this.actif = false; if (this.voulu) { this.voulu = false; surEtat('arret', reason); } else surEtat('pret'); } });
      surEtat('pret');
    }).catch(() => {});
  }
  /** Micro -> AudioWorklet -> processus de reconnaissance de l'application. Même forme que la dictée. */
  local(surEtat) {
    let ctx, piste, noeud, port, surPartiel, surFinal;
    const libere = () => { piste?.getTracks().forEach(t => t.stop()); noeud?.disconnect(); ctx?.close(); ctx = piste = noeud = null; };
    addEventListener('message', e => {
      if (e.source !== window || e.data !== 'napovoc:port') return; port = e.ports[0];
      port.onmessage = ({ data: m }) => { if (m.erreur) { libere(); this.voulu = false; surEtat('erreur', m.erreur); } else if (m.final) surFinal({ text: m.texte }); else surPartiel({ text: m.texte }); }; port.start();
    });
    window.napovoc.connecte();
    return {
      onPartial: f => { surPartiel = f; }, onFinal: f => { surFinal = f; },
      start: async () => {
        if (ctx) return;
        try {
          piste = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
        } catch (e) { this.voulu = false; surEtat(e.name === 'NotAllowedError' ? 'refus' : 'erreur', e.name === 'NotFoundError' ? 'aucun micro détecté' : e.message); return; }
        if (!this.voulu) { libere(); return; }
        try {
          ctx = new AudioContext(); await ctx.audioWorklet.addModule(new URL('./micro.js', import.meta.url)); const taux = ctx.sampleRate;
          noeud = new AudioWorkletNode(ctx, 'micro', { numberOfOutputs: 0 }); ctx.createMediaStreamSource(piste).connect(noeud); port?.postMessage({ debut: true });
          noeud.port.onmessage = ({ data }) => port?.postMessage({ son: data, taux });
          piste.getTracks()[0].onended = () => { libere(); this.voulu = false; surEtat('arret'); }; this.actif = true; surEtat('ecoute');
        } catch (e) { libere(); this.voulu = false; surEtat('erreur', e.message); }
      },
      stop: async () => { libere(); this.actif = false; },
    };
  }
  get possible() { return !!(this.dictee || this.SR); }
  get moteur() { return window.napovoc ? 'hors ligne' : this.dictee ? 'dictée Claude' : this.SR ? 'navigateur' : null; }
  recoit(texte, variantes, final) { if (performance.now() < this.sourd || !texte?.trim()) return; this.surTexte({ texte: texte.trim(), variantes, final }); }
  /** Ignore ce que le micro entend pendant ms millisecondes (voix de l'officier). */
  ignore(ms) { this.sourd = performance.now() + ms; }

  /** À appeler directement depuis un clic ou une touche. */
  demarre() {
    this.voulu = true;
    if (this.dictee) { Promise.resolve(this.dictee.start()).catch(e => { this.voulu = false; const c = e?.code ?? e?.name ?? e?.message; this.surEtat(/not_granted/.test(String(c)) ? 'refus' : 'erreur', String(c ?? '')); }); return; }
    if (!this.SR) { this.voulu = false; this.surEtat('absent'); return; }
    this.lance();
  }
  lance() {
    if (this.rec) return; const r = this.rec = new this.SR(); r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 5;
    if (!this.sansPhrases && 'phrases' in r && window.SpeechRecognitionPhrase) try { r.phrases = LEXIQUE.map(p => new window.SpeechRecognitionPhrase(p, 4)); } catch { /* non géré */ }
    r.onstart = () => { this.actif = true; this.debut = performance.now(); this.surEtat('ecoute'); };
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const q = e.results[i]; this.recoit(q[0].transcript, Array.from(q, a => a.transcript), q.isFinal); } };
    r.onerror = e => {
      if (e.error === 'phrases-not-supported') { this.sansPhrases = true; return; }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { this.voulu = false; this.surEtat('refus', e.error); }
      else if (e.error === 'audio-capture') { this.voulu = false; this.surEtat('erreur', 'aucun micro détecté'); }
      else if (e.error === 'language-not-supported') { this.voulu = false; this.surEtat('erreur', 'le français n’est pas géré par ce navigateur'); }
      else if (e.error === 'network') { this.reseau = (this.reseau ?? 0) + 1; if (this.reseau > 2) { this.voulu = false; this.surEtat('erreur', 'le service vocal du navigateur est injoignable'); } }
    };
    r.onend = () => { this.rec = null; this.actif = false; if (this.voulu) { const d = performance.now() - (this.debut ?? 0) < 900 ? 700 : 60; setTimeout(() => this.voulu && this.lance(), d); } else if (this.fin) { this.fin = false; this.surEtat('pret'); } };
    try { r.start(); } catch { this.rec = null; }
  }
  arrete() { this.voulu = false; this.fin = true; if (this.dictee) Promise.resolve(this.dictee.stop()).catch(() => {}); else if (this.rec) this.rec.stop(); this.surEtat('pret'); }
}
