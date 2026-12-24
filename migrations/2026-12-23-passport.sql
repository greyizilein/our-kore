-- KORE digital passport and customer records
-- ---------------------------------------------------------------------------
-- Run after 2026-12-18-piece-registry.sql. Safe to re-run.
--
--   kore_ids, kore_members   one permanent KORE ID per customer
--   kore_devices             phones trusted by a member card
--   piece_events             now a sealed chain: each entry locks the one before
--   transfer_requests        offered -> accepted by the new owner -> approved
--   piece_heirs, piece_reports, piece_requests, quality_reports, fit_profiles
--   kore_flags, kore_audit, kore_messages, kore_attempts
--
-- Rules kept here, not only in the app, so no screen can break them:
--   * a KORE ID never changes and is never reissued
--   * a piece changes owner only through kore_complete_transfer (or a claim)
--   * history and the audit log can be added to, never edited or deleted
--   * customers cannot read or write these tables directly; the server does
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

-- 1) Who they are ------------------------------------------------------------
create table if not exists public.kore_ids (
  kore_id text primary key,
  issued_at timestamptz not null default now(),
  retired_at timestamptz
);

create table if not exists public.kore_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  kore_id text not null unique references public.kore_ids (kore_id),
  username text,
  username_changed_at timestamptz,
  show_public boolean not null default false,
  -- One of the site's house colours. Empty: the passport follows the site.
  passport_colour text check (passport_colour in ('kore','signal','maroon','ink','forest','clay','sky','plum')),
  -- What the ID card says about the person. Filled in by them, shown only to them.
  date_of_birth date check (date_of_birth >= '1900-01-01'),
  sex text check (sex in ('Female','Male')),
  city text check (char_length(city) <= 40),
  phone text,
  phone_confirmed_at timestamptz,
  phone_code_hash text,
  phone_code_expires_at timestamptz,
  state text not null default 'active' check (state in ('active','frozen')),
  card_version integer not null default 1,
  pin_hash text,
  pin_set_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- For databases that already ran an earlier copy of this file.
alter table public.kore_members add column if not exists date_of_birth date check (date_of_birth >= '1900-01-01');
alter table public.kore_members add column if not exists sex text check (sex in ('Female','Male'));
alter table public.kore_members add column if not exists city text check (char_length(city) <= 40);
create unique index if not exists kore_members_username_key on public.kore_members (lower(username));
create index if not exists kore_members_phone_idx on public.kore_members (phone);

create or replace function public.kore_id_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'KORE IDs are permanent: % cannot be removed.', old.kore_id;
  end if;
  if new.kore_id is distinct from old.kore_id then
    raise exception 'KORE IDs are permanent: % cannot change.', old.kore_id;
  end if;
  return new;
end $$;
drop trigger if exists kore_id_guard on public.kore_ids;
create trigger kore_id_guard before update or delete on public.kore_ids
  for each row execute function public.kore_id_guard();
drop trigger if exists kore_member_id_guard on public.kore_members;
create trigger kore_member_id_guard before update of kore_id on public.kore_members
  for each row execute function public.kore_id_guard();

create or replace function public.kore_create_member(p_user uuid, p_kore_id text)
returns public.kore_members
language plpgsql security definer set search_path = public as $$
declare m public.kore_members;
begin
  perform pg_advisory_xact_lock(hashtext('member:' || p_user::text));
  select * into m from public.kore_members where user_id = p_user;
  if found then return m; end if;
  insert into public.kore_ids (kore_id) values (p_kore_id);
  insert into public.kore_members (user_id, kore_id) values (p_user, p_kore_id) returning * into m;
  return m;
end $$;

-- Phones that have opened this member's space with the card and PIN.
create table if not exists public.kore_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique,
  label text not null default 'Phone',
  card_version integer not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days',
  revoked_at timestamptz
);
create index if not exists kore_devices_user_idx on public.kore_devices (user_id);

