import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import GameLogo from './GameLogo.jsx';
import { RollingText, ScrollProgressBar } from './InteractionPrimitives.jsx';
import { api } from '../lib/api.js';

const NAV_ITEMS = [
  {
    to: '/admin',
    label: 'Dashboard',
    bigLabel: 'DASHBOARD',
    sub: '/admin · Monitoring',
    logoCode: 'VALO',
    tilt: -6,
    badgeKey: 'dashboard',
    end: true,
  },
  {
    to: '/admin/orders',
    label: 'Pesanan',
    bigLabel: 'PESANAN',
    sub: '/admin/orders',
    logoCode: 'MLBB',
    tilt: 5,
    badgeKey: 'orders',
    end: false,
  },
  {
    to: '/admin/catalog',
    label: 'Katalog',
    bigLabel: 'KATALOG',
    sub: '/admin/catalog',
    logoCode: 'GI',
    tilt: -5,
    badgeKey: 'catalog',
    end: false,
  },
  {
    to: '/',
    label: 'Etalase Toko',
    bigLabel: 'ETALASE',
    sub: '/ · Toko Top-Up',
    logoCode: 'FF',
    tilt: 6,
    badgeKey: 'store',
    end: true,
  },
];

function getClockHHMM() {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date())
    .replace('.', ':');
}

