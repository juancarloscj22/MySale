import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useCart } from '../context/useCart';
import { useStoreSettings } from '../context/useStoreSettings';
import RewardRedeemButton from './RewardRedeemButton';
import QuantitySelector from './QuantitySelector';
import ProductMedia from './ProductMedia';
import { preload3DModel } from '../lib/modelMedia';

export default function VapeCard({ product, acceptingOrders }) {
  const { addItem } = useCart();
  const { productCardBackgroundImageUrl } = useStoreSettings();
  const availableFlavors = product.flavors.filter((flavor) => flavor.active);
  const [selectedFlavorId, setSelectedFlavorId] = useState(
    () => availableFlavors.find((flavor) => flavor.stock > 0)?.id ?? '',
  );
  const [quantity, setQuantity] = useState(1);
  const selectedFlavor = availableFlavors.find((flavor) => flavor.id === selectedFlavorId);
  const selectedFlavorIndex = availableFlavors.findIndex((flavor) => flavor.id === selectedFlavorId);
  const hasStock = availableFlavors.some((flavor) => flavor.stock > 0);
  const bundle = product.is_bundle;
  const preloadAdjacentModels = () => {
    for (const flavor of [availableFlavors[selectedFlavorIndex - 1], availableFlavors[selectedFlavorIndex + 1]]) {
      if (flavor) preload3DModel(flavor.image_url || product.image);
    }
  };

  return (
    <article
      className="storefront-product-card group min-w-0 overflow-hidden rounded-2xl bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
      style={productCardBackgroundImageUrl ? {
        backgroundImage: `url("${productCardBackgroundImageUrl}")`,
        backgroundPosition: 'center',
        backgroundSize: 'cover',
      } : undefined}
    >
      <Link to={`/product/${product.id}`} className="block overflow-hidden">
        <div className="relative">
          <ProductMedia
            src={selectedFlavor?.image_url || product.image}
            alt={selectedFlavor ? `${product.name} - ${selectedFlavor.flavor}` : product.name}
            interactive={false}
            autoRotate={false}
            retainMobileViewer
            orientation="45deg 0deg 0deg"
            rotationPerSecond="12deg"
            className="block h-48 w-full max-w-full object-cover transition duration-300 group-hover:scale-105 sm:h-52 lg:h-56"
          />
          {product.discount_percent > 0 && (
            <span className="product-discount-tag absolute left-2.5 top-2.5 rounded-full bg-pink-100 px-2 py-0.5 text-xs font-bold text-pink-700 shadow-sm">
              -{product.discount_percent}% OFF
            </span>
          )}
        </div>
      </Link>

      <div className="product-card-copy min-w-0 space-y-2 p-3 sm:p-4">
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <span className="product-meta product-flavor-count text-xs text-slate-500 sm:text-sm">
            {hasStock ? bundle ? `${product.bundleComponents.length} productos incluidos` : `${availableFlavors.length} sabores` : 'Agotado'}
          </span>
        </div>

        <div className="min-w-0">
          <h3 className="product-name text-xl font-bold leading-snug text-slate-900 sm:text-2xl">{product.name}</h3>
        </div>

        <div className="flex min-w-0 items-center justify-between">
          <div className="min-w-0">
            {!bundle && (
              <p className="product-meta text-xs leading-tight text-slate-500 sm:text-sm">
                {selectedFlavor ? selectedFlavor.flavor : 'Selecciona un sabor'}
              </p>
            )}
            {product.discount_percent > 0 ? (
              <>
                <p className="product-original-price text-sm text-slate-500 line-through">${product.originalPrice.toFixed(2)}</p>
                <p className="product-price text-2xl font-extrabold text-slate-900 sm:text-3xl">${product.price.toFixed(2)}</p>
              </>
            ) : (
              <p className="product-price text-2xl font-extrabold text-slate-900 sm:text-3xl">${product.price.toFixed(2)}</p>
            )}
          </div>
        </div>
        {bundle && (
          <ul className="space-y-1 text-xs text-slate-600 sm:text-sm">
            {product.bundleComponents.map((component) => (
              <li key={component.flavor_id}>
                {component.product_name} · {component.flavor} × {component.quantity}
              </li>
            ))}
          </ul>
        )}
        {!bundle && availableFlavors.length > 0 && (
          <label className="block">
            <select
              value={selectedFlavorId}
              onPointerEnter={preloadAdjacentModels}
              onFocus={preloadAdjacentModels}
              onChange={(event) => {
                setSelectedFlavorId(event.target.value);
                setQuantity(1);
              }}
              className="flavor-select w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500"
            >
              {!selectedFlavor && (
                <option value="" disabled>
                  {hasStock ? 'Selecciona un sabor' : 'Sin sabores disponibles'}
                </option>
              )}
              {availableFlavors.map((flavor) => (
                <option key={flavor.id} value={flavor.id} disabled={flavor.stock === 0}>
                  {flavor.flavor} · {flavor.stock > 0 ? `${flavor.stock} disponibles` : 'Agotado'}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="space-y-3">
          {!bundle && <RewardRedeemButton product={product} storeOpen={acceptingOrders} />}
          <div className="flex w-full min-w-0 items-stretch gap-1 sm:gap-2">
            <QuantitySelector
              value={quantity}
              onChange={setQuantity}
              max={selectedFlavor?.stock ?? 1}
              disabled={!selectedFlavor || selectedFlavor.stock === 0}
              className="min-w-0"
            />
            <button
              type="button"
              onClick={() => addItem(product, selectedFlavor, quantity)}
              disabled={!selectedFlavor || selectedFlavor.stock === 0}
              aria-label={selectedFlavor && selectedFlavor.stock > 0 ? 'Agregar al carrito' : 'Sin stock'}
              title={selectedFlavor && selectedFlavor.stock > 0 ? 'Agregar al carrito' : 'Sin stock'}
              className="min-w-0 flex-1 rounded-full bg-slate-900 px-2 py-2.5 text-sm font-semibold leading-tight text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:px-4 sm:text-base"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mx-auto h-5 w-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6" />
                <circle cx="10" cy="21" r="1" />
                <circle cx="19" cy="21" r="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
