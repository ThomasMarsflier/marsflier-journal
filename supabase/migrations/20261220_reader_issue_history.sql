-- Run after 20261219_weekly_topics. Personal issues are explicitly published,
-- immutable references independent from the mutable personal site.
begin;
create table public.reader_issues (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  author_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  title text not null check (length(btrim(title)) between 2 and 100),
  preface text not null default '' check (length(preface) <= 500),
  clippings jsonb not null check (public.valid_clipping_refs(clippings) and jsonb_array_length(clippings) > 0),
  published_at timestamptz not null default now()
);
create index reader_issues_recent_by_author on public.reader_issues(author_id,published_at desc);
alter table public.reader_issues enable row level security;
revoke all on public.reader_issues from public,anon,authenticated;
grant select on public.reader_issues to anon,authenticated;
grant insert (author_id,name,title,preface,clippings) on public.reader_issues to authenticated;
create policy reader_issue_read on public.reader_issues for select using (true);
create policy reader_issue_publish on public.reader_issues for insert to authenticated with check ((select auth.uid())=author_id);
notify pgrst,'reload schema';
commit;
