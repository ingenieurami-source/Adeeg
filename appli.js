// Adeeg : le code commun aux deux applications, passager (passager/index.html) et chauffeur (chauffeur/index.html).
// Chaque page dit laquelle elle est avec window.ADEEG_ROLE, puis charge ce fichier.
document.body.insertAdjacentHTML('afterbegin', `<header class="top" id="top" hidden>
  <div class="brand"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="lc"><rect width="100" height="100" rx="23"/></clipPath></defs><g clip-path="url(#lc)"><rect width="100" height="50" fill="#6AB2E7"/><rect y="50" width="100" height="50" fill="#12AD2B"/></g><g transform="translate(17 17) scale(.66)"><path d="M16 90L50 14L84 90" fill="none" stroke="#fff" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/><path d="M30 72H70" stroke="#fff" stroke-width="12" stroke-linecap="round"/><polygon points="50.0,46.5 51.6,50.8 56.2,51.0 52.6,53.8 53.8,58.3 50.0,55.8 46.2,58.3 47.4,53.8 43.8,51.0 48.4,50.8" fill="#D7141A"/></g></svg>adeeg<small id="modeTag"></small></div>
  <button class="iconbtn" data-act="lang" id="langBtn" aria-label="Langue / Language">EN</button>
  <button class="iconbtn" data-act="menu" aria-label="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</header>
<div class="banners" id="banners"></div>
<div id="map" role="application" aria-label="Carte"></div>

<section class="sheet" id="sheet" hidden><button class="grab" id="grab" data-act="sheet-toggle"><i></i><span><b id="mini"></b><small id="miniAct"></small></span></button><button class="msearch" id="msearch" data-act="open-search" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><span id="msText"></span></button><div class="body" id="sheetBody" aria-live="polite"></div></section>

<div class="screen" id="screen" hidden></div>

<div class="toast" id="toast" role="status"></div>`);
{
const ROLE = window.ADEEG_ROLE === 'driver' ? 'driver' : 'passenger', DRV = ROLE === 'driver';
const APP = DRV ? 'Adeeg Chauffeur' : 'Adeeg', APPICON = DRV ? '../icone-chauffeur-192.png' : '../icon-192.png';
// ---------- Réglages ----------
const CFG = {
  url: 'https://nmqruewpjowcllhyvtai.supabase.co',
  key: 'sb_publishable_FK7p0nZcuD0poYUSVqm_pA_M6fFVA_-'
};
const CENTER = [11.5890, 43.1450];
// Lieux de lieux.js + ceux ajoutés depuis l'espace administrateur
const PLACES = window.LIEUX.slice();

// Bajaaj en attente : le pilote commence avec les taxis. Pour les remettre, passer à true ici
// ET dans la fonction app.bajaaj_on() du serveur (supabase/schema.sql).
const BAJAAJ_ON = false;
// Les bajaaj ne circulent qu'à Balbala. Même contour que app.in_balbala sur le serveur.
const BALBALA = [[11.5800, 43.0600], [11.5800, 43.0920], [11.5775, 43.1025], [11.5757, 43.1145], [11.5698, 43.1222], [11.5686, 43.1270], [11.5665, 43.1291], [11.5610, 43.1338], [11.5543, 43.1402], [11.5488, 43.1411], [11.5442, 43.1389], [11.5398, 43.1326], [11.5345, 43.1250], [11.5220, 43.1200], [11.5220, 43.0600]];
function inBalbala(p) {
  if (!p) return false;
  let inside = false;
  for (let i = 0, j = BALBALA.length - 1; i < BALBALA.length; j = i++) {
    const [yi, xi] = BALBALA[i], [yj, xj] = BALBALA[j];
    if ((yi > p.lat) !== (yj > p.lat) && p.lng < (xj - xi) * (p.lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ---------- Textes FR / EN ----------
const T = {
  fr: {
    tagline: 'Taxi dans tout Djibouti, bajaaj à Balbala, au juste prix.', pilot: 'Version pilote',
    pilotNote: 'Version pilote : le paiement se fait en espèces au chauffeur. Le paiement Waafi arrivera ensuite.',
    back: '← Retour', regP: 'Créer mon compte', regD: 'Inscription chauffeur',
    name: 'Nom et prénom', phone: 'Numéro de téléphone', phonePh: '77 12 34 56', vehicle: 'Votre véhicule',
    taxi: 'Taxi', bajaaj: 'Bajaaj', plate: 'Plaque d’immatriculation', platePh: 'ex. 12345 A', model: 'Modèle et couleur (facultatif)', modelPh: 'ex. Toyota Corolla blanche',
    consent: 'J’accepte qu’Adeeg utilise mon nom, mon numéro et ma position uniquement pour organiser les courses. Mon numéro n’est montré qu’au chauffeur ou au passager de ma course.',
    continue: 'Continuer', saving: 'Enregistrement…',
    where: 'Où allez-vous ?', from: 'Départ', to: 'Arrivée', myPos: 'Ma position', chosenPos: 'Point choisi sur la carte',
    change: 'Modifier', searchPh: 'Rechercher un quartier', searchFrom: 'Rechercher le quartier de départ', searchTo: 'Rechercher le quartier d’arrivée', whereFrom: 'D’où partez-vous ?', gpsHere: 'Ma position actuelle', keepPk: 'Garder ce départ', choose: 'Choisir', noPk: 'À indiquer', tapHint: 'Quartier absent de la liste ? Choisissez l’endroit sur la carte.',
    onMap: 'Sur la carte', destPh: 'Quartier ou point sur la carte', setDest: 'Touchez votre arrivée : un quartier (point bleu) ou l’endroit exact.', nextDest: 'Départ noté. Touchez maintenant votre arrivée, ou recherchez le quartier.',
    allPlaces: 'Tous les quartiers ({n})', fewer: 'Liste courte', didYou: 'Vouliez-vous dire :', fold: 'Replier le panneau', unfold: 'Déplier', backList: 'Retour à la liste', back1: 'Retour', driverMini: 'Mon tableau de bord',
    near: 'Près de {p}', pinned: 'Point sur la carte', noPlace: 'Ce nom n’est pas dans la liste.',
    locating: 'Recherche de votre position…', noGps: 'Position introuvable. Choisissez votre quartier de départ.',
    outside: 'Votre position semble hors de Djibouti. Choisissez votre quartier de départ.',
    setPickup: 'Touchez votre départ : un quartier (point bleu) ou l’endroit exact.', setMyPos: 'Touchez la carte là où se trouve votre véhicule.', cancelShort: 'Annuler',
    pickupSet: 'Départ mis à jour', useGps: 'Utiliser mon GPS',
    online: '{n} en ligne · ~{m} min', onlineNo: '{n} en ligne', noneOnline: 'Aucun en ligne pour l’instant',
    bajZone: 'Seulement à l’intérieur de Balbala', bajDriver: 'Les bajaaj circulent uniquement à Balbala : Adeeg ne vous propose que des courses à l’intérieur de Balbala.', bajOut: 'Vous êtes hors de Balbala. Revenez dans la zone verte pour recevoir des courses.', e_BAJAAJ_ZONE: 'Les bajaaj circulent uniquement à Balbala. Choisissez un taxi.',
    notePh: 'Repère pour le chauffeur (facultatif)', cash: 'Paiement en espèces au chauffeur',
    order: 'Commander · {p}', ordering: 'Envoi…',
    searching: 'Recherche du chauffeur le plus proche…', offeredTo: 'Course proposée à un chauffeur · {s} s',
    searchingSub: 'Chaque chauffeur a 40 secondes pour accepter.', cancelRide: 'Annuler la course', confirmCancel: 'Oui, annuler', keep: 'Non, garder',
    coming: '{n} arrive', eta: 'Arrive dans ~{m} min', etaNow: 'Tout près', waCall: 'Appeler sur WhatsApp', waHint: 'WhatsApp s’ouvre sur la conversation : touchez l’icône du téléphone en haut.', telCall: 'Appel normal', phoneWa: 'Mettez votre numéro WhatsApp : les appels passent par WhatsApp.',
    arrivedP: 'Votre chauffeur est là !', arrivedSub: 'Repérez la plaque ci-dessous.',
    inProgress: 'Course en cours', toDest: 'Vers {d}', payReminder: 'À payer en espèces : {p}', endP: 'Course terminée', endPAsk: 'Êtes-vous bien arrivé ?', endPSub: 'Payez {p} en espèces au chauffeur avant de terminer.', endPNo: 'Pas encore', endPYes: 'Oui, terminer', endedByP: 'Le passager a terminé la course.',
    doneP: 'Vous êtes arrivé !', payCash: 'Payez {p} en espèces au chauffeur.', rate: 'Comment s’est passée la course ?', skip: 'Passer',
    thanks: 'Merci pour votre note !',
    noDriver: 'Aucun chauffeur disponible', noDriverSub: 'Personne n’a pu accepter pour l’instant. Réessayez dans un moment.', retry: 'Réessayer', ok: 'OK',
    cancelled: 'Course annulée', cancelledAdmin: 'Course annulée par Adeeg.', driverLeft: 'Le chauffeur s’est désisté. Nous cherchons le suivant.',
    found: 'Chauffeur trouvé !',
    history: 'Mes courses', noHistory: 'Aucune course pour l’instant.', st_completed: 'Terminée', st_cancelled: 'Annulée', st_no_driver: 'Sans chauffeur',
    menuProfile: 'Mon compte', menuLang: 'English', menuHelp: 'Comment ça marche', menuCode: 'Code du compte', close: 'Fermer',
    help: 'Le passager choisit sa destination et voit le prix avant de commander. Le prix se calcule depuis sa position. La course est proposée au chauffeur libre le plus proche, qui a 40 secondes pour accepter ; sinon elle passe au suivant. Les bajaaj circulent uniquement à Balbala : ailleurs, l’app propose un taxi. Pendant ce pilote, le passager paie en espèces et le chauffeur garde tout le prix de la course.',
    feeTitle: 'Combien paie le chauffeur ?', instTitle: 'Téléchargez {a}', instSubP: 'Commandez un taxi à Djibouti et voyez le prix avant la course. L’application est gratuite.', instSubD: 'Recevez des courses près de vous et gardez tout le prix. L’application est gratuite à télécharger.',
    otherD: 'Vous êtes chauffeur de taxi ?', otherDGo: 'Ouvrir Adeeg Chauffeur', otherP: 'Vous cherchez un taxi ?', otherPGo: 'Ouvrir Adeeg pour les passagers', instBtn: 'Télécharger l’application', instReady: 'Installer maintenant', instWait: 'Préparation du téléchargement…', instWaitSub: 'Restez sur cette page, moins d’une minute.', instSkip: 'Continuer sans télécharger',
    instGoing: 'Installation en cours…', instGoingSub: 'L’icône {a} va apparaître sur l’écran de votre téléphone.', instDone: '{a} est installée', instDoneSub: 'Vous la trouverez sur l’écran de votre téléphone, avec vos autres applications.', instNext: 'Continuer l’inscription',
    instHow: 'Installez {a} en 3 gestes', instA1: 'Touchez le menu ⋮ de votre navigateur, en haut ou en bas de l’écran.', instA2: 'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».', instA3: 'Confirmez avec « Installer ».', instChrome: 'Ouvrir dans Chrome',
    instI1: 'Touchez le bouton Partager : un carré avec une flèche vers le haut.', instI2: 'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».', instI3: 'Fermez cette page et ouvrez {a} avec sa nouvelle icône pour vous inscrire.', instHave: 'Si {a} est déjà sur votre téléphone, ouvrez-la avec son icône.', instMenu: 'Télécharger l’application',
    feeNow: 'L’abonnement est de 200 FDJ par jour pour un taxi, 100 FDJ pour un bajaaj.', feeFree: 'C’est gratuit pour tous jusqu’au {d}. Ensuite, l’abonnement est de 200 FDJ par jour pour un taxi, 100 FDJ pour un bajaaj.', feeFreeAuto: 'C’est gratuit pour tous au moins jusqu’au {d}. Ensuite, l’abonnement est de 200 FDJ par jour pour un taxi, 100 FDJ pour un bajaaj.', feeRule: 'Aucune commission sur vos courses. {f} Payez chaque jour par Waafi{n}, entre 20 h et 22 h. Adeeg valide entre 22 h et 23 h. Sans paiement, l’application est bloquée à partir de 23 h, jusqu’au prochain paiement.',
    pending: 'Compte en attente de validation', pendingSub: 'L’équipe Adeeg doit vérifier votre véhicule avant votre première course. Donnez-lui ce code :',
    suspended: 'Compte suspendu', suspendedSub: 'Contactez l’équipe Adeeg.', removed: 'Compte chauffeur retiré', removedSub: 'Vous ne recevez plus de courses. Pour toute question, contactez l’équipe Adeeg.',
    isOnline: 'En ligne', isOffline: 'Hors ligne', goOnline: 'Passer en ligne', goOffline: 'Passer hors ligne',
    keepOpen: 'Gardez Adeeg ouvert à l’écran pour recevoir les courses.',
    stayTitle: 'Laissez cette page à l’écran', stay: 'Si vous ouvrez une autre application ou éteignez l’écran, vous passez hors ligne et ne recevez plus de courses.',
    ringTitle: 'Votre téléphone sonnera à chaque course', ring: 'Vous pouvez éteindre l’écran ou ouvrir une autre application. Ouvrez Adeeg au moins une fois par heure pour rester en ligne.', ringTest: 'Essayer la sonnerie', ringSent: 'Maintenant, éteignez l’écran : ça sonnera de nouveau dans 10 secondes', ringVol: 'Montez le volume du téléphone pendant qu’elle sonne.', ringTouch: 'Appuyez sur ce bouton pour que la sonnerie marche écran éteint.', msTitle: 'Adeeg : vous êtes en ligne', msText: 'Votre téléphone sonnera à chaque course', msRing: 'Nouvelle course !', ringFail: 'La sonnerie n’est pas prête. Passez hors ligne, puis en ligne.',
    ringAsk: 'Pour recevoir des courses même écran éteint, autorisez les notifications.', ringOn: 'Activer la sonnerie', ringErr: 'La sonnerie n’a pas pu être activée. Réessayez, ou envoyez une capture de ce message : {e}',
    ringDenied: 'Les notifications sont bloquées. Dans Chrome, touchez le symbole à gauche de l’adresse, puis Autorisations, Notifications, Autoriser.', ringIos: 'Sur iPhone : touchez Partager, puis « Sur l’écran d’accueil ». Ouvrez ensuite Adeeg depuis cette icône pour que votre téléphone sonne.',
    awayTitle: 'Vous étiez hors ligne pendant {n} min', awayBack: 'Adeeg n’était plus à l’écran. Vous êtes de nouveau en ligne.',
    closedTitle: 'Vous êtes hors ligne', closed: 'Adeeg a été fermé il y a {n} min. Appuyez sur « Passer en ligne » pour recevoir des courses.', needPos: 'Votre position est nécessaire pour recevoir des courses.',
    today: 'Aujourd’hui', rides: 'courses', earned: 'encaissé', sub: 'abonnement', free: 'Gratuit', paid: 'Payé', unpaid: 'Non payé', freeUntilAuto: 'Gratuit au moins jusqu’au {d}. Ensuite : {p} par jour, à payer par Waafi chaque jour entre 20 h et 22 h.', freeUntil: 'Gratuit jusqu’au {d}. Ensuite : {p} par jour, à payer par Waafi chaque jour entre 20 h et 22 h.', paidUntil: 'Abonnement payé jusqu’au {d}.',
    payTitle: 'À payer ce soir : {p}', payTo: ' au {n}', paySub: 'Payez par Waafi{n}, entre 20 h et 22 h. Validation entre 22 h et 23 h. Sans paiement, l’application est bloquée à partir de 23 h, jusqu’à votre prochain paiement.', unpaidTitle: 'Abonnement non validé', unpaidSub: 'L’application est bloquée jusqu’à votre prochain paiement. Payez {p} par Waafi{n}, entre 20 h et 22 h. Validation entre 22 h et 23 h. Vous avez déjà payé ? Contactez l’équipe Adeeg.', waitTitle: 'Validation en cours', waitSub: 'Adeeg valide les paiements entre 22 h et 23 h. Si vous avez payé, vous n’avez rien à faire. Sans paiement, l’application est bloquée à partir de 23 h, jusqu’à votre prochain paiement.',
    newRide: 'Nouvelle course !', paxAt: 'Passager à {k} km', trip: 'Trajet {k} km · espèces', accept: 'Accepter', decline: 'Refuser',
    tooLate: 'Trop tard : la course est partie vers un autre chauffeur.',
    goPick: 'Allez chercher {n}', route: 'Itinéraire', arrivedBtn: 'Je suis arrivé', waiting: '{n} vous attend', startBtn: 'Démarrer la course',
    driving: 'En route vers {d}', endBtn: 'Terminer · {p}', cantCome: 'Je ne peux pas venir', confirmLeave: 'Oui, me désister',
    collect: 'Encaissez {p} en espèces', collectSub: 'Vous gardez tout le prix de la course.',
    destUnknown: 'la destination', pickupNote: 'Repère : {n}',
    net: 'Connexion perdue. Nouvelle tentative…', loadFail: 'Impossible de joindre Adeeg. Vérifiez votre connexion.',
    e_BAD_NAME: 'Indiquez votre nom (2 caractères au moins).', e_BAD_PHONE: 'Numéro invalide : 8 chiffres commençant par 77.',
    e_BAD_PLATE: 'Indiquez la plaque du véhicule.', e_BAD_VEHICLE: 'Choisissez taxi ou bajaaj.', e_CONSENT: 'Cochez la case pour continuer.',
    e_OUT_OF_AREA: 'Le départ et l’arrivée doivent être à Djibouti.', e_TOO_CLOSE: 'La destination est trop proche.', e_TOO_FAR: 'La destination est trop loin pour ce pilote.',
    e_ACTIVE_RIDE: 'Vous avez déjà une course en cours.', e_RATE_LIMIT: 'Trop de demandes. Patientez quelques minutes.', e_NOPOS: 'Indiquez d’abord votre position.',
    e_generic: 'Un problème est survenu. Réessayez.'
  },
  en: {
    tagline: 'Taxis across Djibouti, bajaaj in Balbala, at a fair price.', pilot: 'Pilot version',
    pilotNote: 'Pilot version: pay the driver in cash. Waafi payment comes next.',
    back: '← Back', regP: 'Create my account', regD: 'Driver sign-up',
    name: 'Full name', phone: 'Phone number', phonePh: '77 12 34 56', vehicle: 'Your vehicle',
    taxi: 'Taxi', bajaaj: 'Bajaaj', plate: 'Licence plate', platePh: 'e.g. 12345 A', model: 'Model and colour (optional)', modelPh: 'e.g. white Toyota Corolla',
    consent: 'I agree that Adeeg uses my name, number and location only to arrange rides. My number is shown only to the driver or passenger of my ride.',
    continue: 'Continue', saving: 'Saving…',
    where: 'Where to?', from: 'Pickup', to: 'Drop-off', myPos: 'My location', chosenPos: 'Point picked on the map',
    change: 'Change', searchPh: 'Search a neighbourhood', searchFrom: 'Search pickup neighbourhood', searchTo: 'Search destination', whereFrom: 'Where from?', gpsHere: 'My current location', keepPk: 'Keep this pickup', choose: 'Choose', noPk: 'Not set', tapHint: 'Not in the list? Pick the spot on the map.',
    onMap: 'On the map', destPh: 'Neighbourhood or point on the map', setDest: 'Tap your destination: a neighbourhood (blue dot) or the exact spot.', nextDest: 'Pickup saved. Now tap your destination, or search for it.',
    allPlaces: 'All neighbourhoods ({n})', fewer: 'Short list', didYou: 'Did you mean:', fold: 'Fold the panel', unfold: 'Open', backList: 'Back to the list', back1: 'Back', driverMini: 'My dashboard',
    near: 'Near {p}', pinned: 'Point on the map', noPlace: 'This name is not in the list.',
    locating: 'Finding your location…', noGps: 'Location not found. Choose your pickup neighbourhood.',
    outside: 'Your location seems outside Djibouti. Choose your pickup neighbourhood.',
    setPickup: 'Tap your pickup: a neighbourhood (blue dot) or the exact spot.', setMyPos: 'Tap the map where your vehicle is.', cancelShort: 'Cancel',
    pickupSet: 'Pickup updated', useGps: 'Use my GPS',
    online: '{n} online · ~{m} min', onlineNo: '{n} online', noneOnline: 'None online right now',
    bajZone: 'Only within Balbala', bajDriver: 'Bajaaj may only drive in Balbala: Adeeg only offers you rides within Balbala.', bajOut: 'You are outside Balbala. Go back to the green area to receive rides.', e_BAJAAJ_ZONE: 'Bajaaj may only drive in Balbala. Choose a taxi.',
    notePh: 'Landmark for the driver (optional)', cash: 'Pay the driver in cash',
    order: 'Order · {p}', ordering: 'Sending…',
    searching: 'Finding the nearest driver…', offeredTo: 'Ride offered to a driver · {s} s',
    searchingSub: 'Each driver has 40 seconds to accept.', cancelRide: 'Cancel ride', confirmCancel: 'Yes, cancel', keep: 'No, keep it',
    coming: '{n} is on the way', eta: 'Arriving in ~{m} min', etaNow: 'Very close', waCall: 'Call on WhatsApp', waHint: 'WhatsApp opens the chat: tap the phone icon at the top.', telCall: 'Regular call', phoneWa: 'Use your WhatsApp number: calls go through WhatsApp.',
    arrivedP: 'Your driver is here!', arrivedSub: 'Look for the plate below.',
    inProgress: 'Ride in progress', toDest: 'To {d}', payReminder: 'Pay in cash: {p}', endP: 'Ride finished', endPAsk: 'Have you arrived?', endPSub: 'Pay the driver {p} in cash before finishing.', endPNo: 'Not yet', endPYes: 'Yes, finish', endedByP: 'The passenger finished the ride.',
    doneP: 'You have arrived!', payCash: 'Pay the driver {p} in cash.', rate: 'How was your ride?', skip: 'Skip',
    thanks: 'Thanks for rating!',
    noDriver: 'No driver available', noDriverSub: 'Nobody could accept right now. Try again in a moment.', retry: 'Try again', ok: 'OK',
    cancelled: 'Ride cancelled', cancelledAdmin: 'Ride cancelled by Adeeg.', driverLeft: 'The driver dropped out. Finding the next one.',
    found: 'Driver found!',
    history: 'My rides', noHistory: 'No rides yet.', st_completed: 'Completed', st_cancelled: 'Cancelled', st_no_driver: 'No driver',
    menuProfile: 'My account', menuLang: 'Français', menuHelp: 'How it works', menuCode: 'Account code', close: 'Close',
    help: 'The passenger picks a destination and sees the price before ordering. The price is measured from the passenger’s location. The ride goes to the nearest free driver, who has 40 seconds to accept; otherwise it moves to the next one. Bajaaj may only drive in Balbala: elsewhere the app offers a taxi. During this pilot the passenger pays in cash and the driver keeps the full fare.',
    feeTitle: 'What does the driver pay?', instTitle: 'Download {a}', instSubP: 'Order a taxi in Djibouti and see the price before the ride. The app is free.', instSubD: 'Receive rides near you and keep the full fare. The app is free to download.',
    otherD: 'Are you a taxi driver?', otherDGo: 'Open Adeeg Chauffeur', otherP: 'Looking for a taxi?', otherPGo: 'Open Adeeg for passengers', instBtn: 'Download the app', instReady: 'Install now', instWait: 'Preparing the download…', instWaitSub: 'Stay on this page, less than a minute.', instSkip: 'Continue without downloading',
    instGoing: 'Installing…', instGoingSub: 'The {a} icon will appear on your phone’s screen.', instDone: '{a} is installed', instDoneSub: 'You will find it on your phone, with your other apps.', instNext: 'Continue signing up',
    instHow: 'Install {a} in 3 steps', instA1: 'Tap your browser’s ⋮ menu, at the top or bottom of the screen.', instA2: 'Choose “Install app” or “Add to Home screen”.', instA3: 'Confirm with “Install”.', instChrome: 'Open in Chrome',
    instI1: 'Tap the Share button: a square with an arrow pointing up.', instI2: 'Choose “Add to Home Screen”, then “Add”.', instI3: 'Close this page and open {a} with its new icon to sign up.', instHave: 'If {a} is already on your phone, open it with its icon.', instMenu: 'Download the app',
    feeNow: 'The subscription is 200 FDJ a day for a taxi, 100 FDJ for a bajaaj.', feeFree: 'It is free for all drivers until {d}. After that, the subscription is 200 FDJ a day for a taxi, 100 FDJ for a bajaaj.', feeFreeAuto: 'It is free for all drivers until at least {d}. After that, the subscription is 200 FDJ a day for a taxi, 100 FDJ for a bajaaj.', feeRule: 'No commission on your rides. {f} Pay every day with Waafi{n}, between 8 pm and 10 pm. Adeeg validates it between 10 pm and 11 pm. Without payment, the app is blocked from 11 pm until the next payment.',
    pending: 'Account awaiting approval', pendingSub: 'The Adeeg team must check your vehicle before your first ride. Give them this code:',
    suspended: 'Account suspended', suspendedSub: 'Please contact the Adeeg team.', removed: 'Driver account removed', removedSub: 'You no longer receive rides. For any question, contact the Adeeg team.',
    isOnline: 'Online', isOffline: 'Offline', goOnline: 'Go online', goOffline: 'Go offline',
    keepOpen: 'Keep Adeeg open on screen to receive rides.',
    stayTitle: 'Keep this page on screen', stay: 'If you open another app or turn the screen off, you go offline and stop receiving rides.',
    ringTitle: 'Your phone will ring for every ride', ring: 'You can turn the screen off or open another app. Open Adeeg at least once an hour to stay online.', ringTest: 'Try the ringtone', ringSent: 'Now turn the screen off: it will ring again in 10 seconds', ringVol: 'Turn the volume up while it rings.', ringTouch: 'Tap this button so it can ring with the screen off.', msTitle: 'Adeeg: you are online', msText: 'Your phone will ring for every ride', msRing: 'New ride!', ringFail: 'The ringtone is not ready. Go offline, then online again.',
    ringAsk: 'To receive rides even with the screen off, allow notifications.', ringOn: 'Turn on the ringtone', ringErr: 'The ringtone could not be turned on. Try again, or send a screenshot of this message: {e}',
    ringDenied: 'Notifications are blocked. In Chrome, tap the symbol left of the address, then Permissions, Notifications, Allow.', ringIos: 'On iPhone: tap Share, then “Add to Home Screen”. Then open Adeeg from that icon so your phone can ring.',
    awayTitle: 'You were offline for {n} min', awayBack: 'Adeeg was no longer on screen. You are online again.',
    closedTitle: 'You are offline', closed: 'Adeeg was closed {n} min ago. Tap “Go online” to receive rides.', needPos: 'Your location is needed to receive rides.',
    today: 'Today', rides: 'rides', earned: 'earned', sub: 'subscription', free: 'Free', paid: 'Paid', unpaid: 'Not paid', freeUntilAuto: 'Free until at least {d}. Then {p} a day, to pay with Waafi every day between 8 pm and 10 pm.', freeUntil: 'Free until {d}. Then {p} a day, to pay with Waafi every day between 8 pm and 10 pm.', paidUntil: 'Subscription paid until {d}.',
    payTitle: 'To pay tonight: {p}', payTo: ' to {n}', paySub: 'Pay with Waafi{n}, between 8 pm and 10 pm. Validated between 10 pm and 11 pm. Without payment, the app is blocked from 11 pm until your next payment.', unpaidTitle: 'Subscription not validated', unpaidSub: 'The app is blocked until your next payment. Pay {p} with Waafi{n}, between 8 pm and 10 pm. Validated between 10 pm and 11 pm. Already paid? Contact the Adeeg team.', waitTitle: 'Validation in progress', waitSub: 'Adeeg validates payments between 10 pm and 11 pm. If you have paid, there is nothing more to do. Without payment, the app is blocked from 11 pm until your next payment.',
    newRide: 'New ride!', paxAt: 'Passenger {k} km away', trip: 'Trip {k} km · cash', accept: 'Accept', decline: 'Decline',
    tooLate: 'Too late: the ride went to another driver.',
    goPick: 'Pick up {n}', route: 'Directions', arrivedBtn: 'I’ve arrived', waiting: '{n} is waiting for you', startBtn: 'Start ride',
    driving: 'Heading to {d}', endBtn: 'Finish · {p}', cantCome: 'I can’t make it', confirmLeave: 'Yes, drop out',
    collect: 'Collect {p} in cash', collectSub: 'You keep the full fare.',
    destUnknown: 'the destination', pickupNote: 'Landmark: {n}',
    net: 'Connection lost. Retrying…', loadFail: 'Cannot reach Adeeg. Check your connection.',
    e_BAD_NAME: 'Enter your name (at least 2 characters).', e_BAD_PHONE: 'Invalid number: 8 digits starting with 77.',
    e_BAD_PLATE: 'Enter the vehicle’s plate.', e_BAD_VEHICLE: 'Choose taxi or bajaaj.', e_CONSENT: 'Tick the box to continue.',
    e_OUT_OF_AREA: 'Pickup and drop-off must be in Djibouti.', e_TOO_CLOSE: 'The destination is too close.', e_TOO_FAR: 'The destination is too far for this pilot.',
    e_ACTIVE_RIDE: 'You already have a ride in progress.', e_RATE_LIMIT: 'Too many requests. Wait a few minutes.', e_NOPOS: 'Set your location first.',
    e_generic: 'Something went wrong. Please try again.'
  }
};
if (!BAJAAJ_ON) {
  Object.assign(T.fr, {
    tagline: 'Votre taxi à Djibouti, au juste prix.',
    help: T.fr.help.replace(' Les bajaaj circulent uniquement à Balbala : ailleurs, l’app propose un taxi.', ''),
    feeNow: 'L’abonnement est de 200 FDJ par jour.', feeFree: 'C’est gratuit pour tous jusqu’au {d}. Ensuite, l’abonnement est de 200 FDJ par jour.', feeFreeAuto: 'C’est gratuit pour tous au moins jusqu’au {d}. Ensuite, l’abonnement est de 200 FDJ par jour.',
    e_BAJAAJ_OFF: 'Adeeg commence avec les taxis. Les bajaaj arriveront plus tard.'
  });
  Object.assign(T.en, {
    tagline: 'Your taxi in Djibouti, at a fair price.',
    help: T.en.help.replace(' Bajaaj may only drive in Balbala: elsewhere the app offers a taxi.', ''),
    feeNow: 'The subscription is 200 FDJ a day.', feeFree: 'It is free for all drivers until {d}. After that, the subscription is 200 FDJ a day.', feeFreeAuto: 'It is free for all drivers until at least {d}. After that, the subscription is 200 FDJ a day.',
    e_BAJAAJ_OFF: 'Adeeg starts with taxis. Bajaaj will come later.'
  });
}

// ---------- Outils ----------
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
let lang = store.get('adeeg.lang') || ((navigator.language || 'fr').toLowerCase().startsWith('en') ? 'en' : 'fr');
const t = (k, vars) => {
  let s = T[lang][k] ?? T.fr[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split('{' + a + '}').join(b);
  return s;
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fdj = n => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US').format(n || 0) + ' FDJ';
const djToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Djibouti', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
// Une journée d'abonnement va de 23 h à 23 h (app.sub_day côté serveur)
const djDay = plus => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Djibouti', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + plus));
const subOk = d => !!d.covered_until && djDay(3600e3) <= d.covered_until;
const payTo = () => { const n = S.me && S.me.driver && S.me.driver.pay_to; return n ? t('payTo', { n: n.replace(/(..)(?=.)/g, '$1\u00a0') }) : ''; }; // numéro Waafi, connu seulement après l'inscription
// Mois gratuit : même dernier jour pour tous les chauffeurs, réglé par l'administrateur
const freeEnd = () => (S.me && S.me.driver && S.me.driver.free_until) || S.freeEnd;
const freeAuto = () => S.me && S.me.driver ? S.me.driver.free_auto : S.freeAuto; // la date avance d'un mois à chaque échéance
const feeRule = () => { const f = freeEnd(); return t('feeRule', { n: payTo(), f: f && djDay(3600e3) <= f ? t(freeAuto() ? 'feeFreeAuto' : 'feeFree', { d: dayName(f) }) : t('feeNow') }); };
async function loadInfo() {
  try { const i = await rpc('app_info'); S.freeEnd = i.free_end; S.freeAuto = !!i.free_auto; } catch (e) { return; }
  document.querySelectorAll('.fee-rule').forEach(el => { el.textContent = feeRule(); });
}
const dayName = d => new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
const num1 = n => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 1 }).format(n || 0);
const $ = id => document.getElementById(id);
const placeName = p => p[lang] || p.fr;
const inDj = p => p && p.lat >= 10.9 && p.lat <= 12.8 && p.lng >= 41.7 && p.lng <= 43.5;
function km(a, b) {
  const r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
// Même calcul que le serveur : distance depuis la position du passager × 1,35
const tripKm = (a, b) => Math.round(km(a, b) * 1.35 * 100) / 100;
// Même tarif que app.price sur le serveur, calé sur les prix réels : Héron-centre 500, Hodan-Peltier 1 800, PK12-Peltier 2 000
const round50 = x => Math.round(x / 50) * 50;
const taxiFare = k => k <= 3.8 ? 500 : k <= 11.9 ? 500 + 160 * (k - 3.8) : k <= 14.8 ? 1800 + 70 * (k - 11.9) : 2000 + 110 * (k - 14.8);
const price = (v, k) => v === 'taxi' ? round50(Math.round(taxiFare(k) * 100) / 100) : Math.max(200, round50(50 + 55 * k));
const etaMin = k => Math.max(1, Math.round(k / 18 * 60) + 1);
const telHref = p => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
// Le lien officiel qui lance l'appel tout seul (wa.me/call/…) n'est prévu que pour les numéros WhatsApp Business équipés.
// Pour un numéro ordinaire, on ouvre la conversation. Mettre true si essai-appel.html montre que l'appel direct marche.
const WA_DIRECT = false;
const waHref = p => 'https://wa.me/' + (WA_DIRECT ? 'call/' : '') + String(p || '').replace(/\D/g, '');
const mapsHref = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

const SVG = {
  taxi: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15.5v-3.2l1.8-.9 2.3-3.7A2 2 0 018.8 6.8h5.9a2 2 0 011.6.8l2.9 3.8 1.8.9v3.2z" fill="#fff"/><circle cx="7.5" cy="16.3" r="2.1" fill="#fff"/><circle cx="16.5" cy="16.3" r="2.1" fill="#fff"/></svg>',
  bajaaj: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15.5V9.2A3.2 3.2 0 017.2 6h8.3l3.5 5.2v4.3z" fill="#fff"/><path d="M8 9h5v3H8z" fill="#12a02b"/><circle cx="6.8" cy="16.6" r="2" fill="#fff"/><circle cx="17.2" cy="16.6" r="2" fill="#fff"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/></svg>',
  route: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-8-8 18-2-8z"/></svg>',
  star: on => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="${on ? '#f5a623' : 'none'}" stroke="#f5a623" stroke-width="1.6" stroke-linejoin="round"/></svg>`
};

// ---------- État ----------
const S = {
  token: null, me: null, mode: null,
  gps: 'pending', gpsPos: null, manualPos: null, tapMode: null, tapNext: false, centered: false, sheetMin: false, searching: false, stage: '', allPlaces: false,
  dest: null, vehicle: 'taxi', note: '', q: '', edit: 'dest', askedPickup: false, // edit : ce que la recherche et la carte remplissent (dest ou pickup)
  ride: null, rideId: store.get('adeeg.ride'), nearby: [], confirmCancel: false, ordering: false,
  wantOnline: false, online: false, away: null, awayUntil: 0, push: '', pushErr: '', sound: false, offer: null, offerDeadline: 0, offerTotal: 40, dride: null, today: null, due: 0, lastDone: null,
  net: true, orderErr: '', screen: null
};
// Chaque application a son propre compte, même si les deux sont sur le même téléphone
const TK = DRV ? 'adeeg.token.chauffeur' : 'adeeg.token.passager', OLD_TK = 'adeeg.token'; // OLD_TK : compte créé avant la séparation
function getToken() {
  let tk = store.get(TK);
  if (!tk || tk.length < 32) {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    tk = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    store.set(TK, tk);
  }
  return tk;
}

// ---------- Serveur ----------
async function rpc(fn, args = {}) {
  let res;
  try {
    res = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + CFG.key },
      body: JSON.stringify({ p_token: S.token, ...args })
    });
  } catch (e) { const er = new Error('NETWORK'); er.code = 'NETWORK'; throw er; }
  const txt = await res.text();
  let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
  if (!res.ok) { const er = new Error((data && data.message) || 'HTTP_' + res.status); er.code = er.message; throw er; }
  return data;
}
const errText = e => T[lang]['e_' + (e && e.code)] ? t('e_' + e.code) : (e && e.code === 'NETWORK' ? t('net') : t('e_generic'));

// ---------- Messages ----------
let toastTimer;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function banners() {
  const b = [];
  if (!S.net) b.push(`<div class="banner warn">${esc(t('net'))}</div>`);
  if (S.tapMode) b.push(`<div class="banner tap">${esc(t(S.tapMode === 'pickup' ? 'setPickup' : S.tapMode === 'dest' ? (S.tapNext ? 'nextDest' : 'setDest') : 'setMyPos'))}<button data-act="tap-cancel">${esc(t('cancelShort'))}</button></div>`);
  else if (S.mode && !myPos() && S.gps !== 'pending' && !rideLocksPickup()) b.push(`<div class="banner warn">${esc(t(S.gps === 'outside' ? 'outside' : 'noGps'))}</div>`);
  $('banners').innerHTML = b.join('');
}

// ---------- Position ----------
function myPos() { return S.manualPos || (S.gpsPos && inDj(S.gpsPos) ? S.gpsPos : null); }
function rideLocksPickup() { return S.mode === 'passenger' && S.ride && !['cancelled', 'no_driver'].includes(S.ride.status); }
function startGps() {
  if (!('geolocation' in navigator)) { S.gps = 'error'; return; }
  navigator.geolocation.watchPosition(p => {
    S.gpsPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy), at: Date.now() };
    S.gps = inDj(S.gpsPos) ? 'ok' : 'outside';
    render();
  }, err => { S.gps = err.code === 1 ? 'denied' : 'error'; render(); },
  { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}

// ---------- Carte ----------
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView(CENTER, 14);
L.control.attribution({ position: 'topright', prefix: false }).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
map.setMaxBounds([[10.6, 41.4], [13.0, 43.8]]);
const vehIcon = (v, big) => L.divIcon({ className: 'mk mk-veh' + (big ? ' big' : ''), html: `<div style="background:${v === 'taxi' ? '#1f6fb2' : '#12a02b'}">${SVG[v]}</div>`, iconSize: big ? [44, 44] : [34, 34], iconAnchor: big ? [22, 22] : [17, 17] });
const ICON = {
  me: L.divIcon({ className: 'mk mk-me', html: '<i></i>', iconSize: [22, 22], iconAnchor: [11, 11] }),
  pick: L.divIcon({ className: 'mk mk-pick', html: '<div>A</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
  dest: L.divIcon({ className: 'mk', html: '<svg viewBox="0 0 30 40" width="30" height="40"><path d="M15 39S2 22.5 2 14a13 13 0 0126 0c0 8.5-13 25-13 25z" fill="#d7141a" stroke="#fff" stroke-width="2.5"/><circle cx="15" cy="14" r="5" fill="#fff"/></svg>', iconSize: [30, 40], iconAnchor: [15, 39] })
};
const placeDots = L.layerGroup().addTo(map), placeNames = L.layerGroup().addTo(map);
const layer = L.layerGroup().addTo(map);
const choosing = () => S.mode === 'passenger' && !S.ride && (S.edit === 'pickup' || !S.dest || !!S.tapMode);
const placeRows = () => PLACES.map(p => ({ key: p.id, name: placeName(p), lat: p.lat, lng: p.lng, top: p.top, p }));
let placesKey = '';
// Points bleus et noms des quartiers pendant le choix du départ ou de l'arrivée ; redessinés seulement si la vue change
function drawPlaces() {
  const show = choosing(), me = myPos();
  const bas = $('sheet').hidden || window.innerWidth >= 760 ? 0 : $('sheet').offsetHeight;
  const haut = $('banners').firstChild ? Math.round($('banners').getBoundingClientRect().bottom) + 4 : 66; // pas de nom caché sous le bandeau
  const c = map.getCenter();
  const key = show ? [lang, haut, PLACES.length, map.getZoom(), c.lat.toFixed(5), c.lng.toFixed(5), bas, map.getSize().x, me ? me.lat.toFixed(4) + me.lng.toFixed(4) : '', PLACES.map(p => p.lat + p.fr).join()].join('|') : '';
  if (key === placesKey) return;
  placesKey = key; placeDots.clearLayers(); placeNames.clearLayers();
  if (!show) return;
  const rows = placeRows(), size = map.getSize();
  rows.forEach(p => { const q = map.latLngToContainerPoint([p.lat, p.lng]); if (q.x > -20 && q.y > -20 && q.x < size.x + 20 && q.y < size.y + 20) L.circleMarker([p.lat, p.lng], { interactive: false, radius: 7, color: '#fff', weight: 2, fillColor: '#1f6fb2', fillOpacity: 1 }).addTo(placeDots); });
  window.nomsSurCarte(map, placeNames, rows, { haut, bas, eviter: me ? [me] : [] });
}
map.on('moveend zoomend', drawPlaces);
let fitKey = '';
function sheetPad() { const h = $('sheet').hidden ? 0 : $('sheet').offsetHeight; return window.innerWidth >= 760 ? { tl: [440, 90], br: [40, 40] } : { tl: [30, 90], br: [30, h + 20] }; }
// Centre un point dans la partie de la carte que le panneau du bas ne cache pas
function centerOn(ll, z) {
  map.setView(ll, z, { animate: false });
  const h = $('sheet').hidden || window.innerWidth >= 760 ? 0 : $('sheet').offsetHeight;
  if (h) map.panBy([0, (h - 64) / 2], { animate: false });
}
// Une fois le panneau affiché, montre la position de la personne au bon endroit
function centerMe() {
  if (S.centered || S.gps !== 'ok' || S.manualPos || fitKey) return;
  S.centered = true; centerOn([S.gpsPos.lat, S.gpsPos.lng], 15);
}
function fit(points, key) {
  if (key === fitKey || !points.length) return;
  fitKey = key;
  const p = sheetPad();
  if (points.length === 1) centerOn(points[0], Math.max(map.getZoom(), 15));
  else map.fitBounds(L.latLngBounds(points), { paddingTopLeft: p.tl, paddingBottomRight: p.br, maxZoom: 16 });
}
function drawMap() {
  layer.clearLayers();
  drawPlaces();
  const add = (ll, icon) => L.marker(ll, { icon, keyboard: false, interactive: false }).addTo(layer);
  const line = (a, b, color) => L.polyline([a, b], { color, weight: 4, dashArray: '8 8', opacity: .85, interactive: false }).addTo(layer);
  const me = myPos();
  const isBaj = S.mode === 'driver' ? !!(S.me && S.me.driver && S.me.driver.vehicle === 'bajaaj') : S.mode === 'passenger' && !!S.dest && S.vehicle === 'bajaaj';
  if (isBaj) L.polygon(BALBALA, { color: '#12a02b', weight: 2, fillColor: '#12a02b', fillOpacity: .08, interactive: false }).addTo(layer);
  if (S.mode === 'passenger') {
    const r = rideLocksPickup() ? S.ride : null;
    if (r) {
      const pk = [r.pickup.lat, r.pickup.lng], ds = [r.dest.lat, r.dest.lng];
      add(pk, ICON.pick); add(ds, ICON.dest);
      const d = r.driver;
      if (d && d.lat != null && ['accepted', 'arrived'].includes(r.status)) {
        const dl = [d.lat, d.lng]; line(dl, pk, '#1f6fb2'); add(dl, vehIcon(r.vehicle, true));
        fit([dl, pk], 'pr:' + r.id + ':' + r.status);
      } else if (d && d.lat != null && r.status === 'in_progress') {
        line(pk, ds, '#d7141a'); add([d.lat, d.lng], vehIcon(r.vehicle, true));
        fit([pk, ds], 'pr:' + r.id + ':' + r.status);
      } else { line(pk, ds, '#d7141a'); fit([pk, ds], 'pr:' + r.id + ':' + r.status); }
      return;
    }
    const shown = S.dest ? S.nearby.filter(n => n.v === S.vehicle) : S.nearby;
    shown.filter(n => !n.old).forEach(n => add([n.lat, n.lng], vehIcon(n.v)));
    if (me) add([me.lat, me.lng], me.manual ? ICON.pick : ICON.me);
    if (S.dest) {
      add([S.dest.lat, S.dest.lng], ICON.dest);
      if (me) { line([me.lat, me.lng], [S.dest.lat, S.dest.lng], '#d7141a'); fit([[me.lat, me.lng], [S.dest.lat, S.dest.lng]], 'pq:' + S.dest.lat + ',' + S.dest.lng); }
    }
  } else if (S.mode === 'driver') {
    const v = (S.me && S.me.driver && S.me.driver.vehicle) || 'taxi';
    if (me) add([me.lat, me.lng], vehIcon(v, true));
    const r = S.offer || S.dride;
    if (r) {
      const pk = [r.pickup.lat, r.pickup.lng], ds = [r.dest.lat, r.dest.lng];
      if (r.status !== 'in_progress') { add(pk, ICON.pick); if (me) line([me.lat, me.lng], pk, '#1f6fb2'); }
      add(ds, ICON.dest);
      if (r.status === 'in_progress') { line(pk, ds, '#d7141a'); fit(me ? [[me.lat, me.lng], ds] : [pk, ds], 'dr:' + r.id + ':' + r.status); }
      else fit(me ? [[me.lat, me.lng], pk, ds] : [pk, ds], 'dr:' + r.id + ':' + r.status);
    } else if (me) fit([[me.lat, me.lng]], 'didle');
  }
}
// Départ choisi (quartier de la liste, point bleu ou endroit touché) : on passe à l'arrivée si elle manque
function setPickup(ll, label, onMap) {
  S.manualPos = { lat: ll.lat, lng: ll.lng, manual: true, label: label || '' };
  S.edit = 'dest'; S.tapMode = null; S.tapNext = false; S.q = ''; S.searching = false; S.orderErr = ''; lastKey = ''; fitKey = '';
  if (!S.dest && onMap) { S.tapMode = 'dest'; S.tapNext = true; } else if (S.dest) toast(t('pickupSet'));
  render(); if (!S.dest) centerOn([ll.lat, ll.lng], Math.min(map.getZoom(), 15)); tick();
}
function setDest(ll, label) {
  S.dest = { lat: ll.lat, lng: ll.lng, label }; S.tapMode = null; S.tapNext = false; S.q = ''; S.searching = false; S.orderErr = ''; lastKey = '';
  S.edit = !myPos() && S.gps !== 'pending' ? 'pickup' : 'dest'; // sans position, on demande le départ
  render();
}
map.on('click', e => {
  const at = { lat: e.latlng.lat, lng: e.latlng.lng };
  if (S.mode === 'passenger' && !S.ride) {
    if (!choosing()) return; // un appui sur la carte ne change pas une course déjà prête à commander
    const hit = window.lieuTouche(map, placeRows(), e.containerPoint, 20), ll = hit || at;
    if (!inDj(ll)) return;
    if (S.tapMode ? S.tapMode === 'pickup' : S.edit === 'pickup') setPickup(ll, hit && hit.name, true);
    else setDest(ll, hit ? hit.name : nearLabel(ll));
  } else if (S.mode === 'driver' && inDj(at) && (S.tapMode || !myPos())) {
    S.manualPos = { ...at, manual: true }; S.tapMode = null; toast(t('pickupSet')); render(); tick();
  }
});

// Dès qu'on déplace la carte, le panneau se replie pour la laisser voir (sauf pendant une offre de course)
map.on('dragstart', () => { if (S.mode && !S.offer && !S.sheetMin && !S.tapMode) { S.sheetMin = true; S.searching = false; sheetLook(); } });

// ---------- Vues du panneau du bas ----------
function sheetLook() {
  const sh = $('sheet'), min = !!(S.sheetMin || S.tapMode);
  sh.classList.toggle('min', min);
  sh.classList.toggle('full', S.searching && !min);
  const pk = S.tapMode ? S.tapMode === 'pickup' : S.edit === 'pickup';
  sh.classList.toggle('ms', min && choosing()); // panneau replié : la recherche reste à portée de main
  $('msText').textContent = t(pk ? 'searchFrom' : 'searchTo');
  const r = S.ride;
  let m = '';
  if (S.tapMode === 'mypos') m = pickupLabel();
  else if (choosing()) m = t(pk ? 'whereFrom' : 'where');
  else if (S.mode === 'driver') m = S.dride ? (S.dride.dest && S.dride.dest.label) || t('destUnknown') : t('driverMini');
  else if (r) { const h = $('sheetBody').querySelector('h2'); m = h ? h.textContent : ''; }
  else if (S.dest) { const p = myPos(); m = S.dest.label + (p ? ' · ' + fdj(price(S.vehicle, tripKm(p, S.dest))) : ''); }
  else m = t('where');
  $('mini').textContent = m;
  $('miniAct').textContent = S.tapMode ? (S.tapMode === 'mypos' ? t('back1') : t('backList')) : t('unfold');
  $('grab').setAttribute('aria-expanded', String(!min));
  $('grab').setAttribute('aria-label', min ? m + ' · ' + $('miniAct').textContent : t('fold'));
}
function foldSheet(on) {
  if (S.offer && on) return;
  S.sheetMin = on; S.searching = false;
  if (document.activeElement && $('sheet').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
  sheetLook(); fitKey = ''; drawMap();
}

// Appels entre passager et chauffeur : WhatsApp d'abord, appel normal en secours
const contactBox = (phone, short) => !phone ? '' : `<a class="pill wa" href="${esc(waHref(phone))}" target="_blank" rel="noopener">${SVG.phone}${esc(t('waCall'))}</a>
  ${WA_DIRECT ? '' : `<p class="hint">${esc(t('waHint'))}</p>`}<div class="row" style="margin:8px 0"><a class="pill" href="${esc(telHref(phone))}">${SVG.phone}${esc(t('telCall'))}${short ? '' : ' · ' + esc(phone.replace(/^\+253/, '').replace(/(..)(?=.)/g, '$1 '))}</a>`;
function pickupLabel() {
  const p = myPos();
  return p ? (p.manual ? p.label || nearLabel(p) : t('myPos') + (p.acc ? ` · ±${p.acc} m` : '')) : t(S.gps === 'pending' ? 'locating' : 'noPk');
}
function pickupLine(editable) {
  return `<div class="pt"><span class="dot"></span><div><small>${esc(t('from'))}</small><b id="pkLabel">${esc(pickupLabel())}</b></div>${editable ? `<button data-act="edit-pickup">${esc(t('change'))}</button>` : ''}</div>`;
}
function nearLabel(pt) {
  const near = PLACES.map(p => ({ p, d: km(pt, p) })).sort((a, b) => a.d - b.d)[0];
  return near && near.d < 1.2 ? t('near', { p: placeName(near.p) }) : t('pinned');
}
const spot = pt => pt.note ? pt.note + ' · ' + nearLabel(pt) : nearLabel(pt);
function chipsHtml() {
  const chip = p => `<button class="chip" data-act="place" data-id="${esc(p.id)}">${esc(placeName(p))}</button>`;
  const byName = (a, b) => placeName(a).localeCompare(placeName(b), 'fr', { numeric: true });
  const gps = S.edit === 'pickup' && S.gpsPos && inDj(S.gpsPos) ? `<button class="chip more" data-act="use-gps">${esc(t('gpsHere'))}</button>` : '';
  if (!S.q.trim()) {
    const list = S.allPlaces ? PLACES.slice().sort(byName) : PLACES.filter(p => p.top);
    return gps + list.map(chip).join('') + `<button class="chip more" data-act="all-places">${esc(S.allPlaces ? t('fewer') : t('allPlaces', { n: PLACES.length }))}</button>`;
  }
  const { list, close } = findPlaces(S.q);
  const map1 = `<button class="chip more" data-act="on-map">${esc(t('onMap'))}</button>`;
  if (list.length) return list.map(chip).join('');
  return `<p class="hint" style="width:100%">${esc(t('noPlace'))}${close.length ? ' ' + esc(t('didYou')) : ''}</p>` + close.map(chip).join('') + map1;
}
// Recherche tolérante : accents, espaces et orthographes courantes (Cheick / Cheikh, Barwako / Barwaqo, Hayableh / Hayabley, Q7…)
function fold(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\bq\s*(\d)/g, 'quartier $1').replace(/[^a-z0-9]+/g, '')
    .replace(/ou/g, 'u').replace(/ck|q|c(?!h)/g, 'k').replace(/ch/g, 'x').replace(/h/g, '').replace(/y/g, 'i').replace(/ei|ai/g, 'e')
    .replace(/dj/g, 'j').replace(/(.)\1+/g, '$1');
}
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const tmp = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return row[b.length];
}
function findPlaces(text) {
  const q = fold(text), words = text.trim().split(/\s+/).map(fold).filter(Boolean);
  if (!q) return { list: [], close: [] };
  const hits = PLACES.map(p => {
    const names = [p.fr, p.en, p.alt].filter(Boolean), f = names.map(fold), all = f.join('|');
    const words2 = names.join(' ').split(/[^\p{L}\p{N}]+/u).map(fold).filter(Boolean);
    let s = 0;
    if (f[0] === q) s = 5; else if (f[0].startsWith(q)) s = 4; else if (words2.some(w => w.startsWith(q))) s = 3;
    else if (words.every(w => words2.some(x => x.startsWith(w)))) s = 2; else if (all.includes(q)) s = 1;
    const d = q.length < 4 ? 9 : Math.min(distance(q, f[0]), ...words2.map(w => w.length < 4 ? 9 : distance(q, w)));
    return { p, s, d };
  });
  const by = (a, b) => b.s - a.s || placeName(a.p).localeCompare(placeName(b.p), 'fr', { numeric: true });
  return { list: hits.filter(h => h.s).sort(by).slice(0, 30).map(h => h.p),
    close: hits.filter(h => h.d <= (q.length > 6 ? 3 : 2)).sort((a, b) => a.d - b.d).slice(0, 5).map(h => h.p) };
}
async function loadPlaces() {
  const add = list => { PLACES.splice(0, PLACES.length, ...window.fusionLieux(list)); const c = $('chips'); if (c) c.innerHTML = chipsHtml(); };
  try { const list = await rpc('list_places'); store.set('adeeg.places', JSON.stringify(list)); add(list); if (S.push === 'on') enablePush(false); }
  catch (e) { try { add(JSON.parse(store.get('adeeg.places') || '[]')); } catch (e2) {} }
}
function avail(v) {
  const list = S.nearby.filter(n => n.v === v);
  if (list.length && list[0].old) return t('onlineNo', { n: list.length }); // position trop ancienne pour annoncer un délai
  return list.length ? t('online', { n: list.length, m: etaMin(list[0].km) }) : t('noneOnline');
}
function viewPassenger() {
  const r = S.ride;
  if (r) {
    const k = 'r:' + r.id + ':' + r.status + ':' + S.confirmCancel + ':' + lang;
    const cancelBtns = S.confirmCancel
      ? `<div class="row"><button class="cta grey" data-act="keep">${esc(t('keep'))}</button><button class="cta red" data-act="cancel-ride">${esc(t('confirmCancel'))}</button></div>`
      : `<button class="ghost red" data-act="ask-cancel">${esc(t('cancelRide'))}</button>`;
    const destName = r.dest.label || t('destUnknown');
    if (r.status === 'searching' || r.status === 'offered') {
      return { key: k, html: `<div class="center"><div class="spin"></div><h2>${esc(t('searching'))}</h2><p class="muted" id="liveSearch">${esc(t('searchingSub'))}</p></div>
        <div class="trip">${'<div class="pt"><span class="dot"></span><div><small>' + esc(t('from')) + '</small><b>' + esc(r.pickup.note || t('myPos')) + '</b></div></div>'}<div class="pt"><span class="dot b"></span><div><small>${esc(t('to'))}</small><b>${esc(destName)}</b></div><b>${esc(fdj(r.price))}</b></div></div>${cancelBtns}` };
    }
    if (['accepted', 'arrived', 'in_progress'].includes(r.status)) {
      const d = r.driver || {};
      const head = r.status === 'accepted' ? `<h2>${esc(t('coming', { n: (d.name || '').split(' ')[0] }))}</h2><p class="muted" id="liveEta"></p>`
        : r.status === 'arrived' ? `<h2>${esc(t('arrivedP'))}</h2><p class="muted">${esc(t('arrivedSub'))}</p>`
        : `<h2>${esc(t('inProgress'))}</h2><p class="muted">${esc(t('toDest', { d: destName }))}</p>`;
      const card = `<div class="drv"><div class="av">${esc((d.name || '?').charAt(0).toUpperCase())}</div><b>${esc(d.name || '')}</b><span class="plate">${esc(d.plate || '')}</span>
        <small class="muted">${esc(t(d.vehicle || r.vehicle))}${d.model ? ' · ' + esc(d.model) : ''}${d.rating ? ' · ★ ' + esc(num1(d.rating)) : ''}</small></div>`;
      const contact = d.phone ? contactBox(d.phone) + '</div>' : '';
      const pay = `<p class="meta" style="margin-top:12px">${esc(t('payReminder', { p: fdj(r.price) }))}</p>`;
      if (r.status === 'in_progress') { // le passager peut terminer lui-même si le chauffeur oublie
        const ask = S.confirmEnd === r.id;
        const end = ask ? `<div class="alert"><b>${esc(t('endPAsk'))}</b>${esc(t('endPSub', { p: fdj(r.price) }))}</div><div class="row"><button class="cta grey" data-act="end-no">${esc(t('endPNo'))}</button><button class="cta" data-act="end-yes">${esc(t('endPYes'))}</button></div>`
          : `${pay}<button class="cta" data-act="end-ask">${esc(t('endP'))}</button>`;
        return { key: k + ':' + (d.name || '') + ':' + ask, html: `${head}${card}${end}<div style="height:14px"></div>${contact}` };
      }
      return { key: k + ':' + (d.name || ''), html: `${head}${card}${contact}${pay}${cancelBtns}` };
    }
    if (r.status === 'completed') {
      return { key: k, html: `<div class="center"><h2>${esc(t('doneP'))}</h2><div class="big">${esc(fdj(r.price))}</div><p>${esc(t('payCash', { p: fdj(r.price) }))}</p>
        <p class="muted" style="margin-top:16px">${esc(t('rate'))}</p><div class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-act="rate" data-n="${n}" aria-label="${n}">${SVG.star(false)}</button>`).join('')}</div>
        <button class="ghost" data-act="rate" data-n="0">${esc(t('skip'))}</button></div>` };
    }
    if (r.status === 'no_driver') {
      return { key: k, html: `<h2>${esc(t('noDriver'))}</h2><p class="muted">${esc(t('noDriverSub'))}</p><button class="cta" data-act="retry">${esc(t('retry'))}</button><button class="ghost" data-act="clear-ride">${esc(t('ok'))}</button>` };
    }
    return { key: k, html: `<h2>${esc(t('cancelled'))}</h2>${r.cancelled_by === 'admin' ? `<p class="muted">${esc(t('cancelledAdmin'))}</p>` : ''}<button class="cta" data-act="clear-ride">${esc(t('ok'))}</button>` };
  }
  if (S.edit === 'pickup' || !S.dest) {
    const pk = S.edit === 'pickup', on = `<button data-act="on-map">${esc(t('onMap'))}</button>`;
    return { key: 'home:' + lang + ':' + S.edit + ':' + (S.dest ? S.dest.label : '') + ':' + (pk && !!myPos()), html: `<h2>${esc(t(pk ? 'whereFrom' : 'where'))}</h2><div class="trip">
        <div class="pt${pk ? ' on' : ''}"${pk ? '' : ' data-act="edit-pickup"'}><span class="dot"></span><div><small>${esc(t('from'))}</small><b id="pkLabel">${esc(pickupLabel())}</b></div>${pk ? on : `<button data-act="edit-pickup">${esc(t('change'))}</button>`}</div>
        <div class="pt${pk ? '' : ' on'}"${pk ? ' data-act="edit-dest"' : ''}><span class="dot b"></span><div><small>${esc(t('to'))}</small><b class="${S.dest ? '' : 'muted'}">${esc(S.dest ? S.dest.label : t('destPh'))}</b></div>${pk ? (S.dest ? '' : `<button data-act="edit-dest">${esc(t('choose'))}</button>`) : on}</div></div>
      <input class="search" type="search" data-field="q" placeholder="${esc(t(pk ? 'searchFrom' : 'searchTo'))}" value="${esc(S.q)}" aria-label="${esc(t(pk ? 'searchFrom' : 'searchTo'))}">
      <div class="chips" id="chips">${chipsHtml()}</div>${pk && myPos() ? `<button class="ghost tail" data-act="edit-dest">${esc(t('keepPk'))}</button>` : ''}<p class="hint tail" style="margin-top:12px">${esc(t('tapHint'))}</p>` };
  }
  const p = myPos();
  const k = p ? tripKm(p, S.dest) : null;
  // Bajaaj : départ et arrivée à Balbala seulement (le serveur vérifie aussi)
  const bajOk = BAJAAJ_ON && inBalbala(S.dest) && (!p || inBalbala(p));
  if (!bajOk && S.vehicle === 'bajaaj') S.vehicle = 'taxi';
  const opt = v => v === 'bajaaj' && !bajOk
    ? `<button class="opt" disabled><span class="vi bajaaj">${SVG.bajaaj}</span><b>${esc(t('bajaaj'))}</b><span class="pr">–</span><small>${esc(t('bajZone'))}</small></button>`
    : `<button class="opt${S.vehicle === v ? ' sel' : ''}" data-act="veh" data-v="${v}" aria-pressed="${S.vehicle === v}"><span class="vi ${v}">${SVG[v]}</span><b>${esc(t(v))}</b><span class="pr" id="pr-${v}">${k != null ? esc(fdj(price(v, k))) : '–'}</span><small id="av-${v}">${esc(avail(v))}</small></button>`;
  return { key: 'quote:' + lang + ':' + S.vehicle + ':' + S.dest.lat + ',' + S.dest.lng + ':' + !!p + ':' + bajOk + ':' + S.ordering + ':' + S.orderErr, html: `
    <div class="trip">${pickupLine(true)}<div class="pt"><span class="dot b"></span><div><small>${esc(t('to'))}</small><b>${esc(S.dest.label)}</b></div><button data-act="clear-dest">${esc(t('change'))}</button></div></div>
    <div class="opts">${opt('taxi')}${BAJAAJ_ON ? opt('bajaaj') : ''}</div>
    <p class="meta" id="kmMeta">${k != null ? esc(num1(k)) + ' km · ' : ''}${esc(t('cash'))}</p>
    <input class="note" data-field="note" maxlength="80" placeholder="${esc(t('notePh'))}" value="${esc(S.note)}" aria-label="${esc(t('notePh'))}">
    <button class="cta" data-act="order" id="orderBtn" ${!p || S.ordering ? 'disabled' : ''}>${esc(S.ordering ? t('ordering') : t('order', { p: k != null ? fdj(price(S.vehicle, k)) : '' }))}</button>
    <div class="err" id="orderErr">${esc(S.orderErr || '')}</div>` };
}
// Le téléphone sonnera-t-il hors de l'écran ? Sinon, dire au chauffeur quoi faire
function ringBox() {
  if (S.push === 'on' && !S.sound) return `<div class="alert"><b>${esc(t('ringOn'))}</b>${esc(t('ringTouch'))}<br><button data-act="ring-on">${esc(t('ringOn'))}</button></div>`;
  if (S.push === 'on') return `<div class="alert green"><b>${esc(t('ringTitle'))}</b>${esc(t('ring'))} ${esc(t('ringVol'))}<br><button data-act="ring-test">${esc(t('ringTest'))}</button></div>`;
  const how = S.push === 'denied' ? t('ringDenied') : S.push === 'ios' ? t('ringIos') : S.push === 'ask' ? t('ringAsk') : S.push === 'err' ? t('ringErr', { e: S.pushErr }) : '';
  return `<div class="alert"><b>${esc(t('stayTitle'))}</b>${esc(t('stay'))}${how ? `<br><br>${esc(how)}` : ''}${['ask', 'denied', 'err'].includes(S.push) ? `<br><button data-act="ring-on">${esc(t('ringOn'))}</button>` : ''}</div>`;
}
function viewDriver() {
  const me = S.me || {}, d = me.driver || {};
  if (S.offer) {
    const o = S.offer;
    return { key: 'offer:' + o.id + ':' + lang, html: `<div class="offer"><div class="cd"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="none" stroke="var(--card)" stroke-width="4"/><circle id="cdRing" cx="18" cy="18" r="16" fill="none" stroke="var(--ok)" stroke-width="4" stroke-dasharray="100.5" stroke-dashoffset="0" stroke-linecap="round"/></svg><b id="cdNum">15</b></div>
      <h2>${esc(t('newRide'))}</h2><p class="muted">${esc(t(o.vehicle))} · ${esc(t('paxAt', { k: num1(o.pickup_km) }))}${o.passenger && o.passenger.name ? ' · ' + esc(o.passenger.name) : ''}</p>
      <div class="trip"><div class="pt"><span class="dot"></span><div><small>${esc(t('from'))}</small><b>${esc(spot(o.pickup))}</b></div></div><div class="pt"><span class="dot b"></span><div><small>${esc(t('to'))}</small><b>${esc(o.dest.label || nearLabel(o.dest))}</b></div></div></div>
      <div class="big">${esc(fdj(o.price))}</div><p class="meta">${esc(t('trip', { k: num1(o.km) }))}</p>
      <div class="row"><button class="cta grey" data-act="decline">${esc(t('decline'))}</button><button class="cta green" data-act="accept">${esc(t('accept'))}</button></div></div>` };
  }
  if (S.dride) {
    const r = S.dride, px = r.passenger || {}, pname = px.name || '';
    const call = px.phone ? contactBox(px.phone, true) : '<div class="row" style="margin:10px 0">'; // la rangée est fermée après « Itinéraire »
    const note = `<p class="meta">${esc(r.pickup.note ? t('pickupNote', { n: r.pickup.note }) + ' · ' + nearLabel(r.pickup) : nearLabel(r.pickup))}</p>`;
    const leave = S.confirmCancel
      ? `<div class="row"><button class="cta grey" data-act="keep">${esc(t('keep'))}</button><button class="cta red" data-act="driver-cancel">${esc(t('confirmLeave'))}</button></div>`
      : `<button class="ghost red" data-act="ask-cancel">${esc(t('cantCome'))}</button>`;
    const k = 'dride:' + r.id + ':' + r.status + ':' + S.confirmCancel + ':' + lang;
    if (r.status === 'accepted' || r.status === 'arrived') {
      return { key: k, html: `<h2>${esc(r.status === 'accepted' ? t('goPick', { n: pname }) : t('waiting', { n: pname }))}</h2>${note}
        ${call}<a class="pill" href="${esc(mapsHref(r.pickup.lat, r.pickup.lng))}" target="_blank" rel="noopener">${SVG.route}${esc(t('route'))}</a></div>
        <button class="cta${r.status === 'arrived' ? ' green' : ''}" data-act="${r.status === 'accepted' ? 'arrived' : 'start'}">${esc(r.status === 'accepted' ? t('arrivedBtn') : t('startBtn'))}</button>${leave}` };
    }
    return { key: k, html: `<h2>${esc(t('driving', { d: r.dest.label || t('destUnknown') }))}</h2>
      ${call}<a class="pill" href="${esc(mapsHref(r.dest.lat, r.dest.lng))}" target="_blank" rel="noopener">${SVG.route}${esc(t('route'))}</a></div>
      <button class="cta green" data-act="complete">${esc(t('endBtn', { p: fdj(r.price) }))}</button>` };
  }
  if (S.lastDone) {
    const r = S.lastDone;
    return { key: 'ddone:' + r.id + ':' + lang, html: `<div class="center"><h2>${esc(t('collect', { p: fdj(r.price) }))}</h2><div class="big">${esc(fdj(r.price))}</div><p class="muted">${esc((r.byP ? t('endedByP') + ' ' : '') + t('collectSub'))}</p></div><button class="cta" data-act="done-ok">${esc(t('ok'))}</button>` };
  }
  if (d.status === 'pending') {
    return { key: 'dpend:' + lang, html: `<h2>${esc(t('pending'))}</h2><p class="muted">${esc(t('pendingSub'))}</p><div class="big">${esc(me.code || '')}</div>${standalone() || isIos() || store.get(INST) ? '' : `<button class="cta grey" data-act="inst-open">${esc(t('instBtn'))}</button>`}<div class="fee"><b>${esc(t('feeTitle'))}</b><span class="fee-rule">${esc(feeRule())}</span></div>` };
  }
  if (d.status === 'suspended' || d.status === 'removed') {
    return { key: 'dsusp:' + d.status + lang, html: `<h2>${esc(t(d.status))}</h2><p class="muted">${esc(t(d.status + 'Sub'))}</p>` };
  }
  const td = S.today || { rides: 0, earned: 0 };
  // Abonnement : gratuit, puis payé chaque soir pour le lendemain (dernier jour couvert : covered_until)
  const now = djToday(), covered = subOk(d), isFree = covered && d.covered_until === d.free_until, tonight = covered && d.covered_until === now, p = fdj(d.fee), n = payTo();
  const eve = !tonight ? '' : new Date(Date.now() + 3 * 3600e3).getUTCHours() >= 22 ? 'wait' : 'pay'; // paiement de 20 h à 22 h, validation de 22 h à 23 h (heure de Djibouti)
  const on = S.wantOnline;
  const baj = d.vehicle === 'bajaaj', out = baj && !!myPos() && !inBalbala(myPos());
  return { key: 'didle:' + lang + ':' + baj + ':' + out + ':' + on + ':' + S.online + ':' + !!myPos() + ':' + td.rides + ':' + td.earned + ':' + d.covered_until + d.free_auto + now + covered + eve + ':' + S.away + ':' + S.push + ':' + S.sound, html: `
    <h2><span class="led${S.online ? ' on' : ''}"></span>${esc(S.online ? t('isOnline') : t('isOffline'))}</h2>
    ${S.away ? `<div class="alert red" role="alert"><b>${esc(t(on ? 'awayTitle' : 'closedTitle', { n: S.away }))}</b>${esc(t(on ? 'awayBack' : 'closed', { n: S.away }))}</div>` : ''}
    ${covered ? '' : `<div class="alert red" role="alert"><b>${esc(t('unpaidTitle'))}</b>${esc(t('unpaidSub', { p, n }))}</div>`}
    ${eve ? `<div class="alert"><b>${esc(t(eve + 'Title', { p }))}</b>${esc(t(eve + 'Sub', { n }))}</div>` : ''}
    ${!covered ? '' : on && myPos() ? ringBox() : `<p class="hint">${esc(myPos() ? t('keepOpen') : t('needPos'))}</p>`}
    ${baj ? `<p class="${out ? 'err' : 'hint'}">${esc(t(out ? 'bajOut' : 'bajDriver'))}</p>` : ''}
    ${covered ? `<button class="cta ${on ? 'grey' : 'green'}" data-act="${on ? 'go-offline' : 'go-online'}">${esc(on ? t('goOffline') : t('goOnline'))}</button>` : ''}
    ${!myPos() ? `<button class="ghost" data-act="set-mypos">${esc(t('setMyPos'))}</button>` : ''}
    <div class="stats"><div class="stat"><b>${esc(td.rides)}</b><small>${esc(t('rides'))}</small></div><div class="stat"><b>${esc(fdj(td.earned))}</b><small>${esc(t('earned'))}</small></div><div class="stat"><b>${esc(t(isFree ? 'free' : covered ? 'paid' : 'unpaid'))}</b><small>${esc(t('sub'))}</small></div></div>
    ${covered ? `<p class="due">${esc(isFree ? t(freeAuto() ? 'freeUntilAuto' : 'freeUntil', { d: dayName(d.free_until), p }) : t('paidUntil', { d: dayName(d.covered_until) }))}</p>` : ''}` };
}

let lastKey = '';
function render(force) {
  $('langBtn').textContent = lang === 'fr' ? 'EN' : 'FR';
  document.documentElement.lang = lang;
  $('modeTag').textContent = DRV ? (lang === 'fr' ? 'Chauffeur' : 'Driver') : t('pilot');
  banners();
  const sheet = $('sheet');
  if (!S.mode) { sheet.hidden = true; drawMap(); return; }
  sheet.hidden = false;
  // Pas de position : on demande d'abord le départ (une seule fois), et on revient à l'arrivée si le GPS répond
  const idle = S.mode === 'passenger' && !S.ride && !S.dest && !S.tapMode && !S.q && !S.searching;
  if (idle && !S.askedPickup && !myPos() && S.gps !== 'pending') { S.edit = 'pickup'; S.askedPickup = true; }
  else if (idle && S.askedPickup && S.edit === 'pickup' && S.gps === 'ok' && !S.manualPos) { S.edit = 'dest'; S.askedPickup = false; }
  const v = S.mode === 'driver' ? viewDriver() : viewPassenger();
  // Nouvelle étape (destination choisie, chauffeur trouvé, offre…) : le panneau se rouvre
  const stage = S.mode + ':' + (S.mode === 'driver' ? (S.offer ? 'o' + S.offer.id : S.dride ? S.dride.status : S.lastDone ? 'done' : 'idle') : S.ride ? S.ride.status : S.edit === 'pickup' ? 'from' : S.dest ? 'quote' : 'home');
  if (stage !== S.stage) { S.stage = stage; S.sheetMin = false; S.searching = false; }
  if (force || v.key !== lastKey) { lastKey = v.key; const b = $('sheetBody'); b.innerHTML = v.html; b.scrollTop = 0; }
  sheetLook();
  live();
  drawMap();
  centerMe();
}
// Petites mises à jour sans redessiner le panneau (compte à rebours, délai d'arrivée, disponibilités)
function live() {
  if (S.mode === 'passenger') {
    const r = S.ride;
    const ls = $('liveSearch');
    if (ls && r) ls.textContent = r.status === 'offered' && r.offer_left != null ? t('offeredTo', { s: Math.max(0, r.offer_left) }) : t('searchingSub');
    const le = $('liveEta');
    if (le && r && r.driver && r.driver.lat != null) {
      const k = km({ lat: r.driver.lat, lng: r.driver.lng }, r.pickup);
      le.textContent = k < 0.15 ? t('etaNow') : t('eta', { m: etaMin(k) });
    }
    ['taxi', 'bajaaj'].forEach(v => { const el = $('av-' + v); if (el) el.textContent = avail(v); });
    const pk = $('pkLabel'); if (pk) pk.textContent = pickupLabel();
    const p = myPos();
    if (S.dest && p && !S.ride) {
      const k = tripKm(p, S.dest);
      ['taxi', 'bajaaj'].forEach(v => { const el = $('pr-' + v); if (el) el.textContent = fdj(price(v, k)); });
      const m = $('kmMeta'); if (m) m.textContent = num1(k) + ' km · ' + t('cash');
      const b = $('orderBtn'); if (b && !S.ordering) b.textContent = t('order', { p: fdj(price(S.vehicle, k)) });
    }
  }
  if (S.mode === 'driver' && S.offer) {
    const left = Math.max(0, Math.ceil((S.offerDeadline - Date.now()) / 1000));
    const n = $('cdNum'), ring = $('cdRing');
    if (n) n.textContent = left;
    if (ring) ring.setAttribute('stroke-dashoffset', String(100.5 * (1 - Math.min(1, left / S.offerTotal))));
  }
}
setInterval(() => {
  if (S.mode === 'driver' && S.offer && Date.now() > S.offerDeadline + 1500) { S.offer = null; render(); tick(); return; }
  live();
}, 1000);

// ---------- Écrans plein écran ----------
function showScreen(html, name) { S.screen = name || null; const s = $('screen'); s.innerHTML = `<div class="wrap">${html}</div>`; s.hidden = false; s.scrollTop = 0; $('top').hidden = true; }
function hideScreen() { S.screen = null; $('screen').hidden = true; $('top').hidden = false; render(true); }
// Pas encore de compte : télécharger l'application, puis s'inscrire
function start() { if (standalone()) regForm(); else installScreen(store.get(INST) ? 'done' : ''); }
const otherApp = () => `<p class="other">${esc(t(DRV ? 'otherP' : 'otherD'))} <a href="../${DRV ? 'passager' : 'chauffeur'}/?installer">${esc(t(DRV ? 'otherPGo' : 'otherDGo'))}</a></p>`;
function regForm() {
  const role = ROLE;
  const me = S.me || {}, d = me.driver || {};
  const phone = (me.phone || '').replace(/^\+253/, '');
  showScreen(`${S.me || !standalone() ? `<button class="back" data-act="${S.me ? 'close' : 'inst-open'}">${esc(t('back'))}</button>` : ''}<h2>${esc(t(S.me ? 'menuProfile' : DRV ? 'regD' : 'regP'))}</h2>
    <form id="regForm" novalidate>
      <label class="f" for="fName">${esc(t('name'))}</label><input class="inp" id="fName" autocomplete="name" maxlength="40" value="${esc(me.name || '')}" required>
      <label class="f" for="fPhone">${esc(t('phone'))}</label><div class="phone"><span>+253</span><input id="fPhone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="${esc(t('phonePh'))}" value="${esc(phone)}" required></div>
      <p class="hint">${esc(t('phoneWa'))}</p>
      ${role === 'driver' ? `${BAJAAJ_ON ? `<label class="f">${esc(t('vehicle'))}</label><div class="seg" id="fVeh"><button type="button" data-v="taxi" class="${(d.vehicle || 'taxi') === 'taxi' ? 'sel' : ''}"><span class="vi taxi" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${SVG.taxi}</span>${esc(t('taxi'))}</button><button type="button" data-v="bajaaj" class="${d.vehicle === 'bajaaj' ? 'sel' : ''}"><span class="vi bajaaj" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${SVG.bajaaj}</span>${esc(t('bajaaj'))}</button></div>
      <p class="hint" id="bajNote" ${d.vehicle === 'bajaaj' ? '' : 'hidden'}>${esc(t('bajDriver'))}</p>` : ''}
      <label class="f" for="fPlate">${esc(t('plate'))}</label><input class="inp" id="fPlate" maxlength="15" autocapitalize="characters" placeholder="${esc(t('platePh'))}" value="${esc(d.plate || '')}">
      <label class="f" for="fModel">${esc(t('model'))}</label><input class="inp" id="fModel" maxlength="40" placeholder="${esc(t('modelPh'))}" value="${esc(d.model || '')}">
      <div class="fee"><b>${esc(t('feeTitle'))}</b><span class="fee-rule">${esc(feeRule())}</span></div>` : ''}
      <label class="consent"><input type="checkbox" id="fConsent" ${S.me ? 'checked' : ''}><span>${esc(t('consent'))}</span></label>
      <div class="err" id="regErr"></div>
      <button class="cta" id="regBtn" type="submit">${esc(t('continue'))}</button>
    </form>${S.me ? '' : otherApp()}`, 'reg');
  const veh = $('fVeh');
  if (veh) veh.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; veh.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); $('bajNote').hidden = b.dataset.v !== 'bajaaj'; });
  $('regForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('regErr'), btn = $('regBtn');
    if (!$('fConsent').checked) { err.textContent = t('e_CONSENT'); return; }
    const sel = veh && veh.querySelector('button.sel');
    btn.disabled = true; btn.textContent = t('saving'); err.textContent = '';
    try {
      const me = await rpc('register', {
        p_role: role, p_name: $('fName').value, p_phone: $('fPhone').value, p_lang: lang,
        p_vehicle: role === 'driver' ? (veh ? (sel ? sel.dataset.v : null) : 'taxi') : null,
        p_plate: role === 'driver' ? $('fPlate').value : null,
        p_model: role === 'driver' ? $('fModel').value : null
      });
      S.me = me; if (scanned()) history.replaceState(null, '', './'); setMode(ROLE); hideScreen(); tick();
    } catch (ex) { err.textContent = errText(ex); btn.disabled = false; btn.textContent = t('continue'); }
  });
}
async function historyScreen() {
  showScreen(`<button class="back" data-act="close">${esc(t('back'))}</button><h2>${esc(t('history'))}</h2><div class="list" id="hist"><div class="spin"></div></div>`, 'history');
  try {
    const list = await rpc('my_rides');
    const fmt = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Djibouti' });
    $('hist').innerHTML = list.length ? list.map(r => `<div class="item"><b>${esc(r.dest.label || t('pinned'))}</b><b class="p">${esc(fdj(r.price))}</b><small>${esc(fmt.format(new Date(r.created_at)))} · ${esc(t(r.vehicle))}</small><small>${esc(t('st_' + r.status))}</small></div>`).join('') : `<p class="muted">${esc(t('noHistory'))}</p>`;
  } catch (e) { $('hist').innerHTML = `<p class="err">${esc(errText(e))}</p>`; }
}
// ---------- Télécharger l'application (installation par le navigateur) ----------
const INST = 'adeeg.installed.' + ROLE;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const scanned = () => /^\?installer\b/.test(location.search); // arrivé par un code QR : on propose toujours le téléchargement
let bip = null, inst = '', instAt = 0, instTimer = 0; // bip : proposition d'installation du navigateur
// Chrome ne donne cette proposition qu'après un appui et 30 secondes passées sur la page
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; store.del(INST); if (S.screen === 'inst' && ['', 'wait', 'how', 'done'].includes(inst)) installScreen(inst ? 'ready' : ''); }); // cette proposition n'arrive que si l'application n'est pas installée
addEventListener('appinstalled', () => { bip = null; store.set(INST, '1'); if (S.screen === 'inst') installScreen('done'); });
function installScreen(state) {
  inst = state || ''; clearInterval(instTimer);
  const steps = k => `<ol class="steps">${[1, 2, 3].map(i => `<li><span>${esc(t(k + i, { a: APP }))}</span></li>`).join('')}</ol>`;
  const btn = (label, cls) => `<button class="cta ${cls}" data-act="install">${esc(t(label))}</button>`;
  const ios = isIos() && inst !== 'done';
  const head = { wait: ['instWait', 'instWaitSub'], going: ['instGoing', 'instGoingSub'], done: ['instDone', 'instDoneSub'], how: ['instHow'] }[inst] || (ios ? ['instHow'] : ['instTitle', DRV ? 'instSubD' : 'instSubP']);
  const over = ['going', 'done'].includes(inst);
  const next = S.me && !scanned() ? '' : `<button class="cta ${inst === 'done' ? 'green' : 'grey'}" data-act="inst-skip">${esc(t(!over ? 'instSkip' : S.me ? 'continue' : 'instNext'))}</button>`;
  showScreen(`${S.me && !scanned() ? `<button class="back" data-act="close">${esc(t('back'))}</button>` : ''}<div class="inst"><img src="${APPICON}" alt=""><h2>${esc(t(head[0], { a: APP }))}</h2>${head[1] ? `<p>${esc(t(head[1], { a: APP }))}</p>` : ''}
    ${ios ? steps('instI') : inst === 'wait' ? '<div class="bar"><i id="ibar"></i></div>' : inst === 'how' ? steps('instA') + `<p>${esc(t('instHave', { a: APP }))}</p>` + (/Android/.test(navigator.userAgent) ? `<a class="cta" href="intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end">${esc(t('instChrome'))}</a>` : '') : ''}
    ${ios || ['wait', 'how', 'going', 'done'].includes(inst) ? '' : btn(inst === 'ready' ? 'instReady' : 'instBtn', 'green')}${next}</div>
    <div class="row" style="margin-top:14px"><button class="pill" data-act="lang" style="justify-content:center">${lang === 'fr' ? 'English' : 'Français'}</button></div>${S.me ? '' : otherApp()}`, 'inst');
  if (inst === 'wait') {
    const tick1 = () => {
      const s = (performance.now() - instAt) / 1000, left = Math.max(8, 38 - instAt / 1000); // au moins 8 s après l'appui
      if (s >= left) { installScreen('how'); return; }
      if ($('ibar')) $('ibar').style.width = Math.min(96, 8 + 92 * s / left) + '%';
    };
    setTimeout(tick1, 30); instTimer = setInterval(tick1, 1000);
  }
}
async function installNow() {
  if (!bip) { instAt = performance.now(); installScreen('wait'); return; }
  const e = bip; bip = null;
  try { e.prompt(); const c = await e.userChoice; if (S.screen === 'inst' && inst !== 'done') installScreen(c && c.outcome === 'accepted' ? 'going' : 'how'); }
  catch (x) { if (S.screen === 'inst') installScreen('how'); }
}
function menuScreen() {
  showScreen(`<button class="back" data-act="close">${esc(t('back'))}</button><h2>Menu</h2><div class="menu">
    <button data-act="history">${esc(t('history'))}<span>›</span></button>
    <button data-act="profile">${esc(t('menuProfile'))}<span>›</span></button>
    ${standalone() ? '' : `<button data-act="inst-open">${esc(t('instMenu'))}<span>›</span></button>`}
    <button data-act="lang">${esc(t('menuLang'))}<span>›</span></button>
    <button data-act="help">${esc(t('menuHelp'))}<span>›</span></button></div>
    ${otherApp()}
    <p class="pilot">${esc(t('menuCode'))} : <b>${esc((S.me && S.me.code) || '')}</b> · ${esc((S.me && S.me.phone) || '')}</p><p class="pilot">${esc(t('pilotNote'))}</p>`, 'menu');
}
function helpScreen() { showScreen(`<button class="back" data-act="close">${esc(t('back'))}</button><h2>${esc(t('menuHelp'))}</h2><p>${esc(t('help'))}</p>${DRV ? `<div class="fee"><b>${esc(t('feeTitle'))}</b><span class="fee-rule">${esc(feeRule())}</span></div>` : ''}<p class="pilot">${esc(t('pilotNote'))}</p>`, 'help'); }

