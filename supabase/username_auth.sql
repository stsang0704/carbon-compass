-- Username registration and username sign-in support.
-- Run this whole file in the Supabase SQL editor, after community_profiles.sql.
-- Run friendships.sql as well if you have not already. This file reuses that username
-- column. It does not create a second profile table, and it does not delete accounts,
-- posts, comments, friendships, footprints, or collective impact rows.
--
-- A failed run rolls back. Run the whole file again; the statements replace functions
-- and add the username column, constraint, and login table only when they are missing.
--
-- It does not return anyone's email. Username sign-in uses the Edge Function
-- supabase/functions/username-login, which keeps the email on the server.

begin;

alter table public.community_profiles
  add column if not exists username text;

alter table public.community_profiles
  drop constraint if exists community_profiles_username_format;

alter table public.community_profiles
  add constraint community_profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,20}$');

create unique index if not exists community_profiles_username_key
  on public.community_profiles (lower(username));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen_name text := coalesce(new.raw_user_meta_data ->> 'display_name', '');
  chosen_username text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
begin
  if chosen_username = '' or chosen_username !~ '^[a-z0-9_]{3,20}$' then
    chosen_username := null;
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, chosen_name)
  on conflict (id) do nothing;

  insert into public.community_profiles (id, display_name, username)
  values (new.id, chosen_name, chosen_username)
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    lower(btrim(coalesce(candidate, ''))) ~ '^[a-z0-9_]{3,20}$'
    and not exists (
      select 1
      from public.community_profiles
      where lower(username) = lower(btrim(candidate))
        and id is distinct from auth.uid()
    );
$$;

create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  attempt_key text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists login_attempts_key_time
  on public.login_attempts (attempt_key, attempted_at desc);

alter table public.login_attempts enable row level security;

revoke all on table public.login_attempts from public, anon, authenticated;

create or replace function public.record_login_attempt(subject text)
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  hashed_key text;
  recent_count integer := 0;
begin
  if subject is null or btrim(subject) = '' then
    return 0;
  end if;
  hashed_key := encode(extensions.digest(subject, 'sha256'), 'hex');
  insert into public.login_attempts (attempt_key) values (hashed_key);
  delete from public.login_attempts where attempted_at < now() - interval '1 day';
  select count(*)::integer into recent_count
  from public.login_attempts
  where login_attempts.attempt_key = hashed_key
    and attempted_at > now() - interval '15 minutes';
  return recent_count;
end;
$$;

create or replace function public.enforce_story_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent public.story_comments;
  known_name text;
begin
  if tg_op = 'UPDATE'
     and (
       new.id is distinct from old.id
       or new.story_id is distinct from old.story_id
       or new.author_id is distinct from old.author_id
       or new.parent_id is distinct from old.parent_id
       or new.author_name is distinct from old.author_name
       or new.created_at is distinct from old.created_at
     )
  then
    raise exception 'parent_id, author_id, and story_id cannot be changed';
  end if;

  if auth.uid() is null or new.author_id is distinct from auth.uid() then
    raise exception 'Sign in to comment as yourself';
  end if;

  new.body := pg_catalog.btrim(new.body);

  if tg_op = 'INSERT' then
    new.deleted_at := null;
    select case
      when pg_catalog.btrim(coalesce(profiles.display_name, '')) <> ''
           and pg_catalog.strpos(profiles.display_name, '@') = 0
        then pg_catalog.btrim(profiles.display_name)
      else coalesce(community_profiles.username, 'Member')
    end
      into known_name
    from public.profiles
    left join public.community_profiles on community_profiles.id = profiles.id
    where profiles.id = auth.uid();
    if known_name is null or known_name = ''::text then
      known_name := 'Member';
    end if;
    new.author_name := pg_catalog.left(known_name, 80);
    new.created_at := pg_catalog.now();
    new.updated_at := pg_catalog.now();

    if new.parent_id is not null then
      select * into parent from public.story_comments where id = new.parent_id;
      if not found
         or parent.story_id is distinct from new.story_id then
        raise exception 'Replies answer one comment on the same story';
      end if;
      if parent.deleted_at is not null then
        raise exception 'A deleted comment cannot be replied to';
      end if;
    end if;
    return new;
  end if;

  if old.deleted_at is not null then
    raise exception 'A deleted comment cannot be changed';
  end if;

  if new.deleted_at is not null then
    new.deleted_at := pg_catalog.now();
    new.body := 'This comment was deleted';
    new.updated_at := pg_catalog.now();
    return new;
  end if;

  new.deleted_at := null;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

revoke all on function public.record_login_attempt(text) from public, anon, authenticated;
grant execute on function public.record_login_attempt(text) to service_role;

revoke all on function public.enforce_story_comment() from public, anon;
grant execute on function public.enforce_story_comment() to authenticated, service_role;

notify pgrst, 'reload schema';

commit;
