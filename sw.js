// Adeeg : sonnerie des courses quand l'application n'est pas à l'écran.
// L'envoi reçu est vide ; ce fichier demande à la base ce qu'il faut annoncer au chauffeur.
const TAG = 'adeeg-course';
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
const show = (title, body, more) => self.registration.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: TAG, renotify: true, ...more });
async function clear() { (await self.registration.getNotifications({ tag: TAG })).forEach(n => n.close()); }

async function ring() {
  const c = await config(), en = !!c && c.lang === 'en';
  let a = null;
  for (let i = 0; i < 3 && c && !a; i++) { try { a = await rpc(c, 'driver_alert'); } catch (e) { await wait(700); } }
  if (!a) return show(en ? 'New ride?' : 'Nouvelle course ?', en ? 'Open Adeeg to see it.' : 'Ouvrez Adeeg pour la voir.', { vibrate: [500, 200, 500], requireInteraction: true });
  if (a.kind === 'offer') {
    const from = near(c, a.pickup), dest = a.dest.label || (en ? 'point on the map' : 'point sur la carte');
    const title = (en ? 'New ride: ' : 'Nouvelle course : ') + fdj(a.price);
    const body = (en ? `Passenger ${a.pickup_km} km away` : `Passager à ${String(a.pickup_km).replace('.', ',')} km`) + (from ? ` · ${from}` : '') + `\n→ ${dest}`;
    const opts = { requireInteraction: true, vibrate: [600, 200, 600, 200, 900], data: { ride: a.id },
      actions: [{ action: 'accept', title: en ? 'Accept' : 'Accepter' }, { action: 'decline', title: en ? 'Decline' : 'Refuser' }] };
    await show(title, body, opts);
    // Sonne de nouveau toutes les 7 secondes tant que la course attend une réponse
    for (let i = 0; i < 6; i++) {
      await wait(7000);
      let b = null; try { b = await rpc(c, 'driver_alert'); } catch (e) { continue; }
      if (b.kind !== 'offer' || b.id !== a.id) { if (b.kind !== 'cancel') await clear(); return; }
      await show(title, body, opts);
    }
    return clear();
  }
  if (a.kind === 'cancel') return show(en ? 'Ride cancelled' : 'Course annulée', en ? 'The passenger no longer needs a taxi. You are still online.' : 'Le passager n’a plus besoin de taxi. Vous restez en ligne.', { vibrate: [300, 150, 300] });
  if (a.kind === 'asleep') return show(en ? 'You are now offline' : 'Vous êtes passé hors ligne', en ? 'Adeeg was not opened for an hour. Tap here to receive rides again.' : 'Adeeg n’a pas été ouvert depuis une heure. Touchez ici pour recevoir de nouveau des courses.', { vibrate: [300, 150, 300], requireInteraction: true, data: { wake: true } });
  if (a.kind === 'test') return show(en ? 'It works!' : 'La sonnerie marche !', en ? 'This is how your phone will announce a ride.' : 'Votre téléphone vous préviendra comme ceci à chaque course.', { vibrate: [600, 200, 600, 200, 900] });
  await show(en ? 'Ride taken' : 'Course passée', en ? 'It went to another driver.' : 'Elle est partie vers un autre chauffeur.', { silent: true, renotify: false });
  await wait(4000);
  return clear();
}
self.addEventListener('push', e => e.waitUntil(ring()));

async function openApp(wake) {
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const w = list.find(x => x.url.startsWith(self.registration.scope) && !x.url.includes('admin.html'));
  if (w) { if (wake) w.postMessage('wake'); return w.focus(); }
  return self.clients.openWindow(self.registration.scope + (wake ? '?enligne' : ''));
}
self.addEventListener('notificationclick', e => {
  const d = e.notification.data || {};
  e.notification.close();
  const answer = async yes => { const c = await config(); if (c && d.ride) { try { await rpc(c, 'respond_offer', { p_ride: d.ride, p_accept: yes }); } catch (x) {} } };
  if (e.action === 'decline') { e.waitUntil(answer(false)); return; }
  e.waitUntil(Promise.all([e.action === 'accept' ? answer(true) : null, openApp(d.wake)]));
});
// Le navigateur a changé l'adresse d'envoi : on enregistre la nouvelle
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const c = await config(); if (!c || !c.push) return;
  const s = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: c.push });
  await rpc(c, 'save_push', { p_endpoint: s.endpoint });
})()));
