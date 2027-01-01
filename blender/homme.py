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


def jambe(M, s, u):
    x = -1 if s == 'D' else 1
    cu, ja, pi = 'cuisse' + s, 'jambe' + s, 'pied' + s
    bottes = u.get('bottes')
    M.loft([(V(.082 * x, .002, .97), V(.083, 0, 0), V(0, .108, 0), {'bassin': 1}),
            (V(.088 * x, .002, .88), V(.086, 0, 0), V(0, .106, 0), {'bassin': .5, cu: .5}),
            (V(.092 * x, 0, .76), V(.082, 0, 0), V(0, .095, 0), cu),
            (V(.096 * x, -.004, .62), V(.067, 0, 0), V(0, .078, 0), cu),
            (V(.098 * x, -.01, .53), V(.058, 0, 0), V(0, .065, 0), mixe(cu, ja, .25)),
            (V(.098 * x, -.008, .47), V(.056, 0, 0), V(0, .061, 0), mixe(cu, ja, .8)),
            (V(.099 * x, .006, .38), V(.055, 0, 0), V(0, .063, 0), ja)], u['culotte'], n=10, bouts=(True, False))
    haut = .555 if bottes == 'fortes' else .5 if not bottes else .44
    col, mt = (C['noir'], CUIR) if bottes else (u['guetres'], MAT)
    ev = .012 if bottes == 'fortes' else .004
    M.loft([(V(.098 * x, -.008, haut), V(.061 + ev, 0, 0), V(0, .068 + ev, 0), mixe(cu, ja, (.1 if haut > .54 else .5) if haut > .48 else 1)),
            *([(V(.098 * x, -.008, .5), V(.07, 0, 0), V(0, .077, 0), mixe(cu, ja, .5))] if haut > .54 else []),
            (V(.099 * x, .004, .42), V(.06, 0, 0), V(0, .068, 0), ja),
            (V(.099 * x, .014, .33), V(.056, 0, 0), V(0, .066, 0), ja),
            (V(.1 * x, .014, .2), V(.045, 0, 0), V(0, .051, 0), ja),
            (V(.1 * x, .01, .115), V(.041, 0, 0), V(0, .049, 0), ja),
            (V(.1 * x, .0, .07), V(.045, 0, 0), V(0, .062, 0), pi)], col, mat=mt, n=10)
    # boutons de guêtre
    if not bottes and M.detail == 0:
        for i in range(7):
            z = .44 - i * .05
            M.boule((.1 * x + .056 * x - .0012 * i * x, .004, z), .006, C['laiton'], ja, LAITON, 5, 3)
    # soulier
    an = []
    for y, l, h in ((.062, .028, .028), (.04, .037, .042), (-.02, .039, .044), (-.08, .045, .034), (-.13, .042, .024), (-.165, .024, .014)):
        an.append((V(.1 * x, y, h * .98), V(l, 0, 0), V(0, 0, h), pi))
    M.loft(an, C['noir'], mat=CUIR, n=8, p=2.6)


