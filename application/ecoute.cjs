// Reconnaissance vocale française hors ligne (sherpa-onnx, modèle Zipformer français, licence Apache-2.0).
// Le son arrive par paquets ; en sortent des textes provisoires, puis un texte définitif à chaque silence.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');

// Vocabulaire favorisé : sans lui, le modèle (voix de lecture, textes généraux) hésite sur les mots militaires.
const NOMBRES = ['UN', 'DEUX', 'TROIS', 'QUATRE'];
const LEXIQUE = [
  ...['INFANTERIE', 'CAVALERIE', 'ARTILLERIE'].flatMap(t => [t, t + ' ENNEMIE', ...NOMBRES.flatMap(n => [`${t} ${n}`, `${t} ENNEMIE ${n}`])]),
  'EN CARRÉ', 'FORMEZ LE CARRÉ', 'EN LIGNE', 'EN COLONNE', 'EN TIRAILLEURS', 'CHARGEZ', 'À LA BAÏONNETTE', 'TIREZ', 'TIREZ SUR', 'FEU', 'FEU À VOLONTÉ', 'CESSEZ LE FEU', 'ATTENDEZ MON ORDRE',
  'CONTOURNEZ', 'PAR LA DROITE', 'PAR LA GAUCHE', 'ATTAQUEZ', 'RETRAITE', 'REPLIEZ', 'RECULEZ', 'AVANCEZ', 'EN AVANT', 'HALTE', 'DEMI TOUR', 'PIVOTEZ', 'RALLIEMENT', 'RALLIEZ', 'SUIVEZ',
  'ALLEZ AU VILLAGE', 'À LA COLLINE', 'AU MOULIN', 'AU BOIS', 'À LA FERME', 'LA GARDE', 'LES CUIRASSIERS', 'LES HUSSARDS', 'LES VOLTIGEURS', 'NAPOLÉON', "VIVE L'EMPEREUR", 'TOUT LE MONDE', "TOUTE L'ARMÉE",
  "TOUTE L'INFANTERIE", 'TOUTE LA CAVALERIE', "TOUTE L'ARTILLERIE", 'PAUSE', 'REPRENEZ', "VUE D'ENSEMBLE", 'MONTREZ', 'AIDE',
];

// Confusions de son propres à ce modèle, relevées aux essais : « un » se perd devant une voyelle ou devient « a », « en », « i »...
const TYPE = '(infanterie|cavalerie|artillerie)', SUITE = '(?:carr|ligne|colonne|tirail|avant|arri|retraite|position|marche)';
const FIN = '(?![a-zà-ÿ])';
const CORRECTIONS = [
  [new RegExp(`\\b(d'|l')?(?:infan[a-zà-ÿ]*|enfanterie|infantr[a-zà-ÿ]*)'?${FIN}`, 'g'), (m, a) => (a === "l'" ? a : '') + 'infanterie'],
  [new RegExp(`\\bcaval[a-zà-ÿ]*'?${FIN}`, 'g'), 'cavalerie'],
  [/\b(?:in|un |en )contourn[a-zà-ÿ]*/g, 'un contournez'], [/\bcontourn(?:é[es]*|er|ait|aient)/g, 'contournez'],
  [new RegExp(`\\b(attaqu|charg|tir|avanc|recul|ralli|repli|pivot|cess|mont)(?:é[es]*|er|ait|aient|ais|ai)${FIN}`, 'g'), '$1ez'],
  [/\bc'est le feu\b/g, 'cessez le feu'], [/\b(?:l'|d')?ennemis?\b/g, 'ennemie'], [/\btroie\b/g, 'trois'], [/\b(un|deux) étroit\b/g, '$1 et trois'], [/\b(?:alte|halt|alt|al)\b/g, 'halte'],
  [new RegExp(`(?:\\bcarhaix|\\bquart et|\\bcar et|\\bcarr[ée][es]*)${FIN}`, 'g'), 'carré'],
  [new RegExp(`${TYPE} (?:en est|en et|en les|et) (deux|trois|quatre)`, 'g'), '$1 un et $2'],
  [new RegExp(`${TYPE} de (?=au |aux |à |en )`, 'g'), '$1 deux '],
  [new RegExp(`(?<!l')\\b${TYPE} (?:a|à|i|en)(?= (?!${SUITE}|la |l'|deux|trois|quatre)|$)`, 'g'), '$1 un'],
  [new RegExp(`(?<!l'|la |les |toute )\\b${TYPE}(?= (?:en ${SUITE}|reculez|avancez))`, 'g'), '$1 un'],
  [new RegExp(`(?<!l')\\b${TYPE} (?:un un|un a|un à|hein|une)${FIN}`, 'g'), '$1 un'],
  [/^j'irai$/, 'tirez'],
];
const corrige = t => CORRECTIONS.reduce((s, [m, r]) => s.replace(m, r), t);

function ouvre(dossier, { bonus = 2, sherpa = require('sherpa-onnx-node') } = {}) {
  const trouve = m => { const f = fs.readdirSync(dossier).find(n => n.startsWith(m) && n.endsWith('.onnx')); if (!f) throw Error(`modèle vocal incomplet : ${m} manque`); return path.join(dossier, f); };
  const jetons = path.join(dossier, 'tokens.txt'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'napovoc-'));
  // le découpage en syllabes du modèle est retrouvé à partir de l'ordre de ses jetons (ordre des fusions BPE)
  const bpe = path.join(tmp, 'bpe.vocab'), mots = path.join(tmp, 'lexique.txt');
  fs.writeFileSync(bpe, fs.readFileSync(jetons, 'utf8').split('\n').map(l => l.split(' ')[0]).filter(t => t && !t.startsWith('#')).map((t, i) => `${t}\t${i < 3 ? 0 : 3 - i}`).join('\n') + '\n');
  fs.writeFileSync(mots, LEXIQUE.join('\n') + '\n');
  const rec = new sherpa.OnlineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: { transducer: { encoder: trouve('encoder'), decoder: trouve('decoder'), joiner: trouve('joiner') }, tokens: jetons, numThreads: 2, provider: 'cpu', ...(bonus ? { modelingUnit: 'bpe', bpeVocab: bpe } : {}) },
    decodingMethod: 'modified_beam_search', maxActivePaths: 4, ...(bonus ? { hotwordsFile: mots, hotwordsScore: bonus } : {}),
    enableEndpoint: true, rule1MinTrailingSilence: 2.4, rule2MinTrailingSilence: .7, rule3MinUtteranceLength: 15,
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  let flux = rec.createStream(), dernier = '';
  return {
    /** Float32Array mono ; renvoie les textes nouveaux : [{texte, final}] */
    entend(samples, sampleRate) {
      const r = []; flux.acceptWaveform({ samples, sampleRate });
      while (rec.isReady(flux)) rec.decode(flux);
      const brut = rec.getResult(flux).text.trim().toLowerCase(), texte = corrige(brut);
      const fin = rec.isEndpoint(flux);
      if (texte && (fin || texte !== dernier)) r.push({ texte, final: fin });
      dernier = texte; if (fin) { rec.reset(flux); dernier = ''; }
      return r;
    },
    oublie() { flux = rec.createStream(); dernier = ''; },
  };
}
module.exports = { ouvre, corrige, LEXIQUE };
