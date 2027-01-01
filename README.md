# SKYWAY · Simulateur de vol 3D

![SKYWAY au-dessus de la ville de Grand-Lumière](og-image.png)

Simulateur de vol 3D gratuit, en français, fait avec Three.js. Tout est généré par le code : relief, villes, avions, textures et sons.

## Jouer

| | |
|---|---|
| **Dans le navigateur** | [w2001-rf.github.io/skyway-3D-simulator](https://w2001-rf.github.io/skyway-3D-simulator/) |
| **Sur Windows, hors ligne** | [Télécharger l'installateur ou la version portable](https://github.com/w2001-RF/skyway-3D-simulator/releases/latest) |

Nouveau pilote ? Lisez le [guide du pilote](https://w2001-rf.github.io/skyway-3D-simulator/guide.html) ou commencez par l'école de pilotage (touche **J**).

## Contenu

- **19 avions** : école, voltige, cargo, ligne, hydravions et avions militaires.
- **6 véhicules terrestres** : berline, sportive, SUV, pick-up, Hummer et Hummer armé, à conduire en ville ou hors route.
- **Villes vivantes** : trafic, feux tricolores, piétons, commerces éclairés la nuit, grues et grande roue.
- **7 cartes**, de la plaine facile aux fjords et aux Alpes, avec villes, aéroports et porte-avions.
- **Vol** : vent, volets, train, décrochage, ILS, PAPI, catapulte et brins d'arrêt, figures de voltige.
- **Missions** : école de pilotage, transport de fret et de passagers, campagne de combat.
- **Armes et destruction** : canon, missiles et bombes, aussi en vol libre ; bâtiments, véhicules, arbres, aéroports, sol et eau réagissent selon leur matière.
- **Rendu** : heure du jour, pluie et orage, nuages volumétriques, qualité adaptée à la carte graphique.
- **En ligne** : jusqu'à 8 pilotes en pair à pair, avec chat vocal.
- **Commandes** : clavier, manette, écran tactile ou inclinaison du téléphone.

## Commandes principales

| Touche | Action |
|---|---|
| **Z** / **W**, **S** | Gaz + / − |
| **↓** / **↑** | Monter / descendre |
| **←** / **→** | Roulis |
| **A** / **Q**, **E** / **D** | Palonnier gauche, droite |
| **G**, **Y**, **Espace** | Train, volets, freins |
| **F**, **V**, **Espace** en vol | Canon, missile, bombe (avions militaires) |
| **Z**, **S**, **←** / **→**, **Espace**, **G** en voiture | Accélérer, freiner ou reculer, tourner, frein à main, klaxon |
| **C**, **M**, **T** | Caméra, carte, avion et météo |
| **J**, **U**, **0** | Missions, en ligne, radio |
| **H**, **R**, **Échap** | Aide, recommencer, pause |

## Développement

| Dossier ou fichier | Rôle |
|---|---|
| `index.html` | Le jeu entier, dans un seul fichier |
| `desktop/` | Version Windows hors ligne (Electron), voir [desktop/README.md](desktop/README.md) |
| `mobile/` | Application Android et iOS (Expo), voir [mobile/README.md](mobile/README.md) |
| `CLAUDE.md` | Documentation technique détaillée |

Il n'y a rien à compiler pour la version web. Servez le dossier, puis ouvrez `http://localhost:8000` :

```
python -m http.server 8000
```

Paramètres d'URL utiles : `?map=metro`, `?gfx=low|medium|high|ultra`, `?time=nuit`, `?sky=orage`.

Un problème ou une idée ? [Ouvrez un ticket](https://github.com/w2001-RF/skyway-3D-simulator/issues).