-- Sessions opened with a card. They never count as a fresh sign-in.
create table if not exists public.kore_card_sessions (
  session_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id uuid references public.kore_devices (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Signs out what a card opened: one phone, or every phone the card opened.
create or replace function public.kore_end_card_sessions(p_user uuid, p_device uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.kore_devices set revoked_at = now()
   where user_id = p_user and revoked_at is null and (p_device is null or id = p_device);
  delete from auth.sessions where id::text in (
    select session_id from public.kore_card_sessions where user_id = p_user and (p_device is null or device_id = p_device));
  get diagnostics n = row_count;
  return n;
end $$;

-- Someone inside a card session could set a new password and then sign in with it.
-- So a password changed while a card session is open proves nothing for a day;
-- an email link still does.
alter table public.kore_members add column if not exists password_changed_at timestamptz;
create or replace function public.kore_password_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.kore_card_sessions c join auth.sessions s on s.id::text = c.session_id where c.user_id = new.id) then
    update public.kore_members set password_changed_at = now() where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists kore_password_changed on auth.users;
create trigger kore_password_changed after update of encrypted_password on auth.users
  for each row when (old.encrypted_password is distinct from new.encrypted_password)
  execute function public.kore_password_changed();

-- Membership is set by a confirmed payment. The browser cannot set it.
create or replace function public.kore_profile_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then new.membership_tier := null;
    else new.membership_tier := old.membership_tier; end if;
  end if;
  return new;
end $$;
drop trigger if exists kore_profile_guard on public.profiles;
create trigger kore_profile_guard before insert or update on public.profiles
  for each row execute function public.kore_profile_guard();

alter table public.subscriptions add column if not exists renews_at timestamptz;

-- 2) Limits, alerts, audit, messages ------------------------------------------
create table if not exists public.kore_attempts (
  id bigserial primary key,
  key text not null,
  at timestamptz not null default now()
);
create index if not exists kore_attempts_key_idx on public.kore_attempts (key, at);

-- True while the key is under its limit. p_record also counts this attempt.
create or replace function public.kore_allow(p_key text, p_max integer, p_seconds integer, p_record boolean default true)
returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform pg_advisory_xact_lock(hashtext('attempt:' || p_key));
  delete from public.kore_attempts where key = p_key and at < now() - interval '30 days';
  select count(*) into n from public.kore_attempts
   where key = p_key and at > now() - make_interval(secs => p_seconds);
  if n >= p_max then return false; end if;
  if p_record then insert into public.kore_attempts (key) values (p_key); end if;
  return true;
end $$;

create table if not exists public.kore_flags (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  severity text not null default 'look' check (severity in ('look','act')),
  title text not null,
  detail text,
  member_id uuid references auth.users (id) on delete cascade,
  piece_id uuid references public.member_pieces (id) on delete cascade,
  order_id uuid references public.orders (id) on delete cascade,
  dedupe text not null unique,
  hits integer not null default 1,
  status text not null default 'open' check (status in ('open','closed')),
  closed_by text,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index if not exists kore_flags_open_idx on public.kore_flags (status, last_at desc);

create table if not exists public.kore_audit (
  id bigserial primary key,
  at timestamptz not null default clock_timestamp(),
  actor text not null,
  action text not null,
  subject text,
  detail jsonb not null default '{}'::jsonb,
  prev_hash text,
  hash text
);
create or replace function public.kore_audit_seal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('kore_audit'));
  new.id := nextval('public.kore_audit_id_seq');
  new.at := clock_timestamp();
  select hash into new.prev_hash from public.kore_audit order by id desc limit 1;
  new.hash := encode(sha256(convert_to(jsonb_build_array(
    coalesce(new.prev_hash, ''), new.id, extract(epoch from new.at)::text, new.actor, new.action,
    coalesce(new.subject, ''), new.detail)::text, 'UTF8')), 'hex');
  return new;
end $$;
drop trigger if exists kore_audit_seal on public.kore_audit;
create trigger kore_audit_seal before insert on public.kore_audit
  for each row execute function public.kore_audit_seal();
create or replace function public.kore_no_edit() returns trigger
language plpgsql as $$
begin raise exception 'KORE records can be added to, never changed or removed.'; end $$;
drop trigger if exists kore_audit_fixed on public.kore_audit;
create trigger kore_audit_fixed before update or delete on public.kore_audit
  for each row execute function public.kore_no_edit();
drop trigger if exists kore_audit_fixed_all on public.kore_audit;
create trigger kore_audit_fixed_all before truncate on public.kore_audit
  for each statement execute function public.kore_no_edit();

create or replace function public.kore_verify_audit() returns table (ok boolean, entries bigint, broken_id bigint)
language plpgsql security definer set search_path = public as $$
declare r record; prev text := null; n bigint := 0;
begin
  for r in select * from public.kore_audit order by id loop
    n := n + 1;
    if r.prev_hash is distinct from prev or r.hash is distinct from encode(sha256(convert_to(jsonb_build_array(
      coalesce(r.prev_hash, ''), r.id, extract(epoch from r.at)::text, r.actor, r.action,
      coalesce(r.subject, ''), r.detail)::text, 'UTF8')), 'hex') then
      return query select false, n, r.id; return;
    end if;
    prev := r.hash;
  end loop;
  return query select true, n, null::bigint;
end $$;

-- Every message the house owes a customer. Sent when an account is connected.
create table if not exists public.kore_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')),
  recipient text not null,
  subject text not null default '',
  body text not null,
  status text not null default 'waiting' check (status in ('waiting','sent','failed')),
  attempts integer not null default 0,
  error text,
  dedupe text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists kore_messages_status_idx on public.kore_messages (status, created_at);

-- 3) Orders --------------------------------------------------------------------
create sequence if not exists public.kore_receipt_seq;
alter table public.orders add column if not exists receipt_no bigint;
alter table public.orders alter column receipt_no set default nextval('public.kore_receipt_seq');
update public.orders set receipt_no = nextval('public.kore_receipt_seq') where receipt_no is null;
create unique index if not exists orders_receipt_no_key on public.orders (receipt_no);
alter table public.orders add column if not exists payment_check text;       -- ok | mismatch
alter table public.orders add column if not exists fit_version integer;
alter table public.orders add column if not exists courier text;
alter table public.orders add column if not exists tracking text;
alter table public.orders add column if not exists stage_at jsonb not null default '{}'::jsonb;

