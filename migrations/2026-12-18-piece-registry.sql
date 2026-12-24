-- KORE piece registry
-- ---------------------------------------------------------------------------
-- The registry is the record of every numbered KORE piece for its whole life.
--
--   editions            one fixed run (e.g. FORMME I, KORE Blue, 150 pieces).
--                       Once opened, its total can never rise. Ever.
--   member_pieces       one row per physical piece (already existed; extended).
--                       Each piece gets a public_token (the QR) and a serial
--                       (the barcode), minted when the edition is opened.
--   piece_events        the piece's life story: minted, sold, made, verified,
--                       dispatched, delivered, rebuilt, transferred...
--   ownership_history   every owner the piece has had, in order.
--   transfer_requests   owner asks to pass the piece on; KORE approves.
--   rebuild_requests    owner reports damage; the piece is rebuilt under the
--                       same number, build_count + 1.
--   scan_logs           every scan of the QR (anonymised).
--
-- Run after 2026-05-10-core-schema.sql. Safe to re-run.
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

-- 0) Orders: keep the buyer's email so pieces can sync to their space -------
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists registry_status text;   -- assigned | partial | no_edition
alter table public.orders add column if not exists registry_note text;
create index if not exists orders_customer_email_idx on public.orders (lower(customer_email));

-- 1) Editions ----------------------------------------------------------------
create table if not exists public.editions (
  id uuid primary key default gen_random_uuid(),
  product_slug text not null,
  product_number text not null default '001',
  name text not null,
  collection text not null default '',
  colorway text not null,
  colour_code text not null,
  total integer not null check (total > 0 and total <= 10000),
  locked boolean not null default true,
  notes text,
  opened_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (product_slug, colorway)
);
alter table public.editions enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='editions' and policyname='Editions are public') then
    create policy "Editions are public" on public.editions for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename='editions' and policyname='Service role write') then
    create policy "Service role write" on public.editions for all using (auth.role() = 'service_role');
  end if;
end $$;

-- Permanence: an edition's total can never go up, and an edition is never deleted
-- while it has pieces.
create or replace function public.kore_edition_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if new.total > old.total and old.locked then
      raise exception 'KORE permanence: edition % is locked at % pieces and can never grow.', old.name, old.total;
    end if;
    if new.total < (select count(*) from public.member_pieces where edition_id = old.id) then
      raise exception 'KORE permanence: edition % already has more pieces than %.', old.name, new.total;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.member_pieces where edition_id = old.id) then
      raise exception 'KORE permanence: edition % has pieces and cannot be deleted.', old.name;
    end if;
    return old;
  end if;
  return new;
end $$;
drop trigger if exists kore_edition_guard on public.editions;
create trigger kore_edition_guard before update or delete on public.editions
  for each row execute function public.kore_edition_guard();

-- 2) Pieces: extend member_pieces ---------------------------------------------
alter table public.member_pieces add column if not exists public_token text;
alter table public.member_pieces add column if not exists serial text;
alter table public.member_pieces add column if not exists edition_id uuid references public.editions (id);
alter table public.member_pieces add column if not exists product_slug text;
alter table public.member_pieces add column if not exists status text not null default 'available';
alter table public.member_pieces add column if not exists build_count integer not null default 1;
alter table public.member_pieces add column if not exists order_id uuid references public.orders (id) on delete set null;
alter table public.member_pieces add column if not exists buyer_email text;
alter table public.member_pieces add column if not exists assigned_at timestamptz;
alter table public.member_pieces add column if not exists claimed_at timestamptz;
alter table public.member_pieces add column if not exists scan_count integer not null default 0;
alter table public.member_pieces add column if not exists last_scanned_at timestamptz;

-- Every existing piece gets a token and a serial too.
update public.member_pieces
   set public_token = replace(replace(rtrim(encode(gen_random_bytes(9), 'base64'), '='), '+', '-'), '/', '_')
 where public_token is null;
update public.member_pieces
   set serial = 'KORE-' || coalesce(nullif(piece_number, ''), 'X') || '-' || upper(left(code, 8))
 where serial is null;
update public.member_pieces set status = 'owned' where user_id is not null and status = 'available';

