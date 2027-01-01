"""Construit tous les modèles du jeu et les exporte en glTF.

  blender --background --python blender/construire.py
  (ou, sans interface : pip install bpy && python blender/construire.py)
Option : un ou plusieurs noms parmi homme, cavalier, decor.
"""
import json
import os
import struct
import sys
import time
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import bpy
from atelier import *
from homme import SOLDATS, CAVALIERS, OS_HOMME, C, soldat
from cheval import OS_CHEVAL, cheval
from animations import armature, cuire, clips_homme, clips_cavalier
import decor as d

SORTIE = os.path.join(ICI, '..', 'jeu', 'modeles')
SOURCES = os.path.join(ICI, 'scenes')


def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.timeline_markers.clear()


def exporte(nom, anim):
    os.makedirs(SORTIE, exist_ok=True); os.makedirs(SOURCES, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(SORTIE, nom + '.glb'), export_format='GLB', export_animations=anim, export_animation_mode='ACTIVE_ACTIONS',
        export_force_sampling=True, export_optimize_animation_size=False, export_skins=anim, export_def_bones=False, export_influence_nb=4,
        export_vertex_color='NAME', export_vertex_color_name='Couleur', export_yup=True, export_apply=False, export_current_frame=False, export_anim_slide_to_zero=True)
    allege(os.path.join(SORTIE, nom + '.glb'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SOURCES, nom + '.blend'), compress=True)
    print(nom, os.path.getsize(os.path.join(SORTIE, nom + '.glb')) // 1024, 'Ko')


def allege(chemin):
    """Range normales, couleurs, matière et poids sur un octet : fichier bien plus léger, rendu identique à l'œil."""
    b = open(chemin, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    T = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5125: 'u4'}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    lit = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, i in p['attributes'].items(): lit[i] = k
    sortie, vues = bytearray(), []
    for i, a in enumerate(j['accessors']):
        v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = N[a['type']]
        x = np.frombuffer(bin_, '<' + T[a['componentType']], a['count'] * c, o).reshape(-1, c); k = lit.get(i); pas = None
        if k == 'NORMAL':
            x = np.hstack([np.round(x * 127).astype('i1'), np.zeros((len(x), 1), 'i1')]); a.update(componentType=5120, normalized=True); pas = 4
        elif k == 'TEXCOORD_0':
            x = np.hstack([np.round(np.clip(x, 0, 1) * 255).astype('u1'), np.zeros((len(x), 2), 'u1')]); a.update(componentType=5121, normalized=True); pas = 4
        elif k == 'WEIGHTS_0':
            x = np.round(x * 255).astype('i4'); g = x.argmax(1); x[np.arange(len(x)), g] += 255 - x.sum(1); x = x.astype('u1'); a.update(componentType=5121, normalized=True)
        while len(sortie) % 4: sortie.append(0)
        w = dict(buffer=0, byteOffset=len(sortie), byteLength=x.nbytes)
        if 'target' in v: w['target'] = v['target']
        if pas: w['byteStride'] = pas
        sortie += x.tobytes(); a['bufferView'] = len(vues); a.pop('byteOffset', None); vues.append(w)
    while len(sortie) % 4: sortie.append(0)
    j['bufferViews'] = vues; j['buffers'] = [dict(byteLength=len(sortie))]
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = j.get(k, []) + ['KHR_mesh_quantization']
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(chemin, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(sortie)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(sortie), 0x004E4942) + sortie)


def personnages(nom, liste, os_, clips, monte):
    vide()
    arm = armature(nom, os_)
    for k, u in liste.items():
        for lod in range(3):
            M = Maillage(lod, hash(k) % 1000 if False else sum(map(ord, k)))
            if monte: cheval(M, u)
            n = len(M.v)
            soldat(M, u)
            if monte:   # l'occlusion se calcule cavalier en selle
                for i in range(n, len(M.v)): M.v[i] = M.v[i] + V(0, .04, 5)
            M.occlusion(.62)
            if monte:
                for i in range(n, len(M.v)): M.v[i] = M.v[i] - V(0, .04, 5)
            o = M.objet(f'{k}_{lod}', arm)
            print('  %s_%d : %d triangles' % (k, lod, o['triangles']))
    table = cuire(arm, os_, clips, monte)
    exporte(nom, True)
    with open(os.path.join(SORTIE, nom + '.json'), 'w') as f:
        json.dump(dict(ips=30, clips=table, unites=list(liste)), f, indent=1)


def decors():
    vide()
    vert, ocre = hexa('#5a6440'), hexa('#b98a35')
    pieces = {
        'canon': lambda M: d.canon(M, vert), 'roue': lambda M: d.roue(M, vert), 'caisson': lambda M: d.caisson(M, vert),
        'a_canon': lambda M: d.canon(M, ocre), 'a_roue': lambda M: d.roue(M, ocre), 'a_caisson': lambda M: d.caisson(M, ocre),
        'maison1': d.maison, 'maison2': lambda M: d.maison(M, 12, 7, 3.2, 3.6, '#7a3b2e', False, hexa('#e3dac6'), hexa('#7a5138')),
        'maison3': lambda M: d.maison(M, 7.5, 6, 4.6, 2.8, '#5a7087', True, hexa('#cdb98f')),
        'eglise': d.eglise, 'moulin': d.moulin, 'ailes': d.ailes, 'arbre1': d.arbre, 'arbre2': lambda M: d.arbre(M, 11), 'peuplier': d.peuplier, 'buisson': d.buisson,
        'cloture': d.cloture, 'gerbe': d.gerbe,
    }
    for k, f in pieces.items():
        for lod in range(2):
            M = Maillage(lod, 7 + sum(map(ord, k))); f(M)
            M.occlusion(.55, .35 if 'canon' in k or 'roue' in k else 1.2, 20)
            o = M.objet(f'{k}_{lod}')
            print('  %s_%d : %d triangles' % (k, lod, o['triangles']))
    exporte('decor', False)


if __name__ == '__main__':
    args = [a for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]) if a in ('homme', 'cavalier', 'decor')]
    t = time.time()
    if not args or 'homme' in args: personnages('homme', SOLDATS, OS_HOMME, clips_homme(), False)
    if not args or 'cavalier' in args: personnages('cavalier', CAVALIERS, {**OS_HOMME, **OS_CHEVAL}, clips_cavalier(), True)
    if not args or 'decor' in args: decors()
    print('fini en %.0f s' % (time.time() - t))
