-- 为创作者私藏与访客黑胶分别新增自定义歌单名称字段
alter table public.favorite_tracks
  add column if not exists playlist_name text not null default '默认歌单';

alter table public.guest_tracks
  add column if not exists playlist_name text not null default '我的黑胶';

grant update on public.guest_tracks to authenticated;

drop policy if exists "Authors or admin can update guest tracks" on public.guest_tracks;
create policy "Authors or admin can update guest tracks"
on public.guest_tracks for update
using (auth.uid() = user_id or (auth.jwt() ->> 'email') = 'ye970314@outlook.com')
with check (auth.uid() = user_id or (auth.jwt() ->> 'email') = 'ye970314@outlook.com');

notify pgrst, 'reload schema';
