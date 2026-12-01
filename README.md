# Đi Thôi ! — l'app de notre voyage au Vietnam

Web app (installable sur le téléphone) pour Théo & Alessia :

Navigation : **Agenda · Carte · Bible** (barre en pilules, 8 animations au choix dans le Menu). Avant, Budget et Après sont dans le **Menu** (roue dentée).

- **Carte** (accueil) : les étapes reliées sur la carte, l'écran « Aujourd'hui » pendant le voyage, l'hôtel du soir avec « Y aller », les photos sur la carte, le replay animé. Fond « Auto » : aquarelle Stamen (Stadia Maps) vue de loin, satellite MapTiler dès le zoom 10 ; bouton pour forcer Aquarelle, Plan ou Satellite.
- **Bible** : convertisseur €/₫, phrases utiles avec voix vietnamienne, traducteur vocal FR ⇄ VI, vos liens, urgences (le reste — ambassade, hôpitaux, formalités — dans un volet dépliant).
  La voix et le traducteur utilisent Google Cloud (Cloud Translation + Cloud Text-to-Speech) via la clé `GOOGLE_API_KEY` de `js/config.js`, limitée au site et à ces deux API. Sans clé, les phrases utilisent la voix du téléphone et le traducteur reste désactivé.
- **Avant** : compte à rebours, heures France / Vietnam, trajets et vols, hébergements, formalités avec échéances, valise de chacun, boîte à idées, documents (confirmations).
- **Programme** : un écran par jour (matin, déjeuner, après-midi, dîner, soir + heures précises), liens Google Maps, photos du jour, bouton « On est ici ».
- **Budget** : dépenses en € ou en ₫ (conversion automatique), qui a payé, qui doit combien, bouton « Équilibrer ».
- **Après** : statistiques, carnet de voyage PDF, image du trajet (PNG), lien famille en lecture seule, galerie filtrable. Le film du voyage viendra dans une prochaine version.

Les données sont partagées en temps réel entre vous deux (Firebase) et restent consultables sans réseau une fois chargées.

---

## 1. Mettre l'app en ligne sur GitHub Pages (10 min)

1. Sur github.com, créez un dépôt nommé `di-thoi` (**Public** : c'est obligatoire pour GitHub Pages avec un compte gratuit ; le code ne contient aucun secret, vos données sont dans Firebase et protégées par les règles).
2. « Add file » › « Upload files » : glissez **tout le contenu** de ce dossier (index.html, css/, js/, icons/, manifest.webmanifest, sw.js…), puis « Commit changes ».
3. « Settings » › « Pages » › Source : « Deploy from a branch », branche `main`, dossier `/ (root)` › « Save ».
4. Après une minute, l'app est en ligne à l'adresse `https://VOTRE-PSEUDO.github.io/di-thoi/`.

Tant que Firebase n'est pas branché, l'app s'ouvre en **mode démo** (données d'exemple, enregistrées seulement dans le navigateur). Pratique pour découvrir l'app.

## 2. Créer le projet Firebase (20 min)

1. Allez sur https://console.firebase.google.com › « Créer un projet » (ex. `di-thoi`). Google Analytics : inutile.
2. **Application Web** : dans la vue d'ensemble, cliquez sur l'icône `</>`, donnez un nom, **ne cochez pas** Firebase Hosting. Copiez l'objet `firebaseConfig` affiché.
3. **Authentication** › « Commencer » › « Google » › Activer › Enregistrer.
   Puis onglet « Paramètres » › « Domaines autorisés » › « Ajouter un domaine » : `VOTRE-PSEUDO.github.io`.
4. **Firestore Database** › « Créer une base de données » › emplacement en Europe (ex. `europe-west9` Paris) › mode production.
   Onglet « Règles » : collez le contenu de `firestore.rules` **après avoir remplacé les deux adresses e-mail**, puis « Publier ».
