-- Marsflier 创作者专属「已登录用户名册」表（严格仅站长本人可读，访客完全不可查）
create table if not exists public.user_directory (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  avatar_url text not null default '',
  account_role text not null default 'reader',
  login_count integer not null default 1,
  last_device text not null default '',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_user_directory_last_seen on public.user_directory (last_seen_at desc);

alter table public.user_directory enable row level security;

-- 严格权限：只有创作者本人可以读取所有已登录用户信息
drop policy if exists "Only creator can read user directory" on public.user_directory;
create policy "Only creator can read user directory"
on public.user_directory for select
using ((auth.jwt() ->> 'email') = 'ye970314@outlook.com');

-- 已登录用户仅可写入/更新自己的活跃心跳记录（绝不可读取他人）
drop policy if exists "Users can upsert own directory row" on public.user_directory;
create policy "Users can upsert own directory row"
on public.user_directory for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can update own directory row" on public.user_directory;
create policy "Users can update own directory row"
on public.user_directory for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update on public.user_directory to authenticated;

-- 自动把历史已注册的所有 Supabase Auth 用户一次性回填进来
insert into public.user_directory (
  user_id,
  email,
  display_name,
  avatar_url,
  account_role,
  login_count,
  last_seen_at,
  created_at
)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(
    nullif(u.raw_user_meta_data ->> 'display_name', ''),
    split_part(coalesce(u.email, ''), '@', 1),
    'Reader'
  ),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', ''),
  case
    when lower(coalesce(u.email, '')) = 'ye970314@outlook.com' then 'admin'
    else coalesce(nullif(u.raw_user_meta_data ->> 'account_role', ''), 'reader')
  end,
  1,
  coalesce(u.last_sign_in_at, u.created_at, now()),
  coalesce(u.created_at, now())
from auth.users u
on conflict (user_id) do update set
  email = excluded.email,
  last_seen_at = greatest(public.user_directory.last_seen_at, excluded.last_seen_at);

-- 新用户注册时自动写入 user_directory
create or replace function public.handle_new_user_directory()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_directory (
    user_id,
    email,
    display_name,
    avatar_url,
    account_role,
    login_count,
    last_seen_at,
    created_at
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, ''), '@', 1),
      'Reader'
    ),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', ''),
    case
      when lower(coalesce(new.email, '')) = 'ye970314@outlook.com' then 'admin'
      else coalesce(nullif(new.raw_user_meta_data ->> 'account_role', ''), 'reader')
    end,
    1,
    coalesce(new.last_sign_in_at, now()),
    coalesce(new.created_at, now())
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_directory on auth.users;
create trigger on_auth_user_created_directory
after insert on auth.users
for each row execute procedure public.handle_new_user_directory();

notify pgrst, 'reload schema';
