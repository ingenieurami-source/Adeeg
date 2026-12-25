-- Adeeg, version pilote : base de données (Supabase / PostgreSQL)
-- Les tables vivent dans le schéma privé « app », invisible depuis Internet.
-- Les téléphones n'appellent que les fonctions publiques ci-dessous.
-- Chaque téléphone s'identifie par un jeton secret aléatoire ; la base n'en garde que l'empreinte SHA-256.

create schema if not exists app;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions; -- empreinte bcrypt du mot de passe administrateur
revoke all on schema app from public, anon, authenticated;

create table app.accounts (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  code text not null unique,
  role text not null check (role in ('passenger','driver','staff')),
  is_admin boolean not null default false,
  admin_until timestamptz, -- fin de la connexion administrateur sur cet appareil (vide = reste connecté)
  name text not null check (char_length(name) between 2 and 40),
  phone text not null check (phone ~ '^\+2537[0-9]{7}$'),
  lang text not null default 'fr' check (lang in ('fr','en')),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table app.drivers (
  account_id uuid primary key references app.accounts(id) on delete cascade,
  vehicle text not null check (vehicle in ('taxi','bajaaj')),
  plate text not null check (char_length(plate) between 2 and 15),
  model text check (char_length(model) <= 40),
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  online boolean not null default false,
  lat double precision,
  lng double precision,
  pos_at timestamptz,                     -- dernière position reçue
  seen_at timestamptz,                    -- dernier signe de vie de l'application (même sans position)
  rating_sum int not null default 0,
  rating_count int not null default 0,
  free_until date,                        -- ancien mois gratuit par chauffeur, plus utilisé (voir meta.free_end)
  fees_paid int not null default 0,       -- ancien compteur, plus utilisé (voir daily_fees)
  removed_at timestamptz,                 -- chauffeur retiré par l'administrateur (son statut est alors « suspended »)
  off_day date                            -- ancien retrait jusqu'à 23 h, plus utilisé (voir removed_at)
);

-- Abonnement : une ligne par chauffeur et par jour payé
create table app.daily_fees (
  driver_id uuid not null references app.accounts(id) on delete cascade,
  day date not null,                      -- jour couvert par le paiement (la veille au soir, en général)
  amount int not null check (amount >= 0), -- 0 = paiement annulé
  paid_at timestamptz not null default now(),
  primary key (driver_id, day)
);

create table app.rides (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references app.accounts(id),
  driver_id uuid references app.accounts(id),
  vehicle text not null check (vehicle in ('taxi','bajaaj')),
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  pickup_note text check (char_length(pickup_note) <= 80),
  dest_lat double precision not null,
  dest_lng double precision not null,
  dest_label text check (char_length(dest_label) <= 60),
  distance_km numeric(6,2) not null,
  price int not null,
  status text not null default 'searching'
    check (status in ('searching','offered','accepted','arrived','in_progress','completed','cancelled','no_driver')),
  offered_to uuid references app.accounts(id),
  offer_expires_at timestamptz,
  declined uuid[] not null default '{}',
  cancelled_by text check (cancelled_by in ('passenger','driver','admin','system')),
  ended_by text,                          -- 'passenger' : course terminée par le passager (sinon, par le chauffeur)
  rating smallint check (rating between 1 and 5),
  rated boolean not null default false,
  created_at timestamptz not null default now(),
  search_started_at timestamptz not null default now(),
  accepted_at timestamptz,
  arrived_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  updated_at timestamptz not null default now()
);
create index rides_open_idx on app.rides(status) where status in ('searching','offered');
create index rides_passenger_idx on app.rides(passenger_id, created_at desc);
create index rides_driver_idx on app.rides(driver_id, created_at desc);
create index rides_offered_idx on app.rides(offered_to) where status = 'offered';

create table app.meta (id int primary key, last_run timestamptz not null,
  pay_phone text, -- numéro Waafi qui reçoit les abonnements : à écrire dans la base, jamais dans ce dépôt public
  free_end date not null default current_date + 30, -- dernier jour du mois gratuit, le même pour tous les chauffeurs ; à lire avec app.free_end()
  free_auto boolean not null default false); -- un mois de plus à chaque échéance, jusqu'à ce que l'administrateur l'arrête
insert into app.meta(id, last_run) values (1, now() - interval '1 day');

-- Mot de passe de l'espace administrateur : seule l'empreinte est gardée, le mot de passe est illisible
create table app.admin_logins (
  phone text primary key check (phone ~ '^\+2537[0-9]{7}$'),
  hash text,                             -- vide = mot de passe à choisir depuis un appareil déjà autorisé
  fails int not null default 0,          -- essais ratés de suite
  locked_until timestamptz,              -- pause après 5 essais ratés
  updated_at timestamptz not null default now()
);
alter table app.admin_logins enable row level security;

-- Quartiers et lieux ajoutés depuis l'espace administrateur (les autres sont dans lieux.js)
create table app.places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 50),
  lat float8 not null,
  lng float8 not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz, -- lieu supprimé par l'administrateur : retiré de la recherche, gardé en réserve
  base text check (base ~ '^[a-z0-9]{1,30}$'), -- id du lieu de lieux.js que cette ligne remplace (renommé, déplacé ou retiré)
  hidden boolean not null default false        -- lieu de lieux.js retiré de la recherche
);
create unique index places_base_actif on app.places(base) where removed_at is null and base is not null;
alter table app.places enable row level security;
-- Notifications : adresse d'envoi donnée par le navigateur du chauffeur (aucune donnée personnelle dans les envois)
create table app.push_subs (
  account_id uuid primary key references app.accounts(id),
  endpoint text not null check (length(endpoint) < 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table app.push_queue (
  id bigint generated always as identity primary key,
  account_id uuid not null references app.accounts(id),
  kind text not null check (kind in ('offer','cancel','asleep','test')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  http_status int
);
create index push_queue_a_envoyer on app.push_queue(created_at) where sent_at is null;
-- Clé d'envoi créée par la fonction « sonner » à son premier appel ; elle ne quitte jamais le serveur
create table app.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_jwk jsonb not null
);
alter table app.push_subs enable row level security;
alter table app.push_queue enable row level security;
alter table app.push_keys enable row level security;
alter table app.accounts enable row level security;
alter table app.drivers enable row level security;
alter table app.rides enable row level security;
alter table app.meta enable row level security;
alter table app.daily_fees enable row level security;

-- ---------- Outils internes ----------

create or replace function app.km(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8 language sql immutable set search_path = pg_catalog as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- Tarifs des courses (FDJ, arrondis aux 50 les plus proches), calés sur les prix réels du taxi :
-- Héron-centre 500 (3,8 km), Hodan-Peltier 1 800 (11,9 km), PK12-Peltier 2 000 (14,8 km), centre-PK12 1 500 au minimum.
-- Même calcul dans appli.js (price)
create or replace function app.price(v text, km numeric)
returns int language sql immutable set search_path = pg_catalog as $$
  select case when v = 'taxi' then (round((case
                when km <= 3.8 then 500
                when km <= 11.9 then 500 + 160 * (km - 3.8)
                when km <= 14.8 then 1800 + 70 * (km - 11.9)
                else 2000 + 110 * (km - 14.8) end) / 50) * 50)::int
              else greatest(200, (round((50 + 55 * km) / 50) * 50)::int) end
$$;

-- Abonnement du chauffeur par jour (FDJ), à la place d'une commission sur les courses
create or replace function app.fee(v text)
returns int language sql immutable set search_path = pg_catalog as $$
  select case when v = 'taxi' then 200 else 100 end
$$;

create or replace function app.dj_now() -- heure de Djibouti
returns timestamp language sql stable set search_path = pg_catalog as $$
  select now() at time zone 'Africa/Djibouti'
$$;
create or replace function app.today()
returns date language sql stable set search_path = app, pg_temp as $$
  select app.dj_now()::date
$$;

create or replace function app.in_dj(lat float8, lng float8)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select lat between 10.9 and 12.8 and lng between 41.7 and 43.5
$$;

-- Bajaaj en attente : le pilote commence avec les taxis. Pour les remettre, renvoyer true ici
-- ET passer BAJAAJ_ON à true dans appli.js.
create or replace function app.bajaaj_on()
returns boolean language sql immutable set search_path = pg_catalog as $$ select false $$;

-- Les bajaaj n'ont le droit de circuler qu'à Balbala (à l'ouest de l'oued d'Ambouli).
-- Contour relevé sur OpenStreetMap, à confirmer avec le ministère ; même tracé dans appli.js.
create or replace function app.in_balbala(lat float8, lng float8)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select coalesce(point(lng, lat) <@ polygon '((43.0600,11.5800),(43.0920,11.5800),(43.1025,11.5775),(43.1145,11.5757),(43.1222,11.5698),(43.1270,11.5686),(43.1291,11.5665),(43.1338,11.5610),(43.1402,11.5543),(43.1411,11.5488),(43.1389,11.5442),(43.1326,11.5398),(43.1250,11.5345),(43.1200,11.5220),(43.0600,11.5220))', false)
$$;

create or replace function app.today_start()
returns timestamptz language sql stable set search_path = pg_catalog as $$
  select date_trunc('day', now() at time zone 'Africa/Djibouti') at time zone 'Africa/Djibouti'
$$;

create or replace function app.auth(p_token text)
returns app.accounts language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then raise exception 'AUTH'; end if;
  select * into a from app.accounts where token_hash = sha256(convert_to(p_token, 'UTF8'));
  if not found then raise exception 'AUTH'; end if;
  if a.last_seen < now() - interval '30 seconds' then
    update app.accounts set last_seen = now() where id = a.id;
  end if;
  a.is_admin := a.is_admin and (a.admin_until is null or a.admin_until > now());
  return a;
end $$;

-- ---------- Abonnement ----------
-- Après la période gratuite, le chauffeur paie par Waafi chaque soir (20 h à 22 h) et l'administrateur valide de 22 h à 23 h.
-- Une journée d'abonnement va de 23 h à 23 h : à 23 h, un chauffeur non validé ne reçoit plus de courses.
create or replace function app.sub_day() -- journée d'abonnement en cours : après 23 h, c'est déjà celle du lendemain
returns date language sql stable set search_path = app, pg_temp as $$
  select (app.dj_now() + interval '1 hour')::date
$$;
-- Fin du mois gratuit. Avec la prolongation automatique, le jour où la date arrive, elle passe au même jour du mois suivant
create or replace function app.free_end()
returns date language sql stable security definer set search_path = app, pg_temp as $$
  select case when m.free_auto and m.free_end <= app.today() then
      case when (m.free_end + make_interval(months => n))::date > app.today() then (m.free_end + make_interval(months => n))::date
           else (m.free_end + make_interval(months => n + 1))::date end
    else m.free_end end
  from app.meta m, lateral (select ((extract(year from app.today()) - extract(year from m.free_end)) * 12
    + extract(month from app.today()) - extract(month from m.free_end))::int as n) k
  where m.id = 1
$$;
create or replace function app.covered_until(p_account uuid) -- dernier jour gratuit ou payé
returns date language sql stable security definer set search_path = app, pg_temp as $$
  select greatest(app.free_end(),
    (select max(f.day) from app.daily_fees f where f.driver_id = p_account and f.amount > 0))
$$;
create or replace function app.covered(p_account uuid)
returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(app.covered_until(p_account) >= app.sub_day(), false)
$$;
-- Jour que couvrirait une validation faite maintenant. La validation du lendemain ouvre à 20 h ; à 23 h, qui n'est pas validé
-- est désactivé. Avant 20 h : vide, sauf pour un chauffeur désactivé que l'administrateur veut réactiver tout de suite.
create or replace function app.pay_day(p_account uuid)
returns date language sql stable security definer set search_path = app, pg_temp as $$
  select case when app.covered_until(p_account) > app.today() then null
    when extract(hour from app.dj_now()) >= 20 then app.today() + 1
    when app.covered_until(p_account) = app.today() then null
    else app.today() end
$$;

create or replace function app.me_json(a app.accounts)
returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('code', a.code, 'role', a.role, 'is_admin', a.is_admin,
    'name', a.name, 'phone', a.phone, 'lang', a.lang,
    'driver', (select jsonb_build_object('vehicle', d.vehicle, 'plate', d.plate, 'model', d.model,
        'status', case when d.removed_at is null then d.status else 'removed' end, 'online', d.online,
        'fee', app.fee(d.vehicle), 'free_until', app.free_end(), 'free_auto', (select free_auto from app.meta where id = 1),
        'covered_until', app.covered_until(d.account_id), 'pay_to', (select pay_phone from app.meta where id = 1),
        'rating', case when d.rating_count > 0 then round(d.rating_sum::numeric / d.rating_count, 1) end,
        'rating_count', d.rating_count)
      from app.drivers d where d.account_id = a.id))
$$;

-- Ce qu'une personne a le droit de voir d'une course
create or replace function app.ride_json(r app.rides, viewer uuid)
returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare j jsonb; d app.drivers; da app.accounts; pa app.accounts;
begin
  j := jsonb_build_object('id', r.id, 'status', r.status, 'vehicle', r.vehicle,
    'pickup', jsonb_build_object('lat', r.pickup_lat, 'lng', r.pickup_lng, 'note', r.pickup_note),
    'dest', jsonb_build_object('lat', r.dest_lat, 'lng', r.dest_lng, 'label', r.dest_label),
    'km', r.distance_km, 'price', r.price,
    'created_at', r.created_at, 'ended_at', r.ended_at, 'cancelled_by', r.cancelled_by,
    'rating', r.rating, 'rated', r.rated,
    'offer_left', case when r.status = 'offered'
      then greatest(0, ceil(extract(epoch from r.offer_expires_at - now())))::int end);
  if r.driver_id is not null and viewer = r.passenger_id
     and r.status in ('accepted','arrived','in_progress','completed') then
    select * into d from app.drivers where account_id = r.driver_id;
    select * into da from app.accounts where id = r.driver_id;
    j := j || jsonb_build_object('driver', jsonb_build_object(
      'name', da.name,
      'phone', case when r.status <> 'completed' then da.phone end,
      'vehicle', d.vehicle, 'plate', d.plate, 'model', d.model,
      'rating', case when d.rating_count > 0 then round(d.rating_sum::numeric / d.rating_count, 1) end,
      'lat', case when r.status in ('accepted','arrived','in_progress') then d.lat end,
      'lng', case when r.status in ('accepted','arrived','in_progress') then d.lng end));
  end if;
  if viewer is distinct from r.passenger_id then
    select * into pa from app.accounts where id = r.passenger_id;
    j := j || jsonb_build_object('passenger', jsonb_build_object(
      'name', split_part(pa.name, ' ', 1),
      'phone', case when viewer = r.driver_id and r.status in ('accepted','arrived','in_progress') then pa.phone end));
  end if;
  return j;
end $$;

-- Propose la course au chauffeur libre le plus proche du passager (15 secondes pour répondre)
-- Délais : temps pour accepter une course ; durée pendant laquelle un chauffeur reste en ligne sans ouvrir Adeeg
create or replace function app.offer_time() returns interval language sql immutable as $$ select interval '40 seconds' $$;
create or replace function app.away_time(p_account uuid)
returns interval language sql stable security definer set search_path = app, pg_temp as $$
  select case when exists (select 1 from app.push_subs where account_id = p_account and active)
    then interval '60 minutes' else interval '45 seconds' end
$$;
create or replace function app.reachable(d app.drivers)
returns boolean language sql stable security definer set search_path = app, pg_temp as $$
  select d.status = 'approved' and d.online and d.pos_at is not null and app.covered(d.account_id)
    and greatest(d.pos_at, d.seen_at) > now() - app.away_time(d.account_id)
$$;

-- Fait sonner le téléphone du chauffeur. Un problème d'envoi ne doit jamais bloquer une course.
create or replace function app.notify_driver(p_account uuid, p_kind text)
returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if not exists (select 1 from app.push_subs where account_id = p_account and active) then return; end if;
  insert into app.push_queue(account_id, kind) values (p_account, p_kind);
  if exists (select 1 from pg_extension where extname = 'pg_net') then
    execute 'select net.http_post(url := $1, body := ''{}''::jsonb, timeout_milliseconds := 20000)'
      using 'https://nmqruewpjowcllhyvtai.supabase.co/functions/v1/sonner';
  end if;
exception when others then
  raise warning 'notify_driver: %', sqlerrm;
end $$;

create or replace function app.ride_alerts()
returns trigger language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if new.status = 'offered' and new.offered_to is not null
     and (tg_op = 'INSERT' or old.status <> 'offered' or old.offered_to is distinct from new.offered_to) then
    perform app.notify_driver(new.offered_to, 'offer');
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status in ('accepted','arrived') and new.driver_id is not null then
    perform app.notify_driver(new.driver_id, 'cancel');
  end if;
  return null;
end $$;
create trigger ride_alerts after insert or update on app.rides for each row execute function app.ride_alerts();

create or replace function app.assign(p_ride uuid)
returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare r app.rides; v_driver uuid;
begin
  perform pg_advisory_xact_lock(4242);
  select * into r from app.rides where id = p_ride for update;
  if not found or r.status not in ('searching','offered') then return; end if;
  if r.status = 'offered' and r.offer_expires_at > now() then return; end if;
  select d.account_id into v_driver from app.drivers d
  where app.reachable(d) and d.vehicle = r.vehicle
    and d.account_id <> r.passenger_id
    and not (d.account_id = any(r.declined))
    and (d.vehicle = 'taxi' or app.in_balbala(d.lat, d.lng))
    and not exists (select 1 from app.rides x where x.driver_id = d.account_id
                    and x.status in ('accepted','arrived','in_progress'))
    and not exists (select 1 from app.rides x where x.offered_to = d.account_id and x.status = 'offered'
                    and x.offer_expires_at > now() and x.id <> r.id)
    and app.km(d.lat, d.lng, r.pickup_lat, r.pickup_lng) <= 15
  order by app.km(d.lat, d.lng, r.pickup_lat, r.pickup_lng)
  limit 1;
  if v_driver is null then
    update app.rides set status = 'searching', offered_to = null, offer_expires_at = null, updated_at = now()
    where id = r.id;
  else
    update app.rides set status = 'offered', offered_to = v_driver,
      offer_expires_at = now() + app.offer_time(), updated_at = now()
    where id = r.id;
  end if;
end $$;

-- Ménage régulier : offres expirées, recherches trop longues, chauffeurs disparus
create or replace function app.housekeep()
returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare r record; t timestamptz;
begin
  select last_run into t from app.meta where id = 1;
  if t > now() - interval '2 seconds' then return; end if;
  if not pg_try_advisory_xact_lock(4243) then return; end if;
  perform pg_advisory_xact_lock(4242);
  update app.meta set last_run = now() where id = 1;
  for r in update app.drivers set online = false
    where online and (pos_at is null or greatest(pos_at, seen_at) < now() - greatest(app.away_time(account_id), interval '2 minutes'))
    returning account_id loop
    perform app.notify_driver(r.account_id, 'asleep');
  end loop;
  -- Abonnement terminé : hors ligne, mais jamais au milieu d'une course
  for r in update app.drivers d set online = false
    where d.online and not app.covered(d.account_id) and not exists (select 1 from app.rides x
      where x.driver_id = d.account_id and x.status in ('accepted','arrived','in_progress'))
    returning d.account_id loop
    perform app.notify_driver(r.account_id, 'asleep'); -- driver_alert précise que l'abonnement est en cause
  end loop;
  for r in select id, offered_to from app.rides where status = 'offered' and offer_expires_at < now() loop
    update app.rides set declined = array_append(declined, r.offered_to), offered_to = null,
      offer_expires_at = null, status = 'searching', updated_at = now()
    where id = r.id;
    perform app.assign(r.id);
  end loop;
  update app.rides set status = 'no_driver', ended_at = now(), updated_at = now()
  where status = 'searching' and search_started_at < now() - interval '3 minutes';
  for r in select id from app.rides where status = 'searching' loop
    perform app.assign(r.id);
  end loop;
end $$;

revoke all on all functions in schema app from public, anon, authenticated;

-- ---------- Fonctions appelées par l'application ----------

create or replace function public.whoami(p_token text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then return null; end if;
  select * into a from app.accounts where token_hash = sha256(convert_to(p_token, 'UTF8'));
  if not found then return null; end if;
  return app.me_json(a);
end $$;

create or replace function public.register(p_token text, p_role text, p_name text, p_phone text, p_lang text,
  p_vehicle text default null, p_plate text default null, p_model text default null)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_hash bytea; v_phone text; v_name text; v_plate text; v_code text; a app.accounts;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then raise exception 'AUTH'; end if;
  if p_role not in ('passenger','driver','staff') then raise exception 'BAD_INPUT'; end if;
  v_name := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  if char_length(v_name) < 2 or char_length(v_name) > 40 then raise exception 'BAD_NAME'; end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(v_phone) = 11 and left(v_phone, 3) = '253' then v_phone := substr(v_phone, 4); end if;
  if v_phone !~ '^7[0-9]{7}$' then raise exception 'BAD_PHONE'; end if;
  v_phone := '+253' || v_phone;
  v_hash := sha256(convert_to(p_token, 'UTF8'));
  select * into a from app.accounts where token_hash = v_hash;
  if found then
    update app.accounts set role = p_role, name = v_name, phone = v_phone,
      lang = case when p_lang in ('fr','en') then p_lang else lang end
    where id = a.id returning * into a;
  else
    loop
      v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from app.accounts where code = v_code);
    end loop;
    insert into app.accounts(token_hash, code, role, name, phone, lang)
    values (v_hash, v_code, p_role, v_name, v_phone, case when p_lang in ('fr','en') then p_lang else 'fr' end)
    returning * into a;
  end if;
  if p_role = 'driver' then
    if p_vehicle is null or p_vehicle not in ('taxi','bajaaj') then raise exception 'BAD_VEHICLE'; end if;
    if p_vehicle = 'bajaaj' and not app.bajaaj_on() then raise exception 'BAJAAJ_OFF'; end if;
    v_plate := upper(trim(coalesce(p_plate, '')));
    if char_length(v_plate) < 2 or char_length(v_plate) > 15 then raise exception 'BAD_PLATE'; end if;
    insert into app.drivers(account_id, vehicle, plate, model)
    values (a.id, p_vehicle, v_plate, nullif(left(trim(coalesce(p_model, '')), 40), ''))
    on conflict (account_id) do update set
      vehicle = excluded.vehicle, plate = excluded.plate, model = excluded.model,
      status = case when app.drivers.status = 'suspended' then 'suspended'
                    when app.drivers.vehicle <> excluded.vehicle or app.drivers.plate <> excluded.plate then 'pending'
                    else app.drivers.status end;
  end if;
  return app.me_json(a);
end $$;

create or replace function public.passenger_state(p_token text, p_ride uuid default null,
  p_lat float8 default null, p_lng float8 default null)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; r app.rides; v_near jsonb := '[]'::jsonb;
begin
  a := app.auth(p_token);
  perform app.housekeep();
  if p_ride is not null then
    select * into r from app.rides where id = p_ride and passenger_id = a.id;
  end if;
  if r.id is null then
    select * into r from app.rides where passenger_id = a.id
      and (status in ('searching','offered','accepted','arrived','in_progress')
           or (status = 'completed' and not rated and ended_at > now() - interval '3 hours'))
    order by created_at desc limit 1;
  end if;
  if p_lat is not null and p_lng is not null and app.in_dj(p_lat, p_lng) then
    select coalesce(jsonb_agg(jsonb_build_object('v', s.vehicle, 'lat', round(s.lat::numeric, 3),
             'lng', round(s.lng::numeric, 3), 'km', round(s.k::numeric, 1), 'old', s.old) order by s.old, s.k), '[]'::jsonb)
    into v_near
    from (select d.vehicle, d.lat, d.lng, app.km(d.lat, d.lng, p_lat, p_lng) as k, d.pos_at < now() - interval '2 minutes' as old
          from app.drivers d
          where app.reachable(d) and d.account_id <> a.id
            and (d.vehicle = 'taxi' or app.in_balbala(d.lat, d.lng))
          order by 4 limit 20) s
    where s.k <= 8;
  end if;
  return jsonb_build_object('me', app.me_json(a),
    'ride', case when r.id is null then null else app.ride_json(r, a.id) end,
    'nearby', v_near);
end $$;

create or replace function public.request_ride(p_token text, p_vehicle text, p_plat float8, p_plng float8,
  p_note text, p_dlat float8, p_dlng float8, p_dlabel text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; v_km numeric; v_price int; v_id uuid; r app.rides;
begin
  a := app.auth(p_token);
  perform pg_advisory_xact_lock(4242);
  if p_vehicle is null or p_vehicle not in ('taxi','bajaaj') then raise exception 'BAD_INPUT'; end if;
  if p_vehicle = 'bajaaj' and not app.bajaaj_on() then raise exception 'BAJAAJ_OFF'; end if;
  if p_plat is null or p_dlat is null or not app.in_dj(p_plat, p_plng) or not app.in_dj(p_dlat, p_dlng) then
    raise exception 'OUT_OF_AREA';
  end if;
  if p_vehicle = 'bajaaj' and not (app.in_balbala(p_plat, p_plng) and app.in_balbala(p_dlat, p_dlng)) then
    raise exception 'BAJAAJ_ZONE';
  end if;
  if exists (select 1 from app.rides where passenger_id = a.id
             and status in ('searching','offered','accepted','arrived','in_progress')) then
    raise exception 'ACTIVE_RIDE';
  end if;
  if (select count(*) from app.rides where passenger_id = a.id and created_at > now() - interval '10 minutes') >= 8 then
    raise exception 'RATE_LIMIT';
  end if;
  v_km := round((app.km(p_plat, p_plng, p_dlat, p_dlng) * 1.35)::numeric, 2);
  if v_km < 0.3 then raise exception 'TOO_CLOSE'; end if;
  if v_km > 80 then raise exception 'TOO_FAR'; end if;
  v_price := app.price(p_vehicle, v_km);
  insert into app.rides(passenger_id, vehicle, pickup_lat, pickup_lng, pickup_note,
    dest_lat, dest_lng, dest_label, distance_km, price)
  values (a.id, p_vehicle, p_plat, p_plng, nullif(left(trim(coalesce(p_note, '')), 80), ''),
    p_dlat, p_dlng, nullif(left(trim(coalesce(p_dlabel, '')), 60), ''), v_km, v_price)
  returning id into v_id;
  perform app.assign(v_id);
  select * into r from app.rides where id = v_id;
  return app.ride_json(r, a.id);
end $$;

create or replace function public.passenger_cancel(p_token text, p_ride uuid)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; r app.rides;
begin
  a := app.auth(p_token);
  perform pg_advisory_xact_lock(4242);
  select * into r from app.rides where id = p_ride and passenger_id = a.id for update;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  if r.status not in ('searching','offered','accepted','arrived') then raise exception 'BAD_STATE'; end if;
  update app.rides set status = 'cancelled', cancelled_by = 'passenger', offered_to = null,
    offer_expires_at = null, ended_at = now(), updated_at = now()
  where id = r.id returning * into r;
  return app.ride_json(r, a.id);
end $$;

-- Le passager termine lui-même la course en cours, si le chauffeur a oublié de le faire
create or replace function public.passenger_finish(p_token text, p_ride uuid)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; r app.rides;
begin
  a := app.auth(p_token);
  perform pg_advisory_xact_lock(4242);
  select * into r from app.rides where id = p_ride and passenger_id = a.id for update;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  if r.status = 'completed' then return app.ride_json(r, a.id); end if; -- le chauffeur vient de la terminer
  if r.status <> 'in_progress' then raise exception 'BAD_STATE'; end if;
  update app.rides set status = 'completed', ended_by = 'passenger', ended_at = now(), updated_at = now()
  where id = r.id returning * into r;
  return app.ride_json(r, a.id);
end $$;

create or replace function public.rate_ride(p_token text, p_ride uuid, p_stars int default null)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; r app.rides;
begin
  a := app.auth(p_token);
  select * into r from app.rides where id = p_ride and passenger_id = a.id for update;
  if not found or r.status <> 'completed' then raise exception 'NOT_ALLOWED'; end if;
  if r.rated then return app.ride_json(r, a.id); end if;
  if p_stars between 1 and 5 then
    update app.rides set rated = true, rating = p_stars, updated_at = now() where id = r.id returning * into r;
    update app.drivers set rating_sum = rating_sum + p_stars, rating_count = rating_count + 1
    where account_id = r.driver_id;
  else
    update app.rides set rated = true, updated_at = now() where id = r.id returning * into r;
  end if;
  return app.ride_json(r, a.id);
end $$;

create or replace function public.driver_poll(p_token text, p_lat float8 default null, p_lng float8 default null,
  p_online boolean default null) -- null : garde l'état actuel
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; d app.drivers; o app.rides; r app.rides; v_offer jsonb; v_today jsonb;
  v_t0 timestamptz := app.today_start();
begin
  a := app.auth(p_token);
  select * into d from app.drivers where account_id = a.id;
  if not found then raise exception 'NOT_DRIVER'; end if;
  if p_lat is not null and p_lng is not null and app.in_dj(p_lat, p_lng) then
    update app.drivers set lat = p_lat, lng = p_lng, pos_at = now(), seen_at = now(),
      online = coalesce(p_online, online) and status = 'approved' and app.covered(a.id)
    where account_id = a.id;
  else
    -- Application active mais sans position (écran éteint) : on garde la dernière connue, 3 heures au plus
    if d.online and d.pos_at < now() - interval '3 hours' then perform app.notify_driver(a.id, 'asleep'); end if;
    update app.drivers set seen_at = now(),
      online = coalesce(p_online, online) and status = 'approved' and app.covered(a.id) and coalesce(pos_at > now() - interval '3 hours', false)
    where account_id = a.id;
  end if;
  perform app.housekeep();
  select * into d from app.drivers where account_id = a.id;
  select * into r from app.rides where driver_id = a.id and status in ('accepted','arrived','in_progress')
  order by created_at desc limit 1;
  select * into o from app.rides where offered_to = a.id and status = 'offered' and offer_expires_at > now()
  order by created_at limit 1;
  if o.id is not null then
    v_offer := app.ride_json(o, a.id) || jsonb_build_object('pickup_km',
      round(app.km(d.lat, d.lng, o.pickup_lat, o.pickup_lng)::numeric, 1));
  end if;
  select jsonb_build_object('rides', count(*), 'earned', coalesce(sum(price), 0))
  into v_today from app.rides
  where driver_id = a.id and status = 'completed' and ended_at >= v_t0;
  return jsonb_build_object('me', app.me_json(a), 'online', d.online, 'offer', v_offer,
    'ride', case when r.id is null then null else app.ride_json(r, a.id) end,
    'last', (select jsonb_build_object('id', z.id, 'status', z.status) from app.rides z
      where z.driver_id = a.id and z.ended_at > now() - interval '2 hours' order by z.ended_at desc limit 1),
    'today', v_today, 'push', exists (select 1 from app.push_subs where account_id = a.id and active));
end $$;

create or replace function public.respond_offer(p_token text, p_ride uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; r app.rides;
begin
  a := app.auth(p_token);
  perform pg_advisory_xact_lock(4242);
  select * into r from app.rides where id = p_ride for update;
  if not found or r.offered_to is distinct from a.id or r.status <> 'offered'
     or r.offer_expires_at < now() - interval '2 seconds' then
    raise exception 'TOO_LATE';
  end if;
  if p_accept then
    update app.rides set status = 'accepted', driver_id = a.id, offered_to = null, offer_expires_at = null,
      accepted_at = now(), updated_at = now()
    where id = r.id;
  else
    update app.rides set status = 'searching', declined = array_append(declined, a.id), offered_to = null,
      offer_expires_at = null, updated_at = now()
    where id = r.id;
    perform app.assign(r.id);
  end if;
  select * into r from app.rides where id = p_ride;
  return app.ride_json(r, a.id);
end $$;

create or replace function public.driver_action(p_token text, p_ride uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; r app.rides;
begin
  a := app.auth(p_token);
  perform pg_advisory_xact_lock(4242);
  select * into r from app.rides where id = p_ride for update;
  if not found or r.driver_id is distinct from a.id then raise exception 'NOT_ALLOWED'; end if;
  if p_action = 'complete' and r.status = 'completed' then return app.ride_json(r, a.id); end if; -- déjà terminée par le passager
  if p_action = 'arrived' and r.status = 'accepted' then
    update app.rides set status = 'arrived', arrived_at = now(), updated_at = now() where id = r.id;
  elsif p_action = 'start' and r.status in ('accepted','arrived') then
    update app.rides set status = 'in_progress', started_at = now(), updated_at = now() where id = r.id;
  elsif p_action = 'complete' and r.status = 'in_progress' then
    update app.rides set status = 'completed', ended_at = now(), updated_at = now() where id = r.id;
  elsif p_action = 'cancel' and r.status in ('accepted','arrived') then
    -- Le chauffeur se désiste : la course repart vers le chauffeur suivant
    update app.rides set status = 'searching', driver_id = null, accepted_at = null, arrived_at = null,
      declined = array_append(declined, a.id), search_started_at = now(), updated_at = now()
    where id = r.id;
    perform app.assign(r.id);
  else
    raise exception 'BAD_STATE';
  end if;
  select * into r from app.rides where id = p_ride;
  return app.ride_json(r, a.id);
end $$;

-- ---------- Notifications ----------
-- Ce que l'application affiche avant l'inscription
create or replace function public.app_info(p_token text default null)
returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select jsonb_build_object('free_end', app.free_end(), 'free_auto', free_auto) from app.meta where id = 1
$$;
create or replace function public.push_key(p_token text default null)
returns text language sql stable security definer set search_path = app, pg_temp as $$
  select public_key from app.push_keys where id = 1
$$;

create or replace function public.save_push(p_token text, p_endpoint text)
returns void language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if a.role <> 'driver' then raise exception 'NOT_DRIVER'; end if;
  if p_endpoint is null then
    update app.push_subs set active = false, updated_at = now() where account_id = a.id;
    return;
  end if;
  update app.push_subs set active = false, updated_at = now() where endpoint = p_endpoint and account_id <> a.id;
  insert into app.push_subs(account_id, endpoint) values (a.id, p_endpoint)
  on conflict (account_id) do update set endpoint = excluded.endpoint, active = true, updated_at = now();
exception when check_violation then raise exception 'BAD_INPUT';
end $$;

-- Ce que la notification doit dire, demandé par le téléphone quand il sonne
create or replace function public.driver_alert(p_token text)
returns jsonb language plpgsql stable security definer set search_path = app, pg_temp as $$
declare a app.accounts; d app.drivers; o app.rides; v_kind text;
begin
  select * into a from app.accounts where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
  if not found then raise exception 'AUTH'; end if;
  select * into d from app.drivers where account_id = a.id;
  select * into o from app.rides where offered_to = a.id and status = 'offered' and offer_expires_at > now() order by created_at limit 1;
  if o.id is not null then
    return app.ride_json(o, a.id) || jsonb_build_object('kind', 'offer', 'pickup_km',
      round(app.km(d.lat, d.lng, o.pickup_lat, o.pickup_lng)::numeric, 1));
  end if;
  if exists (select 1 from app.rides where driver_id = a.id and status = 'cancelled' and updated_at > now() - interval '90 seconds') then
    return jsonb_build_object('kind', 'cancel');
  end if;
  select q.kind into v_kind from app.push_queue q where q.account_id = a.id
    and q.kind in ('asleep','test') and q.created_at > now() - interval '90 seconds' order by q.id desc limit 1;
  if v_kind = 'asleep' and d.status = 'approved' and not app.covered(a.id) then v_kind := 'unpaid'; end if;
  return jsonb_build_object('kind', coalesce(v_kind, 'none'));
end $$;

create or replace function public.test_push(p_token text)
returns boolean language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if (select count(*) from app.push_queue where account_id = a.id and kind = 'test' and created_at > now() - interval '10 minutes') >= 10
    then raise exception 'RATE_LIMIT'; end if;
  perform app.notify_driver(a.id, 'test');
  return exists (select 1 from app.push_subs where account_id = a.id and active);
end $$;

-- Réservées à la fonction d'envoi « sonner »
create or replace function public.push_take()
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_jobs jsonb;
begin
  if not exists (select 1 from app.push_keys) then return jsonb_build_object('key', null, 'jobs', '[]'::jsonb); end if;
  with t as (
    update app.push_queue set sent_at = now()
    where sent_at is null and created_at > now() - interval '60 seconds' returning id, account_id, kind
  ) select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'endpoint', s.endpoint)), '[]'::jsonb) into v_jobs
    from t join app.push_subs s on s.account_id = t.account_id and s.active;
  return jsonb_build_object('key', (select jsonb_build_object('public', public_key, 'private', private_jwk) from app.push_keys), 'jobs', v_jobs);
end $$;

create or replace function public.push_set_key(p_public text, p_private jsonb)
returns void language sql security definer set search_path = app, pg_temp as $$
  insert into app.push_keys(public_key, private_jwk) values (p_public, p_private) on conflict (id) do nothing
$$;

create or replace function public.push_done(p_id bigint, p_status int)
returns void language plpgsql security definer set search_path = app, pg_temp as $$
begin
  update app.push_queue set http_status = p_status where id = p_id;
  if p_status in (404, 410) then -- abonnement périmé : ce chauffeur n'est plus joignable hors de l'écran
    update app.push_subs set active = false, updated_at = now() where account_id = (select account_id from app.push_queue where id = p_id);
  end if;
end $$;

create or replace function public.my_rides(p_token text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  return coalesce((
    select jsonb_agg(app.ride_json(r, a.id) order by r.created_at desc)
    from app.rides r
    where r.id in (select x.id from app.rides x
                   where (x.passenger_id = a.id or x.driver_id = a.id)
                     and x.status in ('completed','cancelled','no_driver')
                   order by x.created_at desc limit 20)), '[]'::jsonb);
end $$;

-- ---------- Administration ----------

create or replace function public.admin_state(p_token text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; v_t0 timestamptz := app.today_start();
begin
  a := app.auth(p_token);
  if not a.is_admin then return jsonb_build_object('is_admin', false, 'code', a.code); end if;
  perform app.housekeep();
  return jsonb_build_object('is_admin', true, 'code', a.code, 'name', a.name, 'pay_to', (select pay_phone from app.meta where id = 1),
    'free_end', app.free_end(), 'free_auto', (select free_auto from app.meta where id = 1),
    'stats', (select jsonb_build_object(
        'passengers', (select count(*) from app.accounts where role = 'passenger'),
        'drivers', (select count(*) from app.drivers where removed_at is null),
        'approved', (select count(*) from app.drivers where status = 'approved'),
        'pending', (select count(*) from app.drivers where status = 'pending'),
        'online', (select count(*) from app.drivers where online),
        'today_rides', count(*) filter (where r.created_at >= v_t0),
        'today_done', count(*) filter (where r.status = 'completed' and r.ended_at >= v_t0),
        'today_revenue', coalesce(sum(r.price) filter (where r.status = 'completed' and r.ended_at >= v_t0), 0),
        'today_fees', (select coalesce(sum(amount), 0) from app.daily_fees where paid_at >= v_t0),
        'fees_paid', (select coalesce(sum(amount), 0) from app.daily_fees),
        'to_validate', (select count(*) from app.drivers where status = 'approved' and app.pay_day(account_id) > app.today()),
        'all_done', count(*) filter (where r.status = 'completed'),
        'all_revenue', coalesce(sum(r.price) filter (where r.status = 'completed'), 0))
      from app.rides r),
    'drivers', coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
        select jsonb_build_object('id', d.account_id, 'name', ac.name, 'phone', ac.phone, 'code', ac.code,
          'vehicle', d.vehicle, 'plate', d.plate, 'model', d.model, 'online', d.online,
          'status', case when d.removed_at is null then d.status else 'removed' end,
          'pos_at', d.pos_at, 'push', exists (select 1 from app.push_subs u where u.account_id = d.account_id and u.active),
          'rating', case when d.rating_count > 0 then round(d.rating_sum::numeric / d.rating_count, 1) end,
          'rides', (select count(*) from app.rides z where z.driver_id = d.account_id and z.status = 'completed'),
          'fee', app.fee(d.vehicle), 'free_until', app.free_end(),
          'covered_until', app.covered_until(d.account_id), 'pay_day', app.pay_day(d.account_id),
          'paid_day', (select max(f.day) from app.daily_fees f where f.driver_id = d.account_id and f.amount > 0 and f.day >= app.today()),
          'created_at', ac.created_at) as x
        from app.drivers d join app.accounts ac on ac.id = d.account_id) s), '[]'::jsonb),
    'rides', coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
        select jsonb_build_object('id', r.id, 'created_at', r.created_at, 'status', r.status, 'vehicle', r.vehicle,
          'km', r.distance_km, 'price', r.price, 'dest', r.dest_label,
          'passenger', p.name, 'driver', dr.name, 'cancelled_by', r.cancelled_by, 'ended_by', r.ended_by, 'rating', r.rating) as x
        from app.rides r
        join app.accounts p on p.id = r.passenger_id
        left join app.accounts dr on dr.id = r.driver_id
        order by r.created_at desc limit 60) s), '[]'::jsonb));
