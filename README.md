# Napovoc

Jeu de guerre napoléonien en 3D, commandé à la voix en français. Vous êtes Napoléon, face aux Autrichiens.

## Jouer dans le navigateur

Ouvrez <https://klem38fr.github.io/Napovoc/> dans Chrome ou Edge sur ordinateur, et autorisez le micro.
Ici, c'est le navigateur qui reconnaît la voix : selon le navigateur, le son peut être envoyé au service de son éditeur ([MDN](https://developer.mozilla.org/docs/Web/API/SpeechRecognition)).

## Installer l'application (Windows 64 bits)

Téléchargez `Napovoc-Installation-….exe` dans les [publications du dépôt](../../releases/latest), puis double-cliquez dessus.
L'application n'est pas signée : si Windows SmartScreen s'affiche, choisissez « Informations complémentaires » puis « Exécuter quand même ».

Dans l'application, la reconnaissance vocale fonctionne sans Internet : le son du micro est traité sur l'ordinateur et n'en sort pas.

## Jouer

Commencez par le **Champ de manœuvre** : huit exercices guidés. Ensuite, **La plaine du Marchfeld** (bataille rangée) et **Tenir le moulin** (défense).

On nomme une unité, puis on donne l'ordre, en une ou deux phrases :

| Dire | Effet |
|---|---|
| « Infanterie 1 », « Cavalerie 2 », « Artillerie 1 » | sélectionne l'unité |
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

**Paramètres** : choix et test du micro, volume, transcription. Les raies autour du micro suivent le son reçu, et la transcription montre chaque phrase entendue avec l'ordre compris.
Dans le navigateur, la reconnaissance suit le micro choisi avec Chrome et Edge 135 ou plus récents ([compatibilité](https://caniuse.com/mdn-api_speechrecognition_start_audiotrack)) ; sinon, elle écoute le micro par défaut et le jeu le signale.

Touche `M` : micro. `F11` : plein écran. On peut aussi écrire les ordres ou utiliser la souris. Un casque évite que le micro entende les canons.

À savoir : le carré arrête la cavalerie mais souffre du canon ; la ligne tire le mieux ; la colonne marche vite ; l'infanterie tire à courte portée ; une unité épuisée ou prise de flanc finit par fuir.

## Développer

```
node serveur.mjs                # le jeu dans Chrome ou Edge : http://localhost:8123
npm test                        # compréhension des ordres, puis batailles simulées
cd application && npm install && npm run modele && npm start    # l'application
npm run installateur            # l'installateur (sous Windows)
```

- `blender/` : les scripts qui modèlent et animent tout dans Blender 5.2 (module `bpy`), et les scènes `.blend` produites. `python blender/construire.py` régénère `jeu/modeles/`.
- `jeu/js/ordres.js` : du texte entendu vers les ordres. `bataille.js` : la simulation. `ia.js` : l'adversaire. `rendu.js` et `foule.js` : l'affichage.
- `application/ecoute.cjs` : la reconnaissance vocale et ses corrections.
- À chaque envoi sur GitHub, l'application est construite sous Windows, installée, puis testée avec trois ordres parlés par une voix de synthèse.

## Histoire et limites

Les batailles sont imaginaires et les valeurs de combat sont des valeurs de jeu. Les uniformes s'inspirent de [cette page sur la Grande Armée](https://en.wikipedia.org/wiki/Uniforms_of_La_Grande_Arm%C3%A9e) et de [celle-ci sur l'infanterie autrichienne](https://www.wtj.com/games/republique/uniforms/infoto_at_line-inf.htm), la cadence du canon de [napoleon.org](https://www.napoleon.org/histoire-des-2-empires/articles/des-armes-et-de-la-poudre/) ; ils sont simplifiés.

Licences des composants : `application/LICENCES.txt`, `jeu/vendor/LICENSE`, `jeu/polices/`.