-- 4) Pieces ----------------------------------------------------------------------
alter table public.member_pieces add column if not exists ownership_epoch integer not null default 1;
alter table public.member_pieces add column if not exists code_hash text;
alter table public.member_pieces add column if not exists code_version integer not null default 1;
alter table public.member_pieces add column if not exists code_printed_at timestamptz;
alter table public.member_pieces add column if not exists held_until timestamptz;
alter table public.member_pieces add column if not exists hold_ref text;
alter table public.member_pieces add column if not exists frozen_at timestamptz;
alter table public.member_pieces add column if not exists frozen_reason text;
alter table public.member_pieces add column if not exists tag_checked_at timestamptz;
create unique index if not exists member_pieces_code_hash_key on public.member_pieces (code_hash);
create index if not exists member_pieces_hold_idx on public.member_pieces (hold_ref);

-- Private codes are never kept in readable form.
update public.member_pieces set
  code_hash = 'legacy:' || encode(sha256(convert_to(upper(code), 'UTF8')), 'hex'),
  code = 'sealed:' || id::text
where code not like 'sealed:%';

-- Owners read their pieces through the server, which leaves out the house's own notes.
drop policy if exists "Owner or service role" on public.member_pieces;

create or replace function public.kore_piece_guard() returns trigger
language plpgsql set search_path = public as $$
declare ed record; n integer;
begin
  if tg_op = 'INSERT' and new.edition_id is not null then
    select * into ed from public.editions where id = new.edition_id for update;
    select count(*) into n from public.member_pieces where edition_id = new.edition_id;
    if n >= ed.total then
      raise exception 'KORE permanence: edition % is complete at % pieces.', ed.name, ed.total;
    end if;
  end if;
  if tg_op = 'DELETE' then
    if old.edition_id is not null and old.status <> 'available' then
      raise exception 'KORE permanence: piece % has left the house and cannot be deleted. Mark it out_of_circulation.', old.serial;
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if old.edition_id is not null and (new.edition_number is distinct from old.edition_number
        or new.edition_id is distinct from old.edition_id or new.serial is distinct from old.serial
        or new.public_token is distinct from old.public_token) then
      raise exception 'KORE permanence: a piece keeps its number and its code for life.';
    end if;
    if old.edition_id is not null and new.status = 'available' and old.status <> 'available' then
      raise exception 'KORE permanence: a sold piece cannot go back on sale.';
    end if;
    -- Ownership moves only inside the functions below, which name the piece they are moving.
    if old.user_id is not null and new.user_id is distinct from old.user_id
        and coalesce(current_setting('kore.moving', true), '') <> old.id::text then
      raise exception 'KORE ownership: piece % can only change hands through an approved transfer.', old.serial;
    end if;
  end if;
  return new;