5. **Storage** (photos et documents) : Firebase exige désormais la formule **Blaze** (paiement à l'usage, carte bancaire demandée) pour utiliser Storage, avec une part gratuite incluse. Passez en Blaze, puis créez une **alerte de budget** (ex. 1 €) dans Google Cloud pour être prévenu au moindre centime.
   Créez le bucket, puis onglet « Règles » : collez `storage.rules` (mêmes adresses e-mail) › « Publier ».

## 3. Brancher l'app

Dans votre dépôt GitHub, ouvrez `js/config.js` › icône crayon :

- collez les valeurs de `firebaseConfig` dans `FIREBASE_CONFIG` ;
- dans `TRAVELERS`, mettez l'empreinte SHA-256 de chaque adresse Gmail (en minuscules) plutôt que l'adresse elle-même, puisque le dépôt est public. Les adresses en clair vont uniquement dans les règles, collées dans la console Firebase.

« Commit changes ». Une minute plus tard, l'app demande la connexion Google : seules vos deux adresses sont acceptées. Au premier lancement, les checklists de base (formalités, valises) sont créées automatiquement.

> La clé `apiKey` de Firebase n'est pas un mot de passe : elle identifie seulement le projet. La sécurité vient des règles Firestore et Storage (étapes 4 et 5).

## 4. Installer sur le téléphone

Ouvrez l'adresse de l'app dans **Chrome** sur vos Xiaomi › menu ⋮ › « Installer l'application » (ou « Ajouter à l'écran d'accueil »). L'app s'ouvre ensuite en plein écran comme une vraie application.

## 5. Bon à savoir

- **Remplir le voyage** : Réglages (roue dentée sur la carte) › dates, budget. Puis les étapes dans l'onglet Carte (« Ajouter une étape » : tapez le nom et cliquez « Chercher le lieu », ou collez un lien Google Maps), les trajets dans Avant, les activités dans Programme.
- **Liens Google Maps** : les liens longs (copiés depuis un ordinateur) donnent directement la position. Les liens courts `maps.app.goo.gl` (partagés depuis le téléphone) sont gardés pour le bouton Maps, mais il faut utiliser « Chercher le lieu » pour placer le point sur la carte.
- **Photos** : elles sont compressées (2048 px) avant l'envoi et rangées automatiquement par jour (date de la photo) et par étape. Pour qu'elles apparaissent aussi sur la carte, la position doit être enregistrée par l'appareil photo (option de localisation dans les réglages de l'appareil photo). Selon la façon dont Android transmet le fichier au navigateur, la position peut être retirée : testez avant le départ. Les photos au format HEIC/HEIF ne sont pas lues par Chrome : gardez l'appareil photo en JPEG.
- **Fonds de carte** : Stadia Maps fonctionne par domaine autorisé (`novazur-ai.github.io` déclaré dans le compte Stadia) ; MapTiler utilise la clé `MAPTILER_KEY` de `js/config.js`. Les deux formules gratuites sont réservées à un usage non commercial.
- **Hors ligne** : l'app et les données déjà chargées restent consultables ; les modifications faites hors ligne sont envoyées au retour du réseau. Les fonds de carte ne sont disponibles hors ligne que pour les zones déjà affichées. Les photos, elles, ont besoin du réseau pour être envoyées.
- **Lien famille** : Réglages › « Créer le lien famille ». Il montre la carte, les étapes, le programme et les photos (jamais le budget ni les documents). Il faut appuyer sur « Mettre à jour le lien » pour que vos proches voient les nouveautés.
- **Carnet PDF** : Après › « Carnet de voyage PDF » ouvre l'impression du navigateur : choisissez « Enregistrer au format PDF ».
- **Tester une date** : ajoutez `?today=2027-03-16` à l'adresse pour voir l'app comme si on était ce jour-là.
- **Mode démo** sur l'app en ligne même après branchement : ajoutez `?demo` à l'adresse.

## Fichiers

```
index.html            page unique de l'app
css/app.css           design (maquette A « Carte au centre »)
js/config.js          ⚙️ la seule chose à modifier (Firebase + e-mails)
js/app.js             démarrage, navigation
js/store.js           données : Firebase ou mode démo
js/views-*.js         les écrans
js/bible.js           la page Bible (infos vérifiées, sources indiquées)
js/nav.js             barre de navigation et ses animations
js/map.js             carte, replay, image du trajet
js/photos.js          import des photos (EXIF, compression)
firestore.rules       règles de sécurité de la base
storage.rules         règles de sécurité des fichiers
manifest.webmanifest  + sw.js + icons/ : installation sur le téléphone
```

Services utilisés : Firebase (Google), fonds de carte Stadia Maps (aquarelle © Stamen Design, plan Alidade Smooth) et MapTiler (satellite), données © OpenStreetMap, recherche de lieux Nominatim (OpenStreetMap), taux de change ExchangeRate-API (open access), contours de pays Natural Earth (world-atlas), bibliothèques Leaflet, exifr, topojson-client.