def bras(M, s, u):
    x = -1 if s == 'D' else 1
    b, a, m = 'bras' + s, 'avbras' + s, 'main' + s
    M.loft([(V(.135 * x, .006, 1.435), V(.01, 0, .03), V(0, .045, 0), {'torse': 1}),
            (V(.175 * x, .005, 1.42), V(.042, 0, .035), V(0, .064, 0), {'torse': .5, b: .5}),
            (V(.205 * x, .006, 1.35), V(.056, 0, .012), V(0, .065, 0), b),
            (V(.212 * x, .008, 1.24), V(.05, 0, 0), V(0, .057, 0), b),
            (V(.214 * x, .012, 1.16), V(.046, 0, 0), V(0, .05, 0), mixe(b, a, .2)),
            (V(.216 * x, .01, 1.10), V(.045, 0, 0), V(0, .049, 0), mixe(b, a, .8)),
            (V(.221 * x, .002, 1.0), V(.041, 0, 0), V(0, .046, 0), a),
            (V(.225 * x, -.006, .9), V(.035, 0, 0), V(0, .04, 0), a)], u.get('redingote', u['habit']), n=10)
    M.loft([(V(.2225 * x, -.001, .975), V(.044, 0, 0), V(0, .05, 0), a),
            (V(.225 * x, -.006, .892), V(.043, 0, 0), V(0, .049, 0), a)], u.get('redingote', u['parements']), n=10)
    g = u.get('gants')
    mc, mm = (g, CUIR) if g else (C['peau'], PEAU)
    if g and u.get('crispins'):
        M.loft([(V(.222 * x, 0, .99), V(.058, 0, 0), V(0, .064, 0), a), (V(.225 * x, -.006, .89), V(.038, 0, 0), V(0, .043, 0), a)], g, mat=CUIR, n=10)
    M.loft([(V(.225 * x, -.008, .9), V(.025, 0, 0), V(0, .031, 0), m),
            (V(.226 * x, -.011, .865), V(.023, 0, 0), V(0, .041, 0), m),
            (V(.225 * x, -.016, .83), V(.025, 0, 0), V(0, .043, 0), m),
            (V(.215 * x, -.018, .80), V(.027, 0, 0), V(0, .038, 0), m),
            (V(.2 * x, -.018, .792), V(.017, 0, .012), V(0, .032, 0), m)], mc, mat=mm, n=8)
    if M.detail < 2:
        M.tube([(.215 * x, -.04, .875), (.2 * x, -.06, .845), (.19 * x, -.055, .815)], [.014, .013, .009], mc, m, mm, 5)
    ep = u.get('epaulettes')
    if ep:
        M.loft([(V(.09 * x, .006, 1.462), V(0, .03, 0), V(0, 0, .008), 'torse'), (V(.17 * x, .006, 1.452), V(0, .036, 0), V(0, 0, .01), 'torse'),
                (V(.2 * x, .006, 1.445), V(0, .066, 0), V(0, 0, .02), {'torse': .5, b: .5})], ep, n=8)
        M.vert([(1.455, .05, .072, .006), (1.435, .066, .088, .006), (1.37, .07, .092, .006)], ep, {'torse': .4, b: .6}, n=12, x=.205 * x, bruit=.003)
    elif M.detail < 2:
        M.boite((.145 * x, .006, 1.452), (.11, .045, .014), u.get('pattes', u['habit']), 'torse', rot=Matrix.Rotation(.28 * x, 3, 'Y'))


def tete(M, u):
    sf = surface(TETE)
    M.vert([(*q, 'tete') if q[0] > 1.52 else (*q, {'torse': .5, 'tete': .5}) for q in TETE], C['peau'], mat=PEAU, n=14)
    h, w = u.get('poil', C['cheveux']), 'tete'
    # chevelure et favoris
    M.nappe(lambda a, b: sf(1.545 + b * .2, AV + .95 + a * (TAU - 1.9), .006)[0], 12, 4, h, w)
    if M.detail == 2:
        return
    # nez, oreilles, yeux, sourcils
    y = -.096
    M.loft([(V(0, y + .004, 1.643), V(.008, 0, 0), V(0, .006, 0), w), (V(0, y - .012, 1.615), V(.012, 0, 0), V(0, .012, 0), w),
            (V(0, y - .018, 1.598), V(.017, 0, 0), V(0, .014, 0), w), (V(0, y, 1.588), V(.012, 0, 0), V(0, .008, 0), w)], tuple(q * .97 for q in C['peau']), mat=PEAU, n=6)
    for x in (-1, 1):
        M.boule((.076 * x, .006, 1.615), (.009, .019, .03), C['peau'], w, PEAU, 6, 4)
        if M.detail == 0:
            p, n = sf(1.632, AV + .36 * x, .001)
            M.boule(p, (.013, .006, .008), hexa('#e8e0d6'), w, PEAU, 6, 4)
            M.boule(p + n * .0045, (.006, .004, .0065), hexa('#1c130d'), w, CUIR, 5, 3)
            a, _ = sf(1.649, AV + .17 * x, .006); b, _ = sf(1.654, AV + .55 * x, .006)
            M.tube([a, (a + b) / 2 + V(0, -.002, .004), b], [.005, .006, .003], h, w, n=5)
    if M.detail == 0:
        a = [sf(1.566, AV + t, .003)[0] for t in (-.28, 0, .28)]
        M.tube(a, [.003, .005, .003], hexa('#8e4d3c'), w, n=5)
    if u.get('moustache'):
        a = [sf(1.580 - abs(t) * .025, AV + t, .010)[0] for t in (-.62, -.3, 0, .3, .62)]
        M.tube(a, [.004, .011, .009, .011, .004], h, w, n=6)
    # favoris
    for x in (-1, 1):
        M.nappe(lambda a, b: sf(1.56 + b * .09, AV + x * (.92 + a * .3), .008)[0], 2, 3, h, w)


