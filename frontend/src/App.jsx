import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import Navbar from './components/Navbar.jsx';
import QuickCommandOverlay from './components/QuickCommandOverlay.jsx';
import StorefrontPage from './pages/StorefrontPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminOrdersPage from './pages/AdminOrdersPage.jsx';
import AdminCatalogPage from './pages/AdminCatalogPage.jsx';

function ScrollToTopOnRoute() {
  const { pathname } = useLocation();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  }, [pathname, prefersReduced]);

  return null;
}

function PageFrame({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.div>
  );
}

function TaskbarFooter() {
  const location = useLocation();
  const routeLabel = location.pathname.startsWith('/admin/orders')
    ? 'DAFTAR PESANAN'
    : location.pathname.startsWith('/admin/catalog')
      ? 'KATALOG VOUCHER'
      : location.pathname.startsWith('/orders/')
        ? 'DETAIL PESANAN'
        : location.pathname === '/'
          ? 'ETALASE TOKO'
          : 'DASHBOARD MONITORING';

  return (
    <footer className="mt-10 border-t-2 border-[#111111] bg-[#111111] text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-3.5 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <p className="font-mono-tabular text-[11px] font-semibold tracking-[0.06em] text-[#D4D4D8] uppercase">
          MADTPEDIA OS v1.0 · {routeLabel} · POSTGRESQL + PRISMA
        </p>
        <p className="font-mono-tabular text-[11px] font-bold tracking-[0.06em] text-[#00CCFF] uppercase">
          POSTGRESQL CONNECTED · AUTO-SYNC 10D
        </p>
      </div>
    </footer>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={
            <PageFrame>
              <StorefrontPage />
            </PageFrame>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <PageFrame>
              <OrderDetailPage />
            </PageFrame>
          }
        />
        <Route
          path="/admin"
          element={
            <PageFrame>
              <AdminDashboardPage />
            </PageFrame>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <PageFrame>
              <AdminOrdersPage />
            </PageFrame>
          }
        />
        <Route
          path="/admin/catalog"
          element={
            <PageFrame>
              <AdminCatalogPage />
            </PageFrame>
          }
        />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollToTopOnRoute />
        <QuickCommandOverlay />
        <div className="flex min-h-dvh flex-col bg-white text-[#111111]">
          <Navbar />

          <main className="flex-1">
            <AnimatedRoutes />
          </main>

          <TaskbarFooter />
        </div>
      </BrowserRouter>
    </MotionConfig>
  );
}
