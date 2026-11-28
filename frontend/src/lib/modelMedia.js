const prefetchedModelUrls = new Set();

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
