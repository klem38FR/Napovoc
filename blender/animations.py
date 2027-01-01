"""Animations procédurales : poses clés + cinématique inverse, cuites image par image.

Toutes les poses sont exprimées en mètres et en degrés. Pour chaque os on calcule
la matrice D = pose x repos^-1, puis on la convertit en clés d'animation Blender.
"""
import math
import bpy
import numpy as np
from mathutils import Vector, Matrix, Euler
from homme import OS_HOMME
from cheval import OS_CHEVAL

IPS = 30
TAU = math.tau
V = lambda *a: Vector(a)
T = Matrix.Translation
OS = {**OS_HOMME, **OS_CHEVAL}
J = {k: Vector(v[0]) for k, v in OS.items()}
Q = {k: Vector(v[1]) for k, v in OS.items()}
rot = lambda e: Euler([math.radians(a) for a in e], 'XYZ').to_matrix()


def autour(p, R, q=None):
    """Rotation R autour du point de repos p, amené en q."""
    return T(q if q is not None else p) @ R.to_4x4() @ T(-p)


def repere(d, n):
    x = d.normalized(); z = (n - x * n.dot(x)).normalized(); y = z.cross(x)
    return Matrix((x, y, z)).transposed()


def ik(a0, b0, c0, A, C, pole0, pole):
    """Membre à deux segments : renvoie les deux matrices D."""
    l1, l2 = (b0 - a0).length, (c0 - b0).length
    d = C - A
    L = min(max(d.length, abs(l1 - l2) + 1e-3), (l1 + l2) * .9995)
    u = d.normalized()
    k = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(l1 * l1 - k * k, 0))
    p = pole - u * pole.dot(u)
    p = p.normalized() if p.length > 1e-5 else u.orthogonal()
    B = A + u * k + p * h
    C = A + u * L
    n0 = -(c0 - a0).cross(pole0); n = -u.cross(p)
    R1 = repere(B - A, n) @ repere(b0 - a0, n0).transposed()
    R2 = repere(C - B, n) @ repere(c0 - b0, n0).transposed()
    return autour(a0, R1, A), autour(b0, R2, B), C, R2


BASE = dict(
    pelv=(0, 0, 0), pelvR=(0, 0, 0), torse=(0, 0, 0), tete=(0, 0, 0),
    pD=(-.1, .012, .085, 0, -12), pG=(.1, .012, .085, 0, 12),
    poleD=(-.15, -1, 0), poleG=(.15, -1, 0), coudeD=(-.55, .8, -.2), coudeG=(.55, .8, -.2),
    mD=('h', -.235, -.03, .82), mG=('h', .235, -.03, .82),
    ap=('p', -.27, -.13, .395), axe=(.02, .03, 1), dess=(0, -1, 0), op=('arme', 0, 0, 0), oaxe=(0, 0, 1), odess=(0, -1, 0),
    # monture
    cp=(0, 0, 0), cR=(0, 0, 0), cou=(0, 0, 0), ctete=(0, 0, 0), queue=(0, 0, 0),
    avD=(0, 0, 0, 0), avG=(0, 0, 0, 0), arD=(0, 0, 0, 0), arG=(0, 0, 0, 0), membres=(0,),
    assis=(0,),
)


def pose(*bases, **k):
    P = dict(BASE)
    for b in bases: P.update(b)
    return {**P, **k}


def mat_arme(f, pos, axe, dess, Dt, Db, pelv):
    z = Vector(axe).normalized()
    y = -Vector(dess); y = (y - z * y.dot(z)).normalized()
    M = T(Vector(pos)) @ Matrix((y.cross(z), y, z)).transposed().to_4x4()
    if f == 't': return Dt @ M
    if f == 'b': return T(pelv) @ M
    if f == 'c': return Db @ M
    return M