end $$;

create or replace function public.admin_set_driver(p_token text, p_driver uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  if p_status not in ('pending','approved','suspended','removed') then raise exception 'BAD_INPUT'; end if;
  -- Valider un chauffeur après la fin du mois gratuit ne lui donne pas accès : il s'abonne d'abord. Retirer n'efface rien.
  update app.drivers set status = case when p_status = 'removed' then 'suspended' else p_status end,
    removed_at = case when p_status = 'removed' then now() end, online = case when p_status = 'approved' then online else false end
  where account_id = p_driver;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- Une course qu'on lui proposait repart tout de suite vers un autre chauffeur
  if p_status <> 'approved' then
    update app.rides set offer_expires_at = now() - interval '3 seconds' where offered_to = p_driver and status = 'offered';
  end if;
  return public.admin_state(p_token);
end $$;

-- Dernier jour du mois gratuit, le même pour tous. Après, un nouveau chauffeur s'abonne tout de suite, comme les anciens.
create or replace function public.admin_set_free_end(p_token text, p_date date)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  if p_date is null or p_date < app.sub_day() or p_date > app.today() + 366 then raise exception 'BAD_DATE'; end if;
  update app.meta set free_end = p_date where id = 1;
  return public.admin_state(p_token);
end $$;

-- Prolongation automatique du mois gratuit. À l'arrêt, la date du moment devient la date de fin
create or replace function public.admin_free_auto(p_token text, p_on boolean)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  if p_on is null then raise exception 'BAD_INPUT'; end if;
  update app.meta set free_end = app.free_end(), free_auto = p_on where id = 1;
  return public.admin_state(p_token);
end $$;

-- Abonnement reçu (p_paid) ou paiement annulé. p_day : jour affiché à l'administrateur, pour qu'un double appui ne compte qu'une fois
create or replace function public.admin_subscription(p_token text, p_driver uuid, p_day date, p_paid boolean default true)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; d app.drivers;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  select * into d from app.drivers where account_id = p_driver for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_paid then
    if p_day is null or p_day is distinct from app.pay_day(p_driver) then raise exception 'SUB_CHANGED'; end if;
    insert into app.daily_fees(driver_id, day, amount) values (p_driver, p_day, app.fee(d.vehicle))
    on conflict (driver_id, day) do update set amount = excluded.amount, paid_at = now();
    -- Valider l'abonnement d'un chauffeur retiré le réintègre ; rien d'autre ne le fait revenir tout seul
    update app.drivers set status = 'approved', removed_at = null where account_id = p_driver and removed_at is not null;
  else
    update app.daily_fees set amount = 0 where driver_id = p_driver and day = p_day and day >= app.today();
    if not found then raise exception 'SUB_CHANGED'; end if;
  end if;
  return public.admin_state(p_token);
end $$;

create or replace function public.admin_cancel_ride(p_token text, p_ride uuid)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  perform pg_advisory_xact_lock(4242);
  update app.rides set status = 'cancelled', cancelled_by = 'admin', offered_to = null, offer_expires_at = null,
    ended_at = now(), updated_at = now()
  where id = p_ride and status in ('searching','offered','accepted','arrived','in_progress');
  return public.admin_state(p_token);
end $$;

-- Connexion par numéro et mot de passe. Un échec est renvoyé comme réponse (et non comme erreur),
-- sinon la transaction serait annulée et l'essai raté ne serait pas compté.
create or replace function app.check_password(p_phone text, p_password text)
returns text language plpgsql security definer set search_path = app, pg_temp as $$
declare l app.admin_logins;
begin
  select * into l from app.admin_logins where phone = p_phone for update;
  if l.locked_until > now() then return 'LOCKED'; end if;
  -- même durée de calcul quand le numéro est inconnu
  if extensions.crypt(left(coalesce(p_password, ''), 72), coalesce(l.hash, '$2a$10$abcdefghijklmnopqrstuuOZ0kPp1fV7pVvJr6y0lq8mE1Q7o3J2K')) = l.hash then
    update app.admin_logins set fails = 0, locked_until = null where phone = p_phone;
    return 'OK';
  end if;
  update app.admin_logins set fails = case when fails >= 4 then 0 else fails + 1 end,
    locked_until = case when fails >= 4 then now() + interval '15 minutes' end where phone = p_phone;
  return 'WRONG';
end $$;

create or replace function app.lock_wait(p_phone text)
returns int language sql stable security definer set search_path = app, pg_temp as $$
  select greatest(1, ceil(extract(epoch from locked_until - now()) / 60))::int from app.admin_logins where phone = p_phone
$$;

create or replace function public.admin_login(p_token text, p_phone text, p_password text, p_keep boolean default false)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare v_phone text; v_res text; v_name text; v_code text; v_hash bytea; v_until timestamptz;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then raise exception 'AUTH'; end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(v_phone) = 11 and left(v_phone, 3) = '253' then v_phone := substr(v_phone, 4); end if;
  v_phone := '+253' || left(v_phone, 8);
  v_res := app.check_password(v_phone, p_password);
  if v_res = 'LOCKED' then return jsonb_build_object('ok', false, 'error', 'LOCKED', 'wait', app.lock_wait(v_phone)); end if;
  if v_res <> 'OK' then return jsonb_build_object('ok', false, 'error', 'WRONG_LOGIN'); end if;
  v_hash := sha256(convert_to(p_token, 'UTF8'));
  if exists (select 1 from app.accounts where token_hash = v_hash) then raise exception 'AUTH'; end if;
  select name into v_name from app.accounts where phone = v_phone and role = 'staff' order by created_at limit 1;
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from app.accounts where code = v_code);
  end loop;
  v_until := case when coalesce(p_keep, false) then null else now() + interval '12 hours' end;
  insert into app.accounts(token_hash, code, role, name, phone, is_admin, admin_until)
  values (v_hash, v_code, 'staff', coalesce(v_name, 'Administrateur'), v_phone, true, v_until);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_set_password(p_token text, p_new text, p_old text default null)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; v_res text; v_has boolean; v_low text := lower(coalesce(p_new, ''));
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  if char_length(v_low) < 8 or octet_length(p_new) > 72 or v_low ~ '^[0-9]+$' or v_low ~ '^(.)\1+$'
     or v_low ~ '(motdepasse|password|azerty|qwerty|adeeg|12345678)' or position(right(a.phone, 8) in regexp_replace(v_low, '\D', '', 'g')) > 0
  then return jsonb_build_object('ok', false, 'error', 'WEAK_PASSWORD'); end if;
  v_has := exists (select 1 from app.admin_logins where phone = a.phone and hash is not null);
  if v_has then
    v_res := app.check_password(a.phone, p_old);
    if v_res = 'LOCKED' then return jsonb_build_object('ok', false, 'error', 'LOCKED', 'wait', app.lock_wait(a.phone)); end if;
    if v_res <> 'OK' then return jsonb_build_object('ok', false, 'error', 'WRONG_PASSWORD'); end if;
    update app.accounts set is_admin = false where phone = a.phone and is_admin and id <> a.id; -- autres appareils déconnectés
  end if;
  insert into app.admin_logins(phone, hash) values (a.phone, extensions.crypt(p_new, extensions.gen_salt('bf', 10)))
  on conflict (phone) do update set hash = excluded.hash, fails = 0, locked_until = null, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_security(p_token text)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_build_object('phone', a.phone,
    'has_password', exists (select 1 from app.admin_logins where phone = a.phone and hash is not null),
    'devices', (select count(*) from app.accounts where phone = a.phone and is_admin and (admin_until is null or admin_until > now())));
