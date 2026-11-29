drop function public.get_pending_product_redemptions();

create function public.get_pending_product_redemptions()
returns table (
  id uuid,
  product_id uuid,
  product_name text,
  points_spent integer,
  flavor_id uuid,
  flavor_name text,
  image_url text,
  model_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    redemptions.id,
    redemptions.product_id,
    redemptions.product_name,
    redemptions.points_spent,
    redemptions.flavor_id,
    redemptions.flavor_name,
    redemptions.image_url,
    coalesce(flavors.model_url, '')
  from public.reward_product_redemptions as redemptions
  left join public.product_flavors as flavors
    on flavors.id = redemptions.flavor_id
  where redemptions.user_id = (select auth.uid())
    and redemptions.requires_order
    and redemptions.order_id is null
    and not redemptions.cancelled
  order by redemptions.redeemed_at;
$$;

revoke all on function public.get_pending_product_redemptions() from public, anon;
grant execute on function public.get_pending_product_redemptions() to authenticated;