def evalue(P, monte):
    D = {'racine': Matrix.Identity(4)}
    if monte:
        Dc = D['c_corps'] = autour(V(0, .1, 1.2), rot(P['cR']), V(0, .1, 1.2) + Vector(P['cp']))
        Dn = D['c_cou'] = Dc @ autour(J['c_cou'], rot(P['cou']))
        D['c_tete'] = Dn @ autour(J['c_tete'], rot(P['ctete']))
        q = D['c_queue'] = Dc @ autour(J['c_queue'], rot(P['queue']))
        D['c_queue2'] = q @ autour(J['c_queue2'], rot([a * .7 for a in P['queue']]))
        for m, pol in (('av', -1), ('ar', 1)):
            for s in 'DG':
                h = P[m + s]
                a, b, c = (f'c_{m}{i}{s}' for i in (1, 2, 3))
                cible = J[c] + Vector(h[:3])
                cible = cible.lerp(Dc @ cible, P['membres'][0])
                R = Matrix.Identity(3).lerp(Dc.to_3x3(), P['membres'][0]).to_quaternion().to_matrix()
                D[a], D[b], C, _ = ik(J[a], J[b], J[c], Dc @ J[a], cible, V(0, pol, 0), R @ V(0, pol, 0))
                D[c] = autour(J[c], R @ rot((h[3], 0, 0)), C)
    else:
        Dc = Matrix.Identity(4)
    pelv = Vector(P['pelv'])
    if monte and P['assis'][0] > 0:
        k = P['assis'][0]
        pos = pelv.lerp(Dc @ (V(0, .04, 1.60) + pelv) - J['bassin'], k)
        pelv = pos
    Db = D['bassin'] = autour(J['bassin'], rot(P['pelvR']), J['bassin'] + pelv)
    Dt = D['torse'] = Db @ autour(J['torse'], rot(P['torse']))
    D['tete'] = Dt @ autour(J['tete'], rot(P['tete']))
    Ma = mat_arme(P['ap'][0], P['ap'][1:], P['axe'], P['dess'], Dt, Dc, pelv)
    D['arme'] = Ma @ T(-J['arme'])
    if P['op'][0] == 'arme':
        Mo = Ma @ T(Vector(P['op'][1:]))
    else:
        Mo = mat_arme(P['op'][0], P['op'][1:], P['oaxe'], P['odess'], Dt, Dc, pelv)
    D['outil'] = Mo @ T(-J['outil'])
    for s in 'DG':
        c = P['m' + s]
        g = {'a': lambda: Ma @ V(*(c[2:] or (0, 0)), c[1]), 'o': lambda: Mo @ V(*(c[2:] or (0, 0)), c[1]), 'h': lambda: Dt @ V(*c[1:]),
             'p': lambda: V(*c[1:]), 'c': lambda: Dc @ V(*c[1:]), 'b': lambda: V(*c[1:]) + pelv}[c[0]]() if not isinstance(c[0], Vector) else c[0]
        b, a, m = 'bras' + s, 'avbras' + s, 'main' + s
        A = Dt @ J[b]
        W = g
        pol = Dt.to_3x3() @ Vector(P['coude' + s])
        for _ in range(3):
            D[b], D[a], C, R = ik(J[b], J[a], J[m], A, W, V(0, 1, 0), pol)
            W = g - (R @ (Q[m] - J[m])).normalized() * .065
        D[m] = autour(J[m], R, C)
        h = P['p' + s]
        cu, ja, pi = 'cuisse' + s, 'jambe' + s, 'pied' + s
        cible = Vector(h[:3]); Rp = rot((h[3], 0, h[4]))
        if monte and P['assis'][0] > 0:
            k = P['assis'][0]
            cible = cible.lerp(Dc @ cible, k)
        D[cu], D[ja], C, _ = ik(J[cu], J[ja], J[pi], Db @ J[cu], cible, V(0, -1, 0), Db.to_3x3() @ Vector(P['pole' + s]) if P.get('poleloc') else Vector(P['pole' + s]))
        D[pi] = autour(J[pi], Rp, C)
    return D


def lisse(t):
    return t * t * (3 - 2 * t)


def melange(a, b, t):
    """Interpolation de deux poses ; les ancrages de mains différents fondent via les matrices."""
    P = {}
    for k in a:
        x, y = a[k], b[k]
        if isinstance(x, tuple) and isinstance(x[0], str):
            if x[0] == y[0]:
                P[k] = (x[0], *[p + (q - p) * t for p, q in zip(x[1:], y[1:])])
            else:
                P[k] = None
        elif isinstance(x, (bool, int)):
            P[k] = x or y
        else:
            P[k] = tuple(p + (q - p) * t for p, q in zip(x, y))
    return P


def interpole(cles, t, monte):
    for (t0, a), (t1, b) in zip(cles, cles[1:]):
        if t <= t1 or b is cles[-1][1]:
            k = lisse(min(1, max(0, (t - t0) / (t1 - t0))))
            P = melange(a, b, k)
            man = [c for c in P if P[c] is None]
            if not man:
                return evalue(P, monte)
            Da = evalue({**P, **{c: a[c] for c in man}}, monte)
            Db = evalue({**P, **{c: b[c] for c in man}}, monte)
            if all(c in ('mD', 'mG') for c in man):
                for c in man:   # fondre la position de la main puis résoudre à nouveau
                    m = 'main' + c[1]
                    g = lambda D: D[m] @ (J[m] + (Q[m] - J[m]).normalized() * .065)
                    P[c] = ('p', *g(Da).lerp(g(Db), k))
                return evalue(P, monte)
            return {o: fond(Da[o], Db[o], k) for o in Da}


def fond(A, B, k):
    la, qa, _ = A.decompose(); lb, qb, _ = B.decompose()
    return T(la.lerp(lb, k)) @ qa.slerp(qb, k).to_matrix().to_4x4()


# ------------------------------------------------------------------ allures
def pas(ph, course, appui, lev, x, incl=22, zb=.085):
    """Trajectoire de cheville pour une phase de 0 à 1."""
    ph %= 1
    s = 1 if x > 0 else -1
    if ph < appui:
        k = ph / appui
        y = -course / 2 + course * k
        tal = max(0, (k - .6) / .4)
        return (x, y + .01, zb + .07 * tal ** 1.5, -14 * max(0, 1 - k * 6) + 38 * tal, 5 * s)
    k = (ph - appui) / (1 - appui)
    y = course / 2 - course * lisse(k)
    return (x, y + .01, zb + .07 * (1 - k) ** 2 + lev * math.sin(math.pi * k), 38 + (incl - 38) * min(1, k * 2) if k < .5 else incl + (-14 - incl) * (k - .5) * 2, 5 * s)


def marche(haut, course=.72, appui=.6, lev=.1, **k):
    """Cycle de marche ; `haut` donne le haut du corps (dict ou fonction de la phase)."""
    def f(ph):
        b = math.cos(2 * TAU * ph)
        P = dict(pelv=(0, 0, -.035 + .014 * -b), pelvR=(2, 0, 7 * math.cos(TAU * ph)), torse=(1, 0, -9 * math.cos(TAU * ph)), tete=(0, 0, 2 * math.cos(TAU * ph)),
                 pD=pas(ph, course, appui, lev, -.085), pG=pas(ph + .5, course, appui, lev, .085))
        P.update(haut(ph) if callable(haut) else haut)
        return pose(**P)
    return f


