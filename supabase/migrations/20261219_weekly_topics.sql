-- Run after 20261218_clippings. New discussion tables start empty; no production data changes.
begin;

create table public.topic_questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  author text not null check (length(btrim(author)) between 1 and 60),
  title text not null check (length(btrim(title)) between 2 and 100),
  body text not null check (length(btrim(body)) between 2 and 4000),
  kind text not null check (kind in ('practical','discussion')),
  state text not null default 'draft' check (state in ('draft','public','withdrawn')),
  created_at timestamptz not null default now()
);
create table public.topic_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.topic_questions(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author text not null check (length(btrim(author)) between 1 and 60),
  body text not null check (length(btrim(body)) between 2 and 6000),
  perspective text not null default '' check (length(perspective) <= 32),
  source_url text not null default '' check (source_url = '' or (length(source_url) <= 2048 and source_url ~* '^https?://[^[:space:]/?#@]+([/?#][^[:space:]]*)?$')),
  state text not null default 'draft' check (state in ('draft','public','withdrawn')),
  created_at timestamptz not null default now()
);
create table public.topic_follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.topic_questions(id) on delete cascade,
  primary key (user_id, question_id)
);
create table public.topic_helpful (
  answer_id uuid primary key references public.topic_answers(id) on delete cascade
);
create table public.topic_issues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  title text not null check (length(btrim(title)) between 2 and 100),
  summary text not null check (length(btrim(summary)) between 2 and 1000),
  week_start date not null unique check (extract(isodow from week_start) = 1),
  question_ids uuid[] not null check (cardinality(question_ids) between 1 and 12),
  answer_ids uuid[] not null default '{}' check (cardinality(answer_ids) <= 24),
  published_at timestamptz not null default now()
);

create index topic_questions_recent on public.topic_questions (created_at desc);
create index topic_questions_author on public.topic_questions (author_id);
create index topic_answers_by_question on public.topic_answers (question_id, created_at);
create index topic_answers_author on public.topic_answers (author_id);
create index topic_follows_by_question on public.topic_follows (question_id);

alter table public.topic_questions enable row level security;
alter table public.topic_answers enable row level security;
alter table public.topic_follows enable row level security;
alter table public.topic_helpful enable row level security;
alter table public.topic_issues enable row level security;
revoke all on public.topic_questions,public.topic_answers,public.topic_follows,public.topic_helpful,public.topic_issues from public,anon,authenticated;

grant select on public.topic_questions,public.topic_answers,public.topic_helpful,public.topic_issues to anon,authenticated;
grant select,delete on public.topic_follows to authenticated;
grant insert (author_id,author,title,body,kind,state), update (title,body,state) on public.topic_questions to authenticated;
grant insert (question_id,author_id,author,body,perspective,source_url,state), update (body,perspective,source_url,state) on public.topic_answers to authenticated;
grant insert (user_id,question_id) on public.topic_follows to authenticated;
grant insert (answer_id), delete on public.topic_helpful to authenticated;
grant insert (slug,title,summary,week_start,question_ids,answer_ids) on public.topic_issues to authenticated;

create policy topic_question_read on public.topic_questions for select
using (state = 'public' or (select auth.uid()) = author_id);
create policy topic_question_write on public.topic_questions for insert to authenticated
with check ((select auth.uid()) = author_id);
create policy topic_question_edit on public.topic_questions for update to authenticated
using ((select auth.uid()) = author_id)
with check ((select auth.uid()) = author_id);

create policy topic_answer_read on public.topic_answers for select
using ((select auth.uid()) = author_id or (
  state = 'public' and exists (select 1 from public.topic_questions q
    where q.id = question_id and q.state = 'public')
));
create policy topic_answer_write on public.topic_answers for insert to authenticated
with check ((select auth.uid()) = author_id and exists (
  select 1 from public.topic_questions q where q.id = question_id and q.state = 'public'
));
create policy topic_answer_edit on public.topic_answers for update to authenticated
using ((select auth.uid()) = author_id)
with check ((select auth.uid()) = author_id and (state <> 'public' or exists (
  select 1 from public.topic_questions q where q.id = question_id and q.state = 'public'
)));

