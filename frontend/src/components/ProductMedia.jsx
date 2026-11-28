import { useEffect } from 'react';
import { useStoreSettings } from '../context/useStoreSettings';
import { is3DModelUrl } from '../lib/modelMedia';

let modelViewerLoadPromise;
const loadModelViewer = () => {
  if (!modelViewerLoadPromise) {
    modelViewerLoadPromise = import('@google/model-viewer').catch((error) => {
      modelViewerLoadPromise = undefined;
      console.error('No se pudo cargar el visor de modelos 3D.', error);
    });
  }
  return modelViewerLoadPromise;
};

/**
 * Renderiza un visor 3D (<model-viewer>) cuando la URL apunta a un modelo .glb/.gltf,
 * o una imagen estándar <img> en caso contrario.
 */
export default function ProductMedia({
  src,
  alt,
  title,
  className = '',
  interactive = true,
  poster,
  lighting,
  rotationPerSecond,
  orientation,
  onError,
}) {
  const storeLighting = useStoreSettings();
  const currentLighting = lighting ?? {
    exposure: storeLighting.modelExposure,
    toneMapping: storeLighting.modelToneMapping,
    shadowIntensity: storeLighting.modelShadowIntensity,
    shadowSoftness: storeLighting.modelShadowSoftness,
  };
  const is3DModel = is3DModelUrl(src);

  useEffect(() => {
    if (is3DModel) void loadModelViewer();
  }, [is3DModel]);

  if (is3DModel) {
    return (
      <model-viewer
        src={src}
        alt={alt}
        title={title}
        poster={poster}
        auto-rotate
        orientation={orientation}
        rotation-per-second={rotationPerSecond}
        camera-controls={interactive ? true : undefined}
        camera-target="auto auto auto"
        interaction-prompt={interactive ? 'auto' : 'none'}
        environment-image="neutral"
        exposure={Number(currentLighting.exposure)}
        tone-mapping={currentLighting.toneMapping}
        shadow-intensity={String(currentLighting.shadowIntensity)}
        shadow-softness={String(currentLighting.shadowSoftness)}
        loading="lazy"
        className={className}
        onError={onError}
        style={{ width: '100%', display: 'block', backgroundColor: 'transparent' }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      title={title}
      className={className}
      loading={interactive ? 'eager' : 'lazy'}
      decoding="async"
      onError={onError}
    />
  );
}
