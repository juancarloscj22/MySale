import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useStoreSettings } from '../context/useStoreSettings';
import { useCart } from '../context/useCart';
import { getUserPoints, loadUserRewards, subscribeToRewardPoints } from '../services/rewards';
import MayCoinAmount from './MayCoinAmount';

const MessageInbox = lazy(() => import('./MessageInbox'));

const baseNavItems = [
  { to: '/', label: 'Inicio' },
  { to: '/catalog', label: 'Catálogo' },
  { to: '/recompensas', label: 'Recompensas' },
  { to: '/mis-pedidos', label: 'Mis pedidos' },
  { to: '/mi-cuenta', label: 'Mi cuenta' },
];

export default function Navbar() {
  const { totalItems } = useCart();
  const { user, profile, signOut } = useAuth();
  const { logoUrl, storeName, navbarBackgroundImageUrl } = useStoreSettings();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const subscribe = useCallback((callback) => subscribeToRewardPoints(user?.id, callback), [user?.id]);
  const getSnapshot = useCallback(() => getUserPoints(user?.id), [user?.id]);
  const userPoints = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!user?.id) return;
    loadUserRewards(user.id).catch((error) => {
      console.error('No se pudo cargar el saldo de MayCoins:', error);
    });
  }, [user?.id]);

  const navItems = [
    ...baseNavItems,
    ...(profile?.role === 'admin' || profile?.role === 'developer'
      ? [{ to: '/admin', label: 'Admin' }]
      : []),
    ...(profile?.role === 'developer' ? [{ to: '/dev', label: 'Dev' }] : []),
  ];
  const storefrontColorTheme = pathname === '/' || pathname === '/catalog';
  const blurCatalogMenu = pathname === '/catalog' && mobileMenuOpen;

  const handleSignOut = async () => {
    setSignOutError('');
    try {
      await signOut();
      setMobileMenuOpen(false);
      navigate('/');
    } catch (error) {
      setSignOutError(error.message);
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 border-0 transition-colors ${storefrontColorTheme ? 'bg-transparent storefront-color-theme' : 'bg-slate-950/90 backdrop-blur'}`}
      style={navbarBackgroundImageUrl ? {
        backgroundImage: `url("${navbarBackgroundImageUrl}")`,
        backgroundPosition: 'center',
        backgroundSize: 'cover',
      } : undefined}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        <NavLink to="/" className="flex min-w-0 items-center gap-4 text-base font-black text-slate-900 sm:gap-6 sm:text-lg">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt=""
              className="store-logo aspect-square h-11 w-11 shrink-0 rounded-full bg-white object-contain p-1 sm:h-14 sm:w-14"
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-sm font-bold text-slate-900">
              MS
            </span>
          )}
          <span className="sr-only">{storeName}</span>
        </NavLink>

        <nav aria-label="Navegación principal" className="hidden items-center gap-6 md:-ml-4 md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={!user && item.to === '/recompensas' ? '/auth' : item.to}
              state={!user && item.to === '/recompensas' ? { from: item.to } : undefined}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 text-base font-medium transition ${
                  isActive ? 'text-emerald-600' : 'text-slate-600 hover:text-slate-900'
                }`
              }
            >
              <span>{item.label}</span>
              {item.to === '/recompensas' && user && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-black text-amber-800">
                  <MayCoinAmount amount={userPoints} iconClassName="h-6 w-6" />
                </span>
              )}
            </NavLink>
          ))}
          {user ? (
            <button type="button" onClick={handleSignOut} className="sign-out-button rounded-full bg-[#39E639] px-4 py-2 text-base font-semibold transition hover:bg-[#2fcf2f]">
              Cerrar sesión
            </button>
          ) : (
            <NavLink to="/auth" className="text-base font-medium text-slate-600 hover:text-slate-900">
              Acceso
            </NavLink>
          )}
        </nav>

        {user && (
          <Suspense fallback={null}>
            <MessageInbox
              userId={user.id}
              navbarBackgroundImageUrl={navbarBackgroundImageUrl}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </Suspense>
        )}
        <NavLink
          to="/checkout"
          onClick={() => setMobileMenuOpen(false)}
          className="navbar-cart-button inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-700 bg-[#14532d] px-3 py-2 text-base font-semibold text-white shadow-sm transition hover:bg-[#166534] sm:px-4"
        >
          Carrito
          <span className="navbar-cart-count rounded-full bg-emerald-500 px-2 py-0.5 text-sm font-semibold text-slate-900">
            {totalItems}
          </span>
        </NavLink>

        <button
          type="button"
          aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className="mobile-menu-toggle inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-[#14532d] text-slate-900 hover:bg-[#166534] md:hidden"
        >
          <span
            aria-hidden="true"
            className={`text-xl leading-none transition-transform duration-200 ${mobileMenuOpen ? 'rotate-90' : 'rotate-0'}`}
          >
            {mobileMenuOpen ? '×' : '☰'}
          </span>
        </button>
      </div>
      <nav
        id="mobile-navigation"
        aria-label="Navegación móvil"
        aria-hidden={!mobileMenuOpen}
        className={`grid overflow-hidden transition-all duration-300 ease-out md:hidden ${
          mobileMenuOpen
            ? `grid-rows-[1fr] border-t border-slate-700 ${blurCatalogMenu ? 'bg-slate-950/75 backdrop-blur-md' : 'bg-slate-950'} opacity-100`
            : 'pointer-events-none grid-rows-[0fr] border-t-0 opacity-0'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mx-auto flex max-w-7xl flex-col px-4 py-3">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={!user && item.to === '/recompensas' ? '/auth' : item.to}
                state={!user && item.to === '/recompensas' ? { from: item.to } : undefined}
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    isActive ? 'bg-[#228B22] text-emerald-700' : 'text-slate-700 hover:bg-[#228B22]'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.to === '/recompensas' && user && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                    <MayCoinAmount amount={userPoints} iconClassName="h-5 w-5" />
                  </span>
                )}
              </NavLink>
            ))}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="sign-out-button rounded-xl bg-[#39E639] px-4 py-3 text-left text-sm font-semibold transition hover:bg-[#2fcf2f]"
              >
                Cerrar sesión
              </button>
            ) : (
              <NavLink
                to="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-[#228B22]"
              >
                Acceso
              </NavLink>
            )}
          </div>
        </div>
      </nav>
      {signOutError && <p role="alert" className="px-4 pb-2 text-center text-sm text-red-700">{signOutError}</p>}
    </header>
  );
}