def jugulaire(M, coul, z0=1.69):
    if M.detail: return
    sf = surface(TETE)
    pts = [sf(z0, AV - 1.25, .012)[0], sf(1.6, AV - 1.0, .008)[0], sf(1.545, AV - .72, .006)[0], V(0, -.066, 1.512),
           sf(1.545, AV + .72, .006)[0], sf(1.6, AV + 1.0, .008)[0], sf(z0, AV + 1.25, .012)[0]]
    M.tube(pts, .0085, coul, 'tete', LAITON, 5, .5)


def plumet(M, p, h, coul, bout=None, r=.02):
    p = V(*p)
    M.loft([(p + V(0, 0, h * t), V(r * k, 0, 0), V(0, r * k, 0), 'tete', bout if bout and t > .68 else coul)
            for t, k in ((0, .5), (.15, .9), (.4, 1.1), (.67, 1.25), (.69, 1.25), (.88, 1.1), (1, .4))], coul, n=8, bruit=.0025)


def coiffure(M, u):
    t, w = u['coiffe'], 'tete'
    noir = C['noir']
    if t == 'shako':
        pr = [(1.672, .088, .106, .002), (1.70, .0885, .107, .002), (1.86, .106, .123, .006)]
        corps = u.get('shako', noir)
        M.vert(pr + [(1.868, .104, .121, .006), (1.862, .09, .107, .006)], corps, w, n=18)
        sf = surface(pr)
        M.vert([(1.668, .0905, .1085, .002), (1.692, .091, .109, .002)], noir, w, CUIR, 18, bouts=(False, False))
        M.vert([(1.838, .1055, .1225, .0055), (1.867, .1085, .1255, .006)], u.get('galon', noir), w, CUIR, 18, bouts=(False, False))
        # visière
        def vis(a, b):
            an = AV + (a - .5) * 2.1
            p, _ = sf(1.676, an, .002 + b * .05 * math.cos((a - .5) * 2.1) ** .6)
            return p + V(0, 0, -.022 * b * b)
        M.nappe(vis, 10, 3, noir, w, CUIR)
        if M.detail < 2:
            # plaque losange en laiton et cocarde
            def pl(a, b):
                k = 1 - abs(2 * b - 1)
                return sf(1.715 + .1 * b, AV + (a - .5) * .62 * (k + .04), .006)[0]
            M.nappe(pl, 2, 4, u.get('plaque', C['laiton']), w, LAITON)
            p, n = sf(1.835, AV, .006)
            q = n.to_track_quat('Z', 'Y').to_matrix()
            for r, c, e in ((.02, u['cocarde'][0], 0), (.0135, u['cocarde'][1], .002), (.007, u['cocarde'][2], .004)):
                M.boule(p + n * e, (r, r, .004), c, w, n=8, m=3, rot=q)
        # cordon raquette
        if u.get('cordon') and M.detail < 2:
            for dz in (0, .018):
                M.tube([sf(1.84 - dz - .055 * (1 - ((i - 4) / 4) ** 2), AV + (i - 4) * .4, .007)[0] for i in range(9)], .0055, u['cordon'], w, n=5)
            p = sf(1.83, math.pi, .01)[0]
            M.tube([p, p + V(-.012, 0, -.07), p + V(-.014, 0, -.13)], [.006, .006, .014], u['cordon'], w, n=5)
        if u.get('pompon'):
            M.boule((0, -.108, 1.893), (.021, .017, .026), u['pompon'], w)
        if u.get('plumet'):
            plumet(M, (0, -.108, 1.89), .2, *u['plumet'])
        jugulaire(M, C['laiton'])
    elif t == 'ourson':
        pr = [(1.655, .096, .114, .004), (1.70, .112, .13, .002), (1.80, .128, .145, 0), (1.90, .128, .142, .002), (1.975, .108, .12, .006), (2.005, .06, .07, .008)]
        M.vert(pr, C['ours'], w, n=18, bruit=.006)
        sf = surface(pr)
        if M.detail < 2:
            M.nappe(lambda a, b: sf(1.69 + .135 * b, AV + (a - .5) * (.95 - .45 * b * b), .009)[0], 4, 4, C['laiton'], w, LAITON)
            M.tube([sf(1.93 - .1 * (i / 8) ** 1.3, AV - 1.5 + i * .4, .012)[0] for i in range(9)], .007, C['blanc'], w, n=5)
            M.nappe(lambda a, b: sf(1.91 + .07 * b, -AV + (a - .5) * .9, .012)[0], 3, 3, C['rouge'], w)
        plumet(M, (.118, -.03, 1.84), .25, C['rouge'], r=.022)
    elif t == 'casque_cuir':   # cuirassier français
        pr = [(1.655, .088, .108, .004), (1.70, .089, .108, .004), (1.75, .082, .1, .004), (1.79, .062, .078, .004), (1.812, .025, .035, .004)]
        M.vert(pr, C['acier'], w, ACIER, 16)
        sf = surface(pr)
        M.vert([(1.655, .094, .114, .004), (1.68, .098, .118, .004), (1.705, .093, .112, .004)], C['ours'], w, n=16, bruit=.003)
        cim = [(0, -.11, 1.74), (0, -.105, 1.82), (0, -.06, 1.865), (0, 0, 1.875), (0, .06, 1.85), (0, .1, 1.79)]
        M.tube(cim, [.012, .016, .018, .018, .016, .012], C['laiton'], w, LAITON, 8)
        M.tube([(0, -.125, 1.835), (0, -.06, 1.885), (0, .02, 1.895), (0, .09, 1.865), (0, .15, 1.77), (0, .18, 1.64), (0, .185, 1.48), (0, .18, 1.36)],
               [.012, .016, .018, .022, .03, .036, .034, .012], C['noir'], [w] * 6 + [{w: .5, 'torse': .5}] * 2, n=8)
        M.nappe(lambda a, b: sf(1.668, AV + (a - .5) * 2.0, .01 + b * .045 * max(.05, math.cos((a - .5) * 2)) ** .6)[0] + V(0, 0, -.02 * b), 8, 2, noir, w, CUIR)
        plumet(M, (.098, -.02, 1.73), .2, C['rouge'])
        jugulaire(M, C['laiton'])
    elif t == 'casque_aut':    # casque autrichien à chenille
        pr = [(1.655, .089, .109, .004), (1.72, .088, .107, .004), (1.77, .078, .095, .004), (1.805, .045, .06, .004)]
        M.vert(pr, noir, w, CUIR, 16)
        sf = surface(pr)
        if M.detail < 2:
            M.nappe(lambda a, b: sf(1.69 + .085 * b, AV + (a - .5) * .9 * (1 - .5 * b), .006)[0], 3, 3, C['laiton'], w, LAITON)
        ch = [(0, -.125, 1.80), (0, -.1, 1.855), (0, -.04, 1.88), (0, .03, 1.87), (0, .085, 1.82), (0, .115, 1.745)]
        M.tube(ch, [.018, .026, .029, .029, .026, .014], u.get('chenille', C['noir']), w, n=8)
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
    veste = u.get('veste', C['blanc'])
    M.vert([(*q, tw(q[0]), u['culotte'] if q[0] < 1 else u['habit']) for q in TORSE], u['habit'], n=18)
    if u.get('redingote'):
        # longue redingote grise ouverte sur l'habit de chasseur
        M.nappe(lambda a, b: sf(1.42 - .36 * b, AV + .3 + a * (TAU - .6), .018)[0], 18, 5, u['redingote'], lambda a, b: tw(1.42 - .36 * b))
        def pan(a, b):
            an = AV + .32 + a * (TAU - .64)
            z = 1.07 - .62 * b
            p, n = sf(max(z, .9), an, .02 + .085 * b)
            return V(p.x, p.y, z)
        M.nappe(pan, 18, 5, u['redingote'], lambda a, b: mixe('bassin', 'cuisseG' if a < .5 else 'cuisseD', .6 * b * min(1, abs(a - .5) * 3)))
        for x in (-1, 1):
            M.nappe(lambda a, b: sf(1.43 - .2 * b, AV + x * (.28 + a * .32 * (1 - b * .6)), .026)[0], 2, 4, u['redingote'], 'torse')
        M.vert([(1.43, .1, .092, .01), (1.475, .086, .082, .012)], u['redingote'], 'torse', n=14, bouts=(False, False))
    # veste (gilet) blanche visible sous l'habit
    M.nappe(lambda a, b: sf(.945 + .2 * b, AV + (a - .5) * (1.25 - .55 * b), .004)[0], 6, 3, veste, lambda a, b: tw(.945 + .2 * b))
    cu = u.get('cuirasse')
    if cu:
        cz = [(1.03, .17, .135, -.005), (1.10, .172, .142, -.01), (1.22, .195, .165, -.016), (1.33, .2, .158, -.01), (1.40, .17, .125, .0), (1.43, .125, .095, .004)]
        M.vert([(*q, 'torse') for q in cz], cu, mat=ACIER if cu == C['acier'] else (.5, .35), n=20, bouts=(False, False))
        M.vert([(1.02, .176, .141, -.005), (1.045, .172, .137, -.005)], C['rouge'], 'torse', n=18, bouts=(False, False))
        cs = surface(cz)
        if M.detail < 2:
            M.tube([cs(1.045, AV, .004)[0], cs(1.2, AV, .008)[0], cs(1.4, AV, .004)[0]], [.003, .006, .003], cu, 'torse', ACIER, 4)
            for x in (-1, 1):
                M.ruban([(V(.115 * x, -.09, 1.4), V(0, -1, .3)), (V(.13 * x, -.03, 1.45), V(0, 0, 1)), (V(.13 * x, .05, 1.452), V(0, 0, 1)), (V(.115 * x, .1, 1.41), V(0, 1, .3))], .032, C['laiton'], 'torse', LAITON)
            if M.detail == 0:
                for i in range(9):
                    for t in (-1, 1):
                        M.boule(cs(1.06 + i * .04, AV + t * 1.45, .002)[0], .006, C['laiton'], 'torse', LAITON, 5, 3)
    elif u.get('brandebourgs'):
        for i in range(8 if M.detail == 0 else 4):
            z = 1.4 - i * (.04 if M.detail == 0 else .08)
            M.tube([sf(z + .008, AV + t, .005)[0] for t in (-.85, -.4, 0, .4, .85)], .0065, u['brandebourgs'], 'torse', n=4)
    elif u.get('revers'):
        for x in (-1, 1):
            def rv(a, b):
                z = 1.415 - .28 * b
                larg = .5 * math.sin(math.pi * min(1, .32 + b * .62)) ** .7
                return sf(z, AV + x * (.015 + a * larg), .007 + .002 * a)[0]
            M.nappe(rv, 3, 7, u['revers'], lambda a, b: tw(1.415 - .28 * b))
            if M.detail == 0:
                for i in range(6):
                    b = .08 + i * .155
                    M.boule(rv(.78, b) + V(0, -.003, 0), .0068, C['laiton'], 'torse', LAITON, 6, 3)
    else:
        if M.detail == 0:
            for i in range(8):
                M.boule(sf(1.40 - i * .04, AV, .004)[0], .0068, C['laiton'], 'torse', LAITON, 6, 3)
    # basques et retroussis
    lb = u.get('basques', .4)
    if lb and not u.get('redingote'):
        ret = u.get('retroussis', C['rouge'])
        for x in (-1, 1):
            s = 'D' if x < 0 else 'G'
            def bq(a, b):
                # a : 0 = milieu du dos, 1 = bord avant sur la hanche
                ouv = 1.95 - 1.2 * b ** .8
                an = math.pi / 2 - x * (.03 + a * ouv)
                p, n = sf(max(1.06 - lb * b, .9), an, .012 + .055 * b)
                return V(p.x, p.y, 1.06 - lb * b)
            M.nappe(bq, 10, 5, lambda a, b: ret if b > .15 and (a > .8 or a < .1) else u['habit'],
                    lambda a, b: mixe('bassin', 'cuisse' + s, .55 * b))
    # collet et col noir
    M.vert([(1.435, .088, .082, .008), (1.462, .073, .075, .008), (1.512, .066, .073, .004)], u['collet'], 'torse', n=14, bouts=(False, False))
    M.vert([(1.49, .058, .064, .003), (1.522, .056, .065, -.002)], C['noir'], 'torse', n=12, bouts=(False, False))


