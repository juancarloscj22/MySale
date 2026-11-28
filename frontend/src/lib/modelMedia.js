const prefetchedModelUrls = new Set();
const mobileViewportQuery = typeof window === 'undefined'
  ? null
  : window.matchMedia('(max-width: 767px)');
const maxMobileModelViewers = 2;
let activeMobileModelViewers = 0;
const mobileModelViewerQueue = [];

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
