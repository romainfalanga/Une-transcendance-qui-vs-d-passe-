# Une transcendance qui vous dépasse

Présentation en 3D : on se déplace dans un espace fait de grilles de lecture superposées.
Chaque chapitre a sa grille, chaque diapo est posée devant une grille, et la caméra voyage de l'une à l'autre.

## Les deux pages

- `/` : la page publique. Elle s'ouvre sans code d'accès, et le lien décide du mode.
  - **En direct** (`https://diapo.whitecadae.fr/`) : la page suit en temps réel ce que décide la régie.
  - **Navigation seule** (`https://diapo.whitecadae.fr/libre`) : chacun passe les diapos à son rythme (flèches du clavier, boutons du bas, balayage sur téléphone).
- `/regie` : la page de celui qui présente. Elle demande le code de régie, puis montre en grand ce que voient les spectateurs
  (« Maintenant ») et ce qui arrive au prochain clic (« Ensuite »), les boutons Précédent et Suivant, la commande de la vidéo, de la musique « Galaxie Vivante » et du jeu,
  la liste de toutes les diapos et un chronomètre. Elle n'affiche ni notes ni liens : celui qui présente s'appuie sur les diapos.

## Le spectateur du direct prend la main

En direct, le spectateur prend la main à deux moments seulement. La règle est écrite une fois, dans `netlify/lib/main.mjs`,
et le serveur la vérifie (`/api/main`, sans code) : en dehors de ces moments, il refuse.

- **Sur « Comprendre son trouble »** (la diapo qui ouvre sur une autre par un de ses mots, `data-dans`) : quand « Cohérence interne profonde »
  devient un bouton doré, le spectateur choisit. Le mot doré ouvre « Galaxie Vivante » ; le bouton « Diapo suivante », en bas à droite,
  la saute et passe directement à la diapo d'après. Ensuite, la régie reprend la main.
- **À la dernière diapo** : la barre du bas apparaît, avec « Toutes les diapos ». Le spectateur revoit la présentation où il veut
  (menu, flèches, balayage), et garde la main jusqu'à ce que la régie change de diapo.

Ce que fait le spectateur passe par l'état partagé : la régie le relève chaque seconde et le suit (ses aperçus montrent la diapo du spectateur).
Elle indique « Le spectateur choisit », « Le spectateur peut naviguer » ou « Le spectateur a la main ». Un clic sur Précédent, Suivant
ou dans la liste lui rend la main ; lancer la musique ou la vidéo la laisse au spectateur.

## Le code de régie

C'est le seul code. Il n'est pas écrit dans ce dépôt : c'est la variable d'environnement `CLE_REGIE` du site Netlify.
Lui seul permet de faire avancer la présentation en direct.

Les anciens liens à code (`…/#code=XXXXXX`) continuent de s'ouvrir. L'ancien lien du mode libre ouvre toujours le mode libre (`netlify/lib/acces.mts`).

## Organisation

- `contenu/diapos.html` : les diapos (des mots-clés, pas de phrases).
- `contenu/deck.js` : le moteur (caméra, grilles, dessins animés de chaque diapo, synchronisation, modes).
- `outils/assemble.mjs` : rassemble ces deux fichiers dans `netlify/lib/contenu.mjs`, que les fonctions importent.
  Netlify le lance à chaque mise en ligne.
- `public/index.html` : la page publique (la mise en forme des diapos, l'écran d'entrée).
- `public/regie.html` : la régie.
- `public/fonts/` : les polices DM Serif Display et Inter, hébergées avec le site (licence SIL Open Font License 1.1).
- `netlify/functions/acces.mts` : envoie les diapos et le moteur, dans le mode demandé par le lien (`/api/acces`).
- `netlify/functions/etat.mts` : où en est la présentation (`/api/etat`).
- `netlify/functions/main.mts` et `netlify/lib/main.mjs` : le spectateur du direct prend la main, aux moments prévus (`/api/main`).
- `netlify/functions/image.mts` : le dépôt des images gardées hors du dépôt, avec le code de régie (`/api/image`).
- `netlify/lib/images.mts` : glisse ces images dans les diapos au moment où le serveur les envoie.

## Les images gardées hors du dépôt

Ce dépôt est lisible par tout le monde. Une image qu'on ne veut pas y voir se garde dans le stockage du site,
et le serveur la glisse dans les diapos au moment où il les envoie. Aucune diapo ne s'en sert pour l'instant.

