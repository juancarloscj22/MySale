alter table public.site_settings
  add column if not exists store_logo_image_url text
    check (
      store_logo_image_url is null
      or length(store_logo_image_url) <= 2048
    );
