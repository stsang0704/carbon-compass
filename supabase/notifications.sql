-- Notification history for the signed-in person.
-- Run this whole file once in the Supabase SQL editor, after friendships.sql,
-- story_comments.sql, and story_photos.sql. It is one transaction.
--
-- There was no notifications table. Friend requests lived only as pending
-- friendships, and comments lived only on story_comments. Neither stored a
-- read time or a history after the request was accepted or the comment was
-- seen. This file adds that history. It does not replace friendships or
-- story_comments, and it does not add a likes table.
--
-- Likes stay on the device. This script deletes any like, heart, or
-- encouragement rows if a draft table already had them, and the kind check
-- refuses to store them again.
--
-- A person can read and mark their own rows. They cannot insert, delete, or
-- edit someone else's notification. Triggers write the rows.

begin;

do $$
begin
  if to_regclass('public.friendships') is null then
    raise exception 'Run supabase/friendships.sql before notifications.sql.';
  end if;
  if to_regclass('public.story_comments') is null then
    raise exception 'Run supabase/story_comments.sql before notifications.sql.';
  end if;
  if to_regclass('public.community_stories') is null then
    raise exception 'Run supabase/story_photos.sql before notifications.sql.';
  end if;
end $$;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  kind text not null,
  story_id text,
  comment_id uuid,
  friendship_id uuid,
  excerpt text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint notifications_excerpt_len check (excerpt is null or char_length(excerpt) <= 120)
);

alter table public.notifications
  add column if not exists excerpt text,
  add column if not exists story_id text,
  add column if not exists comment_id uuid,
  add column if not exists friendship_id uuid,
  add column if not exists read_at timestamptz;

do $$
begin
  if exists (
    select 1 from public.notifications
    where kind in ('like', 'heart', 'encourage', 'encouragement')
  ) then
    delete from public.notifications
    where kind in ('like', 'heart', 'encourage', 'encouragement');
  end if;
end $$;

alter table public.notifications drop constraint if exists notifications_kind;
alter table public.notifications
  add constraint notifications_kind
  check (kind in ('friend_request', 'friend_accept', 'comment', 'reply'));

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);

create index if not exists notifications_unread_idx
  on public.notifications (recipient_id, created_at desc)
  where read_at is null;

create unique index if not exists notifications_friend_event_key
  on public.notifications (friendship_id, kind)
  where friendship_id is not null;

create unique index if not exists notifications_comment_event_key
  on public.notifications (comment_id, recipient_id, kind)
  where comment_id is not null;

alter table public.notifications enable row level security;

revoke all on table public.notifications from public, anon, authenticated;
grant select, update (read_at) on table public.notifications to authenticated;

drop policy if exists "Read own notifications" on public.notifications;
create policy "Read own notifications"
  on public.notifications
  for select
  to authenticated
  using ((select auth.uid()) = recipient_id);

drop policy if exists "Mark own notifications read" on public.notifications;
create policy "Mark own notifications read"
  on public.notifications
  for update
  to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

create or replace function public.guard_notification()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if new.recipient_id is distinct from old.recipient_id
     or new.actor_id is distinct from old.actor_id
     or new.kind is distinct from old.kind
     or new.story_id is distinct from old.story_id
     or new.comment_id is distinct from old.comment_id
     or new.friendship_id is distinct from old.friendship_id
     or new.excerpt is distinct from old.excerpt
     or new.created_at is distinct from old.created_at
     or new.id is distinct from old.id then
    raise exception 'Only the read time can change.';
  end if;
  if old.read_at is not null then
    new.read_at := old.read_at;
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_guard on public.notifications;
create trigger notifications_guard
  before update on public.notifications
  for each row
  execute function public.guard_notification();

create or replace function public.record_friend_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' and new.requester_id <> new.recipient_id then
    insert into public.notifications (recipient_id, actor_id, kind, friendship_id, created_at)
    values (new.recipient_id, new.requester_id, 'friend_request', new.id, new.created_at)
    on conflict (friendship_id, kind) where friendship_id is not null do nothing;
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    insert into public.notifications (recipient_id, actor_id, kind, friendship_id, created_at)
    values (new.requester_id, new.recipient_id, 'friend_accept', new.id, now())
    on conflict (friendship_id, kind) where friendship_id is not null do nothing;
    update public.notifications
    set read_at = coalesce(read_at, now())
    where friendship_id = new.id
      and kind = 'friend_request'
      and read_at is null;
  elsif tg_op = 'DELETE' and old.status = 'pending' then
    update public.notifications
    set read_at = coalesce(read_at, now())
    where friendship_id = old.id
      and kind = 'friend_request'
      and read_at is null;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists friendships_notify on public.friendships;
create trigger friendships_notify
  after insert or update or delete on public.friendships
  for each row
  execute function public.record_friend_notification();

create or replace function public.record_comment_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  story_author uuid;
  parent_author uuid;
  note text := left(btrim(new.body), 120);
