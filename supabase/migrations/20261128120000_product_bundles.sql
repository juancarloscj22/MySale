alter table public.products
  add column is_bundle boolean not null default false;

create table public.bundle_components (
  id uuid primary key default gen_random_uuid(),
  bundle_product_id uuid not null references public.products (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  product_flavor_id uuid not null references public.product_flavors (id) on delete restrict,
  quantity integer not null check (quantity between 1 and 999),
  created_at timestamptz not null default now(),
  unique (bundle_product_id, product_flavor_id),
  check (bundle_product_id <> product_id)
);

create index bundle_components_product_idx
  on public.bundle_components (bundle_product_id);

alter table public.bundle_components enable row level security;
revoke all on table public.bundle_components from public, anon, authenticated;
grant select on table public.bundle_components to anon, authenticated;

create policy "Public can read active bundle components"
on public.bundle_components
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.products
    where products.id = bundle_components.bundle_product_id
      and products.is_bundle
      and (products.active or (select public.is_admin()))
  )
);

create table public.order_item_bundle_components (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_flavor_id uuid references public.product_flavors (id) on delete set null,
  product_name text not null,
  flavor_name text not null,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);

create index order_item_bundle_components_item_idx
  on public.order_item_bundle_components (order_item_id);

alter table public.order_item_bundle_components enable row level security;
revoke all on table public.order_item_bundle_components from public, anon, authenticated;

create function public.save_product_bundle(
  p_bundle_id uuid,
  p_name text,
  p_description text,
  p_price numeric,
  p_image_url text,
  p_active boolean,
  p_components jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bundle_id uuid := p_bundle_id;
  v_bundle_flavor_id uuid;
  v_component jsonb;
  v_product_id uuid;
  v_flavor_id uuid;
  v_quantity integer;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Solo administración puede guardar paquetes.'
      using errcode = '42501';
  end if;

  if p_name is null or length(pg_catalog.btrim(p_name)) not between 1 and 200
     or p_price is null or p_price < 0
     or p_active is null
     or p_components is null
  then
    raise exception 'Los datos del paquete no son válidos.'
      using errcode = '22023';
  end if;

  if pg_catalog.jsonb_typeof(p_components) is distinct from 'array' then
    raise exception 'Los componentes del paquete deben enviarse como una lista.'
      using errcode = '22023';
  end if;

  if pg_catalog.jsonb_array_length(p_components) not between 2 and 20 then
    raise exception 'Un paquete debe incluir entre 2 y 20 componentes.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_components) as components(value)
    where pg_catalog.jsonb_typeof(components.value) is distinct from 'object'
       or coalesce(
         (components.value ->> 'product_id') !~
           '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
         true
       )
       or coalesce(
         (components.value ->> 'flavor_id') !~
           '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
         true
       )
       or pg_catalog.jsonb_typeof(components.value -> 'quantity') is distinct from 'number'
       or (components.value ->> 'quantity') !~ '^[1-9][0-9]{0,2}$'
  ) then
    raise exception 'Cada componente debe incluir producto, sabor y cantidad válidos.'
      using errcode = '22023';
  end if;

  if (
    select count(distinct (components.value ->> 'product_id')::uuid)
    from pg_catalog.jsonb_array_elements(p_components) as components(value)
  ) < 2 then
    raise exception 'Un paquete debe incluir al menos dos productos diferentes.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_components) as components(value)
    group by (components.value ->> 'flavor_id')::uuid
    having count(*) > 1
  ) then
    raise exception 'No se puede repetir un mismo sabor en el paquete.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_components) as components(value)
    left join public.products
      on products.id = (components.value ->> 'product_id')::uuid
    left join public.product_flavors
      on product_flavors.id = (components.value ->> 'flavor_id')::uuid
    where products.id is null
       or products.is_bundle
       or not products.active
       or product_flavors.id is null
       or product_flavors.product_id <> products.id
       or not product_flavors.active
  ) then
    raise exception 'Selecciona productos y sabores activos que pertenezcan al producto indicado.'
      using errcode = '22023';
  end if;

  if v_bundle_id is null then
    insert into public.products (
      name, description, price, discount_percent, reward_points_cost,
      stock, flavor, nicotine, puffs, image_url, active, is_bundle
    )
    values (
      pg_catalog.btrim(p_name), nullif(pg_catalog.btrim(p_description), ''),
      p_price, 0, 0, 0, 'Paquete', null, null,
      nullif(pg_catalog.btrim(p_image_url), ''), p_active, true
    )
    returning id into v_bundle_id;

    -- Checkout requires a flavor row; component stock is validated on order-item insertion.
    insert into public.product_flavors (product_id, flavor, stock, active)
    values (v_bundle_id, 'Paquete', 2147483647, true)
    returning id into v_bundle_flavor_id;
  else
    select products.id into v_bundle_id
    from public.products
    where products.id = v_bundle_id
      and products.is_bundle
    for update;

    if not found then
      raise exception 'No se encontró el paquete que intentas editar.'
        using errcode = 'P0002';
    end if;

    update public.products
    set name = pg_catalog.btrim(p_name),
        description = nullif(pg_catalog.btrim(p_description), ''),
        price = p_price,
        discount_percent = 0,
        reward_points_cost = 0,
        image_url = nullif(pg_catalog.btrim(p_image_url), ''),
        active = p_active,
        flavor = 'Paquete'
    where id = v_bundle_id;

    select product_flavors.id into v_bundle_flavor_id
    from public.product_flavors
    where product_flavors.product_id = v_bundle_id
      and product_flavors.flavor = 'Paquete'
    for update;

    if not found then
      -- Keep the checkout variant available; real package stock comes from its components.
      insert into public.product_flavors (product_id, flavor, stock, active)
      values (v_bundle_id, 'Paquete', 2147483647, true)
      returning id into v_bundle_flavor_id;
    else
      update public.product_flavors
      set active = true
      where id = v_bundle_flavor_id;
    end if;

    delete from public.bundle_components
    where bundle_product_id = v_bundle_id;
  end if;

  for v_component in
    select value from pg_catalog.jsonb_array_elements(p_components)
  loop
    v_product_id := (v_component ->> 'product_id')::uuid;
    v_flavor_id := (v_component ->> 'flavor_id')::uuid;
    v_quantity := (v_component ->> 'quantity')::integer;

    insert into public.bundle_components (
      bundle_product_id, product_id, product_flavor_id, quantity
    )
    values (
      v_bundle_id, v_product_id, v_flavor_id, v_quantity
    );
  end loop;

  return v_bundle_id;