end $$;

-- 5) Sealed history ------------------------------------------------------------------
alter table public.piece_events add column if not exists seq integer;
alter table public.piece_events add column if not exists prev_hash text;
alter table public.piece_events add column if not exists hash text;

create or replace function public.kore_event_hash(e public.piece_events) returns text
language sql stable set search_path = public as $$
  select encode(sha256(convert_to(jsonb_build_array(
    coalesce(e.prev_hash, ''), e.piece_id, e.seq, e.kind, coalesce(e.note, ''), coalesce(e.actor, ''),
    e.public, extract(epoch from e.created_at)::text)::text, 'UTF8')), 'hex');
$$;

drop trigger if exists kore_event_fixed on public.piece_events;
do $$
declare p uuid; r public.piece_events; n integer; prev text;
begin
  for p in select distinct piece_id from public.piece_events where hash is null loop
    n := 0; prev := null;
    for r in select * from public.piece_events where piece_id = p order by created_at, id loop
      n := n + 1; r.seq := n; r.prev_hash := prev;
      prev := public.kore_event_hash(r);
      update public.piece_events set seq = r.seq, prev_hash = r.prev_hash, hash = prev where id = r.id;
    end loop;
  end loop;
end $$;
create unique index if not exists piece_events_seq_key on public.piece_events (piece_id, seq);

create or replace function public.kore_event_seal() returns trigger
language plpgsql security definer set search_path = public as $$
declare last record;
begin
  perform pg_advisory_xact_lock(hashtext('piece:' || new.piece_id::text));
  select seq, hash into last from public.piece_events where piece_id = new.piece_id order by seq desc limit 1;
  new.created_at := clock_timestamp();
  new.seq := coalesce(last.seq, 0) + 1;
  new.prev_hash := last.hash;
  new.hash := public.kore_event_hash(new);
  return new;
end $$;
drop trigger if exists kore_event_seal on public.piece_events;
create trigger kore_event_seal before insert on public.piece_events
  for each row execute function public.kore_event_seal();

create or replace function public.kore_event_fixed() returns trigger
language plpgsql set search_path = public as $$
begin
  -- An unsold piece may still be removed with its history; nothing else may.
  if tg_op = 'DELETE' and not exists (select 1 from public.member_pieces where id = old.piece_id) then
    return old;
  end if;
  raise exception 'KORE history can be added to, never changed or removed.';
end $$;
create trigger kore_event_fixed before update or delete on public.piece_events
  for each row execute function public.kore_event_fixed();

create or replace function public.kore_verify_chain(p_piece uuid)
returns table (ok boolean, entries integer, head text, head_seq integer, broken_seq integer)
language plpgsql security definer set search_path = public as $$
declare r public.piece_events; prev text := null; n integer := 0;
begin
  for r in select * from public.piece_events where piece_id = p_piece order by seq loop
    n := n + 1;
    if r.seq <> n or r.prev_hash is distinct from prev or r.hash is distinct from public.kore_event_hash(r) then
      return query select false, n, prev, n - 1, r.seq; return;
    end if;
    prev := r.hash;
  end loop;
  return query select true, n, prev, n, null::integer;
end $$;

-- The server signs the latest entry with a key the database never sees, so a
-- history rewritten from inside the database still fails.
create table if not exists public.piece_seals (
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  seq integer not null,
  hash text not null,
  signature text not null,
  created_at timestamptz not null default now(),
  primary key (piece_id, seq)
);

-- 6) Owners ------------------------------------------------------------------------------
alter table public.ownership_history add column if not exists price_ngn numeric;
alter table public.ownership_history add column if not exists initials text;
alter table public.ownership_history add column if not exists kore_id text;

