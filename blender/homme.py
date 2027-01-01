"""Le soldat : corps, uniforme, coiffure, équipement. Une fonction, des variantes."""
import math
from mathutils import Vector, Matrix
from atelier import *

AV = -math.pi / 2  # angle « devant »

# --- squelette : nom -> (tête, queue, parent) ---
OS_HOMME = {
    'racine': ((0, 0, 0), (0, 0, .2), None),
    'bassin': ((0, 0, .95), (0, 0, 1.08), 'racine'),
    'torse': ((0, 0, 1.08), (0, .005, 1.46), 'bassin'),
    'tete': ((0, .005, 1.48), (0, 0, 1.76), 'torse'),
    'arme': ((-1, 0, 1), (-1, 0, 1.3), 'racine'),
    'outil': ((1, 0, 1), (1, 0, 1.3), 'racine'),
}
for s, x in (('D', -1), ('G', 1)):
    OS_HOMME.update({
        'bras' + s: ((.19 * x, .005, 1.405), (.215 * x, .012, 1.13), 'torse'),
        'avbras' + s: ((.215 * x, .012, 1.13), (.225 * x, -.008, .885), 'bras' + s),
        'main' + s: ((.225 * x, -.008, .885), (.225 * x, -.015, .79), 'avbras' + s),
        'cuisse' + s: ((.09 * x, 0, .92), (.098 * x, -.008, .5), 'bassin'),
        'jambe' + s: ((.098 * x, -.008, .5), (.1 * x, .012, .085), 'cuisse' + s),
        'pied' + s: ((.1 * x, .012, .085), (.1 * x, -.13, .03), 'jambe' + s),
    })

C = {k: hexa(v) for k, v in dict(
    bleu='#1f2f5c', blanc='#f4f1e8', rouge='#a81e22', jaune='#d9a92c', noir='#17171a', gris='#7d7f83',
    vert='#1f4a34', laiton='#c99a3e', acier='#b9bec6', fer='#6d7075', bois='#5a3219', peau='#c98f6c',
    cheveux='#3a2417', cuir='#3b2416', vache='#6e4327', capote='#8a8070', brun='#5b3f2c', ours='#1d1512',
    bleuciel='#5f86b0', grisred='#8b8d90', or_='#d6a93f', vertchass='#234a36', blancaut='#f6f3ec',
    chanvre='#b3a27c', carmin='#8c1a2b').items()}

TORSE = [(.88, .162, .118, .004), (.97, .166, .12, .004), (1.06, .152, .11, .002), (1.14, .153, .112, 0),
         (1.24, .17, .123, -.004), (1.33, .188, .124, -.002), (1.40, .186, .108, .004), (1.445, .13, .085, .008),
         (1.475, .07, .066, .008)]
TETE = [(1.47, .052, .056, .01), (1.512, .05, .058, -.002), (1.53, .046, .066, -.016), (1.555, .06, .081, -.012),
        (1.60, .072, .092, -.004), (1.65, .077, .098, 0), (1.70, .075, .096, .004), (1.74, .058, .076, .006),
        (1.765, .022, .03, .006)]


def mixe(a, b, k):
    return {a: 1 - k, b: k} if 0 < k < 1 else {a if k <= 0 else b: 1}


def melange(a, b, k):
    return tuple(x * (1 - k) + y * k for x, y in zip(a, b))


def lisere(M, pts, coul, w, r=.0034, mat=MAT):
    """Passepoil : fin cordon posé sur une couture, modèle proche seulement."""
    if M.detail == 0: M.tube(pts, r, coul, w, mat, 4)


def jambe(M, s, u):
    x = -1 if s == 'D' else 1
    cu, ja, pi = 'cuisse' + s, 'jambe' + s, 'pied' + s
    bottes, col = u.get('bottes'), u['culotte']
    haut = .575 if bottes == 'fortes' else .505 if not bottes else .45
    plis = lambda k, t: .0032 * math.sin(k * 34 + 1.3 * math.sin(t + x)) * (.35 + 1.2 * math.exp(-((k - .12) / .1) ** 2) + 1.3 * math.exp(-((k - .9) / .16) ** 2)) * (.5 + .5 * math.cos(t - 1.2))
    g = [(V(.080 * x, .004, .985), V(.085, 0, 0), V(0, .110, 0), {'bassin': 1}),
         (V(.088 * x, .004, .88), V(.089, 0, 0), V(0, .109, 0), {'bassin': .5, cu: .5}),
         (V(.093 * x, -.002, .76), V(.082, 0, 0), V(0, .097, 0), cu),
         (V(.096 * x, -.006, .64), V(.069, 0, 0), V(0, .081, 0), cu),
         (V(.098 * x, -.012, .55), V(.060, 0, 0), V(0, .067, 0), mixe(cu, ja, .12)),
         (V(.098 * x, -.012, .50), V(.057, 0, 0), V(0, .066, 0), mixe(cu, ja, .5))]
    bas = [(V(.098 * x, -.008, .46), V(.053, 0, 0), V(0, .058, 0), mixe(cu, ja, .85)), (V(.099 * x, .004, .42), V(.052, 0, 0), V(0, .058, 0), ja)]
    g = [q for q in g if q[0].z > haut - .05] + (bas[:1] if haut < .5 else [])
    M.loft(M.lisse(g, 3), col, n=12, bouts=(True, False), pli=plis)
    cb, mt = (C['noir'], CUIR) if bottes else (u['guetres'], MAT)
    ev = .014 if bottes == 'fortes' else .003
    g = [(V(.098 * x, -.010, haut), V(.064 + ev, 0, 0), V(0, .073 + ev, 0), mixe(cu, ja, .15 if haut > .54 else .5 if haut > .48 else .9))]
    if haut > .54: g.append((V(.098 * x, -.010, .5), V(.068, 0, 0), V(0, .077, 0), mixe(cu, ja, .5)))
    g += [(V(.099 * x, -.002, .44), V(.056, 0, 0), V(0, .064, 0), mixe(cu, ja, .9)),
          (V(.101 * x, .012, .36), V(.057, 0, 0), V(0, .068, 0), ja),
          (V(.101 * x, .017, .28), V(.053, 0, 0), V(0, .064, 0), ja),
          (V(.1 * x, .014, .19), V(.043, 0, 0), V(0, .051, 0), ja),
          (V(.1 * x, .010, .115), V(.039, 0, 0), V(0, .048, 0), ja),
          (V(.1 * x, -.014, .062), V(.046, 0, 0), V(0, .084, 0), pi)]
    pb = (lambda k, t: .0022 * math.sin(k * 30 + t) * math.exp(-((k - .78) / .2) ** 2)) if bottes else (lambda k, t: .0016 * math.sin(k * 42 + 2 * math.sin(t)))
    M.loft(M.lisse(g, 2), cb, mat=mt, n=12, pli=pb)
    if M.detail == 0:
        if not bottes:   # boutons et couture extérieure
            for i in range(9):
                z = .47 - i * .045
                k = float(np.interp(z, [.115, .19, .28, .36, .44, .505], [.039, .043, .053, .057, .056, .064]))
                M.boule((.1 * x + (k + .003) * x, .004, z), .0052, C['laiton'], ja if z < .44 else mixe(cu, ja, .7), LAITON, 5, 3)
        elif bottes == 'souples':
            M.boule((.098 * x, -.078, haut - .03), (.011, .008, .016), u.get('gland', C['noir']), ja, n=6, m=4)
        if bottes:       # éperon
            M.tube([(.1 * x, .066, .1), (.1 * x, .1, .1), (.1 * x, .118, .096)], [.006, .005, .009], C['acier'], pi, ACIER, 5)
    an = []
    for y, l, h in ((.068, .026, .030), (.045, .038, .046), (-.02, .040, .048), (-.08, .046, .038), (-.13, .044, .027), (-.168, .024, .016)):
        an.append((V(.1 * x, y, h * .98 + .004), V(l, 0, 0), V(0, 0, h), pi))
    M.loft(an, hexa('#1b1512'), mat=CUIR, n=10, p=2.6)
    if M.detail == 0:    # semelle et talon
        M.loft([(V(.1 * x, y, .005), V(l, 0, 0), V(0, 0, .007), pi) for y, l in ((.072, .028), (.04, .042), (-.02, .043), (-.08, .05), (-.13, .048), (-.172, .025))], hexa('#3a2a1e'), mat=CUIR, n=8, p=5)