def course(haut, course=.95, lev=.3, penche=12, **k):
    def f(ph):
        b = math.sin(2 * TAU * (ph + .06))
        P = dict(pelv=(0, 0, -.055 + .035 * -b), pelvR=(penche * .5, 0, 10 * math.cos(TAU * ph)), torse=(penche * .6, 0, -12 * math.cos(TAU * ph)), tete=(-penche * .8, 0, 0),
                 pD=pas(ph, course, .36, lev, -.07, 55), pG=pas(ph + .5, course, .36, lev, .07, 55))
        P.update(haut(ph) if callable(haut) else haut)
        return pose(**P)
    return f


balD = lambda ph, a=.16: ('h', -.235, -.03 + a * math.cos(TAU * ph), .83 + .03 * abs(math.cos(TAU * ph)))
balG = lambda ph, a=.16: ('h', .235, -.03 - a * math.cos(TAU * ph), .83 + .03 * abs(math.cos(TAU * ph)))

PORT = dict(ap=('t', .175, -.155, 1.16), axe=(-.03, .1, 1), dess=(-.3, -1, 0), mG=('a', -.33, 0, -.05), coudeG=(.5, .9, -.2))
CROISE = dict(torse=(6, 0, -32), tete=(-4, 0, 30), ap=('b', -.17, -.12, 1.07), axe=(.14, -1, .16), dess=(0, 0, -1), mD=('a', -.05), mG=('a', .36, 0, -.02))
PIED = dict(ap=('p', -.27, -.13, .395), axe=(.02, .03, 1), dess=(0, -1, 0), mD=('a', .6))
JOUE = pose(pelv=(0, 0, -.02), pelvR=(0, 0, -14), torse=(3, 0, -28), tete=(19, -14, 36), pD=(-.13, .15, .085, 0, -45), pG=(.09, -.14, .085, 0, 5),
            ap=('p', -.085, -.34, 1.435), axe=(0, -1, .01), dess=(0, 0, -1), mD=('a', -.05), mG=('a', .24, 0, -.02), coudeD=(-.9, .5, -.1), coudeG=(.1, .1, -1))
SABRE = dict(ap=('t', -.24, -.19, 1.06), axe=(-.02, .24, 1), dess=(0, -1, .2), mD=('a', 0), coudeD=(-.5, .9, -.2))
HAMPE = dict(ap=('t', -.06, -.24, 1.12), axe=(.02, -.03, 1), dess=(0, -1, 0), mD=('a', .17), mG=('a', -.14), coudeD=(-.9, .3, -.3), coudeG=(.8, .4, -.2))


def modif(P, **k):
    return {**P, **k}


def decale(P, dy=0, dz=0, **k):
    a = P['ap']
    return {**P, 'ap': (a[0], a[1], a[2] + dy, a[3] + dz), **k}


def tambour(ph, n=4):
    fr = lambda p: max(0, math.sin(TAU * p)) ** 2
    d, g = fr(ph * n), fr(ph * n + .5)
    return dict(ap=('t', -.1, -.25, 1.09 + .07 * d), axe=(.3, -.75, -.55 + .9 * d), dess=(0, -1, -1), mD=('a', 0), op=('t', .2, -.25, 1.09 + .07 * g), oaxe=(-.25, -.75, -.55 + .9 * g), odess=(0, -1, -1),
                mG=('o', 0), coudeD=(-.9, .4, -.1), coudeG=(.9, .4, -.1), tete=(6, 0, 0))


def respire(base, n=3, amp=1.0):
    def f(ph):
        s = math.sin(TAU * ph)
        P = pose(**base)
        P['pelv'] = tuple(a + b for a, b in zip(P['pelv'], (.006 * math.sin(TAU * ph) * amp, 0, -.004 + .003 * s)))
        P['torse'] = tuple(a + b for a, b in zip(P['torse'], (.9 * s, .6 * math.cos(TAU * ph) * amp, 0)))
        P['tete'] = tuple(a + b for a, b in zip(P['tete'], (1.2 * math.sin(TAU * ph + 1), 0, 9 * math.sin(TAU * ph) * amp)))
        return P
    return f


