import { useEffect, useMemo, useState } from 'react';
import ProductMedia from '../../components/ProductMedia';
import { useStoreSettings } from '../../context/useStoreSettings';
import { supabase } from '../../lib/supabaseClient';
import { getProducts } from '../../services/products';

const initialLighting = {
  exposure: '0.75',
  toneMapping: 'aces',
  shadowIntensity: '0.8',
  shadowSoftness: '0.8',
};

const toneMappings = [
  { value: 'aces', label: 'Cinematográfico (ACES)' },
  { value: 'agx', label: 'Cine suave (AgX)' },
  { value: 'neutral', label: 'Neutral' },
];

const is3DModelUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.split(/[?#]/)[0].toLowerCase();
  return cleanUrl.endsWith('.glb') || cleanUrl.endsWith('.gltf');
};

const sliderClass =
  'w-full accent-emerald-500';

function LightingControl({ label, name, value, min, max, step, onChange }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">
        {label}
        <output className="font-mono text-emerald-700">{Number(value).toFixed(2)}</output>
      </span>
      <input
        aria-label={label}
        name={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        className={`${sliderClass} mt-3`}
      />
    </label>
  );
}

export default function ModelLighting() {
  const { refreshStoreSettings } = useStoreSettings();
  const [lighting, setLighting] = useState(initialLighting);
  const [products, setProducts] = useState([]);
  const [selectedModelId, setSelectedModelId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const modelOptions = useMemo(() => products.flatMap((product) => {
    const models = [];
    if (is3DModelUrl(product.image_url)) {
      models.push({
        id: `${product.id}:product`,
        name: product.name,
        flavor: '',
        src: product.image_url,
      });
    }
    for (const flavor of product.flavors) {
      if (is3DModelUrl(flavor.image_url)) {
        models.push({
          id: `${product.id}:${flavor.id}`,
          name: product.name,
          flavor: flavor.flavor,
          src: flavor.image_url,
        });
      }
    }
    return models;
  }), [products]);

  const selectedModel = modelOptions.find((model) => model.id === selectedModelId)
    ?? modelOptions[0];

  useEffect(() => {
    let active = true;

    Promise.all([
      supabase
        .from('site_settings')
        .select('model_exposure, model_tone_mapping, model_shadow_intensity, model_shadow_softness')
        .eq('id', true)
        .single(),
      getProducts({ includeInactive: true, includeBundles: false }),
    ])
      .then(([settingsResult, productResult]) => {
        if (!active) return;
        if (settingsResult.error) throw settingsResult.error;
        setLighting({
          exposure: String(settingsResult.data.model_exposure),
          toneMapping: settingsResult.data.model_tone_mapping,
          shadowIntensity: String(settingsResult.data.model_shadow_intensity),
          shadowSoftness: String(settingsResult.data.model_shadow_softness),
        });
        setProducts(productResult);
        setError('');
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

  const updateLighting = (event) => {
    const { name, value } = event.target;
    setLighting((current) => ({ ...current, [name]: value }));
    setMessage('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const { error: saveError } = await supabase.rpc('save_model_lighting_settings', {
        p_exposure: Number(lighting.exposure),
        p_tone_mapping: lighting.toneMapping,
        p_shadow_intensity: Number(lighting.shadowIntensity),
        p_shadow_softness: Number(lighting.shadowSoftness),
      });
      if (saveError) throw saveError;

      await refreshStoreSettings();
      setMessage('Iluminación guardada y aplicada a los modelos 3D de la tienda.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-600">Desarrollador</p>
      <h1 className="mt-2 text-4xl font-black text-slate-900">Iluminación de modelos 3D</h1>
      <p className="mt-3 text-slate-600">
        Ajusta el aspecto global de los modelos en el catálogo, el detalle del producto y el checkout.
      </p>

      {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-700">No se pudo completar la operación: {error}</p>}
      {message && <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-800">{message}</p>}
      {loading ? (
        <p role="status" className="mt-8 text-slate-600">Cargando iluminación y productos...</p>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Tono de iluminación</span>
              <select
                name="toneMapping"
                value={lighting.toneMapping}
                onChange={updateLighting}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-500"
              >
                {toneMappings.map((tone) => (
                  <option key={tone.value} value={tone.value}>{tone.label}</option>
                ))}
              </select>
            </label>

            <LightingControl
              label="Exposición"
              name="exposure"
              value={lighting.exposure}
              min="0.2"
              max="1.5"
              step="0.05"
              onChange={updateLighting}
            />
            <LightingControl
              label="Intensidad de sombras"
              name="shadowIntensity"
              value={lighting.shadowIntensity}
              min="0"
              max="2"
              step="0.1"
              onChange={updateLighting}
            />
            <LightingControl
              label="Suavidad de sombras"
              name="shadowSoftness"
              value={lighting.shadowSoftness}
              min="0"
              max="1"
              step="0.05"
              onChange={updateLighting}
            />

            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar iluminación'}
            </button>
          </form>

          <section className="space-y-4 rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Vista previa de producto</h2>
                <p className="mt-1 text-sm text-slate-300">La vista previa refleja los controles antes de guardarlos.</p>
              </div>
              {modelOptions.length > 1 && (
                <select
                  aria-label="Producto de ejemplo"
                  value={selectedModel?.id ?? ''}
                  onChange={(event) => setSelectedModelId(event.target.value)}
                  className="max-w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"
                >
                  {modelOptions.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name}{model.flavor ? ` · ${model.flavor}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {selectedModel ? (
              <>
                <p className="text-sm font-semibold text-slate-200">
                  {selectedModel.name}{selectedModel.flavor ? ` · ${selectedModel.flavor}` : ''}
                </p>
                <div className="h-80 overflow-hidden rounded-xl bg-black">
                  <ProductMedia
                    key={selectedModel.id}
                    src={selectedModel.src}
                    alt={`${selectedModel.name}${selectedModel.flavor ? ` - ${selectedModel.flavor}` : ''}`}
                    interactive
                    lighting={{
                      exposure: Number(lighting.exposure),
                      toneMapping: lighting.toneMapping,
                      shadowIntensity: Number(lighting.shadowIntensity),
                      shadowSoftness: Number(lighting.shadowSoftness),
                    }}
                    className="h-full w-full"
                  />
                </div>
              </>
            ) : (
              <p role="status" className="rounded-xl bg-slate-900 p-4 text-sm text-slate-300">
                No hay productos con una imagen 3D (.glb o .gltf) para mostrar. Asigna un modelo 3D a la imagen principal o a un sabor de producto para usarlo como ejemplo.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
