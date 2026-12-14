import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { AdminNavbar } from './components/Shell.jsx';
import { PageTransitionCurtain } from './components/ui.jsx';
import StorefrontPage from './pages/StorefrontPage.jsx';
import GameTopupPage from './pages/GameTopupPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminOrdersPage from './pages/AdminOrdersPage.jsx';
import AdminCatalogPage from './pages/AdminCatalogPage.jsx';

// [FITUR] Daftar rute halaman Pembeli (/, /topup/:slug, /orders/:id) & Admin (/admin/*)
const APP_ROUTES = [
  { path: '/', Component: StorefrontPage },
  { path: '/topup/:slug', Component: GameTopupPage },
  { path: '/orders/:id', Component: OrderDetailPage },
  { path: '/admin', Component: AdminDashboardPage },
  { path: '/admin/orders', Component: AdminOrdersPage },
  { path: '/admin/catalog', Component: AdminCatalogPage },
];

function AppShell() {
  const location = useLocation();
  const { pathname, search } = location;
  const reduced = useReducedMotion();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }, [pathname, reduced]);

  const isBuyer =
    pathname === '/' ||
    pathname.startsWith('/topup/') ||
    (pathname.startsWith('/orders/') && new URLSearchParams(search).get('mode') === 'buyer');

  return (
    <>
      <PageTransitionCurtain enabled={isBuyer} />
      <div className="madt-hero-canvas flex min-h-dvh flex-col text-[#111111]">
        {!isBuyer && <AdminNavbar />}
        <main className="flex-1">
          <AnimatePresence mode="wait">
            <Routes location={location} key={pathname}>
              {APP_ROUTES.map(({ path, Component }) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
                      <Component />
                    </motion.div>
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AnimatePresence>
        </main>
        {!isBuyer && (
          <footer className="mt-10 border-t-2 border-[#111111] bg-[#111111] text-white">
            <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-3.5 sm:flex-row sm:px-6 lg:px-8">
              <p className="font-mono-tabular text-[11px] font-semibold text-[#D4D4D8] uppercase">MADTPEDIA ADMIN</p>
              <p className="font-mono-tabular text-[11px] font-bold text-[#00CCFF] uppercase">© 2026 MADTPEDIA</p>
            </div>
          </footer>
        )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </MotionConfig>
  );
}
