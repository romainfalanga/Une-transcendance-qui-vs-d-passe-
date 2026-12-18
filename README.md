# Une transcendance qui vous dépasse

Présentation en 3D : on se déplace dans un espace fait de grilles de lecture superposées.
Chaque chapitre a sa grille, chaque diapo est posée devant une grille, et la caméra voyage de l'une à l'autre.

## Les deux pages

- `/` : la page publique. Elle n'affiche que la diapo en cours, en gros plan, et suit en temps réel ce que décide la régie.
- `/regie` : la page de celui qui présente. Elle demande un code, puis montre un aperçu de ce que voient les spectateurs,
  les notes à dire, ce qui apparaîtra au prochain clic, les boutons Précédent et Suivant, la commande de la vidéo et un chronomètre.

Le code de régie n'est pas dans ce dépôt. C'est la variable d'environnement `CLE_REGIE` du site Netlify.

## Organisation

- `public/index.html` : les diapos et leur mise en forme.
- `public/deck.js` : le moteur (caméra, grilles, étapes, synchronisation).
- `public/notes.js` : les notes d'origine de chaque diapo. Elles peuvent être modifiées depuis la régie.
- `public/regie.html` : la régie.
- `netlify/functions/etat.mts` : où en est la présentation (`/api/etat`).
- `netlify/functions/notes.mts` : les notes modifiées (`/api/notes`).

## Modifier une diapo

Chaque diapo est une `<section class="slide">` dans `public/index.html`.
`data-plan` indique sa grille, `data-u` et `data-v` sa place sur cette grille.
Un élément qui porte `data-step="2"` n'apparaît qu'au deuxième clic.

## Commandes sur la page publique

Sans régie, on peut aussi avancer avec les flèches du clavier ou en balayant l'écran. La touche F passe en plein écran.
