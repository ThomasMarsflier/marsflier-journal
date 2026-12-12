-- Marsflier 访客黑胶收藏表（与创作者 favorite_tracks 独立隔离）
create table if not exists public.guest_tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '访客',
  title text not null,
  artist text not null default '',
  album text not null default '',
  cover_url text not null default '',
  audio_url text not null default '',
  external_url text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_guest_tracks_created_at on public.guest_tracks (created_at desc);

alter table public.guest_tracks enable row level security;

drop policy if exists "Public can read guest tracks" on public.guest_tracks;
create policy "Public can read guest tracks"
on public.guest_tracks for select using (true);

drop policy if exists "Authenticated users can add guest tracks" on public.guest_tracks;
create policy "Authenticated users can add guest tracks"
on public.guest_tracks for insert with check (auth.uid() = user_id);

drop policy if exists "Authors or admin can delete guest tracks" on public.guest_tracks;
create policy "Authors or admin can delete guest tracks"
on public.guest_tracks for delete
using (auth.uid() = user_id or (auth.jwt() ->> 'email') = 'ye970314@outlook.com');

grant usage on schema public to anon, authenticated;
grant select on public.guest_tracks to anon, authenticated;
grant insert, delete on public.guest_tracks to authenticated;
notify pgrst, 'reload schema';
