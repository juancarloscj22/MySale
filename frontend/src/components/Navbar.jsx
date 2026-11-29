import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useStoreSettings } from '../context/useStoreSettings';
import { useCart } from '../context/useCart';
import { getUserPoints, loadUserRewards, subscribeToRewardPoints } from '../services/rewards';
import MayCoinAmount from './MayCoinAmount';
import ProductMedia from './ProductMedia';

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
  const { storeName, rewardsBalanceImageUrl, navbarBackgroundImageUrl } = useStoreSettings();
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
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <NavLink
            to="/checkout"
            onClick={() => setMobileMenuOpen(false)}
            aria-label={`Carrito, ${totalItems} productos`}
            className="navbar-cart-button inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-slate-700 bg-[#14532d] px-2.5 text-base font-semibold text-white shadow-sm transition hover:bg-[#166534] sm:h-auto sm:px-4 sm:py-2"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 sm:hidden">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6" />
              <circle cx="10" cy="21" r="1" />
              <circle cx="19" cy="21" r="1" />
            </svg>
            <span className="hidden sm:inline">Carrito</span>
            <span className="navbar-cart-count rounded-full bg-emerald-500 px-2 py-0.5 text-sm font-semibold text-slate-900">
              {totalItems}
            </span>
          </NavLink>
          <NavLink to="/recompensas" aria-label="Ir a Recompensas" className="flex shrink-0 items-center">
            {rewardsBalanceImageUrl ? (
              <ProductMedia
                src={rewardsBalanceImageUrl}
                alt={`Logotipo de ${storeName}`}
                interactive={false}
                autoRotate={false}
                className="aspect-square h-7 w-7 object-contain sm:h-10 sm:w-10"
              />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-slate-900 sm:h-10 sm:w-10">
                MS
              </span>
            )}
          </NavLink>
        </div>

        <NavLink
          to="/"
          aria-label="Ir a Inicio"
          onClick={() => {
            setMobileMenuOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="navbar-brand-title -translate-x-5 justify-self-center rounded-lg px-2 py-1 text-center text-xs font-black tracking-[0.18em] text-white sm:-translate-x-10 sm:px-4 sm:py-2 sm:text-lg sm:tracking-[0.28em]"
        >
          MYSALE
        </NavLink>

        <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-3">
          {user && (
            <Suspense fallback={null}>
              <MessageInbox
                userId={user.id}
                navbarBackgroundImageUrl={navbarBackgroundImageUrl}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </Suspense>
          )}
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
      </div>

      <nav aria-label="Navegación principal" className="mx-auto hidden max-w-7xl flex-wrap items-center justify-center gap-2 px-4 pb-3 md:flex lg:gap-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={!user && item.to === '/recompensas' ? '/auth' : item.to}
              state={!user && item.to === '/recompensas' ? { from: item.to } : undefined}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className={({ isActive }) =>
                `primary-nav-link inline-flex items-center gap-2 text-base font-medium transition ${
                  isActive ? 'is-active text-emerald-600' : 'text-slate-600 hover:text-slate-900'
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
            <NavLink to="/auth" className="primary-nav-link text-base font-medium text-slate-600 hover:text-slate-900">
              Acceso
            </NavLink>
          )}
      </nav>
      <nav
        id="mobile-navigation"
        aria-label="Navegación móvil"
        aria-hidden={!mobileMenuOpen}
        className={`absolute inset-x-0 top-full z-50 grid overflow-hidden transition-all duration-300 ease-out md:hidden ${
          mobileMenuOpen
            ? 'grid-rows-[1fr] border-t border-slate-700 bg-slate-950/75 backdrop-blur-md opacity-100'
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
                  `mobile-nav-link flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    isActive ? 'is-active' : ''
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
                className="mobile-nav-link rounded-xl px-4 py-3 text-sm font-semibold"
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
