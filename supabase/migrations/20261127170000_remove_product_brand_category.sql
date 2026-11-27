drop function public.save_product(
  uuid, text, text, numeric, numeric, text, uuid, text, integer, text, boolean, jsonb
);

alter table public.products
  drop column brand,
  drop column category_id;

drop table public.categories;

create function public.save_product(
  p_product_id uuid,
  p_name text,
  p_description text,
  p_price numeric,
  p_discount_percent numeric,
  p_nicotine text,
  p_puffs integer,
  p_image_url text,
  p_active boolean,
  p_flavors jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id uuid := p_product_id;
  v_flavor jsonb;
  v_flavor_id uuid;
  v_flavor_name text;
  v_flavor_stock integer;
  v_flavor_active boolean;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Solo administración puede guardar productos.'
      using errcode = '42501';
  end if;

  if p_name is null or length(pg_catalog.btrim(p_name)) not between 1 and 200
     or p_price is null or p_price < 0
     or p_discount_percent is null or p_discount_percent < 0 or p_discount_percent > 100
     or p_active is null
     or p_flavors is null
  then
    raise exception 'Los datos del producto no son válidos.'
      using errcode = '22023';
  end if;

  if pg_catalog.jsonb_typeof(p_flavors) <> 'array' then
    raise exception 'Los sabores deben enviarse como una lista.'
      using errcode = '22023';
  end if;

  if pg_catalog.jsonb_array_length(p_flavors) not between 1 and 100 then
    raise exception 'El producto debe tener entre 1 y 100 sabores.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_flavors) as flavors(value)
    where pg_catalog.jsonb_typeof(flavors.value) <> 'object'
       or nullif(pg_catalog.btrim(flavors.value ->> 'flavor'), '') is null
       or length(pg_catalog.btrim(flavors.value ->> 'flavor')) > 100
       or pg_catalog.jsonb_typeof(flavors.value -> 'stock') is distinct from 'number'
       or (flavors.value ->> 'stock') !~ '^[0-9]{1,9}$'
       or pg_catalog.jsonb_typeof(flavors.value -> 'active') is distinct from 'boolean'
  ) then
    raise exception 'Cada sabor debe tener un nombre, stock entero y estado válido.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_flavors) as flavors(value)
    where flavors.value -> 'active' = 'true'::jsonb
  ) then
    raise exception 'El producto debe tener al menos un sabor activo.'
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

  if v_product_id is null then
    insert into public.products (
      name, description, price, discount_percent, stock, flavor,
      nicotine, puffs, image_url, active
    )
    values (
      pg_catalog.btrim(p_name), nullif(pg_catalog.btrim(p_description), ''),
      p_price, p_discount_percent, 0, null,
      nullif(pg_catalog.btrim(p_nicotine), ''), p_puffs,
      nullif(pg_catalog.btrim(p_image_url), ''), p_active
    )
    returning id into v_product_id;
  else
    update public.products
    set name = pg_catalog.btrim(p_name),
        description = nullif(pg_catalog.btrim(p_description), ''),
        price = p_price,
        discount_percent = p_discount_percent,
        nicotine = nullif(pg_catalog.btrim(p_nicotine), ''),
        puffs = p_puffs,
        image_url = nullif(pg_catalog.btrim(p_image_url), ''),
        active = p_active
    where id = v_product_id;

    if not found then
      raise exception 'No se encontró el producto que intentas editar.'
        using errcode = 'P0002';
    end if;
  end if;

  for v_flavor in
    select value from pg_catalog.jsonb_array_elements(p_flavors)
  loop
    v_flavor_name := pg_catalog.btrim(v_flavor ->> 'flavor');
    v_flavor_stock := (v_flavor ->> 'stock')::integer;
    v_flavor_active := (v_flavor ->> 'active')::boolean;

    if nullif(v_flavor ->> 'id', '') is not null then
      if (v_flavor ->> 'id') !~
        '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      then
        raise exception 'El identificador de un sabor no es válido.'
          using errcode = '22023';
      end if;

      update public.product_flavors
      set flavor = v_flavor_name,
          stock = v_flavor_stock,
          active = v_flavor_active
      where id = (v_flavor ->> 'id')::uuid
        and product_id = v_product_id
      returning id into v_flavor_id;

      if not found then
        raise exception 'Uno de los sabores no pertenece a este producto.'
          using errcode = '22023';
      end if;
    else
      select id into v_flavor_id
      from public.product_flavors
      where product_id = v_product_id
        and pg_catalog.lower(flavor) = pg_catalog.lower(v_flavor_name)
      for update;

      if found then
        update public.product_flavors
        set stock = v_flavor_stock,
            active = v_flavor_active
        where id = v_flavor_id;
      else
        insert into public.product_flavors (product_id, flavor, stock, active)
        values (v_product_id, v_flavor_name, v_flavor_stock, v_flavor_active)
        returning id into v_flavor_id;
      end if;
    end if;
  end loop;

  update public.products
  set flavor = (
    select pg_catalog.string_agg(product_flavors.flavor, ', ' order by product_flavors.flavor)
    from public.product_flavors
    where product_flavors.product_id = v_product_id
      and product_flavors.active
  )
  where id = v_product_id;

  return v_product_id;
end;
$$;

revoke all on function public.save_product(
  uuid, text, text, numeric, numeric, text, integer, text, boolean, jsonb
) from public, anon;
grant execute on function public.save_product(
  uuid, text, text, numeric, numeric, text, integer, text, boolean, jsonb
) to authenticated;