export default function Navbar() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [clock, setClock] = useState(getClockHHMM);
  const [counts, setCounts] = useState({ orders: null, products: null });
  const location = useLocation();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const id = window.setInterval(() => setClock(getClockHHMM()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);

    // Fetch live order & product counts once drawer opens for honest Dario badges
    const controller = new AbortController();
    Promise.all([
      api.getOrders({ limit: 1 }, controller.signal).catch(() => null),
      api.getProducts({}, controller.signal).catch(() => null),
    ]).then(([ordersRes, productsRes]) => {
      setCounts((prev) => ({
        orders: ordersRes?.meta?.totalItems ?? prev.orders,
        products: Array.isArray(productsRes?.data) ? productsRes.data.length : prev.products,
      }));
    });

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      controller.abort();
    };
  }, [drawerOpen]);

  const isStoreRoute = location.pathname === '/';

  const isItemActive = (item) => {
    if (item.to === '/admin/orders' && location.pathname.startsWith('/orders/')) {
      return false;
    }
    if (item.end) return location.pathname === item.to;
    return location.pathname.startsWith(item.to);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b-2 border-[#111111] bg-[#111111] text-white">
        <div className="mx-auto flex h-[70px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Dario circular Cyan M emblem + Player 2 Free MADTPEDIA + role tag */}
          <div className="flex items-center gap-4 lg:gap-7">
            <Link
              to={isStoreRoute ? '/' : '/admin'}
              className="focus-on-dark group flex items-center gap-3 rounded-[4px]"
            >
              <span className="dario-circle flex h-10 w-10 shrink-0 items-center justify-center border-2 border-white bg-[#00CCFF] font-display text-lg leading-none text-[#111111] transition-transform duration-300 group-hover:rotate-12">
                M
              </span>
              <div className="flex items-center gap-2.5">
                <span className="font-display text-xl leading-none tracking-[0.04em] text-white sm:text-2xl">
                  MADTPEDIA
                </span>
                <span
                  className={`font-mono-tabular hidden rounded-[3px] px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-[#111111] uppercase sm:inline-block ${
                    isStoreRoute ? 'bg-[#FBBF24]' : 'bg-[#A855F7]'
                  }`}
                >
                  {isStoreRoute ? 'STORE' : 'ADMIN'}
                </span>
              </div>
            </Link>

            {/* Center: Poolsuite tactile command tabs */}
            <nav aria-label="Navigasi utama" className="hidden items-center gap-2 md:flex">
              {NAV_ITEMS.map((item) => {
                const active = isItemActive(item);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={`focus-on-dark rolling-link relative inline-flex h-10 items-center justify-center rounded-[4px] px-4 text-xs font-bold tracking-[0.02em] transition-colors ${
                      active
                        ? 'text-[#111111]'
                        : 'border border-[#3F3F46] bg-[#1A1A1D] text-[#E4E4E7] hover:border-[#00CCFF] hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="madtpedia-nav-active"
                        transition={
                          prefersReduced
                            ? { duration: 0.01 }
                            : { type: 'spring', stiffness: 460, damping: 34 }
                        }
                        className="absolute inset-0 rounded-[4px] border-2 border-white bg-[#00CCFF] shadow-[3px_3px_0_#A855F7]"
                      />
                    )}
                    <span className="relative z-10">
                      <RollingText>{item.label}</RollingText>
                    </span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Right: Sync telemetry + Signature Dario.io 44x44 circular Cyan drawer button */}
          <div className="flex items-center gap-3.5">
            <div className="hidden items-center gap-2 font-mono-tabular text-[11px] font-semibold tracking-[0.06em] text-[#A1A1AA] lg:flex">
              <span className="h-2 w-2 bg-[#34D399]" aria-hidden="true" />
              <span>SYNC 10D · {clock}</span>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-expanded={drawerOpen}
              aria-controls="dario-full-drawer"
              aria-label={drawerOpen ? 'Tutup menu navigasi penuh' : 'Buka menu navigasi penuh'}
              title="Menu Navigasi Penuh"
              className="focus-on-dark dario-circle flex h-11 w-11 shrink-0 items-center justify-center border-2 border-white bg-[#00CCFF] text-[#111111]"
            >
              {drawerOpen ? (
                <span className="font-mono-tabular text-base font-extrabold leading-none">X</span>
              ) : (
                <span className="flex flex-col gap-[5px]" aria-hidden="true">
                  <span className="block h-[2.5px] w-[18px] bg-[#111111]" />
                  <span className="block h-[2.5px] w-[18px] bg-[#111111]" />
                </span>
              )}
            </button>
          </div>
        </div>
        <ScrollProgressBar />
      </header>

      {/* Dario.io Full-Screen Electric Cyan (#00CCFF) Kinetic Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            id="dario-full-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi penuh Madtpedia"
            initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            animate={prefersReduced ? { opacity: 1 } : { x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={
              prefersReduced
                ? { duration: 0.14 }
                : { duration: 0.34, ease: [0.32, 0.72, 0, 1] }
            }
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#00CCFF] text-[#111111]"
          >
            {/* Poolsuite Gold Top Window Chrome Strip */}
            <div className="flex items-center gap-2.5 border-b-2 border-[#111111] bg-[#FBBF24] px-4 py-2 text-[#111111]">
              <span className="block h-3 w-3 shrink-0 border-[1.5px] border-[#111111] bg-white" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="flex flex-1 flex-col gap-[3px]" aria-hidden="true">
                  <span className="block h-[1.5px] w-full bg-[#111111]/45" />
                  <span className="block h-[1.5px] w-full bg-[#111111]/45" />
                  <span className="block h-[1.5px] w-full bg-[#111111]/45" />
                </div>
                <span className="font-mono-tabular whitespace-nowrap text-[11px] font-bold tracking-[0.06em] uppercase">
                  NAVIGASI PENUH · DARIO DRAWER
                </span>
                <div className="flex flex-1 flex-col gap-[3px]" aria-hidden="true">
                  <span className="block h-[1.5px] w-full bg-[#111111]/45" />
                  <span className="block h-[1.5px] w-full bg-[#111111]/45" />
                  <span className="block h-[1.5px] w-full bg-[#111111]/45" />
                </div>
              </div>
            </div>

            {/* Centered Brand + Dario 44x44 Circular White Close Button */}
            <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-5 pt-6 pb-2 sm:px-8">
              <span className="h-11 w-11 shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2.5">
                <span className="font-display text-2xl leading-none text-[#111111] sm:text-3xl">
                  MADTPEDIA
                </span>
                <span className="font-mono-tabular rounded-[3px] bg-[#111111] px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] text-[#00CCFF] uppercase">
                  ADMIN
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu navigasi"
                className="dario-circle flex h-11 w-11 shrink-0 items-center justify-center border-2 border-[#111111] bg-white font-mono-tabular text-base font-extrabold text-[#111111] shadow-[3px_3px_0_#111111] hover:bg-[#111111] hover:text-[#00CCFF]"
              >
                X
              </button>
            </div>

            {/* Giant Player 2 Free Routes paired with Official Tilted 4-Game Logos */}
            <nav
              aria-label="Menu layar penuh"
              className="hover-dim-list mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-3 px-5 py-6 sm:px-8"
            >
              {NAV_ITEMS.map((item, idx) => {
                const active = isItemActive(item);
                let rightBadge = null;
                if (active) {
                  rightBadge = (
                    <span className="font-mono-tabular shrink-0 rounded-[3px] border-2 border-[#111111] bg-[#A855F7] px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase">
                      AKTIF
                    </span>
                  );
                } else if (item.badgeKey === 'orders' && counts.orders !== null) {
                  rightBadge = (
                    <span className="font-mono-tabular shrink-0 rounded-[3px] bg-[#082F49] px-2.5 py-1 text-xs font-bold text-white">
                      {counts.orders}
                    </span>
                  );
                } else if (item.badgeKey === 'catalog' && counts.products !== null) {
                  rightBadge = (
                    <span className="font-mono-tabular shrink-0 rounded-[3px] bg-[#082F49] px-2.5 py-1 text-xs font-bold text-white">
                      {counts.products}
                    </span>
                  );
                } else if (item.badgeKey === 'store') {
                  rightBadge = (
                    <span className="font-mono-tabular shrink-0 rounded-[3px] bg-[#082F49] px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] text-white uppercase">
                      TOKO
                    </span>
                  );
                }

                return (
                  <motion.div
                    key={item.to}
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                    animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    transition={
                      prefersReduced
                        ? { duration: 0.12 }
                        : { delay: 0.04 + idx * 0.045, duration: 0.24, ease: [0.23, 1, 0.32, 1] }
                    }
                    className="hover-dim-item"
                  >
                    <Link
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={`rolling-link group flex min-h-[78px] items-center justify-between gap-4 transition-colors ${
                        active
                          ? 'rounded-[6px] border-2 border-[#111111] bg-white px-4 py-4 shadow-[4px_4px_0_#111111]'
                          : 'border-b border-[#082F49]/25 px-3 py-4 hover:rounded-[6px] hover:border-transparent hover:bg-white/35'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <GameLogo
                          code={item.logoCode}
                          size="xl"
                          tilt={item.tilt}
                          interactive
                          className="h-14 w-14 sm:h-16 sm:w-16"
                        />
                        <div className="min-w-0">
                          <span
                            className={`font-display block text-3xl leading-none tracking-[0.02em] sm:text-5xl ${
                              active ? 'text-[#111111]' : 'text-[#082F49] group-hover:text-[#111111]'
                            }`}
                          >
                            <RollingText>{item.bigLabel}</RollingText>
                          </span>
                          <span
                            className={`font-mono-tabular mt-1 block text-xs font-semibold ${
                              active ? 'text-[#3F3F46]' : 'text-[#073B4C]'
                            }`}
                          >
                            {item.sub}
                          </span>
                        </div>
                      </div>
                      {rightBadge}
                    </Link>
                  </motion.div>
                );
              })}
            </nav>

            {/* Bottom Dark OS Status Bar */}
            <div className="flex items-center justify-between gap-3 border-t-2 border-[#111111] bg-[#111111] px-5 py-3.5 text-white sm:px-8">
              <span className="font-mono-tabular text-[11px] font-bold tracking-[0.08em] uppercase">
                MADTPEDIA ADMIN OPS
              </span>
              <span className="font-mono-tabular inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.06em] text-[#00CCFF] uppercase">
                <span className="h-2 w-2 bg-[#34D399]" aria-hidden="true" />
                <span>SYNC 10D · ESC TUTUP</span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
