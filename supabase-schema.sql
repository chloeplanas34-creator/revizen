-- =====================================================================
-- RéviZen — schéma Supabase + sécurité (RLS)
-- À coller dans Supabase > SQL Editor > New query > Run.
-- Peut être relancé sans danger (idempotent).
-- =====================================================================

-- ---------- 1. Profils (un par compte) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  pseudo      text not null check (char_length(pseudo) between 2 and 30),
  created_at  timestamptz not null default now()
);

-- ---------- 2. Données de l'élève (un document par compte) ----------
-- Contient devoirs, fiches, flashcards, chapitres, planning, manuels,
-- séances, objectifs, historique, années scolaires, progression.
create table if not exists public.user_data (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  version     integer not null default 1,
  updated_at  timestamptz not null default now()
);

-- Garde-fou : un document ne peut pas dépasser ~5 Mo.
alter table public.user_data drop constraint if exists user_data_size;
alter table public.user_data add constraint user_data_size
  check (pg_column_size(data) < 5000000);

-- ---------- 3. Sécurité : RLS ----------
alter table public.profiles  enable row level security;
alter table public.user_data enable row level security;
alter table public.profiles  force row level security;
alter table public.user_data force row level security;

-- Chacun ne voit / ne modifie QUE sa propre ligne.
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "user_data_select_own" on public.user_data;
drop policy if exists "user_data_insert_own" on public.user_data;
drop policy if exists "user_data_update_own" on public.user_data;
drop policy if exists "user_data_delete_own" on public.user_data;
create policy "user_data_select_own" on public.user_data
  for select to authenticated using (user_id = auth.uid());
create policy "user_data_insert_own" on public.user_data
  for insert to authenticated with check (user_id = auth.uid());
create policy "user_data_update_own" on public.user_data
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "user_data_delete_own" on public.user_data
  for delete to authenticated using (user_id = auth.uid());

-- Aucun accès pour les visiteurs non connectés (rôle anon).
revoke all on public.profiles  from anon;
revoke all on public.user_data from anon;
grant select, insert, update on public.profiles  to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;

-- ---------- 4. Sauvegarde avec contrôle de version ----------
-- Évite qu'un appareil écrase silencieusement les changements d'un autre :
-- si la version attendue n'est plus la bonne, on renvoie ok=false + les données
-- distantes, et l'appli fusionne avant de réessayer.
-- security invoker => les politiques RLS s'appliquent aussi ici.
create or replace function public.save_user_data(p_data jsonb, p_expected_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  cur public.user_data;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select * into cur from public.user_data where user_id = uid for update;

  if not found then
    insert into public.user_data(user_id, data, version) values (uid, p_data, 1);
    return jsonb_build_object('ok', true, 'version', 1);
  end if;

  if cur.version <> p_expected_version then
    return jsonb_build_object('ok', false, 'version', cur.version, 'data', cur.data);
  end if;

  update public.user_data
     set data = p_data, version = cur.version + 1, updated_at = now()
   where user_id = uid;
  return jsonb_build_object('ok', true, 'version', cur.version + 1);
end;
$$;

revoke all on function public.save_user_data(jsonb, integer) from public, anon;
grant execute on function public.save_user_data(jsonb, integer) to authenticated;

-- =====================================================================
-- TEST D'ISOLEMENT (optionnel) : après avoir créé 2 comptes de test,
-- connecte-toi avec le compte A dans l'appli, puis lance ceci dans le
-- SQL Editor pour vérifier qu'il y a bien une ligne par utilisateur :
--   select user_id, version, updated_at from public.user_data;
-- Côté appli, un compte ne peut lire que sa propre ligne (RLS).
-- =====================================================================
