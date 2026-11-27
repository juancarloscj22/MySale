alter table public.site_settings
  add column if not exists home_model_url text
    check (
      home_model_url is null
      or length(home_model_url) <= 2048
    );
