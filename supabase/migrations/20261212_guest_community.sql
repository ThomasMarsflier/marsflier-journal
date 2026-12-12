-- Marsflier 访客社区（X 风格主页 + 访客独立作品表 + 精选评论权限加固）
-- 在 Supabase 控制台 → SQL Editor 中直接运行即可

-- 1. 访客个人资料表（头像、主页背景、昵称、@handle、个性签名）
create table if not exists public.guest_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '访客',
  handle text not null default '',
  bio text not null default '',
  avatar_url text not null default '',
  banner_url text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.guest_profiles enable row level security;

drop policy if exists "Public can read guest profiles" on public.guest_profiles;
create policy "Public can read guest profiles"
on public.guest_profiles for select
using (true);

drop policy if exists "Users can insert own guest profile" on public.guest_profiles;
create policy "Users can insert own guest profile"
on public.guest_profiles for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can update own guest profile" on public.guest_profiles;
create policy "Users can update own guest profile"
on public.guest_profiles for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- 2. 访客独立作品表（与创作者的 public.entries 彻底隔离）
create table if not exists public.guest_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '访客',
  author_handle text not null default '',
  author_avatar text not null default '',
  title text not null default '',
  content text not null,
  cover_url text not null default '',
  category text not null default '随想',
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_guest_posts_created_at on public.guest_posts (created_at desc);
create index if not exists idx_guest_posts_user_id on public.guest_posts (user_id);

alter table public.guest_posts enable row level security;

drop policy if exists "Public can read guest posts" on public.guest_posts;
create policy "Public can read guest posts"
on public.guest_posts for select
using (true);

drop policy if exists "Authenticated users can create guest posts" on public.guest_posts;
create policy "Authenticated users can create guest posts"
on public.guest_posts for insert
with check (auth.uid() = user_id);

drop policy if exists "Authors or admin can update guest posts" on public.guest_posts;
create policy "Authors or admin can update guest posts"
on public.guest_posts for update
using (
  auth.uid() = user_id
  or (auth.jwt() ->> 'email') = 'ye970314@outlook.com'
);

drop policy if exists "Authors or admin can delete guest posts" on public.guest_posts;
create policy "Authors or admin can delete guest posts"
on public.guest_posts for delete
using (
  auth.uid() = user_id
  or (auth.jwt() ->> 'email') = 'ye970314@outlook.com'
);

-- 3. 允许已登录访客将头像、主页背景与作品配图上传到 media 桶的 guests/<user_id>/ 目录
drop policy if exists "Guests can upload to own folder" on storage.objects;
create policy "Guests can upload to own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = 'guests'
  and (storage.foldername(name))[2] = auth.uid()::text
);

drop policy if exists "Guests can update own folder" on storage.objects;
create policy "Guests can update own folder"
on storage.objects for update
to authenticated
using (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = 'guests'
  and (storage.foldername(name))[2] = auth.uid()::text
);

-- 4. 确保评论精选审核权限仅归创作者本人
drop policy if exists "Admin manages reactions" on public.entry_reactions;
create policy "Admin manages reactions"
on public.entry_reactions for all
using ((auth.jwt() ->> 'email') = 'ye970314@outlook.com')
with check ((auth.jwt() ->> 'email') = 'ye970314@outlook.com');

-- 5. 授予 anon 与 authenticated 角色表级操作权限（RLS 策略会在行级严格兜底）
grant usage on schema public to anon, authenticated;
grant select on public.guest_profiles to anon, authenticated;
grant insert, update on public.guest_profiles to authenticated;
grant select on public.guest_posts to anon, authenticated;
grant insert, update, delete on public.guest_posts to authenticated;
notify pgrst, 'reload schema';