def bras(M, s, u):
    x = -1 if s == 'D' else 1
    b, a, m = 'bras' + s, 'avbras' + s, 'main' + s
    drap = u.get('redingote', u['habit'])
    plis = lambda k, t: .0042 * math.sin(k * 40 + 1.5 * math.sin(t * 1 + x)) * (.25 + math.exp(-((k - .62) / .14) ** 2) + .5 * math.exp(-((k - .2) / .1) ** 2))
    g = [(V(.120 * x, .006, 1.437), V(.01, 0, .026), V(0, .045, 0), {'torse': 1}),
         (V(.168 * x, .005, 1.425), V(.036, 0, .032), V(0, .063, 0), {'torse': .55, b: .45}),
         (V(.201 * x, .006, 1.372), V(.056, 0, .016), V(0, .067, 0), {'torse': .1, b: .9}),
         (V(.210 * x, .008, 1.28), V(.053, 0, 0), V(0, .061, 0), b),
         (V(.213 * x, .010, 1.19), V(.048, 0, 0), V(0, .053, 0), b),
         (V(.215 * x, .014, 1.13), V(.046, 0, 0), V(0, .051, 0), mixe(b, a, .5)),
         (V(.217 * x, .008, 1.07), V(.045, 0, 0), V(0, .051, 0), a),
         (V(.222 * x, .000, .98), V(.040, 0, 0), V(0, .046, 0), a),
         (V(.225 * x, -.006, .9), V(.035, 0, 0), V(0, .04, 0), a)]
    M.loft(M.lisse(g, 3), drap, n=12, pli=plis)
    par = u.get('redingote', u['parements'])
    M.loft([(V(.2222 * x, 0, .985), V(.0445, 0, 0), V(0, .051, 0), a), (V(.2235 * x, -.003, .94), V(.045, 0, 0), V(0, .052, 0), a),
            (V(.225 * x, -.006, .890), V(.043, 0, 0), V(0, .050, 0), a)], par, n=14, bouts=(True, True))
    if M.detail == 0 and not u.get('redingote'):
        bd = u.get('lis_par')
        if bd:
            M.loft([(V(.2221 * x, 0, .990), V(.0447, 0, 0), V(0, .0512, 0), a), (V(.2222 * x, 0, .983), V(.0455, 0, 0), V(0, .052, 0), a)], bd, n=14, bouts=(False, False))
        pt = u.get('pattes_par')
        if pt:           # patte de parement à trois boutons
            X = .2235 * x + .046 * x
            M.boite((X, -.002, .937), (.006, .040, .098), u.get('lis_patte', C['rouge']), a)
            M.boite((X + .0016 * x, -.002, .937), (.006, .033, .091), pt, a)
            for z in (.904, .937, .970):
                M.boule((X + .005 * x, -.002, z), .0058, C['laiton'], a, LAITON, 6, 3)
    g = u.get('gants')
    mc, mm = (g, CUIR) if g else (u.get('teint', C['peau']), PEAU)
    if g and u.get('crispins'):
        M.loft([(V(.222 * x, 0, 1.0), V(.062, 0, 0), V(0, .069, 0), a), (V(.224 * x, -.003, .93), V(.046, 0, 0), V(0, .052, 0), a), (V(.225 * x, -.006, .885), V(.034, 0, 0), V(0, .040, 0), a)], g, mat=CUIR, n=14)
    if M.detail:
        M.loft([(V(.225 * x, -.008, .9), V(.025, 0, 0), V(0, .031, 0), m), (V(.226 * x, -.011, .865), V(.023, 0, 0), V(0, .041, 0), m), (V(.225 * x, -.016, .83), V(.025, 0, 0), V(0, .043, 0), m),
                (V(.215 * x, -.018, .80), V(.027, 0, 0), V(0, .038, 0), m), (V(.2 * x, -.018, .792), V(.017, 0, .012), V(0, .032, 0), m)], mc, mat=mm, n=8)
    else:                # paume et quatre doigts refermés
        M.loft([(V(.225 * x, -.007, .9), V(.022, 0, 0), V(0, .029, 0), m), (V(.226 * x, -.009, .875), V(.021, 0, 0), V(0, .036, 0), m), (V(.226 * x, -.014, .845), V(.019, 0, 0), V(0, .041, 0), m), (V(.226 * x, -.015, .822), V(.015, 0, 0), V(0, .038, 0), m)], mc, mat=mm, n=10)
        for i, (y, r) in enumerate(((-.043, .0098), (-.0235, .0104), (-.004, .0100), (.0145, .0086))):
            M.tube([(.229 * x, y, .836), (.233 * x, y, .812), (.222 * x, y - .001, .789), (.203 * x, y - .002, .786), (.193 * x, y - .002, .797)], [r, r, r * .97, r * .9, r * .7], mc, m, mm, 6)
    if M.detail < 2:
        M.tube([(.217 * x, -.038, .878), (.203 * x, -.060, .850), (.193 * x, -.060, .822), (.190 * x, -.054, .806)], [.014, .0125, .0105, .007], mc, m, mm, 6)
    ep = u.get('epaulettes')
    if ep:
        sombre = melange(ep, (0, 0, 0), .38)
        met = LAITON if ep == C['or_'] else MAT
        M.loft([(V(.085 * x, .006, 1.468), V(0, .027, 0), V(0, 0, .007), 'torse'), (V(.16 * x, .006, 1.464), V(0, .034, 0), V(0, 0, .009), 'torse'),
                (V(.205 * x, .006, 1.455), V(0, .064, 0), V(0, 0, .015), {'torse': .5, b: .5})], ep, n=8, mat=met)
        w = {'torse': .4, b: .6}
        if M.detail < 2: M.boule((.198 * x, .006, 1.447), (.058, .078, .018), ep, w, met, 12, 5)
        if M.detail == 0:
            M.tube([(.205 * x + .052 * x * math.cos(t) , .006 + .076 * math.sin(t), 1.452) for t in (-1.9, -1.3, -.7, 0, .7, 1.3, 1.9)], .0105, ep, w, met, 6)
        N = 26
        M.nappe(lambda q, v: V(.2 * x + x * (.055 + .018 * v ** .6) * math.cos((q - .5) * 3.9), .006 + (.078 + .014 * v ** .6) * math.sin((q - .5) * 3.9), 1.450 - .082 * v), N, 2, lambda q, v: ep if int(q * N) % 2 else sombre, w, met)
    elif M.detail < 2 and not u.get('redingote'):
        R = Matrix.Rotation(.2 * x, 3, 'Y')
        if u.get('lis_pattes') and M.detail == 0: M.boite((.145 * x, .006, 1.4625), (.118, .051, .011), u['lis_pattes'], 'torse', rot=R)
        M.boite((.145 * x, .006, 1.465), (.111, .044, .012), u.get('pattes', u['habit']), 'torse', rot=R)
        if M.detail == 0: M.boule((.098 * x, .006, 1.480), .0058, C['laiton'], 'torse', LAITON, 6, 3)


def profil_fin(pr, n=5):
    r = []
    for i in range(len(pr) - 1):
        a, b, c, d = (pr[max(0, min(len(pr) - 1, i + k))] for k in (-1, 0, 1, 2))
        for j in range(n):
            t = j / n
            r.append(tuple(.5 * (2 * q + (s - p) * t + (2 * p - 5 * q + 4 * s - v) * t * t + (3 * q - p - 3 * s + v) * t ** 3) for p, q, s, v in zip(a, b, c, d)))
    return r + [pr[-1]]


TETE_F = profil_fin(TETE)
ANG = [0, .07, .15, .25, .36, .47, .60, .78, 1.02, 1.35, 1.85, 2.5]
ANG = [-a for a in reversed(ANG[1:])] + ANG + [math.pi]
NIV = [1.49, 1.512, 1.528, 1.541, 1.552, 1.560, 1.5655, 1.569, 1.5735, 1.581, 1.588, 1.596, 1.604, 1.613, 1.621, 1.628, 1.634, 1.640, 1.648, 1.658, 1.672, 1.70, 1.74, 1.765]


def visage(M, u):
    """Tête sculptée : arcades, orbites, nez, pommettes, lèvres, menton, mâchoire."""
    sf, w = surface(TETE_F), 'tete'
    g = lambda q, s: math.exp(-(q / s) ** 2)
    peau = u.get('teint', C['peau']); nez = u.get('nez', 1)
    ids = []
    for z in NIV:
        an = []
        for a in ANG:
            p, n = sf(z, AV + a); aa = abs(a)
            d = .0045 * g(z - 1.6495, .010) * g(aa - .33, .30) - .0105 * g(z - 1.632, .0105) * g(aa - .36, .17) + .0045 * g(z - 1.612, .013) * g(aa - .62, .22)
            d += -.004 * g(z - 1.582, .013) * g(aa - .72, .2) + .0055 * g(z - 1.557, .016) * g(aa - 1.12, .25)
            d += .0048 * g(z - 1.5735, .0038) * g(a, .17) + .0050 * g(z - 1.5625, .0042) * g(a, .15) - .0035 * g(z - 1.5685, .0022) * g(a, .22)
            d += .0085 * g(z - 1.541, .012) * g(a, .2) - .002 * g(z - 1.553, .004) * g(a, .2)
            h = float(np.interp(z, [1.578, 1.586, 1.592, 1.599, 1.607, 1.618, 1.632, 1.644, 1.656], [0, .006, .0185, .0235, .0205, .0165, .0125, .0085, .003])) * nez
            l = float(np.interp(z, [1.586, 1.596, 1.606, 1.63, 1.65], [.17, .155, .115, .085, .11]))
            d += .0035 * g(z - 1.594, .006) * g(aa - .17, .07)
            q = p + n * d + V(0, -1, 0) * h * g(a, l)
            c = peau
            c = melange(c, hexa('#6e5245'), (.24 if u.get('moustache') else .15) * (1 / (1 + math.exp((z - 1.585) / .005))) * (aa < 1.5) * (z > 1.522))
            c = melange(c, hexa('#b8604a'), .30 * g(z - 1.607, .016) * g(aa - .58, .25) + .25 * g(z - 1.6, .01) * g(a, .12))
            c = melange(c, hexa('#9c4f43'), .8 * g(z - 1.5685, .0062) * g(a, .19))
            c = melange(c, hexa('#5d3a2b'), .38 * g(z - 1.634, .011) * g(aa - .34, .16))
            an.append(M.add(q, c, PEAU, w if z > 1.52 else {'torse': .5, 'tete': .5}))
        ids.append(an)
    N = len(ANG)
    for r0, r1 in zip(ids, ids[1:]):
        for i in range(N): j = (i + 1) % N; M.f.append((r0[i], r0[j], r1[j], r1[i]))
    M.f.append(tuple(ids[-1]))
    for x in (-1, 1):
        p, n = sf(1.6315, AV + .355 * x, -.0062)
        M.boule(p, (.0125, .0075, .0062), hexa('#d9d0c5'), w, (0, .3), 8, 5)
        M.boule(p + n * .0062 + V(0, 0, .0004), (.0046, .0022, .0050), hexa(u.get('yeux', '#2b1c12')), w, (0, .2), 7, 3)
        M.tube([sf(1.6355 + .0035 * math.sin(math.pi * k), AV + x * (.20 + .32 * k), .0006)[0] for k in (0, .25, .5, .75, 1)], [.002, .0032, .0034, .003, .002], melange(peau, hexa('#4a2c20'), .55), w, PEAU, 5)
        M.tube([sf(1.6462 + .0045 * math.sin(math.pi * k * .8), AV + x * (.15 + .42 * k), .0062 - .004 * k)[0] for k in (0, .3, .65, 1)], [.0032, .0046, .0040, .0016], u.get('poil', C['cheveux']), w, n=5)
        # pavillon de l'oreille
        o = V(.0765 * x, .008, 1.614)
        M.loft([(o + V(-.004 * x, 0, -.028), V(.004, 0, 0), V(0, .007, 0), w), (o + V(.002 * x, .002, -.016), V(.006, 0, 0), V(0, .012, 0), w), (o + V(.006 * x, .005, .006), V(.006, 0, 0), V(0, .017, 0), w), (o + V(.005 * x, .006, .022), V(.005, 0, 0), V(0, .014, 0), w), (o + V(0, .004, .031), V(.003, 0, 0), V(0, .007, 0), w)], melange(peau, hexa('#b8604a'), .25), mat=PEAU, n=8)