def buffleteries(M, u):
    sf = surface(TORSE)
    tw = lambda z: mixe('bassin', 'torse', (z - 1.0) / .12)
    bl = u.get('buffle', C['blanc'])
    def bande(t0, t1, z0, z1, off):
        # d'une épaule à la hanche opposée, devant puis derrière
        for dos in (0, 1):
            pts, ws = [], []
            for i in range(9):
                k = i / 8
                z = z0 + (z1 - z0) * k
                a = t0 + (t1 - t0) * k
                p, n = sf(z, a if not dos else -a, off)
                pts.append((p, n)); ws.append(tw(z))
            M.ruban(pts, .05, bl, ws)
            
    e = .016
    if 'giberne' in u['equip']:
        bande(AV + .95, AV - 1.35, 1.425, .97, e)
        M.boite((-.14, .135, .93), (.2, .065, .14), C['noir'], 'bassin', CUIR, Matrix.Rotation(-.55, 3, 'Z'))
        if M.detail == 0:
            M.boule((-.157, .168, .93), (.022, .008, .022), C['laiton'], 'bassin', LAITON, 8, 4)
    if 'sabre' in u['equip'] or 'fourreau' in u['equip']:
        bande(AV - .95, AV + 1.35, 1.425, .97, e + .004)
    if 'fourreau' in u['equip']:
        M.tube([(.19, .05, .95), (.2, .12, .75), (.2, .17, .58)], [.016, .013, .008], C['noir'], 'bassin', CUIR, 5)
    if 'sabre' in u['equip']:
        M.tube([(.19, .03, .97), (.215, .12, .76), (.215, .22, .56), (.21, .28, .46)], [.02, .018, .015, .01], C['noir'], 'bassin', CUIR, 6, .6)
        if u.get('equip_garde', True):
            M.tube([(.19, -.0, 1.05), (.19, .02, .98)], .015, C['laiton'], 'bassin', LAITON, 6)
    if 'sac' in u['equip']:
        M.boite((0, .215, 1.25), (.33, .13, .29), C['vache'], 'torse', (0, .95), ch=.25)
        M.loft([(V(x, .2, 1.435), V(0, .062 * k, 0), V(0, 0, .058 * k), 'torse') for x, k in ((-.19, .8), (-.18, 1), (-.06, 1.03), (.06, 1.03), (.18, 1), (.19, .8))], u.get('manteau', C['capote']), n=10)
        if M.detail < 2:
            for x in (-.1, .1):
                M.ruban([(V(x, .145, 1.49), V(0, 0, 1)), (V(x, .2, 1.498), V(0, 0, 1)), (V(x, .264, 1.45), V(0, 1, 0)), (V(x, .284, 1.38), V(0, 1, 0)), (V(x, .284, 1.12), V(0, 1, 0))], .022, bl, 'torse')
            for x in (-1, 1):
                M.ruban([(V(.13 * x, .1, 1.43), V(0, .3, 1)), (V(.14 * x, .01, 1.462), V(0, 0, 1)), (V(.15 * x, -.085, 1.4), V(0, -1, .5)), (V(.175 * x, -.075, 1.3), V(.6 * x, -1, 0)), (V(.19 * x, .0, 1.2), V(x, 0, 0)), (V(.16 * x, .12, 1.15), V(x, .5, 0))], .03, bl, 'torse')
    if 'ceinture' in u['equip']:
        M.vert([(1.0, .17, .124, .004), (1.05, .164, .12, .003)], u.get('ceinture', bl), 'bassin', CUIR, 18, bouts=(False, False))
        if M.detail == 0:
            M.boite((0, -.122, 1.025), (.05, .012, .045), C['laiton'], 'bassin', LAITON)
    if 'tambour' in u['equip']:
        R = Matrix.Rotation(.3, 4, 'X')
        d = len(M.v)
        M.vert([(-.17, .19, .19), (.17, .19, .19)], C['laiton'], 'bassin', LAITON, 18)
        for z in (-.17, .15):
            M.vert([(z, .2, .2), (z + .035, .2, .2)], C['bleu'] if not u.get('aut') else C['jaune'], 'bassin', n=18, bouts=(False, False))
        M.vert([(.171, .185, .185), (.174, .18, .18)], hexa('#e6dcc2'), 'bassin', n=18)
        if M.detail == 0:
            for i in range(12):
                a = TAU * i / 12
                M.tube([(.2 * math.cos(a), .2 * math.sin(a), .15), (.2 * math.cos(a + .26), .2 * math.sin(a + .26), -.14)], .005, C['blanc'], 'bassin', n=4)
        M.transforme(d, Matrix.Translation((.06, -.34, .82)) @ R)
    if 'sacoche' in u['equip']:
        M.boite((-.2, .07, .93), (.07, .16, .17), C['cuir'], 'bassin', CUIR)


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
    u['arme'](M)
    for extra in u.get('extras', ()):
        extra(M)


