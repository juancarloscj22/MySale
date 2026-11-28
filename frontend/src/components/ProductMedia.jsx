import { useEffect, useRef, useState } from 'react';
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
  const shouldObserveViewport = is3DModel && typeof IntersectionObserver !== 'undefined';
  const [observedViewport, setObservedViewport] = useState({
    src,
    isNear: !shouldObserveViewport,
  });
  const isNearViewport = observedViewport.src === src
    ? observedViewport.isNear
    : !shouldObserveViewport;
  const mediaContainerRef = useRef(null);

  useEffect(() => {
    if (is3DModel) void loadModelViewer();
  }, [is3DModel]);

  useEffect(() => {
    if (!shouldObserveViewport) return undefined;
    const container = mediaContainerRef.current;
    if (!container) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      setObservedViewport({ src, isNear: entry.isIntersecting });
    }, { rootMargin: '120px 0px' });
    observer.observe(container);
    return () => observer.disconnect();
  }, [shouldObserveViewport, src]);

  if (is3DModel) {
    if (!isNearViewport) {
      return (
        <div
          ref={mediaContainerRef}
          role="img"
          aria-label={alt}
          className={className}
        />
      );
    }

    return (
      <div ref={mediaContainerRef} className={className}>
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
          className="h-full w-full"
          onError={onError}
          style={{ display: 'block', backgroundColor: 'transparent' }}
        />
      </div>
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