def clips_homme():
    c = {}
    def cycle(nom, f, n, dist=0): c[nom] = dict(f=f, n=n, boucle=True, dist=dist)
    def cles(nom, k, boucle=False): c[nom] = dict(cles=k, n=int(round(k[-1][0] * IPS)) + (0 if boucle else 1), boucle=boucle, dist=0)
    cycle('repos', respire(PIED), 90)
    cycle('marche', marche(lambda p: {**PORT, 'mD': balD(p)}), 32, 1.35)
    cycle('course', course(lambda p: {**CROISE, 'pelvR': (7, 0, 5 * math.cos(TAU * p))}), 22, 2.5)
    fuite = lambda p: dict(mD=('h', -.25, -.14 + .24 * math.cos(TAU * p), 1.02 + .1 * abs(math.cos(TAU * p))), mG=('h', .25, -.14 - .24 * math.cos(TAU * p), 1.02 + .1 * abs(math.cos(TAU * p))),
                           ap=('p', 0, 0, -3), coudeD=(-.3, 1, 0), coudeG=(.3, 1, 0), tete=(-4, 0, 22 * math.sin(TAU * p)))
    cycle('deroute', course(fuite, penche=17), 20, 2.7)
    croise = pose(**CROISE, pD=(-.13, .24, .085, 0, -50), pG=(.09, -.2, .085, 0, 4), pelv=(0, .02, -.06), pelvR=(4, 0, -12))
    cycle('croise', respire({k: v for k, v in croise.items()}, amp=.4), 60)
    genou = pose(pelv=(0, .06, -.37), pelvR=(4, 0, -8), torse=(10, 0, -16), tete=(-8, 0, 20), pD=(-.12, .47, .1, 72, 0), pG=(.1, -.2, .085, 0, 4), poleD=(0, -1, -.6),
                 ap=('p', -.17, -.16, .62), axe=(.04, -.85, .55), dess=(0, -.5, -.9), mD=('a', .02), mG=('a', .36, 0, -.02))
    cycle('genou', respire(genou, amp=.4), 60)
    cles('joue', [(0, pose(**{**PIED, 'ap': ('b', -.05, -.25, 1.1), 'axe': (.15, -.35, 1), 'mD': ('a', -.05), 'mG': ('a', .25)})), (.5, JOUE), (.8, JOUE)])
    rec = decale(JOUE, .07, .025, torse=(-4, 0, -32), tete=(15, -14, 38))
    cles('feu', [(0, JOUE), (.07, rec), (.35, decale(JOUE, .015)), (.6, JOUE)])
    bas = pose(torse=(8, 0, -14), tete=(20, 0, 8), pD=(-.13, .13, .085, 0, -40), pG=(.09, -.12, .085, 0, 5), ap=('b', -.1, -.27, 1.08), axe=(.25, -.9, .42), dess=(0, -.4, -1), mG=('a', .2, 0, -.02), mD=('a', -.05))
    gib, bou = modif(bas, mD=('h', -.25, .1, 1.0)), modif(bas, mD=('h', -.03, -.19, 1.55), tete=(4, 0, 0), coudeD=(-1, .3, 0))
    bass = modif(bas, mD=('a', .05, -.03, .05))
    vert = pose(torse=(8, 0, 6), tete=(12, 0, 8), pD=(-.13, .1, .085, 0, -35), pG=(.1, -.08, .085, 0, 20), ap=('b', .13, -.33, .4), axe=(-.1, .05, 1), dess=(.4, -1, 0), mG=('a', .55, 0, -.02), mD=('a', 1.12, -.02, .03), coudeD=(-1, .2, 0))
    bag = lambda s: modif(vert, op=('arme', 0, .045, s), mD=('a', .98 + s * .62, 0, .045))
    cles('recharge', [(0, JOUE), (.5, bas), (.85, gib), (1.25, bou), (1.45, bou), (1.8, bass), (2.05, bass), (2.5, vert), (2.75, modif(vert, mD=('a', 1.16, -.02, .03))), (3.0, modif(vert, mD=('a', .98))),
                      (3.3, bag(.72)), (3.55, bag(.1)), (3.8, bag(.6)), (4.0, bag(.05)), (4.2, bag(.5)), (4.4, bag(.05)), (4.7, modif(vert, mD=('a', .7))), (5.2, modif(bas, mG=('a', .24, 0, -.02))), (5.6, JOUE)])
    av = {**croise, 'pelv': (0, -.12, -.1), 'torse': (16, 0, -14), 'pG': (.09, -.36, .085, 0, 4), 'ap': ('b', -.12, -.36, 1.17), 'axe': (.06, -1, .14)}
    arr = {**croise, 'pelv': (0, .07, -.07), 'torse': (0, 0, -40), 'ap': ('b', -.19, -.02, 1.08)}
    par = {**croise, 'ap': ('b', -.02, -.2, 1.15), 'axe': (-.3, -.8, .6), 'torse': (-2, 0, -20)}
    cles('estoc', [(0, croise), (.25, arr), (.42, av), (.55, av), (.8, croise), (1.05, par), (1.3, croise)], True)
    bal = pose(**PIED)
    sol = dict(ap=('p', -.55, .1, .05), axe=(.25, -1, .0), dess=(1, .2, 0))
    lache = dict(mD=('h', -.3, -.2, 1.05), mG=('h', .3, -.22, 1.1))
    cles('mort1', [(0, bal), (.18, pose(pelv=(0, .06, -.08), pelvR=(-10, 0, 8), torse=(-14, 0, 10), tete=(-18, 0, 0), ap=('p', -.3, -.16, .42), axe=(-.1, .0, 1), mD=('h', -.25, -.2, 1.15), mG=('h', .2, -.25, 1.3))),
                   (.55, pose(pelv=(.02, .3, -.5), pelvR=(-52, 0, 10), torse=(-4, 4, 8), tete=(18, 0, 0), pD=(-.13, -.12, .085, -10, -20), pG=(.12, -.05, .085, 0, 20), **{**sol, 'ap': ('p', -.45, 0, .3), 'axe': (-.1, -1, .5)}, mD=('h', -.45, -.25, 1.25), mG=('h', .42, -.3, 1.3))),
                   (.85, pose(pelv=(.03, .47, -.83), pelvR=(-88, 0, 12), torse=(-2, 3, 5), tete=(6, 0, 20), pD=(-.17, -.34, .09, -55, -30), pG=(.17, -.18, .09, -10, 25), poleG=(.5, -1, .8), **sol, mD=('h', -.62, .02, 1.3), mG=('h', .5, .0, 1.6))),
                   (.95, pose(pelv=(.03, .47, -.82), pelvR=(-86, 0, 12), torse=(1, 3, 5), tete=(10, 0, 22), pD=(-.17, -.34, .1, -50, -30), pG=(.17, -.18, .09, -10, 25), poleG=(.5, -1, .8), **sol, mD=('h', -.62, .0, 1.3), mG=('h', .5, .0, 1.6))),
                   (1.1, pose(pelv=(.03, .47, -.84), pelvR=(-89, 0, 12), torse=(0, 3, 5), tete=(0, 0, 34), pD=(-.17, -.34, .08, -58, -35), pG=(.19, -.2, .085, -10, 30), poleG=(.7, -1, .7), **sol, mD=('h', -.62, .07, 1.3), mG=('h', .5, .07, 1.6)))])
    sol2 = dict(ap=('p', .42, -.7, .05), axe=(-.5, -1, .0), dess=(1, -.5, 0))
    cles('mort2', [(0, bal), (.25, pose(pelv=(0, -.05, -.16), pelvR=(14, 0, -6), torse=(26, 0, 0), tete=(20, 0, 0), ap=('p', -.1, -.35, .5), axe=(.3, -.5, 1), mD=('h', -.08, -.2, 1.1), mG=('h', .06, -.2, 1.12), pD=(-.1, .1, .1, 20, -5))),
                   (.6, pose(pelv=(0, -.1, -.45), pelvR=(20, 0, -6), torse=(30, 6, 0), tete=(28, 0, 0), ap=('p', .2, -.6, .3), axe=(0, -1, .4), dess=(1, 0, -.3), mD=('h', -.06, -.19, 1.12), mG=('h', .05, -.19, 1.14), pD=(-.11, .36, .1, 70, 0), pG=(.11, .32, .1, 70, 0))),
                   (1.0, pose(pelv=(0, -.28, -.82), pelvR=(84, 0, -10), torse=(4, 5, -4), tete=(-4, 0, 50), **sol2, pD=(-.16, .52, .1, 75, -10), pG=(.14, .5, .1, 75, 10), poleD=(0, 0, -1), poleG=(0, 0, -1), mD=('h', -.3, -.05, 1.62), mG=('h', .42, -.05, 1.1))),
                   (1.2, pose(pelv=(0, -.28, -.84), pelvR=(88, 0, -10), torse=(2, 5, -4), tete=(-4, 0, 62), **sol2, pD=(-.18, .53, .08, 80, -15), pG=(.16, .5, .08, 80, 15), poleD=(0, 0, -1), poleG=(0, 0, -1), mD=('h', -.3, -.07, 1.62), mG=('h', .42, -.07, 1.1)))])
    vol = dict(ap=('p', -.8, .6, .05), axe=(1, -.3, 0), dess=(.3, 1, 0))
    cles('mort3', [(0, bal), (.2, pose(pelv=(.1, .5, .12), pelvR=(-40, 20, 60), torse=(-25, 10, 20), tete=(-20, 0, 20), ap=('p', -.6, .2, 1.3), axe=(-1, .3, .4), pD=(-.25, .0, .5, 20, -30), pG=(.3, .2, .6, -30, 40), mD=('h', -.6, -.1, 1.6), mG=('h', .6, -.1, 1.55))),
                   (.5, pose(pelv=(.25, 1.3, -.75), pelvR=(-80, 10, 130), torse=(-10, 12, 15), tete=(-10, 0, 30), **vol, pD=(-.3, 1.9, .25, 40, -40), pG=(.45, 1.9, .15, 20, 40), mD=('h', -.5, .0, 1.7), mG=('h', .6, .02, 1.5))),
                   (.8, pose(pelv=(.25, 1.55, -.84), pelvR=(-90, 0, 150), torse=(0, 14, 15), tete=(-4, 0, 40), **vol, pD=(.0, 2.25, .09, 40, 160), pG=(.5, 2.2, .09, 40, 190), poleD=(-1, 0, .6), poleG=(1, 0, .4), mD=('h', -.45, .06, 1.72), mG=('h', .6, .06, 1.35)))])
    hr = pose(**{**PIED, 'ap': ('b', -.28, -.14, 1.75), 'axe': (-.05, -.15, 1), 'mD': ('a', .0)}, mG=('h', .36, -.2, 1.75), torse=(-6, 0, 4), tete=(-14, 0, 0))
    hb = modif(hr, ap=('b', -.28, -.2, 1.45), mG=('h', .34, -.28, 1.45), torse=(2, 0, 0), pelv=(0, 0, -.03))
    cles('vivat', [(0, bal), (.35, hr), (.65, hb), (.95, hr), (1.25, hb), (1.55, hr), (2.0, bal)], True)
    # officier, porte-drapeau, tambour
    cycle('o_repos', respire(SABRE), 90)
    cycle('o_marche', marche(lambda p: {**SABRE, 'mG': balG(p)}), 32, 1.35)
    cycle('o_course', course(lambda p: dict(ap=('t', -.3, -.38, 1.72), axe=(.05, -.8, .75), dess=(0, -.7, -.7), mD=('a', 0), mG=('h', .27, -.14 - .2 * math.cos(TAU * p), 1.02))), 22, 2.5)
    o0, o1, o2 = pose(**SABRE), pose(**{**SABRE, 'ap': ('t', -.28, -.2, 1.85), 'axe': (-.05, .1, 1)}, torse=(-5, 0, 6)), pose(**{**SABRE, 'ap': ('t', -.2, -.6, 1.5), 'axe': (.02, -1, .15), 'dess': (0, -.1, -1)}, torse=(8, 0, 12), pG=(.1, -.2, .085, 0, 5), pelv=(0, -.05, -.03))
    cles('o_feu', [(0, o0), (.4, o1), (.8, o1), (1.0, o2), (1.5, o2), (2.0, o0)])
    cycle('p_repos', respire(HAMPE, amp=.5), 90)
    cycle('p_marche', marche(HAMPE), 32, 1.35)
    cycle('p_course', course({**HAMPE, 'axe': (.02, -.25, 1)}), 22, 2.5)
    cycle('t_repos', respire({**tambour(0), 'tete': (0, 0, 0)}), 90)
    cycle('t_marche', marche(tambour), 32, 1.35)
    cycle('t_course', course(tambour), 22, 2.5)
    # servants d'artillerie (face à la bouche ou à la culasse)
    ec = lambda y, s=0: pose(pD=(-.16, .22, .085, 0, -50), pG=(.13, -.26, .085, 0, 0), pelv=(0, -y * .35, -.09 - abs(y) * .1), pelvR=(6, 0, -20), torse=(14 + 30 * y, 0, -26), tete=(0, 0, 30), ap=('p', .02, -.5 - y, 1.13), axe=(.0, -1, -.02), dess=(0, 0, -1), mD=('a', -.15), mG=('a', .25), coudeD=(-.9, .6, 0))
    leve = pose(ap=('t', -.05, -.3, 1.2), axe=(.5, -.15, 1), dess=(0, -1, 0), mD=('a', -.2), mG=('a', .25), coudeD=(-.9, .4, 0))
    cles('ecouvillon', [(0, leve), (.5, ec(-.15)), (1.0, ec(.38)), (1.4, ec(-.1)), (1.8, ec(.38)), (2.2, ec(-.1)), (2.6, ec(.38)), (3.0, ec(-.15)), (3.6, leve)], True)
    cycle('a_repos', respire({k: leve[k] for k in ('ap', 'axe', 'dess', 'mD', 'mG', 'coudeD')}), 90)
    b0 = dict(ap=('t', -.28, -.16, 1.05), axe=(-.05, -.25, 1), dess=(0, -1, 0), mD=('a', 0))
    b1 = pose(ap=('p', -.1, -.58, 1.12), axe=(.1, -1, -.05), dess=(0, 0, -1), mD=('a', -.1), torse=(14, 0, 26), tete=(-4, 0, -40), pG=(.1, .1, .085, 0, 20), pD=(-.12, -.2, .085, 0, -5), pelv=(0, -.05, -.06), mG=('h', .17, -.12, 1.6), coudeG=(1, .2, 0))
    cles('boutefeu', [(0, pose(**b0)), (.4, b1), (.8, b1), (1.0, modif(b1, torse=(6, 0, 20), pelv=(0, .03, -.05))), (1.6, pose(**b0))])
    cycle('b_repos', respire(b0), 90)
    cycle('pousse', marche(dict(torse=(34, 0, 0), pelvR=(14, 0, 0), tete=(-34, 0, 0), pelv=(0, .12, -.1), mD=('p', -.2, -.56, 1.05), mG=('p', .2, -.56, 1.05), ap=('p', 0, 0, -3), coudeD=(-1, .2, -.4), coudeG=(1, .2, -.4)), course=.62, lev=.07), 34, 1.1)
    return c


