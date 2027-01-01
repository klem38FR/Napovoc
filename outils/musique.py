"""Compose et enregistre la musique de fond : la Chanson de l'oignon pour orchestre militaire.

Mélodie : air traditionnel, notes relevées sur https://www.flutetunes.com/tunes.php?id=2010
Harmonie, arrangement et batterie : propres au jeu.
Instruments : échantillons de MuseScore_General (licence MIT, percussions de marche CC0).
Besoin : fluidsynth, musescore-general-soundfont (paquets Ubuntu), ffmpeg, numpy, scipy.
Usage : python3 outils/musique.py   ->  jeu/sons/oignon.mp3
"""
import json, os, struct, subprocess, sys, tempfile
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

BANQUE = '/usr/share/sounds/sf3/MuseScore_General.sf3'
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', 'jeu', 'sons', 'oignon.mp3')
DEBIT = 44100; BATT = 60 / 104
rng = np.random.default_rng(1805)

COUPLET = '-3 D41 D41 D41 G43 A42 A41 B42 B41 A41 B41 A41 G42 G41 B42 B41 A42 -1 D41 D41 D41 G43 A42 A41 B42 B41 A41 B41 A41 G43 A41 B41 A41'
PHRASE = 'D51 B41 B4.5 B4.5 B41 D51 B41 B4.5 B4.5 B41 D51 E51 D51 C51 B41 C53 C51 A41 A4.5 A4.5 A41 C51 A41 A4.5 A4.5 A41 C51 D51 C51 B41 A41 '
REFRAIN = 'G42 -1 ' + PHRASE + 'B43 ' + PHRASE + 'G42 -2'
MIDI = dict(D4=62, G4=67, A4=69, B4=71, C5=72, D5=74, E5=76)
SOUS = {62: 62, 67: 62, 69: 66, 71: 67, 72: 69, 74: 71, 76: 72}
BASSE = dict(G=43, D=38, C=48, A=45)
ACCORD = dict(G=(55, 59, 62), D=(54, 57, 60), C=(55, 60, 64), A=(57, 60, 64))
AC_COUPLET = 'GD GG GG DD GD GG GD'.replace(' ', '')                     # un accord par battement, à partir de la 1re mesure pleine
AC_REFRAIN = 'GG GG GG CA DD DD DD GD GG GG GG CA DD DD DD GD G-'.replace(' ', '')


def lit(s):
    t, r = 0, []
    for m in s.split():
        if m[0] == '-': t += float(m[1:]); continue
        d = float(m[2:]); r.append((t, d, MIDI[m[:2]])); t += d
    return r, t


CP, DCP = lit(COUPLET); RF, DRF = lit(REFRAIN)
assert (DCP, DRF) == (48, 68)


def midi(notes, prog, canal, bend=0):
    """Fichier MIDI à une piste ; 1 tic = 1 ms. notes : (début s, durée s, hauteur, force)."""
    ev = []
    for t, d, n, v in notes:
        a = max(0, round(t * 1000)); ev += [(a, 1, bytes([0x90 | canal, n, int(np.clip(v, 1, 127))])), (a + max(20, round(d * 1000)), 0, bytes([0x80 | canal, n, 0]))]
    ev.sort(key=lambda e: e[:2])
    def vl(x):
        o = [x & 127]
        while x := x >> 7: o.append(x & 127 | 128)
        return bytes(reversed(o))
    b = 8192 + int(bend * 4096 / 100)
    p = b'\0\xff\x51\x03' + (500000).to_bytes(3, 'big') + bytes([0, 0xC0 | canal, prog, 0, 0xE0 | canal, b & 127, b >> 7, 0, 0xB0 | canal, 91, 0, 0, 0xB0 | canal, 93, 0])
    av = 0
    for t, _, e in ev: p += vl(t - av) + e; av = t
    p += b'\0\xff\x2f\0'
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, 500) + b'MTrk' + struct.pack('>I', len(p)) + p


