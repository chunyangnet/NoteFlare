create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'viewer' check (role in ('admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'post' check (type in ('post', 'page', 'note')),
  title text not null,
  slug text not null unique,
  excerpt text not null default '',
  content_md text not null default '',
  content_html text,
  content_text text,
  toc_json jsonb not null default '[]'::jsonb,
  cover_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'scheduled', 'private', 'trash')),
  visibility text not null default 'public' check (visibility in ('public', 'private', 'password')),
  password_hash text,
  author_id uuid references public.profiles(id),
  category_id uuid references public.categories(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  seo_title text,
  seo_description text,
  allow_comments boolean not null default true,
  comment_count int not null default 0,
  view_count int not null default 0,
  like_count int not null default 0
);

create table public.post_tags (
  post_id uuid not null references public.posts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (post_id, tag_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  author_user_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  author_email_hash text not null,
  author_email_encrypted text,
  author_url text,
  content text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'spam', 'trash')),
  ip_hash text,
  user_agent_hash text,
  moderation_reason text,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email_hash text not null,
  email_encrypted text,
  website text,
  subject text,
  content text not null,
  status text not null default 'unread' check (status in ('unread', 'read', 'archived', 'spam')),
  ip_hash text,
  user_agent_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  path text not null,
  public_url text not null,
  mime_type text not null,
  size_bytes int not null check (size_bytes >= 0),
  width int,
  height int,
  alt text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (bucket, path)
);

create table public.site_settings (
  key text primary key,
  value_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.plugin_settings (
  plugin_id text primary key,
  enabled boolean not null default false,
  config_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.usage_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('vercel', 'supabase')),
  metric_key text not null,
  metric_label text not null,
  used_value numeric not null default 0,
  limit_value numeric,
  unit text not null,
  period_start timestamptz,
  period_end timestamptz,
  raw_json jsonb,
  source text not null check (source in ('api', 'sql', 'estimate', 'manual')),
  created_at timestamptz not null default now()
);