alter table public.transfer_requests add column if not exists kind text not null default 'sale';
alter table public.transfer_requests add column if not exists to_user uuid references auth.users (id) on delete set null;
alter table public.transfer_requests add column if not exists to_shown text;
alter table public.transfer_requests add column if not exists accepted_at timestamptz;
alter table public.transfer_requests add column if not exists expires_at timestamptz not null default now() + interval '14 days';
alter table public.transfer_requests add column if not exists started_by text not null default 'owner';
alter table public.transfer_requests drop constraint if exists transfer_requests_status_check;
update public.transfer_requests set status = 'offered' where status = 'pending';
alter table public.transfer_requests alter column status set default 'offered';
alter table public.transfer_requests add constraint transfer_requests_status_check
  check (status in ('offered','accepted','approved','rejected','declined','cancelled','expired'));
alter table public.transfer_requests drop constraint if exists transfer_requests_kind_check;
alter table public.transfer_requests add constraint transfer_requests_kind_check check (kind in ('sale','gift','inheritance'));
create unique index if not exists transfer_requests_one_open on public.transfer_requests (piece_id)
  where status in ('offered','accepted');

create or replace function public.kore_complete_transfer(p_transfer uuid, p_admin text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare t record; p record; m record;
begin
  select * into t from public.transfer_requests where id = p_transfer for update;
  if not found or t.status <> 'accepted' then
    raise exception 'The new owner has to accept before KORE can approve this transfer.';
  end if;
  if t.to_user is null then raise exception 'The new owner no longer has an account.'; end if;
  select * into p from public.member_pieces where id = t.piece_id for update;
  if p.user_id is distinct from t.from_user then raise exception 'This piece has a different owner now.'; end if;
  if p.frozen_at is not null then raise exception 'This piece is reported lost or stolen and cannot change hands.'; end if;
  if p.status <> 'transfer_pending' then raise exception 'This piece is not waiting to change hands.'; end if;
  select * into m from public.kore_members where user_id = t.to_user;
  if not found or m.phone_confirmed_at is null or m.state <> 'active' then
    raise exception 'The new owner has not confirmed who they are.';
  end if;

  perform set_config('kore.moving', p.id::text, true);
  update public.ownership_history set to_at = now() where piece_id = p.id and to_at is null;
  insert into public.ownership_history (piece_id, user_id, email, via, price_ngn, kore_id)
  values (p.id, t.to_user, t.to_email,
          case t.kind when 'sale' then 'transfer' else t.kind end, t.price_ngn, m.kore_id);
  update public.member_pieces set
    user_id = t.to_user, buyer_email = t.to_email, status = 'owned', claimed_at = now(),
    ownership_epoch = ownership_epoch + 1, code_version = code_version + 1, code_hash = null,
    code_printed_at = null, updated_at = now()
  where id = p.id;
  perform set_config('kore.moving', '', true);
  delete from public.piece_heirs where piece_id = p.id;
  update public.transfer_requests set status = 'approved', decided_at = now(), decided_by = p_admin where id = t.id;
  insert into public.piece_events (piece_id, kind, note, actor) values (p.id, 'transferred',
    case t.kind when 'gift' then 'Given to a new owner. Approved by KORE.'
                when 'inheritance' then 'Passed down to a new owner. Approved by KORE.'
                else 'Sold to a new owner. Approved by KORE.' end, 'house');
  return p.id;
end $$;

create table if not exists public.piece_heirs (
  piece_id uuid primary key references public.member_pieces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  heir_name text not null,
  heir_email text not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.piece_reports (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('lost','stolen')),
  detail text,
  status text not null default 'open' check (status in ('open','found','closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

-- 7) Care: rebuild photos, quality reports, measurements ------------------------------
alter table public.rebuild_requests add column if not exists photos text[] not null default '{}';
create table if not exists public.quality_reports (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid references public.member_pieces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  description text not null,
  photos text[] not null default '{}',
  status text not null default 'open' check (status in ('open','looking','answered')),
  answer text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
do $$ begin
  insert into storage.buckets (id, name, public) values ('care', 'care', false) on conflict (id) do nothing;
exception when undefined_table or invalid_schema_name then null; end $$;

create table if not exists public.fit_profiles (
  user_id uuid not null references auth.users (id) on delete cascade,
  version integer not null,
  fit jsonb not null,
  warnings text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, version)
);
create or replace function public.kore_save_fit(p_user uuid, p_fit jsonb, p_warnings text[]) returns integer
language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  perform pg_advisory_xact_lock(hashtext('fit:' || p_user::text));
  select coalesce(max(version), 0) + 1 into v from public.fit_profiles where user_id = p_user;
  insert into public.fit_profiles (user_id, version, fit, warnings) values (p_user, v, p_fit, p_warnings);
  return v;
end $$;

-- 8) Requests and invitations (off until site_settings 'releases' says invite) ----------
create table if not exists public.piece_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_slug text not null,
  colorway text not null,
  note text,
  status text not null default 'requested' check (status in ('requested','invited','declined','used')),
  invited_until timestamptz,
  decided_by text,
  created_at timestamptz not null default now(),
  unique (user_id, product_slug, colorway)
);

-- 9) Holds and assignment ------------------------------------------------------------------
-- A number is held for one payment. Nobody has to release it: once the time is
-- up it is simply free again.
create or replace function public.kore_hold_pieces(
  p_ref text, p_items jsonb, p_minutes integer, p_user uuid default null, p_email text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; ed record; qty integer; n integer; got jsonb := '[]'::jsonb; until_at timestamptz; nums text[];
begin
  until_at := now() + make_interval(mins => p_minutes);
  -- One live hold per person: starting again gives the earlier numbers back.
  update public.member_pieces set held_until = null, hold_ref = null
   where status = 'available' and held_until > now()
     and split_part(hold_ref, '#', 2) = coalesce(p_user::text, lower(p_email), p_ref);
  for it in select * from jsonb_array_elements(p_items) order by value->>'slug', value->>'color' loop
    qty := greatest(1, coalesce((it->>'qty')::integer, 1));
    select * into ed from public.editions
      where product_slug = it->>'slug' and lower(colorway) = lower(coalesce(it->>'color', colorway))
      order by opened_at limit 1 for update;
    if not found then
      got := got || jsonb_build_object('slug', it->>'slug', 'color', it->>'color', 'numbers', null);
      continue;
    end if;
    with pick as (
      select id from public.member_pieces
       where edition_id = ed.id and status = 'available' and (held_until is null or held_until < now())
       order by edition_number limit qty
    ), upd as (
      update public.member_pieces m set held_until = until_at,
             hold_ref = p_ref || '#' || coalesce(p_user::text, lower(p_email), p_ref)
        from pick where m.id = pick.id returning m.edition_number
    ) select array_agg(edition_number order by edition_number), count(*) into nums, n from upd;
    if n < qty then
      raise exception 'KORE_COMPLETE: % % has no free number left.', ed.name, ed.colorway;
    end if;
    got := got || jsonb_build_object('slug', it->>'slug', 'color', it->>'color', 'numbers', to_jsonb(nums), 'total', ed.total);
  end loop;
  return jsonb_build_object('until', until_at, 'pieces', got);
end $$;

create or replace function public.kore_assign_pieces_for_order(p_order_id uuid)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  o record; it jsonb; qty integer; k integer; ed record; pc record;
  assigned integer := 0; wanted integer := 0; missing text := ''; kid text;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.status = 'review' then return 0; end if;
  if exists (select 1 from public.member_pieces where order_id = p_order_id) then
    return (select count(*) from public.member_pieces where order_id = p_order_id);
  end if;
  select kore_id into kid from public.kore_members where user_id = o.user_id;

  for it in select * from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) order by value->>'slug', value->>'color' loop
    qty := greatest(1, coalesce((it->>'qty')::integer, 1));
    wanted := wanted + qty;
    select * into ed from public.editions
      where product_slug = it->>'slug' and lower(colorway) = lower(coalesce(it->>'color', colorway))
      order by opened_at limit 1 for update;
    if not found then
      missing := missing || coalesce(it->>'slug','?') || ' / ' || coalesce(it->>'color','?') || ' has no open edition; ';
      continue;
    end if;
    for k in 1..qty loop
      -- This payment's own held numbers first, then the lowest free one.
      select * into pc from public.member_pieces
        where edition_id = ed.id and status = 'available'
          and (held_until is null or held_until < now() or hold_ref like o.payment_ref || '#%')
        order by (hold_ref like o.payment_ref || '#%') desc nulls last, edition_number limit 1 for update;
      if not found then
        missing := missing || ed.name || ' ' || ed.colorway || ' is complete; ';
        exit;
      end if;
      update public.member_pieces set
        status = 'assigned', order_id = o.id, user_id = o.user_id, held_until = null, hold_ref = null,
        buyer_email = lower(o.customer_email), size = coalesce(it->>'size', size),
        assigned_at = now(), claimed_at = case when o.user_id is not null then now() end,
        unlocked_at = coalesce(unlocked_at, now())
      where id = pc.id;
      insert into public.piece_events (piece_id, kind, note, actor)
      values (pc.id, 'sold', 'Reserved for its first owner.', 'system');
      insert into public.ownership_history (piece_id, user_id, email, via, price_ngn, kore_id)
      values (pc.id, o.user_id, lower(o.customer_email), 'purchase', (it->>'price')::numeric / 100, kid);
      assigned := assigned + 1;
    end loop;
  end loop;

  update public.orders set
    registry_status = case when assigned = 0 then 'no_edition' when assigned < wanted then 'partial' else 'assigned' end,
    registry_note = nullif(missing, '')
  where id = o.id;
  return assigned;