end $$;

-- Déconnecter cet appareil, ou tous les autres (p_others)
create or replace function public.admin_logout(p_token text, p_others boolean default false)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  if not exists (select 1 from app.admin_logins where phone = a.phone and hash is not null) then raise exception 'NO_PASSWORD'; end if;
  if p_others then update app.accounts set is_admin = false where phone = a.phone and is_admin and id <> a.id;
  else update app.accounts set is_admin = false where id = a.id; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.list_places(p_token text default null)
returns jsonb language sql stable security definer set search_path = app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'lat', p.lat, 'lng', p.lng, 'base', p.base, 'hidden', p.hidden) order by p.name), '[]'::jsonb)
  from app.places p where p.removed_at is null
$$;

create or replace function public.admin_add_place(p_token text, p_name text, p_lat float8, p_lng float8)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; v_name text;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  v_name := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  if char_length(v_name) < 2 or char_length(v_name) > 50 then raise exception 'BAD_PLACE'; end if;
  if p_lat is null or p_lng is null or not app.in_dj(p_lat, p_lng) then raise exception 'OUT_OF_AREA'; end if;
  if (select count(*) from app.places) >= 500 then raise exception 'RATE_LIMIT'; end if;
  if exists (select 1 from app.places where removed_at is null and not hidden and lower(name) = lower(v_name)) then raise exception 'PLACE_EXISTS'; end if;
  insert into app.places(name, lat, lng) values (v_name, round(p_lat::numeric, 5), round(p_lng::numeric, 5));
  return public.list_places();