Attention : la présentation s'ouvre sans code d'accès. Une image placée dans une diapo est donc visible par toute personne qui a le lien.

- Dans `contenu/diapos.html`, une telle image s'écrit `<img data-image="nom" alt="…">`.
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

La diapo « Mon escape game » présente le jeu. Le bouton « Jouer » affiche le jeu par-dessus le diaporama, grâce à son enveloppe,
`https://diapo.whitecadae.fr` (voir « Le jeu dans le diaporama »). Sur cette diapo, la régie propose aussi « Afficher le jeu à l'écran »,
qui ouvre le jeu chez tous les spectateurs en direct. Sans enveloppe (adresse avec `?seul`), le bouton « Jouer » ouvre le jeu à part :
une petite fenêtre posée par-dessus sur ordinateur, un nouvel onglet sur téléphone.

Les dernières diapos montrent des signes : des dates et des nombres qui se répondent. Leurs chiffres se déplacent tout seuls.
Chacune est décrite dans `SIGNES` (`contenu/deck.js`) par une liste de jetons : un chiffre, sa place de départ, puis ses pas
`[début, fin, { x, y, e, o, or }, arc]` (place, taille, opacité, part de doré, hauteur de la courbe du trajet).

La diapo « Galaxie Vivante » a sa galaxie dessinée par le moteur (scène `galaxie` dans `contenu/deck.js`) : une galaxie vue de biais,
qui tourne plus vite au centre qu'au bord, et dont le trou noir éjecte des étoiles toutes les 2,4 secondes. Elles partent en spirale rejoindre les bras.

La diapo « Superposer » est une diapo de passage (`data-passe="1000"`) : une seconde après l'arrivée de la caméra, la suivante vient toute seule. En revenant en arrière, elle reste à l'écran.

## Le jeu dans le diaporama

Le jeu, `https://whitecadae.fr`, ne garde un membre connecté que si la page affichée dans l'onglet porte le même nom de domaine que lui.
Le diaporama est hébergé chez Netlify, sous un autre nom.

`enveloppe/worker.mjs` est donc une page à part, servie à l'adresse `https://diapo.whitecadae.fr` par un Worker Cloudflare nommé `whitecadae-diapo`.
Elle affiche deux cadres : le diaporama et, quand on clique sur « Jouer », le jeu par-dessus. Chacun s'y connecte avec son propre compte.
Elle ne contient ni diapo, ni donnée. Elle répond à deux adresses, `/` (en direct) et `/libre` (navigation seule), et transmet le mode au diaporama.

- Le diaporama reconnaît son enveloppe par un échange de messages (`ENVELOPPE` dans `contenu/deck.js`).
- Côté jeu, une règle de sécurité autorise cette seule adresse à l'afficher dans un cadre : `frame-ancestors https://diapo.whitecadae.fr`,
  écrite dans `public/_headers` et dans `src/index.js` du dépôt du jeu.
- Ouvert par son adresse Netlify, le diaporama se rend de lui-même dans l'enveloppe, dans le même mode (début de `public/index.html`).
  Avec `?seul` dans l'adresse (`…netlify.app/?seul` en direct, `…netlify.app/?seul#libre` en navigation seule), il reste sur place et le jeu s'ouvre à part : ce sont les liens de secours.
- La régie reste à son adresse Netlify. Sur la diapo de l'escape game, son bouton « Afficher le jeu à l'écran » ajoute `jeu: true` à l'état partagé
  (`/api/etat`) : en direct, chaque diaporama demande alors à son enveloppe d'ouvrir le jeu, puis de le refermer.
- Si l'adresse Netlify du site change, mettre à jour `DIAPORAMA` dans `enveloppe/worker.mjs` et le nom d'hôte au début de `public/index.html`.

Pour remettre l'enveloppe en ligne après une modification, envoyer `enveloppe/worker.mjs` comme module du Worker `whitecadae-diapo`
(tableau de bord Cloudflare, ou API `PUT /accounts/<compte>/workers/scripts/whitecadae-diapo`). Ce Worker n'a pas d'adresse `workers.dev`, seulement `diapo.whitecadae.fr`.

Pour tout défaire : retirer le petit script du début de `public/index.html`, supprimer le Worker `whitecadae-diapo` et son domaine,
puis remettre `frame-ancestors 'none'` aux deux endroits du jeu.

## Tester en local

`node outils/assemble.mjs` produit `netlify/lib/contenu.mjs`. `netlify dev` sert ensuite le site et ses fonctions.
La touche F passe la page publique en plein écran.
