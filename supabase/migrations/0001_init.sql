-- ITSSN Team A MVP: Schema, RLS, Realtime, and RPCs

-- 1. Restaurants & static/curated data
create table if not exists public.restaurants (
  id text primary key,
  name text not null,
  image_url text,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  price_min integer not null,
  price_max integer not null,
  rating numeric(2,1),
  avg_serve_min integer, -- nullable: null => "Chưa xác định"
  avg_eat_min integer,   -- nullable: null => "Chưa xác định"
  verified boolean not null default false,
  source text,
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id text primary key,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  name text not null,
  price integer not null,
  description text,
  image_url text,
  verified boolean not null default false
);

create table if not exists public.reviews (
  id text primary key,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  author text not null,
  rating numeric(2,1) not null,
  content text not null,
  source text,
  verified boolean not null default false
);

create table if not exists public.crowd_info (
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  time_slot text not null, -- e.g. '11:30-12:00'
  level text not null check (level in ('low', 'medium', 'high')),
  est_wait_min integer,
  source text not null,
  reliable boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, time_slot)
);

-- 2. Group dining & voting
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  creator_id uuid not null,
  status text not null default 'voting' check (status in ('voting', 'decided')),
  decided_restaurant_id text references public.restaurants(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null,
  nickname text not null,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.group_candidates (
  group_id uuid not null references public.groups(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  added_by uuid not null,
  added_at timestamptz not null default now(),
  primary key (group_id, restaurant_id)
);

create table if not exists public.votes (
  group_id uuid not null,
  user_id uuid not null,
  restaurant_id text not null,
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id),
  foreign key (group_id, restaurant_id)
    references public.group_candidates(group_id, restaurant_id)
    on delete cascade
);

-- 3. RLS Policies
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.reviews enable row level security;
alter table public.crowd_info enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_candidates enable row level security;
alter table public.votes enable row level security;

-- Public read for restaurant data
create policy "Public read restaurants" on public.restaurants for select using (true);
create policy "Public read menu_items" on public.menu_items for select using (true);
create policy "Public read reviews" on public.reviews for select using (true);
create policy "Public read crowd_info" on public.crowd_info for select using (true);

-- Helper to check membership without RLS recursion
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = auth.uid()
  );
$$;

-- Group tables: only members can read
create policy "Members read groups" on public.groups
  for select using (public.is_group_member(id));

create policy "Members read group_members" on public.group_members
  for select using (public.is_group_member(group_id));

create policy "Members read group_candidates" on public.group_candidates
  for select using (public.is_group_member(group_id));

create policy "Members read votes" on public.votes
  for select using (public.is_group_member(group_id));

-- 4. RPC Functions (server-side validation & atomic writes)

-- Helper to generate readable 6-char room code (no 0/O, 1/I/L)
create or replace function public.generate_group_code()
returns text
language plpgsql
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i integer;
begin
  for i in 1..6 loop
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.create_group(p_name text, p_nickname text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_group public.groups;
  v_attempts integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if trim(coalesce(p_name, '')) = '' or trim(coalesce(p_nickname, '')) = '' then
    raise exception 'Group name and nickname are required';
  end if;

  loop
    v_attempts := v_attempts + 1;
    v_code := public.generate_group_code();
    begin
      insert into public.groups (code, name, creator_id)
      values (v_code, trim(p_name), v_uid)
      returning * into v_group;
      exit;
    exception when unique_violation then
      if v_attempts >= 10 then
        raise exception 'Could not generate unique group code';
      end if;
    end;
  end loop;

  insert into public.group_members (group_id, user_id, nickname)
  values (v_group.id, v_uid, trim(p_nickname))
  on conflict (group_id, user_id) do nothing;

  return v_group;
end;
$$;

create or replace function public.join_group(p_code text, p_nickname text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group public.groups;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_group
  from public.groups
  where code = upper(trim(coalesce(p_code, '')));

  if v_group.id is null then
    raise exception 'GROUP_NOT_FOUND';
  end if;

  if trim(coalesce(p_nickname, '')) = '' then
    raise exception 'Nickname is required';
  end if;

  insert into public.group_members (group_id, user_id, nickname)
  values (v_group.id, v_uid, trim(p_nickname))
  on conflict (group_id, user_id) do nothing;

  return v_group;
end;
$$;

create or replace function public.add_candidate(p_group_id uuid, p_restaurant_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group';
  end if;

  insert into public.group_candidates (group_id, restaurant_id, added_by)
  values (p_group_id, p_restaurant_id, v_uid)
  on conflict (group_id, restaurant_id) do nothing;
end;
$$;

create or replace function public.cast_vote(p_group_id uuid, p_restaurant_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group';
  end if;

  if not exists (
    select 1 from public.group_candidates
    where group_id = p_group_id and restaurant_id = p_restaurant_id
  ) then
    raise exception 'Restaurant is not a candidate in this group';
  end if;

  insert into public.votes (group_id, user_id, restaurant_id, updated_at)
  values (p_group_id, v_uid, p_restaurant_id, now())
  on conflict (group_id, user_id)
  do update set restaurant_id = excluded.restaurant_id, updated_at = now();
end;
$$;

create or replace function public.confirm_choice(p_group_id uuid, p_restaurant_id text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group public.groups;
begin
  if v_uid is null or not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group';
  end if;

  if not exists (
    select 1 from public.group_candidates
    where group_id = p_group_id and restaurant_id = p_restaurant_id
  ) then
    raise exception 'Restaurant is not a candidate in this group';
  end if;

  update public.groups
  set status = 'decided',
      decided_restaurant_id = p_restaurant_id,
      decided_at = now()
  where id = p_group_id
  returning * into v_group;

  return v_group;
end;
$$;

-- 5. Enable Realtime
alter publication supabase_realtime add table public.groups;
alter publication supabase_realtime add table public.group_members;
alter publication supabase_realtime add table public.group_candidates;
alter publication supabase_realtime add table public.votes;
