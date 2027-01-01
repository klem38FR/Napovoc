"""Matériel d'artillerie, village, arbres."""
from atelier import *
from homme import C


def canon(M, bois):
    """Pièce de 12 inspirée du système Gribeauval, sans les roues (objet séparé)."""
    w, br = 'x', hexa('#97702f')
    z = 1.1
    prof = [(.98, .03), (.95, .05), (.9, .035), (.87, .06), (.84, .165), (.78, .175), (.76, .155), (.4, .15), (.38, .162), (.34, .162), (.32, .14), (-.15, .132), (-.17, .145), (-.21, .145), (-.23, .118), (-1.05, .1), (-1.07, .108),
            (-1.12, .108), (-1.16, .1), (-1.24, .135), (-1.3, .128), (-1.3, .065)]
    if M.detail: prof = [q for i, q in enumerate(prof) if i in (0, 3, 4, 7, 10, 14, 15, 19, 20, 21)]
    M.loft([(V(0, y, z + (-y) * .03), V(r, 0, 0), V(0, 0, r)) for y, r in prof], br, w, (.85, .36), 32)
    M.loft([(V(0, -1.302, z + .039), V(.064, 0, 0), V(0, 0, .064)), (V(0, -1.303, z + .039), V(.01, 0, 0), V(0, 0, .01))], hexa('#0b0a09'), w, n=12)
    M.tube([(-.32, .06, z - .03), (.32, .06, z - .03)], .055, br, w, (.85, .32), 10)
    if M.detail == 0:
        for x in (-.05, .05):
            M.tube([(x, -.12, z + .13), (x, -.08, z + .2), (x, .1, z + .2), (x, .14, z + .14)], .018, br, w, (.85, .32), 6)
    # flasques de l'affût
    for x in (-1, 1):
        X = lambda y: x * (.19 + .05 * max(0, (y - .2) / 2.2))
        fl = [(-.42, .93, .16), (-.2, .98, .2), (.1, .96, .2), (.5, .84, .17), (1.0, .68, .145), (1.6, .43, .12), (2.2, .17, .1), (2.45, .09, .08)]
        M.loft([(V(X(y), y, zz), V(.045, 0, 0), V(0, 0, h)) for y, zz, h in fl], bois, w, BOIS, 8, p=8)
        for y, zz, h in ((-.3, .96, .19), (.35, .88, .185), (1.3, .555, .135)):
            M.boite((X(y), y, zz), (.1, .06, h * 2.06), C['noir'], w, (.6, .5))
        M.tube([(x * .2, -.1, 1.19), (x * .27, .06, 1.17), (x * .2, .2, 1.17)], .03, C['noir'], w, (.6, .5), 6)
    for y, zz in ((.4, .82), (1.2, .58), (2.1, .2)):
        M.boite((0, y, zz), (.42, .12, .13), bois, w, BOIS)
    M.tube([(0, .68, .75), (0, .7, z - .17)], .03, C['fer'], w, ACIER, 8)
    M.boite((0, -.02, .735), (1.25, .16, .17), bois, w, BOIS)
    M.tube([(-.86, -.02, .735), (.86, -.02, .735)], .045, C['fer'], w, ACIER, 8)
    M.tube([(-.28, 2.05, .36), (-.34, 2.5, .48)], .03, bois, w, BOIS, 6)
    M.tube([(.28, 2.05, .36), (.34, 2.5, .48)], .03, bois, w, BOIS, 6)
    M.vert([(.50, .1, .1, -.45), (.74, .13, .13, -.45)], C['bois'], w, BOIS, 16)
    for zz, r in ((.54, .108), (.69, .126)): M.vert([(zz, r, r, -.45), (zz + .022, r + .003, r + .003, -.45)], C['fer'], w, ACIER, 16, bouts=(False, False))
    if M.detail: return
    M.tube([(-.13, -.45, .72), (-.10, -.45, .80), (0, -.45, .84), (.10, -.45, .80), (.13, -.45, .72)], .008, C['fer'], w, ACIER, 5)
    # lumière, guidon, armes gravées et listels du tube
    M.boule((0, .74, z + .140), (.018, .018, .010), C['noir'], w, n=8, m=4)
    M.boule((0, -1.25, z + .175), (.012, .03, .014), br, w, (.85, .36), 7, 4)
    for y, r in ((.58, .153), (.12, .1385), (-.55, .1115)):
        M.loft([(V(0, y + e, z - y * .03), V(r + h, 0, 0), V(0, 0, r + h)) for e, h in ((-.02, -.002), (-.010, .007), (.010, .007), (.02, -.002))], br, w, (.85, .36), 32, bouts=(False, False))
    M.boule((0, .48, z + .142), (.05, .06, .012), br, w, (.85, .36), 10, 4)
    # têtes de boulons et chaînes des flasques
    for x in (-1, 1):
        for y, zz, h in ((-.3, .96, .19), (.35, .88, .185), (1.3, .555, .135)):
            X = x * (.19 + .05 * max(0, (y - .2) / 2.2) + .052)
            for dz in (-.6, 0, .6): M.boule((X, y, zz + dz * h), (.008, .016, .016), hexa('#2a2b2e'), w, (.6, .5), 7, 3)
        ch = [V(x * .262, .55 + i * .055, .80 - .05 * i * .33 - .11 * math.sin(math.pi * i / 13)) for i in range(14)]
        for i, (a, b) in enumerate(zip(ch, ch[1:])): M.tube([a, b], .010 if i % 2 else .006, C['fer'], w, ACIER, 5)
        M.tube([(x * .25, 1.75, .40), (x * .30, 1.78, .42), (x * .30, 1.86, .38), (x * .25, 1.88, .35)], .010, C['fer'], w, ACIER, 5)   # crochets à bricole
    # coffret à munitions entre les flasques, à couvercle en toit
    M.boite((0, 1.02, .76), (.30, .46, .20), bois, w, BOIS, Matrix.Rotation(-.30, 3, 'X'))
    M.loft([(V(0, 1.02 + dy, .875 - .31 * dy), V(.17, 0, 0), V(0, .01, .055)) for dy in (-.24, .24)], bois, w, BOIS, 6)
    for dy in (-.14, .14): M.boite((0, 1.02 + dy, .78 - .31 * dy), (.312, .035, .215), C['noir'], w, (.6, .5), Matrix.Rotation(-.30, 3, 'X'))
    # vis de pointage et cordage de prolonge enroulé
    for k in range(4): M.tube([V(.07 * math.cos(k * TAU / 4), .69 + .07 * math.sin(k * TAU / 4), .80), V(0, .69, .80)], .010, C['laiton'], w, LAITON, 5)
    co = [V(.13 * math.cos(t * TAU / 12) * (1 + .03 * (t // 12)), 1.55 + .22 * math.sin(t * TAU / 12) * (1 + .03 * (t // 12)), .56 - .11 * math.sin(t * TAU / 12) + .016 * (t // 12)) for t in range(37)]
    M.tube(co, .013, C['chanvre'], w, n=5)
    # anneau de crosse
    M.tube([(0 + .05 * math.cos(t), 2.5 + .05 * math.sin(t), .09) for t in [i * TAU / 10 for i in range(11)]], .012, C['fer'], w, ACIER, 5)
    M.boite((0, 2.38, .10), (.44, .12, .10), bois, w, BOIS)


def roue(M, bois):
    """Roue de 1,46 m, axe X, centrée à l'origine, avec écuanteur."""
    w, R = 'x', .735
    n = 12
    N = 42 if M.detail == 0 else 18 if M.detail == 1 else 12
    for r0, r1, l, co, mt in ((R - .1, R - .012, .035, bois, BOIS), (R - .014, R, .04, C['fer'], ACIER)):
        prec = prem = None
        for i in range(N):
            a = TAU * i / N
            d = V(0, math.cos(a), math.sin(a))
            ids = [M.add(d * r + V(x, 0, 0), co, mt, w) for r, x in ((r0, -l), (r1, -l), (r1, l), (r0, l))]
            if prec:
                for k in range(4): M.f.append((prec[k], prec[(k + 1) % 4], ids[(k + 1) % 4], ids[k]))
            else: prem = ids
            prec = ids
        for k in range(4): M.f.append((prec[k], prec[(k + 1) % 4], prem[(k + 1) % 4], prem[k]))
    for i in range(n):
        a = TAU * (i + .5) / n
        M.tube([(.05, .06 * math.cos(a), .06 * math.sin(a)), (0, (R - .09) * math.cos(a), (R - .09) * math.sin(a))], [.032, .024], bois, w, BOIS, 6)
    M.loft([(V(x, 0, 0), V(0, r, 0), V(0, 0, r)) for x, r in ((-.13, .075), (-.05, .11), (.06, .115), (.2, .075), (.22, .05))], bois, w, BOIS, 12)
    M.tube([(.19, 0, 0), (.235, 0, 0)], .06, C['fer'], w, ACIER, 10)
    if M.detail == 0:
        for x, r in ((-.10, .093), (.10, .104), (.17, .085)): M.loft([(V(x - .012, 0, 0), V(0, r, 0), V(0, 0, r)), (V(x + .012, 0, 0), V(0, r, 0), V(0, 0, r))], C['fer'], w, ACIER, 14, bouts=(False, False))
        for i in range(6):       # liens de fer aux joints des jantes, et clous
            a = TAU * i / 6; d, e = V(0, math.cos(a), math.sin(a)), V(0, -math.sin(a), math.cos(a))
            for x in (-1, 1): M.loft([(d * (R - .055) + e * t + V(.036 * x, 0, 0), V(.004, 0, 0), d * .040) for t in (-.05, .05)], C['noir'], w, (.6, .5), 6)


def caisson(M, bois):
    w = 'x'
    M.boite((0, 0, 1.0), (.55, 1.9, .5), bois, w, BOIS)
    M.loft([(V(0, y, 1.25), V(.32, 0, 0), V(0, 0, .19)) for y in (-1.0, 1.0)], bois, w, BOIS, 6)
    for y in (-.6, .6): M.boite((0, y, 1.02), (.58, .07, .54), C['noir'], w, (.6, .5))
    M.boite((0, 0, .7), (.3, 3.3, .1), bois, w, BOIS)
    M.boite((0, .55, .7), (1.5, .12, .12), bois, w, BOIS); M.boite((0, -.95, .7), (1.5, .12, .12), bois, w, BOIS)
    M.tube([(0, -1.6, .7), (0, -3.6, .75)], .05, bois, w, BOIS, 6)
    for x in (-.78, .78):
        for y in (.55, -.95):
            d = len(M.v); roue(M, bois)
            M.transforme(d, Matrix.Translation((x, y, .735)) @ (Matrix.Rotation(math.pi, 4, 'Z') if x < 0 else Matrix.Identity(4)))


TUILE, CREPI, PIERRE, COLOMB = hexa('#8a4a33'), hexa('#d8cbb0'), hexa('#a39c8d'), hexa('#4a3324')


def toit(M, L, P, z, h, deb, coul=TUILE, ep=.14):
    """Toit à deux pans, faîtage selon X, avec rangs de tuiles."""
    for s in (-1, 1):
        nr = 9
        for i in range(nr):
            a, b = i / nr, (i + 1) / nr + .015
            f = lambda k, o: V(0, s * (P / 2 + deb) * (1 - k), z - deb * h / (P / 2) + (h + deb * h / (P / 2)) * k + o)
            nx = 14 if M.detail == 0 else 2
            for j in range(nx):
                x0, x1 = -L / 2 - deb + (L + 2 * deb) * j / nx, -L / 2 - deb + (L + 2 * deb) * (j + 1) / nx
                k = .8 + .35 * M.rng.random()
                c = tuple(q * k for q in coul)
                ids = [M.add(f(a, ep) + V(x0, 0, 0), c, MAT, 'x'), M.add(f(a, ep) + V(x1, 0, 0), c, MAT, 'x'), M.add(f(b, ep - .05) + V(x1, 0, 0), c, MAT, 'x'), M.add(f(b, ep - .05) + V(x0, 0, 0), c, MAT, 'x'),
                       M.add(f(a, 0) + V(x0, 0, 0), c, MAT, 'x'), M.add(f(a, 0) + V(x1, 0, 0), c, MAT, 'x')]
                M.f += [tuple(ids[:4]), (ids[4], ids[5], ids[1], ids[0])]
        M.f.append(tuple(M.add(q, tuple(c * .5 for c in coul), MAT, 'x') for q in (V(-L / 2 - deb, *f(0, 0).yz), V(L / 2 + deb, *f(0, 0).yz), V(L / 2 + deb, *f(1, 0).yz), V(-L / 2 - deb, *f(1, 0).yz))))
    M.tube([(-L / 2 - deb, 0, z + h + ep), (L / 2 + deb, 0, z + h + ep)], .11, tuple(c * .8 for c in coul), 'x', n=6)


def murs(M, L, P, H, h, coul):
    c = [V(-L / 2, -P / 2, 0), V(L / 2, -P / 2, 0), V(L / 2, P / 2, 0), V(-L / 2, P / 2, 0)]
    for i in range(4):
        a, b = c[i], c[(i + 1) % 4]
        nz = 4
        M.nappe(lambda u, v: a.lerp(b, u) + V(0, 0, H * v), 8, nz, lambda u, v: tuple(q * (.72 if v < .1 else 1) for q in coul), 'x')
    for x in (-L / 2, L / 2):
        M.f.append(tuple(M.add(q, coul, MAT, 'x') for q in (V(x, -P / 2, H), V(x, P / 2, H), V(x, 0, H + h))))
    M.boite((0, 0, .25), (L + .16, P + .16, .5), PIERRE, 'x')


def fenetre(M, p, n, l=.9, h=1.2, volet=None):
    a = V(-n.y, n.x, 0)
    R = Matrix((a, n, V(0, 0, 1))).transposed()
    M.boite(p, (l + .22, .1, h + .22), COLOMB, 'x', rot=R)
    M.boite(p + n * .04, (l, .06, h), hexa('#1c2226'), 'x', (.2, .2), rot=R)
    M.boite(p + n * .075, (.06, .04, h), CREPI, 'x', rot=R); M.boite(p + n * .075, (l, .04, .06), CREPI, 'x', rot=R)
    if volet:
        for s in (-1, 1): M.boite(p + n * .07 + a * s * (l * .78 + .1), (l * .5, .05, h + .1), volet, 'x', rot=R)


def maison(M, L=9, P=6.5, H=3.4, h=2.9, volet='#3d5b4a', colombage=True, crepi=CREPI, tuile=TUILE):
    murs(M, L, P, H, h, crepi); toit(M, L, P, H, h, .45, tuile)
    vc = hexa(volet)
    for s in (-1, 1):
        n = V(0, s, 0)
        for x in (-L * .32, L * .3) + ((0,) if s > 0 else ()):
            fenetre(M, V(x, s * P / 2, 1.9), n, volet=vc)
    M.boite((.2, -P / 2, 1.1), (1.25, .16, 2.2), COLOMB, 'x'); M.boite((.2, -P / 2 - .05, 1.05), (1.0, .12, 2.0), tuple(c * .8 for c in vc), 'x')
    for s in (-1, 1): fenetre(M, V(s * L / 2, 0, H + .55), V(s, 0, 0), .7, .9)
    if colombage:
        for s in (-1, 1):
            for y in (-P / 2, 0, P / 2): M.boite((s * L / 2, y * .97, H / 2 + .2), (.12, .2, H), COLOMB, 'x')
            M.boite((s * L / 2, 0, H), (.14, P, .2), COLOMB, 'x')
            for t in (-1, 1):
                M.tube([(s * (L / 2 + .02), t * P / 2, H), (s * (L / 2 + .02), t * .9, H + h * .68)], .08, COLOMB, 'x', n=4)
                M.tube([(s * (L / 2 + .02), t * P * .47, .6), (s * (L / 2 + .02), t * .3, H - .1)], .07, COLOMB, 'x', n=4)
    M.boite((L * .3, .7, H + h + .2), (.8, .8, 1.9), hexa('#8b5c49'), 'x'); M.boite((L * .3, .7, H + h + 1.15), (1.0, 1.0, .18), PIERRE, 'x')


def eglise(M):
    c = hexa('#cfc3a8')
    murs(M, 17, 8, 6, 4.2, c); toit(M, 17, 8, 6, 4.2, .4, hexa('#6d4636'))
    for s in (-1, 1):
        for i in range(4):
            x = -5.2 + i * 3.6
            fenetre(M, V(x, s * 4, 3.4), V(0, s, 0), .8, 2.6)
            M.boite((x + 1.8, s * 4.2, 2.3), (.6, .6, 4.6), PIERRE, 'x')
    d = len(M.v)
    M.boite((-10.4, 0, 6.5), (4.6, 4.6, 13), c, 'x', ch=.02)
    for z in (5, 9.5, 13): M.boite((-10.4, 0, z), (4.9, 4.9, .3), PIERRE, 'x')
    for n in (V(-1, 0, 0), V(0, -1, 0), V(0, 1, 0), V(1, 0, 0)):
        fenetre(M, V(-10.4, 0, 11.3) + n * 2.3, n, 1.0, 1.9)
    M.boite((-12.75, 0, 1.6), (.2, 2.0, 3.2), COLOMB, 'x')
    # bulbe d'Autriche
    M.loft([(V(-10.4, 0, z), V(r, 0, 0), V(0, r, 0)) for z, r in ((13.1, 2.5), (13.5, 2.5), (14.2, 1.9), (14.8, 2.15), (15.6, 2.25), (16.4, 1.9), (17.2, 1.1), (17.9, .55), (18.8, .42), (19.2, .6), (19.7, .45), (20.6, .06))], hexa('#4c6b5d'), 'x', (.35, .5), 12)
    M.tube([(-10.4, 0, 20.5), (-10.4, 0, 22)], .05, C['or_'], 'x', LAITON, 5); M.tube([(-10.4, -.4, 21.5), (-10.4, .4, 21.5)], .05, C['or_'], 'x', LAITON, 5)


def moulin(M):
    M.vert([(0, 3.1, 3.1), (.8, 3.0, 3.0), (8.6, 2.1, 2.1)], hexa('#ddd3bd'), 'x', n=18)
    M.vert([(0, 3.25, 3.25), (.7, 3.2, 3.2)], PIERRE, 'x', n=18)
    M.vert([(8.5, 2.45, 2.45), (9.2, 2.3, 2.3), (10.4, 1.35, 1.35), (11.2, .1, .1)], hexa('#54402f'), 'x', n=18)
    M.boite((0, -2.95, 1.2), (1.2, .3, 2.4), COLOMB, 'x', rot=Matrix.Rotation(-.1, 3, 'X'))
    for z, r in ((3.6, 2.7), (6.3, 2.38)): fenetre(M, V(0, -r, z), V(0, -1, 0), .7, 1.0)
    M.tube([(0, -1.5, 9.2), (0, -3.1, 9.35)], .17, COLOMB, 'x', n=8)


def ailes(M):
    """Ailes de moulin, axe Y, centrées : tournent dans le jeu."""
    for k in range(4):
        d = len(M.v)
        M.boite((0, 0, 3), (.16, .16, 6), COLOMB, 'x')
        M.boite((.55, .02, 3.5), (.06, .05, 4.6), COLOMB, 'x'); M.boite((1.05, .02, 3.5), (.06, .05, 4.6), COLOMB, 'x')
        for i in range(8): M.boite((.55, .02, 1.25 + i * .64), (1.1, .05, .06), COLOMB, 'x')
        M.nappe(lambda a, b: V(.1 + a * .95, .05 + .08 * math.sin(a * 3), 1.25 + b * 4.5), 3, 2, hexa('#d9cdb0'), 'x')
        M.transforme(d, Matrix.Rotation(k * math.pi / 2, 4, 'Y'))


def feuillage(M, c, r, coul, n=26):
    """Masse de feuilles : sphère bosselée, plus claire en haut."""
    for i in range([n, n // 2, n // 4][M.detail]):
        z = 1 - 2 * (i + .5) / [n, n // 2, n // 4][M.detail]
        a = i * 2.4; q = math.sqrt(1 - z * z)
        d = V(q * math.cos(a), q * math.sin(a), z)
        p = V(*c) + V(d.x * r[0], d.y * r[1], d.z * r[2]) * (.62 + .25 * M.rng.random())
        k = .62 + .32 * (z + 1) / 2 + .16 * M.rng.random()
        t = .42 + .2 * M.rng.random()
        M.boule(p, (r[0] * t, r[1] * t, r[2] * t * .85), (coul[0] * k * (.9 + .3 * M.rng.random()), coul[1] * k, coul[2] * k), 'x', (0, .95), 7, 5, bruit=.13 * r[0])


def arbre(M, h=9):
    M.tube([(0, 0, -.3), (.05, 0, h * .18), (-.05, .1, h * .4), (.1, 0, h * .62)], [.36, .26, .2, .09], hexa('#4b3a2a'), 'x', n=8)
    for a in (.5, 2.4, 4.4): M.tube([(0, 0, h * .3), (1.3 * math.cos(a), 1.3 * math.sin(a), h * .5)], [.13, .05], hexa('#4b3a2a'), 'x', n=5)
    v = hexa('#5d7a34')
    feuillage(M, (0, 0, h * .66), (2.9, 2.8, 2.6), v, 30)


def peuplier(M):
    M.tube([(0, 0, -.3), (0, 0, 3), (0, 0, 10)], [.26, .2, .05], hexa('#5a4a37'), 'x', n=7)
    feuillage(M, (0, 0, 7.2), (1.25, 1.25, 5.6), hexa('#54733a'), 34)


def buisson(M):
    feuillage(M, (0, 0, .55), (1.1, 1.0, .75), hexa('#56713a'), 12)


def cloture(M):
    b = hexa('#6b5843')
    for x in (-1.5, 0, 1.5): M.tube([(x, 0, -.2), (x, .02, 1.15)], .06, b, 'x', n=5)
    for z in (.5, .95): M.tube([(-1.7, .05, z), (0, .06, z + .05), (1.7, .05, z - .02)], .04, b, 'x', n=5)


def gerbe(M):
    M.loft([(V(0, 0, z), V(r, 0, 0), V(0, r, 0)) for z, r in ((0, .42), (.55, .2), (.62, .2), (1.0, .36), (1.15, .2))], hexa('#c9a556'), 'x', n=9, bruit=.05)
