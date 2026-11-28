import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useStoreSettings } from '../context/useStoreSettings';
import {
  getMobileViewportSnapshot,
  is3DModelUrl,
  preloadModelViewer,
  resolveLocalModelUrl,
  requestMobileModelLoadSlot,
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
  retainMobileViewer = false,
  poster,
  lighting,
  rotationPerSecond,
  orientation,
  onError,
}) {
  const storeLighting = useStoreSettings();
  const resolvedSrc = resolveLocalModelUrl(src);
  const currentLighting = lighting ?? {
    exposure: storeLighting.modelExposure,
    toneMapping: storeLighting.modelToneMapping,
    shadowIntensity: storeLighting.modelShadowIntensity,
    shadowSoftness: storeLighting.modelShadowSoftness,
  };
  const is3DModel = allow3D && is3DModelUrl(resolvedSrc);
  const isMobileViewport = useSyncExternalStore(
    subscribeToMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportSnapshot,
  );
  const shouldObserveViewport = is3DModel
    && typeof IntersectionObserver !== 'undefined';
  const componentId = useId();
  const [observedViewport, setObservedViewport] = useState({
    src: resolvedSrc,
    shouldObserveViewport,
    isNear: !shouldObserveViewport,
  });
  const isNearViewport = observedViewport.src === resolvedSrc
    && observedViewport.shouldObserveViewport === shouldObserveViewport
    ? observedViewport.isNear
    : !shouldObserveViewport;
  const mobileLoadKey = `${componentId}:${resolvedSrc}`;
  const mediaContainerRef = useRef(null);
  const modelViewerRef = useRef(null);
  const releaseMobileLoadSlotRef = useRef(null);
  const [grantedMobileLoadKey, setGrantedMobileLoadKey] = useState('');
  const [loadedModelSrc, setLoadedModelSrc] = useState('');
  const [modelViewerReady, setModelViewerReady] = useState(false);
  const hasLoadedModel = loadedModelSrc === resolvedSrc;
  const hasMobileLoadSlot = grantedMobileLoadKey === mobileLoadKey;

  const canShowViewer = is3DModel
    && isNearViewport
    && (!isMobileViewport || hasLoadedModel || hasMobileLoadSlot);
  const shouldKeepMounted = isMobileViewport
    && retainMobileViewer
    && hasLoadedModel;
  const shouldMountViewer = canShowViewer || shouldKeepMounted;

  useEffect(() => {
    if (!shouldMountViewer) return undefined;
    let active = true;
    preloadModelViewer().then((ready) => {
      if (!active) return;
      setModelViewerReady(ready);
      if (!ready) {
        if (releaseMobileLoadSlotRef.current?.key === mobileLoadKey) {
          releaseMobileLoadSlotRef.current.release();
          releaseMobileLoadSlotRef.current = null;
        }
        setGrantedMobileLoadKey((current) => (
          current === mobileLoadKey ? '' : current
        ));
      }
    });
    return () => {
      active = false;
    };
  }, [mobileLoadKey, shouldMountViewer]);

  useEffect(() => {
    if (!shouldObserveViewport) return undefined;
    const container = mediaContainerRef.current;
    if (!container) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      setObservedViewport((current) => {
        if (
          current.src === resolvedSrc
          && current.shouldObserveViewport === shouldObserveViewport
          && current.isNear === entry.isIntersecting
        ) return current;

        return {
          src: resolvedSrc,
          shouldObserveViewport,
          isNear: entry.isIntersecting,
        };
      });
    }, {
      rootMargin: isMobileViewport ? '0px' : '120px 0px',
      threshold: isMobileViewport ? 0.15 : 0,
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [isMobileViewport, resolvedSrc, shouldObserveViewport]);

  useEffect(() => {
    const viewer = modelViewerRef.current;
    if (!viewer) return undefined;

    const releaseLoadSlot = () => {
      if (releaseMobileLoadSlotRef.current?.key !== mobileLoadKey) return;
      releaseMobileLoadSlotRef.current.release();
      releaseMobileLoadSlotRef.current = null;
    };
    const handleLoad = () => {
      setLoadedModelSrc(resolvedSrc);
      releaseLoadSlot();
    };
    const handleError = (event) => {
      releaseLoadSlot();
      onError?.(event);
    };

    viewer.addEventListener('load', handleLoad);
    viewer.addEventListener('error', handleError);
    if (viewer.loaded) handleLoad();

    return () => {
      viewer.removeEventListener('load', handleLoad);
      viewer.removeEventListener('error', handleError);
    };
  }, [modelViewerReady, mobileLoadKey, onError, resolvedSrc]);

  useEffect(() => {
    if (
      !is3DModel
      || !isMobileViewport
      || !isNearViewport
      || hasLoadedModel
    ) return undefined;

    const cancelRequest = requestMobileModelLoadSlot((release) => {
      releaseMobileLoadSlotRef.current = { key: mobileLoadKey, release };
      setGrantedMobileLoadKey(mobileLoadKey);
    });

    return () => {
      if (releaseMobileLoadSlotRef.current?.key === mobileLoadKey) {
        releaseMobileLoadSlotRef.current.release();
        releaseMobileLoadSlotRef.current = null;
      }
      cancelRequest();
      setGrantedMobileLoadKey((current) => (
        current === mobileLoadKey ? '' : current
      ));
    };
  }, [hasLoadedModel, is3DModel, isMobileViewport, isNearViewport, mobileLoadKey]);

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
          key={resolvedSrc}
          ref={modelViewerRef}
          src={resolvedSrc}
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
      src={resolvedSrc}
      alt={alt}
      title={title}
      className={className}
      loading={interactive ? 'eager' : 'lazy'}
      decoding="async"
      onError={onError}
    />
  );
}
