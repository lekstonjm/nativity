# 🤰 Maternité de la Nativité

Le simulateur de maternité de Noël, pour conclure le [calendrier de l'Avent](https://github.com/lekstonjm/avent) le 24 décembre.

Dans la grande tradition des jeux de gestion (parcs d'attractions, trains, restaurants…), vous dirigez une maternité pendant **trois journées, du 22 au 24 décembre** :
gérez l'équipe, les salles, le planning des rendez-vous, les stocks et les urgences… jusqu'à la **garde de la nuit de Noël**, où un couple venu de Nazareth cherche une place.

## Le jeu

- **Touchez une patiente** dans la salle d'attente, puis **une salle en surbrillance** pour l'y installer.
- Chaque patiente a une **barre de patience** : à zéro, elle s'en va et la réputation ⭐ baisse.
- Chaque salle mobilise du personnel (sage-femme, échographiste…), les soins consomment des fournitures (lait, kits de péridurale).
- Entre deux journées : **planning** des rendez-vous, **embauches**, nouvelles **salles**, **réassort**.

Parcours d'un accouchement : salle d'attente → salle de travail (dilatation, péridurale) → salle de naissance → chambre (biberons).

### Mini-jeux

| Soin | Mini-jeu |
|---|---|
| 🩺 Visite prénatale | Arrêter l'aiguille dans la zone verte (tension, poids, cœur de bébé) |
| 🖥️ Échographie | Promener la sonde sur le ventre pour trouver bébé, puis deviner **fille ou garçon** |
| 💉 Péridurale | Viser l'espace L3-L4 entre deux contractions, puis injecter doucement |
| 💪 Accouchement | Pousser au pic des contractions |
| 🍼 Biberon | Suivre la bouche de bébé avec le biberon, puis faire faire le rot |

## Direction artistique

Personnages ronds et doux (grosse tête, yeux ovales, corps en goutte) générés en SVG, interface claire aux boutons-pilules, police arrondie Nunito (licence OFL, dans `fonts/`).
Aucune image ni dépendance externe : tout est dessiné en SVG / canvas, les sons sont synthétisés en WebAudio.

## Tester

```sh
python3 -m http.server
```

Paramètres d'URL utiles (combinables) :
- `?day=24` : commence directement à une journée (`22`, `23` ou `24`) ;
- `?marie` : la nuit de Noël, Marie et Joseph arrivent dès le début de la garde ;
- `?speed=4` : accélère le temps (1 à 10) ;
- `?debug` : expose l'état du jeu dans `window.__nat`.

Exemple pour tester tout de suite la finale : `?day=24&marie&speed=3`.

La partie est sauvegardée dans le navigateur au début de chaque journée.

## Publier

Le workflow `.github/workflows/pages.yml` publie le dépôt sur GitHub Pages à chaque push sur `main`
(Settings → Pages → Source : *GitHub Actions*). Le jeu sera alors à l'adresse `https://lekstonjm.github.io/nativity/`.

C'est une PWA (manifeste + service worker) : installable sur téléphone et jouable hors ligne.
Après une modification, incrémenter `CACHE` dans `sw.js`.