def tete(M, u):
    sf = surface(TETE)
    h, w, peau = u.get('poil', C['cheveux']), 'tete', u.get('teint', C['peau'])
    clair = melange(h, hexa('#8a6a4a'), .09)
    if M.detail == 0: visage(M, u)
    else: M.vert([(*q, 'tete') if q[0] > 1.52 else (*q, {'torse': .5, 'tete': .5}) for q in TETE], peau, mat=PEAU, n=14)
    N = 26 if M.detail == 0 else 12
    M.nappe(lambda a, b: sf(1.548 + b * .2, AV + .98 + a * (TAU - 1.96), .007 + (.003 * math.sin(a * 61) if M.detail == 0 else 0))[0] + V(0, .006 * (1 - b) ** 2, 0), N, 4, lambda a, b: clair if int(a * N) % 3 == 0 else h, w)
    if M.detail == 2: return
    if M.detail == 1:
        y = -.096
        M.loft([(V(0, y + .004, 1.643), V(.008, 0, 0), V(0, .006, 0), w), (V(0, y - .018, 1.598), V(.016, 0, 0), V(0, .014, 0), w), (V(0, y, 1.588), V(.012, 0, 0), V(0, .008, 0), w)], melange(peau, hexa('#b8604a'), .2), mat=PEAU, n=6)
        for x in (-1, 1):
            M.boule((.076 * x, .006, 1.615), (.009, .019, .03), peau, w, PEAU, 6, 4)
            M.boule(sf(1.633, AV + .36 * x, .0)[0], (.012, .004, .006), hexa('#3a2419'), w, PEAU, 5, 3)
    if u.get('moustache'):
        for x in (-1, 1):
            M.tube([sf(1.5805 - .012 * k ** 1.5, AV + x * (.01 + .5 * k), .0095 - .002 * k)[0] for k in (0, .3, .6, .85, 1.1)], [.0062, .0088, .0076, .0050, .0015], h, w, n=6)
    for x in (-1, 1):
        fin = 1.553 if u.get('moustache') else 1.585
        M.nappe(lambda a, b: sf(fin + b * (1.66 - fin), AV + x * (.94 + a * .34 - .1 * (1 - b)), .0055)[0], 3, 4, h, w)


def jugulaire(M, coul, z0=1.69):
    if M.detail: return
    sf = surface(TETE)
    pts = [sf(z0, AV - 1.25, .012)[0], sf(1.6, AV - 1.0, .008)[0], sf(1.545, AV - .72, .006)[0], V(0, -.066, 1.512),
           sf(1.545, AV + .72, .006)[0], sf(1.6, AV + 1.0, .008)[0], sf(z0, AV + 1.25, .012)[0]]
    M.tube(pts, .0075, coul, 'tete', LAITON, 5, .5)
    for a, b in zip(pts, pts[1:]):       # écailles
        for k in (.25, .75): M.boule(a.lerp(b, k), (.010, .0075, .0085), coul, 'tete', LAITON, 6, 3)


def plumet(M, p, h, coul, bout=None, r=.02):
    p = V(*p)
    M.tube([p - V(0, 0, .02), p + V(0, 0, .02)], [.007, .009], C['laiton'], 'tete', LAITON, 6)
    pr = [(0, .45), (.1, .8), (.25, 1.0), (.45, 1.12), (.62, 1.2), (.64, 1.2), (.78, 1.18), (.9, .95), (.97, .6), (1, .2)]
    if M.detail: pr = pr[::2] + pr[-1:]
    d = len(M.v)
    M.loft([(p + V(0, -.012 * t * t * 0, h * t), V(r * k, 0, 0), V(0, r * k, 0), 'tete', bout if bout and t > .63 else coul) for t, k in pr], coul, n=12 if M.detail == 0 else 8, net=True, bruit=.0035 if M.detail == 0 else .0015)
    for i in range(d, len(M.v)): M.c[i] = melange(M.c[i], (0, 0, 0), .22 * M.rng.random())


