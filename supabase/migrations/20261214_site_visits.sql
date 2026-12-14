-- Marsflier 全站真实访客记录表（支持未登录匿名访客 + IP 归属地识别，严格仅创作者本人可读）
create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null default '',
  ip_masked text not null default '',
  country text not null default '',
  region text not null default '',
  city text not null default '',
  location_label text not null default '未知地区',
  path text not null default '/',
  referrer text not null default '',
  device text not null default '',
  is_logged_in boolean not null default false,
  user_id uuid null references auth.users(id) on delete set null,
  visited_at timestamptz not null default now()
);

create index if not exists idx_site_visits_visited_at on public.site_visits (visited_at desc);
create index if not exists idx_site_visits_visitor_id on public.site_visits (visitor_id);
create index if not exists idx_site_visits_location on public.site_visits (location_label);

alter table public.site_visits enable row level security;

-- 严格权限：只有创作者本人可以读取全站访客记录
drop policy if exists "Only creator can read site visits" on public.site_visits;
create policy "Only creator can read site visits"
on public.site_visits for select
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'ye970314@outlook.com');

-- 允许未登录访客与已登录用户通过接口写入访问记录（绝不可读取、修改或删除）
drop policy if exists "Anyone can insert site visits" on public.site_visits;
create policy "Anyone can insert site visits"
on public.site_visits for insert
to anon, authenticated
with check (true);

grant usage on schema public to anon, authenticated;
grant insert on public.site_visits to anon, authenticated;
grant select on public.site_visits to authenticated;

notify pgrst, 'reload schema';