create policy topic_follow_read on public.topic_follows for select to authenticated
using ((select auth.uid()) = user_id);
create policy topic_follow_write on public.topic_follows for insert to authenticated
with check ((select auth.uid()) = user_id and exists (
  select 1 from public.topic_questions q where q.id = question_id and q.state = 'public'
));
create policy topic_follow_remove on public.topic_follows for delete to authenticated
using ((select auth.uid()) = user_id);

create policy topic_helpful_read on public.topic_helpful for select
using (exists (
  select 1 from public.topic_answers a join public.topic_questions q on q.id = a.question_id
  where a.id = answer_id and a.state = 'public' and q.state = 'public' and q.kind = 'practical'
));
create policy topic_helpful_mark on public.topic_helpful for insert to authenticated
with check (exists (
  select 1 from public.topic_answers a join public.topic_questions q on q.id = a.question_id
  where a.id = answer_id and a.state = 'public' and q.state = 'public' and q.kind = 'practical'
    and q.author_id = (select auth.uid()) and a.author_id <> q.author_id
));
create policy topic_helpful_remove on public.topic_helpful for delete to authenticated
using (exists (
  select 1 from public.topic_answers a join public.topic_questions q on q.id = a.question_id
  where a.id = answer_id and q.author_id = (select auth.uid())
));

-- Register existing editorial owners without granting a broader account role.
create table public.topic_curators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.topic_curators enable row level security;
revoke all on public.topic_curators from public,anon,authenticated;
grant select on public.topic_curators to authenticated;
create policy topic_curator_read_self on public.topic_curators for select to authenticated
using ((select auth.uid()) = user_id);
-- Additionally honor existing signed admins. Never trust editable user metadata.
create function public.topic_can_curate() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select coalesce((auth.jwt()->'app_metadata'->>'role') = 'admin', false)
    or exists (select 1 from public.topic_curators where user_id = (select auth.uid()));
$$;
revoke all on function public.topic_can_curate() from public,anon;
grant execute on function public.topic_can_curate() to authenticated;

create policy topic_issue_read on public.topic_issues for select using (true);
create policy topic_issue_publish on public.topic_issues for insert to authenticated
with check ((select public.topic_can_curate()) and
  cardinality(question_ids) = (
    select count(*) from public.topic_questions q where q.id = any(question_ids) and q.state = 'public'
  ) and cardinality(answer_ids) = (
    select count(*) from public.topic_answers a
    where a.id = any(answer_ids) and a.state = 'public' and a.question_id = any(question_ids)
  )
);

-- Add an answer source while preserving the pre-existing draft and published-site checks.
create or replace function public.valid_clipping_refs(items jsonb) returns boolean
language plpgsql immutable strict set search_path = ''
as $$
declare
  item jsonb;
  ref_key text;
  ref_keys text[] := '{}';
begin
  if jsonb_typeof(items) <> 'array' then return false; end if;
  if jsonb_array_length(items) > 12 then return false; end if;
  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) <> 'object' then return false; end if;
    if (item - array['kind','id','note']) <> '{}'::jsonb
      or not (item ?& array['kind','id','note'])
      or jsonb_typeof(item->'id') <> 'string'
      or jsonb_typeof(item->'note') <> 'string'
      or (item->>'kind') not in ('entry','guest','answer')
      or (item->>'id') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      or length(item->>'note') > 240
    then return false; end if;
    if jsonb_typeof(item->'kind') <> 'string' then return false; end if;
    ref_key := (item->>'kind') || ':' || (item->>'id');
    if ref_key = any(ref_keys) then return false; end if;
    ref_keys := array_append(ref_keys, ref_key);
  end loop;
  return true;
end
$$;

notify pgrst, 'reload schema';
commit;
