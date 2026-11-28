import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import StoreBanner from './components/StoreBanner';
import RewardMissionManager from './components/RewardMissionManager';
import { CartProvider } from './context/CartContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { StoreSettingsProvider } from './context/StoreSettingsProvider.jsx';
import ParticleField from './components/ParticleField';
import { useStoreSettings } from './context/useStoreSettings';
import ProtectedRoute from './routes/ProtectedRoute';
import AdminRoute from './routes/AdminRoute';
import DeveloperRoute from './routes/DeveloperRoute';

const Home = lazy(() => import('./views/cliente/Home'));
const Catalog = lazy(() => import('./views/cliente/Catalog'));
const Rewards = lazy(() => import('./views/cliente/Rewards'));
const ProductDetail = lazy(() => import('./views/cliente/ProductDetail'));
const Checkout = lazy(() => import('./views/cliente/Checkout'));
const MyOrders = lazy(() => import('./views/cliente/MyOrders'));
const MyAccount = lazy(() => import('./views/cliente/MyAccount'));
const Auth = lazy(() => import('./views/auth/Auth'));
const Dashboard = lazy(() => import('./views/admin/Dashboard'));
const Inventory = lazy(() => import('./views/admin/Inventory'));
const Bundles = lazy(() => import('./views/admin/Bundles'));
const Orders = lazy(() => import('./views/admin/Orders'));
const UserManager = lazy(() => import('./views/admin/UserManager'));
const Coupons = lazy(() => import('./views/admin/Coupons'));
const Messages = lazy(() => import('./views/admin/Messages'));
const DevConsole = lazy(() => import('./views/dev/DevConsole'));
const ConfigSettings = lazy(() => import('./views/dev/ConfigSettings'));
const ModelLighting = lazy(() => import('./views/dev/ModelLighting'));

function StorefrontColorTheme({ children }) {
  return <div className="storefront-color-theme">{children}</div>;
}

function Storefront() {
  const { buttonBackgroundImageUrl } = useStoreSettings();
  const { pathname } = useLocation();
  const whiteOutsidePanels =
    pathname === '/mi-cuenta' ||
    pathname === '/mis-pedidos' ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dev');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    const accountMeta = document.querySelector('meta[name="google-adsense-account"]');
    const publisherId = accountMeta?.getAttribute('content')?.trim();
    if (!publisherId || !/^ca-pub-\d+$/.test(publisherId)) {
      console.error('No se pudo cargar AdSense Auto ads: falta un ID de editor válido.');
      return;
    }

    if (document.querySelector('script[data-google-adsense-auto]')) return;

    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.googleAdsenseAuto = 'true';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`;
    script.onerror = () => {
      console.error('No se pudo cargar el script de Google AdSense Auto ads.');
      script.remove();
    };
    document.head.appendChild(script);
  }, []);

  return (
    <div
      className="transparent-panels relative isolate min-h-screen bg-black text-slate-900"
      data-store-button-background={buttonBackgroundImageUrl ? 'enabled' : undefined}
      style={{
        ...(buttonBackgroundImageUrl ? {
          '--store-button-background-image': `url("${buttonBackgroundImageUrl}")`,
        } : {}),
      }}
    >
      <ParticleField className="z-20" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <StoreBanner />
        <main className={`flex-1${whiteOutsidePanels ? ' white-outside-panels' : ''}`}>
          <Suspense
            fallback={
              <p role="status" className="px-4 py-16 text-center text-slate-600">
                Cargando página...
              </p>
            }
          >
            <Routes>
            <Route path="/" element={<StorefrontColorTheme><Home /></StorefrontColorTheme>} />
            <Route path="/catalog" element={<StorefrontColorTheme><Catalog /></StorefrontColorTheme>} />
            <Route
              path="/recompensas"
              element={
                <ProtectedRoute>
                  <StorefrontColorTheme><Rewards /></StorefrontColorTheme>
                </ProtectedRoute>
              }
            />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute>
                  <Checkout />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mis-pedidos"
              element={
                <ProtectedRoute>
                  <MyOrders />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mi-cuenta"
              element={
                <ProtectedRoute>
                  <MyAccount />
                </ProtectedRoute>
              }
            />
            <Route path="/auth" element={<Auth />} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <Dashboard />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/rewards"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <RewardMissionManager />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inventory"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <Inventory />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bundles"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <Bundles />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <Orders />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <UserManager />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/coupons"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <Coupons />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/messages"
              element={
                <ProtectedRoute>
                  <AdminRoute>
                    <Messages />
                  </AdminRoute>
                </ProtectedRoute>
              }
            />

            <Route
              path="/dev"
              element={
                <ProtectedRoute>
                  <DeveloperRoute>
                    <div className="developer-section">
                      <DevConsole />
                    </div>
                  </DeveloperRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dev/rewards"
              element={
                <ProtectedRoute>
                  <DeveloperRoute>
                    <RewardMissionManager />
                  </DeveloperRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dev/settings"
              element={
                <ProtectedRoute>
                  <DeveloperRoute>
                    <div className="developer-section">
                      <ConfigSettings />
                    </div>
                  </DeveloperRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dev/3d-lighting"
              element={
                <ProtectedRoute>
                  <DeveloperRoute>
                    <div className="developer-section">
                      <ModelLighting />
                    </div>
                  </DeveloperRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dev/coupons"
              element={
                <ProtectedRoute>
                  <DeveloperRoute>
                    <div className="developer-section">
                      <Coupons />
                    </div>
                  </DeveloperRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dev/messages"
              element={
                <ProtectedRoute>
                  <DeveloperRoute>
                    <div className="developer-section">
                      <Messages />
                    </div>
                  </DeveloperRoute>
                </ProtectedRoute>
              }
            />
            </Routes>
          </Suspense>
        </main>
        <Footer />
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <StoreSettingsProvider>
        <CartProvider>
          <BrowserRouter>
            <Storefront />
          </BrowserRouter>
        </CartProvider>
      </StoreSettingsProvider>
    </AuthProvider>
  );
}

export default App;
