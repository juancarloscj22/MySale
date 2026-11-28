import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useStoreSettings } from '../context/useStoreSettings';
import {
  getMobileViewportSnapshot,
  is3DModelUrl,
  requestMobileModelViewerSlot,
  subscribeToMobileViewport,
} from '../lib/modelMedia';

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
  const isMobileViewport = useSyncExternalStore(
    subscribeToMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportSnapshot,
  );
  const shouldObserveViewport = is3DModel
    && typeof IntersectionObserver !== 'undefined';
  const componentId = useId();
  const [observedViewport, setObservedViewport] = useState({
    src,
    shouldObserveViewport,
    isNear: !shouldObserveViewport,
    version: 0,
  });
  const isNearViewport = observedViewport.src === src
    && observedViewport.shouldObserveViewport === shouldObserveViewport
    ? observedViewport.isNear
    : !shouldObserveViewport;
  const viewportVersion = observedViewport.src === src ? observedViewport.version : 0;
  const mobileSlotKey = `${componentId}:${src}:${viewportVersion}`;
  const mediaContainerRef = useRef(null);
  const [grantedMobileSlotKey, setGrantedMobileSlotKey] = useState('');
  const hasMobileSlot = grantedMobileSlotKey === mobileSlotKey;

  const shouldRenderViewer = is3DModel
    && isNearViewport
    && (!isMobileViewport || hasMobileSlot);

  useEffect(() => {
    if (shouldRenderViewer) void loadModelViewer();
  }, [shouldRenderViewer]);

  useEffect(() => {
    if (!shouldObserveViewport) return undefined;
    const container = mediaContainerRef.current;
    if (!container) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      setObservedViewport((current) => {
        if (
          current.src === src
          && current.shouldObserveViewport === shouldObserveViewport
          && current.isNear === entry.isIntersecting
        ) return current;

        return {
          src,
          shouldObserveViewport,
          isNear: entry.isIntersecting,
          version: current.src === src ? current.version + 1 : 0,
        };
      });
    }, {
      rootMargin: isMobileViewport ? '0px' : '120px 0px',
      threshold: isMobileViewport ? 0.15 : 0,
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [isMobileViewport, shouldObserveViewport, src]);

  useEffect(() => {
    if (!is3DModel || !isMobileViewport || !isNearViewport) return undefined;

    let releaseSlot;
    const cancelRequest = requestMobileModelViewerSlot((release) => {
      releaseSlot = release;
      setGrantedMobileSlotKey(mobileSlotKey);
    });
    return () => {
      if (releaseSlot) {
        releaseSlot();
      } else {
        cancelRequest();
      }
      setGrantedMobileSlotKey((current) => (
        current === mobileSlotKey ? '' : current
      ));
    };
  }, [is3DModel, isMobileViewport, isNearViewport, mobileSlotKey]);

  if (is3DModel) {
    if (!shouldRenderViewer) {
      return (
        <div ref={mediaContainerRef} className={className}>
          <div role="img" aria-label={alt} className="h-full w-full bg-slate-950" />
        </div>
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
          loading="eager"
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