end;
$$;

revoke all on function public.save_product_bundle(uuid, text, text, numeric, text, boolean, jsonb)
  from public, anon;
grant execute on function public.save_product_bundle(uuid, text, text, numeric, text, boolean, jsonb)
  to authenticated;

create function public.reserve_bundle_components_for_order_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_component record;
  v_required_quantity integer;
begin
  if not exists (
    select 1
    from public.products
    where products.id = new.product_id
      and products.is_bundle
  ) then
    return new;
  end if;

  for v_component in
    select bundle_components.product_id,
           bundle_components.product_flavor_id,
           bundle_components.quantity,
           products.name as product_name,
           product_flavors.flavor as flavor_name,
           product_flavors.active as flavor_active,
           products.active as product_active,
           product_flavors.stock
    from public.bundle_components
    join public.products
      on products.id = bundle_components.product_id
    join public.product_flavors
      on product_flavors.id = bundle_components.product_flavor_id
     and product_flavors.product_id = bundle_components.product_id
    where bundle_components.bundle_product_id = new.product_id
    order by bundle_components.product_flavor_id
    for update of product_flavors
  loop
    v_required_quantity := v_component.quantity * new.quantity;

    if not v_component.product_active or not v_component.flavor_active
       or v_component.stock < v_required_quantity
    then
      raise exception 'Stock insuficiente para el paquete: % · %.',
        v_component.product_name, v_component.flavor_name
        using errcode = '22023';
    end if;

    update public.product_flavors
    set stock = product_flavors.stock - v_required_quantity
    where id = v_component.product_flavor_id;

    insert into public.order_item_bundle_components (
      order_item_id, product_id, product_flavor_id,
      product_name, flavor_name, quantity
    )
    values (
      new.id, v_component.product_id, v_component.product_flavor_id,
      v_component.product_name, v_component.flavor_name, v_required_quantity
    );
  end loop;

  if not found then
    raise exception 'El paquete ya no tiene productos disponibles.'
      using errcode = 'P0002';
  end if;

  return new;
end;
$$;

revoke all on function public.reserve_bundle_components_for_order_item()
  from public, anon, authenticated;

create function public.hide_bundle_flavor_on_order_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.products
    where products.id = new.product_id
      and products.is_bundle
  ) then
    new.flavor_name := null;
  end if;
  return new;
end;
$$;

revoke all on function public.hide_bundle_flavor_on_order_item()
  from public, anon, authenticated;

create trigger order_items_hide_bundle_flavor
before insert or update of flavor_name on public.order_items
for each row
execute function public.hide_bundle_flavor_on_order_item();

create trigger order_items_reserve_bundle_components
after insert on public.order_items
for each row
execute function public.reserve_bundle_components_for_order_item();

create function public.restore_bundle_components_on_cancellation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_component record;
begin
  if old.status is not distinct from 'cancelled'::public.order_status
     or new.status is distinct from 'cancelled'::public.order_status
  then
    return new;
  end if;

  for v_component in
    select order_item_bundle_components.product_flavor_id,
           sum(order_item_bundle_components.quantity)::integer as quantity
    from public.order_item_bundle_components
    join public.order_items
      on order_items.id = order_item_bundle_components.order_item_id
    where order_items.order_id = new.id
      and order_item_bundle_components.product_flavor_id is not null
    group by order_item_bundle_components.product_flavor_id
    order by order_item_bundle_components.product_flavor_id
  loop
    update public.product_flavors
    set stock = product_flavors.stock + v_component.quantity
    where id = v_component.product_flavor_id;
  end loop;

  return new;
end;
$$;

revoke all on function public.restore_bundle_components_on_cancellation()
  from public, anon, authenticated;

create trigger orders_restore_bundle_components
after update of status on public.orders
for each row
execute function public.restore_bundle_components_on_cancellation();
