-- Run after 20261217_public_sites. Existing sites receive an empty clips list.
begin;

create function public.valid_clipping_refs(items jsonb) returns boolean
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
      or (item->>'kind') not in ('entry','guest')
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

create table public.clipping_drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb check (public.valid_clipping_refs(items))
);
alter table public.clipping_drafts enable row level security;
revoke all on public.clipping_drafts from public, anon, authenticated;
grant select, insert, update on public.clipping_drafts to authenticated;
create policy own_clipping_draft on public.clipping_drafts
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter table public.member_sites
  add column clippings jsonb not null default '[]'::jsonb check (public.valid_clipping_refs(clippings));

-- A single row upsert serializes appends: simultaneous clicks are not lost.
-- Invoker retains RLS; no user id parameter and no privilege escalation.
create function public.append_clipping(item jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  result jsonb;
  one_item jsonb := jsonb_build_array(item);
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if not public.valid_clipping_refs(one_item) then
    raise exception 'invalid clipping' using errcode = '22023';
  end if;
  insert into public.clipping_drafts as drafts (user_id, items)
  values (auth.uid(), one_item)
  on conflict (user_id) do update
  set items = case
    when drafts.items @> jsonb_build_array(jsonb_build_object('kind',item->>'kind','id',item->>'id'))
      then drafts.items
    else drafts.items || one_item
  end
  returning items into result;
  return result;
end
$$;
revoke all on function public.append_clipping(jsonb) from public, anon, authenticated;
grant execute on function public.append_clipping(jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