end $$;

-- Codes are made by the server when a card is printed, so minting stores none.
create or replace function public.kore_open_edition(
  p_product_slug text, p_product_number text, p_name text, p_collection text,
  p_colorway text, p_total integer, p_material text default null, p_notes text default null,
  p_colour_code text default null
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare ed_id uuid; cc text; pad integer; i integer; pid uuid;
begin
  cc := upper(nullif(trim(coalesce(p_colour_code, '')), ''));
  if cc is null then
    cc := trim(regexp_replace(p_colorway, 'kore', '', 'gi'));
    if cc ~ '[ /]' and array_length(regexp_split_to_array(trim(regexp_replace(cc, '[^A-Za-z ]', ' ', 'g')), '\s+'), 1) > 1 then
      cc := upper((select string_agg(left(w, 1), '') from regexp_split_to_table(trim(regexp_replace(cc, '[^A-Za-z ]', ' ', 'g')), '\s+') w));
    else
      cc := upper(left(regexp_replace(cc, '[^A-Za-z]', '', 'g'), 3));
    end if;
  end if;
  if cc = '' then cc := 'STD'; end if;
  insert into public.editions (product_slug, product_number, name, collection, colorway, colour_code, total, notes)
  values (p_product_slug, p_product_number, p_name, p_collection, p_colorway, cc, p_total, p_notes)
  returning id into ed_id;
  pad := greatest(3, length(p_total::text));
  for i in 1..p_total loop
    pid := gen_random_uuid();
    insert into public.member_pieces (
      id, code, public_token, serial, edition_id, product_slug, piece_name, piece_number,
      collection, edition_number, edition_total, colorway, material, status
    ) values (
      pid, 'sealed:' || pid::text,
      translate(rtrim(encode(gen_random_bytes(16), 'base64'), '='), '+/', '-_'),
      'KORE-' || p_product_number || '-' || cc || '-' || lpad(i::text, pad, '0'),
      ed_id, p_product_slug, p_name, p_product_number, p_collection,
      lpad(i::text, pad, '0'), p_total, p_colorway, p_material, 'available'
    );
    insert into public.piece_events (piece_id, kind, note, actor)
    values (pid, 'minted', 'Number ' || lpad(i::text, pad, '0') || ' of ' || p_total || ' registered.', 'system');
  end loop;
  return ed_id;
end $$;

-- 10) Leaving KORE: the person goes, the piece's history stays ------------------------------
create or replace function public.kore_release_member(p_user uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare p record; n integer := 0;
begin
  if exists (select 1 from public.transfer_requests where status in ('offered','accepted') and (from_user = p_user or to_user = p_user)) then
    raise exception 'Finish or cancel your open transfer first.';
  end if;
  if exists (select 1 from public.member_pieces where user_id = p_user and status not in ('owned','out_of_circulation')) then
    raise exception 'A piece is still being made, delivered or rebuilt. You can close your account once it is with you.';
  end if;
  for p in select id from public.member_pieces where user_id = p_user for update loop
    perform set_config('kore.moving', p.id::text, true);
    update public.member_pieces set user_id = null, buyer_email = null, claimed_at = null,
      ownership_epoch = ownership_epoch + 1 where id = p.id;
    n := n + 1;
  end loop;
  perform set_config('kore.moving', '', true);
  update public.ownership_history set to_at = coalesce(to_at, now()), user_id = null, email = null, display_name = null, kore_id = null
   where user_id = p_user;
  update public.orders set user_id = null, customer_email = null, address_json = '{}'::jsonb where user_id = p_user;
  update public.transfer_requests set from_user = null where from_user = p_user;
  update public.transfer_requests set to_user = null, to_email = 'removed' where to_user = p_user;
  update public.scan_logs set viewer_user = null where viewer_user = p_user;
  update public.kore_ids set retired_at = now()
   where kore_id = (select kore_id from public.kore_members where user_id = p_user);
  return n;
end $$;

-- 11) Scans ------------------------------------------------------------------------------------
alter table public.scan_logs add column if not exists live boolean not null default false;
create or replace function public.kore_log_scan(
  p_piece uuid, p_viewer uuid, p_owner boolean, p_ip_hash text, p_country text, p_live boolean
) returns table (scans_24h bigint, places_7d bigint)
language plpgsql security definer set search_path = public as $$
begin
  insert into public.scan_logs (piece_id, viewer_user, is_owner, ip_hash, country, live)
  values (p_piece, p_viewer, p_owner, p_ip_hash, p_country, p_live);
  update public.member_pieces set scan_count = scan_count + 1, last_scanned_at = now() where id = p_piece;
  return query select
    (select count(*) from public.scan_logs where piece_id = p_piece and not is_owner and not live and created_at > now() - interval '24 hours'),
    (select count(distinct country) from public.scan_logs where piece_id = p_piece and not is_owner and country is not null and created_at > now() - interval '7 days');