def coiffure(M, u):
    t, w = u['coiffe'], 'tete'
    noir = C['noir']
    if t == 'shako':
        pr = [(1.672, .088, .106, .002), (1.70, .0885, .107, .002), (1.86, .106, .123, .006)]
        corps = u.get('shako', noir)
        M.vert(pr[:2] + [(1.78, .0965, .1145, .004)] + pr[2:] + [(1.868, .104, .121, .006), (1.860, .092, .109, .006), (1.856, .03, .04, .006)], corps, w, n=24)
        sf = surface(pr)
        M.vert([(1.668, .0905, .1085, .002), (1.692, .091, .109, .002)], noir, w, CUIR, 18, bouts=(False, False))
        M.vert([(1.838, .1055, .1225, .0055), (1.867, .1085, .1255, .006)], u.get('galon', noir), w, CUIR, 18, bouts=(False, False))
        if M.detail == 0:       # chevrons de cuir des côtés
            for c in (-1, 1): M.ruban([(sf(z, AV + c * t, .003)[0], sf(z, AV + c * t)[1]) for z, t in ((1.69, 1.25), (1.765, 1.5), (1.84, 1.75))] , .014, hexa('#0e0e10'), w)
            for c in (-1, 1): M.ruban([(sf(z, AV + c * t, .003)[0], sf(z, AV + c * t)[1]) for z, t in ((1.69, 2.25), (1.765, 2.0), (1.84, 1.75))] , .014, hexa('#0e0e10'), w)
        # visière
        def vis(a, b):
            an = AV + (a - .5) * 2.1
            p, _ = sf(1.676, an, .002 + b * .05 * math.cos((a - .5) * 2.1) ** .6)
            return p + V(0, 0, -.022 * b * b)
        M.nappe(vis, 14, 4, noir, w, (0, .32))
        if M.detail == 0: M.tube([vis(i / 12, 1) for i in range(13)], .0028, noir, w, CUIR, 4)
        if M.detail < 2:
            # plaque losange en laiton et cocarde
            def pl(a, b):
                k = 1 - abs(2 * b - 1)
                return sf(1.715 + .1 * b, AV + (a - .5) * .62 * (k + .04), .006)[0]
            M.nappe(pl, 2, 4, u.get('plaque', C['laiton']), w, LAITON)
            if M.detail == 0:       # aigle en relief
                lt = u.get('plaque', C['laiton']); q = lambda z, t, e=.0095: sf(z, AV + t, e)[0]
                M.loft([(q(1.742, 0), V(.005, 0, 0), V(0, .003, 0)), (q(1.765, 0), V(.011, 0, 0), V(0, .004, 0)), (q(1.785, 0), V(.006, 0, 0), V(0, .003, 0)), (q(1.795, .02), V(.005, 0, 0), V(0, .003, 0))], lt, w, LAITON, 6)
                for c in (-1, 1): M.tube([q(1.772, .05 * c), q(1.782, .14 * c), q(1.765, .2 * c)], [.007, .006, .002], lt, w, LAITON, 5)
            p, n = sf(1.835, AV, .006)
            q = n.to_track_quat('Z', 'Y').to_matrix()
            for r, c, e in ((.02, u['cocarde'][0], 0), (.0135, u['cocarde'][1], .002), (.007, u['cocarde'][2], .004)):
                M.boule(p + n * e, (r, r, .004), c, w, n=8, m=3, rot=q)
        # cordon raquette
        if u.get('cordon') and M.detail < 2:
            cd = u['cordon']
            if M.detail:
                for dz in (0, .018): M.tube([sf(1.84 - dz - .055 * (1 - ((i - 4) / 4) ** 2), AV + (i - 4) * .4, .007)[0] for i in range(9)], .0055, cd, w, n=5)
            else:                   # cordon natté à deux brins, devant et derrière
                for c in (0, math.pi):
                    for ph in (0, math.pi):
                        M.tube([sf(1.838 - (.062 if c == 0 else .03) * (1 - ((i - 14) / 14) ** 2) + .0055 * math.sin(i * 1.55 + ph), AV + c + (i - 14) * .112, .007 + .0025 * math.cos(i * 1.55 + ph))[0] for i in range(29)], .0046, cd, w, n=4)
            p = sf(1.83, math.pi, .01)[0]
            M.tube([p, p + V(-.012, 0, -.07), p + V(-.014, 0, -.10)], [.005, .005, .005], cd, w, n=5)
            for k in (0, 1):        # raquettes et glands
                o = p + V(-.014, -.018 + .036 * k, -.085 - .03 * k)
                M.boule(o, (.005, .017, .021), cd, w, n=9, m=4)
                if M.detail == 0: M.loft([(o + V(0, 0, -.02), V(.006, 0, 0), V(0, .006, 0)), (o + V(0, 0, -.028), V(.009, 0, 0), V(0, .009, 0)), (o + V(0, 0, -.062), V(.011, 0, 0), V(0, .011, 0))], cd, w, n=7)
        if u.get('pompon'):
            M.boule((0, -.110, 1.890), (.023, .020, .025), u['pompon'], w, n=12, m=7, bruit=.0015 if M.detail == 0 else 0)
        if u.get('plumet'):
            plumet(M, (0, -.108, 1.89), .2, *u['plumet'])
        jugulaire(M, C['laiton'])
    elif t == 'ourson':
        pr = [(1.650, .094, .112, .004), (1.69, .108, .126, .002), (1.76, .123, .141, 0), (1.85, .132, .146, .0), (1.93, .125, .136, .004), (1.985, .102, .112, .01), (2.012, .05, .06, .012)]
        sf = surface(pr)
        d = len(M.v)
        M.vert(profil_fin(pr, 3) if M.detail == 0 else pr, C['ours'], w, n=30 if M.detail == 0 else 18, bruit=.0075 if M.detail == 0 else .006)
        for i in range(d, len(M.v)): M.c[i] = melange(C['ours'], hexa('#4a382c'), .55 * M.rng.random() ** 2)
        if M.detail < 2:
            pq = lambda a, b: sf(1.685 + .135 * b, AV + (a - .5) * (1.0 - .45 * b * b), .011)[0]
            M.nappe(pq, 6, 5, C['laiton'], w, LAITON)
            if M.detail == 0:
                q = lambda z, t: sf(z, AV + t, .015)[0]
                M.loft([(q(1.70, 0), V(.006, 0, 0), V(0, .003, 0)), (q(1.735, 0), V(.016, 0, 0), V(0, .005, 0)), (q(1.765, 0), V(.008, 0, 0), V(0, .004, 0)), (q(1.78, .02), V(.006, 0, 0), V(0, .003, 0))], C['laiton'], w, LAITON, 7)
                for c in (-1, 1): M.tube([q(1.745, .07 * c), q(1.765, .2 * c), q(1.735, .28 * c)], [.01, .008, .003], C['laiton'], w, LAITON, 5)
                for c in (-1, 1): M.tube([sf(1.655, AV + c * 1.2, .012)[0], sf(1.60, AV + c * 1.0, .0)[0] * 1.0], .006, C['laiton'], w, LAITON, 4) if False else None
            M.tube([sf(1.945 - .115 * (i / 12) ** 1.3, AV - 1.5 + i * .27, .012)[0] for i in range(13)], .0075, C['blanc'], w, n=6)
            p = sf(1.86, AV - 1.5, .015)[0]
            for k in (0, 1): M.boule(p + V(-.004, .02 - .035 * k, -.03 * k), (.006, .017, .022), C['blanc'], w, n=8, m=4)
            M.nappe(lambda a, b: sf(1.90 + .08 * b, -AV + (a - .5) * .9, .013)[0], 5, 4, lambda a, b: C['jaune'] if M.detail == 0 and .35 < a < .65 and .25 < b < .75 else C['rouge'], w)
        plumet(M, (.122, -.03, 1.85), .26, C['rouge'], r=.024)
        jugulaire(M, C['laiton'], 1.655)
    elif t == 'casque_cuir':   # cuirassier français
        pr = [(1.655, .088, .108, .004), (1.70, .089, .108, .004), (1.75, .082, .1, .004), (1.79, .062, .078, .004), (1.812, .025, .035, .004)]
        M.vert(profil_fin(pr, 2) if M.detail == 0 else pr, C['acier'], w, ACIER, 20)
        sf = surface(pr)
        d = len(M.v)
        M.vert([(1.652, .092, .112, .004), (1.668, .099, .119, .004), (1.69, .100, .120, .004), (1.708, .092, .111, .004)], C['ours'], w, n=24, bruit=.004)
        for i in range(d, len(M.v)): M.c[i] = melange(C['ours'], hexa('#4a382c'), .45 * M.rng.random())
        # cimier de laiton en lame, masque et houppette
        bas = [(-.108, 1.735), (-.085, 1.775), (-.04, 1.805), (.01, 1.812), (.055, 1.80), (.09, 1.765), (.108, 1.72)]
        cim = [(-.132, 1.80), (-.112, 1.862), (-.055, 1.890), (.0, 1.888), (.05, 1.866), (.095, 1.82), (.120, 1.745)]
        M.loft(M.lisse([(V(0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2), V(.014, 0, 0), V(0, (q[0] - p[0]) / 2, (q[1] - p[1]) / 2)) for p, q in zip(bas, cim)], 2), C['laiton'], w, LAITON, 8)
        if M.detail == 0:
            for i in range(1, 6): p = V(0, *bas[i]).lerp(V(0, *cim[i]), .55); [M.boule(p + V(.013 * c, 0, 0), (.005, .011, .016), C['laiton'], w, LAITON, 7, 4) for c in (-1, 1)]
        crin = [(0, -.125, 1.835), (0, -.07, 1.905), (0, .0, 1.915), (0, .07, 1.89), (0, .125, 1.82), (0, .158, 1.71), (0, .172, 1.58), (0, .178, 1.46), (0, .175, 1.35)]
        d = len(M.v)
        M.tube(crin, [.010, .015, .018, .021, .026, .034, .040, .038, .010], C['noir'], [w] * 7 + [{w: .5, 'torse': .5}] * 2, n=14 if M.detail == 0 else 8, plat=.75)
        for i in range(d, len(M.v)): M.c[i] = melange(C['noir'], hexa('#4b4038'), .5 * M.rng.random())
        if M.detail == 0:   # mèches
            for i in range(12):
                x = (i - 5.5) * .0062; y = .195 - 90 * x * x * .25; L = 1.36 + .05 * M.rng.random()
                M.tube([(x * .6, .128, 1.82), (x, y - .02, 1.70), (x * 1.15, y, 1.56), (x * 1.1, y - .006, 1.44), (x, y - .01, L)], [.006, .007, .007, .006, .001], hexa('#26201c') if i % 2 else C['noir'], [w, w, w, {w: .5, 'torse': .5}, {w: .5, 'torse': .5}], n=4)
        vis = lambda a, b: sf(1.666, AV + (a - .5) * 2.0, .012 + b * .047 * max(.05, math.cos((a - .5) * 2)) ** .6)[0] + V(0, 0, -.022 * b * b)
        M.nappe(vis, 12, 3, noir, w, (0, .3))
        if M.detail == 0: M.tube([vis(i / 12, 1) for i in range(13)], .0034, C['laiton'], w, LAITON, 4)
        plumet(M, (.104, -.02, 1.73), .22, C['rouge'])
        jugulaire(M, C['laiton'])
    elif t == 'casque_aut':    # casque autrichien à chenille
        pr = [(1.655, .089, .109, .004), (1.72, .088, .107, .004), (1.77, .078, .095, .004), (1.805, .045, .06, .004)]
        M.vert(pr, noir, w, CUIR, 16)
        sf = surface(pr)
        if M.detail < 2:
            M.nappe(lambda a, b: sf(1.69 + .085 * b, AV + (a - .5) * .95 * (1 - .75 * b * b), .006)[0], 6, 5, C['laiton'], w, LAITON)
            if M.detail == 0: M.ruban([(sf(1.664, AV + i * TAU / 20, .004)[0], sf(1.664, AV + i * TAU / 20)[1]) for i in range(21)], .014, C['laiton'], w, LAITON)
        M.nappe(lambda a, b: V(0, -.118 + .235 * a, (1.69 + .01 * a) + b * (.155 - .09 * (2 * a - .85) ** 2)), 10, 3, noir, w, CUIR)
        ch = [(0, -.125, 1.80), (0, -.1, 1.855), (0, -.04, 1.88), (0, .03, 1.87), (0, .085, 1.82), (0, .115, 1.745)]
        M.tube(ch, [.018, .027, .031, .031, .027, .016], u.get('chenille', C['noir']), w, n=8)
        if M.detail < 2:
            M.tube([(0, y - .006 * (y < 0), z + .012) for _, y, z in ch], [.012, .02, .0225, .0225, .02, .008], C['jaune'], w, n=6)
        M.nappe(lambda a, b: sf(1.668, AV + (a - .5) * 2.0, .002 + b * .05 * max(.05, math.cos((a - .5) * 2)) ** .6)[0] + V(0, 0, -.016 * b), 8, 2, noir, w, CUIR)
        jugulaire(M, C['laiton'])
    elif t == 'colback':
        M.vert([(1.655, .094, .112, .004), (1.72, .108, .125, .002), (1.83, .118, .135, .004), (1.86, .1, .118, .004)], C['ours'], w, n=16, bruit=.005)
        M.tube([(-.07, 0, 1.865), (-.115, .01, 1.85), (-.14, .01, 1.77), (-.142, .01, 1.72)], [.05, .035, .025, .012], u['flamme'], w, n=6, plat=.5)
        plumet(M, (0, -.115, 1.84), .22, *u['plumet'])
    elif t in ('bicorne', 'bicorne_bataille'):
        # Napoléon le portait « en bataille » : cornes sur les épaules
        en_b = t == 'bicorne_bataille'
        R = Matrix.Identity(3) if en_b else Matrix.Rotation(math.pi / 2, 3, 'Z')
        M.vert([(1.66, .086, .104, .004), (1.74, .084, .1, .004), (1.79, .06, .075, .004)], noir, w, n=14)
        for cote in (-1, 1):
            haut = .125 if cote > 0 else .1
            def aile(a, b):
                x = (a - .5) * 2
                e = .255 * x
                y = cote * (.112 * (1 - abs(x) ** 2.2) + .006) * (1 - .25 * b)
                z = 1.672 + .012 * abs(x) ** 2 - .012 * abs(x) ** 4 + b * (haut * (1 - abs(x) ** 2.4) + .03)
                return R @ V(e, y, z) + V(0, .004, 0)
            M.nappe(aile, 14, 4, noir, w, (0, .7))
            if u.get('galon_or') and M.detail < 2:
                M.tube([aile(i / 12, 1) for i in range(13)], .006, C['or_'], w, LAITON, 5)
        if M.detail < 2:
            p = R @ V(.05, -.098, 1.73)
            q = (R @ V(0, -1, .1)).to_track_quat('Z', 'Y').to_matrix()
            for r, c, e in ((.026, C['rouge'], 0), (.018, C['blanc'], .003), (.01, C['bleu'], .006)):
                M.boule(p + (R @ V(0, -1, 0)) * e, (r, r, .005), c, w, n=10, m=3, rot=q)


