const mobileViewportQuery = typeof window === 'undefined'
  ? null
  : window.matchMedia('(max-width: 767px)');
let modelViewerLoadPromise;
let mobileViewerTuned = false;

function tuneMobileModelViewer() {
  if (mobileViewerTuned) return;

  const viewerElement = customElements.get('model-viewer');
  if (!viewerElement) {
    throw new Error('El componente model-viewer no quedó registrado.');
  }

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

export const is3DModelUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.split(/[?#]/)[0].toLowerCase();
  return cleanUrl.endsWith('.glb') || cleanUrl.endsWith('.gltf');
};
