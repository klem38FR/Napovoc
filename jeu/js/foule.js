// Rendu de foule : chaque soldat est une instance dont le squelette est lu
// dans une texture où toutes les animations Blender ont été précalculées.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';

const charge = new GLTFLoader();
const DEF_VERTEX = `
uniform highp sampler2D tOs;
attribute float aImage; attribute vec3 aTeinte;
attribute vec4 skinIndex; attribute vec4 skinWeight;
varying vec3 vTeinte; varying vec2 vMR;
mat4 osMat(float b){ int y=int(aImage+.5); int x=int(b+.5)*3;
  vec4 a=texelFetch(tOs,ivec2(x,y),0), c=texelFetch(tOs,ivec2(x+1,y),0), d=texelFetch(tOs,ivec2(x+2,y),0);
  return mat4(a.x,c.x,d.x,0., a.y,c.y,d.y,0., a.z,c.z,d.z,0., a.w,c.w,d.w,1.); }
mat4 peau(){ mat4 m=osMat(skinIndex.x)*skinWeight.x; if(skinWeight.y>.001) m+=osMat(skinIndex.y)*skinWeight.y; return m; }
`;

function habille(mat, tex, rigide) {
  mat.onBeforeCompile = s => {
    if (!rigide) s.uniforms.tOs = { value: tex };
    const def = rigide ? 'attribute vec3 aTeinte; varying vec3 vTeinte; varying vec2 vMR;\n' : DEF_VERTEX;
    s.vertexShader = def + s.vertexShader
      .replace('#include <beginnormal_vertex>', rigide || mat.isMeshDepthMaterial ? '#include <beginnormal_vertex>' : 'mat4 mPeau=peau(); vec3 objectNormal=mat3(mPeau)*normal;')
      .replace('#include <begin_vertex>', (rigide ? 'vec3 transformed=position;' : (mat.isMeshDepthMaterial ? 'mat4 mPeau=peau();' : '') + 'vec3 transformed=(mPeau*vec4(position,1.)).xyz;')
        + ' vTeinte=aTeinte; vMR=uv;');
    s.fragmentShader = 'varying vec3 vTeinte; varying vec2 vMR;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=vTeinte;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=1.-vMR.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMR.x;');
  };
  mat.customProgramCacheKey = () => (rigide ? 'rigide' : 'peau') + mat.type;
  return mat;
}

function instancie(geo, tex, max, ombre) {
  const g = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index); const { fin, gros } = geo.userData; if (gros) g.setDrawRange(0, fin);
  const aImage = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  const aTeinte = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aTeinte', aTeinte); if (tex) g.setAttribute('aImage', aImage);
  const rigide = !tex;
  const m = new THREE.InstancedMesh(g, habille(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1 }), tex, rigide), max);
  m.customDepthMaterial = habille(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), tex, rigide);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.castShadow = ombre; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false;
  if (gros) { m.onBeforeShadow = () => g.setDrawRange(fin, gros); m.onAfterShadow = () => g.setDrawRange(0, fin); }
  m.aImage = aImage; m.aTeinte = aTeinte; m.capacite = max;
  return m;
}

/** Réunit deux niveaux de détail : le fin se voit, le grossier, rangé à la suite, ne sert qu'à l'ombre portée. */
function avecOmbre(fin, gros) {
  const g = new THREE.BufferGeometry(), n = fin.attributes.position.count, m = gros.attributes.position.count;
  for (const k of ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight']) {
    const a = fin.attributes[k], b = gros.attributes[k]; if (!a) continue;
    const t = a.itemSize, d = new a.array.constructor((n + m) * t);
    let o = 0; for (const q of [a, b]) { const r = q.isInterleavedBufferAttribute, e = r ? q.data.array : q.array, pas = r ? q.data.stride : t, d0 = r ? q.offset : 0; for (let i = 0; i < q.count; i++) for (let c = 0; c < t; c++) d[o++] = e[i * pas + d0 + c]; }
    g.setAttribute(k, new THREE.BufferAttribute(d, t, a.normalized));
  }
  const I = fin.index.array, J = gros.index.array, ix = new Uint32Array(I.length + J.length); ix.set(I); for (let i = 0; i < J.length; i++) ix[I.length + i] = J[i] + n;
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData = { fin: I.length, gros: J.length }; return g;
}

/** Une famille de modèles partageant un squelette (homme ou cavalier). */
export class Famille {
  constructor(scene) { this.scene = scene; this.lots = new Map(); this.geos = new Map(); }