# ------------------------------------------------------------------ cavalerie
ASSIS = dict(assis=(1,), pD=(-.37, -.09, .865, -8, -14), pG=(.37, -.09, .865, -8, 14), poleD=(-.75, -1, .25), poleG=(.75, -1, .25),
             mG=('c', .05, -.38, 1.72), coudeG=(.7, .8, -.3), pelvR=(-2, 0, 0))
S_EPAULE = dict(ap=('t', -.27, -.27, 1.03), axe=(.03, .33, 1), dess=(0, -1, .2), mD=('a', 0), coudeD=(-.6, .8, -.2))
S_CHARGE = dict(ap=('t', -.2, -.5, 1.52), axe=(.02, -1, .04), dess=(-1, 0, -.3), mD=('a', 0), coudeD=(-1, .3, -.3))
LUNET = dict(ap=('p', 0, 0, -3), op=('t', .05, -.32, 1.56), oaxe=(-.1, -1, 0), odess=(0, 0, -1), mD=('o', .1), mG=('o', -.03), coudeD=(-.9, .2, -.5), coudeG=(.9, .2, -.5))


def sabot(ph, appui, course, lev, repli=60):
    ph %= 1
    if ph < appui:
        k = ph / appui
        return (0, -course / 2 + course * k, .02 * max(0, k - .7) / .3, 25 * max(0, k - .6) / .4)
    k = (ph - appui) / (1 - appui)
    return (0, course / 2 - course * lisse(k), lev * math.sin(math.pi * k ** .8), repli * math.sin(math.pi * min(1, k * 1.15)) if k < .87 else 0)


