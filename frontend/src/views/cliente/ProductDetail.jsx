import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCart } from '../../context/useCart';
import RewardRedeemButton from '../../components/RewardRedeemButton';
import QuantitySelector from '../../components/QuantitySelector';
import ProductMedia from '../../components/ProductMedia';
import { useOrderAcceptance } from '../../hooks/useOrderAcceptance';
import { getProductById } from '../../services/products';

export default function ProductDetail() {
  const { id } = useParams();
  const { addItem } = useCart();
  const [selectedFlavorId, setSelectedFlavorId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [result, setResult] = useState({ id: null, product: null, error: '' });
  const { acceptingOrders, error: acceptanceError } = useOrderAcceptance();

  useEffect(() => {
    let active = true;

    getProductById(id)
      .then((result) => {
        if (active) setResult({ id, product: result, error: '' });
      })
      .catch((loadError) => {
        if (active) setResult({ id, product: null, error: loadError.message });
      });

    return () => {
      active = false;
    };
  }, [id]);

  const loading = result.id !== id;
  const { product, error } = result;
  const availableFlavors = product?.flavors.filter((flavor) => flavor.active) ?? [];
  const selectedFlavor = availableFlavors.find((flavor) => flavor.id === selectedFlavorId)
    ?? availableFlavors.find((flavor) => flavor.stock > 0);

  if (loading) {
    return <p className="p-12 text-center text-slate-600">Cargando producto...</p>;
  }

  if (error) {
    return (
      <div role="alert" className="mx-auto max-w-4xl px-4 py-20 text-center text-red-700">
        No se pudo cargar el producto: {error}
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="text-3xl font-black text-slate-900">Producto no encontrado</h1>
        <Link to="/catalog" className="mt-6 inline-block text-emerald-600 hover:text-emerald-700">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="product-detail-image overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          <ProductMedia
            src={selectedFlavor?.model_url || selectedFlavor?.image_url || product.image}
            alt={selectedFlavor ? `${product.name} - ${selectedFlavor.flavor}` : product.name}
            interactive
            orientation="45deg 0deg 0deg"
            className="h-full min-h-[22rem] w-full object-cover"
          />
        </div>

        <div className="product-detail-copy space-y-6">
          <div>
            <h1 className="text-2xl font-black text-white">{product.name}</h1>
          </div>

          {!product.is_bundle && (
            <div className="flex flex-wrap items-center gap-3 text-white">
              <span className="text-5xl leading-tight">{product.nicotine || 'Nicotina no especificada'}</span>
              <span>•</span>
              <span className="text-5xl leading-tight">{product.puffs ? `${product.puffs} puffs` : 'Caladas no especificadas'}</span>
            </div>
          )}

          <div>
            {product.discount_percent > 0 && (
              <span className="inline-block rounded-full bg-pink-700 px-3 py-1 text-4xl font-bold leading-tight text-white">
                Oferta -{product.discount_percent}%
              </span>
            )}
            {product.discount_percent > 0 && (
              <p className="mt-2 text-4xl leading-tight text-white line-through">${product.originalPrice.toFixed(2)}</p>
            )}
            <p className="text-[2.8125rem] font-black leading-tight text-white">${product.price.toFixed(2)}</p>
          </div>
          <p className="product-description text-base leading-7 text-white">{product.description}</p>

          {product.is_bundle ? (
            <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4 text-white">
              <h2 className="font-bold">Este paquete incluye</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {product.bundleComponents.map((component) => (
                  <li key={component.flavor_id}>
                    {component.product_name} · {component.flavor} × {component.quantity}
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <label className="block">
              <span className="text-sm font-semibold text-white">Selecciona un sabor *</span>
              <select
                value={selectedFlavor?.id ?? ''}
                onChange={(event) => {
                  setSelectedFlavorId(event.target.value);
                  setQuantity(1);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={availableFlavors.length === 0}
                className="product-detail-flavor flavor-select mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-700 outline-none focus:border-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                {availableFlavors.length === 0 && <option value="">Sin sabores disponibles</option>}
                {availableFlavors.length > 0 && !selectedFlavor && (
                  <option value="" disabled>Sin sabores disponibles</option>
                )}
                {availableFlavors.map((flavor) => (
                  <option key={flavor.id} value={flavor.id} disabled={flavor.stock === 0}>
                    {flavor.flavor} · {flavor.stock > 0 ? `${flavor.stock} disponibles` : 'Agotado'}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="space-y-4">
            {!product.is_bundle && <RewardRedeemButton product={product} storeOpen={acceptingOrders} />}
            <div className="flex w-full items-stretch gap-2">
              {acceptingOrders ? (
                <>
                  <QuantitySelector
                    value={quantity}
                    onChange={setQuantity}
                    max={selectedFlavor?.stock ?? 1}
                    disabled={!selectedFlavor || selectedFlavor.stock === 0}
                  />
                  <button
                    type="button"
                    onClick={() => addItem(product, selectedFlavor, quantity)}
                    disabled={!selectedFlavor || selectedFlavor.stock === 0}
                    className="product-detail-action min-w-0 flex-1 rounded-full border border-slate-900 bg-[#39E639] px-4 py-3 text-xl font-bold text-black transition hover:bg-[#2fcf2f] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300 sm:text-2xl"
                  >
                    {selectedFlavor
                      ? 'Agregar al carrito'
                      : product.is_bundle ? 'Sin paquetes disponibles' : 'Sin sabores disponibles'}
                  </button>
                </>
              ) : acceptingOrders === false ? (
                <Link to="/catalog" className="product-detail-action rounded-full bg-[#39E639] px-6 py-3 text-xs font-bold text-black transition hover:bg-[#2fcf2f]">
                  Volver
                </Link>
              ) : acceptanceError ? (
                <Link to="/catalog" className="product-detail-action rounded-full bg-[#39E639] px-6 py-3 text-xs font-bold text-black transition hover:bg-[#2fcf2f]">
                  Volver
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="product-detail-action rounded-full bg-slate-300 px-6 py-3 text-xs font-bold text-slate-700"
                >
                  Verificando pedidos...
                </button>
              )}
            </div>
          </div>
          {acceptanceError && (
            <p role="alert" className="text-xs text-red-700">
              No se pudo verificar si la tienda está aceptando pedidos: {acceptanceError}
            </p>
          )}

          <div className="product-stock-panel grid gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4 text-xs text-white">
            <div className="flex justify-between"><span>Stock total</span><strong>{product.stock > 0 ? `${product.stock} unidades` : 'Agotado'}</strong></div>
            <div className="flex justify-between"><span>Disponibilidad</span><strong>{product.active ? 'Activo' : 'Inactivo'}</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
