"""Boîte à outils de modélisation : tout le maillage est construit par code.

Chaque sommet porte une couleur, un couple (métal, rugosité) rangé dans les UV,
et au plus deux influences d'os. Repère Blender : Z vers le haut, l'unité regarde
vers -Y (donc +Z une fois exportée en glTF). Droite du soldat = -X (suffixe D).
"""
import math
import random
import bpy
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

TAU = math.tau
MAT = (0.0, 0.85)       # tissu
CUIR = (0.0, 0.5)
ACIER = (0.9, 0.3)
LAITON = (0.9, 0.35)
BOIS = (0.0, 0.55)
PEAU = (0.0, 0.6)


def V(*a):
    return Vector(a)


def hexa(h):
    """'#rrggbb' sRGB vers linéaire."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


class Maillage:
    """Accumulateur de géométrie. `detail` : 0 = proche, 1 = moyen, 2 = lointain."""

    def __init__(self, detail=0, graine=1):
        self.v, self.f, self.c, self.m, self.w = [], [], [], [], []
        self.pans = []
        self.double = set()   # sommets de surfaces ouvertes, éclairées des deux côtés
        self.detail = detail
        self.fc = {}          # couleur propre à une face : limites nettes entre deux tissus
        self.rng = random.Random(graine)

    def seg(self, n):
        return max(3, [n, int(n * .6 + .5), int(n * .42 + .5)][self.detail])

    def add(self, p, coul, mat, w):
        self.v.append(Vector(p)); self.c.append(coul); self.m.append(mat)
        self.w.append(w if isinstance(w, dict) else {w: 1.0})
        return len(self.v) - 1

    def loft(self, anneaux, coul, w=None, mat=MAT, n=12, bouts=(True, True), p=2.0, bruit=0.0, net=False, pli=None):
        """Peau tendue entre des anneaux (centre, axeA, axeB[, poids[, couleur]]).
        net : chaque bande prend la couleur de son anneau d'arrivée, sans dégradé.
        pli(k, t) : relief ajouté (mètres) selon l'anneau (0 à 1) et l'angle ; pli peut aussi valoir (amplitude, sens)."""
        n = self.seg(n)
        # sens de parcours tel que les normales sortent toujours
        sens = sum((Vector(q[0]) - Vector(r[0])).dot(Vector(r[1]).cross(Vector(r[2])).normalized()) for r, q in zip(anneaux, anneaux[1:]))
        if sens < 0:
            anneaux = [(r[0], r[1], -Vector(r[2]), *r[3:]) for r in anneaux]
        prec = prem = None
        for k_an, an in enumerate(anneaux):
            c, a, b = Vector(an[0]), Vector(an[1]), Vector(an[2])
            wi = an[3] if len(an) > 3 and an[3] is not None else w
            co = an[4] if len(an) > 4 else coul
            ids = []
            for i in range(n):
                t = TAU * (i + .5) / n
                ct, st = math.cos(t), math.sin(t)
                if p != 2:
                    ct = math.copysign(abs(ct) ** (2 / p), ct)
                    st = math.copysign(abs(st) ** (2 / p), st)
                q = c + a * ct + b * st
                if pli and self.detail == 0:
                    q += (q - c).normalized() * pli(k_an / (len(anneaux) - 1), t)
                if bruit:
                    q += (q - c).normalized() * (self.rng.random() - .5) * 2 * bruit
                ids.append(self.add(q, co, mat, wi))
            if prec:
                for i in range(n):
                    j = (i + 1) % n
                    if net: self.fc[len(self.f)] = co
                    self.f.append((prec[i], prec[j], ids[j], ids[i]))
            else:
                prem = ids
            prec = ids
        if bouts[0]:
            self.f.append(tuple(reversed(prem)))
        if bouts[1]:
            self.f.append(tuple(prec))

    def lisse(self, anneaux, n=2):
        """Intercale des anneaux (Catmull-Rom) sur le modèle proche."""
        if self.detail: return anneaux
        r, N = [], len(anneaux)
        def w_(x): return x if isinstance(x, dict) else {x: 1.0}
        for i in range(N - 1):
            p = [anneaux[max(0, min(N - 1, i + d))] for d in (-1, 0, 1, 2)]
            for j in range(n):
                t = j / n
                q = [(.5 * (2 * Vector(b) + (Vector(c) - Vector(a)) * t + (2 * Vector(a) - 5 * Vector(b) + 4 * Vector(c) - Vector(d)) * t * t + (3 * Vector(b) - Vector(a) - 3 * Vector(c) + Vector(d)) * t ** 3))
                     for a, b, c, d in zip(*(k[:3] for k in p))]
                if len(p[1]) > 3:
                    if p[1][3] is None: q.append(None)
                    else:
                        a, b = w_(p[1][3]), w_(p[2][3]); m = {k: a.get(k, 0) * (1 - t) + b.get(k, 0) * t for k in {**a, **b}}
                        m = dict(sorted(m.items(), key=lambda e: -e[1])[:2]); S = sum(m.values()); q.append({k: v / S for k, v in m.items() if v > 0})
                if len(p[1]) > 4: q.append(tuple(x * (1 - t) + y * t for x, y in zip(p[1][4], p[2][4])))
                r.append(tuple(q))
        return r + [anneaux[-1]]

    def vert(self, profil, coul, w=None, mat=MAT, n=12, x=0, **k):
        """Loft vertical : profil = (z, rx, ry[, cy[, poids[, couleur]]])."""
        an = []
        for q in profil:
            cy = q[3] if len(q) > 3 else 0
            r = [V(x, cy, q[0]), V(q[1], 0, 0), V(0, q[2], 0), q[4] if len(q) > 4 else None]
            if len(q) > 5:
                r.append(q[5])
            an.append(r)
        self.loft(an, coul, w, mat, n, **k)

    def tube(self, pts, r, coul, w, mat=MAT, n=6, plat=1.0, bouts=(True, True)):
        """Tube le long d'une polyligne ; r = nombre ou liste."""
        pts = [Vector(q) for q in pts]
        if self.detail == 2 and len(pts) > 4:
            g = list(range(0, len(pts) - 1, 2)) + [len(pts) - 1]
            if isinstance(r, (list, tuple)): r = [r[i] for i in g]
            if isinstance(w, list): w = [w[i] for i in g]
            pts = [pts[i] for i in g]
        an, ref = [], None
        for i, q in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if ref is None:
                ref = d.orthogonal().normalized()
            a = (ref - d * ref.dot(d)).normalized(); ref = a
            b = d.cross(a)
            ri = r[i] if isinstance(r, (list, tuple)) else r
            an.append((q, a * ri, b * ri * plat, w[i] if isinstance(w, list) else w))
        self.loft(an, coul, None, mat, n, bouts)

    def boule(self, c, r, coul, w, mat=MAT, n=8, m=5, rot=None, bruit=0):
        r = Vector(r) if hasattr(r, '__len__') else V(r, r, r)
        rot = rot or Matrix.Identity(3)
        m = max(3, [m, m - 1, m - 2][self.detail])
        an = []
        for i in range(m + 1):
            t = -math.pi / 2 + math.pi * (i + (.18 if i == 0 else -.18 if i == m else 0)) / m
            an.append((Vector(c) + rot @ V(0, 0, r.z * math.sin(t)), rot @ V(r.x * math.cos(t), 0, 0),
                       rot @ V(0, r.y * math.cos(t), 0)))
        self.loft(an, coul, w, mat, n, bruit=bruit)

    def boite(self, c, t, coul, w, mat=MAT, rot=None, ch=.12):
        """Boîte à arêtes abattues ; t = dimensions totales."""
        rot = rot or Matrix.Identity(3)
        hx, hy, hz = (q / 2 for q in t)
        k = min(hx, hy, hz) * ch * 2
        if self.detail == 2:
            niv = [(-hz, 0), (hz, 0)]
        else:
            niv = [(-hz, k), (-hz + k, 0), (hz - k, 0), (hz, k)]
        prec = prem = None
        for z, r in niv:
            x, y = hx - r, hy - r
            co = [(-x, -y), (x, -y), (x, y), (-x, y)] if self.detail else \
                 [(-x + k, -y), (x - k, -y), (x, -y + k), (x, y - k), (x - k, y), (-x + k, y), (-x, y - k), (-x, -y + k)]
            ids = [self.add(Vector(c) + rot @ V(a, b, z), coul, mat, w) for a, b in co]
            if prec:
                for i in range(len(ids)):
                    j = (i + 1) % len(ids)
                    self.f.append((prec[i], prec[j], ids[j], ids[i]))
            else:
                prem = ids
            prec = ids
        self.f.append(tuple(reversed(prem))); self.f.append(tuple(prec))

    def nappe(self, fn, nu, nv, coul, w, mat=MAT):
        """Surface paramétrée fn(u,v) ; coul et w peuvent être des fonctions de (u,v)."""
        nu, nv = max(1, [nu, nu // 2 + 1, nu // 3 + 1][self.detail]), max(1, [nv, nv // 2 + 1, nv // 3 + 1][self.detail])
        g = [[self.add(fn(i / nu, j / nv), coul(i / nu, j / nv) if callable(coul) else coul, mat,
                       w(i / nu, j / nv) if callable(w) else w) for i in range(nu + 1)] for j in range(nv + 1)]
        self.double.update(i for l in g for i in l)
        f0 = len(self.f)
        for j in range(nv):
            for i in range(nu):
                if callable(coul): self.fc[len(self.f)] = coul((i + .5) / nu, (j + .5) / nv)
                self.f.append((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
        self.pans.append((f0, len(self.f)))

    def ruban(self, pts, larg, coul, w, mat=CUIR, nrm=None):
        """Bande plate suivant des points (point, normale)."""
        if self.detail == 0 and len(pts) > 3:
            W = w if isinstance(w, list) else [w] * len(pts)
            an = self.lisse([(q, n, n, W[i]) for i, (q, n) in enumerate(pts)], 2)
            pts, w = [(a[0], a[1]) for a in an], [a[3] for a in an]
        prec, f0 = None, len(self.f)
        for i, (q, nr) in enumerate(pts):
            a, b = pts[max(i - 1, 0)][0], pts[min(i + 1, len(pts) - 1)][0]
            s = (Vector(b) - Vector(a)).cross(Vector(nr)).normalized() * larg / 2
            wi = w[i] if isinstance(w, list) else w
            ids = (self.add(Vector(q) - s, coul, mat, wi), self.add(Vector(q) + s, coul, mat, wi))
            self.double.update(ids)
            if prec:
                self.f.append((prec[0], prec[1], ids[1], ids[0]))
            prec = ids
        self.pans.append((f0, len(self.f)))

    def transforme(self, debut, M):
        for i in range(debut, len(self.v)):
            self.v[i] = M @ self.v[i]

    def sculpte(self, debut, bosses):
        """Déplace les sommets : bosses = (centre, rayon, déplacement)."""
        for i in range(debut, len(self.v)):
            p = self.v[i]; d = V(0, 0, 0)
            for c, r, k in bosses:
                e = (p - Vector(c)).length_squared / (r * r)
                if e < 6: d += Vector(k) * math.exp(-e)
            self.v[i] = p + d

    def fond(self, d, f0, voxel, cible):
        """Fond en une seule peau organique les volumes ajoutés depuis le sommet d et la face f0."""
        me = bpy.data.meshes.new('fond'); me.from_pydata([tuple(v) for v in self.v[d:]], [], [tuple(i - d for i in f) for f in self.f[f0:]])
        ob = bpy.data.objects.new('fond', me); bpy.context.scene.collection.objects.link(ob)
        m = ob.modifiers.new('a', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
        m = ob.modifiers.new('b', 'SMOOTH'); m.factor = .5; m.iterations = 4
        m = ob.modifiers.new('c', 'DECIMATE'); dg = bpy.context.evaluated_depsgraph_get()
        m.show_viewport = False; dg.update(); n = sum(len(q.vertices) - 2 for q in ob.evaluated_get(dg).data.polygons)
        m.ratio = min(1, cible / n); m.show_viewport = True; dg.update(); ev = ob.evaluated_get(dg).data
        vs = [q.co.copy() for q in ev.vertices]; fs = [tuple(q.vertices) for q in ev.polygons]
        kd = KDTree(len(self.v) - d)
        for i in range(d, len(self.v)): kd.insert(self.v[i], i)
        kd.balance(); cs, ms, ws = [], [], []
        for q in vs:
            pr = [(i, 1 / (e + .012) ** 2) for _, i, e in kd.find_n(q, 6)]; S = sum(k for _, k in pr); w = {}
            for i, k in pr:
                for b, x in self.w[i].items(): w[b] = w.get(b, 0) + x * k / S
            w = dict(sorted(w.items(), key=lambda e: -e[1])[:2]); T = sum(w.values()); ws.append({b: x / T for b, x in w.items()})
            cs.append(tuple(sum(self.c[i][j] * k for i, k in pr) / S for j in range(3))); ms.append(self.m[pr[0][0]])
        self.v[d:], self.c[d:], self.m[d:], self.w[d:] = vs, cs, ms, ws
        self.f[f0:] = [tuple(i + d for i in f) for f in fs]
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)

    def occlusion(self, force=.6, portee=.35, rayons=26):
        """Occlusion ambiante cuite dans les couleurs, par lancer de rayons."""
        bvh = BVHTree.FromPolygons(self.v, self.f)
        nor = [V(0, 0, 0) for _ in self.v]
        for f in self.f:
            n = (self.v[f[1]] - self.v[f[0]]).cross(self.v[f[-1]] - self.v[f[0]])
            for i in f:
                nor[i] += n
        dirs = []
        for i in range(rayons):
            z = 1 - 2 * (i + .5) / rayons
            r, a = math.sqrt(1 - z * z), i * 2.39996
            dirs.append(V(r * math.cos(a), r * math.sin(a), z))
        cote = [0.0] * len(self.v); self.o = [1.0] * len(self.v)
        for i, p in enumerate(self.v):
            n0, occ, res = nor[i].normalized(), 1, []
            for n in ((n0, -n0) if i in self.double else (n0,)):
                s = t = 0
                for d in dirs:
                    k = d.dot(n)
                    if k < .1: continue
                    t += k
                    h = bvh.ray_cast(p + n * .006, d, portee)
                    if h[0] is not None:
                        s += k * (1 - h[3] / portee) ** .7
                res.append(s / t if t else 0)
            occ = min(res)
            if len(res) == 2: cote[i] = res[0] - res[1]
            o = 1 - force * occ
            # légère irrégularité de teinte, comme un drap usé
            o *= 1 + .07 * noise.noise(p * 9)
            self.o[i] = o

        # les surfaces ouvertes présentent leur face la plus dégagée
        for a, b in self.pans:
            if sum(cote[i] for f in self.f[a:b] for i in f) > 0:
                self.f[a:b] = [tuple(reversed(f)) for f in self.f[a:b]]

    def objet(self, nom, armature=None, angle=48):
        me = bpy.data.meshes.new(nom)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        ca = me.color_attributes.new('Couleur', 'FLOAT_COLOR', 'CORNER')
        o = getattr(self, 'o', [1.0] * len(self.v))
        ca.data.foreach_set('color', np.array([(*(min(1, x * o[i]) for x in self.fc.get(k, self.c[i])), 1) for k, f in enumerate(self.f) for i in f], 'f').ravel())
        uv = me.uv_layers.new(name='MetalRugosite')
        idx = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', idx)
        uv.data.foreach_set('uv', np.array(self.m, 'f')[idx].ravel())
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
        ob = bpy.data.objects.new(nom, me)
        bpy.context.scene.collection.objects.link(ob)
        me.materials.append(materiau())
        if armature:
            for i, w in enumerate(self.w):
                for b, k in w.items():
                    if k > 0:
                        (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([i], k, 'REPLACE')
            ob.parent = armature
            ob.modifiers.new('Armature', 'ARMATURE').object = armature
        ob['triangles'] = sum(len(f) - 2 for f in self.f)
        return ob


def materiau():
    m = bpy.data.materials.get('Uniforme')
    if m: return m
    m = bpy.data.materials.new('Uniforme')
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    col = nt.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Couleur'
    nt.links.new(col.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = .75
    return m


def surface(profil, x=0):
    """Point et normale à la surface d'un profil vertical (z, rx, ry, cy)."""
    pr = sorted((tuple(q[:3]) + ((q[3] if len(q) > 3 else 0),) for q in profil))
    zs = [q[0] for q in pr]

    def f(z, t, off=0.0):
        rx, ry, cy = (float(np.interp(z, zs, [q[i] for q in pr])) for i in (1, 2, 3))
        n = V(math.cos(t) / rx, math.sin(t) / ry, 0).normalized()
        return V(x + rx * math.cos(t), cy + ry * math.sin(t), z) + n * off, n
    return f