TRI = (C['rouge'], C['blanc'], C['bleu'])
NJ = (C['jaune'], C['noir'], C['jaune'])
LIGNE = dict(habit=C['bleu'], revers=C['blanc'], collet=C['rouge'], parements=C['rouge'], culotte=C['blanc'], guetres=C['noir'], cocarde=TRI,
             coiffe='shako', cordon=C['blanc'], equip=('giberne', 'fourreau', 'sac'), arme=fusil)
AUT = dict(habit=C['blancaut'], collet=C['rouge'], parements=C['rouge'], retroussis=C['rouge'], culotte=C['blancaut'], guetres=C['noir'], cocarde=NJ,
           coiffe='casque_aut', equip=('giberne', 'fourreau', 'sac'), arme=fusil, pattes=C['rouge'], aut=True, basques=.3, moustache=True)


def sans(d, *k):
    return {a: b for a, b in d.items() if a not in k}


SOLDATS = {
    'fusilier': {**LIGNE, 'pompon': C['bleuciel']},
    'voltigeur': {**LIGNE, 'collet': C['jaune'], 'epaulettes': C['vert'], 'plumet': (C['vert'], C['jaune']), 'cordon': C['vert'], 'equip': ('giberne', 'sabre', 'sac'), 'moustache': True},
    'garde': {**LIGNE, 'collet': C['bleu'], 'parements': C['rouge'], 'epaulettes': C['rouge'], 'coiffe': 'ourson', 'equip': ('giberne', 'sabre', 'sac'), 'moustache': True,
              'guetres': C['blanc'], 'manteau': C['bleu'], 'basques': .48},
    'officier': {**LIGNE, 'epaulettes': C['or_'], 'bottes': 'souples', 'coiffe': 'bicorne', 'galon_or': True, 'equip': ('ceinture',), 'arme': lame, 'gants': C['blanc'], 'basques': .48},
    'porte_aigle': {**LIGNE, 'epaulettes': C['or_'], 'plumet': (C['rouge'], None), 'equip': ('sabre',), 'arme': hampe, 'moustache': True, 'gants': C['blanc']},
    'tambour': {**LIGNE, 'epaulettes': C['rouge'], 'plumet': (C['rouge'], None), 'equip': ('sabre', 'tambour'), 'arme': baguettes},
    'artilleur': {**LIGNE, 'revers': C['bleu'], 'collet': C['bleu'], 'culotte': C['bleu'], 'veste': C['bleu'], 'epaulettes': C['rouge'], 'plumet': (C['rouge'], None), 'cordon': C['rouge'],
                  'equip': ('sabre', 'sacoche'), 'arme': ecouvillon, 'moustache': True},
    'pointeur': {**LIGNE, 'revers': C['bleu'], 'collet': C['bleu'], 'culotte': C['bleu'], 'veste': C['bleu'], 'epaulettes': C['rouge'], 'pompon': C['rouge'],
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
                   'arme': lambda M: lame(M, True), 'robe': 'noir', 'schabraque': (C['bleu'], C['blanc'])},
    'hussard': {**CAVALIER, 'habit': C['vertchass'], 'revers': None, 'brandebourgs': C['jaune'], 'collet': C['rouge'], 'parements': C['rouge'], 'culotte': C['rouge'], 'bottes': 'souples',
                'coiffe': 'shako', 'cordon': C['jaune'], 'plumet': (C['vert'], C['rouge']), 'basques': 0, 'ceinture': C['carmin'], 'robe': 'bai', 'schabraque': (C['vertchass'], C['jaune'])},
    'napoleon': {**CAVALIER, 'habit': C['vertchass'], 'collet': C['rouge'], 'parements': C['rouge'], 'epaulettes': None, 'coiffe': 'bicorne_bataille', 'bottes': 'fortes', 'redingote': hexa('#8f9192'),
                 'moustache': False, 'arme': lambda M: None, 'extras': (lunette,), 'robe': 'gris', 'schabraque': (C['carmin'], C['or_'])},
    'a_cuirassier': {**AUT, 'coiffe': 'casque_aut', 'cuirasse': hexa('#2b2d31'), 'bottes': 'fortes', 'equip': ('ceinture',), 'gants': C['blanc'], 'crispins': True, 'basques': .2,
                     'arme': lambda M: lame(M, True), 'robe': 'bai', 'schabraque': (C['rouge'], C['jaune'])},
    'a_hussard': {**AUT, 'habit': C['bleuciel'], 'brandebourgs': C['jaune'], 'collet': C['bleuciel'], 'parements': C['bleuciel'], 'culotte': C['bleu'], 'coiffe': 'shako', 'cordon': C['jaune'],
                  'plumet': (C['noir'], C['jaune']), 'bottes': 'souples', 'basques': 0, 'equip': ('ceinture',), 'ceinture': C['jaune'], 'arme': lame, 'robe': 'alezan', 'schabraque': (C['rouge'], C['jaune'])},
}
