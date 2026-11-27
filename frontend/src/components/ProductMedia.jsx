import { useEffect } from 'react';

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

const is3DModelUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.split(/[?#]/)[0].toLowerCase();
  return cleanUrl.endsWith('.glb') || cleanUrl.endsWith('.gltf');
};

/**
 * Renderiza un visor 3D (<model-viewer>) cuando la URL apunta a un modelo .glb/.gltf,
 * o una imagen estándar <img> en caso contrario.
 */
export default function ProductMedia({
  src,
  alt,
  className = '',
  interactive = true,
  poster,
}) {
  const is3DModel = is3DModelUrl(src);

  useEffect(() => {
    if (is3DModel) void loadModelViewer();
  }, [is3DModel]);

  if (is3DModel) {
    return (
      <model-viewer
        src={src}
        alt={alt}
        poster={poster}
        auto-rotate
        camera-controls={interactive ? true : undefined}
        interaction-prompt={interactive ? 'auto' : 'none'}
        shadow-intensity="0.8"
        loading="lazy"
        className={className}
        style={{ width: '100%', display: 'block', backgroundColor: 'transparent' }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={interactive ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}
