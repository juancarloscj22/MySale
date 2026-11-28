const prefetchedModelUrls = new Set();
const mobileViewportQuery = typeof window === 'undefined'
  ? null
  : window.matchMedia('(max-width: 767px)');
const maxMobileModelViewers = Number.POSITIVE_INFINITY;
let activeMobileModelViewers = 0;
const mobileModelViewerQueue = [];
const retainedMobileModelViewers = new Map();
const maxRetainedMobileModelViewers = 2;
let modelViewerLoadPromise;
let mobileViewerTuned = false;

function tuneMobileModelViewer() {
  if (mobileViewerTuned) return;

  const viewerElement = customElements.get('model-viewer');
  if (!viewerElement) {
    throw new Error('El componente model-viewer no quedó registrado.');
  }

  viewerElement.modelCacheSize = maxRetainedMobileModelViewers;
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

function grantNextMobileModelViewer() {
  while (activeMobileModelViewers < maxMobileModelViewers && mobileModelViewerQueue.length > 0) {
    const request = mobileModelViewerQueue.shift();
    if (request.cancelled) continue;

    activeMobileModelViewers += 1;
    request.active = true;
    request.onGrant(() => {
      if (!request.active) return;
      request.active = false;
      activeMobileModelViewers -= 1;
      grantNextMobileModelViewer();
    });
  }
}

export function subscribeToMobileViewport(callback) {
  if (!mobileViewportQuery) return () => {};
  mobileViewportQuery.addEventListener('change', callback);
  return () => mobileViewportQuery.removeEventListener('change', callback);
}

export function getMobileViewportSnapshot() {
  return mobileViewportQuery?.matches ?? false;
}

export function requestMobileModelViewerSlot(onGrant) {
  const request = { onGrant, cancelled: false, active: false };
  mobileModelViewerQueue.push(request);
  grantNextMobileModelViewer();

  return () => {
    if (request.active) {
      request.active = false;
      activeMobileModelViewers -= 1;
      grantNextMobileModelViewer();
      return;
    }

    request.cancelled = true;
    const queuedIndex = mobileModelViewerQueue.indexOf(request);
    if (queuedIndex !== -1) mobileModelViewerQueue.splice(queuedIndex, 1);
  };
}

export function retainMobileModelViewer(key, canEvict, onEvict) {
  retainedMobileModelViewers.delete(key);
  retainedMobileModelViewers.set(key, { canEvict, onEvict });

  while (retainedMobileModelViewers.size > maxRetainedMobileModelViewers) {
    const victim = [...retainedMobileModelViewers.entries()]
      .find(([entryKey, entry]) => entryKey !== key && entry.canEvict());
    if (!victim) break;

    retainedMobileModelViewers.delete(victim[0]);
    victim[1].onEvict();
  }
}

export function releaseRetainedMobileModelViewer(key) {
  retainedMobileModelViewers.delete(key);
}

export function touchRetainedMobileModelViewer(key) {
  const entry = retainedMobileModelViewers.get(key);
  if (!entry) return;

  retainedMobileModelViewers.delete(key);
  retainedMobileModelViewers.set(key, entry);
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