def rend(notes, prog, tambour=False, bend=0):
    with tempfile.TemporaryDirectory() as d:
        open(d + '/a.mid', 'wb').write(midi(notes, prog, 9 if tambour else 0, bend))
        subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '.5', '-r', str(DEBIT), '-O', 'float', '-T', 'raw', '-F', d + '/a.raw', BANQUE, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return np.fromfile(d + '/a.raw', np.float32).reshape(-1, 2).mean(1)


# ---- partition ----
pup = {k: [] for k in 'trompettes trompettes2 clarinettes hautbois piccolos cors trombones basses bassons caisse grosse cymbales'.split()}
M = 2 * BATT


def melodie(v, t0, u, pupitres, temps):
    for t, d, n in v:
        fort = t % temps == 0
        for nom, dec, force, art in pupitres:
            h = (SOUS[n] if nom.endswith('2') else n) + dec
            pup[nom].append((t0 + t * u, max(.07, d * u * (art if d < 2 else .9)), h, force + (10 if fort else 0)))


def accompagne(ac, t0, force, pas, contre, leger=False):
    """Basse sur chaque battement, cors à contretemps (pas : fraction du battement)."""
    for i, c in enumerate(ac):
        if c == '-': continue
        t, a = t0 + i * BATT, 8 if i % 2 == 0 else 0
        b = BASSE[c]
        if leger: pup['bassons'].append((t, BATT * .55, b + 12 if b < 45 else b, force + a))
        else:
            pup['basses'].append((t, BATT * .6, b, force + a)); pup['bassons'].append((t, BATT * .55, b + 12 if b < 45 else b, force + a))
            for h in ACCORD[c]: pup['trombones'].append((t, BATT * .5, h, force - 6 + a))
        for h in ACCORD[c]: pup['cors'].append((t + contre * BATT, BATT * pas, h, force - 14))


def frappe(t0, mesures, motifs, fc, fg, fy, sub, roule_fin=True):
    """motifs : pour chaque mesure, force relative de la caisse par subdivision ; grosse caisse sur les deux temps."""
    for m in range(mesures):
        t = t0 + m * M; mo = motifs[m % len(motifs)]; dern = roule_fin and m == mesures - 1
        for i, g in enumerate(mo):
            if g and not (dern and i >= len(mo) / 2): pup['caisse'].append((t + i * M / len(mo), .1, 50, fc * g))
        if dern:
            n = 8  # roulement écrit en triples croches, en crescendo vers la mesure suivante
            for i in range(n): pup['caisse'].append((t + BATT + i * BATT / n, .05, 50, fc * (.45 + .5 * i / n)))
        pup['grosse'] += [(t, .5, 37, fg), (t + BATT, .5, 37, fg * .8)]
        if fy: pup['cymbales'].append((t, 1.2, 70, fy)); pup['cymbales'].append((t + BATT, .5, 70, fy * .8))


#       temps fort + deux doubles, puis croches : cadence carrée, sans syncope
C2 = [[1, 0, .55, .55, .9, 0, .65, 0], [1, 0, .55, .55, 1, 0, 0, 0]]
C6 = [[1, 0, .6, .9, 0, .6], [1, .5, .6, .95, 0, 0]]
c6, c2 = BATT / 3, BATT / 2
t = 0
TUTTI = [('trompettes', 0, 96, .78), ('trompettes2', 0, 84, .78), ('clarinettes', 0, 92, .85), ('hautbois', 0, 84, .85), ('piccolos', 12, 86, .8)]
BOIS = [('clarinettes', 0, 84, .88), ('hautbois', 0, 76, .88), ('piccolos', 12, 78, .82)]
for tour in range(2):
    frappe(t, 4, C2, 96, 104, 0, 8); t += 4 * M
    if tour == 0: melodie(CP, t, c6, TUTTI, 3); accompagne(AC_COUPLET, t + M, 88, .28, 2 / 3); frappe(t, 8, C6, 80, 100, 0, 6)
    else: melodie(CP, t, c6, BOIS, 3); accompagne(AC_COUPLET, t + M, 78, .28, 2 / 3, True); frappe(t, 8, C6, 62, 78, 0, 6)
    t += DCP * c6
    melodie(RF, t, c2, [(n, d, f + 12, a) for n, d, f, a in TUTTI], 2); accompagne(AC_REFRAIN, t, 100, .32, .5); frappe(t, 17, C2, 94, 112, 88, 8, False)
    t += DRF * c2