// ---------- Actions ----------
function setMode(m) { S.mode = m; lastKey = ''; fitKey = ''; S.centered = false; S.confirmCancel = false; if (m !== 'driver') { S.wantOnline = false; liveAudio(false); keepAwake(false); } }
let actx = null;
function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} }
function ding(delay = 0) {
  if (!actx) return;
  try {
    const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + delay;
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.55);
  } catch (e) {}
}
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
// ---------- Vraie sonnerie ----------
// Une page qui joue du son n'est pas mise en pause quand l'écran s'éteint. En ligne, Adeeg joue donc un son trop faible
// pour être entendu ; quand une course arrive, le même lecteur passe à la sonnerie, en boucle, jusqu'à la réponse.
let snd = null, ringEnd = 0, ringFor = null;
const sounds = {};
function wav(sec, wave) {
  const rate = 16000, n = sec * rate, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const str = (o, x) => [...x].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, wave(i / rate))) * 32767, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
const quiet = () => sounds.q || (sounds.q = wav(12, x => 0.0006 * Math.sin(2 * Math.PI * 50 * x)));
const NOTES = [1047, 1319, 1568, 2093, 1568, 1319];
const melody = () => sounds.r || (sounds.r = wav(4, x => { // deux salves de 1,5 s puis un court silence
  const y = x % 2; if (y > 1.5) return 0;
  const f = NOTES[Math.floor(y / 0.125) % 6], z = y % 0.125, w = 2 * Math.PI * f * x;
  return Math.min(1, z / 0.004, (0.125 - z) / 0.01) * (0.72 * Math.sin(w) + 0.3 * Math.sin(2 * w) + 0.16 * Math.sin(3 * w));
}));
function sessionInfo() {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = snd ? new MediaMetadata({ title: t(ringEnd ? 'msRing' : 'msTitle'), artist: ringEnd ? 'Adeeg' : t('msText'), artwork: [{ src: APPICON, sizes: '192x192', type: 'image/png' }] }) : null;
    ['play', 'pause', 'stop'].forEach(a => navigator.mediaSession.setActionHandler(a, snd ? () => { if (snd) snd.play().catch(() => {}); } : null)); // on ne coupe pas la sonnerie par erreur
  } catch (e) {}
}
async function playSound(src) {
  if (!snd) {
    snd = new Audio(); snd.loop = true;
    snd.addEventListener('timeupdate', () => { if (ringEnd && Date.now() > ringEnd) stopRing(); });
    snd.addEventListener('pause', () => { if (snd && snd.paused) setSound(false); });
    snd.addEventListener('playing', () => setSound(true));
  }
  if (snd.src !== src) { snd.src = src; snd.volume = 1; }
  sessionInfo();
  try { await snd.play(); return true; } catch (e) { if (e && e.name === 'AbortError') return !!snd && !snd.paused; setSound(false); return false; }
}
function setSound(v) { if (S.sound !== v) { S.sound = v; if (S.mode) render(); } }
// À appeler dans un appui du doigt : le navigateur n'autorise le son qu'après un geste
function liveAudio(on) {
  if (on) { if (!ringEnd) playSound(quiet()); return; }
  ringEnd = 0; ringFor = null;
  if (snd) { const x = snd; snd = null; x.pause(); x.removeAttribute('src'); x.load(); }
  S.sound = false; sessionInfo();
}
function startRing(ms, id) {
  ringEnd = Date.now() + ms; ringFor = id || null;
  buzz([600, 200, 600, 200, 900, 400, 600, 200, 600]);
  return playSound(melody());
}
function stopRing() {
  if (!ringEnd) return;
  ringEnd = 0; ringFor = null; buzz(0);
  if (S.wantOnline) playSound(quiet()); else liveAudio(false);
}
document.addEventListener('pointerup', () => { if (S.mode === 'driver' && S.wantOnline && !S.sound && !ringEnd) liveAudio(true); }, true);
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}