  async charge(url, progres) {
    const [gltf, meta] = await Promise.all([charge.loadAsync(url + '.glb', progres), fetch(url + '.json').then(r => r.json())]);
    this.clips = meta.clips; this.ips = meta.ips;
    let squelette;
    gltf.scene.traverse(o => { if (o.isSkinnedMesh) { squelette ??= o.skeleton; this.geos.set(o.name, o.geometry); } });
    for (const k of [...this.geos.keys()].sort()) { const [, nom, l] = k.match(/^(.*)_(\d)$/) ?? []; const g = this.geos.get(`${nom}_${+l + 1}`); if (g) this.geos.set(k, avecOmbre(this.geos.get(k), g)); }
    const os = squelette.bones, L = os.length * 3;
    const anim = gltf.animations[0];
    const H = Math.round(anim.duration * this.ips) + 1;
    const d = new Float32Array(L * H * 4);
    const mix = new THREE.AnimationMixer(gltf.scene); mix.clipAction(anim).setLoop(THREE.LoopOnce).play().clampWhenFinished = true;
    const m = new THREE.Matrix4();
    this.positions = {};                       // trajectoire de certains os (arme, main)
    for (let f = 0; f < H; f++) {
      mix.setTime(Math.min(f / this.ips, anim.duration - 1e-5)); gltf.scene.updateMatrixWorld(true);
      for (let b = 0; b < os.length; b++) {
        m.multiplyMatrices(os[b].matrixWorld, squelette.boneInverses[b]);
        const e = m.elements;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[(f * L + b * 3 + r) * 4 + c] = e[r + c * 4];
      }
    }
    this.tex = new THREE.DataTexture(d, L, H, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    this.os = os.map(b => b.name); this.donnees = d; this.largeur = L;
  }

  /** Transforme un point de repos par l'os donné à une image donnée (espace du modèle). */
  point(os, image, p, out = new THREE.Vector3()) {
    const b = this.os.indexOf(os), d = this.donnees, o = (Math.round(image) * this.largeur + b * 3) * 4;
    return out.set(d[o] * p[0] + d[o + 1] * p[1] + d[o + 2] * p[2] + d[o + 3], d[o + 4] * p[0] + d[o + 5] * p[1] + d[o + 6] * p[2] + d[o + 7],
      d[o + 8] * p[0] + d[o + 9] * p[1] + d[o + 10] * p[2] + d[o + 11]);
  }

  /** axe : vecteur de repos transformé par la seule rotation de l'os. */
  axe(os, image, p, out = new THREE.Vector3()) {
    const b = this.os.indexOf(os), d = this.donnees, o = (Math.round(image) * this.largeur + b * 3) * 4;
    return out.set(d[o] * p[0] + d[o + 1] * p[1] + d[o + 2] * p[2], d[o + 4] * p[0] + d[o + 5] * p[1] + d[o + 6] * p[2], d[o + 8] * p[0] + d[o + 9] * p[1] + d[o + 10] * p[2]);
  }

  debut() { for (const l of this.lots.values()) l.n = 0; }

  ajoute(modele, niveau, x, y, z, cap, ech, image, teinte = 1) {
    const nom = modele + '_' + niveau;
    let l = this.lots.get(nom);
    if (!l) { l = { n: 0, mesh: null, cap: 0 }; this.lots.set(nom, l); }
    if (l.n >= l.cap) this.agrandit(nom, l);
    const i = l.n++, e = l.mesh.instanceMatrix.array, o = i * 16, c = Math.cos(cap) * ech, s = Math.sin(cap) * ech;
    e[o] = c; e[o + 1] = 0; e[o + 2] = -s; e[o + 4] = 0; e[o + 5] = ech; e[o + 6] = 0; e[o + 8] = s; e[o + 9] = 0; e[o + 10] = c; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1;
    l.mesh.aImage.array[i] = image;
    const t = l.mesh.aTeinte.array; t[i * 3] = t[i * 3 + 1] = t[i * 3 + 2] = teinte;
  }

  agrandit(nom, l) {
    const cap = Math.max(32, l.cap * 2), m = instancie(this.geos.get(nom), this.tex, cap, true);
    if (l.mesh) {
      m.instanceMatrix.array.set(l.mesh.instanceMatrix.array); m.aImage.array.set(l.mesh.aImage.array); m.aTeinte.array.set(l.mesh.aTeinte.array);
      this.scene.remove(l.mesh); l.mesh.dispose(); l.mesh.material.dispose();
    }
    this.scene.add(m); l.mesh = m; l.cap = cap;
  }

  fin() {
    for (const l of this.lots.values()) {
      const m = l.mesh; if (!m) continue;
      m.count = l.n; m.visible = l.n > 0;
      if (!l.n) continue;
      for (const [a, k] of [[m.instanceMatrix, 16], [m.aImage, 1], [m.aTeinte, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * k); a.needsUpdate = true; }
    }
  }
}

/** Objets rigides (canons, maisons, arbres) : géométries nommées. */
export async function chargeDecor(url, progres) {
  const gltf = await charge.loadAsync(url + '.glb', progres), geos = {};
  gltf.scene.traverse(o => { if (o.isMesh) geos[o.name] = o.geometry; });
  return geos;
}

/** Distance caméra-sujet : ce qui s'interpose devant le sujet devient une trame ajourée (0 : rien ne s'efface). */
export const voile = { value: 0 };
function efface(mat) {
  const avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey;
  mat.onBeforeCompile = s => {
    avant(s); s.uniforms.uVoile = voile;
    s.fragmentShader = 'uniform float uVoile;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uVoile > 0. && vViewPosition.z < uVoile - 5.) { float q = smoothstep(.46, .26, length(vViewPosition.xy) / vViewPosition.z) * .8, t = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (t < q) discard; }`);
  };
  mat.customProgramCacheKey = () => cle() + 'voile';
}

export class Objets {
  constructor(scene, geo, max, ombre = true, ajoure = false) { this.mesh = instancie(geo, null, max, ombre); if (ajoure) efface(this.mesh.material); scene.add(this.mesh); this.n = 0; }
  debut() { this.n = 0; }
  ajoute(mat, teinte = 1) {
    if (this.n >= this.mesh.capacite) return;
    mat.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    const t = this.mesh.aTeinte.array; t[this.n * 3] = t[this.n * 3 + 1] = t[this.n * 3 + 2] = teinte; this.n++;
  }
  fin() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; m.instanceMatrix.needsUpdate = true; m.aTeinte.needsUpdate = true; }
}
