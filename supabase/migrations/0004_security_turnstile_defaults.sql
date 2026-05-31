drop policy if exists "public read safe site settings" on public.site_settings;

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

insert into public.site_settings (key, value_json) values
  ('security.turnstile_enabled', 'false'::jsonb),
  ('security.turnstile_protect_login', 'false'::jsonb),
  ('security.turnstile_protect_comments', 'false'::jsonb),
  ('security.turnstile_protect_contact', 'false'::jsonb)
on conflict (key) do nothing;
