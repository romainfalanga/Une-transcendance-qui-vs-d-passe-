# Une transcendance qui vous dépasse

Présentation en 3D : on se déplace dans un espace fait de grilles de lecture superposées.
Chaque chapitre a sa grille, chaque diapo est posée devant une grille, et la caméra voyage de l'une à l'autre.

## Les deux pages

- `/` : la page publique. Elle demande un code d'accès, et le code décide du mode.
  - **En direct** : la page suit en temps réel ce que décide la régie.
  - **Libre** : chacun passe les diapos à son rythme (flèches du clavier, boutons du bas, balayage sur téléphone).
- `/regie` : la page de celui qui présente. Elle demande le code de régie, puis montre les mots-clés à dire,
  un aperçu de ce que voient les spectateurs (« Maintenant »), un aperçu de ce qui arrive au prochain clic (« Ensuite »),
  les deux codes d'accès (masqués tant que la case reste cochée), les boutons Précédent et Suivant,
  la commande de la vidéo et un chronomètre.

## Les codes

Aucun code n'est écrit dans ce dépôt.

- Le code de régie est la variable d'environnement `CLE_REGIE` du site Netlify.
- Les deux codes d'accès sont tirés au hasard par le serveur à la première ouverture de la régie, gardés dans le
  stockage du site (Netlify Blobs) et montrés uniquement dans la régie. Le bouton « Changer les deux codes » les remplace.

Un lien de la forme `https://…/#code=XXXXXX` ouvre la page avec le code déjà saisi.

## Organisation

- `contenu/diapos.html` : les diapos (des mots-clés, pas de phrases).
- `contenu/deck.js` : le moteur (caméra, grilles, dessins animés de chaque diapo, synchronisation, modes).
- `contenu/notes.mjs` : les notes d'origine de chaque diapo, au format « mot-clé | détail · détail ». Elles peuvent être modifiées depuis la régie.
- `outils/assemble.mjs` : rassemble ces trois fichiers dans `netlify/lib/contenu.mjs`, que les fonctions importent.
  Netlify le lance à chaque mise en ligne. Le contenu n'est donc pas dans le dossier public : le serveur ne l'envoie qu'en échange d'un code valide.
- `public/index.html` : la page publique (la saisie du code, la mise en forme des diapos, l'écran d'entrée).
- `public/regie.html` : la régie.
- `public/fonts/` : les polices DM Serif Display et Inter, hébergées avec le site (licence SIL Open Font License 1.1).
- `netlify/functions/acces.mts` : vérifie un code et envoie les diapos et le moteur (`/api/acces`).
- `netlify/functions/codes.mts` : les deux codes d'accès, pour la régie (`/api/codes`).
- `netlify/functions/etat.mts` : où en est la présentation (`/api/etat`).
- `netlify/functions/notes.mts` : les notes d'origine et les notes modifiées (`/api/notes`).

## Modifier une diapo

Chaque diapo est une `<section class="slide">` dans `contenu/diapos.html`.
`data-plan` indique sa grille, `data-u` et `data-v` sa place sur cette grille.

Un clic fait passer à la diapo suivante, et tout ce qu'elle contient s'anime tout seul à l'arrivée.
- `data-a="monte"` (ou `fondu`, `zoom`, `glisse`, `trace`…) choisit la façon dont un élément apparaît.
- `style="--t:1.2"` donne le moment de son apparition, en secondes après l'arrivée sur la diapo.
- `data-lettres` fait arriver un titre lettre par lettre.
- `data-visuel="…"` désigne un dessin construit dans `contenu/deck.js`.

Une diapo peut avoir une deuxième vue : les éléments marqués `data-step="1"` n'apparaissent qu'au clic suivant. Aucune diapo ne s'en sert pour l'instant.

La diapo « Superposer » est une diapo de passage (`data-passe="1000"`) : une seconde après l'arrivée de la caméra, la suivante vient toute seule. En revenant en arrière, elle reste à l'écran.

## Tester en local

`node outils/assemble.mjs` produit `netlify/lib/contenu.mjs`. `netlify dev` sert ensuite le site et ses fonctions.
La touche F passe la page publique en plein écran.