// ---------- Sonnerie hors de l'écran (notifications) ----------
async function saveCfg(push) { // le fichier sw.js en a besoin pour savoir quoi annoncer ; « ../cfg » : la même adresse que « cfg » vue de sw.js
  try {
    const c = await caches.open('adeeg-cfg');
    await c.put('../cfg', new Response(JSON.stringify({ url: CFG.url, key: CFG.key, token: S.token, lang, push, places: PLACES.map(p => ({ name: placeName(p), lat: p.lat, lng: p.lng })) })));
  } catch (e) {}
}
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function enablePush(ask) {
  const set = v => { if (S.push !== v) { S.push = v; render(); } };
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { set(isIos() ? 'ios' : 'no'); return; }
  try {
    const perm = Notification.permission === 'default' && ask ? await Notification.requestPermission() : Notification.permission;
    if (perm !== 'granted') { set(perm === 'denied' ? 'denied' : 'ask'); return; }
    const key = await rpc('push_key');
    if (!key) { set('no'); return; }
    await saveCfg(key);
    const reg = await navigator.serviceWorker.register('../sw.js', { scope: './' });
    const sw = reg.active || reg.waiting || reg.installing;
    if (sw && sw.state !== 'activated') await new Promise(k => { const f = () => { if (['activated', 'redundant'].includes(sw.state)) k(); }; sw.addEventListener('statechange', f); setTimeout(k, 10000); f(); });
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    const old = sub && sub.options && sub.options.applicationServerKey;
    if (old && String(new Uint8Array(old)) !== String(raw)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await rpc('save_push', { p_endpoint: sub.endpoint });
    const root = new URL('../', location.href).href; // l'ancienne sonnerie, d'avant la séparation, ne sert plus
    (await navigator.serviceWorker.getRegistrations()).forEach(x => { if (x.scope === root) x.unregister(); });
    S.pushErr = ''; set('on');
  } catch (e) { S.pushErr = String((e && (e.code || e.name)) || '').slice(0, 40) + ' ' + String((e && e.message) || '').slice(0, 90); lastKey = ''; S.push = 'err'; render(); }
}
async function clearAlerts() {
  try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) (await reg.getNotifications()).forEach(n => n.close()); } catch (e) {}
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
  const m = e.data, port = e.ports && e.ports[0];
  if (!m || (m.at && Date.now() - m.at > 5000)) return; // message resté en attente pendant que la page dormait
  if (m.ring) { // une course (ou un essai) : la page joue la sonnerie si elle le peut
    if (S.mode !== 'driver') { if (port) port.postMessage('no'); return; }
    startRing(m.ring, m.offer).then(ok => { if (port) port.postMessage(ok ? 'ring' : 'no'); });
    if (m.offer) tick();
  } else if (m.hush) { if (m.hush === true || !ringFor || m.hush === ringFor) stopRing(); if (port) port.postMessage('ok'); tick(); }
  if (m === 'wake' && S.mode === 'driver') { S.away = null; S.wantOnline = true; keepAwake(true); liveAudio(true); render(); tick(); } });

