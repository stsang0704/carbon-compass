-- Run this once in the Supabase SQL editor after story_comments.sql,
-- username_auth.sql, and notifications.sql.
--
-- Comments stay soft-deleted. The row, its parent_id, and other people's
-- replies remain. A reply may answer any comment on the same post, including
-- another reply. Hiding a comment removes the notifications that pointed at
-- that comment. It does not remove notifications for replies that stay visible.

begin;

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

revoke all on function public.enforce_story_comment() from public, anon;
grant execute on function public.enforce_story_comment() to authenticated, service_role;

create or replace function public.clear_deleted_comment_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and old.deleted_at is null
     and new.deleted_at is not null
     and pg_catalog.to_regclass('public.notifications') is not null then
    delete from public.notifications
    where comment_id = new.id
      and kind in ('comment', 'reply');
  end if;
  return new;
end;
$$;

revoke all on function public.clear_deleted_comment_notifications() from public, anon, authenticated;
grant execute on function public.clear_deleted_comment_notifications() to authenticated, service_role;

drop trigger if exists story_comments_clear_notifications on public.story_comments;
create trigger story_comments_clear_notifications
  after update of deleted_at on public.story_comments
  for each row
  execute function public.clear_deleted_comment_notifications();

notify pgrst, 'reload schema';

commit;