end $$;

-- Renommer, déplacer ou retirer un lieu : p_place = lieu ajouté, p_base = lieu de lieux.js
create or replace function public.admin_save_place(p_token text, p_place uuid, p_base text, p_name text, p_lat float8, p_lng float8, p_hidden boolean default false)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts; v_name text; v_lat float8; v_lng float8;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  v_name := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  if char_length(v_name) < 2 or char_length(v_name) > 50 then raise exception 'BAD_PLACE'; end if;
  if (p_place is null) = (p_base is null) or p_base !~ '^[a-z0-9]{1,30}$' then raise exception 'BAD_INPUT'; end if;
  if p_lat is null or p_lng is null or not app.in_dj(p_lat, p_lng) then raise exception 'OUT_OF_AREA'; end if;
  if exists (select 1 from app.places where removed_at is null and not hidden and lower(name) = lower(v_name)
             and id is distinct from p_place and (base is null or base is distinct from p_base)) then raise exception 'PLACE_EXISTS'; end if;
  v_lat := round(p_lat::numeric, 5); v_lng := round(p_lng::numeric, 5);
  if p_place is not null then
    update app.places set name = v_name, lat = v_lat, lng = v_lng where id = p_place and base is null and removed_at is null;
    if not found then raise exception 'BAD_INPUT'; end if;
  else
    update app.places set name = v_name, lat = v_lat, lng = v_lng, hidden = coalesce(p_hidden, false) where base = p_base and removed_at is null;
    if not found then
      if (select count(*) from app.places) >= 500 then raise exception 'RATE_LIMIT'; end if;
      insert into app.places(name, lat, lng, base, hidden) values (v_name, v_lat, v_lng, p_base, coalesce(p_hidden, false));
    end if;
  end if;
  return public.list_places();
