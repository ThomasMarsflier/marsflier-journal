begin;

create table public.dm_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 accepts_requests boolean not null default false
);
create table public.dm_threads (
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 state text not null default 'pending' check (state in ('pending','accepted','closed','blocked')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (sender_id <> recipient_id)
);
create unique index dm_one_pair on public.dm_threads (least(sender_id,recipient_id), greatest(sender_id,recipient_id));
create index dm_sender_idx on public.dm_threads (sender_id,created_at desc);
create index dm_recipient_idx on public.dm_threads (recipient_id,updated_at desc);
create table public.dm_messages (
 id uuid primary key default gen_random_uuid(),
 thread_id uuid not null references public.dm_threads(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null check (char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now()
);
create index dm_messages_thread_idx on public.dm_messages (thread_id,created_at desc,id);
create index dm_messages_sender_idx on public.dm_messages (sender_id,created_at desc);

alter table public.dm_settings enable row level security;
alter table public.dm_threads enable row level security;
alter table public.dm_messages enable row level security;
revoke all on public.dm_settings,public.dm_threads,public.dm_messages from public,anon,authenticated;
grant select on public.dm_settings,public.dm_threads,public.dm_messages to authenticated;
create policy dm_settings_own on public.dm_settings for select to authenticated using (user_id=(select auth.uid()));
create policy dm_thread_party on public.dm_threads for select to authenticated using ((select auth.uid()) in (sender_id,recipient_id));
create policy dm_message_party on public.dm_messages for select to authenticated using (
 exists (select 1 from public.dm_threads t where t.id=thread_id and (select auth.uid()) in (t.sender_id,t.recipient_id))
);

-- Read grants are RLS-protected. All mutations enforce caller identity and state transitions in one transaction.
create function public.dm_set_preferences(enabled boolean) returns boolean
language plpgsql security definer set search_path = ''
as $fn$
declare me uuid := auth.uid();
begin
 if me is null or enabled is null then raise exception using errcode='42501',message='Access denied'; end if;
 insert into public.dm_settings(user_id,accepts_requests) values(me,enabled)
 on conflict(user_id) do update set accepts_requests=excluded.accepts_requests;
 return enabled;
end;
$fn$;

create function public.dm_request(public_handle text) returns uuid
language plpgsql security definer set search_path = ''
as $fn$
declare me uuid:=auth.uid(); target uuid; matched integer; thread uuid; allowed boolean;
begin
 if me is null then raise exception using errcode='42501',message='Access denied'; end if;
 if public_handle is null or public_handle !~ '^[a-z0-9_]{2,32}$' then
   raise exception using errcode='22023',message='Invalid public handle';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('dm-request:' || me::text,0));
 if (select count(*) from public.dm_threads where sender_id=me and created_at > clock_timestamp()-interval '24 hours') >= 6 then
   raise exception using errcode='P0001',message='DM_REQUEST_LIMIT';
 end if;
 -- Refuse ambiguous handles even if the legacy profile table permits duplicates.
 select count(*), (array_agg(p.user_id))[1] into matched,target
 from public.guest_profiles p where p.handle=public_handle;
 if matched<>1 or target=me or not exists (
   select 1 from public.guest_profiles p where p.user_id=me and p.handle ~ '^[a-z0-9_]{2,32}$'
   and not exists(select 1 from public.guest_profiles other where other.handle=p.handle and other.user_id<>me)
 ) then raise exception using errcode='P0001',message='DM_UNAVAILABLE'; end if;
 select accepts_requests into allowed from public.dm_settings where user_id=target for share;
 if allowed is not true then raise exception using errcode='P0001',message='DM_UNAVAILABLE'; end if;
 insert into public.dm_threads(sender_id,recipient_id) values(me,target) on conflict do nothing returning id into thread;
 if thread is null then raise exception using errcode='P0001',message='DM_UNAVAILABLE'; end if;
 return thread;
end;
$fn$;

create function public.dm_decide(thread uuid, decision text) returns text
language plpgsql security definer set search_path = ''
as $fn$
declare me uuid:=auth.uid(); row public.dm_threads%rowtype; next_state text;
begin
 if me is null then raise exception using errcode='42501',message='Access denied'; end if;
 select * into row from public.dm_threads where id=thread and me in (sender_id,recipient_id) for update;
 if not found then raise exception using errcode='42501',message='Access denied'; end if;
 if decision='accept' and row.state='pending' and row.recipient_id=me then next_state:='accepted';
 elsif decision='decline' and row.state='pending' and row.recipient_id=me then next_state:='closed';
 elsif decision='close' and row.state in ('pending','accepted') then next_state:='closed';
 elsif decision='block' and row.state in ('pending','accepted','closed') then next_state:='blocked';
 else raise exception using errcode='22023',message='Unavailable transition'; end if;
 update public.dm_threads set state=next_state,updated_at=clock_timestamp() where id=thread;
 return next_state;
end;
$fn$;

create function public.dm_send(thread uuid, message text) returns uuid
language plpgsql security definer set search_path = ''
as $fn$
declare me uuid:=auth.uid(); row public.dm_threads%rowtype; sent uuid;
begin
 if me is null then raise exception using errcode='42501',message='Access denied'; end if;
 if message is null or char_length(btrim(message,E' \n\r\t')) not between 1 and 2000 then
   raise exception using errcode='22023',message='Invalid message';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('dm-send:' || me::text,0));
 select * into row from public.dm_threads where id=thread and me in (sender_id,recipient_id) for update;
 if not found or row.state<>'accepted' then raise exception using errcode='42501',message='Access denied'; end if;
 if (select count(*) from public.dm_messages where sender_id=me and created_at > clock_timestamp()-interval '1 minute') >= 12 then
   raise exception using errcode='P0001',message='DM_SEND_LIMIT';
 end if;
 insert into public.dm_messages(thread_id,sender_id,body) values(thread,me,btrim(message,E' \n\r\t')) returning id into sent;
 update public.dm_threads set updated_at=clock_timestamp() where id=thread;
 return sent;
end;
$fn$;

revoke all on function public.dm_set_preferences(boolean), public.dm_request(text), public.dm_decide(uuid,text), public.dm_send(uuid,text) from public,anon,authenticated;
grant execute on function public.dm_set_preferences(boolean), public.dm_request(text), public.dm_decide(uuid,text), public.dm_send(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