async function act(a, el) {
  try {
    switch (a) {
      case 'lang': {
        lang = lang === 'fr' ? 'en' : 'fr'; store.set('adeeg.lang', lang); if (S.push === 'on') enablePush(false);
        if (S.screen === 'reg') {
          const keep = ['fName', 'fPhone', 'fPlate', 'fModel'].map(id => [id, $(id) ? $(id).value : null]);
          const ok = $('fConsent').checked, v = $('fVeh') && $('fVeh').querySelector('.sel');
          regForm();
          keep.forEach(([id, val]) => { if (val != null && $(id)) $(id).value = val; });
          $('fConsent').checked = ok;
          if (v && $('fVeh')) { $('fVeh').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x.dataset.v === v.dataset.v)); $('bajNote').hidden = v.dataset.v !== 'bajaaj'; }
        } else if (S.screen === 'inst') installScreen(inst);
        else if (S.screen === 'menu') menuScreen();
        else if (S.screen === 'history') historyScreen();
        else if (S.screen === 'help') helpScreen();
        render(true); break;
      }
      case 'menu': menuScreen(); break;
      case 'close': hideScreen(); break;
      case 'install': installNow(); break;
      case 'inst-open': installScreen(); break;
      case 'inst-skip': if (S.me) { history.replaceState(null, '', './'); hideScreen(); } else regForm(); break;
      case 'profile': regForm(); break;
      case 'history': historyScreen(); break;
      case 'help': helpScreen(); break;
      case 'edit-pickup': case 'edit-dest': S.edit = a === 'edit-pickup' ? 'pickup' : 'dest'; S.tapMode = null; S.tapNext = false; S.q = ''; S.allPlaces = false; lastKey = ''; fitKey = ''; render(); break;
      case 'use-gps': S.manualPos = null; S.edit = 'dest'; S.q = ''; S.searching = false; lastKey = ''; fitKey = ''; toast(t('pickupSet')); render(); if (!S.dest) centerOn([S.gpsPos.lat, S.gpsPos.lng], 15); tick(); break;
      case 'on-map': {
        S.tapMode = S.edit; S.tapNext = false; S.q = ''; S.searching = false; lastKey = ''; render();
        const p = myPos(); if (p) centerOn([p.lat, p.lng], S.edit === 'pickup' ? 15 : 14); else map.setZoom(14, { animate: false });
        break;
      }
      case 'open-search': { // panneau replié : ouvre la liste avec le clavier
        if (S.tapMode) S.edit = S.tapMode;
        S.tapMode = null; S.tapNext = false; S.sheetMin = false; S.q = ''; lastKey = ''; render();
        const f = $('sheetBody').querySelector('[data-field=q]'); if (f) f.focus(); break;
      }
      case 'all-places': S.allPlaces = !S.allPlaces; $('chips').innerHTML = chipsHtml(); break;
      case 'sheet-toggle': {
        if (swiped) { swiped = false; break; }
        if (S.tapMode) { S.tapMode = null; S.tapNext = false; S.sheetMin = false; render(); }
        else if (S.searching) { S.searching = false; S.q = ''; lastKey = ''; render(); }
        else foldSheet(!S.sheetMin);
        break;
      }
      case 'set-mypos': S.tapMode = 'mypos'; render(); break;
      case 'tap-cancel': S.tapMode = null; S.tapNext = false; S.sheetMin = false; render(); break;
      case 'place': { const p = PLACES.find(x => x.id === el.dataset.id); if (p) { if (S.edit === 'pickup') setPickup(p, placeName(p)); else setDest(p, placeName(p)); } break; }
      case 'clear-dest': S.edit = 'dest'; S.dest = null; S.note = ''; S.orderErr = ''; fitKey = ''; render(); break;
      case 'veh': S.vehicle = el.dataset.v; S.orderErr = ''; render(); break;
      case 'order': case 'retry': {
        const p = myPos();
        if (!p) { toast(t('e_NOPOS')); break; }
        if (!S.dest) { S.ride = null; S.rideId = null; render(); break; }
        S.ordering = true; S.orderErr = ''; render();
        try {
          const r = await rpc('request_ride', { p_vehicle: S.vehicle, p_plat: p.lat, p_plng: p.lng, p_note: S.note, p_dlat: S.dest.lat, p_dlng: S.dest.lng, p_dlabel: S.dest.label });
          S.ride = r; S.rideId = r.id; store.set('adeeg.ride', r.id); S.confirmCancel = false;
        } catch (e) {
          if (e.code === 'AUTH') throw e;
          S.ride = null; S.rideId = null; S.orderErr = errText(e);
          if (a === 'retry') toast(S.orderErr);
        }
        S.ordering = false; render(); schedule(3000); break;
      }
      case 'ask-cancel': S.confirmCancel = true; render(); break;
      case 'keep': S.confirmCancel = false; render(); break;
      case 'end-ask': S.confirmEnd = S.ride.id; render(); break;
      case 'end-no': S.confirmEnd = null; render(); break;
      case 'end-yes': { const r = await rpc('passenger_finish', { p_ride: S.ride.id }); S.ride = r; S.confirmEnd = null; render(); break; }
      case 'cancel-ride': { const r = await rpc('passenger_cancel', { p_ride: S.ride.id }); S.ride = r; S.confirmCancel = false; render(); break; }
      case 'clear-ride': S.ride = null; S.rideId = null; store.del('adeeg.ride'); fitKey = ''; render(); tick(); break;
      case 'rate': {
        const n = +el.dataset.n;
        await rpc('rate_ride', { p_ride: S.ride.id, p_stars: n || null });
        if (n) toast(t('thanks'));
        S.ride = null; S.rideId = null; store.del('adeeg.ride'); S.dest = null; S.note = ''; S.edit = 'dest'; fitKey = '';
        if (S.gpsPos && inDj(S.gpsPos)) S.manualPos = null; // course finie : on repart de la vraie position
        render(); tick(); break;
      }
      case 'go-online': unlockAudio(); S.away = null; S.wantOnline = true; liveAudio(true); keepAwake(true); enablePush(true); render(); tick(); break;
      case 'ring-on': liveAudio(true); enablePush(true); break;
      case 'ring-test': { // sonne tout de suite, puis de nouveau dans 10 s (envoi retardé par le serveur, la page peut dormir)
        startRing(4000); toast(t('ringSent'));
        if (!await rpc('test_push')) toast(t('ringFail'));
        break;
      }
      case 'go-offline': S.away = null; store.del(BEAT); S.wantOnline = false; liveAudio(false); keepAwake(false); render(); tick(); break;
      case 'accept': case 'decline': {
        const o = S.offer; if (!o) break;
        S.offer = null; stopRing(); render(); clearAlerts();
        try {
          const r = await rpc('respond_offer', { p_ride: o.id, p_accept: a === 'accept' });
          if (a === 'accept') { S.dride = r; S.confirmCancel = false; }
        } catch (e) { toast(e.code === 'TOO_LATE' ? t('tooLate') : errText(e)); }
        render(); tick(); break;
      }
      case 'arrived': case 'start': case 'complete': case 'driver-cancel': {
        const r = await rpc('driver_action', { p_ride: S.dride.id, p_action: a === 'driver-cancel' ? 'cancel' : a });
        S.confirmCancel = false;
        if (a === 'complete') { S.lastDone = r; S.dride = null; }
        else if (a === 'driver-cancel') S.dride = null;
        else S.dride = { ...S.dride, ...r, passenger: S.dride.passenger };
        render(); tick(); break;
      }
      case 'done-ok': S.lastDone = null; render(); break;
      case 'reload': location.reload(); break;
    }
  } catch (e) {
    if (e.code === 'AUTH') { resetAccount(); return; }
    toast(errText(e));
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  if (b.tagName === 'A') return;
  e.preventDefault();
  act(b.dataset.act, b);
});
$('sheet').addEventListener('input', e => {
  const f = e.target.dataset.field; if (!f) return;
  S[f] = e.target.value;
  if (f === 'q') $('chips').innerHTML = chipsHtml();
});
$('sheet').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.field === 'q') { const first = $('chips').querySelector('[data-act=place]'); if (first) first.click(); } });