end $$;

-- 12) Who may read what -------------------------------------------------------------------------
-- Editions name unreleased pieces and colours, so they are for the house only.
drop policy if exists "Editions are public" on public.editions;
create or replace view public.edition_counts as
  select e.id as edition_id, e.total,
         count(p.*) filter (where p.status not in ('available','out_of_circulation')) as owned,
         count(p.*) filter (where p.status = 'available') as unsold,
         count(p.*) filter (where p.status = 'out_of_circulation') as retired
    from public.editions e left join public.member_pieces p on p.edition_id = e.id
   group by e.id, e.total;
revoke all on public.edition_counts from anon, authenticated;
drop policy if exists "Owner reads own" on public.transfer_requests;
drop policy if exists "Owner reads own" on public.rebuild_requests;

-- The private knowledge base and unreleased products were readable by anyone.
drop policy if exists "Public read" on public.site_content;
create policy "Public read" on public.site_content for select
  using (key not in ('knowledge:private', 'catalog.products'));

-- The site reads products through the server, which knows what is on release and for whom.
drop policy if exists "Public read active" on public.products;

do $$
declare t text; f record;
begin
  foreach t in array array['kore_ids','kore_members','kore_devices','kore_card_sessions','kore_attempts','kore_flags',
    'kore_audit','kore_messages','piece_seals','piece_heirs','piece_reports','quality_reports','fit_profiles','piece_requests',
    'editions','member_pieces','piece_events','ownership_history','transfer_requests','rebuild_requests','scan_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  grant usage, select on all sequences in schema public to service_role;
  grant select on public.edition_counts to service_role;
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'kore\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
-- Trigger functions still have to run for a customer saving their own profile.
grant execute on function public.kore_profile_guard() to authenticated;

-- Finding an account by email without listing everyone.
create or replace function public.kore_user_by_email(p_email text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;
revoke all on function public.kore_user_by_email(text) from public, anon, authenticated;
grant execute on function public.kore_user_by_email(text) to service_role;

-- Emptying a whole table skips the row rules above, so it is refused on its own.
create or replace function public.kore_no_truncate() returns trigger
language plpgsql set search_path = public as $$
begin
  raise exception '% can never be emptied.', tg_table_name;
end $$;
do $$
declare t text;
begin
  foreach t in array array['kore_ids','piece_events','ownership_history','kore_audit','editions','member_pieces'] loop
    execute format('drop trigger if exists kore_no_truncate on public.%I', t);
    execute format('create trigger kore_no_truncate before truncate on public.%I for each statement execute function public.kore_no_truncate()', t);
  end loop;
end $$;
