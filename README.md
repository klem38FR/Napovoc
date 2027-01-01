# Napovoc

Jeu de guerre napoléonien en 3D, commandé à la voix en français. Vous êtes Napoléon, face aux Autrichiens.

## Lancer le jeu

Ouvrez <https://klem38fr.github.io/Napovoc/> dans Chrome sur ordinateur, et autorisez le micro.

**L'installer** : bouton « Installer le jeu sur cet appareil » à l'accueil, ou icône d'installation dans la barre d'adresse de Chrome. Le jeu s'ouvre alors dans sa propre fenêtre.

**Sans Internet** : après une première visite complète, le jeu se lance hors connexion. Pour la voix, téléchargez d'abord la voix française dans **Paramètres**, « Voix sans Internet » (Chrome 139 ou plus récent sur ordinateur, [compatibilité](https://developer.mozilla.org/docs/Web/API/SpeechRecognition/install_static#browser_compatibility)). Elle est alors reconnue sur l'appareil. Sinon, Chrome envoie le son à son service en ligne ([MDN](https://developer.mozilla.org/docs/Web/API/SpeechRecognition)), et sans Internet il reste l'écrit et la souris.

## Jouer

Commencez par le **Champ de manœuvre** : huit exercices guidés. Ensuite, **La plaine du Marchfeld** (bataille rangée) et **Tenir le moulin** (défense).

On nomme une unité, puis on donne l'ordre, en une ou deux phrases :

| Dire | Effet |
|---|---|
| « Infanterie 1 », « Cavalerie 2 », « Artillerie 1 » | sélectionne l'unité |
| « i 1 », « c 2 », « a 1 » | la même chose, en plus court |
| « La garde », « les cuirassiers », « les hussards », « les voltigeurs », « Napoléon » | sélection par corps |
| « Toute l'infanterie », « toute l'armée », « infanterie 1 et 2 » | plusieurs unités |
| « En carré », « en ligne », « en colonne », « en tirailleurs » | formation |
| « Tirez », « feu », « feu à volonté », « attendez mon ordre », « cessez le feu » | tir |
| « Chargez », « attaquez l'infanterie ennemie 2 » | assaut |
| « Contournez par la droite » | attaque de flanc |
| « En avant », « à la colline », « au village », « reculez », « halte », « demi-tour » | mouvement |
| « Retraite », « ralliement », « vive l'Empereur » | repli et moral |
| « … puis … » | enchaîne deux ordres |
| « Pause », « reprenez », « vue d'ensemble », « montrez cavalerie 1 », « aide » | jeu et caméra |

**Paramètres** : choix et test du micro, volume du jeu et de la musique, transcription. Les raies autour du micro suivent le son reçu, et la transcription montre chaque phrase entendue avec l'ordre compris.
Dans le navigateur, la reconnaissance suit le micro choisi avec Chrome et Edge 135 ou plus récents ([compatibilité](https://caniuse.com/mdn-api_speechrecognition_start_audiotrack)) ; sinon, elle écoute le micro par défaut et le jeu le signale.

Touche `M` : micro. `F11` : plein écran. On peut aussi écrire les ordres ou utiliser la souris. Un casque évite que le micro entende les canons.

À savoir : le carré arrête la cavalerie mais souffre du canon ; la ligne tire le mieux ; la colonne marche vite ; l'infanterie tire à courte portée ; une unité épuisée ou prise de flanc finit par fuir.

## Développer

```
node serveur.mjs                # le jeu dans Chrome ou Edge : http://localhost:8123
npm test                        # ordres, réserve hors connexion, batailles simulées
```

- `blender/` : les scripts qui modèlent et animent tout dans Blender 5.2 (module `bpy`), et les scènes `.blend` produites. `python blender/construire.py` régénère `jeu/modeles/`.
- `jeu/js/ordres.js` : du texte entendu vers les ordres. `bataille.js` : la simulation. `ia.js` : l'adversaire. `rendu.js` et `foule.js` : l'affichage.
- `jeu/js/voix.js` : le micro et la reconnaissance vocale. `jeu/sw.js` : le fonctionnement hors connexion.
- GitHub Pages publie directement la branche principale.

## Histoire et limites

Les batailles sont imaginaires et les valeurs de combat sont des valeurs de jeu. Les uniformes s'inspirent de [cette page sur la Grande Armée](https://en.wikipedia.org/wiki/Uniforms_of_La_Grande_Arm%C3%A9e) et de [celle-ci sur l'infanterie autrichienne](https://www.wtj.com/games/republique/uniforms/infoto_at_line-inf.htm), la cadence du canon de [napoleon.org](https://www.napoleon.org/histoire-des-2-empires/articles/des-armes-et-de-la-poudre/) ; ils sont simplifiés.

Uniformes, d'après : [Uniforms of La Grande Armée](https://en.wikipedia.org/wiki/Uniforms_of_La_Grande_Arm%C3%A9e) (ligne, voltigeurs, artillerie, cuirassiers, officiers), [couleurs des régiments de hussards](https://blundersonthedanube.blogspot.com/2011/09/french-napoleonic-hussars.html) (ici le 7e), [guide Baccus](https://www.baccus6mm.com/_paintingguides/NAP_Austria.pdf) (armée autrichienne) et [le paquetage du fantassin](https://www.napoleon.org/histoire-des-2-empires/articles/le-paquetage-du-fantassin-napoleonien). Ce sont des interprétations pour le jeu, pas des reconstitutions.

Musique : *La Chanson de l'oignon*, air traditionnel français, notes relevées sur [flutetunes.com](https://www.flutetunes.com/tunes.php?id=2010). L'arrangement pour orchestre militaire est propre au jeu : `python3 outils/musique.py` le joue avec les instruments échantillonnés de MuseScore_General (licence MIT, `jeu/sons/LICENSE`) et produit `jeu/sons/oignon.mp3`. Aucun enregistrement existant n'est repris.

Licences des composants : three.js (`jeu/vendor/LICENSE`), polices (`jeu/polices/`).

Le projet a eu une application Windows jusqu'à la version 1.1.0 ; elle n'est plus développée.
