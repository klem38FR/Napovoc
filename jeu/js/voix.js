// Écoute du micro en français. Deux moteurs, essayés dans cet ordre :
//  1. la dictée de claude.ai quand la page est ouverte comme artefact ;
//  2. l'API Web Speech du navigateur (Chrome, Edge, Safari).
// Les deux donnent des textes provisoires puis définitifs ; le reste du jeu n'en sait rien.
const LEXIQUE = ['infanterie', 'cavalerie', 'artillerie', 'en carré', 'en ligne', 'en colonne', 'en tirailleurs', 'chargez', 'tirez', 'contournez', 'retraite', 'avancez', 'halte', 'feu', 'cessez le feu', 'ralliement', 'la garde', 'cuirassiers', 'hussards', 'voltigeurs', 'ennemie', 'le moulin', 'la colline', "vive l'Empereur"];

export class Voix {
  /** surTexte({texte, variantes, final}), surEtat(etat, detail) ; etat : pret, ecoute, arret, refus, absent, erreur */
  constructor(surTexte, surEtat) {
    this.surTexte = surTexte; this.surEtat = surEtat; this.voulu = false; this.sourd = 0;
    this.SR = window.SpeechRecognition || window.webkitSpeechRecognition; this.dictee = null;
    window.claude?.use?.('dictation').then(d => {
      if (!d) return; this.dictee = d;
      d.onPartial(({ text }) => this.recoit(text, [text], false)); d.onFinal(({ text }) => this.recoit(text, [text], true));
      d.onState(({ state, reason }) => { if (state === 'listening') { this.actif = true; surEtat('ecoute'); } else if (state === 'idle') { this.actif = false; if (this.voulu) { this.voulu = false; surEtat('arret', reason); } else surEtat('pret'); } });
      surEtat('pret');
    }).catch(() => {});
  }
  get possible() { return !!(this.dictee || this.SR); }
  get moteur() { return this.dictee ? 'dictée Claude' : this.SR ? 'navigateur' : null; }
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