def allure(phases, appui, course, lev, bob, tang, cavalier, cou=8, recul=0):
    def f(ph):
        s = math.sin(TAU * ph)
        P = dict(ASSIS)
        for m, p in phases.items():
            x = sabot(ph + p, appui, course, lev * (1 if m[:2] == 'av' else .8))
            P[m] = (0, x[1] + (recul if m[:2] == 'ar' else -recul), x[2], x[3])
        k = 2 if phases['avD'] == phases['arG'] or appui > .5 else 1
        P['cp'] = (0, 0, bob * math.sin(k * TAU * ph) - bob * .6); P['cR'] = (tang * math.sin(k * TAU * ph + 1.9), 0, 0)
        P['cou'] = (cou * math.sin(k * TAU * ph + .6) + (8 if bob > .05 else 0), 0, 0); P['ctete'] = (-cou * .6 * math.sin(k * TAU * ph + .9) - (8 if bob > .05 else 0), 0, 0)
        P['queue'] = (-10 - bob * 420 + 6 * s, 0, 7 * s)
        P['pelv'] = (0, 0, bob * .5 * max(0, math.sin(k * TAU * ph + 2.4)))
        P['pelvR'] = (6 if bob > .05 else 0, 0, 0)
        P['torse'] = (4 * math.sin(k * TAU * ph + 2.6) * min(1, bob * 15) + (10 if bob > .05 else 2), 0, 0)
        P['tete'] = (-10 if bob > .05 else 0, 0, 0)
        P.update(cavalier(ph) if callable(cavalier) else cavalier)
        return pose(**P)
    return f