// La recherche occupe tout l'écran au-dessus du clavier, pour voir les résultats
$('sheet').addEventListener('focusin', e => { if (e.target.dataset.field === 'q' && !S.searching) { S.searching = true; sheetLook(); $('sheetBody').scrollTop = 0; } });
// Glisser le panneau vers le bas le replie, vers le haut le déplie
let swiped = false, drag = null;
$('sheet').addEventListener('touchstart', e => { const x = e.touches[0]; drag = { x: x.clientX, y: x.clientY, grab: !!e.target.closest('#grab'), top: $('sheetBody').scrollTop <= 0 }; }, { passive: true });
$('sheet').addEventListener('touchend', e => {
  if (!drag) return;
  const x = e.changedTouches[0], dy = x.clientY - drag.y, dx = Math.abs(x.clientX - drag.x), g = drag; drag = null;
  if (S.tapMode || Math.abs(dy) < (g.grab ? 18 : 70) || dx > Math.abs(dy)) return;
  if (dy > 0 && (g.grab || g.top) && !S.sheetMin) foldSheet(true);
  else if (dy < 0 && g.grab && S.sheetMin) foldSheet(false);
  else return;
  if (g.grab) { swiped = true; setTimeout(() => { swiped = false; }, 350); }
}, { passive: true });
// Navigateurs où le clavier recouvre la page (iPhone) : on remonte le panneau
if (window.visualViewport) {
  const vv = window.visualViewport, lift = () => { const k = Math.max(0, window.innerHeight - vv.height - vv.offsetTop), sh = $('sheet'); sh.style.bottom = k > 80 ? k + 'px' : ''; sh.style.maxHeight = k > 80 ? (vv.height - 66) + 'px' : ''; };
  vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift);
}

