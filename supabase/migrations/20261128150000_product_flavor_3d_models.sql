alter table public.product_flavors
  add column model_url text
    check (
      model_url is null
      or (
        length(model_url) <= 2048
        and pg_catalog.regexp_replace(pg_catalog.lower(model_url), '[?#].*$', '') ~ '\.(glb|gltf)$'
      )
    );

update public.product_flavors
set model_url = products.image_url,
    image_url = null
from public.products
where product_flavors.product_id = products.id
  and product_flavors.image_url = products.image_url
  and products.image_url is not null
  and pg_catalog.regexp_replace(pg_catalog.lower(products.image_url), '[?#].*$', '') ~ '\.(glb|gltf)$';

update public.product_flavors
set model_url = coalesce(model_url, image_url),
    image_url = null
where image_url is not null
  and pg_catalog.regexp_replace(pg_catalog.lower(image_url), '[?#].*$', '') ~ '\.(glb|gltf)$';

update public.products
set image_url = null
where image_url is not null
  and pg_catalog.regexp_replace(pg_catalog.lower(image_url), '[?#].*$', '') ~ '\.(glb|gltf)$';

alter table public.products
  add constraint products_image_url_not_3d_check
  check (
    image_url is null
    or pg_catalog.regexp_replace(pg_catalog.lower(image_url), '[?#].*$', '') !~ '\.(glb|gltf)$'
  );

alter table public.product_flavors
  add constraint product_flavors_image_url_not_3d_check
  check (
    image_url is null
    or pg_catalog.regexp_replace(pg_catalog.lower(image_url), '[?#].*$', '') !~ '\.(glb|gltf)$'
  );

create function public.save_product_flavor_media(
  p_product_id uuid,
  p_flavors jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_flavor jsonb;
  v_flavor_name text;
  v_updated_count integer;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Solo administración puede guardar imágenes y modelos de sabores.'
      using errcode = '42501';
  end if;

  if p_product_id is null
     or p_flavors is null
     or pg_catalog.jsonb_typeof(p_flavors) <> 'array'
     or pg_catalog.jsonb_array_length(p_flavors) not between 1 and 100
  then
    raise exception 'Los datos multimedia de sabores no son válidos.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_flavors) as flavors(value)
    where pg_catalog.jsonb_typeof(flavors.value) <> 'object'
       or nullif(pg_catalog.btrim(flavors.value ->> 'flavor'), '') is null
       or (
         flavors.value ? 'image_url'
         and pg_catalog.jsonb_typeof(flavors.value -> 'image_url') not in ('string', 'null')
       )
       or (
         flavors.value ? 'model_url'
         and pg_catalog.jsonb_typeof(flavors.value -> 'model_url') not in ('string', 'null')
       )
       or length(coalesce(flavors.value ->> 'image_url', '')) > 2048
       or length(coalesce(flavors.value ->> 'model_url', '')) > 2048
       or pg_catalog.regexp_replace(
         pg_catalog.lower(coalesce(flavors.value ->> 'image_url', '')),
         '[?#].*$',
         ''
       ) ~ '\.(glb|gltf)$'
       or (
         nullif(pg_catalog.btrim(flavors.value ->> 'model_url'), '') is not null
         and pg_catalog.regexp_replace(
           pg_catalog.lower(flavors.value ->> 'model_url'),
           '[?#].*$',
           ''
         ) !~ '\.(glb|gltf)$'
       )
  ) then
    raise exception 'Cada sabor debe incluir una imagen normal y un modelo 3D .glb/.gltf válido.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_flavors) as flavors(value)
    group by pg_catalog.lower(pg_catalog.btrim(flavors.value ->> 'flavor'))
    having count(*) > 1
  ) then
    raise exception 'Los sabores de un producto no se pueden repetir.'
      using errcode = '22023';
  end if;

  for v_flavor in
    select value from pg_catalog.jsonb_array_elements(p_flavors)
  loop
    v_flavor_name := pg_catalog.btrim(v_flavor ->> 'flavor');

    update public.product_flavors
    set image_url = nullif(pg_catalog.btrim(v_flavor ->> 'image_url'), ''),
        model_url = nullif(pg_catalog.btrim(v_flavor ->> 'model_url'), '')
    where product_id = p_product_id
      and pg_catalog.lower(flavor) = pg_catalog.lower(v_flavor_name);

    get diagnostics v_updated_count = row_count;
    if v_updated_count <> 1 then
      raise exception 'No se encontró el sabor "%" en el producto.', v_flavor_name
        using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke all on function public.save_product_flavor_media(uuid, jsonb) from public, anon;
grant execute on function public.save_product_flavor_media(uuid, jsonb) to authenticated;
revoke all on function public.save_product_flavor_images(uuid, jsonb) from public, anon, authenticated;
