import '@google/model-viewer';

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
  if (is3DModelUrl(src)) {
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

  return <img src={src} alt={alt} className={className} />;
}