// ---------- Synchronisation avec le serveur ----------
let timer = null, busy = false;
function schedule(ms) { clearTimeout(timer); timer = setTimeout(tick, ms); }
async function tick() {
  if (busy || !S.mode) return;
  busy = true;
  let next = 15000;
  try {
    next = S.mode === 'driver' ? await pollDriver() : await pollPassenger();
    if (!S.net) { S.net = true; render(); }
  } catch (e) {
    if (e.code === 'AUTH') { busy = false; resetAccount(); return; }
    if (e.code === 'NETWORK') { S.net = false; render(); next = 5000; }
    else next = 8000;
  }
  busy = false;
  schedule(next);
}
async function pollPassenger() {
  const p = rideLocksPickup() ? null : myPos();
  const r = await rpc('passenger_state', { p_ride: S.rideId || null, p_lat: p ? p.lat : null, p_lng: p ? p.lng : null });
  S.me = r.me; S.nearby = r.nearby || [];
  const prev = S.ride, cur = r.ride;
  if (cur && prev && prev.id === cur.id && prev.status !== cur.status) {
    if (cur.status === 'accepted' && ['searching', 'offered'].includes(prev.status)) { toast(t('found')); buzz(200); }
    if (cur.status === 'arrived') buzz([300, 150, 300]);
    if (['searching', 'offered'].includes(cur.status) && ['accepted', 'arrived'].includes(prev.status)) toast(t('driverLeft'));
  }
  if (cur) { S.ride = cur; S.rideId = cur.id; store.set('adeeg.ride', cur.id); }
  else if (!prev || !['cancelled', 'no_driver'].includes(prev.status)) { S.ride = null; S.rideId = null; store.del('adeeg.ride'); }
  if (S.ride && S.ride.status === 'completed' && S.ride.rated) { S.ride = null; S.rideId = null; store.del('adeeg.ride'); }
  render();
  const st = S.ride && S.ride.status;
  return ['searching', 'offered', 'accepted', 'arrived'].includes(st) ? 3000 : st === 'in_progress' ? 5000 : (document.hidden ? 60000 : 15000);
}
// Le chauffeur n'est en ligne que si la page tourne : on note le dernier passage pour le prévenir à son retour
const BEAT = 'adeeg.beat';
function checkAway(closed, rings) { // rings : la sonnerie est active, le chauffeur reste en ligne une heure sans ouvrir Adeeg
  const last = Number(store.get(BEAT)) || 0, gone = Date.now() - last, off = gone - (rings ? 3600e3 : 0);
  if (!last || off < 45000) return;
  if (closed && gone > 12 * 3600e3) { store.del(BEAT); return; } // service terminé depuis longtemps
  S.away = Math.max(1, Math.round(off / 60000)); S.awayUntil = closed ? 0 : Date.now() + 60000;
}
async function pollDriver() {
  if (S.away && S.awayUntil && Date.now() > S.awayUntil) S.away = null;
  // Écran éteint, le téléphone ne donne plus la position : on n'envoie pas une ancienne position comme si elle était neuve
  const p = document.hidden && !(S.gpsPos && Date.now() - S.gpsPos.at < 60000) ? null : myPos();
  const r = await rpc('driver_poll', { p_lat: p ? p.lat : null, p_lng: p ? p.lng : null, p_online: S.wantOnline });
  if (S.push === 'on' && !r.push && !document.hidden) enablePush(false); // abonnement périmé : on le renouvelle
  if (S.wantOnline === null) { // ouverture de la page : on reprend l'état connu du serveur
    S.wantOnline = r.online && r.push; // sans sonnerie, il faut toucher « Passer en ligne » pour que le son marche
    if (S.wantOnline) { keepAwake(true); liveAudio(true); } else checkAway(true, r.push);
  }
  if (S.wantOnline && r.online) store.set(BEAT, String(Date.now()));
  const was = S.dride;
  S.me = r.me; S.online = r.online; S.today = r.today; S.dride = r.ride;
  if (was && !r.ride && r.last && r.last.id === was.id && r.last.status === 'completed') { // terminée par le passager
    S.lastDone = { ...was, byP: true }; if (S.screen) hideScreen(); buzz([300, 150, 300]);
  }
  const prev = S.offer;
  S.offer = r.offer;
  if (prev && !S.offer) { clearAlerts(); stopRing(); }
  else if (!S.offer && ringFor) stopRing();
  if (S.offer) {
    const deadline = Date.now() + (S.offer.offer_left || 0) * 1000;
    if (!prev || prev.id !== S.offer.id) { if (S.screen) hideScreen(); /* la course doit être visible */ S.offerTotal = Math.max(1, S.offer.offer_left || 40); S.offerDeadline = deadline; if (!ringEnd || ringFor !== S.offer.id) startRing(S.offerTotal * 1000, S.offer.id).then(ok => { if (!ok) { ding(0); ding(0.7); } }); }
    else S.offerDeadline = Math.min(S.offerDeadline, deadline);
  }
  const me = S.me && S.me.driver, stop = me && me.status === 'approved' && !subOk(me) && !S.dride;
  // Abonnement non validé : on garde le souhait d'être en ligne deux heures, pour revenir tout seul dès la validation
  S.lapse = stop ? S.lapse || Date.now() : 0;
  if (stop) S.away = null;
  if (me && S.wantOnline && (me.status !== 'approved' || (stop && Date.now() - S.lapse > 2 * 3600e3))) { S.wantOnline = false; liveAudio(false); keepAwake(false); }
  render();
  return stop || !(S.wantOnline || S.dride || S.offer) ? 20000 : document.hidden && !S.offer ? 15000 : 4000;
}
function resetAccount() {
  if (store.get(OLD_TK) === S.token) store.del(OLD_TK);
  store.del(TK); if (!DRV) store.del('adeeg.ride');
  S.token = getToken(); S.me = null; S.ride = null; S.rideId = null; setMode(null); render(); start();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (S.wantOnline) { checkAway(false, S.push === 'on'); keepAwake(true); } tick(); }
});
window.addEventListener('resize', () => { fitKey = ''; drawMap(); });

