alter table public.site_settings
  add column if not exists model_exposure numeric(3, 2) not null default 0.75
    check (model_exposure between 0.2 and 1.5),
  add column if not exists model_tone_mapping text not null default 'aces'
    check (model_tone_mapping in ('aces', 'agx', 'neutral')),
  add column if not exists model_shadow_intensity numeric(3, 2) not null default 0.8
    check (model_shadow_intensity between 0 and 2),
  add column if not exists model_shadow_softness numeric(3, 2) not null default 0.8
    check (model_shadow_softness between 0 and 1);

create function public.save_model_lighting_settings(
  p_exposure numeric,
  p_tone_mapping text,
  p_shadow_intensity numeric,
  p_shadow_softness numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select public.is_developer()) then
    raise exception 'Solo desarrolladores pueden cambiar la iluminación 3D.'
      using errcode = '42501';
  end if;

  if p_exposure is null or p_exposure not between 0.2 and 1.5
     or p_tone_mapping is null
     or p_tone_mapping not in ('aces', 'agx', 'neutral')
     or p_shadow_intensity is null or p_shadow_intensity not between 0 and 2
     or p_shadow_softness is null or p_shadow_softness not between 0 and 1
  then
    raise exception 'Los valores de iluminación 3D no son válidos.'
      using errcode = '22023';
  end if;

  update public.site_settings
  set model_exposure = p_exposure,
      model_tone_mapping = p_tone_mapping,
      model_shadow_intensity = p_shadow_intensity,
      model_shadow_softness = p_shadow_softness
  where id = true;

  if not found then
    raise exception 'No se encontró la configuración de tienda.'
      using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.save_model_lighting_settings(numeric, text, numeric, numeric)
  from public, anon;
grant execute on function public.save_model_lighting_settings(numeric, text, numeric, numeric)
  to authenticated;