def habit(M, u):
    sf = surface(TORSE)
    tw = lambda z: mixe('bassin', 'torse', (z - 1.0) / .12)
    veste, drap = u.get('veste', C['blanc']), u['habit']
    lis = u.get('liseres')
    prof = [(*q, tw(q[0]), u['culotte'] if q[0] < 1 else drap) for q in TORSE]
    M.vert(prof, drap, n=18, net=True)
    if u.get('redingote'):
        # longue redingote grise ouverte sur l'habit de chasseur
        M.nappe(lambda a, b: sf(1.42 - .36 * b, AV + .3 + a * (TAU - .6), .018 + .003 * math.sin(a * 40) * b)[0], 24, 5, u['redingote'], lambda a, b: tw(1.42 - .36 * b))
        def pan(a, b):
            an = AV + .32 + a * (TAU - .64)
            z = 1.07 - .62 * b
            p, n = sf(max(z, .9), an, .02 + .085 * b + .012 * b * math.sin(a * 34))
            return V(p.x, p.y, z)
        M.nappe(pan, 30, 6, u['redingote'], lambda a, b: mixe('bassin', 'cuisseG' if a < .5 else 'cuisseD', .6 * b * min(1, abs(a - .5) * 3)))
        for x in (-1, 1):
            M.nappe(lambda a, b: sf(1.43 - .2 * b, AV + x * (.28 + a * .32 * (1 - b * .6)), .026)[0], 2, 4, u['redingote'], 'torse')
            if M.detail == 0:
                for i in range(4): M.boule(sf(1.27 - i * .06, AV + x * .46, .024)[0], .0085, melange(u['redingote'], (0, 0, 0), .3), 'torse', n=8, m=3)
        M.vert([(1.43, .1, .092, .01), (1.475, .086, .082, .012)], u['redingote'], 'torse', n=16, bouts=(False, False))
        if M.detail == 0: M.boule(sf(1.33, AV + .22, .012)[0], (.014, .005, .014), C['acier'], 'torse', ACIER, 8, 3)
    # veste (gilet) blanche visible sous l'habit
    if not (u.get('brandebourgs') or u.get('cuirasse')):
        ve = lambda a, b: sf(.958 + .187 * b - (.014 * (1 - abs(2 * a - 1)) if b == 0 else 0), AV + (a - .5) * (1.45 - .75 * b), .006)[0]
        M.nappe(ve, 8, 4, veste, lambda a, b: tw(.945 + .2 * b))
        if M.detail == 0:
            om = melange(veste, (0, 0, 0), .35)
            lisere(M, [ve(i / 8, 0) + V(0, -.001, 0) for i in range(9)], om, 'bassin', .0022)
            for i in range(4): M.boule(ve(.5, .12 + i * .25) + V(0, -.002, 0), .0055, C['laiton'], tw(.99 + i * .05), LAITON, 6, 3)
            for x in (-1, 1): lisere(M, [ve(.5 + x * .16, .22), ve(.5 + x * .36, .2)], om, 'bassin', .0026)
    if M.detail == 0 and not u.get('redingote'):   # pont de la culotte
        om = melange(u['culotte'], (0, 0, 0), .3)
        for x in (-1, 1): lisere(M, [V(.052 * x, -.110, .945), V(.05 * x, -.113, .90), V(.03 * x, -.108, .865)], om, 'bassin', .0018)
    cu = u.get('cuirasse')
    if cu:
        mt = ACIER if cu == C['acier'] else (.55, .33)
        cz = [(1.015, .176, .141, -.006), (1.05, .170, .139, -.008), (1.10, .172, .145, -.012), (1.20, .191, .167, -.019), (1.30, .199, .166, -.014), (1.37, .187, .142, -.004), (1.41, .160, .116, .002), (1.43, .125, .095, .004)]
        cz = profil_fin(cz, 2) if M.detail == 0 else cz[1:]
        cs = surface(cz)
        if u.get('plastron'):   # plastron seul, sangles croisées dans le dos
            M.nappe(lambda a, b: cs(1.02 + .40 * b, AV + (a - .5) * 2.9, .002)[0], 16, 9, cu, 'torse', mt)
            for x in (-1, 1): M.ruban([(cs(1.40, AV + x * .8, .006)[0], V(0, -1, .3)), (V(.12 * x, .0, 1.466), V(0, 0, 1)), (cs(1.36, -AV - x * .6, .0)[0], V(0, 1, .3)), (cs(1.06, -AV + x * .9, .0)[0], V(0, 1, 0))], .036, C['blanc'], 'torse')
            M.ruban([(cs(1.05, AV + t, .006)[0], cs(1.05, AV + t)[1]) for t in [1.4 + i * (TAU - 2.8) / 10 for i in range(11)]], .04, C['blanc'], 'torse')
        else: M.vert([(*q, 'torse') for q in cz], cu, mat=mt, n=24, bouts=(False, False))
        M.vert([(1.006, .181, .146, -.006), (1.022, .178, .143, -.006)], C['rouge'], 'torse', n=20, bouts=(False, False))
        if M.detail < 2:
            M.tube([cs(1.03, AV, .004)[0], cs(1.12, AV, .006)[0], cs(1.22, AV, .007)[0], cs(1.32, AV, .005)[0], cs(1.40, AV, .003)[0]], [.003, .0055, .006, .005, .002], cu, 'torse', mt, 6)
        if not u.get('plastron'):
            for x in (-1, 1):   # épaulières à écailles de laiton
                ch = [V(.118 * x, -.092, 1.385), V(.128 * x, -.055, 1.445), V(.130 * x, .0, 1.476), V(.128 * x, .05, 1.455), V(.118 * x, .098, 1.40)]
                nr = [V(0, -1, .3), V(0, -.6, .8), V(0, 0, 1), V(0, .6, .8), V(0, 1, .3)]
                M.ruban(list(zip(ch, nr)), .034, C['laiton'], 'torse', LAITON)
                if M.detail == 0:
                    for i in range(13):
                        k = i / 12 * 3.999; j = int(k); p = ch[j].lerp(ch[j + 1], k - j); n = nr[j].lerp(nr[j + 1], k - j).normalized()
                        M.boule(p + n * .002, (.017, .0125, .005), C['laiton'], 'torse', LAITON, 8, 3, n.to_track_quat('Z', 'X').to_matrix() @ Matrix.Rotation(math.pi / 2, 3, 'Z'))
            if M.detail == 0:     # rivets de cuivre du bord
                riv = [(1.035, t) for t in (-1.35, -1.0, -.65, -.3, .3, .65, 1.0, 1.35)] + [(z, t * s) for s in (-1, 1) for z, t in ((1.10, 1.48), (1.17, 1.48), (1.24, 1.48), (1.31, 1.42), (1.365, 1.2), (1.395, .9), (1.41, .55))]
                for z, t in riv:
                    for dos in (1, -1): M.boule(cs(z, dos * (AV + t), .002)[0], .0062, C['laiton'], 'torse', LAITON, 6, 3)
                M.ruban([(cs(1.065, AV + t, .004)[0], cs(1.065, AV + t)[1]) for t in [(i - 5) * .28 for i in range(11)]], .026, C['cuir'], 'torse')
                M.boite(cs(1.065, AV, .009)[0], (.036, .008, .034), C['laiton'], 'torse', LAITON)
    elif u.get('brandebourgs'):
        br = u['brandebourgs']
        if M.detail == 2:
            for i in range(4): M.tube([sf(1.408 - i * .08, AV + t, .005)[0] for t in (-.85, 0, .85)], .0065, br, 'torse', n=4)
        else:
            n = 13 if M.detail == 0 else 7
            for i in range(n):
                z = 1.408 - i * .29 / (n - 1) * 1.0; l = .92 - .38 * (i / (n - 1))
                M.tube([sf(z + .006 * (abs(t) / l), AV + t, .005)[0] for t in (-l, -l * .5, 0, l * .5, l)], .0052 if M.detail == 0 else .0075, br, tw(z), n=4)
                if M.detail == 0:
                    for t in (-l, 0, l): M.boule(sf(z + .006 * abs(t) / l, AV + t, .008)[0], .0078, C['laiton'] if br == C['jaune'] else C['acier'], tw(z), LAITON, 6, 3)
    elif u.get('revers'):
        for x in (-1, 1):
            def rv(a, b):
                z = 1.418 - .30 * b
                larg = .56 * math.sin(math.pi * min(1, .32 + b * .60)) ** .6 * (1 + .10 * math.exp(-((b - .06) / .08) ** 2))
                return sf(z, AV + x * (.012 + .05 * max(0, b - .8) * 5 + a * larg), .0085 + .002 * a)[0]
            M.nappe(rv, 5, 9, u['revers'], lambda a, b: tw(1.418 - .30 * b))
            if M.detail == 0:
                lr = u.get('lis_revers', lis)
                if lr: M.tube([rv(0, 0)] + [rv(1, b / 9) for b in range(10)] + [rv(.5, 1), rv(0, 1)], .0036, lr, 'torse', n=4)
                for i in range(7):
                    b = .05 + i * .145
                    M.boule(rv(.80, b) + V(0, -.003, 0), .0064, C['laiton'], 'torse', LAITON, 6, 3)
    elif M.detail == 0:
        om = melange(drap, (0, 0, 0), .3)
        lisere(M, [sf(1.43 - i * .05, AV + .10, .0025)[0] for i in range(8)], om, 'torse', .0024)
        for i in range(9): M.boule(sf(1.415 - i * .042, AV, .004)[0], .0066, C['laiton'], tw(1.415 - i * .042), LAITON, 6, 3)
    # basques et retroussis
    lb = u.get('basques', .4)
    if lb and not u.get('redingote'):
        ret = u.get('retroussis', C['rouge'])
        for x in (-1, 1):
            s = 'D' if x < 0 else 'G'
            def bq(a, b):
                # a : 0 = milieu du dos, 1 = bord avant sur la hanche
                ouv = 1.95 - 1.25 * b ** .8
                an = math.pi / 2 - x * (.03 + a * ouv)
                p, n = sf(max(1.06 - lb * b, .9), an, .012 + .055 * b + (.006 * b * math.sin(a * 15) if M.detail == 0 else 0))
                return V(p.x, p.y, 1.06 - lb * b)
            wq = lambda a, b: mixe('bassin', 'cuisse' + s, .55 * b)
            bord = lambda b: 1 - .34 * min(1, max(0, b - .05) * 1.15)       # retroussis en pointe, large en bas
            M.nappe(bq, 15, 8, drap, wq)
            def rt(f0, f1):
                def g(a, b):
                    q = bq(f0(b) * (1 - a) + f1(b) * a, b); return q + V(q.x, q.y, 0).normalized() * (.0065 if M.detail == 0 else .012)
                return g
            av, ar = rt(bord, lambda b: 1.0), rt(lambda b: .0, lambda b: .30 * b)
            for g in (av, ar): M.nappe(lambda a, b: g(a, .1 + .9 * b), 4, 8, ret, lambda a, b: wq(a, .1 + .9 * b))
            if M.detail == 0:
                lr = u.get('lis_ret', lis)
                if lr:
                    for g, a in ((av, 0), (ar, 1)): M.tube([g(a, b) for b in (.1, .3, .5, .7, .85, 1)], .0034, lr, wq(0, .6), n=4)
                gr = u.get('grenades')
                if gr:
                    for a in (.90, .10): p = bq(a, .88); M.boule(p + V(p.x, p.y, 0).normalized() * .004, (.011, .011, .015), gr, wq(0, .88), n=7, m=4)
                p = bq(.18, .03); M.boule(p + V(0, .005, 0), .0075, C['laiton'], 'bassin', LAITON, 6, 3)
                lp = u.get('lis_poche', lis)
                if lp: M.tube([bq(.50, .12) + V(.004 * x, .003, 0), bq(.46, .30) + V(.004 * x, .003, 0), bq(.50, .48) + V(.004 * x, .003, 0), bq(.56, .46) + V(.005 * x, .002, 0), bq(.55, .30) + V(.005 * x, .002, 0), bq(.57, .12) + V(.005 * x, .002, 0)], .0030, lp, wq(0, .3), n=4)
    # collet et col noir
    M.vert([(1.435, .088, .082, .008), (1.462, .075, .077, .008), (1.512, .069, .076, .004)], u['collet'], 'torse', n=16, bouts=(False, False))
    if M.detail == 0:
        lc = u.get('lis_col', lis)
        if lc:
            sc = surface([(1.435, .088, .082, .008), (1.462, .075, .077, .008), (1.512, .069, .076, .004)])
            M.tube([sc(1.512 if 0 < i < 16 else 1.465, AV + .16 + i * (TAU - .32) / 16, .001)[0] for i in range(17)], .0032, lc, 'torse', n=4)
        pc = u.get('patte_col')
        if pc:
            sc = surface([(1.435, .088, .082, .008), (1.462, .075, .077, .008), (1.512, .069, .076, .004)])
            for x in (-1, 1): M.nappe(lambda a, b: sc(1.468 + .036 * b, AV + x * (.16 + .5 * a), .003)[0], 3, 1, pc, 'torse')
    M.vert([(1.49, .060, .066, .003), (1.525, .057, .066, -.002)], C['noir'], 'torse', n=14, bouts=(False, False))


