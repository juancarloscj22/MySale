import { useEffect, useState } from 'react';
import { useStoreSettings } from '../../context/useStoreSettings';
import { supabase } from '../../lib/supabaseClient';
import ProductMedia from '../../components/ProductMedia';

const initialSettings = {
  whatsapp_number: '',
  store_name: '',
  banner_url: '',
  product_card_background_image_url: '',
  navbar_background_image_url: '',
  button_background_image_url: '',
  store_logo_image_url: '',
  rewards_balance_image_url: '',
  home_model_url: '',
  whatsapp_message: '',
  currency_code: '',
  shipping_fee: '',
};

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-500';

const isHttpUrl = (value) => {
  if (!value.trim()) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

const isImageUrl = (value) => {
  if (!value.trim()) return true;
  try {
    const pathname = new URL(value).pathname.toLowerCase();
    return !pathname.endsWith('.glb') && !pathname.endsWith('.gltf');
  } catch {
    return false;
  }
};

export default function ConfigSettings() {
  const {
    refreshStoreSettings,
    modelExposure,
    modelToneMapping,
    modelShadowIntensity,
    modelShadowSoftness,
  } = useStoreSettings();
  const [settings, setSettings] = useState(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [bannerPreviewError, setBannerPreviewError] = useState(false);
  const [cardBackgroundPreviewError, setCardBackgroundPreviewError] = useState(false);
  const [navbarBackgroundPreviewError, setNavbarBackgroundPreviewError] = useState(false);
  const [buttonBackgroundPreviewError, setButtonBackgroundPreviewError] = useState(false);
  const [storeLogoPreviewError, setStoreLogoPreviewError] = useState(false);
  const [rewardsImagePreviewError, setRewardsImagePreviewError] = useState(false);

  useEffect(() => {
    import('@google/model-viewer').catch((error) => {
      console.error('No se pudo cargar el visor de modelos 3D.', error);
    });
  }, []);

  useEffect(() => {
    let active = true;

    supabase
      .from('site_settings')
      .select('whatsapp_number, store_name, banner_url, product_card_background_image_url, navbar_background_image_url, button_background_image_url, store_logo_image_url, rewards_balance_image_url, home_model_url, whatsapp_message, currency_code, shipping_fee')
      .eq('id', true)
      .single()
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) {
          setError(loadError.message);
          return;
        }
        setSettings({
          whatsapp_number: data.whatsapp_number ?? '',
          store_name: data.store_name ?? '',
          banner_url: data.banner_url ?? '',
          product_card_background_image_url: data.product_card_background_image_url ?? '',
          navbar_background_image_url: data.navbar_background_image_url ?? '',
          button_background_image_url: data.button_background_image_url ?? '',
          store_logo_image_url: data.store_logo_image_url ?? '',
          rewards_balance_image_url: data.rewards_balance_image_url ?? '',
          home_model_url: data.home_model_url ?? '',
          whatsapp_message: data.whatsapp_message ?? '',
          currency_code: data.currency_code ?? 'MXN',
          shipping_fee: String(data.shipping_fee ?? 5),
        });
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

  const updateSetting = (event) => {
    const { name, value } = event.target;
    setSettings((current) => ({ ...current, [name]: value }));
    if (name === 'banner_url') setBannerPreviewError(false);
    if (name === 'product_card_background_image_url') setCardBackgroundPreviewError(false);
    if (name === 'navbar_background_image_url') setNavbarBackgroundPreviewError(false);
    if (name === 'button_background_image_url') setButtonBackgroundPreviewError(false);
    if (name === 'store_logo_image_url') setStoreLogoPreviewError(false);
    if (name === 'rewards_balance_image_url') setRewardsImagePreviewError(false);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    const shippingFee = Number(settings.shipping_fee);
    if (!settings.store_name.trim()) {
      setSaving(false);
      setError('El nombre de la tienda es obligatorio.');
      return;
    }
    if (!Number.isFinite(shippingFee) || shippingFee < 0) {
      setSaving(false);
      setError('El costo de envío debe ser un número válido mayor o igual a cero.');
      return;
    }
    if (!/^[A-Za-z]{3}$/.test(settings.currency_code.trim())) {
      setSaving(false);
      setError('La moneda debe ser un código ISO de tres letras, por ejemplo MXN.');
      return;
    }
    const imageUrls = [
      settings.banner_url,
      settings.product_card_background_image_url,
      settings.navbar_background_image_url,
      settings.button_background_image_url,
      settings.store_logo_image_url,
      settings.rewards_balance_image_url,
      settings.home_model_url,
    ];
    if (imageUrls.some((url) => !isHttpUrl(url))) {
      setSaving(false);
      setError('Las URLs del banner, fondos, logotipo, recompensas y modelo 3D deben usar HTTP o HTTPS.');
      return;
    }
    if (!isImageUrl(settings.store_logo_image_url)) {
      setSaving(false);
      setError('La imagen del logotipo debe ser una imagen plana; no puede ser un modelo .glb o .gltf.');
      return;
    }
    try {
      const updates = {
        whatsapp_number: settings.whatsapp_number.trim() || null,
        store_name: settings.store_name.trim(),
        banner_url: settings.banner_url.trim() || null,
        product_card_background_image_url: settings.product_card_background_image_url.trim() || null,
        navbar_background_image_url: settings.navbar_background_image_url.trim() || null,
        button_background_image_url: settings.button_background_image_url.trim() || null,
        store_logo_image_url: settings.store_logo_image_url.trim() || null,
        rewards_balance_image_url: settings.rewards_balance_image_url.trim() || null,
        home_model_url: settings.home_model_url.trim() || null,
        whatsapp_message: settings.whatsapp_message.trim() || null,
        currency_code: settings.currency_code.trim().toUpperCase(),
        shipping_fee: shippingFee,
      };
      const { data, error: saveError } = await supabase
        .from('site_settings')
        .update(updates)
        .eq('id', true)
        .select('id')
        .single();

      if (saveError) {
        setError(saveError.message);
        return;
      }
      if (!data) {
        setError('No se actualizó la configuración. Verifica que tu rol tenga permiso para modificarla.');
        return;
      }

      try {
        await refreshStoreSettings();
      } catch (refreshError) {
        setError(`La configuración se guardó, pero no se actualizó en la tienda: ${refreshError.message}`);
        return;
      }
      setMessage('Configuración guardada.');
    } catch (saveError) {
      setError(`No se pudo guardar la configuración: ${saveError.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="p-12 text-center text-slate-600">Cargando configuración...</p>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-600">Desarrollador</p>
      <h1 className="mt-2 text-4xl font-black text-slate-900">Configuración de tienda</h1>
      <p className="mt-3 text-slate-600">Estos datos son públicos y se usan en la experiencia de la tienda.</p>

      {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-700">No se pudo completar la operación: {error}</p>}
      {message && <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-800">{message}</p>}

      <form noValidate onSubmit={handleSave} className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Nombre de la tienda *</span>
            <input name="store_name" required value={settings.store_name} onChange={updateSetting} className={inputClass} />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">URL del banner horizontal</span>
            <input
              name="banner_url"
              type="url"
              maxLength={2048}
              value={settings.banner_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://"
            />
            <span className="mt-1 block text-xs text-slate-500">Se muestra debajo de la barra de navegación y se adapta al ancho de pantalla.</span>
            {settings.banner_url && (
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {bannerPreviewError ? (
                  <p role="alert" className="p-3 text-sm text-red-700">No se pudo cargar la imagen del banner.</p>
                ) : (
                  <img
                    src={settings.banner_url}
                    alt="Vista previa del banner"
                    onError={() => setBannerPreviewError(true)}
                    className="aspect-[6/1] w-full object-cover"
                  />
                )}
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">URL del fondo de productos</span>
            <input
              name="product_card_background_image_url"
              type="url"
              maxLength={2048}
              value={settings.product_card_background_image_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://"
            />
            <span className="mt-1 block text-xs text-slate-500">Se aplica detrás de las tarjetas de producto en Inicio y Catálogo.</span>
            {settings.product_card_background_image_url && (
              <div className="mt-3 h-28 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {cardBackgroundPreviewError ? (
                  <p role="alert" className="p-3 text-sm text-red-700">No se pudo cargar la imagen de fondo de los productos.</p>
                ) : (
                  <img
                    src={settings.product_card_background_image_url}
                    alt="Vista previa del fondo de productos"
                    onError={() => setCardBackgroundPreviewError(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">URL del fondo de la barra de inicio</span>
            <input
              name="navbar_background_image_url"
              type="url"
              maxLength={2048}
              value={settings.navbar_background_image_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://"
            />
            <span className="mt-1 block text-xs text-slate-500">Se muestra como imagen de fondo de la barra superior.</span>
            {settings.navbar_background_image_url && (
              <div className="mt-3 h-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {navbarBackgroundPreviewError ? (
                  <p role="alert" className="p-3 text-sm text-red-700">No se pudo cargar la imagen de fondo de la barra.</p>
                ) : (
                  <img
                    src={settings.navbar_background_image_url}
                    alt="Vista previa del fondo de la barra"
                    onError={() => setNavbarBackgroundPreviewError(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">URL del fondo de todos los botones</span>
            <input
              name="button_background_image_url"
              type="url"
              maxLength={2048}
              value={settings.button_background_image_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://"
            />
            <span className="mt-1 block text-xs text-slate-500">Se aplica a los botones y enlaces con apariencia de botón; no modifica los menús desplegables.</span>
            {settings.button_background_image_url && (
              <div className="mt-3 h-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {buttonBackgroundPreviewError ? (
                  <p role="alert" className="p-3 text-sm text-red-700">No se pudo cargar la imagen de fondo de los botones.</p>
                ) : (
                  <img
                    src={settings.button_background_image_url}
                    alt="Vista previa del fondo de los botones"
                    onError={() => setButtonBackgroundPreviewError(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Imagen del logotipo de la tienda</span>
            <input
              name="store_logo_image_url"
              type="url"
              maxLength={2048}
              value={settings.store_logo_image_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://"
            />
            <span className="mt-1 block text-xs text-slate-500">Imagen plana que se muestra junto al carrito en la barra de navegación. No admite modelos 3D.</span>
            {settings.store_logo_image_url && (
              <div className="mt-3 h-28 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {storeLogoPreviewError ? (
                  <p role="alert" className="p-3 text-sm text-red-700">No se pudo cargar la imagen del logotipo.</p>
                ) : (
                  <img
                    src={settings.store_logo_image_url}
                    alt="Vista previa del logotipo"
                    onError={() => setStoreLogoPreviewError(true)}
                    className="h-full w-full object-contain"
                  />
                )}
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Imagen o modelo 3D de recompensas</span>
            <input
              name="rewards_balance_image_url"
              type="url"
              maxLength={2048}
              value={settings.rewards_balance_image_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://"
            />
            <span className="mt-1 block text-xs text-slate-500">Esta imagen se muestra en el saldo de MayCoins. Acepta imágenes y modelos .glb/.gltf; los modelos son estáticos.</span>
            {settings.rewards_balance_image_url && (
              <div className="mt-3 h-28 overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                {rewardsImagePreviewError ? (
                  <p role="alert" className="p-3 text-sm text-red-700">No se pudo cargar la imagen de recompensas.</p>
                ) : (
                  <ProductMedia
                    src={settings.rewards_balance_image_url}
                    alt="Vista previa de la imagen o modelo de recompensas"
                    onError={() => setRewardsImagePreviewError(true)}
                    interactive={false}
                    autoRotate={false}
                    className="h-full w-full object-contain"
                  />
                )}
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">URL del modelo 3D de Inicio (.glb / .gltf)</span>
            <input
              name="home_model_url"
              type="url"
              maxLength={2048}
              value={settings.home_model_url}
              onChange={updateSetting}
              className={inputClass}
              placeholder="https://.../modelo.glb"
            />
            <span className="mt-1 block text-xs text-slate-500">Se muestra en el escenario 3D de la pestaña Inicio con rotación lenta e iluminación de estudio.</span>
            {settings.home_model_url && (
              <div className="mt-3 h-40 overflow-hidden bg-slate-950">
                <model-viewer
                  src={settings.home_model_url}
                  alt="Vista previa del modelo 3D de Inicio"
                  auto-rotate
                  rotation-per-second="12deg"
                  camera-controls
                  environment-image="neutral"
                  exposure={String(modelExposure)}
                  tone-mapping={modelToneMapping}
                  shadow-intensity={String(modelShadowIntensity)}
                  shadow-softness={String(modelShadowSoftness)}
                  style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}
                />
              </div>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Moneda (código ISO) *</span>
            <input
              name="currency_code"
              required
              minLength={3}
              maxLength={3}
              pattern="[A-Za-z]{3}"
              value={settings.currency_code}
              onChange={updateSetting}
              className={inputClass}
              placeholder="MXN"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">WhatsApp de pedidos</span>
            <input name="whatsapp_number" type="tel" value={settings.whatsapp_number} onChange={updateSetting} className={inputClass} placeholder="+52..." />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Costo de envío *</span>
            <input
              name="shipping_fee"
              type="number"
              min="0"
              step="0.01"
              required
              value={settings.shipping_fee}
              onChange={updateSetting}
              className={inputClass}
            />
          </label>
          <label className="block md:col-span-2">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Mensaje inicial de WhatsApp</span>
            <textarea name="whatsapp_message" rows="4" value={settings.whatsapp_message} onChange={updateSetting} className={inputClass} />
          </label>
        </div>

        <button type="submit" disabled={saving} className="rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-60">
          {saving ? 'Guardando...' : 'Guardar configuración'}
        </button>
      </form>
    </div>
  );
}
