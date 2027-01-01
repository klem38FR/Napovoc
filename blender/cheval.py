"""Le cheval de selle et son harnachement."""
from atelier import *
from homme import C, mixe, melange


def M_lisse(p, n=3):
    """Arrondit une polyligne."""
    r = []
    for i in range(len(p) - 1):
        a, b, c, d = (p[max(0, min(len(p) - 1, i + k))] for k in (-1, 0, 1, 2))
        r += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in (k / n for k in range(n))]
    return r + [p[-1]]


OS_CHEVAL = {
    'c_corps': ((0, .1, 1.2), (0, -.4, 1.2), 'racine'),
    'c_cou': ((0, -.52, 1.32), (0, -.93, 1.82), 'c_corps'),
    'c_tete': ((0, -.93, 1.84), (0, -1.32, 1.52), 'c_cou'),
    'c_queue': ((0, .8, 1.38), (0, .93, 1.05), 'c_corps'),
    'c_queue2': ((0, .93, 1.05), (0, .96, .6), 'c_queue'),
}
for s, x in (('D', -1), ('G', 1)):
    OS_CHEVAL.update({
        'c_av1' + s: ((.15 * x, -.47, 1.0), (.145 * x, -.50, .53), 'c_corps'),
        'c_av2' + s: ((.145 * x, -.50, .53), (.14 * x, -.48, .15), 'c_av1' + s),
        'c_av3' + s: ((.14 * x, -.48, .15), (.14 * x, -.54, .02), 'c_av2' + s),
        'c_ar1' + s: ((.15 * x, .52, 1.02), (.145 * x, .74, .57), 'c_corps'),
        'c_ar2' + s: ((.145 * x, .74, .57), (.145 * x, .69, .15), 'c_ar1' + s),
        'c_ar3' + s: ((.145 * x, .69, .15), (.145 * x, .63, .02), 'c_ar2' + s),
    })
ROBES = {  # corps, extrémités, crins
    'bai': ('#5e3319', '#2a1c13', '#1d1611'), 'noir': ('#40322b', '#211a17', '#191412'),
    'alezan': ('#7d431f', '#6a381b', '#8a5730'), 'gris': ('#cfcbc3', '#8f8b86', '#b9b5ae'),
}


