-- Add private topic reports and a curator-only visibility hold. No existing content changes.
begin;
create table public.community_topic_reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('question','answer')),
  target_id uuid not null,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check(reason in ('spam','abuse','privacy','other')),
  detail text not null default '' check(char_length(detail)<=300),
  status text not null default 'pending' check(status in ('pending','dismissed','hidden')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references auth.users(id) on delete set null,
  unique (kind,target_id,reporter_id)
);
create index community_topic_reports_pending on public.community_topic_reports (status, created_at desc);
create index community_topic_reports_reporter on public.community_topic_reports (reporter_id,created_at desc);
create table public.community_topic_holds (
  kind text not null check(kind in ('question','answer')),
  target_id uuid not null,
  report_id uuid references public.community_topic_reports(id) on delete set null,
  placed_at timestamptz not null default now(),
  placed_by uuid references auth.users(id) on delete set null,
  primary key(kind,target_id)
);
alter table public.community_topic_reports enable row level security;
alter table public.community_topic_holds enable row level security;
revoke all on public.community_topic_reports, public.community_topic_holds from public,anon,authenticated;

create function public.community_report_topic(p_kind text,p_target_id uuid,p_reason text,p_detail text)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise exception 'Login required' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('question','answer') or p_target_id is null or
     p_reason is null or p_reason not in ('spam','abuse','privacy','other') or char_length(coalesce(p_detail,''))>300 then
     raise exception 'Invalid report' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,9822));
  if exists(select 1 from public.community_topic_reports r where r.reporter_id=actor and r.kind=p_kind and r.target_id=p_target_id) then return; end if;
  if (select count(*) from public.community_topic_reports r where r.reporter_id=actor and r.created_at >= now()-interval '1 day')>=12 then
    raise exception 'Daily report limit reached' using errcode='54000';
  end if;
  if not ((p_kind='question' and exists (
    select 1 from public.topic_questions q where q.id=p_target_id and q.state='public' and q.author_id<>actor
  )) or (p_kind='answer' and exists (
    select 1 from public.topic_answers a join public.topic_questions q on q.id=a.question_id
    where a.id=p_target_id and a.state='public' and q.state='public' and a.author_id<>actor
  ))) then raise exception 'No reportable public content' using errcode='P0002'; end if;
  insert into public.community_topic_reports(kind,target_id,reporter_id,reason,detail)
  values(p_kind,p_target_id,actor,p_reason,btrim(coalesce(p_detail,'')));
end $$;

create function public.community_topic_report_queue(p_status text default 'pending')
returns table(id uuid,kind text,target_id uuid,question_id uuid,question_title text,target_public boolean,is_held boolean,reason text,detail text,status text,created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.topic_can_curate() then
    raise exception 'Curator required' using errcode='42501';
  end if;
  if p_status is null or p_status not in ('pending','dismissed','hidden') then
    raise exception 'Invalid report state' using errcode='22023';
  end if;
  return query select r.id,r.kind,r.target_id,q.id,
    case when q.state='public' then q.title else null end,
    coalesce(q.state='public' and (r.kind='question' or a.state='public'),false),
    coalesce(h.report_id=r.id,false),r.reason,r.detail,r.status,r.created_at
    from public.community_topic_reports r
    left join public.topic_answers a on r.kind='answer' and a.id=r.target_id
    left join public.topic_questions q on q.id=case when r.kind='question' then r.target_id else a.question_id end
    left join public.community_topic_holds h on h.kind=r.kind and h.target_id=r.target_id
    where r.status=p_status order by r.created_at desc limit 80;
end $$;

create function public.community_forbid_held_republish()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state='public' and old.state is distinct from new.state and exists(
    select 1 from public.community_topic_holds h where h.kind=TG_ARGV[0] and h.target_id=new.id
  ) then raise exception 'Content is held by moderation' using errcode='42501';
  end if;
  return new;
end $$;
create trigger prevent_held_question_republish before update of state on public.topic_questions
for each row execute function public.community_forbid_held_republish('question');
create trigger prevent_held_answer_republish before update of state on public.topic_answers
for each row execute function public.community_forbid_held_republish('answer');

create function public.community_review_topic_report(p_report_id uuid,p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); report public.community_topic_reports%rowtype; target_state text;
begin
  if actor is null or not public.topic_can_curate() then raise exception 'Curator required' using errcode='42501'; end if;
  if p_decision is null or p_decision not in ('hide','dismiss','release') then raise exception 'Invalid decision' using errcode='22023'; end if;
  -- Serialize decisions to avoid concurrent decisions on reports for the same item.
  perform pg_catalog.pg_advisory_xact_lock(681225::bigint);
  select * into report from public.community_topic_reports r where r.id=p_report_id for update;
  if not found then raise exception 'Report not found' using errcode='P0002'; end if;
  if p_decision='release' then
    if report.status<>'hidden' then raise exception 'Invalid report state' using errcode='22023'; end if;
    delete from public.community_topic_holds h where h.kind=report.kind and h.target_id=report.target_id and h.report_id=report.id;
    -- Release only the hold: do not make a user’s original content public without consent.
    return;
  end if;
  if report.status<>'pending' then raise exception 'Report already processed' using errcode='22023'; end if;
  if p_decision='hide' then
    if report.kind='question' then
      select q.state into target_state from public.topic_questions q where q.id=report.target_id for update;
    else
      select a.state into target_state from public.topic_answers a
        join public.topic_questions q on q.id=a.question_id
        where a.id=report.target_id and q.state='public' for update of a;
    end if;
    if target_state is distinct from 'public' then raise exception 'Target is no longer public' using errcode='P0002'; end if;
    insert into public.community_topic_holds(kind,target_id,report_id,placed_by) values(report.kind,report.target_id,report.id,actor)
    on conflict do nothing;
    if report.kind='question' then
      update public.topic_questions set state='draft' where id=report.target_id;
    else
      update public.topic_answers set state='draft' where id=report.target_id;
    end if;
    update public.community_topic_reports r set status='hidden',handled_at=now(),handled_by=actor
    where r.kind=report.kind and r.target_id=report.target_id and r.status='pending';
  else
    update public.community_topic_reports r set status='dismissed',handled_at=now(),handled_by=actor where r.id=p_report_id;
  end if;
end $$;

revoke all on function public.community_report_topic(text,uuid,text,text),
  public.community_topic_report_queue(text),public.community_review_topic_report(uuid,text),
  public.community_forbid_held_republish() from public,anon,authenticated;
grant execute on function public.community_report_topic(text,uuid,text,text),
  public.community_topic_report_queue(text),public.community_review_topic_report(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