create table public.moderation_rules (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('keyword', 'email_hash', 'ip_hash', 'url_domain')),
  pattern text not null,
  action text not null check (action in ('pending', 'spam', 'block')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.noteflare_collect_supabase_usage()
returns table (
  metric_key text,
  metric_label text,
  used_value numeric,
  limit_value numeric,
  unit text,
  raw_json jsonb,
  source text
)
language sql
stable
security definer
set search_path = public
as $$
  with table_sizes as (
    select *
    from (
      values
        ('posts', to_regclass('public.posts')),
        ('comments', to_regclass('public.comments')),
        ('media', to_regclass('public.media')),
        ('messages', to_regclass('public.messages')),
        ('audit_logs', to_regclass('public.audit_logs'))
    ) as tracked(table_name, relation_id)
    where relation_id is not null
  ),
  media_size as (
    select coalesce(sum(size_bytes), 0)::numeric as bytes
    from public.media
  )
  select
    'database_size'::text,
    'Database size'::text,
    round((pg_database_size(current_database())::numeric / 1024 / 1024), 2),
    500::numeric,
    'MB'::text,
    jsonb_build_object('database', current_database()),
    'sql'::text
  union all
  select
    'storage_size_estimate'::text,
    'Storage size estimate'::text,
    round((media_size.bytes / 1024 / 1024), 2),
    1024::numeric,
    'MB'::text,
    jsonb_build_object('source_table', 'media', 'estimated_from', 'media.size_bytes'),
    'estimate'::text
  from media_size
  union all
  select
    'table_' || table_name || '_size',
    initcap(replace(table_name, '_', ' ')) || ' table size',
    round((pg_total_relation_size(relation_id)::numeric / 1024 / 1024), 2),
    null::numeric,
    'MB'::text,
    jsonb_build_object('table', table_name),
    'sql'::text
  from table_sizes;
$$;

create index posts_public_idx on public.posts (status, visibility, published_at desc);
create index posts_category_idx on public.posts (category_id);
create index comments_post_status_idx on public.comments (post_id, status, created_at);
create index usage_snapshots_provider_metric_idx on public.usage_snapshots (provider, metric_key, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
for each row execute function public.set_updated_at();
create trigger tags_set_updated_at before update on public.tags
for each row execute function public.set_updated_at();
create trigger posts_set_updated_at before update on public.posts
for each row execute function public.set_updated_at();
create trigger comments_set_updated_at before update on public.comments
for each row execute function public.set_updated_at();
create trigger messages_set_updated_at before update on public.messages
for each row execute function public.set_updated_at();
create trigger plugin_settings_set_updated_at before update on public.plugin_settings
for each row execute function public.set_updated_at();
create trigger moderation_rules_set_updated_at before update on public.moderation_rules
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;
alter table public.comments enable row level security;
alter table public.messages enable row level security;
alter table public.media enable row level security;
alter table public.site_settings enable row level security;
alter table public.plugin_settings enable row level security;
alter table public.usage_snapshots enable row level security;
alter table public.moderation_rules enable row level security;
alter table public.audit_logs enable row level security;

create policy "public read categories" on public.categories for select using (true);
create policy "public read tags" on public.tags for select using (true);
create policy "public read post tags" on public.post_tags for select using (
  exists (
    select 1 from public.posts
    where posts.id = post_tags.post_id
      and posts.status = 'published'
      and posts.visibility = 'public'
  )
);
create policy "public read published posts" on public.posts for select using (
  status = 'published' and visibility = 'public'
);
create policy "public read approved comments" on public.comments for select using (
  status = 'approved'
);
create policy "public read safe site settings" on public.site_settings for select using (
  key in (
    'site.title',
    'site.description',
    'site.logo_url',
    'theme.mode',
    'theme.density',
    'comments.enabled',
    'comments.default_status',
    'comments.close_after_days',
    'contact.enabled',
    'contact.default_status',
    'security.turnstile_enabled',
    'security.turnstile_protect_login',
    'security.turnstile_protect_comments',
    'security.turnstile_protect_contact',
    'announcement.enabled',
    'announcement.content',
    'navigation.items',
    'footer.links',
    'cdn.external_assets_enabled',
    'cdn.provider',
    'cdn.asset_map',
    'maintenance.enabled',
    'maintenance.message'
  )
);

create policy "admin manage profiles" on public.profiles for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage tags" on public.tags for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage posts" on public.posts for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage post tags" on public.post_tags for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage comments" on public.comments for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage messages" on public.messages for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage media" on public.media for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage site settings" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());
create policy "public read builtin plugin settings" on public.plugin_settings for select using (
  plugin_id in ('noteflare-seo', 'noteflare-code-highlight')
);
create policy "admin manage plugin settings" on public.plugin_settings for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage usage snapshots" on public.usage_snapshots for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manage moderation rules" on public.moderation_rules for all using (public.is_admin()) with check (public.is_admin());
create policy "admin read audit logs" on public.audit_logs for select using (public.is_admin());
create policy "admin insert audit logs" on public.audit_logs for insert with check (public.is_admin());

insert into public.site_settings (key, value_json) values
  ('site.title', '"NoteFlare"'::jsonb),
  ('site.description', '"A free-tier friendly personal blog CMS."'::jsonb),
  ('theme.mode', '"portal"'::jsonb),
  ('theme.density', '"comfortable"'::jsonb),
  ('comments.enabled', 'true'::jsonb),
  ('comments.default_status', '"pending"'::jsonb),
  ('comments.close_after_days', '0'::jsonb),
  ('contact.enabled', 'true'::jsonb),
  ('contact.default_status', '"unread"'::jsonb),
  ('security.turnstile_enabled', 'false'::jsonb),
  ('security.turnstile_protect_login', 'false'::jsonb),
  ('security.turnstile_protect_comments', 'false'::jsonb),
  ('security.turnstile_protect_contact', 'false'::jsonb),
  ('announcement.enabled', 'true'::jsonb),
  ('announcement.content', '"Welcome to NoteFlare."'::jsonb),
  ('navigation.items', '[{"label":"Home","href":"/"},{"label":"Archive","href":"/archive"},{"label":"Search","href":"/search"}]'::jsonb),
  ('footer.links', '[{"label":"RSS","href":"/rss.xml"}]'::jsonb),
  ('cdn.external_assets_enabled', 'false'::jsonb),
  ('cdn.provider', '"local"'::jsonb),
  ('cdn.asset_map', '{"allowedHosts":[],"stylesheets":[],"scripts":[]}'::jsonb),
  ('maintenance.enabled', 'false'::jsonb),
  ('maintenance.message', '"The site is temporarily in maintenance mode. Please check back soon."'::jsonb)
on conflict (key) do nothing;

insert into public.plugin_settings (plugin_id, enabled, config_json) values
  ('noteflare-seo', true, '{"openGraph":true,"twitterCard":true,"jsonLdArticle":true,"completenessHints":true}'::jsonb),
  ('noteflare-code-highlight', true, '{"theme":"github-light","lineNumbers":false,"copyButton":true}'::jsonb)
on conflict (plugin_id) do nothing;
