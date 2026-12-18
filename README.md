# Une transcendance qui vous dépasse

Présentation en 3D : on se déplace dans un espace fait de grilles de lecture superposées.
Chaque chapitre a sa grille, chaque diapo est posée devant une grille, et la caméra voyage de l'une à l'autre.

## Les deux pages

- `/` : la page publique. Elle n'affiche que la diapo en cours, en gros plan, et suit en temps réel ce que décide la régie.
- `/regie` : la page de celui qui présente. Elle demande un code, puis montre un aperçu de ce que voient les spectateurs,
  les mots-clés à dire, ce qui apparaîtra au prochain clic, les boutons Précédent et Suivant, la commande de la vidéo et un chronomètre.

Le code de régie n'est pas dans ce dépôt. C'est la variable d'environnement `CLE_REGIE` du site Netlify.

## Organisation

- `public/index.html` : les diapos (des mots-clés, pas de phrases) et leur mise en forme.
- `public/deck.js` : le moteur (caméra, grilles, dessins animés de chaque diapo, synchronisation).
- `public/notes.js` : les notes d'origine de chaque diapo, au format « mot-clé | rappel ». Elles peuvent être modifiées depuis la régie.
- `public/regie.html` : la régie.
- `public/fonts/` : les polices DM Serif Display et Inter, hébergées avec le site (licence SIL Open Font License 1.1).
- `netlify/functions/etat.mts` : où en est la présentation (`/api/etat`).
- `netlify/functions/notes.mts` : les notes modifiées (`/api/notes`).

## Modifier une diapo

Chaque diapo est une `<section class="slide">` dans `public/index.html`.
`data-plan` indique sa grille, `data-u` et `data-v` sa place sur cette grille.

Un clic fait passer à la diapo suivante, et tout ce qu'elle contient s'anime tout seul à l'arrivée.
- `data-a="monte"` (ou `fondu`, `zoom`, `glisse`, `trace`…) choisit la façon dont un élément apparaît.
- `style="--t:1.2"` donne le moment de son apparition, en secondes après l'arrivée sur la diapo.
- `data-lettres` fait arriver un titre lettre par lettre.
- `data-visuel="…"` désigne un dessin construit dans `public/deck.js`.

Seule la diapo des troubles a une deuxième vue (`data-step="1"`) : un clic de plus superpose la courbe du complotisme.

## Commandes sur la page publique

Sans régie, on peut aussi avancer avec les flèches du clavier ou en balayant l'écran. La touche F passe en plein écran.
