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
- `netlify/functions/image.mts` : le dépôt des images privées, avec le code de régie (`/api/image`).
- `netlify/lib/images.mts` : glisse ces images dans les diapos au moment où le serveur les envoie.

## Les images privées

Ce dépôt est lisible par tout le monde. Une image personnelle n'y a donc pas sa place : elle se garde dans le
stockage du site, et le serveur la glisse dans les diapos seulement après avoir vérifié le code d'accès.
Elle n'a aucune adresse publique. Aucune diapo ne se sert d'une image privée pour l'instant.

- Dans `contenu/diapos.html`, une image privée s'écrit `<img data-image="nom" alt="…">`.
- Pour la déposer ou la remplacer : `curl -X PUT -H "x-cle: <code de régie>" -H "content-type: image/jpeg" --data-binary @photo.jpg "https://…/api/image?nom=nom"`.
  `GET /api/image` donne la liste des images déposées, `DELETE /api/image?nom=nom` en retire une.
- Avant de déposer une photo, masquer ce qui ne doit pas se voir directement dans l'image (les pixels sont remplacés, pas recouverts par la page).
- Si une image manque, la balise reste sans image : prévoir dans la diapo de quoi la remplacer.

## Modifier une diapo

Chaque diapo est une `<section class="slide">` dans `contenu/diapos.html`.
`data-plan` indique sa grille, `data-u` et `data-v` sa place sur cette grille.

Un clic fait passer à la diapo suivante, et tout ce qu'elle contient s'anime tout seul à l'arrivée.
- `data-a="monte"` (ou `fondu`, `zoom`, `glisse`, `trace`…) choisit la façon dont un élément apparaît.
- `style="--t:1.2"` donne le moment de son apparition, en secondes après l'arrivée sur la diapo.
- `data-lettres` fait arriver un titre lettre par lettre.
- `data-visuel="…"` désigne un dessin construit dans `contenu/deck.js`.

Une diapo peut avoir une deuxième vue : les éléments marqués `data-step="1"` n'apparaissent qu'au clic suivant. Aucune diapo ne s'en sert pour l'instant.

La dernière diapo présente l'escape game. Le bouton « Jouer » affiche le jeu par-dessus le diaporama, grâce à son enveloppe,
`https://diapo.whitecadae.fr` (voir « Le jeu dans le diaporama »). Sur cette diapo, la régie propose aussi « Afficher le jeu à l'écran »,
qui ouvre le jeu chez tous les spectateurs en direct. Sans enveloppe (adresse avec `?seul`), le bouton « Jouer » ouvre le jeu à part :
une petite fenêtre posée par-dessus sur ordinateur, un nouvel onglet sur téléphone.
Le code à scanner est dessiné par `VISUELS.qr` dans `contenu/deck.js`.

La diapo « Superposer » est une diapo de passage (`data-passe="1000"`) : une seconde après l'arrivée de la caméra, la suivante vient toute seule. En revenant en arrière, elle reste à l'écran.

## Le jeu dans le diaporama

Le jeu, `https://whitecadae.fr`, ne garde un membre connecté que si la page affichée dans l'onglet porte le même nom de domaine que lui.
Le diaporama est hébergé chez Netlify, sous un autre nom.

`enveloppe/worker.mjs` est donc une page à part, servie à l'adresse `https://diapo.whitecadae.fr` par un Worker Cloudflare nommé `whitecadae-diapo`.
Elle affiche deux cadres : le diaporama et, quand on clique sur « Jouer », le jeu par-dessus. Chacun s'y connecte avec son propre compte.
Elle ne contient ni diapo, ni code d'accès, ni donnée. Le lien `https://diapo.whitecadae.fr/#code=…` transmet le code au diaporama.

- Le diaporama reconnaît son enveloppe par un échange de messages (`ENVELOPPE` dans `contenu/deck.js`).
- Les boutons « Copier le lien » de la régie donnent l'adresse de l'enveloppe (`ENVELOPPE` dans `public/regie.html`).
- Côté jeu, une règle de sécurité autorise cette seule adresse à l'afficher dans un cadre : `frame-ancestors https://diapo.whitecadae.fr`,
  écrite dans `public/_headers` et dans `src/index.js` du dépôt du jeu.
- Ouvert par son adresse Netlify, le diaporama se rend de lui-même dans l'enveloppe, avec le code du lien (début de `public/index.html`).
  Avec `?seul` dans l'adresse (`…netlify.app/?seul#code=…`), il reste sur place et le jeu s'ouvre à part : c'est le lien de secours.
- La régie reste à son adresse Netlify. Sur la dernière diapo, son bouton « Afficher le jeu à l'écran » ajoute `jeu: true` à l'état partagé
  (`/api/etat`) : en direct, chaque diaporama demande alors à son enveloppe d'ouvrir le jeu, puis de le refermer.
- Si l'adresse Netlify du site change, mettre à jour `DIAPORAMA` dans `enveloppe/worker.mjs` et le nom d'hôte au début de `public/index.html`.

Pour remettre l'enveloppe en ligne après une modification, envoyer `enveloppe/worker.mjs` comme module du Worker `whitecadae-diapo`
(tableau de bord Cloudflare, ou API `PUT /accounts/<compte>/workers/scripts/whitecadae-diapo`). Ce Worker n'a pas d'adresse `workers.dev`, seulement `diapo.whitecadae.fr`.

Pour tout défaire : retirer le petit script du début de `public/index.html`, remettre `location.origin` à la place de `ENVELOPPE` dans `lien`,
dans la régie, supprimer le Worker `whitecadae-diapo` et son domaine, puis remettre `frame-ancestors 'none'` aux deux endroits du jeu.

## Tester en local

`node outils/assemble.mjs` produit `netlify/lib/contenu.mjs`. `netlify dev` sert ensuite le site et ses fonctions.
La touche F passe la page publique en plein écran.
