import ProductMedia from '../../components/ProductMedia';
import { useStoreSettings } from '../../context/useStoreSettings';

export default function Home() {
  const { homeModelUrl, storeName } = useStoreSettings();

  if (!homeModelUrl) return null;

  return (
    <section
      aria-label="Escenario 3D de Inicio"
      className="relative isolate flex min-h-[54svh] items-center justify-center overflow-hidden"
    >
      <div className="relative z-10 flex h-[min(46svh,31rem)] min-h-[16rem] w-full max-w-3xl items-center justify-center">
        <ProductMedia
          src={homeModelUrl}
          alt={`Modelo 3D de ${storeName}`}
          interactive
          orientation="45deg 0deg 0deg"
          rotationPerSecond="12deg"
          className="relative z-10 h-full w-full object-contain"
        />
      </div>
    </section>
  );
}
