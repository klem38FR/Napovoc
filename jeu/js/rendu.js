// Scène three.js : terrain, ciel, troupes, fumée, marques au sol, caméra.
import * as THREE from 'three';
import { Famille, chargeDecor, Objets, voile } from './foule.js';
import { hauteur, BATIMENTS, arbres, chemin, LIEUX, TAILLE } from './carte.js';

const G = 256, PAS = TAILLE * 1.5 / G, DEMI = TAILLE * .75;
const grille = new Float32Array((G + 1) * (G + 1));
for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) grille[j * (G + 1) + i] = hauteur(i * PAS - DEMI, j * PAS - DEMI);
export function sol(x, z) {
  const a = Math.max(0, Math.min(G - .001, (x + DEMI) / PAS)), b = Math.max(0, Math.min(G - .001, (z + DEMI) / PAS)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * (G + 1) + i;
  return (grille[k] * (1 - u) + grille[k + 1] * u) * (1 - v) + (grille[k + G + 1] * (1 - u) + grille[k + G + 2] * u) * v;
}
const V = THREE.Vector3, SOLEIL = new V(-.55, .62, .5).normalize();
const VENT = new V(.86, 0, -.5).normalize();
const BRUIT = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;

/** Peinture du sol : prairies, cultures, chemin, terre battue du village. */
export function peintSol(N) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), E = N / (2 * DEMI), P = v => (v + DEMI) * E;
  g.fillStyle = '#727b40'; g.fillRect(0, 0, N, N);
  let s = 7; const al = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { const r = (8 + al() * 45) * E, x = al() * N, y = al() * N, d = g.createRadialGradient(x, y, 0, x, y, r), t = ['#8a8c4b', '#5f6f38', '#969457', '#667a3e'][i % 4]; d.addColorStop(0, t + '66'); d.addColorStop(1, t + '00'); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // parcelles cultivées
  const ch = [[-215, -60, 90, 60, .2, '#b79a4f', 1], [-120, -95, 80, 48, .1, '#8a6c46', 2], [20, -98, 84, 46, -.05, '#bfa257', 1], [30, 40, 70, 40, .12, '#8b7048', 2], [-20, 92, 76, 42, .05, '#b99f55', 1], [-150, 60, 60, 44, -.2, '#7d8a45', 0], [205, -60, 70, 60, .3, '#a98f4e', 1], [240, -150, 90, 60, .1, '#876a45', 2], [-255, 40, 60, 90, .1, '#c0a65d', 1], [110, 62, 60, 40, -.1, '#8c9049', 0], [-60, -215, 110, 50, .04, '#8b9150', 0], [110, 220, 110, 50, .1, '#b39a53', 1], [-120, 225, 90, 50, -.06, '#876d47', 2]];
  for (const [x, z, l, h, a, col, t] of ch) {
    g.save(); g.translate(P(x), P(z)); g.rotate(a); g.globalAlpha = .8; g.fillStyle = col; g.beginPath(); g.roundRect(-l / 2 * E, -h / 2 * E, l * E, h * E, 3 * E); g.fill(); g.globalAlpha = .22; g.strokeStyle = t === 1 ? '#7c6227' : '#3b3a1d'; g.lineWidth = .7 * E;
    for (let k = -h / 2 + 1; k < h / 2; k += 1.9) { g.beginPath(); g.moveTo((-l / 2 + 1) * E, k * E); g.lineTo((l / 2 - 1) * E, (k + Math.sin(k) * .2) * E); g.stroke(); }
    g.globalAlpha = .55; g.strokeStyle = '#4f5f2c'; g.lineWidth = 1.8 * E; g.strokeRect(-l / 2 * E, -h / 2 * E, l * E, h * E); g.restore();
  }
  const trace = (pts, l, col, a) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = l * E; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(P(p[0]), P(p[1])) : g.moveTo(P(p[0]), P(p[1]))); g.stroke(); g.globalAlpha = 1; };
  const routes = [[], [[-80, 8], [-88, 60], [-70, 120], [-40, 180], [-20, 300], [-20, 480]], [[-80, -4], [-60, -70], [-20, -150], [0, -300], [0, -480]], [[-20, 180], [30, 120], [42, 90], [40, 20]], [[-90, 40], [-140, 90], [-182, 110]]];
  for (let x = -DEMI; x <= DEMI; x += 6) routes[0].push([x, chemin(x)]);
  for (const v of [LIEUX.village, LIEUX.ferme]) { const r = v.r * 1.05 * E, d = g.createRadialGradient(P(v.x), P(v.z), r * .2, P(v.x), P(v.z), r); d.addColorStop(0, '#9c8661cc'); d.addColorStop(.6, '#8f7f58aa'); d.addColorStop(1, '#8f7f5800'); g.fillStyle = d; g.fillRect(P(v.x) - r, P(v.z) - r, 2 * r, 2 * r); }
  for (const r of routes) { trace(r, 6.5, '#7b7046', .5); trace(r, 4.4, '#a48d66', .9); for (const o of [-1, 1]) trace(r.map(p => [p[0] + o * .5, p[1] + o * .8]), .5, '#7d6747', .55); }
  { const v = LIEUX.bois, r = 62 * E, d = g.createRadialGradient(P(v.x), P(v.z), r * .5, P(v.x), P(v.z), r); d.addColorStop(0, '#3f4a24dd'); d.addColorStop(1, '#3f4a2400'); g.fillStyle = d; g.fillRect(P(v.x) - r, P(v.z) - r, 2 * r, 2 * r); }
  return c;
}

