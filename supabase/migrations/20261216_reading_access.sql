-- Run the view section before deploying the frontend. The policy section follows deployment.
-- This owner-executed view deliberately exposes card metadata without protected article bodies.
create or replace view public.entry_cards with (security_barrier = true) as
select id, slug, card_type, aspect_ratio, title,
  coalesce(nullif(excerpt, ''), left(content_md, 180)) as excerpt,
  case when card_type = 'memo' and meta->>'reading_access' = 'public'
    then content_md else '' end as content_md,
  cover_url, cover_template, tags,
  case when meta->>'map_visible' = 'true' then meta
    else meta - 'latitude' - 'longitude' end as meta,
  status, is_pinned, views_count, published_at, created_at, updated_at
from public.entries
where status = 'published' and coalesce(meta->>'reading_access', 'reader') <> 'private';
grant select on public.entry_cards to anon, authenticated;

-- Preserve the existing owner-only administrator policy.
drop policy if exists "Public can read published entries" on public.entries;
drop policy if exists "Published entry reading permissions" on public.entries;
create policy "Published entry reading permissions" on public.entries for select
using (
  status = 'published'
  and coalesce(meta->>'reading_access', 'reader') <> 'private'
  and (meta->>'reading_access' = 'public' or auth.role() = 'authenticated')
);
notify pgrst, 'reload schema';
