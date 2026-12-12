-- ============================================================================
-- Marsflier Digital Garden · 完整数据库初始化脚本（V1 + V2 一键执行）
-- 在新 Supabase 项目的 SQL Editor 中整段复制运行即可
-- ============================================================================

-- 1. 个人扉页与全站配置表（单行）
create table if not exists public.site_profile (
  id int primary key default 1 check (id = 1),
  display_name text not null default 'Marsflier',
  monogram text not null default 'M',
  slogan text not null default '把生活过成一篇不必迎合算法的随笔。',
  bio text not null default E'一个习惯在公式推演与文学阅读之间切换频道的普通人。\n比起追逐转瞬即逝的热点，更愿意花时间拆解一本书的叙事结构，或者留住某个冬日午后的光影。\n这是我的数字花园，存放所有不愿被快餐时代消化的思考。',
  avatar_url text,
  portrait_url text,
  live_status text not null default 'Online · 沉浸写作中',
  location text not null default '深度阅读 · 独立表达 · 长期观察',
  social_links jsonb not null default '[
    {"label": "GitHub", "url": "https://github.com"},
    {"label": "Email", "url": "mailto:hello@example.com"},
    {"label": "RSS", "url": "/feed.xml"}
  ]'::jsonb,
  start_here_config jsonb not null default '{
    "title": "Start Here",
    "subtitle": "初次见面，从这三篇认识我。",
    "featured_slugs": []
  }'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.site_profile (id) values (1) on conflict do nothing;

-- 2. 核心内容表（统一承载 essay / memo / photo / media 4 类卡片）
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  card_type text not null check (card_type in ('essay', 'memo', 'photo', 'media')),
  aspect_ratio text not null default '3:4'
    check (aspect_ratio in ('3:4', '1:1', '4:3', '2:3', '3:2', '16:9', '9:16')),
  title text,
  excerpt text,
  content_md text not null default '',
  cover_url text,
  cover_template text not null default 'editorial-classic'
    check (cover_template in ('editorial-classic', 'editorial-minimal', 'editorial-accent', 'photo-full')),
  tags text[] not null default '{}',
  meta jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  is_pinned boolean not null default false,
  views_count int not null default 0,
  published_at timestamptz default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_entries_status_published
  on public.entries (status, published_at desc);
create index if not exists idx_entries_card_type
  on public.entries (card_type);

-- 自动维护 updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists on_entries_updated on public.entries;
create trigger on_entries_updated
  before update on public.entries
  for each row execute procedure public.handle_updated_at();

drop trigger if exists on_profile_updated on public.site_profile;
create trigger on_profile_updated
  before update on public.site_profile
  for each row execute procedure public.handle_updated_at();

-- 3. 读者精选留言表（V2）
create table if not exists public.entry_reactions (
  id uuid primary key default gen_random_uuid(),
  entry_slug text not null,
  author_name text not null default '匿名读者',
  content text not null,
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_entry_reactions_slug_approved
  on public.entry_reactions (entry_slug, is_approved, created_at desc);

-- 4. 邮件订阅者表（V2）
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  source text not null default 'colophon',
  created_at timestamptz not null default now()
);

-- 5. 匿名鼓掌计数 RPC
create or replace function public.increment_entry_claps(target_slug text)
returns int as $$
declare
  next_count int;
begin
  update public.entries
    set views_count = coalesce(views_count, 0) + 1
    where slug = target_slug
    returning views_count into next_count;
  return coalesce(next_count, 0);
end;
$$ language plpgsql security definer;

-- 6. RLS 安全策略
alter table public.site_profile enable row level security;
alter table public.entries enable row level security;
alter table public.entry_reactions enable row level security;
alter table public.subscribers enable row level security;

drop policy if exists "Public can read site profile" on public.site_profile;
create policy "Public can read site profile"
  on public.site_profile for select using (true);

drop policy if exists "Admin full access to site profile" on public.site_profile;
create policy "Admin full access to site profile"
  on public.site_profile for all to authenticated using (true) with check (true);

drop policy if exists "Public can read published entries" on public.entries;
create policy "Public can read published entries"
  on public.entries for select using (status = 'published');

drop policy if exists "Admin full access to entries" on public.entries;
create policy "Admin full access to entries"
  on public.entries for all to authenticated using (true) with check (true);

drop policy if exists "Public can read approved reactions" on public.entry_reactions;
create policy "Public can read approved reactions"
  on public.entry_reactions for select using (is_approved = true);

drop policy if exists "Public can submit reactions" on public.entry_reactions;
create policy "Public can submit reactions"
  on public.entry_reactions for insert with check (is_approved = false);

drop policy if exists "Admin full access to reactions" on public.entry_reactions;
create policy "Admin full access to reactions"
  on public.entry_reactions for all to authenticated using (true) with check (true);

drop policy if exists "Public can subscribe" on public.subscribers;
create policy "Public can subscribe"
  on public.subscribers for insert with check (true);

drop policy if exists "Admin full access to subscribers" on public.subscribers;
create policy "Admin full access to subscribers"
  on public.subscribers for all to authenticated using (true) with check (true);

-- 7. 我喜欢的音乐私藏表
create table if not exists public.favorite_tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null,
  album text,
  cover_url text,
  audio_url text,
  external_url text,
  mood text,
  note text,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.favorite_tracks enable row level security;

drop policy if exists "Public can read favorite tracks" on public.favorite_tracks;
create policy "Public can read favorite tracks"
  on public.favorite_tracks for select using (true);

drop policy if exists "Admin full access to favorite tracks" on public.favorite_tracks;
create policy "Admin full access to favorite tracks"
  on public.favorite_tracks for all to authenticated using (true) with check (true);