export class Rendu {
  constructor(toile) {
    this.r = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .5, 1600);
    this.vue = { x: 0, z: 175, d: 62, cap: 0, h: .42 }; this.but = { ...this.vue };
    this.temps = 0; this.qualite = 2; this.part = []; this.flashs = [];
    this.scene.fog = new THREE.FogExp2('#b4c3ca', .0011);
    this.lumieres(); this.ciel(); this.terrain(); this.particules(); this.marques(); this.taille();
  }
  taille() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [.8, 1, 1.5][this.qualite])); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 52 : 38; const o = document.body.classList.contains('titre') && w > 760 ? 235 : 0; if (o) this.cam.setViewOffset(w, h, -o, 0, w, h); else if (document.body.classList.contains('titre')) this.cam.clearViewOffset(); else this.cam.setViewOffset(w, h, 0, Math.min(95, h * .11), w, h); this.cam.updateProjectionMatrix(); }
  regle(q) { this.qualite = q; this.soleil.shadow.mapSize.set([1024, 2048, 3072][q], [1024, 2048, 3072][q]); this.soleil.shadow.map?.dispose(); this.soleil.shadow.map = null; if (this.herbe) this.herbe.count = [0, 9000, 22000][q]; this.taille(); }

  lumieres() {
    const s = this.soleil = new THREE.DirectionalLight('#ffe9c6', 3.5); s.castShadow = true; s.shadow.mapSize.set(3072, 3072); s.shadow.bias = -.0004; s.shadow.normalBias = .03; this.scene.add(s, s.target);
    this.scene.add(new THREE.HemisphereLight('#c6d8ea', '#83825a', 1.5));
  }
  ciel() {
    const m = this.cielM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: SOLEIL }, t: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: `uniform vec3 s;uniform float t;varying vec3 d;${BRUIT}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.60,.66,.66),vec3(.16,.32,.56),pow(h,.55));float q=max(dot(n,s),0.);
      c+=vec3(1.,.72,.38)*(pow(q,6.)*.22+pow(q,300.)*2.5);vec2 p=n.xz/(h+.12)*1.5+t*.006;float f=fbm(p),e=fbm(p+s.xz*.12);float a=smoothstep(.46,.74,f)*smoothstep(.0,.16,h);
      c=mix(c,mix(vec3(.50,.53,.58),vec3(1.,.95,.86),clamp(.55+(f-e)*3.5,0.,1.)),a*.85);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), m); this.dome.frustumCulled = false; this.scene.add(this.dome);
    const p = new THREE.PMREMGenerator(this.r), e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), m.clone()));
    const g = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#545a30' })); g.position.y = -2; e.add(g);
    this.scene.environment = p.fromScene(e, .02, .1, 100).texture; this.scene.environmentIntensity = .85; p.dispose();
  }
  terrain() {
    const g = new THREE.PlaneGeometry(2 * DEMI, 2 * DEMI, G, G).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, sol(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const t = new THREE.CanvasTexture(peintSol(2048)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.texSol = t;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1, metalness: 0, envMapIntensity: .5 });
    m.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = `varying vec3 vW;${BRUIT}\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float dl=length(vViewPosition); float n1=fbm(vW.xz*.55), n2=vn(vW.xz*vec2(9.,7.)), n3=vn(vW.zx*23.);
        diffuseColor.rgb*=.74+.5*n1; diffuseColor.rgb*=mix(1.,.72+.38*n2+.2*n3,exp(-dl*.018));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.05,.8),smoothstep(.52,.72,fbm(vW.xz*.045+3.)));`);
    };
    const o = this.solM = new THREE.Mesh(g, m); o.receiveShadow = true; this.scene.add(o);
    // horizon : collines lointaines
    const pts = [], idx = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.2832, x = Math.cos(a), z = Math.sin(a), h = 14 + 34 * Math.abs(Math.sin(a * 3.1 + 1)) * Math.abs(Math.cos(a * 1.7)) + 8 * Math.sin(a * 11); pts.push(x * 465, -6, z * 465, x * 760, h, z * 760, x * 1100, h * .5, z * 1100); if (i) { const k = i * 3; for (const q of [0, 1]) idx.push(k - 3 + q, k + q, k - 2 + q, k + q, k + 1 + q, k - 2 + q); } }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); hg.setIndex(idx); hg.computeVertexNormals();
    this.scene.add(new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: '#66703f', roughness: 1, side: THREE.DoubleSide, envMapIntensity: .4 })));
  }
  planteHerbe() {
    // touffes qui suivent la caméra (position enroulée dans le nuanceur)
    const h = new Uint16Array((G + 1) * (G + 1) * 4); for (let i = 0; i < grille.length; i++) h[i * 4] = THREE.DataUtils.toHalfFloat(grille[i]);
    const th = new THREE.DataTexture(h, G + 1, G + 1, THREE.RGBAFormat, THREE.HalfFloatType); th.magFilter = th.minFilter = THREE.LinearFilter; th.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(), v = [], N = 22000;
    for (const [x, c] of [[-.16, -.1], [0, .05], [.15, -.02]]) v.push(x - .035, 0, c, x + .035, 0, c, x * 1.8, .2 + Math.abs(c), c * 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const o = new Float32Array(N * 3); for (let i = 0; i < N; i++) { o[i * 3] = Math.random(); o[i * 3 + 1] = Math.random(); o[i * 3 + 2] = Math.random(); }
    g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = N;
    const m = this.herbeM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: { c: { value: new V() }, t: { value: 0 }, th: { value: th }, ts: { value: this.texSol }, R: { value: 60 } },
      vertexShader: `uniform vec3 c;uniform float t,R;uniform sampler2D th,ts;attribute vec3 o;varying vec3 k;void main(){vec2 p=c.xz+(fract(o.xy-c.xz/R)-.5)*R;
        vec2 uv=(p+${DEMI.toFixed(1)})/${(2 * DEMI).toFixed(1)};vec3 col=texture2D(ts,vec2(uv.x,1.-uv.y)).rgb;float vert=smoothstep(-.02,.05,col.g-col.r*.86);float f=1.-smoothstep(.32,.5,length(p-c.xz)/R);
        float a=o.z*6.28,s=(.55+o.z*.8)*f*vert;vec3 q=position*s;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;q.x+=sin(t*1.7+p.x*.35+p.y*.2)*.13*position.y*s*3.;
        float y=texture2D(th,(uv*${G}.+.5)/${G + 1}.).r;k=col*(.75+position.y*2.3+o.z*.25);gl_Position=projectionMatrix*viewMatrix*vec4(p.x+q.x,y+q.y,p.y+q.z,1.);}`,
      fragmentShader: 'varying vec3 k;void main(){gl_FragColor=vec4(k*1.25,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const b = new THREE.Mesh(g, m); b.frustumCulled = false; this.scene.add(b);
    this.herbe = { set count(n) { g.instanceCount = n; b.visible = n > 0; } };
  }

  async charge(progres) {
    const p = [0, 0, 0], maj = (i, k) => e => { p[i] = e.total ? e.loaded / e.total : Math.min(.95, e.loaded / k); progres(p[0] * .5 + p[1] * .33 + p[2] * .17); };
    this.homme = new Famille(this.scene); this.cavalier = new Famille(this.scene);
    const [, , geo] = await Promise.all([this.homme.charge('modeles/homme', maj(0, 8.6e6)), this.cavalier.charge('modeles/cavalier', maj(1, 5.5e6)), chargeDecor('modeles/decor', maj(2, 2.7e6))]);
    this.geo = geo; this.planteHerbe(); this.decor(); this.etendards(); progres(1);
  }
  decor() {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new V(0, 1, 0), lots = {};
    const met = (m, l, x, z, cap, e = 1, t = 1, dy = 0) => { (lots[m + '_' + l] ??= []).push([new THREE.Matrix4().compose(new V(x, sol(x, z) + dy, z), Q.setFromAxisAngle(Y, cap).clone(), new V(e, e, e)), t]); };
    for (const b of BATIMENTS) met(b.m, 0, b.x, b.z, b.cap, 1, 1, -.25);
    for (const a of arbres()) met(a.m, Math.hypot(a.x, a.z) < 215 && a.m !== 'arbre2' ? 0 : 1, a.x, a.z, a.cap, a.e, .82 + (Math.sin(a.x * 9) + 1) * .16);
    for (let i = 0; i < 26; i++) met('gerbe', 0, -50 + (i % 9) * 7.5, 78 + (i / 9 | 0) * 11, i, 1);
    for (let i = 0; i < 24; i++) { const x = 64 - i * 3.3; met('cloture', 0, x - 40, 68.5 + Math.sin(x * .1) * .6, 0); }
    for (let i = 0; i < 12; i++) met('cloture', 0, -45 + i * 3.3, -24, 0);
    for (const k in lots) { const o = new Objets(this.scene, this.geo[k], lots[k].length, true, /arbre|peuplier|maison|eglise|moulin/.test(k)); for (const [m, t] of lots[k]) o.ajoute(m, t); o.fin(); }
    this.ailes = new Objets(this.scene, this.geo.ailes_0, 1);
    this.pieces = { fr: [new Objets(this.scene, this.geo.canon_0, 12), new Objets(this.scene, this.geo.roue_0, 24), new Objets(this.scene, this.geo.caisson_0, 6)], at: [new Objets(this.scene, this.geo.a_canon_0, 12), new Objets(this.scene, this.geo.a_roue_0, 24), new Objets(this.scene, this.geo.a_caisson_0, 6)] };
    this.bouletM = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshStandardMaterial({ color: '#151515', roughness: .5 }), 40); this.bouletM.frustumCulled = false; this.scene.add(this.bouletM);
  }

  // ---------------------------------------------------------- drapeaux
  etendards() {
    const fr = n => {
      const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
      // modèle 1804 : losange blanc, coins bleus et rouges alternés
      g.fillStyle = '#f1ece0'; g.fillRect(0, 0, 512, 512);
      [[0, 0, '#22356f'], [512, 0, '#b3202a'], [512, 512, '#22356f'], [0, 512, '#b3202a']].forEach(([x, y, k]) => { g.fillStyle = k; g.beginPath(); g.moveTo(x, y); g.lineTo(x ? 268 : 244, y); g.lineTo(x, y ? 268 : 244); g.fill(); });
      g.fillStyle = '#b98a2c'; g.textAlign = 'center'; g.font = '700 31px Georgia'; ["L'EMPEREUR", 'DES FRANÇAIS', `AU ${n}${n === 1 ? 'er' : 'e'} RÉGIMENT`, "D'INFANTERIE", 'DE LIGNE'].forEach((t, i) => g.fillText(t, 256, 190 + i * 38));
      g.strokeStyle = '#b98a2c'; g.lineWidth = 7; g.strokeRect(9, 9, 494, 494); return c;
    };
    const at = () => {
      const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#e0b43c'; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 13; i++) for (const s of [0, 1, 2, 3]) { g.save(); g.translate(256, 256); g.rotate(s * Math.PI / 2); g.fillStyle = ['#b3202a', '#f1ece0', '#17171a', '#e0b43c'][i % 4]; g.beginPath(); g.moveTo(-256 + i * 40, -256); g.lineTo(-216 + i * 40, -256); g.lineTo(-236 + i * 40, -214); g.fill(); g.restore(); }
      g.fillStyle = '#17171a'; g.beginPath(); g.ellipse(256, 270, 48, 78, 0, 0, 7); g.fill();
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + s * 30, 225); for (let i = 0; i < 6; i++) { g.lineTo(256 + s * (165 - i * 14), 150 + i * 36); g.lineTo(256 + s * (105 - i * 8), 190 + i * 30); } g.lineTo(256 + s * 30, 330); g.fill(); g.beginPath(); g.moveTo(256, 215); g.quadraticCurveTo(256 + s * 14, 150, 256 + s * 46, 140); g.lineTo(256 + s * 82, 156); g.lineTo(256 + s * 50, 168); g.quadraticCurveTo(256 + s * 34, 190, 256 + s * 28, 230); g.fill(); }
      g.beginPath(); g.moveTo(230, 335); g.lineTo(206, 395); g.lineTo(256, 372); g.lineTo(306, 395); g.lineTo(282, 335); g.fill(); g.fillStyle = '#b3202a'; g.fillRect(232, 240, 48, 56); g.fillStyle = '#f1ece0'; g.fillRect(232, 260, 48, 16); return c;
    };
    this.texDrapeau = n => { this._d ??= {}; return this._d[n] ??= Object.assign(new THREE.CanvasTexture(n ? fr(n) : at()), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }); };
    this.geoDrapeau = new THREE.PlaneGeometry(1, 1, 14, 8).translate(.5, -.5, 0); this.drapeaux = new Map(); this.tDrapeau = { value: 0 };
  }
  drapeau(h) {
    let d = this.drapeaux.get(h);
    if (!d) {
      const m = new THREE.MeshStandardMaterial({ map: this.texDrapeau(h.u.camp === 'fr' ? h.u.numero : 0), side: THREE.DoubleSide, roughness: .8, envMapIntensity: .7 });
      m.onBeforeCompile = s => { s.uniforms.td = this.tDrapeau; s.vertexShader = 'uniform float td;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `float w=position.x, f=td*5.+modelMatrix[3].x; float on=sin(f-w*6.5+position.y*1.6)*.13*w+sin(f*1.7-w*11.)*.04*w; vec3 objectNormal=normalize(vec3(-cos(f-w*6.5+position.y*1.6)*.8*w,-.15*w,1.));`).replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.z+=on; transformed.y-=w*w*.2+.05*w*sin(f*.6); transformed.x*=.95;'); };
      d = new THREE.Mesh(this.geoDrapeau, m); d.castShadow = true; d.matrixAutoUpdate = false; d.frustumCulled = false; this.scene.add(d); this.drapeaux.set(h, d);
    }
    return d;
  }

  // ---------------------------------------------------------- fumée et poussière
  particules() {
    const N = this.nPart = 4200, c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, r = Math.random() * 32, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = 12 + Math.random() * 20, d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, 'rgba(255,255,255,.16)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }
    const b = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); b.index = q.index; b.setAttribute('position', q.attributes.position); b.setAttribute('uv', q.attributes.uv);
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.aR = new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
    b.setAttribute('p', this.aP); b.setAttribute('c', this.aC); b.setAttribute('r', this.aR);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: new THREE.CanvasTexture(c) } },
      vertexShader: 'attribute vec4 p,c;attribute float r;varying vec2 u;varying vec4 k;varying float ht;void main(){u=uv;k=c;vec4 v=viewMatrix*vec4(p.xyz,1.);float a=cos(r),b=sin(r);vec2 q=mat2(a,b,-b,a)*position.xy;ht=q.y;v.xy+=q*p.w;k.a*=smoothstep(2.,9.,-v.z);gl_Position=projectionMatrix*v;}',
      fragmentShader: 'uniform sampler2D t;varying vec2 u;varying vec4 k;varying float ht;void main(){float a=texture2D(t,u).a;gl_FragColor=vec4(k.rgb*(.84+ht*.34),a*k.a);if(k.r>1.5)gl_FragColor.a=pow(a,.6)*k.a;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.nuage = new THREE.Mesh(b, m); this.nuage.frustumCulled = false; this.nuage.renderOrder = 5; this.scene.add(this.nuage);
  }
  souffle(x, y, z, vx, vy, vz, t0, t1, vie, a, coul, frein = 1.6) { if (this.part.length < this.nPart) this.part.push({ x, y, z, vx, vy, vz, t0, t1, vie, a, c: coul, f: frein, age: 0, r: Math.random() * 6.28, dr: (Math.random() - .5) * .35 }); }
  evenement(e) {
    const al = Math.random, s = Math.sin(e.cap || 0), c = Math.cos(e.cap || 0), F = [.86, .85, .82];
    if (e.t === 'mousquet') {
      const y = sol(e.x, e.z) + 1.45, x = e.x + s * 1.5, z = e.z + c * 1.5;
      this.souffle(x, y, z, 0, 0, 0, .55, .9, .07, 1, [6, 3.6, 1.2]);
      for (let i = 0; i < (this.qualite ? 2 : 1); i++) this.souffle(x, y, z, s * (4 + al() * 4) + al() - .5, .3 + al() * .4, c * (4 + al() * 4) + al() - .5, .4, 2.4 + al() * 1.7, 5 + al() * 5, .5, F, 2.6);
      this.souffle(e.x + s * .3, y + .1, e.z + c * .3, 0, .7, 0, .15, .9, 1.4, .4, F);
    } else if (e.t === 'canon') {
      const y = sol(e.x, e.z) + 1.25; this.souffle(e.x, y, e.z, s * 6, 0, c * 6, 1.8, 3.4, .1, 1, [7, 4, 1.3]); this.souffle(e.x + s, y, e.z + c, s * 9, 0, c * 9, 1.2, 2.2, .13, 1, [6, 3, 1]);
      for (let i = 0; i < 20; i++) { const v = 5 + al() * 17; this.souffle(e.x, y, e.z, s * v + (al() - .5) * 4, al() * 1.6, c * v + (al() - .5) * 4, 1, 4.5 + al() * 4, 7 + al() * 7, .62, F, 1.9); }
      for (let i = 0; i < 6; i++) this.souffle(e.x + (al() - .5) * 2, y - 1.1, e.z + (al() - .5) * 2, (al() - .5) * 4, .4, (al() - .5) * 4, .8, 3, 3, .3, [.62, .54, .4]);
    } else if (e.t === 'impact') {
      const y = sol(e.x, e.z); for (let i = 0; i < (e.fort ? 14 : 7); i++) this.souffle(e.x, y + .2, e.z, s * al() * 7 + (al() - .5) * 4, 3 + al() * 7, c * al() * 7 + (al() - .5) * 4, .3, 1.2 + al() * 1.4, .9 + al() * .9, .8, [.33, .25, .16], 1.2);
      for (let i = 0; i < 4; i++) this.souffle(e.x, y + .4, e.z, (al() - .5) * 3, 1 + al(), (al() - .5) * 3, 1, 4, 3.5, .35, [.6, .52, .4]);
    } else if (e.t === 'poussiere') this.souffle(e.x, sol(e.x, e.z) + .25, e.z, (al() - .5), .5, (al() - .5), .7, 2.8, 2.4, .2, [.66, .58, .43]);
  }
  majParticules(dt) {
    const P = this.aP.array, C = this.aC.array, R = this.aR.array; let n = 0;
    for (const p of this.part) {
      p.age += dt; if (p.age > p.vie) continue;
      const k = p.age / p.vie, f = Math.exp(-p.f * dt); p.vx = p.vx * f + VENT.x * .9 * (1 - f); p.vz = p.vz * f + VENT.z * .9 * (1 - f); p.vy = p.vy * f + .22 * (1 - f); if (p.c[0] < .5) p.vy -= 9 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.dr * dt;
      this.part[n] = p; P[n * 4] = p.x; P[n * 4 + 1] = p.y; P[n * 4 + 2] = p.z; P[n * 4 + 3] = p.t0 + (p.t1 - p.t0) * (1 - (1 - k) ** 2.4); C[n * 4] = p.c[0]; C[n * 4 + 1] = p.c[1]; C[n * 4 + 2] = p.c[2]; C[n * 4 + 3] = p.a * (k < .06 ? k / .06 : (1 - (k - .06) / .94) ** 1.5); R[n] = p.r; n++;
    }
    this.part.length = n; this.nuage.geometry.instanceCount = n; this.nuage.visible = n > 0;
    for (const [a, k] of [[this.aP, 4], [this.aC, 4], [this.aR, 1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; }
  }

  // ---------------------------------------------------------- marques au sol (sélection, ordres)
  marques() {
    const N = 9000, g = new THREE.BufferGeometry(); this.mP = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); this.mC = new THREE.BufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.mP); g.setAttribute('color', this.mC);
    this.marque = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.marque.frustumCulled = false; this.marque.renderOrder = 2; this.scene.add(this.marque); this.mn = 0;
  }
  ligne(pts, l, c, ferme = false, tirets = 0) {
    const n = pts.length, P = this.mP.array, C = this.mC.array;
    for (let i = 0; i < (ferme ? n : n - 1); i++) {
      if (tirets && ((i + Math.floor(this.temps * 5)) % tirets === 0)) continue;
      const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1, nx = -dz / d * l / 2, nz = dx / d * l / 2;
      if (this.mn + 6 > 9000) return;
      for (const [x, z] of [[a[0] - nx, a[1] - nz], [a[0] + nx, a[1] + nz], [b[0] - nx, b[1] - nz], [b[0] - nx, b[1] - nz], [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz]]) { const k = this.mn++; P[k * 3] = x; P[k * 3 + 1] = sol(x, z) + .12; P[k * 3 + 2] = z; C.set(c, k * 4); }
    }
  }
  cadre(u, c, l = .3) {
    l *= Math.max(.28, Math.min(2, this.vue.d / 75));
    const m = 1.6, a = u.type === 'artillerie' ? 13 : (u.demi ?? 3) + m, b = u.type === 'artillerie' ? 5 : (u.prof ?? 3) + m, C = Math.cos(u.cap), S = Math.sin(u.cap), pts = [];
    const pt = (x, z) => pts.push([u.x - x * C + z * S, u.z + x * S + z * C]); const k = Math.max(4, Math.ceil(a / 2)), q = Math.max(2, Math.ceil(b / 2));
    for (let i = 0; i < k; i++) pt(-a + 2 * a * i / k, b); for (let i = 0; i < q; i++) pt(a, b - 2 * b * i / q); for (let i = 0; i < k; i++) pt(a - 2 * a * i / k, -b); for (let i = 0; i < q; i++) pt(-a, -b + 2 * b * i / q);
    this.ligne(pts, l, c, true);
    const f = [[-1.6, b + .5], [0, b + 2.3], [1.6, b + .5]].map(([x, z]) => [u.x - x * C + z * S, u.z + x * S + z * C]); this.ligne(f, l, c);
  }
  trajet(u, c) {
    const o = u.ordre; let pts = [[u.x, u.z]]; if (o.t === 'aller') pts.push([o.x, o.z]); else if (o.t === 'contourner') { pts.push(...o.points.map(p => [p.x, p.z]), [o.cible.x, o.cible.z]); } else if (o.cible?.active) pts.push([o.cible.x, o.cible.z]); else return;
    const r = []; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 0; k < n; k++) r.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } r.push(pts.at(-1));
    const e = Math.max(.3, Math.min(2, this.vue.d / 75)); this.ligne(r, .35 * e, c, false, 3); const a = r.at(-1), b = r.at(-3) ?? r[0], t = Math.atan2(a[0] - b[0], a[1] - b[1]); for (const s of [2.5, -2.5]) this.ligne([a, [a[0] + Math.sin(t + s) * 3, a[1] + Math.cos(t + s) * 3]], .4 * e, c);
  }

  // ---------------------------------------------------------- image
  camera(dt) {
    const v = this.vue, b = this.but, k = 1 - Math.exp(-dt * 7); b.x = Math.max(-300, Math.min(300, b.x)); b.z = Math.max(-300, Math.min(310, b.z)); b.d = Math.max(7, Math.min(330, b.d)); b.h = Math.max(.07, Math.min(1.35, b.h));
    for (const q of ['x', 'z', 'd', 'cap', 'h']) v[q] += (b[q] - v[q]) * k;
    const y = sol(v.x, v.z) + 1.2, e = v.h, c = this.cam, r = v.d * Math.cos(e); c.position.set(v.x + Math.sin(v.cap) * r, y + v.d * Math.sin(e), v.z + Math.cos(v.cap) * r);
    c.position.y = Math.max(c.position.y, sol(c.position.x, c.position.z) + 1.3); c.lookAt(v.x, y, v.z); c.updateMatrixWorld(); voile.value = document.body.classList.contains('titre') ? 0 : Math.hypot(c.position.x - v.x, c.position.y - y, c.position.z - v.z);
  }
  image(b, dt, { selection = [], survol = null } = {}) {
    this.temps += dt; this.camera(dt); this.cielM.uniforms.t.value = this.temps; this.tDrapeau.value = this.temps; this.dome.position.copy(this.cam.position);
    const c = this.cam.position, v = this.vue;
    { const E = Math.max(34, Math.min(230, v.d * 1.15)), s = this.soleil, k = s.shadow.camera; if (Math.abs(k.right - E) > E * .06) { k.left = k.bottom = -E; k.right = k.top = E; k.near = 1; k.far = 700; k.updateProjectionMatrix(); } const a = Math.sin(v.cap), q = Math.cos(v.cap), av = E * .35, t = 2 * E / s.shadow.mapSize.x * 8, x = Math.round((v.x - a * av) / t) * t, z = Math.round((v.z - q * av) / t) * t; s.target.position.set(x, 0, z); s.position.copy(SOLEIL).multiplyScalar(330).add(s.target.position); }
    if (this.herbeM) { this.herbeM.uniforms.t.value = this.temps; const R = Math.min(130, 46 + v.d * .8); this.herbeM.uniforms.R.value = R; const d = Math.min(v.d * .25, R * .3); this.herbeM.uniforms.c.value.set(v.x + Math.sin(v.cap) * d, 0, v.z + Math.cos(v.cap) * d); }
    const fr = this._fr ??= new THREE.Frustum(), M = this._m ??= new THREE.Matrix4(), S = this._s ??= new THREE.Sphere(new V(), 2.6), P = this._p ??= new V(), A = this._a ??= new V(); fr.setFromProjectionMatrix(M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    this.homme.debut(); this.cavalier.debut(); const vus = new Set();
    const z0 = [14, 20, 26][this.qualite], z1 = [40, 62, 85][this.qualite];
    for (const u of b.unites) {
      const cav = u.type === 'cavalerie' || u.type === 'napoleon', F = cav ? this.cavalier : this.homme;
      for (const h of u.hommes) {
        if (h.parti) continue; const y = sol(h.x, h.z); S.center.set(h.x, y + 1, h.z); const vu = fr.intersectsSphere(S); if (!vu && h.role !== 'drapeau') continue;
        const C = F.clips[h.clip] ?? F.clips.repos; let i;
        if (h.dph != null && h.vif && !h.geste) i = C.debut + Math.floor(((h.ph % 1) + 1) % 1 * C.n); else if (C.boucle && h.vif && !h.geste) i = C.debut + Math.floor((h.t + h.ph * 3) * F.ips) % C.n; else i = C.debut + Math.max(0, Math.min(C.n - 1, Math.floor(h.t * F.ips)));
        if (!(i >= C.debut)) i = C.debut;
        const d = Math.hypot(h.x - c.x, y - c.y, h.z - c.z);
        if (vu) F.ajoute(h.modele, d < z0 ? 0 : d < z1 ? 1 : 2, h.x, y, h.z, h.cap, h.e, i, h.teinte);
        if (h.role === 'drapeau' && vu) {
          const D = this.drapeau(h); vus.add(D); F.point('arme', i, [-1, 2.32, 0], P); F.axe('arme', i, [0, 1, 0], A); const cs = Math.cos(h.cap), sn = Math.sin(h.cap), px = P.x * cs + P.z * sn, pz = -P.x * sn + P.z * cs, ax = A.x * cs + A.z * sn, az = -A.x * sn + A.z * cs;
          const Y = this._y ??= new V(), X = this._x ??= new V(), Z = this._z ??= new V(); Y.set(ax, A.y, az).normalize(); X.copy(VENT).addScaledVector(Y, -VENT.dot(Y)).normalize(); Z.crossVectors(X, Y); D.matrix.makeBasis(X, Y, Z).setPosition(h.x + px * h.e, y + P.y * h.e, h.z + pz * h.e);
        }
      }
      if (cav && u.vitesse > 5 && Math.random() < dt * 22) { const h = u.hommes[Math.random() * u.hommes.length | 0]; if (h.vif) this.evenement({ t: 'poussiere', x: h.x, z: h.z }); }
    }
    for (const D of this.drapeaux.values()) D.visible = vus.has(D);
    this.homme.fin(); this.cavalier.fin();
    // canons
    for (const k of ['fr', 'at']) for (const o of this.pieces[k]) o.debut();
    const E = this._e ??= new THREE.Euler(0, 0, 0, 'YXZ'), N = this._n ??= new THREE.Matrix4(), L = this._l ??= new THREE.Matrix4();
    for (const u of b.unites) if (u.type === 'artillerie') {
      const [can, rou, cai] = this.pieces[u.camp];
      u.train ??= { x: u.x - Math.sin(u.cap) * 17, z: u.z - Math.cos(u.cap) * 17, cap: u.cap + .15 }; M.makeRotationY(u.train.cap).setPosition(u.train.x, sol(u.train.x, u.train.z), u.train.z); cai.ajoute(M);
      for (const p of u.pieces) {
        const r = p.recul > 0 ? Math.sin(Math.min(1, (1 - p.recul) * 9 + .02) * Math.PI / 2) * p.recul * 1.5 : 0, x = p.x - Math.sin(p.cap) * r, z = p.z - Math.cos(p.cap) * r, y = sol(x, z), ya = sol(x + Math.sin(p.cap) * 1.5, z + Math.cos(p.cap) * 1.5), yb = sol(x - Math.sin(p.cap) * 1.5, z - Math.cos(p.cap) * 1.5);
        E.set(-Math.atan2(ya - yb, 3), p.cap, 0); M.makeRotationFromEuler(E).setPosition(x, y, z); can.ajoute(M, p.active ? 1 : .6);
        for (const s of [-1, 1]) { L.makeRotationX((p.roue - r / .73)); if (s < 0) L.multiply(N.makeRotationY(Math.PI)); L.setPosition(s * .74, .735, .02); rou.ajoute(N.multiplyMatrices(M, L)); }
      }
    }
    for (const k of ['fr', 'at']) for (const o of this.pieces[k]) o.fin();
    { const m = BATIMENTS.find(q => q.m === 'moulin'); this.ailes.debut(); M.makeRotationY(m.cap); N.makeRotationZ(this.temps * .5); M.multiply(N); const s = Math.sin(m.cap), q = Math.cos(m.cap); M.setPosition(m.x + s * 3.1, sol(m.x, m.z) + 9.1, m.z + q * 3.1); this.ailes.ajoute(M); this.ailes.fin(); }
    b.boulets.slice(0, 40).forEach((o, i) => this.bouletM.setMatrixAt(i, M.makeTranslation(o.x, o.y, o.z))); this.bouletM.count = Math.min(40, b.boulets.length); this.bouletM.instanceMatrix.needsUpdate = true;
    // marques
    this.mn = 0; const or = [1, .84, .42, .95], ro = [.86, .13, .16, .9];
    for (const u of selection) if (u.active) { this.cadre(u, u.etat === 'deroute' ? [.7, .7, .7, .6] : or); this.trajet(u, [1, .9, .6, .8]); const t = u.ordre.cible ?? u.visee; if (t?.active) this.cadre(t, ro); }
    if (survol?.active && !selection.includes(survol)) this.cadre(survol, survol.camp === 'fr' ? [1, 1, 1, .5] : [.86, .2, .2, .6], .22);
    this.marque.geometry.setDrawRange(0, this.mn); for (const [a, k] of [[this.mP, 3], [this.mC, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.mn * k); a.needsUpdate = true; }
    this.majParticules(dt); this.r.render(this.scene, this.cam);
  }
  projette(x, y, z) { const p = (this._pp ??= new V()).set(x, y, z).project(this.cam); return p.z > 1 ? null : [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }
  pointe(px, py) {
    const r = this._rc ??= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.cam); const o = r.ray.origin, d = r.ray.direction; let t = 0;
    for (let i = 0; i < 400; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, e = y - sol(x, z); if (e < .05) return { x, z }; t += Math.max(.2, e * .6); if (t > 1500) return null; } return null;
  }
  nettoie() { for (const d of this.drapeaux.values()) { this.scene.remove(d); d.material.dispose(); } this.drapeaux.clear(); this.part.length = 0; }
}
