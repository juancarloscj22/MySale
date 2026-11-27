import { useEffect, useMemo, useState } from 'react';
import {
  getProducts,
  saveProductBundle,
  setProductActive,
} from '../../services/products';

const emptyComponent = () => ({ product_id: '', flavor_id: '', quantity: '1' });
const emptyForm = () => ({
  id: '',
  name: '',
  description: '',
  price: '',
  image_url: '',
  active: true,
  components: [emptyComponent(), emptyComponent()],
});
const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-500';

export default function Bundles() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyBundleId, setBusyBundleId] = useState('');

  const bundles = useMemo(() => products.filter((product) => product.is_bundle), [products]);
  const componentProducts = useMemo(
    () => products.filter((product) => !product.is_bundle && product.active),
    [products],
  );

  const refresh = async () => {
    try {
      setProducts(await getProducts({ includeInactive: true }));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  };

  useEffect(() => {
    let active = true;

    getProducts({ includeInactive: true })
      .then((result) => {
        if (active) setProducts(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateForm = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const updateComponent = (index, field, value) => {
    setForm((current) => ({
      ...current,
      components: current.components.map((component, componentIndex) => {
        if (componentIndex !== index) return component;
        if (field === 'product_id') {
          const product = componentProducts.find((item) => item.id === value);
          const flavor = product?.flavors.find((item) => item.active);
          return { ...component, product_id: value, flavor_id: flavor?.id ?? '' };
        }
        return { ...component, [field]: value };
      }),
    }));
  };

  const openNewForm = () => {
    setForm(emptyForm());
    setFormError('');
    setMessage('');
    setFormOpen(true);
  };

  const openEditForm = (bundle) => {
    setForm({
      id: bundle.id,
      name: bundle.name,
      description: bundle.description ?? '',
      price: String(bundle.originalPrice),
      image_url: bundle.image_url ?? '',
      active: bundle.active,
      components: bundle.bundleComponents.map((component) => ({
        product_id: component.product_id,
        flavor_id: component.flavor_id,
        quantity: String(component.quantity),
      })),
    });
    setFormError('');
    setMessage('');
    setFormOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError('');
    setError('');
    setMessage('');

    const price = Number(form.price);
    if (!form.name.trim()) {
      setFormError('El nombre del paquete es obligatorio.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setFormError('El precio debe ser un número mayor o igual a cero.');
      return;
    }
    if (form.components.length < 2) {
      setFormError('Un paquete debe incluir al menos dos productos.');
      return;
    }
    if (new Set(form.components.map((component) => component.product_id)).size !== form.components.length) {
      setFormError('Cada producto solo puede aparecer una vez en el paquete.');
      return;
    }
    if (form.components.some((component) => (
      !component.product_id
      || !component.flavor_id
      || !Number.isInteger(Number(component.quantity))
      || Number(component.quantity) < 1
      || Number(component.quantity) > 999
    ))) {
      setFormError('Selecciona el producto, sabor y una cantidad entre 1 y 999 para cada componente.');
      return;
    }

    setSaving(true);
    try {
      await saveProductBundle(form);
      setFormOpen(false);
      setForm(emptyForm());
      setMessage(form.id ? 'Paquete actualizado.' : 'Paquete creado y disponible en el catálogo.');
      await refresh();
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (bundle) => {
    setBusyBundleId(bundle.id);
    setError('');
    setMessage('');
    try {
      await setProductActive(bundle.id, !bundle.active);
      setMessage(bundle.active ? 'Paquete desactivado.' : 'Paquete activado.');
      await refresh();
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setBusyBundleId('');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-600">Administración</p>
          <h1 className="mt-2 text-4xl font-black text-slate-900">Paquetes de productos</h1>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="rounded-full border-2 border-emerald-700 bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-emerald-600"
        >
          Nuevo paquete
        </button>
      </div>

      {message && <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-800">{message}</p>}
      {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-700">No se pudo completar la operación: {error}</p>}

      {formOpen && (
        <form onSubmit={handleSave} className="mt-8 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-slate-900">{form.id ? 'Editar paquete' : 'Crear paquete'}</h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-sm font-semibold text-slate-500 hover:text-slate-900">
              Cerrar
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Nombre *</span>
              <input name="name" required maxLength={200} value={form.name} onChange={updateForm} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Precio del paquete *</span>
              <input name="price" type="number" min="0" step="0.01" required value={form.price} onChange={updateForm} className={inputClass} />
            </label>
            <label className="block md:col-span-2">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Descripción</span>
              <textarea name="description" rows="3" value={form.description} onChange={updateForm} className={inputClass} />
            </label>
            <label className="block md:col-span-2">
              <span className="mb-2 block text-sm font-semibold text-slate-700">URL de imagen (opcional)</span>
              <input name="image_url" type="url" value={form.image_url} onChange={updateForm} className={inputClass} />
            </label>
          </div>

          <fieldset className="space-y-4">
            <legend className="text-lg font-bold text-slate-900">Productos incluidos y sabores fijos</legend>
            {form.components.map((component, index) => {
              const product = componentProducts.find((item) => item.id === component.product_id);
              const usedProductIds = form.components
                .filter((_, componentIndex) => componentIndex !== index)
                .map((item) => item.product_id);
              const activeFlavors = product?.flavors.filter((flavor) => flavor.active) ?? [];

              return (
                <div key={`component-${index}`} className="grid gap-3 rounded-xl border border-slate-200 p-4 md:grid-cols-[1.3fr_1.3fr_0.6fr_auto]">
                  <label>
                    <span className="mb-2 block text-sm font-semibold text-slate-700">Producto *</span>
                    <select
                      value={component.product_id}
                      onChange={(event) => updateComponent(index, 'product_id', event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Selecciona un producto</option>
                      {componentProducts.map((item) => (
                        <option key={item.id} value={item.id} disabled={usedProductIds.includes(item.id)}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-2 block text-sm font-semibold text-slate-700">Sabor *</span>
                    <select
                      value={component.flavor_id}
                      onChange={(event) => updateComponent(index, 'flavor_id', event.target.value)}
                      disabled={!product}
                      className={inputClass}
                    >
                      <option value="">Selecciona un sabor</option>
                      {activeFlavors.map((flavor) => (
                        <option key={flavor.id} value={flavor.id}>{flavor.flavor}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-2 block text-sm font-semibold text-slate-700">Cantidad *</span>
                    <input
                      type="number"
                      min="1"
                      max="999"
                      step="1"
                      value={component.quantity}
                      onChange={(event) => updateComponent(index, 'quantity', event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm((current) => ({
                      ...current,
                      components: current.components.filter((_, componentIndex) => componentIndex !== index),
                    }))}
                    disabled={form.components.length <= 2}
                    className="self-end rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-40"
                  >
                    Quitar
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setForm((current) => ({
                ...current,
                components: [...current.components, emptyComponent()],
              }))}
              disabled={form.components.length >= 20}
              className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              Añadir producto
            </button>
          </fieldset>

          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <input type="checkbox" name="active" checked={form.active} onChange={updateForm} />
            Paquete activo en el catálogo
          </label>

          {formError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{formError}</p>}
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? 'Guardando...' : form.id ? 'Guardar cambios' : 'Crear paquete'}
          </button>
        </form>
      )}

      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p role="status" className="p-6 text-slate-600">Cargando paquetes...</p>
        ) : bundles.length === 0 ? (
          <p className="p-6 text-slate-600">Aún no hay paquetes creados.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {bundles.map((bundle) => (
              <li key={bundle.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold text-slate-900">{bundle.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {bundle.bundleComponents.map((component) => (
                      `${component.product_name} · ${component.flavor} × ${component.quantity}`
                    )).join(' / ')}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-700">
                    ${bundle.price.toFixed(2)} · {bundle.stock} paquetes disponibles · {bundle.active ? 'Activo' : 'Inactivo'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => openEditForm(bundle)} className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(bundle)}
                    disabled={busyBundleId === bundle.id}
                    className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                  >
                    {busyBundleId === bundle.id ? 'Guardando...' : bundle.active ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