DUREE = t

# ---- enregistrement : chaque pupitre compte plusieurs musiciens, légèrement décalés ----
#        programme, tambour, musiciens, niveau, place (-1 à 1)
POSTES = dict(trompettes=(56, 0, 3, 1.0, .25), trompettes2=(56, 0, 2, .62, .4), clarinettes=(71, 0, 4, .7, -.35), hautbois=(68, 0, 2, .38, -.15), piccolos=(72, 0, 2, .34, -.5),
              cors=(60, 0, 2, .6, -.45), trombones=(57, 0, 2, .6, .5), basses=(58, 0, 2, 1.0, .2), bassons=(70, 0, 2, .55, -.1), caisse=(56, 1, 2, .5, .05), grosse=(59, 1, 1, .9, 0), cymbales=(58, 1, 1, .3, .1))
GRAVE = dict(caisse=4)  # demi-tons : tambour à cordes profond plutôt que caisse claire moderne
L = round(DUREE * DEBIT); Q = 4 * DEBIT; mix = np.zeros((L + Q, 2)); bilan = {}
for nom, (prog, tb, n, niv, place) in POSTES.items():
    voix = np.zeros((L + Q, 2))
    for k in range(n):
        r0 = 2 ** (GRAVE.get(nom, 0) / 12)
        retard = 0 if tb else rng.uniform(0, .012); ns = [((t + .05 + retard + rng.normal(0, .002 if tb else .005)) / r0, d, h, v + rng.normal(0, 3)) for t, d, h, v in pup[nom]]
        x = rend(ns, prog, bool(tb), 0 if tb else rng.normal(0, 5))
        if r0 != 1: x = np.interp(np.arange(int(len(x) * r0)) / r0, np.arange(len(x)), x)
        x = x[round(.05 * DEBIT):][:L + Q]
        p = np.clip(place + (k - (n - 1) / 2) * .16, -1, 1); a = (p + 1) * np.pi / 4; voix[:len(x)] += np.outer(x, (np.cos(a), np.sin(a)))
    r = np.sqrt(np.mean(voix[:L] ** 2)); cible = niv * .1
    voix *= cible / max(r, 1e-9); mix += voix; bilan[nom] = (len(pup[nom]), float(r))
# plein air : premières réflexions courtes et légère réverbération de place d'armes
n = int(1.5 * DEBIT); tt = np.arange(n) / DEBIT; ir = rng.normal(size=(n, 2)) * np.exp(-tt * 5)[:, None]; ir[:int(.018 * DEBIT)] = 0
ir = sosfilt(butter(2, [200, 5000], 'band', fs=DEBIT, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
mix += .28 * np.stack([fftconvolve(mix[:, k], ir[:, k])[:L + Q] for k in (0, 1)], 1)
boucle = mix[:L].copy(); boucle[:Q] += mix[L:]           # la résonance de la fin revient au début
boucle = sosfilt(butter(2, 35, 'high', fs=DEBIT, output='sos'), np.concatenate([boucle[-DEBIT:], boucle]), axis=0)[DEBIT:]
boucle /= np.sqrt(np.mean(boucle ** 2)) / .15; boucle = np.tanh(boucle * 1.1) / 1.1
MARGE = .25; m = round(MARGE * DEBIT); large = np.concatenate([boucle[-m:], boucle, boucle[:m]])
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(DEBIT), '-ac', '2', '-i', '-', '-b:a', '128k', '-map_metadata', '-1', SORTIE], input=large.astype(np.float32).tobytes(), check=True)
print(json.dumps(bilan)); print('boucle', round(L / DEBIT, 5), 's ; crête', round(float(abs(boucle).max()), 2), ';', os.path.getsize(SORTIE) // 1024, 'Ko')
if len(sys.argv) > 1: np.save(sys.argv[1], mix[:L].astype(np.float32))
