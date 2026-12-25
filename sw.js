// Adeeg Chauffeur : sonnerie des courses quand l'application n'est pas à l'écran.
// Installé par appli.js avec la portée chauffeur/ : l'application passager ne l'utilise pas.
// L'envoi reçu est vide ; ce fichier demande à la base ce qu'il faut annoncer au chauffeur.
const TAG = 'adeeg-course';
const HOME = new URL('chauffeur/', self.location.href).href; // l'adresse de l'application chauffeur
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function config() {
  try { const c = await caches.open('adeeg-cfg'), r = await c.match('cfg'); return r ? await r.json() : null; } catch (e) { return null; }
}
async function rpc(c, fn, args) {
  const r = await fetch(`${c.url}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key, Authorization: 'Bearer ' + c.key },
    body: JSON.stringify({ p_token: c.token, ...args })
  });
  const t = await r.text();
  if (!r.ok) throw new Error(t);
  return t ? JSON.parse(t) : null;
}
const wait = ms => new Promise(k => setTimeout(k, ms));
const fdj = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' FDJ';
function near(c, p) {
  if (p.note) return p.note;
  let best = null, bd = 1.2;
  (c.places || []).forEach(q => { const x = (q.lng - p.lng) * 109, y = (q.lat - p.lat) * 111, d = Math.hypot(x, y); if (d < bd) { bd = d; best = q; } });
  return best ? best.name : null;
}
const show = (title, body, more) => self.registration.showNotification(title, { body, icon: 'icone-chauffeur-192.png', badge: 'icon-192.png', tag: TAG, renotify: true, ...more });
async function clear() { (await self.registration.getNotifications({ tag: TAG })).forEach(n => n.close()); }

// Le son d'une notification est court. Si la page d'Adeeg est encore active (même écran éteint), c'est elle qui joue
// la vraie sonnerie, en boucle. Elle répond « ring » si elle a pu ; sinon la notification sonne et se répète.
const isApp = w => /^(index\.html)?([?#]|$)/.test(w.url.replace(HOME, '')); // l'application chauffeur, pas l'application passager ni l'espace administrateur
async function tellPage(msg) {
  const list = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(isApp);
  if (!list.length) return false;
  const answers = list.map(w => new Promise((yes, no) => {
    const ch = new MessageChannel(); ch.port1.onmessage = e => e.data === 'ring' ? yes(true) : no(new Error('non'));
    w.postMessage({ ...msg, at: Date.now() }, [ch.port2]);
  }));
  return Promise.race([Promise.any(answers).catch(() => false), wait(1500).then(() => false)]);
}
// pending() : faut-il encore sonner ? Une notification fermée puis rouverte sonne de nouveau sur la plupart des téléphones
async function insist(title, body, opts, paged, turns, pending) {
  const sound = { vibrate: [600, 200, 600, 200, 900] };
  await show(title, body, { ...opts, ...(paged ? { silent: true } : sound) });
  for (let i = 0; i < turns; i++) {
    await wait(4000);
    let go = true; try { go = await pending(); } catch (e) {}
    if (!go) return;
    if (!paged) { await clear(); await show(title, body, { ...opts, ...sound }); }
  }
}

async function ring() {
  const c = await config(), en = !!c && c.lang === 'en';
  let a = null;
  for (let i = 0; i < 3 && c && !a; i++) { try { a = await rpc(c, 'driver_alert'); } catch (e) { await wait(700); } }
  if (!a) {
    const paged = await tellPage({ ring: 20000 });
    return insist(en ? 'New ride?' : 'Nouvelle course ?', en ? 'Open Adeeg to see it.' : 'Ouvrez Adeeg pour la voir.', { requireInteraction: true }, paged, 3, async () => true);
  }
  if (a.kind === 'offer') {
    const paged = await tellPage({ ring: (a.offer_left || 40) * 1000, offer: a.id });
    const from = near(c, a.pickup), dest = a.dest.label || (en ? 'point on the map' : 'point sur la carte');
    const title = (en ? 'New ride: ' : 'Nouvelle course : ') + fdj(a.price);
    const body = (en ? `Passenger ${a.pickup_km} km away` : `Passager à ${String(a.pickup_km).replace('.', ',')} km`) + (from ? ` · ${from}` : '') + `\n→ ${dest}`;
    await insist(title, body, { requireInteraction: true, data: { ride: a.id },
      actions: [{ action: 'accept', title: en ? 'Accept' : 'Accepter' }, { action: 'decline', title: en ? 'Decline' : 'Refuser' }] }, paged, 10,
    async () => { const b = await rpc(c, 'driver_alert'); return b.kind === 'offer' && b.id === a.id; });
    await tellPage({ hush: a.id });
    const last = (await self.registration.getNotifications({ tag: TAG })).filter(n => n.data && n.data.ride === a.id);
    last.forEach(n => n.close());
    return;
  }
  if (a.kind === 'cancel') { await tellPage({ hush: true }); return show(en ? 'Ride cancelled' : 'Course annulée', en ? 'The passenger no longer needs a taxi. You are still online.' : 'Le passager n’a plus besoin de taxi. Vous restez en ligne.', { vibrate: [300, 150, 300] }); }
  if (a.kind === 'asleep') return show(en ? 'You are now offline' : 'Vous êtes passé hors ligne', en ? 'Adeeg was not opened for an hour. Tap here to receive rides again.' : 'Adeeg n’a pas été ouvert depuis une heure. Touchez ici pour recevoir de nouveau des courses.', { vibrate: [300, 150, 300], requireInteraction: true, data: { wake: true } });
  if (a.kind === 'unpaid') return show(en ? 'You are now offline' : 'Vous êtes passé hors ligne', en ? 'Your subscription is not active. Open Adeeg to see why.' : 'Votre abonnement n’est pas actif. Ouvrez Adeeg pour en savoir plus.', { vibrate: [300, 150, 300], requireInteraction: true });
  if (a.kind === 'test') {
    const paged = await tellPage({ ring: 10000 });
    return insist(en ? 'It works!' : 'La sonnerie marche !', en ? 'This is how your phone will announce a ride.' : 'Votre téléphone vous préviendra comme ceci à chaque course.', {}, paged, 2, async () => true);
  }
  await tellPage({ hush: true });
  await show(en ? 'Ride taken' : 'Course passée', en ? 'It went to another driver.' : 'Elle est partie vers un autre chauffeur.', { silent: true, renotify: false });
  await wait(4000);
  return clear();
}
self.addEventListener('push', e => e.waitUntil(ring()));

async function openApp(wake) {
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const w = list.find(isApp);
  if (w) { if (wake) w.postMessage('wake'); return w.focus(); }
  return self.clients.openWindow(HOME + (wake ? '?enligne' : ''));
}
self.addEventListener('notificationclick', e => {
  const d = e.notification.data || {};
  e.notification.close();
  const answer = async yes => { const c = await config(); if (c && d.ride) { try { await rpc(c, 'respond_offer', { p_ride: d.ride, p_accept: yes }); } catch (x) {} } await tellPage({ hush: true }); };
  if (e.action === 'decline') { e.waitUntil(answer(false)); return; }
  e.waitUntil(Promise.all([e.action === 'accept' ? answer(true) : null, openApp(d.wake)]));
});
// Le navigateur a changé l'adresse d'envoi : on enregistre la nouvelle
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const c = await config(); if (!c || !c.push) return;
  const s = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: c.push });
  await rpc(c, 'save_push', { p_endpoint: s.endpoint });
})()));
