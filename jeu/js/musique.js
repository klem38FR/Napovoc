// Musique de fond : « La Chanson de l'oignon », air traditionnel français.
// Notes relevées sur https://www.flutetunes.com/tunes.php?id=2010 (« Traditional French »).
// L'arrangement (fifres, caisse claire, grosse caisse, seconde voix) est propre au jeu et entièrement synthétisé : aucun enregistrement n'est repris.

// Chaque note : nom, octave, durée en croches ; « - » est un silence. Couplet à 6/8, refrain à 2/4, même battement.
const COUPLET = '-3 D41 D41 D41 G43 A42 A41 B42 B41 A41 B41 A41 G42 G41 B42 B41 A42 -1 D41 D41 D41 G43 A42 A41 B42 B41 A41 B41 A41 G43 A41 B41 A41';
const PHRASE = 'D51 B41 B4.5 B4.5 B41 D51 B41 B4.5 B4.5 B41 D51 E51 D51 C51 B41 C53 C51 A41 A4.5 A4.5 A41 C51 A41 A4.5 A4.5 A41 C51 D51 C51 B41 A41 ';
const REFRAIN = 'G42 -1 ' + PHRASE + 'B43 ' + PHRASE + 'G42 -2';
const MIDI = { C4: 60, D4: 62, E4: 64, F4: 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76 };
const SOUS = { 62: 62, 67: 62, 69: 66, 71: 67, 72: 69, 74: 71, 76: 72 }; // seconde voix, sous la mélodie
const BATTEMENT = 60 / 112;

export function lit(s) { let t = 0; const r = []; for (const m of s.trim().split(/\s+/)) { const n = m[0] === '-' ? null : m.slice(0, 2), d = +m.slice(n ? 2 : 1); if (n) r.push({ t, d, n: MIDI[n] }); t += d; } r.duree = t; return r; }
export const couplet = lit(COUPLET), refrain = lit(REFRAIN);

/** Calcule la boucle entière (échantillons mono), par petits morceaux pour ne pas figer l'image. */
export async function calculeMusique(debit = 32000) {
  const c6 = BATTEMENT / 3, c2 = BATTEMENT / 2, tour = couplet.duree * c6 + refrain.duree * c2, mesure = BATTEMENT * 2;
  const L = Math.round((2 * tour + 8 * mesure) * debit), y = new Float32Array(L), TAU = 2 * Math.PI, N = 4096, onde = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) [1, .32, .12, .05, .02].forEach((a, k) => { onde[i] += a * Math.sin(TAU * (k + 1) * i / N); });
  const pose = (t, d, f) => { const i0 = Math.round(t * debit), n = Math.round(d * debit); for (let i = 0; i < n; i++) y[(i0 + i) % L] += f(i / debit); }; // ce qui dépasse la fin revient au début : la boucle est sans couture
  const bande = (f, q) => { const w = TAU * f / debit, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return () => { const x = Math.random() * 2 - 1, v = (al * (x - x2) + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = v; return v; }; };
  const fifre = (t, d, n, g) => {
    const f = 440 * 2 ** ((n + 12 - 69) / 12), fin = d * .9, air = bande(f * 2, 3); let ph = 0;
    pose(t, fin, s => { ph += f * (1 - .015 * Math.max(0, 1 - s / .03)) / debit; ph -= Math.floor(ph); const e = Math.min(1, s / .018, (fin - s) / .03) * (1 - .25 * s / fin); return g * e * (onde[ph * N | 0] + air() * (.05 + .3 * Math.exp(-s * 40))); });
  };
  const caisse = (t, g) => { const b = bande(2100, .6); pose(t, .11, s => b() * g * Math.exp(-s * 75)); };
  const grosse = (t, g) => { let ph = 0; pose(t, .34, s => { ph += (58 + 47 * Math.exp(-s * 18)) / debit; return Math.sin(TAU * ph) * g * Math.min(1, s / .004) * Math.exp(-s * 20); }); };
  const souffle = () => new Promise(r => setTimeout(r));
  const batterie = async (t0, longueur, pas, motif, g) => { const n = Math.round(longueur / pas); for (let i = 0; i < n; i++) { const t = t0 + i * pas, k = i % motif.length; if (motif[k]) caisse(t, motif[k] * g); if (k === 0) grosse(t, .3); else if (k === motif.length / 2) grosse(t, .17); if (i % 24 === 23) await souffle(); } };
  const joue = async (v, t0, u, g, deux) => { let i = 0; for (const { t, d, n } of v) { fifre(t0 + t * u, d * u, n, g); if (deux) fifre(t0 + t * u, d * u, SOUS[n], g * .55); if (++i % 6 === 0) await souffle(); } };
  const M6 = [1, 0, .4, .8, .35, .5], M2 = [1, 0, .45, .45, .8, 0, .5, .35];
  let t = 0;
  for (const deux of [false, true]) {
    await batterie(t, 4 * mesure, BATTEMENT / 4, M2, .3); t += 4 * mesure;
    await joue(couplet, t, c6, .2, deux); await batterie(t, couplet.duree * c6, c6, M6, .24); t += couplet.duree * c6;
    await joue(refrain, t, c2, .2, deux); await batterie(t, refrain.duree * c2, BATTEMENT / 4, M2, .26); t += refrain.duree * c2;
  }
  return y;
}

/** La même boucle, prête à être jouée par le contexte audio C. */
export async function composeMusique(C, debit = 32000) { const y = await calculeMusique(debit), m = C.createBuffer(1, y.length, debit); m.getChannelData(0).set(y); return m; }