def buffleteries(M, u):
    sf = surface(TORSE)
    tw = lambda z: mixe('bassin', 'torse', (z - 1.0) / .12)
    bl = u.get('buffle', hexa('#eee8d8'))
    def bande(S, off, larg=.056):
        """Baudrier continu : hanche, poitrine, dessus de l'épaule S (+1 gauche), dos, hanche."""
        pts, ws = [], []
        def suit(z, a): p, n = sf(z, a, off); pts.append((p, n)); ws.append(tw(z))
        N = 9
        for i in range(N): k = i / (N - 1); suit(.97 + .425 * k, AV - S * 1.35 + S * 2.15 * k)
        for p, n in ((V(.115 * S, -.045, 1.452), V(0, -.5, 1)), (V(.113 * S, .006, 1.470), V(0, 0, 1)), (V(.115 * S, .062, 1.452), V(0, .5, 1))): pts.append((p + n.normalized() * (off - .012), n)); ws.append('torse')
        for i in range(N): k = 1 - .82 * i / (N - 1); suit(.97 + .425 * k, -(AV - S * 1.35 + S * 2.15 * k))
        M.ruban(pts, larg, bl, ws)
        if M.detail == 0:       # tranche du cuir
            om = melange(bl, hexa('#8d8068'), .55)
            for c in (-1, 1):
                q = []
                for i, (p, n) in enumerate(pts):
                    t = pts[min(i + 1, len(pts) - 1)][0] - pts[max(0, i - 1)][0]
                    q.append(p + t.cross(Vector(n)).normalized() * larg / 2 * c - Vector(n).normalized() * .001)
                M.tube(q, .0024, om, ws, CUIR, 3)
    e = .017
    if 'giberne' in u['equip']:
        bande(1, e)
        R = Matrix.Rotation(-.55, 3, 'Z')
        M.boite((-.14, .140, .925), (.205, .070, .135), C['noir'], 'bassin', CUIR, R)
        if M.detail < 2:
            M.boite(V(-.14, .140, .935) + R @ V(0, .012, .004), (.215, .066, .135), hexa('#221d1a'), 'bassin', CUIR, R, .2)
            M.boule(V(-.14, .140, .93) + R @ V(0, .047, 0), (.026, .005, .026), C['laiton'], 'bassin', LAITON, 10, 3)
    if 'sabre' in u['equip'] or 'fourreau' in u['equip']:
        bande(-1, e + .005)
    if 'fourreau' in u['equip']:
        M.tube([(.19, .05, .95), (.2, .12, .75), (.2, .17, .58)], [.016, .013, .008], C['noir'], 'bassin', CUIR, 5)
        if M.detail == 0: M.boule((.2, .172, .575), .011, C['laiton'], 'bassin', LAITON, 6, 4)
    if 'sabre' in u['equip']:
        M.tube([(.19, .03, .97), (.215, .12, .76), (.215, .22, .56), (.21, .28, .46)], [.02, .018, .015, .01], C['noir'], 'bassin', CUIR, 6, .6)
        if M.detail == 0:
            M.boule((.21, .282, .457), (.011, .011, .02), C['laiton'], 'bassin', LAITON, 6, 4)
            M.tube([(.192, .0, 1.0), (.215, -.045, 1.02), (.21, -.04, 1.08), (.192, -.012, 1.095)], .006, C['laiton'], 'bassin', LAITON, 5)
            M.tube([(.2, .035, .98), (.218, .045, .93), (.222, .05, .87)], [.006, .008, .017], C['rouge'] if not u.get('aut') else C['jaune'], 'bassin', n=6)
        if u.get('equip_garde', True):
            M.tube([(.19, -.0, 1.09), (.19, .02, .98)], .014, C['laiton'], 'bassin', LAITON, 6)
    if 'sac' in u['equip']:
        # havresac en peau de vache, poil conservé
        pv, tache = u.get('sac', (hexa('#6b4024'), hexa('#cdbb9f')))
        d = len(M.v); f0 = len(M.f)
        niv = [(1.095, .15, .050), (1.105, .163, .060), (1.16, .168, .066), (1.22, .169, .068), (1.29, .168, .067), (1.35, .165, .064), (1.39, .158, .058), (1.40, .14, .045)]
        M.loft([(V(0, .210, z), V(a, 0, 0), V(0, b, 0), 'torse') for z, a, b in niv], pv, mat=(0, .95), n=24, p=6)
        for i in range(d, len(M.v)):
            p = M.v[i]; k = noise.noise(p * 7 + V(sum(map(ord, str(u.get('plumet', 0)))) % 7, 3, 1))
            M.c[i] = melange(pv, tache, max(0, min(1, (k - .12) * 9)))
            if M.detail == 0: M.v[i] = p + V(0, .004 * noise.noise(p * 22), 0)
        rl = u.get('manteau', C['capote'])
        M.loft([(V(x, .2, 1.445), V(0, .062 * k, 0), V(0, 0, .058 * k), 'torse', c) for x, k, c in ((-.196, .25, melange(rl, (0, 0, 0), .5)), (-.198, .7, melange(rl, (0, 0, 0), .15)), (-.19, .98, rl), (-.11, 1.03, rl), (-.10, .96, rl), (-.09, 1.03, rl), (0, 1.05, rl), (.09, 1.03, rl), (.10, .96, rl), (.11, 1.03, rl), (.19, .98, rl), (.198, .7, melange(rl, (0, 0, 0), .15)), (.196, .25, melange(rl, (0, 0, 0), .5)))], rl, n=12,
               pli=lambda k, t: .0025 * math.sin(t * 5 + k * 9))
        if M.detail < 2:
            for x in (-.1, .1):
                M.ruban([(V(x, .138, 1.49), V(0, -.5, 1)), (V(x, .2, 1.507), V(0, 0, 1)), (V(x, .258, 1.48), V(0, .8, .6)), (V(x, .266, 1.425), V(0, 1, -.3)), (V(x, .282, 1.37), V(0, 1, 0)), (V(x, .284, 1.15), V(0, 1, 0))], .022, bl, 'torse')
                if M.detail == 0: M.boite((x, .287, 1.16), (.03, .006, .024), C['laiton'], 'torse', LAITON)
            if M.detail == 0:
                M.ruban([(V(0, .268, 1.385), V(0, 1, 0)), (V(0, .284, 1.34), V(0, 1, 0)), (V(0, .285, 1.15), V(0, 1, 0))], .022, bl, 'torse'); M.boite((0, .288, 1.16), (.03, .006, .024), C['laiton'], 'torse', LAITON)
                lisere(M, [V(-.168, .262, 1.17), V(-.12, .280, 1.155), V(0, .283, 1.15), V(.12, .280, 1.155), V(.168, .262, 1.17)], hexa('#3a2314'), 'torse', .003)
            for x in (-1, 1):
                pts = [(V(.125 * x, .135, 1.425), V(0, .5, 1)), (V(.143 * x, .075, 1.468), V(0, .4, 1)), (V(.147 * x, .0, 1.486), V(0, 0, 1)), (V(.145 * x, -.062, 1.450), V(0, -.7, .7))]
                for z, t in ((1.38, .98), (1.32, 1.12), (1.26, 1.32), (1.21, 1.62)): p, n = sf(z, AV + x * t, .020); pts.append((p, n))
                pts += [(V(.160 * x, .125, 1.165), V(x, .3, 0)), (V(.150 * x, .20, 1.15), V(x, .2, 0))]
                M.ruban(pts, .034, bl, 'torse')
    if 'ceinture' in u['equip']:
        M.vert([(1.0, .172, .126, .004), (1.05, .166, .122, .003)], u.get('ceinture', bl), 'bassin', CUIR, 18, bouts=(False, False))
        if u.get('tonneaux'):       # ceinture-écharpe à tonneaux du hussard
            M.vert([(.995, .176, .130, .004), (1.02, .181, .135, .004), (1.05, .176, .131, .003)], u['ceinture'], 'bassin', n=20, bouts=(False, False))
            if M.detail == 0:
                sc = surface([(.995, .176, .130, .004), (1.02, .181, .135, .004), (1.05, .176, .131, .003)])
                for i in range(14): M.nappe(lambda a, b: sc(.997 + .052 * b, AV + (i + .3 + .35 * a) * TAU / 14, .003)[0], 1, 2, u['tonneaux'], 'bassin')
        elif M.detail == 0:
            M.boite((0, -.125, 1.025), (.05, .012, .045), C['laiton'], 'bassin', LAITON)
    if 'fourreau_cav' in u['equip']:
        fc, fm = (C['noir'], CUIR) if u.get('fourreau_noir') else (C['acier'], ACIER)
        M.tube([(.27, .03, .86), (.335, .16, .62), (.36, .30, .36), (.355, .44, .12)], [.017, .018, .017, .013], fc, 'bassin', fm, 7, .6)
        if M.detail < 2:
            M.tube([(.165, .03, 1.0), (.25, .03, .93), (.285, .06, .80)], .006, bl, 'bassin', CUIR, 4); M.tube([(.15, .09, 1.0), (.27, .2, .8), (.345, .22, .50)], .006, bl, 'bassin', CUIR, 4)
    if 'sabretache' in u['equip']:
        fond, bord, chiffre = u['sabretache']
        d = len(M.v)
        M.nappe(lambda a, b: V(0, (a - .5) * (.19 + .07 * b), .15 - .30 * b - .035 * b * math.sin(math.pi * a)), 10, 8, lambda a, b: bord if a < .11 or a > .89 or b < .08 or b > .90 else fond, 'bassin')
        M.nappe(lambda a, b: V(-.012, (a - .5) * (.19 + .07 * b), .15 - .30 * b - .035 * b * math.sin(math.pi * a)), 4, 3, C['cuir'], 'bassin', CUIR)
        if M.detail == 0 and chiffre:
            M.tube([(.006, -.035, .06), (.006, .035, .06), (.006, -.005, -.07)], .009, chiffre, 'bassin', LAITON, 5)
            for c in (-1, 1): M.tube([(.005, .02 * c, -.10), (.005, .065 * c, -.06), (.005, .078 * c, 0), (.005, .062 * c, .06)], .006, chiffre, 'bassin', LAITON, 5)
        M.transforme(d, Matrix.Translation((.385, .25, .36)) @ Matrix.Rotation(-.10, 4, 'Y'))
        if M.detail < 2:
            for y in (-.07, .07): M.tube([(.16, .05 + y * .5, 1.0), (.3, .18 + y * .8, .78), (.383, .25 + y, .51)], .005, bl, 'bassin', CUIR, 4)
    if u.get('pelisse'):
        pelisse(M, u)
    if 'tambour' in u['equip']:
        R = Matrix.Rotation(.3, 4, 'X')
        d = len(M.v)
        M.vert([(-.17, .19, .19), (.17, .19, .19)], C['laiton'], 'bassin', (.8, .42), 24)
        cer = C['bleu'] if not u.get('aut') else C['jaune']
        for z in (-.175, .145):
            M.vert([(z, .199, .199), (z + .004, .203, .203), (z + .034, .203, .203), (z + .038, .199, .199)], cer, 'bassin', n=24, bouts=(True, True))
        M.vert([(.184, .185, .185), (.186, .18, .18)], hexa('#e6dcc2'), 'bassin', n=24)
        if M.detail == 0:
            for i in range(12):
                a = TAU * i / 12; P = lambda t, z: (.204 * math.cos(t), .204 * math.sin(t), z)
                M.tube([P(a, .15), P(a + .13, -.02), P(a + .26, -.15)], .0042, C['blanc'], 'bassin', n=4)
                M.tube([P(a + TAU / 12, .15), P(a + .39, -.02), P(a + .26, -.15)], .0042, C['blanc'], 'bassin', n=4)
                M.boite(P(a + .26, -.06), (.022, .022, .04), C['blanc'], 'bassin', CUIR, Matrix.Rotation(a + .26, 3, 'Z'))
        M.transforme(d, Matrix.Translation((.06, -.34, .82)) @ R)
    if 'sacoche' in u['equip']:
        M.boite((-.2, .07, .93), (.07, .16, .17), C['cuir'], 'bassin', CUIR)