// ---------- Démarrage ----------
async function boot() {
  const fresh = !store.get(TK) && !store.get(OLD_TK); // première ouverture : rien à demander au serveur
  S.token = store.get(TK) || store.get(OLD_TK) || getToken();
  startGps();
  loadPlaces(); loadInfo();
  render();
  if (fresh) { start(); return; }
  try {
    let me = await rpc('whoami');
    if (S.token !== store.get(TK)) { // premier passage depuis la séparation : on garde l'ancien compte s'il est du bon type
      if (me && me.role === ROLE) store.set(TK, S.token); else { S.token = getToken(); me = null; }
    }
    if (!me) { start(); return; }
    S.me = me; setMode(ROLE);
    if (DRV) {
      const wake = /^\?enligne\b/.test(location.search); // notification « Vous êtes passé hors ligne » touchée
      S.wantOnline = wake ? true : null; enablePush(false); if (wake) { keepAwake(true); liveAudio(true); history.replaceState(null, '', './'); } // sinon un rechargement remettrait en ligne
    }
    $('top').hidden = false; render(true); tick();
    if (scanned()) { if (standalone() || S.rideId && !DRV) history.replaceState(null, '', './'); else installScreen(store.get(INST) ? 'done' : ''); }
  } catch (e) {
    showScreen(`<div class="hero"><span class="tag">${esc(t('pilot'))}</span><h1>adeeg</h1><p>${esc(t('loadFail'))}</p></div><button class="cta" data-act="reload">${esc(t('retry'))}</button>`, 'fail');
  }
}
boot();
}
