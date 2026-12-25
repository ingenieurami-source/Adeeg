# Adeeg · version pilote

Application web de réservation de taxis à Djibouti, pour un essai avec une dizaine de chauffeurs.
Les bajaaj sont prévus dans une deuxième étape : tout est prêt, mais désactivé (voir « Remettre les bajaaj »).
Elle s'ouvre depuis un lien sur le téléphone, sans passer par Google Play.

- `index.html` : la page d'accueil, avec les deux applications
- `passager/` : l'application **Adeeg** (page et manifeste), pour commander un taxi
- `chauffeur/` : l'application **Adeeg Chauffeur** (page et manifeste), pour recevoir des courses
- `appli.js`, `appli.css` : le code commun aux deux applications (français et anglais). Chaque page dit laquelle elle est avec `window.ADEEG_ROLE`.
  **Après chaque modification, augmenter le numéro `?v=…` dans `passager/index.html` et `chauffeur/index.html`**, sinon les téléphones gardent l'ancienne version
- `icone-chauffeur-*.png`, `icon-*.png`, `ecran-*.jpg` : icônes et images montrées à l'installation
- `sw.js` : sonnerie du chauffeur hors de l'écran, installée seulement par l'application chauffeur (portée `chauffeur/`)
- `admin.html` : l'espace d'administration (chauffeurs, abonnements, courses, quartiers)
- `supabase/schema.sql` : la base de données et toute la logique des courses
- `vendor/` : Leaflet 1.9.4 (carte), servi depuis le site lui-même
- `lieux.js` : quartiers et lieux de la recherche (nom, position, autres orthographes dans `alt`, `top: 1` pour ceux affichés d'office). Après une modification, augmenter le numéro `lieux.js?v=…` dans `passager/index.html`, `chauffeur/index.html` et `admin.html`
- Le passager choisit son départ et son arrivée de trois façons : recherche, point bleu d'un quartier sur la carte, ou endroit exact touché (`S.edit` et `S.tapMode` dans `appli.js`)
- Tout se change aussi sans toucher au code : espace administrateur, section « Quartiers et lieux » (ajouter, renommer, déplacer, supprimer). Les changements vont dans `app.places` et passent par-dessus `lieux.js` (`fusionLieux`). Rien n'est effacé : `removed_at` et `hidden` retirent un lieu de la recherche

## Fonctionnement

1. Le passager choisit sa destination. Le prix s'affiche avant la commande ; il se calcule depuis la position du passager :
   distance à vol d'oiseau × 1,35, puis un prix par paliers pour le taxi (`app.price`, même calcul `taxiFare` dans `appli.js`) et bajaaj = max(200 ; 50 + 55 × km), arrondis aux 50 FDJ les plus proches.
   Taxi : 500 FDJ jusqu'à 3,8 km, puis 160 FDJ/km jusqu'à 11,9 km, 1 800 FDJ + 70 FDJ/km jusqu'à 14,8 km, et 2 000 FDJ + 110 FDJ/km au-delà.
   Calé sur des prix relevés à Djibouti en décembre 2026 : Héron-centre 500 FDJ, Hodan-Hôpital Peltier 1 800 FDJ, PK12-Hôpital Peltier 2 000 FDJ, centre-PK12 1 500 FDJ au minimum (taxi).
   Les bajaaj n'ont le droit de circuler qu'à Balbala : une course en bajaaj n'est possible que si le départ et l'arrivée sont dans la zone
   (fonction `app.in_balbala`, même contour `BALBALA` dans `appli.js` ; limites à confirmer avec le ministère).
2. La course est proposée au chauffeur libre le plus proche (véhicule du bon type, validé, en ligne, à moins de 15 km).
   Il a 40 secondes pour accepter, sinon elle passe au suivant. Sans réponse au bout de 3 minutes, la recherche s'arrête.
3. Le chauffeur va chercher le passager, démarre puis termine la course. S'il oublie, le passager peut la terminer (`passenger_finish`). Le passager paie en espèces et note le chauffeur.
4. Aucune commission sur les courses. Le chauffeur paie un abonnement : 200 FDJ par jour pour un taxi, 100 FDJ pour un bajaaj,
   après un mois gratuit qui finit le même jour pour tous (`meta.free_end`, réglé dans la page « Chauffeurs à valider »). Avec la prolongation automatique (`meta.free_auto`, active depuis décembre 2026), la date passe au même jour du mois suivant quand elle arrive (`app.free_end()`), jusqu'à ce que l'administrateur l'arrête. Un chauffeur validé après cette date s'abonne tout de suite. Il paie par Waafi entre 20 h et 22 h ; l'administrateur vérifie et valide entre 22 h et 23 h (la validation ouvre à 20 h)
   (`admin_subscription`, bouton « Chauffeurs à valider », qui ouvre une page à part : inscriptions et abonnements du soir). Une journée d'abonnement va de 23 h à 23 h (`app.sub_day`) : à 23 h, tout chauffeur
   non validé depuis 20 h est désactivé, sauf pendant le mois gratuit. Il reste désactivé jusqu'à une nouvelle validation (liste « Désactivés »). Une course en cours va jusqu'au bout. Montants : `app.fee`.
   Le numéro Waafi affiché aux chauffeurs est dans la base, pas dans ce dépôt public : `update app.meta set pay_phone = '77…' where id = 1;`
5. L'administrateur peut suspendre ou retirer un chauffeur. Retirer n'efface rien (`drivers.removed_at`) : liste « Retirés ». Il ne revient jamais tout seul : seulement quand l'administrateur le réintègre ou valide son abonnement.

## Architecture

- Pages statiques (HTML, CSS et JavaScript sans compilation), hébergeables n'importe où en HTTPS.
- Base Supabase (PostgreSQL), projet `adeeg-pilote`, région Paris (eu-west-3).
- Les tables vivent dans le schéma privé `app`, inaccessible depuis Internet.
  L'application n'appelle que des fonctions `public.*` (RPC PostgREST) qui vérifient chaque action.
- Chaque application crée sur le téléphone un jeton secret aléatoire (32 octets), `adeeg.token.passager` ou `adeeg.token.chauffeur` : les deux applications peuvent être sur le même téléphone, avec deux comptes. L'ancien jeton unique (`adeeg.token`) est repris par l'application du bon type ;
  la base n'en garde que l'empreinte SHA-256. Pas de mot de passe ni de code SMS dans ce pilote.
- Les téléphones interrogent le serveur toutes les 3 à 4 secondes pendant une course, et toutes les 15 à 20 secondes sinon.
  Le ménage (offres expirées, chauffeurs disparus) se fait à chaque interrogation.
- La clé `sb_publishable_…` présente dans le code est publique par nature ; aucune clé secrète n'est dans ce dépôt.

## Sonnerie du chauffeur hors de l'écran

Quand une course est proposée, la base appelle la fonction Supabase `sonner` (`supabase/functions/sonner`, sans contrôle de jeton : elle n'accepte aucune donnée). Elle envoie une notification vide au téléphone, et `sw.js` demande le détail à `driver_alert`. La clé d'envoi est créée au premier appel et reste dans `app.push_keys`. Avec la sonnerie activée, un chauffeur reste en ligne 60 minutes sans ouvrir Adeeg (`app.away_time`) ; sans elle, 45 secondes. Sa position n'est pas mise à jour pendant ce temps.

Le son d'une notification est court. En ligne, la page joue donc en continu un son inaudible, pour ne pas être mise en pause écran éteint ; à chaque course, `sw.js` lui demande de jouer la vraie sonnerie en boucle (`startRing`). Si la page est fermée, la notification sonne et se répète toutes les 4 secondes. Tant que la page est active, le chauffeur reste en ligne, 3 heures au plus sans nouvelle position.

## Appels par WhatsApp

Le bouton principal ouvre la conversation WhatsApp de l'autre personne (`wa.me/<numéro>`), l'appel normal reste en secours. Meta ne documente l'appel direct (`wa.me/call/<numéro>`) que pour les numéros professionnels équipés de l'API d'appel. `essai-appel.html` permet de l'essayer sur un numéro ordinaire ; si cela marche, passer `WA_DIRECT` à `true` dans `appli.js`.

## Liens des codes QR imprimés

- Passagers (affichette dans les taxis) : `https://ingenieurami-source.github.io/Adeeg/?passager`
- Chauffeurs (fiche d'inscription) : `https://ingenieurami-source.github.io/Adeeg/?chauffeur`
- Anciennes affichettes : `https://ingenieurami-source.github.io/Adeeg/` (page d'accueil, choix entre les deux)

`index.html` renvoie ces adresses vers `passager/?installer` ou `chauffeur/?installer`, qui affichent toujours l'écran de téléchargement.
Ces adresses doivent continuer de marcher tant que des fiches imprimées circulent.

## Accès administrateur

`admin.html` s'ouvre avec le numéro et le mot de passe de l'administrateur. Le mot de passe se choisit et se change dans la page, section « Mon accès ». La base n'en garde que l'empreinte bcrypt (`app.admin_logins`). Après 5 essais ratés : pause de 15 minutes. Sans « Rester connecté », la connexion s'arrête à la fermeture de l'onglet, et au plus tard après 12 heures.

Premier administrateur, ou mot de passe oublié et plus aucun appareil connecté : sur la page de connexion, « Mot de passe oublié ou pas encore créé ? » affiche un code. Vérifier que la demande vient bien de l'administrateur, puis exécuter dans Supabase (SQL Editor) :

```sql
update app.accounts set is_admin = true, admin_until = null where code = 'CODE_AFFICHÉ' and role = 'staff';
-- seulement si le mot de passe est oublié : permet d'en choisir un nouveau
update app.admin_logins set hash = null, fails = 0, locked_until = null where phone = '+253…';
```

## Remettre les bajaaj

1. Dans `appli.js`, passer `BAJAAJ_ON` à `true`. Remettre « taxis et bajaaj » dans `index.html`, `passager/` et `chauffeur/` (pages et manifestes).
2. Dans Supabase, faire renvoyer `true` à la fonction `app.bajaaj_on()` (`supabase/schema.sql`).

Avant cela : limites de la zone de Balbala confirmées par le ministère et prix vérifiés avec les chauffeurs.

## Limites connues du pilote

- Pas de vérification du numéro par SMS.
- Le passager paie en espèces. Les abonnements Waafi sont vérifiés à la main ; l'intégration WaafiPay reste à faire côté serveur (Edge Function), avec les clés gardées en secret.
- La distance est à vol d'oiseau × 1,35, pas un vrai itinéraire routier.
- Les repères de la liste de destinations sont relevés sur OpenStreetMap ; celui de PK12 est à confirmer sur place.
- Les tuiles de carte viennent d'OpenStreetMap, ce qui convient à un essai ; pour un vrai lancement, prendre un fournisseur de tuiles.
- Données hébergées à Paris : à déclarer à la CNDP avec le reste du traitement.

## Pour la version suivante

Ajouter le paiement WaafiPay, la vérification par SMS,
puis publier sur Google Play (application native ou web emballée).
Le cahier des charges d'Adeeg détaille le reste.
