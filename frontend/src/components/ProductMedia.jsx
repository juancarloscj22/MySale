import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useStoreSettings } from '../context/useStoreSettings';
import {
  getMobileViewportSnapshot,
  is3DModelUrl,
  preloadModelViewer,
  subscribeToMobileViewport,
} from '../lib/modelMedia';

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
  autoRotate = true,
  allow3D = true,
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
  const is3DModel = allow3D && is3DModelUrl(src);
  const isMobileViewport = useSyncExternalStore(
    subscribeToMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportSnapshot,
  );
  const shouldObserveViewport = is3DModel
    && typeof IntersectionObserver !== 'undefined';
  const [observedViewport, setObservedViewport] = useState({
    src,
    shouldObserveViewport,
    isNear: !shouldObserveViewport,
  });
  const isNearViewport = observedViewport.src === src
    && observedViewport.shouldObserveViewport === shouldObserveViewport
    ? observedViewport.isNear
    : !shouldObserveViewport;
  const mediaContainerRef = useRef(null);
  const modelViewerRef = useRef(null);
  const [modelViewerReady, setModelViewerReady] = useState(false);
  const canShowViewer = is3DModel && isNearViewport;
  const shouldMountViewer = canShowViewer;

  useEffect(() => {
    if (!shouldMountViewer) return undefined;
    let active = true;
    preloadModelViewer().then((ready) => {
      if (!active) return;
      setModelViewerReady(ready);
    });
    return () => {
      active = false;
    };
  }, [shouldMountViewer]);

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
        };
      });
    }, {
      rootMargin: isMobileViewport ? '0px' : '120px 0px',
      threshold: 0,
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [isMobileViewport, src, shouldObserveViewport]);

  useEffect(() => {
    const viewer = modelViewerRef.current;
    if (!viewer) return undefined;

    const handleError = (event) => onError?.(event);

    viewer.addEventListener('error', handleError);

    return () => {
      viewer.removeEventListener('error', handleError);
    };
  }, [modelViewerReady, onError, src]);

  if (is3DModel) {
    if (!shouldMountViewer || !modelViewerReady) {
      return (
        <div ref={mediaContainerRef} className={className}>
          <div role="img" aria-label={alt} className="h-full w-full bg-slate-950" />
        </div>
      );
    }

    return (
      <div ref={mediaContainerRef} className={className}>
        <model-viewer
          key={src}
          ref={modelViewerRef}
          src={src}
          alt={alt}
          title={title}
          poster={poster}
          auto-rotate={canShowViewer && autoRotate ? true : undefined}
          orientation={orientation}
          rotation-per-second={rotationPerSecond}
          camera-controls={interactive ? true : undefined}
          camera-target="auto auto auto"
          interaction-prompt={interactive ? 'auto' : 'none'}
          environment-image="neutral"
          exposure={Number(currentLighting.exposure)}
          tone-mapping={currentLighting.toneMapping}
          shadow-intensity={isMobileViewport ? '0' : String(currentLighting.shadowIntensity)}
          shadow-softness={isMobileViewport ? '0' : String(currentLighting.shadowSoftness)}
          loading="eager"
          className="h-full w-full"
          style={{
            display: canShowViewer ? 'block' : 'none',
            backgroundColor: 'transparent',
          }}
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
