// Fait sonner le téléphone des chauffeurs (Web Push).
// Appelée par la base à chaque course proposée. Elle n'accepte aucune donnée : elle envoie seulement
// ce qui attend dans app.push_queue, donc un appel extérieur ne peut rien déclencher d'autre.
// L'envoi est vide : le téléphone demande lui-même le détail à la base (public.driver_alert).
const BASE = Deno.env.get('SUPABASE_URL')!;
const SECRET = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default as string; } catch { return ''; } })();
const LEGACY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SITE = 'https://ingenieurami-source.github.io/Adeeg/';

const b64 = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (s: string) => new TextEncoder().encode(s);

async function rpc(fn: string, args: Record<string, unknown> = {}) {
  const auth: Record<string, string> = SECRET ? { apikey: SECRET } : { apikey: LEGACY, Authorization: `Bearer ${LEGACY}` };
  const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify(args),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  return t ? JSON.parse(t) : null;
}

export async function newKey() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  return { public: b64(await crypto.subtle.exportKey('raw', k.publicKey)), private: await crypto.subtle.exportKey('jwk', k.privateKey) };
}

// Signature VAPID (RFC 8292) : prouve au service d'envoi que le message vient d'Adeeg
export async function vapid(endpoint: string, key: { public: string; private: JsonWebKey }) {
  const priv = await crypto.subtle.importKey('jwk', key.private, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64(text(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64(text(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, text(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64(sig)}, k=${key.public}`;
}

async function send(job: { id: number; kind: string; endpoint: string }, key: { public: string; private: JsonWebKey }) {
  let status = 0;
  if (job.kind === 'test') await new Promise((k) => setTimeout(k, 10000)); // le temps d'éteindre l'écran
  try {
    const r = await fetch(job.endpoint, {
      method: 'POST',
      headers: { TTL: '40', Urgency: 'high', 'Content-Length': '0', Authorization: await vapid(job.endpoint, key) },
      signal: AbortSignal.timeout(8000),
    });
    status = r.status;
    if (!r.ok) console.error('envoi', status, (await r.text()).slice(0, 200)); else await r.body?.cancel();
  } catch (e) { console.error('envoi', String(e).slice(0, 200)); }
  await rpc('push_done', { p_id: job.id, p_status: status });
  return status;
}

if (import.meta.main) Deno.serve(async () => {
  try {
    let t = await rpc('push_take');
    if (!t.key) {
      const k = await newKey();
      await rpc('push_set_key', { p_public: k.public, p_private: k.private });
      t = await rpc('push_take');
    }
    const done = await Promise.all(t.jobs.map((j: { id: number; kind: string; endpoint: string }) => send(j, t.key)));
    return Response.json({ envois: done.length });
  } catch (e) {
    console.error(String(e).slice(0, 300));
    return Response.json({ erreur: true }, { status: 500 });
  }
});