PAS = dict(arG=0, avG=.75, arD=.5, avD=.25)
TROT = dict(avD=0, arG=0, avG=.5, arD=.5)
GALOP = dict(arD=0, arG=.9, avD=.66, avG=.5)


def clips_cavalier():
    c = {}
    def cycle(nom, f, n, dist=0): c[nom] = dict(f=f, n=n, boucle=True, dist=dist)
    def cles(nom, k, boucle=False): c[nom] = dict(cles=k, n=int(round(k[-1][0] * IPS)) + (0 if boucle else 1), boucle=boucle, dist=0)
    def repos(cav, tourne=12):
        def f(ph):
            s = math.sin(TAU * ph)
            gr = max(0, math.sin(TAU * ph * 1 - .6)) ** 6
            P = {**ASSIS, 'cp': (0, 0, .004 * s), 'cou': (5 * s + 8, 0, 6 * math.sin(TAU * ph + 1)), 'ctete': (5 * math.sin(2 * TAU * ph) - 4, 0, 0), 'queue': (4 * s, 0, 16 * math.sin(2 * TAU * ph)),
                 'avG': (0, -.1 * gr, .16 * gr, 45 * gr), 'torse': (1 + s, 0, 0), 'tete': (0, 0, tourne * s), **cav}
            return pose(**P)
        return f
    cycle('repos', repos(S_EPAULE), 120)
    cycle('marche', allure(PAS, .62, .72, .14, .012, 1, S_EPAULE), 38, 1.7)
    cycle('trot', allure(TROT, .45, .8, .24, .035, 1.5, S_EPAULE, 4), 22, 2.9)
    cycle('galop', allure(GALOP, .27, 1.05, .36, .07, 6, S_EPAULE, 9), 17, 5.0)
    cycle('charge', allure(GALOP, .25, 1.2, .38, .08, 6.5, {**S_CHARGE, 'pelvR': (12, 0, 0), 'torse': (20, 0, 10), 'tete': (-28, 0, -6)}, 10), 15, 5.4)
    b = pose(**ASSIS, **S_EPAULE)
    haut = pose(**ASSIS, ap=('t', -.34, .02, 1.78), axe=(-.1, .7, .7), dess=(-.2, -.7, .7), mD=('a', 0), coudeD=(-1, .2, 0), torse=(-6, 0, -18), cp=(0, 0, .03), cR=(-5, 0, 0), cou=(-4, 0, 8), avG=(0, -.15, .3, 50))
    bas = pose(**ASSIS, ap=('t', -.42, -.42, 1.08), axe=(-.25, -.95, -.35), dess=(0, .3, -1), mD=('a', 0), coudeD=(-1, .4, 0), torse=(26, -14, 14), tete=(0, 0, -14), cou=(10, 0, -6), avD=(0, -.1, .2, 40))
    rev = pose(**ASSIS, ap=('t', .22, -.38, 1.42), axe=(.7, -.3, .6), dess=(.7, -.2, -.6), mD=('a', 0), coudeD=(-.8, .0, -.5), torse=(10, 0, 34), tete=(0, 0, -30))
    rev2 = pose(**ASSIS, ap=('t', -.5, -.3, 1.45), axe=(-.9, -.3, .2), dess=(-.3, -.1, -1), mD=('a', 0), coudeD=(-.9, .4, -.3), torse=(10, -8, -20), tete=(0, 0, 14))
    cles('melee', [(0, b), (.3, haut), (.52, bas), (.8, rev), (1.0, rev2), (1.5, b)], True)
    cab = pose(ASSIS, {**S_EPAULE, 'ap': ('t', -.34, -.2, 1.7), 'axe': (-.1, .1, 1)}, cR=(-38, 0, 0), cp=(0, .16, .3), cou=(18, 0, 10), ctete=(20, 0, 0), avD=(0, -.25, .62, 70), avG=(0, -.1, .75, 80), arD=(0, -.12, 0, 0), arG=(0, -.05, 0, 0), torse=(24, 0, 0), pelvR=(0, 0, 0), queue=(-20, 0, 0), tete=(10, 0, 0))
    cles('cabre', [(0, b), (.45, cab), (.7, modif(cab, cR=(-34, 0, 0), avD=(0, -.1, .75, 85), avG=(0, -.25, .6, 70))), (1.2, b)])
    # chute : le cheval s'abat sur le flanc, le cavalier est projeté
    jet = dict(ap=('p', -1.3, -.9, .04), axe=(-.6, -.8, 0), dess=(1, -.6, 0))
    rid = dict(assis=(0,), pelv=(-.95, -.35, -.83), pelvR=(-88, 0, 40), torse=(0, 5, 6), tete=(0, 0, 30), pD=(-.95, -.9, .09, -50, 10), pG=(-.5, -1.0, .09, -50, 60), poleD=(-.4, -.4, 1), poleG=(0, 0, 1), mD=('h', -.6, .06, 1.3), mG=('h', .45, .06, 1.65), coudeG=(.7, .8, -.3), coudeD=(-.55, .8, -.2), **jet)
    chute = dict(cR=(6, 84, 10), cp=(-.1, 0, -.92), cou=(22, 0, -8), ctete=(-10, 0, 0), membres=(1,), avD=(0, -.25, .12, 20), avG=(0, .05, .2, 40), arD=(0, .1, .08, 10), arG=(0, -.25, .15, 20), queue=(-10, 0, 12))
    mi = pose(**{**ASSIS, **S_EPAULE, 'assis': (.999,)}, cR=(20, 18, 0), cp=(0, -.1, -.3), cou=(24, 0, 0), ctete=(10, 0, 0), avD=(0, .25, .12, 60), avG=(0, .3, .1, 60), membres=(.2,), )
    mi.update(mG=('h', .4, -.35, 1.5), mD=('h', -.4, -.3, 1.6), ap=('p', -.7, -.6, 1.2), axe=(-.5, -.5, .8), torse=(22, -8, 0))
    fin = pose(**rid, **chute)
    cles('mort1', [(0, modif(b, mD=('h', -.25, -.28, 1.05), mG=('h', .2, -.35, 1.1), ap=('p', -.5, -.2, 1.8))), (.35, mi), (.9, modif(fin, cR=(6, 88, 10), cp=(-.1, 0, -.93))), (1.1, modif(fin, cR=(6, 80, 10), cp=(-.1, 0, -.9), cou=(10, 0, -8))), (1.4, fin)])
    hr = pose(**ASSIS, ap=('t', -.3, -.15, 1.9), axe=(-.1, -.1, 1), dess=(0, -1, 0), mD=('a', 0), coudeD=(-1, .2, 0), torse=(-3, 0, 5), tete=(-10, 0, 0))
    cles('vivat', [(0, b), (.4, hr), (.8, modif(hr, ap=('t', -.34, -.2, 1.65))), (1.2, hr), (1.8, b)], True)
    # Napoléon
    main = dict(ap=('p', 0, 0, -3), op=('p', 0, 0, -3), mD=('h', -.02, -.155, 1.2), coudeD=(-1, .4, -.1))
    cycle('n_repos', repos(main, 22), 150)
    cycle('n_lunette', repos({**LUNET, 'tete': (2, 0, 0)}, 0), 120)
    cycle('n_galop', allure(GALOP, .27, 1.05, .36, .06, 5, {**main, 'mD': ('h', -.25, -.2, 1.0)}, 9), 17, 5.0)
    n0, n1 = pose(**ASSIS, **main), pose(**ASSIS, ap=('p', 0, 0, -3), op=('p', 0, 0, -3), mD=('h', -.22, -.62, 1.5), coudeD=(-.8, .3, -.5), torse=(6, 0, 12))
    cles('n_ordre', [(0, n0), (.5, n1), (1.3, n1), (1.9, n0)])
    return c