create unique index if not exists member_pieces_public_token_key on public.member_pieces (public_token);
create unique index if not exists member_pieces_serial_key on public.member_pieces (serial);
create index if not exists member_pieces_edition_idx on public.member_pieces (edition_id, status);
create index if not exists member_pieces_buyer_email_idx on public.member_pieces (lower(buyer_email));
create index if not exists member_pieces_user_idx on public.member_pieces (user_id);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'member_pieces_status_check') then
    alter table public.member_pieces add constraint member_pieces_status_check check (status in (
      'available','assigned','in_atelier','made','verified','dispatched','owned',
      'rebuilding','transfer_pending','out_of_circulation'));
  end if;
end $$;

-- Permanence: no piece may be added past its edition's total; pieces are never
-- deleted once sold (retire them with status out_of_circulation instead).
create or replace function public.kore_piece_guard() returns trigger
language plpgsql as $$
declare
  ed record;
  n integer;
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
  if tg_op = 'UPDATE' and old.edition_id is not null and new.edition_number is distinct from old.edition_number then
    raise exception 'KORE permanence: a piece keeps its number for life.';
  end if;
  return new;
end $$;
drop trigger if exists kore_piece_guard on public.member_pieces;
create trigger kore_piece_guard before insert or update or delete on public.member_pieces
  for each row execute function public.kore_piece_guard();

-- 3) Life story -----------------------------------------------------------------
create table if not exists public.piece_events (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  kind text not null,           -- minted | sold | in_atelier | made | verified | dispatched | delivered | claimed | rebuild_requested | rebuilt | transfer_requested | transferred | retired | note
  note text,
  actor text,                   -- 'system', 'admin:<email>', 'owner'
  public boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists piece_events_piece_idx on public.piece_events (piece_id, created_at);
alter table public.piece_events enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='piece_events' and policyname='Service role write') then
    create policy "Service role write" on public.piece_events for all using (auth.role() = 'service_role');
  end if;
end $$;

create table if not exists public.ownership_history (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  email text,
  display_name text,
  via text not null default 'purchase',   -- purchase | transfer | claim | gift | legacy
  from_at timestamptz not null default now(),
  to_at timestamptz
);
create index if not exists ownership_history_piece_idx on public.ownership_history (piece_id, from_at);
alter table public.ownership_history enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='ownership_history' and policyname='Service role write') then
    create policy "Service role write" on public.ownership_history for all using (auth.role() = 'service_role');
  end if;
end $$;

create table if not exists public.transfer_requests (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  from_user uuid references auth.users (id) on delete set null,
  to_email text not null,
  price_ngn numeric,
  note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists transfer_requests_status_idx on public.transfer_requests (status, created_at);
alter table public.transfer_requests enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='transfer_requests' and policyname='Owner reads own') then
    create policy "Owner reads own" on public.transfer_requests for select using (auth.uid() = from_user);
  end if;
  if not exists (select 1 from pg_policies where tablename='transfer_requests' and policyname='Service role write') then
    create policy "Service role write" on public.transfer_requests for all using (auth.role() = 'service_role');
  end if;
end $$;

create table if not exists public.rebuild_requests (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  description text not null,
  status text not null default 'requested' check (status in ('requested','received','rebuilding','returned','declined')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rebuild_requests enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='rebuild_requests' and policyname='Owner reads own') then
    create policy "Owner reads own" on public.rebuild_requests for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename='rebuild_requests' and policyname='Service role write') then
    create policy "Service role write" on public.rebuild_requests for all using (auth.role() = 'service_role');
  end if;
end $$;

create table if not exists public.scan_logs (
  id bigserial primary key,
  piece_id uuid not null references public.member_pieces (id) on delete cascade,
  viewer_user uuid,
  is_owner boolean not null default false,
  ip_hash text,
  country text,
  created_at timestamptz not null default now()
);
create index if not exists scan_logs_piece_idx on public.scan_logs (piece_id, created_at);
alter table public.scan_logs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='scan_logs' and policyname='Service role write') then
    create policy "Service role write" on public.scan_logs for all using (auth.role() = 'service_role');
  end if;
end $$;

