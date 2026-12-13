-- Let someone delete comments on a community post they own.
-- Run this whole file once in the Supabase SQL editor. It is one transaction.
--
-- community_stories, story-photos, and the owner delete policies already exist
-- from supabase/story_photos.sql. This file does not change footprints, avatars,
-- or sample stories. It only adds one delete policy so removing your own post
-- can also remove other people's comments on that post.
--
-- Do not re-run supabase/story_comments.sql after this. That older script treats
-- an extra delete policy as unsafe and will roll its own transaction back.

begin;

drop policy if exists "Delete comments on own story" on public.story_comments;
create policy "Delete comments on own story"
  on public.story_comments
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.sample_stories
      where sample_stories.id = story_comments.story_id
        and sample_stories.author_id = (select auth.uid())
        and sample_stories.is_sample = false
    )
  );

notify pgrst, 'reload schema';

commit;
