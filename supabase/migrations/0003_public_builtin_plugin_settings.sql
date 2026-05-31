drop policy if exists "public read builtin plugin settings" on public.plugin_settings;

create policy "public read builtin plugin settings" on public.plugin_settings for select using (
  plugin_id in ('noteflare-seo', 'noteflare-code-highlight')
);