def cheval(M, u):
    rb, ext, crin = (hexa(h) for h in ROBES[u['robe']])
    d0, f0 = len(M.v), len(M.f)
    # volumes de travail, toujours denses, fondus ensuite en une seule peau
    D, M.detail = M.detail, 0
    clair = melange(rb, hexa('#c9a184') if u['robe'] != 'gris' else hexa('#8f8d8a'), .16)
    corps = [(-.80, 1.215, .06, .10), (-.75, 1.20, .135, .195), (-.64, 1.18, .195, .275), (-.45, 1.175, .222, .315), (-.25, 1.175, .248, .315), (0, 1.165, .268, .310),
             (.22, 1.185, .268, .288), (.42, 1.235, .262, .272), (.6, 1.255, .245, .262), (.74, 1.245, .190, .22), (.84, 1.245, .09, .12)]
    M.loft(M.lisse([(V(0, y, z), V(l, 0, 0), V(0, 0, h), 'c_corps') for y, z, l, h in corps], 2), rb, n=20, p=2.15)
    enc = [((0, -.46, 1.24), .185, .30, 0), ((0, -.60, 1.36), .150, .265, .25), ((0, -.73, 1.51), .112, .215, .7), ((0, -.835, 1.665), .086, .168, 1), ((0, -.915, 1.79), .072, .125, 1), ((0, -.95, 1.86), .060, .085, 1)]
    M.loft(M.lisse([(c, V(l, 0, 0), V(0, .8, .6).normalized() * h, mixe('c_corps', 'c_cou', k)) for c, l, h, k in enc], 2), rb, n=16)
    ax = V(0, -.39, -.33).normalized(); nr = V(0, ax.z, -ax.y); o = V(0, -.95, 1.845)
    tt = [(-.07, .045, .055, .0), (-.02, .072, .10, .0), (.05, .083, .128, -.006), (.11, .082, .130, -.008), (.18, .068, .108, .0), (.26, .054, .084, .008), (.34, .048, .068, .010), (.41, .050, .064, .006), (.465, .050, .060, .002), (.505, .036, .042, -.004)]
    M.loft(M.lisse([(o + ax * k + nr * e, V(l, 0, 0), nr * h, 'c_tete', rb if k < .3 else melange(rb, ext, .8)) for k, l, h, e in tt], 2), rb, n=16)
    for s, x in (('D', -1), ('G', 1)):
        a, b, c = ('c_av%d%s' % (i, s) for i in (1, 2, 3))
        M.loft(M.lisse([(V(.118 * x, -.45, 1.30), V(.085, 0, 0), V(0, .17, 0), 'c_corps'), (V(.142 * x, -.475, 1.10), V(.092, 0, 0), V(0, .165, 0), {'c_corps': .8, a: .2}), (V(.152 * x, -.478, .97), V(.079, 0, 0), V(0, .122, 0), {'c_corps': .35, a: .65}),
                (V(.152 * x, -.482, .84), V(.060, 0, 0), V(0, .084, 0), a), (V(.147 * x, -.492, .68), V(.044, 0, 0), V(0, .055, 0), a),
                (V(.145 * x, -.503, .56), V(.045, 0, 0), V(0, .054, 0), {a: .6, b: .4}, ext), (V(.145 * x, -.503, .51), V(.043, 0, 0), V(0, .051, 0), {a: .35, b: .65}, ext), (V(.143 * x, -.492, .43), V(.031, 0, 0), V(0, .038, 0), b, ext),
                (V(.141 * x, -.485, .27), V(.028, 0, 0), V(0, .036, 0), b, ext), (V(.14 * x, -.480, .175), V(.037, 0, 0), V(0, .047, 0), {b: .6, c: .4}, ext),
                (V(.14 * x, -.505, .11), V(.034, 0, 0), V(0, .041, 0), c, ext), (V(.14 * x, -.522, .07), V(.040, 0, 0), V(0, .050, 0), c, ext)], 3), rb, n=12)
        a, b, c = ('c_ar%d%s' % (i, s) for i in (1, 2, 3))
        M.loft(M.lisse([(V(.118 * x, .52, 1.32), V(.125, 0, 0), V(0, .245, 0), 'c_corps'), (V(.148 * x, .54, 1.12), V(.112, 0, 0), V(0, .235, -.02), {'c_corps': .7, a: .3}), (V(.158 * x, .555, .95), V(.095, 0, 0), V(0, .185, -.03), {'c_corps': .2, a: .8}),
                (V(.155 * x, .61, .80), V(.068, 0, 0), V(0, .118, -.03), a), (V(.147 * x, .69, .67), V(.046, 0, 0), V(0, .076, -.03), a),
                (V(.145 * x, .742, .59), V(.042, 0, 0), V(0, .067, .01), {a: .6, b: .4}, ext), (V(.145 * x, .735, .52), V(.040, 0, 0), V(0, .058, 0), {a: .2, b: .8}, ext), (V(.145 * x, .720, .43), V(.034, 0, 0), V(0, .044, 0), b, ext),
                (V(.145 * x, .705, .27), V(.030, 0, 0), V(0, .039, 0), b, ext), (V(.145 * x, .692, .175), V(.039, 0, 0), V(0, .049, 0), {b: .6, c: .4}, ext),
                (V(.145 * x, .662, .11), V(.034, 0, 0), V(0, .042, 0), c, ext), (V(.145 * x, .645, .07), V(.040, 0, 0), V(0, .050, 0), c, ext)], 3), rb, n=12)
        M.loft(M.lisse([(V(.043 * x, -.905, 1.875), V(.027, 0, 0), V(0, .022, 0), 'c_tete'), (V(.053 * x, -.915, 1.935), V(.029, 0, 0), V(0, .018, 0), 'c_tete'), (V(.056 * x, -.930, 1.99), V(.021, 0, 0), V(0, .014, 0), 'c_tete'), (V(.050 * x, -.945, 2.035), V(.007, 0, 0), V(0, .006, 0), 'c_tete')], 2), rb, n=10)
    # muscles, arcades, ganaches, naseaux
    bosses = [(o + ax * .06 + nr * -.055 + V(.07 * x, 0, 0), .06, V(.012 * x, 0, 0)) for x in (-1, 1)] + [(o + ax * .10 + nr * .07 + V(.065 * x, 0, 0), .035, V(.012 * x, 0, .006)) for x in (-1, 1)]
    bosses += [(o + ax * .28 + V(.055 * x, 0, 0), .06, V(-.008 * x, 0, 0)) for x in (-1, 1)] + [(V(.22 * x, -.50, 1.18), .13, V(.022 * x, -.008, 0)) for x in (-1, 1)] + [(V(.25 * x, -.33, 1.25), .09, V(-.014 * x, 0, 0)) for x in (-1, 1)]
    bosses += [(V(.25 * x, .62, 1.12), .17, V(.022 * x, .012, 0)) for x in (-1, 1)] + [(V(.27 * x, .33, 1.13), .10, V(-.020 * x, 0, 0)) for x in (-1, 1)] + [(V(.09 * x, -.76, 1.20), .08, V(.006 * x, -.030, 0)) for x in (-1, 1)] + [(V(0, -.79, 1.20), .035, V(0, .022, 0))]
    M.sculpte(d0, bosses)
    for i in range(d0, len(M.v)):       # ventre, flancs et poitrail un peu plus clairs
        p = M.v[i]
        if M.c[i] == rb: M.c[i] = melange(rb, clair, max(0, min(1, (1.12 - p.z) * 4)) if p.z > .7 and abs(p.y) < .6 else 0)
    M.detail = D
    M.peau_ = (d0, f0)
    M.fond(d0, f0, .017, [3600, 1500, 620][D])
    # balzanes et liste
    if u.get('balzanes', u['robe'] in ('bai', 'alezan')):
        for i in range(d0, len(M.v)):
            p = M.v[i]; k = max(0, min(1, (.24 - p.z) * 14)) * (1 if (p.y > 0 and p.x > 0) or (u['robe'] == 'alezan' and p.y < 0 and p.x < 0) else 0)
            q = p - o; t = q.dot(ax); h = q.dot(nr)
            if .06 < t < .40 and h > .03: k = max(k, max(0, 1 - abs(p.x) / (.030 - .03 * abs(t - .15))) ** .5)
            M.c[i] = melange(M.c[i], hexa('#d8d0c4'), k)
    # sabots
    for x in (-1, 1):
        for y, cx, os_ in ((-.522, .14, 'c_av3'), (.645, .145, 'c_ar3')):
            w = os_ + ('D' if x < 0 else 'G')
            M.loft([(V(cx * x, y, .088), V(.041, 0, 0), V(0, .050, 0), w), (V(cx * x, y - .006, .05), V(.046, 0, 0), V(0, .057, 0), w), (V(cx * x, y - .014, .0), V(.054, 0, 0), V(0, .067, 0), w)], hexa('#2a2420'), mat=CUIR, n=12)
    if M.detail < 2:
        for x in (-1, 1):
            e = o + ax * .105 + nr * .052 + V(.079 * x, 0, 0)
            M.boule(e, (.010, .019, .016), hexa('#0e0806'), 'c_tete', (0, .15), 8, 5)
            if M.detail == 0: M.tube([e + ax * -.024 + V(.002 * x, 0, 0), e + nr * .015 + V(.006 * x, 0, 0), e + ax * .022 + V(.002 * x, 0, 0)], .0045, melange(rb, (0, 0, 0), .35), 'c_tete', n=4)
            M.boule(o + ax * .462 + nr * .020 + V(.044 * x, 0, 0), (.008, .013, .016), hexa('#0d0908'), 'c_tete', n=7, m=4)
        M.tube([o + ax * .478 + V(-.046, 0, 0) - nr * .026, o + ax * .520 - nr * .018, o + ax * .478 + V(.046, 0, 0) - nr * .026], .0042, hexa('#120c0a'), 'c_tete', n=4)
    # crinière : nappes de mèches tombant du même côté
    cr = [V(0, -.945, 1.945), V(0, -.86, 1.90), V(0, -.745, 1.775), V(0, -.60, 1.625), V(0, -.46, 1.535), V(0, -.36, 1.495)]
    fonce, gris = melange(crin, (0, 0, 0), .25), melange(crin, rb, .28)
    n_l = {0: 54, 1: 18, 2: 7}[M.detail]
    for i in range(n_l):
        k = i / (n_l - 1) * 4.99; j = int(k); p = cr[j].lerp(cr[j + 1], k - j); tg = (cr[j + 1] - cr[j]).normalized()
        L = (.27 - .02 * abs(k - 2.3)) * (.85 + .3 * M.rng.random()); ep = tg * (.021 if M.detail == 0 else .05 if M.detail == 1 else .11)
        w = mixe('c_cou', 'c_corps', max(0, min(1, (k - 3.1) / 2)))
        lw = .088 + .010 * max(0, k - 1.5) + .012 * M.rng.random(); dy = .03 * (M.rng.random() - .3)
        M.loft([(p + V(-.012, 0, -.03), ep, V(0, 0, .014), w), (p + V(.02, 0, .004), ep, V(.006, 0, .010), w), (p + V(lw * .8, .01 + dy * .3, -.07), ep * 1.05, V(.009, 0, 0), w), (p + V(lw + .012, .02 + dy, -L * .7), ep * .8, V(.007, 0, 0), w), (p + V(lw + .010, .03 + dy * 1.4, -L), ep * .15, V(.002, 0, 0), w)], [crin, fonce, gris][i % 3], n=5)
    for i in range({0: 7, 1: 3, 2: 1}[M.detail]):
        x = (i - 3) * .011 if M.detail == 0 else (i - 1) * .02 if M.detail == 1 else 0
        M.loft([(V(x * .5, -.925, 1.94), V(.012, 0, 0), V(0, .018, 0), 'c_tete'), (o + ax * .02 + nr * .118 + V(x, 0, 0), V(.012, 0, 0), nr * .010, 'c_tete'), (o + ax * (.13 + .03 * M.rng.random()) + nr * .125 + V(x * 1.3, 0, 0), V(.002, 0, 0), nr * .003, 'c_tete')], [crin, fonce, gris][i % 3], n=5)
    # queue
    q = [(0, .80, 1.385), (0, .895, 1.375), (0, .955, 1.22), (0, .985, 1.02), (0, .99, .80), (0, .975, .60), (0, .955, .44)]
    wq = ['c_corps', 'c_queue', 'c_queue', {'c_queue': .4, 'c_queue2': .6}, 'c_queue2', 'c_queue2', 'c_queue2']
    M.tube(q, [.032, .044, .058, .068, .066, .048, .008], crin, wq, n=10)
    if M.detail == 0:
        for i in range(22):
            a = TAU * i / 22; cx, cy = math.cos(a), math.sin(a); L = .9 + .22 * M.rng.random()
            M.tube([V(*c) * V(1, 1, 1) + V(cx * r, cy * r, 0) + V(0, 0, -(L - 1) * .5 * (t > 3) * (t - 3)) for t, (c, r) in enumerate(zip(q[1:], (.040, .057, .069, .070, .058, .030)))], [.008, .012, .014, .014, .011, .002], [crin, fonce, gris][i % 3], wq[1:], n=4)
    harnais(M, u)


