import ProductMedia from '../../components/ProductMedia';
import { useStoreSettings } from '../../context/useStoreSettings';

export default function Home() {
  const { homeModelUrl, storeName } = useStoreSettings();

  return (
    <section
      aria-label="Inicio"
      className="relative isolate flex min-h-[68svh] flex-col items-center justify-center overflow-hidden px-4 py-8"
    >
      <h1 className="relative z-10 text-center text-4xl font-black tracking-wide text-white drop-shadow-[0_0_18px_rgba(74,222,128,0.3)] sm:text-6xl lg:text-7xl">
        My Sale Online
      </h1>
      <p className="relative z-10 mt-2 text-center font-serif text-lg font-medium text-slate-200 [font-style:oblique_4deg] sm:text-2xl">
        Somos tu proveedor
      </p>
      {homeModelUrl && (
        <div className="relative z-10 mt-8 flex h-[min(54svh,36rem)] min-h-[20rem] w-full max-w-5xl items-center justify-center">
          <ProductMedia
            src={homeModelUrl}
            alt={`Modelo 3D de ${storeName}`}
            interactive
            orientation="45deg 0deg 0deg"
            rotationPerSecond="12deg"
            className="relative z-10 h-full w-full object-contain"
          />
        </div>
      )}
    </section>
  );
}
