// Géographie du champ de bataille : relief, lieux nommés, obstacles. Sans rendu.
export const TAILLE = 640, BORD = 300;
const h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function bruit(x, z) {
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
const cloche = (x, z, cx, cz, r, h) => { const d = Math.hypot(x - cx, z - cz) / r; return d >= 1 ? 0 : h * (1 - d * d) ** 2; };

export const LIEUX = {
  village: { nom: 'le village', x: -78, z: 2, r: 42, abri: .55 },
  colline: { nom: 'la colline', x: 118, z: -40, r: 45, abri: 1 },
  bois: { nom: 'le bois', x: 196, z: 92, r: 48, abri: .5, lent: .6 },
  moulin: { nom: 'le moulin', x: -182, z: 118, r: 30, abri: .9 },
  ferme: { nom: 'la ferme', x: 42, z: 92, r: 20, abri: .6 },
};

export function hauteur(x, z) {
  return bruit(x * .011 + 7, z * .011 + 3) * 5 + bruit(x * .035, z * .035) * 1.3
    + cloche(x, z, 118, -40, 105, 15) + cloche(x, z, -182, 118, 95, 12) + cloche(x, z, 0, 235, 120, 9) + cloche(x, z, -40, -230, 170, 9)
    - cloche(x, z, -78, 2, 75, 1.5);
}

/** Obstacles circulaires (bâtiments) que les hommes contournent. */
export const BATIMENTS = [
  { m: 'eglise', x: -84, z: -6, cap: .15 }, { m: 'maison1', x: -60, z: 8, cap: 1.4 }, { m: 'maison2', x: -96, z: 22, cap: .1 }, { m: 'maison3', x: -66, z: -26, cap: .5 },
  { m: 'maison1', x: -110, z: 4, cap: 1.7 }, { m: 'maison3', x: -76, z: 34, cap: 2.9 }, { m: 'maison2', x: -50, z: -12, cap: 1.9 }, { m: 'maison1', x: -104, z: -28, cap: .8 }, { m: 'maison3', x: -52, z: 30, cap: .2 },
  { m: 'moulin', x: -182, z: 118, cap: 2.6 }, { m: 'maison2', x: 42, z: 98, cap: .05 }, { m: 'maison1', x: 55, z: 84, cap: 1.5 }, { m: 'maison3', x: 30, z: 84, cap: 1.7 },
];
export const OBSTACLES = BATIMENTS.flatMap(b => {
  const c = Math.cos(b.cap), s = Math.sin(b.cap), o = (k, r) => ({ x: b.x + k * c, z: b.z - k * s, r });
  return b.m === 'eglise' ? [o(-10, 4), o(-4, 5), o(2, 5), o(7, 5)] : b.m === 'moulin' ? [o(0, 4)] : b.m === 'maison2' ? [o(-3, 4.3), o(3, 4.3)] : [o(-1.8, 4), o(1.8, 4)];
});

/** Arbres : bois, vergers, peupliers du chemin. Tirage reproductible. */
export function arbres() {
  const l = []; let g = 1; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const libre = (x, z, r) => OBSTACLES.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r);
  for (let i = 0; i < 150; i++) { const a = al() * 6.28, r = Math.sqrt(al()) * 56; l.push({ m: al() < .6 ? 'arbre1' : 'arbre2', x: 196 + Math.cos(a) * r, z: 92 + Math.sin(a) * r * .9, cap: al() * 6, e: .75 + al() * .5 }); }
  for (let i = 0; i < 46; i++) { const a = al() * 6.28, r = 25 + al() * 40, x = -78 + Math.cos(a) * r, z = 2 + Math.sin(a) * r; if (libre(x, z, 2.5)) l.push({ m: al() < .7 ? 'arbre1' : 'buisson', x, z, cap: al() * 6, e: .55 + al() * .4 }); }
  for (let x = -300; x < 310; x += 17) if (x < -130 || x > -20) l.push({ m: 'peuplier', x: x + al() * 2, z: chemin(x) + 5.5, cap: al() * 6, e: .8 + al() * .35 });
  for (let i = 0; i < 170; i++) { const x = (al() - .5) * 620, z = (al() - .5) * 620; if (Math.abs(x) > 225 || Math.abs(z) > 235) l.push({ m: al() < .75 ? 'arbre1' : 'buisson', x, z, cap: al() * 6, e: .8 + al() * .6 }); }
  for (let i = 0; i < 40; i++) { const x = (al() - .5) * 500, z = (al() - .5) * 400; if (libre(x, z, 3) && Math.abs(z - chemin(x)) > 6) l.push({ m: 'buisson', x, z, cap: al() * 6, e: .7 + al() * .7 }); }
  return l;
}
export const chemin = x => 12 * Math.sin(x * .013) + 22 * Math.sin(x * .0047 + 1) - 4;
export function lieuEn(x, z) { for (const k in LIEUX) { const l = LIEUX[k]; if (Math.hypot(l.x - x, l.z - z) < l.r) return l; } return null; }
