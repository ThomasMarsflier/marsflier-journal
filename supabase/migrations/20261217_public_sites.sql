-- Run after 20261212_guest_community. No existing content is published.
begin;
create table public.member_sites (
  user_id uuid primary key references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9_]{3,24}$'),
  name text not null check (length(trim(name)) between 1 and 40),
  bio text not null default '' check (length(bio)<=180),
  cover text not null default '' check (length(cover)<=1024),
  theme text not null check (theme in ('press','folio','night')),
  picks uuid[] not null default '{}' check (cardinality(picks)<=12),
  published boolean not null default false
);
alter table public.member_sites enable row level security;
revoke all on public.member_sites from anon, authenticated;
grant select on public.member_sites to anon, authenticated;
grant insert, update on public.member_sites to authenticated;
create policy read_sites on public.member_sites for select using (published or auth.uid()=user_id);
create policy create_site on public.member_sites for insert with check (auth.uid()=user_id);
create policy edit_site on public.member_sites for update using (auth.uid()=user_id) with check (auth.uid()=user_id);
notify pgrst, 'reload schema';
commit;