-- 4) Open an edition: creates the edition and mints every piece at once -----
-- Numbers 001..total. These are the only pieces that will ever exist.
drop function if exists public.kore_open_edition(text,text,text,text,text,integer,text,text);
create or replace function public.kore_open_edition(
  p_product_slug text, p_product_number text, p_name text, p_collection text,
  p_colorway text, p_total integer, p_material text default null, p_notes text default null,
  p_colour_code text default null
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  ed_id uuid;
  cc text;
  pad integer;
  i integer;
  pid uuid;
begin
  -- Colour code: given, or initials of a two-tone (Black / White -> BW),
  -- or the first three letters of a single colour (KORE Blue -> BLU).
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
    insert into public.member_pieces (
      code, public_token, serial, edition_id, product_slug, piece_name, piece_number,
      collection, edition_number, edition_total, colorway, material, status
    ) values (
      upper(encode(gen_random_bytes(5), 'hex')),
      replace(replace(rtrim(encode(gen_random_bytes(9), 'base64'), '='), '+', '-'), '/', '_'),
      'KORE-' || p_product_number || '-' || cc || '-' || lpad(i::text, pad, '0'),
      ed_id, p_product_slug, p_name, p_product_number, p_collection,
      lpad(i::text, pad, '0'), p_total, p_colorway, p_material, 'available'
    ) returning id into pid;
    insert into public.piece_events (piece_id, kind, note, actor)
    values (pid, 'minted', 'Number ' || lpad(i::text, pad, '0') || ' of ' || p_total || ' registered.', 'system');
  end loop;
  return ed_id;
end $$;
revoke all on function public.kore_open_edition(text,text,text,text,text,integer,text,text,text) from public, anon, authenticated;

-- 5) Assign pieces to a paid order -------------------------------------------
-- Called by the server right after a payment is confirmed. Idempotent: an order
-- that already has its pieces gets nothing new. Takes the lowest free number in
-- the matching edition; never mints a new one.
create or replace function public.kore_assign_pieces_for_order(p_order_id uuid)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  o record;
  it jsonb;
  qty integer;
  k integer;
  ed record;
  pc record;
  assigned integer := 0;
  wanted integer := 0;
  missing text := '';
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then return 0; end if;
  if exists (select 1 from public.member_pieces where order_id = p_order_id) then
    return (select count(*) from public.member_pieces where order_id = p_order_id);
  end if;

  for it in select * from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
    qty := greatest(1, coalesce((it->>'qty')::integer, 1));
    wanted := wanted + qty;
    select * into ed from public.editions
      where product_slug = it->>'slug'
        and lower(colorway) = lower(coalesce(it->>'color', colorway))
      order by opened_at limit 1;
    if not found then
      missing := missing || coalesce(it->>'slug','?') || ' / ' || coalesce(it->>'color','?') || ' has no open edition; ';
      continue;
    end if;
    for k in 1..qty loop
      select * into pc from public.member_pieces
        where edition_id = ed.id and status = 'available'
        order by edition_number limit 1
        for update skip locked;
      if not found then
        missing := missing || ed.name || ' ' || ed.colorway || ' is complete; ';
        exit;
      end if;
      update public.member_pieces set
        status = 'assigned', order_id = o.id, user_id = o.user_id,
        buyer_email = lower(o.customer_email), size = coalesce(it->>'size', size),
        assigned_at = now(), claimed_at = case when o.user_id is not null then now() else null end,
        unlocked_at = coalesce(unlocked_at, now())
      where id = pc.id;
      insert into public.piece_events (piece_id, kind, note, actor)
      values (pc.id, 'sold', 'Reserved for its first owner. Now going to the atelier.', 'system');
      insert into public.ownership_history (piece_id, user_id, email, via)
      values (pc.id, o.user_id, lower(o.customer_email), 'purchase');
      assigned := assigned + 1;
    end loop;
  end loop;

  update public.orders set
    registry_status = case when assigned = 0 then 'no_edition' when assigned < wanted then 'partial' else 'assigned' end,
    registry_note = nullif(missing, '')
  where id = o.id;
  return assigned;
end $$;
revoke all on function public.kore_assign_pieces_for_order(uuid) from public, anon, authenticated;

-- 6) Public counts per edition (for "in circulation" on the passport) --------
create or replace view public.edition_counts as
  select e.id as edition_id,
         e.total,
         count(p.*) filter (where p.status not in ('available','out_of_circulation')) as owned,
         count(p.*) filter (where p.status = 'available') as unsold,
         count(p.*) filter (where p.status = 'out_of_circulation') as retired
    from public.editions e
    left join public.member_pieces p on p.edition_id = e.id
   group by e.id, e.total;