def hausse_col(M):
    sf = surface(TORSE)
    M.nappe(lambda a, b: sf(1.452 - .045 * b * (1 - (2 * a - 1) ** 2) - .012 * b, AV + (a - .5) * 1.15, .012)[0], 8, 3, C['or_'], 'torse', LAITON)


def pelisse(M, u):
    """Pelisse portée en sautoir sur l'épaule gauche, bordée de fourrure."""
    drap, galon, fourrure = u['pelisse']
    f = lambda a, b: V(.10 + .175 * math.sin(a * 2.5 + .1) + .03 * b, .09 + .05 * b + .085 * (1 - math.cos(a * 2.5)) * .2 + .095 * math.cos(a * 2.5 + .1) * (1 - .1 * b), 1.455 - .43 * b - .05 * (1 - b) * a * a)
    M.nappe(f, 12, 8, drap, 'torse')
    M.nappe(lambda a, b: f(a, b) - V(.012, .012, 0), 6, 4, hexa('#8d2026'), 'torse')
    for t in (0, 1): M.tube([f(t, b / 6) for b in range(7)], .017, fourrure, 'torse', n=7)
    M.tube([f(a / 8, 1) for a in range(9)], .019, fourrure, 'torse', n=7); M.tube([f(a / 8, 0) for a in range(9)], .020, fourrure, 'torse', n=7)
    if M.detail < 2:
        for i in range(9 if M.detail == 0 else 4):
            b = .1 + i * (.1 if M.detail == 0 else .24); M.tube([f(a, b) + V(.006, .006, 0) for a in (.72, .8, .88, .95)], .005, galon, 'torse', n=4)
        m = [V(.27, .06, 1.38), V(.315, .10, 1.24), V(.325, .15, 1.08), V(.32, .17, .96)]   # manche vide
        M.loft(M.lisse([(p, V(.032 + .004 * i, 0, 0), V(0, .045, 0), 'torse') for i, p in enumerate(m)], 2), drap, n=10, pli=lambda k, t: .004 * math.sin(k * 20 + t))
        M.vert([(.945, .047, .058, .17), (.985, .045, .056, .168)], fourrure, 'torse', n=10, x=.32)
        M.tube([(.10, .10, 1.462), (.02, .095, 1.465), (-.07, .02, 1.462), (-.06, -.075, 1.44), (.03, -.09, 1.435), (.12, -.05, 1.45)], .005, galon, 'torse', n=4)


# ---- armes : construites dans un repère local (axe +Z vers la bouche, dessous vers -Y) ----
def place_arme(M, d, x):
    M.transforme(d, Matrix.Translation((x, 0, 1)))


def fusil(M, baio=True, bretelle=True, court=False):
    d, w, b = len(M.v), 'arme', C['bois']
    L = .75 if court else 1.1
    M.loft([(V(0, -.075, -.40), V(.021, 0, 0), V(0, .058, .01)), (V(0, -.065, -.34), V(.022, 0, 0), V(0, .052, .008)), (V(0, -.04, -.2), V(.02, 0, 0), V(0, .034, .006)),
            (V(0, -.012, -.08), V(.018, 0, 0), V(0, .022, 0)), (V(0, 0, 0), V(.02, 0, 0), V(0, .026, 0)), (V(0, .002, .12), V(.02, 0, 0), V(0, .026, 0)),
            (V(0, .002, .4), V(.017, 0, 0), V(0, .021, 0)), (V(0, .004, L - .1), V(.013, 0, 0), V(0, .015, 0))], b, w, BOIS, 8)
    M.tube([(0, .022, .03), (0, .022, L)], [.0125, .0105], C['acier'], w, ACIER, 7)
    if M.detail < 2:
        M.boite((-.021, .006, .045), (.008, .03, .13), C['fer'], w, ACIER)
        M.tube([(-.028, .02, .02), (-.03, .05, .005), (-.03, .058, .03)], [.008, .007, .005], C['fer'], w, ACIER, 5)
        M.tube([(0, -.024, .07), (0, -.05, .04), (0, -.05, -.01), (0, -.022, -.05)], .0045, C['laiton'], w, LAITON, 4)
        for z in (.32, .62, L - .11):
            M.loft([(V(0, .008, z), V(.021, 0, 0), V(0, .028, 0)), (V(0, .008, z + .025), V(.02, 0, 0), V(0, .027, 0))], C['laiton'], w, LAITON, 8)
        M.tube([(0, -.018, .3), (0, -.016, L - .02)], .004, C['acier'], w, ACIER, 4)
        if bretelle:
            M.ruban([(V(0, -.04, -.12), V(0, -1, 0)), (V(0, -.06, .05), V(0, -1, 0)), (V(0, -.055, .3), V(0, -1, 0)), (V(0, -.028, .6), V(0, -1, 0))], .026, hexa('#b98f63'), w)
    if baio:
        M.tube([(-.004, .022, L - .06), (-.004, .022, L + .01)], .0145, C['acier'], w, ACIER, 6)
        M.tube([(-.014, .03, L), (-.03, .034, L + .04), (-.03, .034, L + .2), (-.028, .032, L + .42)], [.006, .0095, .0075, .0015], hexa('#dfe3ea'), w, (1, .2), 4)
    place_arme(M, d, -1)


def lame(M, droite=False, garde=None, w='arme'):
    """Sabre : poignée à l'origine, lame vers +Z, tranchant vers -Y."""
    d = len(M.v)
    g = garde or C['laiton']
    M.tube([(0, .0, -.07), (0, .004, 0), (0, 0, .06)], [.015, .014, .013], C['noir'], w, CUIR, 6)
    M.boule((0, 0, .065), (.03, .05, .008), g, w, LAITON, 8, 3)
    for x in ((-.022, 0, .022) if M.detail == 0 else (0,)):
        M.tube([(x, -.045, .06), (x * 1.2, -.06, .02), (x, -.045, -.05), (0, -.005, -.08)], .0055, g, w, LAITON, 4)
    k = 0 if droite else .1
    an = []
    for i in range(7):
        t = i / 6
        an.append((V(0, k * t * t, .07 + .88 * t), V(.0045 * (1 - .6 * t), 0, 0), V(0, .019 * (1 - .35 * t) * (1 if i < 6 else .15), 0)))
    M.loft(an, hexa('#e4e7ec'), w, (1, .18), 6)
    place_arme(M, d, -1 if w == 'arme' else 1)


def hampe(M, aigle=True):
    """Drapeau : hampe et aigle ; l'étoffe est animée à part dans le jeu."""
    d, w = len(M.v), 'arme'
    M.tube([(0, 0, -.95), (0, 0, 1.35)], .016, C['bleu'] if aigle else C['brun'], w, BOIS, 7)
    if aigle:
        o = C['or_']
        M.boite((0, 0, 1.385), (.1, .05, .05), o, w, LAITON)
        M.loft([(V(0, .0, 1.41), V(.02, 0, 0), V(0, .018, 0)), (V(0, 0, 1.47), V(.036, 0, 0), V(0, .03, 0)), (V(0, 0, 1.53), V(.03, 0, 0), V(0, .027, 0)), (V(.006, 0, 1.57), V(.015, 0, 0), V(0, .015, 0)), (V(.018, 0, 1.6), V(.016, 0, 0), V(0, .014, 0)), (V(.042, 0, 1.597), V(.004, 0, 0), V(0, .004, 0))], o, w, LAITON, 8)
        for x in (-1, 1):
            M.loft([(V(.025 * x, 0, 1.535), V(0, 0, .03), V(0, .016, 0)), (V(.075 * x, .006, 1.555), V(0, 0, .034), V(0, .012, 0)), (V(.115 * x, .01, 1.52), V(.012 * x, 0, .055), V(0, .008, 0)), (V(.125 * x, .01, 1.44), V(.014, 0, .01), V(0, .004, 0))], o, w, LAITON, 6)
    else:
        M.tube([(0, 0, 1.35), (0, 0, 1.4), (0, 0, 1.52)], [.02, .03, .002], C['or_'], w, LAITON, 6)
    place_arme(M, d, -1)


def ecouvillon(M):
    d, w = len(M.v), 'arme'
    M.tube([(0, 0, -.7), (0, 0, 1.25)], .019, C['bois'], w, BOIS, 7)
    M.tube([(0, 0, 1.2), (0, 0, 1.24), (0, 0, 1.42), (0, 0, 1.45)], [.03, .055, .055, .03], hexa('#9a8a72'), w, n=10)
    M.tube([(0, 0, -.72), (0, 0, -.56)], .055, C['bois'], w, BOIS, 10)
    place_arme(M, d, -1)


def boutefeu(M):
    d, w = len(M.v), 'arme'
    M.tube([(0, 0, -.4), (0, 0, .75)], .014, C['bois'], w, BOIS, 6)
    M.tube([(0, 0, .62), (.02, 0, .7), (-.02, .01, .76), (0, -.03, .84)], .012, hexa('#c9b98e'), w, n=5)
    M.boule((0, -.032, .85), .016, (1, .25, .03), w, n=6, m=4)
    place_arme(M, d, -1)