# ------------------------------------------------------------------ cuisson
def armature(nom, os_):
    a = bpy.data.armatures.new(nom); ob = bpy.data.objects.new(nom, a)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, q, p) in os_.items():
        b = a.edit_bones.new(n); b.head, b.tail = h, q
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def cuire(ob, os_, clips, monte):
    """Cuit tous les clips bout à bout dans une seule action ; renvoie leur table."""
    repos = {n: ob.data.bones[n].matrix_local.copy() for n in os_}
    rl = {n: (repos[p].inverted() @ repos[n] if p else repos[n]).inverted() for n, (_, _, p) in os_.items()}
    table, lignes = {}, []
    for nom, c in clips.items():
        table[nom] = dict(debut=len(lignes), n=c['n'], boucle=c['boucle'], distance=c['dist'])
        bpy.context.scene.timeline_markers.new(nom, frame=len(lignes))
        for i in range(c['n']):
            if 'f' in c:
                D = evalue(c['f'](i / c['n']), monte)
            else:
                D = interpole(c['cles'], min(i / IPS, c['cles'][-1][0]), monte)
            M = {n: D[n] @ repos[n] for n in os_}
            l = []
            for n, (_, _, p) in os_.items():
                b = rl[n] @ (M[p].inverted() @ M[n] if p else M[n])
                t, q, _ = b.decompose()
                l += [*t, *q]
            lignes.append(l)
    A = np.array(lignes)
    # continuité des quaternions
    for k in range(len(os_)):
        q = A[:, k * 7 + 3:k * 7 + 7]
        for i in range(1, len(q)):
            if np.dot(q[i], q[i - 1]) < 0: q[i] *= -1
    act = bpy.data.actions.new(ob.name + '_mouvements')
    slot = act.slots.new('OBJECT', ob.name)
    cb = act.layers.new('Base').strips.new(type='KEYFRAME').channelbag(slot, ensure=True)
    ad = ob.animation_data_create(); ad.action = act; ad.action_slot = slot
    fr = np.arange(len(A), dtype='f')
    for k, n in enumerate(os_):
        ob.pose.bones[n].rotation_mode = 'QUATERNION'
        for prop, nb, o in (('location', 3, 0), ('rotation_quaternion', 4, 3)):
            for i in range(nb):
                fc = cb.fcurves.new(f'pose.bones["{n}"].{prop}', index=i)
                fc.keyframe_points.add(len(A))
                fc.keyframe_points.foreach_set('co', np.column_stack([fr, A[:, k * 7 + o + i].astype('f')]).ravel())
                fc.keyframe_points.foreach_set('interpolation', np.ones(len(A), 'i'))
                fc.update()
    sc = bpy.context.scene
    sc.render.fps = IPS; sc.frame_start = 0; sc.frame_end = len(A) - 1
    return table
