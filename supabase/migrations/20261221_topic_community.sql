begin;

alter table public.topic_questions add column section text not null default 'general'
  check (section in ('general','study','making','culture'));
grant insert (section) on public.topic_questions to authenticated;
create index topic_questions_public_section_recent on public.topic_questions (section,created_at desc) where state='public';
create index topic_answers_public_recent on public.topic_answers (created_at desc,question_id) where state='public';

create table public.topic_subscriptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  section text not null check(section in ('general','study','making','culture')),
  created_at timestamptz not null default now(),
  primary key(user_id,section)
);
create table public.topic_update_read (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.topic_subscriptions enable row level security;
alter table public.topic_update_read enable row level security;
revoke all on public.topic_subscriptions,public.topic_update_read from public,anon,authenticated;
grant select,delete on public.topic_subscriptions to authenticated;
grant insert (user_id,section) on public.topic_subscriptions to authenticated;
grant select on public.topic_update_read to authenticated;
grant insert (user_id,seen_at),update (seen_at) on public.topic_update_read to authenticated;
create policy topics_subscription_self on public.topic_subscriptions for all to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy topics_update_read_self on public.topic_update_read for all to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and seen_at<=now());

create function public.journal_search_topics(phrase text)
returns table(kind text,id uuid,question_id uuid,title text,label text,section text)
language sql stable security invoker set search_path=''
as $$
  with term as (select lower(nullif(btrim(phrase),'')) x where char_length(btrim(phrase)) between 1 and 80),
  hits as (
    select 'question'::text kind,q.id,q.id question_id,q.title,q.title label,q.section,
      case when position(t.x in lower(q.title))>0 then 3 else 1 end score,q.created_at
    from public.topic_questions q cross join term t
    where q.state='public' and (position(t.x in lower(q.title))>0 or position(t.x in lower(q.body))>0)
    union all
    select 'answer',a.id,q.id,q.title,coalesce(nullif(a.perspective,''),a.author||' 的回答'),q.section,
      case when position(t.x in lower(a.perspective))>0 then 2 else 1 end,a.created_at
    from public.topic_answers a join public.topic_questions q on q.id=a.question_id cross join term t
    where a.state='public' and q.state='public'
      and (position(t.x in lower(a.perspective))>0 or position(t.x in lower(a.body))>0)
  )
  select kind,id,question_id,title,label,section from hits order by score desc,created_at desc,id limit 12;
$$;

create function public.topic_community_hot()
returns table(id uuid,title text,section text,responders bigint,last_activity timestamptz)
language sql stable security invoker set search_path=''
as $$
  select q.id,q.title,q.section,count(distinct a.author_id),max(a.created_at)
    from public.topic_questions q join public.topic_answers a on a.question_id=q.id
  where q.state='public' and a.state='public' and a.author_id<>q.author_id
    and a.created_at>now()-interval '7 days'
  group by q.id,q.title,q.section
  order by count(distinct a.author_id) desc,max(a.created_at) desc,q.id limit 12;
$$;

create function public.topic_community_updates()
returns table(kind text,id uuid,title text,section text,changed_at timestamptz,unread boolean)
language sql stable security invoker set search_path=''
as $$
  with viewer as (select auth.uid() uid), candidates as (
    select 'section'::text kind,q.id,q.title,q.section,q.created_at changed_at,s.created_at subscribed_at
      from public.topic_questions q join public.topic_subscriptions s on q.section=s.section
    cross join viewer v where q.state='public' and q.author_id<>v.uid and s.user_id=v.uid
    union all
    select 'answer',q.id,q.title,q.section,max(a.created_at),null::timestamptz
      from public.topic_follows f join public.topic_questions q on q.id=f.question_id
      join public.topic_answers a on a.question_id=q.id cross join viewer v
    where q.state='public' and a.state='public' and a.author_id<>v.uid and f.user_id=v.uid
    group by q.id,q.title,q.section
  )
  select c.kind,c.id,c.title,c.section,c.changed_at,
    c.changed_at>greatest(coalesce(r.seen_at,now()-interval '7 days'),coalesce(c.subscribed_at,'-infinity'::timestamptz))
  from candidates c cross join viewer v left join public.topic_update_read r on r.user_id=v.uid
  where c.changed_at>=now()-interval '30 days'
  order by c.changed_at desc,c.id limit 24;
$$;

create function public.topic_my_contribution()
returns table(answers bigint,helpful bigint,selected bigint)
language sql stable security invoker set search_path=''
as $$
  with mine as (
    select a.id from public.topic_answers a join public.topic_questions q on q.id=a.question_id
    where a.author_id=(select auth.uid()) and a.state='public' and q.state='public'
  )
  select count(*),count(*) filter (where exists(select 1 from public.topic_helpful h where h.answer_id=mine.id)),
    count(*) filter (where exists(select 1 from public.topic_issues i where mine.id=any(i.answer_ids))) from mine;
$$;

create function public.topic_mark_updates_read() returns void
language sql volatile security invoker set search_path=''
as $$
  insert into public.topic_update_read (user_id,seen_at)
  select auth.uid(),now() where auth.uid() is not null
  on conflict(user_id) do update set seen_at=excluded.seen_at;
$$;
revoke all on function public.topic_mark_updates_read() from public,anon,authenticated;
grant execute on function public.topic_mark_updates_read() to authenticated;

revoke all on function public.journal_search_topics(text),public.topic_community_hot(),public.topic_community_updates(),public.topic_my_contribution() from public,anon,authenticated;
grant execute on function public.journal_search_topics(text),public.topic_community_hot() to anon,authenticated;
grant execute on function public.topic_community_updates(),public.topic_my_contribution() to authenticated;
notify pgrst,'reload schema';
commit;
