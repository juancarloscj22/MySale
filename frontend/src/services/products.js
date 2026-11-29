import { supabase } from '../lib/supabaseClient';
import { is3DModelUrl } from '../lib/modelMedia';

const productFields =
  'id, name, description, price, discount_percent, reward_points_cost, stock, flavor, nicotine, puffs, image_url, active, is_bundle, product_flavors(id, flavor, image_url, model_url, stock, active)';

const mapProduct = (row, bundleComponents = []) => {
  const originalPrice = Number(row.price);
  const discountPercent = Number(row.discount_percent ?? 0);
  const discountedPrice = Number((originalPrice * (100 - discountPercent) / 100).toFixed(2));
  const rewardPointsCost = Number(row.reward_points_cost ?? row.rewardPointsCost ?? Math.max(100, Math.round(originalPrice * 8)));
  const availableBundleQuantity = bundleComponents.length
    ? Math.min(...bundleComponents.map((component) => (
      component.active
        ? Math.floor(component.stock / component.quantity)
        : 0
    )))
    : 0;
  const flavors = (row.product_flavors ?? []).map((flavor) => ({
    ...flavor,
    image_url: is3DModelUrl(flavor.image_url) ? '' : flavor.image_url ?? '',
    stock: row.is_bundle ? availableBundleQuantity : Number(flavor.stock),
  }));
  const productImage = is3DModelUrl(row.image_url) ? '' : row.image_url;
  const bundleImage = bundleComponents
    .map((component) => component.image_url)
    .find((imageUrl) => imageUrl && !is3DModelUrl(imageUrl));

  return {
    ...row,
    image_url: productImage,
    flavors,
    bundleComponents,
    stock: row.is_bundle ? availableBundleQuantity : Number(row.stock),
    originalPrice,
    discount_percent: discountPercent,
    price: discountedPrice,
    reward_points_cost: rewardPointsCost,
    rewardPointsCost: rewardPointsCost,
    puffs: row.puffs ? String(row.puffs) : '',
    image:
      productImage ||
      bundleImage ||
      'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=900&q=80',
  };
};

async function getBundleComponents(bundleIds) {
  if (bundleIds.length === 0) return [];

  const { data, error } = await supabase
    .from('bundle_components')
    .select(`
      bundle_product_id,
      product_id,
      product_flavor_id,
      quantity,
      component_product:products!bundle_components_product_id_fkey(name, active, image_url),
      component_flavor:product_flavors!bundle_components_product_flavor_id_fkey(flavor, image_url, model_url, stock, active)
    `)
    .in('bundle_product_id', bundleIds);

  if (error) throw error;

  return data.map((component) => ({
    product_id: component.product_id,
    product_name: component.component_product?.name ?? '',
    flavor_id: component.product_flavor_id,
    flavor: component.component_flavor?.flavor ?? '',
    quantity: Number(component.quantity),
    stock: Number(component.component_flavor?.stock ?? 0),
    active: Boolean(
      component.component_product?.active
      && component.component_flavor?.active,
    ),
    image_url: component.component_flavor?.image_url
      || component.component_product?.image_url
      || '',
    model_url: component.component_flavor?.model_url || '',
  }));
}

function mapProductsWithComponents(rows, components) {
  const componentsByBundleId = new Map();
  for (const component of components) {
    const bundleId = component.bundle_product_id;
    const current = componentsByBundleId.get(bundleId) ?? [];
    current.push(component);
    componentsByBundleId.set(bundleId, current);
  }
  return rows.map((row) => mapProduct(row, componentsByBundleId.get(row.id) ?? []));
}

export async function getProducts({
  limit,
  includeInactive = false,
  includeBundles = true,
  onSaleOnly = false,
} = {}) {
  let query = supabase
    .from('products')
    .select(productFields)
    .order('name');

  if (!includeInactive) query = query.eq('active', true);
  if (!includeBundles) query = query.eq('is_bundle', false);
  if (onSaleOnly) query = query.gt('discount_percent', 0);
  if (limit) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;

  const bundleIds = data.filter((product) => product.is_bundle).map((product) => product.id);
  const components = await getBundleComponents(bundleIds);
  return mapProductsWithComponents(data, components);
}

export async function getProductById(id) {
  const { data, error } = await supabase
    .from('products')
    .select(productFields)
    .eq('id', id)
    .eq('active', true)
    .maybeSingle();

  if (error) throw error;

  if (!data) return null;

  const components = data.is_bundle ? await getBundleComponents([data.id]) : [];
  return mapProductsWithComponents([data], components)[0];
}

export async function saveProduct(product) {
  const rewardPointsCost = Number(product.reward_points_cost ?? product.rewardPointsCost);
  if (!Number.isSafeInteger(rewardPointsCost) || rewardPointsCost <= 0) {
    throw new Error('El costo de canje debe ser un entero mayor que cero.');
  }
  if (
    is3DModelUrl(product.image_url)
    || product.flavors.some((flavor) => is3DModelUrl(flavor.image_url))
  ) {
    throw new Error('Los modelos 3D deben guardarse en el campo de modelo del sabor, no como imagen.');
  }

  const { data: productId, error } = await supabase.rpc('save_product', {
    p_product_id: product.id || null,
    p_name: product.name.trim(),
    p_description: product.description.trim() || null,
    p_price: Number(product.price),
    p_discount_percent: Number(product.discount_percent ?? 0),
    p_nicotine: product.nicotine.trim() || null,
    p_puffs: product.puffs === '' ? null : Number(product.puffs),
    p_image_url: product.image_url.trim() || null,
    p_active: product.active,
    p_flavors: product.flavors.map((flavor) => ({
      id: flavor.id || null,
      flavor: flavor.flavor.trim(),
      stock: Number(flavor.stock),
      active: flavor.active,
    })),
  });
  if (error) throw error;

  const { error: rewardCostError } = await supabase.rpc('set_product_reward_points_cost', {
    p_product_id: productId,
    p_reward_points_cost: rewardPointsCost,
  });
  if (rewardCostError) throw rewardCostError;

  const { error: flavorMediaError } = await supabase.rpc('save_product_flavor_media', {
    p_product_id: productId,
    p_flavors: product.flavors.map((flavor) => ({
      flavor: flavor.flavor.trim(),
      image_url: flavor.image_url?.trim() || null,
      model_url: flavor.model_url?.trim() || null,
    })),
  });
  if (flavorMediaError) throw flavorMediaError;
}

export async function saveProductBundle(bundle) {
  const { data, error } = await supabase.rpc('save_product_bundle', {
    p_bundle_id: bundle.id || null,
    p_name: bundle.name.trim(),
    p_description: bundle.description.trim() || null,
    p_price: Number(bundle.price),
    p_image_url: bundle.image_url.trim() || null,
    p_active: bundle.active,
    p_components: bundle.components.map((component) => ({
      product_id: component.product_id,
      flavor_id: component.flavor_id,
      quantity: Number(component.quantity),
    })),
  });

  if (error) throw error;
  return data;
}

export async function setProductActive(id, active) {
  const { error } = await supabase
    .from('products')
    .update({ active })
    .eq('id', id)
    .select('id')
    .single();
  if (error) throw error;
}

export async function deleteProduct(id) {
  const { error } = await supabase.rpc('delete_product', {
    p_product_id: id,
  });

  if (error) throw error;
}