begin
  if new.deleted_at is not null then
    return new;
  end if;

  select community_stories.author_id
    into story_author
  from public.community_stories
  where community_stories.id = new.story_id;

  if new.parent_id is null then
    if story_author is not null and story_author <> new.author_id then
      insert into public.notifications (
        recipient_id, actor_id, kind, story_id, comment_id, excerpt, created_at
      )
      values (story_author, new.author_id, 'comment', new.story_id, new.id, note, new.created_at)
      on conflict (comment_id, recipient_id, kind) where comment_id is not null do nothing;
    end if;
    return new;
  end if;

  select story_comments.author_id
    into parent_author
  from public.story_comments
  where story_comments.id = new.parent_id;

  if parent_author is not null and parent_author <> new.author_id then
    insert into public.notifications (
      recipient_id, actor_id, kind, story_id, comment_id, excerpt, created_at
    )
    values (parent_author, new.author_id, 'reply', new.story_id, new.id, note, new.created_at)
    on conflict (comment_id, recipient_id, kind) where comment_id is not null do nothing;
  end if;

  if story_author is not null
     and story_author <> new.author_id
     and story_author is distinct from parent_author then
    insert into public.notifications (
      recipient_id, actor_id, kind, story_id, comment_id, excerpt, created_at
    )
    values (story_author, new.author_id, 'comment', new.story_id, new.id, note, new.created_at)
    on conflict (comment_id, recipient_id, kind) where comment_id is not null do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists story_comments_notify on public.story_comments;
create trigger story_comments_notify
  after insert on public.story_comments
  for each row
  execute function public.record_comment_notification();

insert into public.notifications (recipient_id, actor_id, kind, friendship_id, created_at, read_at)
select
  friendships.recipient_id,
  friendships.requester_id,
  'friend_request',
  friendships.id,
  friendships.created_at,
  case when friendships.status = 'pending' then null else friendships.updated_at end
from public.friendships
where not exists (
  select 1
  from public.notifications
  where notifications.friendship_id = friendships.id
    and notifications.kind = 'friend_request'
);

insert into public.notifications (recipient_id, actor_id, kind, friendship_id, created_at, read_at)
select
  friendships.requester_id,
  friendships.recipient_id,
  'friend_accept',
  friendships.id,
  friendships.updated_at,
  friendships.updated_at
from public.friendships
where friendships.status = 'accepted'
  and not exists (
    select 1
    from public.notifications
    where notifications.friendship_id = friendships.id
      and notifications.kind = 'friend_accept'
  );

insert into public.notifications (recipient_id, actor_id, kind, story_id, comment_id, excerpt, created_at, read_at)
select
  community_stories.author_id,
  story_comments.author_id,
  'comment',
  story_comments.story_id,
  story_comments.id,
  left(btrim(story_comments.body), 120),
  story_comments.created_at,
  story_comments.created_at
from public.story_comments
join public.community_stories on community_stories.id = story_comments.story_id
where story_comments.parent_id is null
  and story_comments.deleted_at is null
  and community_stories.author_id <> story_comments.author_id
  and not exists (
    select 1
    from public.notifications
    where notifications.comment_id = story_comments.id
      and notifications.recipient_id = community_stories.author_id
      and notifications.kind = 'comment'
  );

insert into public.notifications (recipient_id, actor_id, kind, story_id, comment_id, excerpt, created_at, read_at)
select
  parent.author_id,
  reply.author_id,
  'reply',
  reply.story_id,
  reply.id,
  left(btrim(reply.body), 120),
  reply.created_at,
  reply.created_at
from public.story_comments as reply
join public.story_comments as parent on parent.id = reply.parent_id
where reply.deleted_at is null
  and parent.author_id <> reply.author_id
  and not exists (
    select 1
    from public.notifications
    where notifications.comment_id = reply.id
      and notifications.recipient_id = parent.author_id
      and notifications.kind = 'reply'
  );

insert into public.notifications (recipient_id, actor_id, kind, story_id, comment_id, excerpt, created_at, read_at)
select
  community_stories.author_id,
  reply.author_id,
  'comment',
  reply.story_id,
  reply.id,
  left(btrim(reply.body), 120),
  reply.created_at,
  reply.created_at
from public.story_comments as reply
join public.community_stories on community_stories.id = reply.story_id
join public.story_comments as parent on parent.id = reply.parent_id
where reply.parent_id is not null
  and reply.deleted_at is null
  and community_stories.author_id <> reply.author_id
  and community_stories.author_id <> parent.author_id
  and not exists (
    select 1
    from public.notifications
    where notifications.comment_id = reply.id
      and notifications.recipient_id = community_stories.author_id
      and notifications.kind = 'comment'
  );

create or replace function public.unread_notification_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.notifications
  where auth.uid() is not null
    and recipient_id = auth.uid()
    and read_at is null
    and kind in ('friend_request', 'friend_accept', 'comment', 'reply');
$$;

revoke all on function public.guard_notification() from public, anon, authenticated;
revoke all on function public.record_friend_notification() from public, anon, authenticated;
revoke all on function public.record_comment_notification() from public, anon, authenticated;
revoke all on function public.unread_notification_count() from public, anon;
grant execute on function public.unread_notification_count() to authenticated;

notify pgrst, 'reload schema';

commit;