def baguettes(M):
    for w, x in (('arme', -1), ('outil', 1)):
        d = len(M.v)
        M.tube([(0, 0, -.06), (0, 0, .28), (0, 0, .31)], [.009, .007, .012], C['bois'], w, BOIS, 5)
        place_arme(M, d, x)


def lunette(M):
    d, w = len(M.v), 'outil'
    M.tube([(0, 0, -.12), (0, 0, .02)], .02, C['laiton'], w, LAITON, 8)
    M.tube([(0, 0, .02), (0, 0, .2)], .026, C['cuir'], w, CUIR, 8)
    M.tube([(0, 0, .2), (0, 0, .22)], .03, C['laiton'], w, LAITON, 8)
    place_arme(M, d, 1)


def soldat(M, u):
    for s in 'DG':
        jambe(M, s, u); bras(M, s, u)
    habit(M, u); buffleteries(M, u); tete(M, u); coiffure(M, u)
    if u.get('hausse_col') and M.detail < 2: hausse_col(M)
    u['arme'](M)
    for extra in u.get('extras', ()):
        extra(M)


TRI = (C['rouge'], C['blanc'], C['bleu'])
NJ = (C['jaune'], C['noir'], C['jaune'])
LIGNE = dict(habit=C['bleu'], revers=C['blanc'], collet=C['rouge'], parements=C['rouge'], culotte=hexa('#e9e4d6'), guetres=C['noir'], cocarde=TRI,
             retroussis=C['blanc'], liseres=C['rouge'], lis_col=C['blanc'], lis_par=C['blanc'], pattes_par=C['bleu'], lis_pattes=C['rouge'], grenades=C['rouge'],
             coiffe='shako', cordon=C['blanc'], equip=('giberne', 'fourreau', 'sac'), arme=fusil)
AUT = dict(habit=C['blancaut'], lis_pattes=C['rouge'], yeux='#3b4a58', poil=hexa('#5b3f26'), sac=(hexa('#5a3822'), hexa('#7a5335')), manteau=hexa('#77767a'), collet=C['rouge'], parements=C['rouge'], retroussis=C['rouge'], culotte=C['blancaut'], guetres=C['noir'], cocarde=NJ,
           coiffe='casque_aut', equip=('giberne', 'fourreau', 'sac'), arme=fusil, pattes=C['blancaut'], aut=True, basques=.3, moustache=True)


def sans(d, *k):
    return {a: b for a, b in d.items() if a not in k}


SOLDATS = {
    'fusilier': {**LIGNE, 'pompon': C['bleuciel'], 'sac': (hexa('#70452a'), hexa('#d2c2a8'))},
    'voltigeur': {**LIGNE, 'collet': C['jaune'], 'lis_col': C['rouge'], 'grenades': C['jaune'], 'poil': hexa('#1f1712'), 'teint': hexa('#bd8360'), 'sac': (hexa('#4a2e1f'), hexa('#8a6747')), 'epaulettes': C['vert'], 'plumet': (C['vert'], C['jaune']), 'cordon': C['vert'], 'equip': ('giberne', 'sabre', 'sac'), 'moustache': True},
    'garde': {**LIGNE, 'collet': C['bleu'], 'parements': C['rouge'], 'epaulettes': C['rouge'], 'coiffe': 'ourson', 'equip': ('giberne', 'sabre', 'sac'), 'moustache': True,
              'guetres': C['blanc'], 'manteau': C['bleu'], 'basques': .48, 'retroussis': C['rouge'], 'lis_ret': C['rouge'], 'lis_col': None, 'lis_par': None, 'lis_pattes': None, 'pattes_par': C['blanc'], 'lis_patte': C['blanc'],
              'grenades': C['or_'], 'poil': hexa('#4a4038'), 'teint': hexa('#b97d5c'), 'nez': 1.2, 'sac': (hexa('#5f3a24'), hexa('#5f3a24'))},
    'officier': {**LIGNE, 'epaulettes': C['or_'], 'bottes': 'souples', 'coiffe': 'bicorne', 'galon_or': True, 'equip': ('ceinture',), 'arme': lame, 'gants': C['blanc'], 'basques': .48, 'grenades': C['or_'], 'gland': C['or_'], 'hausse_col': True, 'poil': hexa('#6a4526'), 'yeux': '#4a6272'},
    'porte_aigle': {**LIGNE, 'epaulettes': C['or_'], 'plumet': (C['rouge'], None), 'equip': ('sabre',), 'arme': hampe, 'moustache': True, 'gants': C['blanc']},
    'tambour': {**LIGNE, 'epaulettes': C['rouge'], 'plumet': (C['rouge'], None), 'equip': ('sabre', 'tambour'), 'arme': baguettes},
    'artilleur': {**LIGNE, 'revers': C['bleu'], 'collet': C['bleu'], 'culotte': C['bleu'], 'veste': C['bleu'], 'epaulettes': C['rouge'], 'retroussis': C['rouge'], 'lis_col': C['rouge'], 'lis_par': None, 'grenades': C['bleu'], 'plumet': (C['rouge'], None), 'cordon': C['rouge'],
                  'equip': ('sabre', 'sacoche'), 'arme': ecouvillon, 'moustache': True},
    'pointeur': {**LIGNE, 'revers': C['bleu'], 'collet': C['bleu'], 'culotte': C['bleu'], 'veste': C['bleu'], 'epaulettes': C['rouge'], 'retroussis': C['rouge'], 'lis_col': C['rouge'], 'lis_par': None, 'grenades': C['bleu'], 'pompon': C['rouge'],
                 'equip': ('sabre',), 'arme': boutefeu},
    'a_fusilier': AUT,
    'a_officier': {**AUT, 'coiffe': 'bicorne', 'galon_or': True, 'equip': ('ceinture',), 'ceinture': C['jaune'], 'arme': lame, 'bottes': 'souples', 'basques': .48, 'gants': C['blanc']},
    'a_enseigne': {**AUT, 'equip': ('ceinture',), 'ceinture': C['jaune'], 'arme': lambda M: hampe(M, False), 'gants': C['blanc']},
    'a_tambour': {**AUT, 'equip': ('sabre', 'tambour'), 'arme': baguettes},
    'a_artilleur': {**AUT, 'habit': C['brun'], 'coiffe': 'bicorne', 'galon_or': False, 'culotte': C['blancaut'], 'pattes': C['brun'], 'equip': ('sabre', 'sacoche'), 'arme': ecouvillon},
    'a_pointeur': {**AUT, 'habit': C['brun'], 'coiffe': 'bicorne', 'galon_or': False, 'pattes': C['brun'], 'equip': ('sabre',), 'arme': boutefeu},
}
CAVALIER = dict(LIGNE, equip=('ceinture',), basques=.2, arme=lame, moustache=True)
CAVALIERS = {
    'cuirassier': {**CAVALIER, 'revers': None, 'coiffe': 'casque_cuir', 'cuirasse': C['acier'], 'bottes': 'fortes', 'epaulettes': C['rouge'], 'gants': C['blanc'], 'crispins': True,
                   'arme': lambda M: lame(M, True), 'robe': 'noir', 'schabraque': (C['bleu'], C['blanc']), 'mouton': hexa('#e9e3d3'), 'equip': ('ceinture', 'fourreau_cav'), 'lis_col': None, 'pattes_par': C['rouge'], 'poil': hexa('#2b1b12')},
    'hussard': {**CAVALIER, 'habit': C['vertchass'], 'revers': None, 'brandebourgs': C['jaune'], 'collet': C['rouge'], 'parements': C['rouge'], 'culotte': C['rouge'], 'bottes': 'souples', 'lis_col': C['jaune'], 'lis_par': C['jaune'], 'pattes_par': None, 'lis_pattes': None, 'gland': C['jaune'], 'poil': hexa('#211812'),
                'coiffe': 'shako', 'cordon': C['jaune'], 'plumet': (C['vert'], C['rouge']), 'basques': 0, 'ceinture': C['carmin'], 'tonneaux': C['vertchass'], 'robe': 'bai', 'schabraque': (C['vertchass'], C['jaune']), 'pointe': True,
                'equip': ('ceinture', 'fourreau_cav', 'sabretache'), 'pelisse': (C['vertchass'], C['jaune'], hexa('#1a1512')), 'sabretache': (C['vertchass'], C['jaune'], C['or_'])},
    'napoleon': {**CAVALIER, 'habit': C['vertchass'], 'collet': C['rouge'], 'parements': C['rouge'], 'epaulettes': None, 'coiffe': 'bicorne_bataille', 'bottes': 'fortes', 'redingote': hexa('#8f9192'), 'yeux': '#5b7080', 'teint': hexa('#d9ab8c'), 'poil': hexa('#3d2a1c'), 'lis_col': None,
                 'moustache': False, 'arme': lambda M: None, 'extras': (lunette,), 'robe': 'gris', 'schabraque': (C['carmin'], C['or_'])},
    'a_cuirassier': {**AUT, 'coiffe': 'casque_aut', 'cuirasse': hexa('#1f2023'), 'plastron': True, 'collet': C['blancaut'], 'patte_col': C['rouge'], 'mouton': hexa('#e9e3d3'), 'bottes': 'fortes', 'equip': ('ceinture', 'fourreau_cav'), 'gants': C['blanc'], 'crispins': True, 'basques': .2,
                     'arme': lambda M: lame(M, True), 'robe': 'bai', 'schabraque': (C['rouge'], C['jaune'])},
    'a_hussard': {**AUT, 'habit': C['bleuciel'], 'brandebourgs': C['jaune'], 'collet': C['bleuciel'], 'parements': C['bleuciel'], 'culotte': C['bleu'], 'lis_col': C['jaune'], 'lis_par': C['jaune'], 'gland': C['jaune'], 'coiffe': 'shako', 'cordon': C['jaune'], 'tonneaux': C['noir'], 'pointe': True, 'pelisse': (C['bleuciel'], C['jaune'], hexa('#1a1512')), 'sabretache': (C['rouge'], C['jaune'], None), 'pattes': C['bleuciel'], 'lis_pattes': None,
                  'plumet': (C['noir'], C['jaune']), 'bottes': 'souples', 'basques': 0, 'equip': ('ceinture', 'fourreau_cav', 'sabretache'), 'ceinture': C['jaune'], 'arme': lame, 'robe': 'alezan', 'schabraque': (C['rouge'], C['jaune'])},
}