end $$;

create or replace function public.admin_delete_place(p_token text, p_place uuid)
returns jsonb language plpgsql security definer set search_path = app, pg_temp as $$
declare a app.accounts;
begin
  a := app.auth(p_token);
  if not a.is_admin then raise exception 'NOT_ALLOWED'; end if;
  update app.places set removed_at = now() where id = p_place and removed_at is null;
  return public.list_places();
end $$;

-- Seules ces fonctions sont accessibles depuis l'application
revoke all on function public.admin_login(text, text, text, boolean) from public;
revoke all on function public.admin_set_password(text, text, text) from public;
revoke all on function public.admin_security(text) from public;
revoke all on function public.admin_logout(text, boolean) from public;
grant execute on function public.admin_login(text, text, text, boolean) to anon, authenticated;
grant execute on function public.admin_set_password(text, text, text) to anon, authenticated;
grant execute on function public.admin_security(text) to anon, authenticated;
grant execute on function public.admin_logout(text, boolean) to anon, authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
revoke all on function public.push_key(text) from public;
revoke all on function public.app_info(text) from public;
revoke all on function public.admin_set_free_end(text, date) from public;
revoke all on function public.admin_free_auto(text, boolean) from public;
revoke all on function public.save_push(text, text) from public;
revoke all on function public.driver_alert(text) from public;
revoke all on function public.test_push(text) from public;
grant execute on function public.push_key(text) to anon, authenticated;
grant execute on function public.app_info(text) to anon, authenticated;
grant execute on function public.admin_set_free_end(text, date) to anon, authenticated;
grant execute on function public.admin_free_auto(text, boolean) to anon, authenticated;
grant execute on function public.save_push(text, text) to anon, authenticated;
grant execute on function public.driver_alert(text) to anon, authenticated;
grant execute on function public.test_push(text) to anon, authenticated;
revoke all on function public.push_take() from public, anon, authenticated;
revoke all on function public.push_set_key(text, jsonb) from public, anon, authenticated;
revoke all on function public.push_done(bigint, int) from public, anon, authenticated;
grant execute on function public.push_take() to service_role;
grant execute on function public.push_set_key(text, jsonb) to service_role;
grant execute on function public.push_done(bigint, int) to service_role;
revoke all on function public.list_places(text) from public;
revoke all on function public.admin_add_place(text, text, float8, float8) from public;
revoke all on function public.admin_save_place(text, uuid, text, text, float8, float8, boolean) from public;
revoke all on function public.admin_delete_place(text, uuid) from public;
grant execute on function public.list_places(text) to anon, authenticated;
grant execute on function public.admin_add_place(text, text, float8, float8) to anon, authenticated;
grant execute on function public.admin_save_place(text, uuid, text, text, float8, float8, boolean) to anon, authenticated;
grant execute on function public.admin_delete_place(text, uuid) to anon, authenticated;
revoke all on function public.whoami(text) from public;
revoke all on function public.register(text, text, text, text, text, text, text, text) from public;
revoke all on function public.passenger_state(text, uuid, float8, float8) from public;
revoke all on function public.request_ride(text, text, float8, float8, text, float8, float8, text) from public;
revoke all on function public.passenger_cancel(text, uuid) from public;
revoke all on function public.passenger_finish(text, uuid) from public;
revoke all on function public.rate_ride(text, uuid, int) from public;
revoke all on function public.driver_poll(text, float8, float8, boolean) from public;
revoke all on function public.respond_offer(text, uuid, boolean) from public;
revoke all on function public.driver_action(text, uuid, text) from public;
revoke all on function public.my_rides(text) from public;
revoke all on function public.admin_state(text) from public;
revoke all on function public.admin_set_driver(text, uuid, text) from public;
revoke all on function public.admin_subscription(text, uuid, date, boolean) from public;
revoke all on function public.admin_cancel_ride(text, uuid) from public;
grant execute on function public.whoami(text) to anon, authenticated;
grant execute on function public.register(text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.passenger_state(text, uuid, float8, float8) to anon, authenticated;
grant execute on function public.request_ride(text, text, float8, float8, text, float8, float8, text) to anon, authenticated;
grant execute on function public.passenger_cancel(text, uuid) to anon, authenticated;
grant execute on function public.passenger_finish(text, uuid) to anon, authenticated;
grant execute on function public.rate_ride(text, uuid, int) to anon, authenticated;
grant execute on function public.driver_poll(text, float8, float8, boolean) to anon, authenticated;
grant execute on function public.respond_offer(text, uuid, boolean) to anon, authenticated;
grant execute on function public.driver_action(text, uuid, text) to anon, authenticated;
grant execute on function public.my_rides(text) to anon, authenticated;
grant execute on function public.admin_state(text) to anon, authenticated;
grant execute on function public.admin_set_driver(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_subscription(text, uuid, date, boolean) to anon, authenticated;
grant execute on function public.admin_cancel_ride(text, uuid) to anon, authenticated;