def harnais(M, u):
    d0, f0 = M.peau_
    bvh = BVHTree.FromPolygons(M.v, [f for f in M.f[f0:] if max((M.v[i] - V(0, 0, 1.15)).length for i in f) < 1.05])
    def hors(p, e):
        """Écarte un point de la robe du cheval d'au moins e."""
        q, n, _, _ = bvh.find_nearest(p)
        k = (p - q).dot(n)
        return p + n * (e - k) if k < e else p
    def colle(p, e):
        q, n, _, _ = bvh.find_nearest(V(*p)); return q + n * e
    w = 'c_corps'
    fond, galon = u['schabraque']
    pr = [(-.5, 1.19, .225, .327), (-.25, 1.18, .25, .325), (0, 1.17, .268, .318), (.22, 1.19, .268, .3), (.42, 1.23, .265, .285), (.6, 1.245, .24, .265), (.72, 1.245, .19, .22)]
    ys = [q[0] for q in pr]

    def dos(y, t, off):
        z, l, h = (float(np.interp(y, ys, [q[i] for q in pr])) for i in (1, 2, 3))
        return V((l + off) * math.sin(t), y, z + (h + off) * math.cos(t))
    # schabraque galonnée, pointe arrière tombante
    def sch(a, b):
        y = -.36 + a * 1.0
        if u.get('pointe'): y += .26 * max(0, a - .5) * 2 * abs(2 * b - 1) ** 2      # schabraque à pointes
        t = (b - .5) * 2 * (1.42 + (.95 if u.get('pointe') else .5) * max(0, a - .5))
        return hors(dos(y, t, .016 + .006 * math.sin(a * 16) * abs(2 * b - 1)), .013)
    nb = 22
    M.nappe(sch, 20, nb, lambda a, b: galon if (a < .05 or .87 < a < .95 or .045 < b < .115 or .885 < b < .955) else fond, w)
    if M.detail < 2 and not u.get('pointe'):     # grenade ou chiffre dans l'angle
        for x in (-1, 1):
            p = sch(.74, .5 + .33 * x); M.boule(p + V(.006 * x, 0, 0), (.008, .030, .030), galon, w, n=8, m=4)
            for k in (-1, 0, 1): M.tube([p + V(.008 * x, 0, .02), p + V(.006 * x, .028 * k, .07)], [.010, .002], galon, w, n=4)
    mt = u.get('mouton')
    if mt:       # peau de mouton sur la selle, bord festonné
        d = len(M.v)
        M.nappe(lambda a, b: hors(dos(-.40 + .74 * a, (b - .5) * 2 * 1.28, .034 + .05 * math.exp(-((a - .5) / .4) ** 2) * (1 - abs(2 * b - 1) ** 2)), .028), 22, 24, lambda a, b: mt if .05 < a < .95 and .04 < b < .96 else fond if b > 0 else galon, w, (0, .95))
        for i in range(d, len(M.v)):
            k = M.rng.random(); M.c[i] = melange(mt, hexa('#a89f8c'), .5 * k)
            if M.detail < 2: M.v[i] = M.v[i] + V(0, 0, .010 * (k - .5)) + V(M.v[i].x, 0, 0) * (.05 * (k - .5))
    # selle, portemanteau, fontes
    M.loft([(V(0, -.24, 1.57), V(.1, 0, 0), V(0, 0, .05), w), (V(0, -.2, 1.55), V(.16, 0, -.0), V(0, 0, .05), w), (V(0, 0, 1.515), V(.19, 0, 0), V(0, 0, .045), w),
            (V(0, .2, 1.54), V(.17, 0, 0), V(0, 0, .05), w), (V(0, .26, 1.575), V(.1, 0, 0), V(0, 0, .035), w)], C['cuir'], mat=CUIR, n=10)
    M.loft([(V(x, .38, 1.59), V(0, .085 * k, 0), V(0, 0, .085 * k), w, galon if abs(x) > .29 else fond) for x, k in ((-.32, .85), (-.3, 1), (-.28, 1), (0, 1), (.28, 1), (.3, 1), (.32, .85))], fond, n=10)
    for x in (-1, 1):
        M.tube([(.13 * x, -.3, 1.6), (.22 * x, -.36, 1.42), (.26 * x, -.38, 1.3)], [.055, .05, .035], C['ours'], w, CUIR, 7)
        if M.detail < 2:
            M.ruban([(V(.27 * x, -.05, 1.45), V(x, 0, 0)), (V(.33 * x, -.08, 1.2), V(x, 0, 0)), (V(.35 * x, -.1, .9), V(x, 0, 0))], .03, C['noir'], w)
            M.tube([(.35 * x - .05, -.1, .8), (.35 * x - .05, -.1, .87), (.35 * x, -.1, .92), (.35 * x + .05, -.1, .87), (.35 * x + .05, -.1, .8), (.35 * x - .05, -.1, .8)], .008, C['acier'], w, ACIER, 5)
    # sangles, poitrail, bride, rênes
    an = []
    if M.detail < 2:
        sg = [dos(-.18, .3 + i * (TAU - .6) / 22, .0) for i in range(23)]
        M.ruban([(hors(p, .007), p - V(0, p.y, 1.17)) for p in sg], .06, C['noir'], w)
        pt = [(-.27, -.28, 1.34), (-.27, -.42, 1.30), (-.24, -.56, 1.26), (-.17, -.70, 1.22), (-.08, -.80, 1.19), (0, -.83, 1.18), (.08, -.80, 1.19), (.17, -.70, 1.22), (.24, -.56, 1.26), (.27, -.42, 1.30), (.27, -.28, 1.34)]
        cp = [colle(p, .006) for p in pt]
        M.tube(M_lisse(cp), .013, C['noir'], w, CUIR, 5, .6)
        M.boule(colle((0, -.83, 1.18), .012), (.03, .012, .03), C['laiton'], w, LAITON, 8, 3)
        ax = V(0, -.39, -.33).normalized(); nr = V(0, ax.z, -ax.y); o = V(0, -.95, 1.845)
        for k, l, h in ((.3, .057, .084), (.03, .086, .127)):
            M.loft([(o + ax * (k - .012), V(l, 0, 0), nr * h, 'c_tete'), (o + ax * (k + .012), V(l, 0, 0), nr * (h - .003), 'c_tete')], C['noir'], mat=CUIR, n=10, bouts=(False, False))
        for x in (-1, 1):
            M.tube([o + ax * .03 + V(.088 * x, 0, 0), o + ax * .3 + V(.06 * x, 0, 0), o + ax * .4 + V(.055 * x, 0, 0) - nr * .01], .008, C['noir'], 'c_tete', CUIR, 4)
            M.boule(o + ax * .4 + V(.057 * x, 0, 0), .017, C['laiton'], 'c_tete', LAITON, 6, 3)
            p, q = o + ax * .4 + V(.06 * x, 0, 0), V(.2 + .01 * x, -.03, .83)
            M.loft([(p, V(.007, 0, 0), V(0, 0, .007), 'c_tete'), (q, V(.007, 0, 0), V(0, 0, .007), 'mainG')], C['noir'], mat=CUIR, n=4)
