const prefetchedModelUrls = new Set();
const mobileViewportQuery = typeof window === 'undefined'
  ? null
  : window.matchMedia('(max-width: 767px)');
const maxConcurrentMobileModelLoads = 1;
let activeMobileModelLoads = 0;
const mobileModelLoadQueue = [];
let mobileModelLoadPumpScheduled = false;
let modelViewerLoadPromise;
let mobileViewerTuned = false;

function tuneMobileModelViewer() {
  if (mobileViewerTuned) return;

  const viewerElement = customElements.get('model-viewer');
  if (!viewerElement) {
    throw new Error('El componente model-viewer no quedó registrado.');
  }

  viewerElement.modelCacheSize = 2;
  viewerElement.minimumRenderScale = 0.25;
  mobileViewerTuned = true;
}

export function preloadModelViewer() {
  const isMobile = getMobileViewportSnapshot();
  if (!modelViewerLoadPromise) {
    if (typeof window !== 'undefined') {
      window.ModelViewerElement = {
        ...window.ModelViewerElement,
        powerPreference: isMobile ? 'low-power' : 'high-performance',
      };
    }

    modelViewerLoadPromise = import('@google/model-viewer')
      .then(() => {
        if (isMobile) tuneMobileModelViewer();
        return true;
      })
      .catch((error) => {
        modelViewerLoadPromise = undefined;
        console.error('No se pudo cargar el visor de modelos 3D.', error);
        return false;
      });
  }

  return modelViewerLoadPromise.then((ready) => {
    if (ready && isMobile) tuneMobileModelViewer();
    return ready;
  });
}

export function subscribeToMobileViewport(callback) {
  if (!mobileViewportQuery) return () => {};
  mobileViewportQuery.addEventListener('change', callback);
  return () => mobileViewportQuery.removeEventListener('change', callback);
}

export function getMobileViewportSnapshot() {
  return mobileViewportQuery?.matches ?? false;
}

function grantNextMobileModelLoad() {
  mobileModelLoadPumpScheduled = false;
  while (activeMobileModelLoads < maxConcurrentMobileModelLoads && mobileModelLoadQueue.length > 0) {
    const request = mobileModelLoadQueue.pop();
    if (request.cancelled) continue;

    activeMobileModelLoads += 1;
    request.active = true;
    request.onGrant(() => {
      if (!request.active) return;
      request.active = false;
      activeMobileModelLoads -= 1;
      if (!mobileModelLoadPumpScheduled) {
        mobileModelLoadPumpScheduled = true;
        queueMicrotask(grantNextMobileModelLoad);
      }
    });
  }
}

export function requestMobileModelLoadSlot(onGrant) {
  const request = { onGrant, cancelled: false, active: false };
  mobileModelLoadQueue.push(request);
  grantNextMobileModelLoad();

  return () => {
    if (request.active) {
      request.active = false;
      activeMobileModelLoads -= 1;
      grantNextMobileModelLoad();
      return;
    }

    request.cancelled = true;
    const queuedIndex = mobileModelLoadQueue.indexOf(request);
    if (queuedIndex !== -1) mobileModelLoadQueue.splice(queuedIndex, 1);
  };
}

export const is3DModelUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.split(/[?#]/)[0].toLowerCase();
  return cleanUrl.endsWith('.glb') || cleanUrl.endsWith('.gltf');
};

export function preload3DModel(url) {
  if (window.matchMedia('(max-width: 767px)').matches) return;
  if (!is3DModelUrl(url) || prefetchedModelUrls.has(url)) return;

  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.as = 'fetch';
  link.href = url;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
  prefetchedModelUrls.add(url);
}
