import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import PoolWindow from './PoolWindow.jsx';
import GameLogo from './GameLogo.jsx';
import StatusBadge from './StatusBadge.jsx';
import { api } from '../lib/api.js';
import { formatRupiah } from '../lib/format.js';

const STATIC_COMMANDS = [
  {
    id: 'nav-dashboard',
    group: 'NAVIGASI',
    label: 'Dashboard Monitoring',
    sub: '/admin · Rekap omzet selesai & stok menipis',
    to: '/admin',
    logoCode: 'VALO',
    shortcut: 'D',
  },
  {
    id: 'nav-orders',
    group: 'NAVIGASI',
    label: 'Daftar Pesanan',
    sub: '/admin/orders · Antrean transaksi top-up',
    to: '/admin/orders',
    logoCode: 'MLBB',
    shortcut: 'O',
  },
  {
    id: 'nav-catalog',
    group: 'NAVIGASI',
    label: 'Katalog Voucher',
    sub: '/admin/catalog · Game & stok voucher',
    to: '/admin/catalog',
    logoCode: 'GI',
    shortcut: 'K',
  },
  {
    id: 'nav-store',
    group: 'NAVIGASI',
    label: 'Etalase Toko',
    sub: '/ · Halaman checkout pembeli multi-item',
    to: '/',
    logoCode: 'FF',
    shortcut: 'E',
  },
  {
    id: 'filter-menunggu',
    group: 'FILTER CEPAT',
    label: 'Pesanan Menunggu Proses',
    sub: '/admin/orders?status=MENUNGGU',
    to: '/admin/orders?status=MENUNGGU',
    badge: 'MENUNGGU',
  },
  {
    id: 'filter-diproses',
    group: 'FILTER CEPAT',
    label: 'Pesanan Sedang Diproses',
    sub: '/admin/orders?status=DIPROSES',
    to: '/admin/orders?status=DIPROSES',
    badge: 'DIPROSES',
  },
];

function isEditableTarget(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest('[contenteditable="true"]'));
}

export default function QuickCommandOverlay() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [orderMatches, setOrderMatches] = useState([]);
  const [searching, setSearching] = useState(false);

  const inputRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();

  /* Global '/' Keyboard Shortcut Trigger */
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
        return;
      }

      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(document.activeElement)) return;

      // Do not stack over another open dialog or drawer
      if (!open && document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }

      e.preventDefault();
      if (!open) {
        lastFocusedRef.current = document.activeElement;
        setQuery('');
        setActiveIndex(0);
        setOpen(true);
      } else {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  /* Manage focus & body scroll lock when overlay opens/closes */
  useEffect(() => {
    if (open) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const id = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => {
        window.cancelAnimationFrame(id);
        document.body.style.overflow = prevOverflow;
      };
    }

    if (lastFocusedRef.current instanceof HTMLElement) {
      lastFocusedRef.current.focus();
      lastFocusedRef.current = null;
    }
    return undefined;
  }, [open]);

  /* Close on route navigation */
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  /* Live PostgreSQL order lookup when query >= 2 chars */
  useEffect(() => {
    if (!open) return undefined;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setOrderMatches([]);
      setSearching(false);
      return undefined;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(() => {
      api
        .getOrders({ search: trimmed, limit: 5 }, controller.signal)
        .then((res) => {
          setOrderMatches(res.data || []);
        })
        .catch(() => {
          setOrderMatches([]);
        })
        .finally(() => {
          setSearching(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedStatic = STATIC_COMMANDS.filter((cmd) => {
      if (!q) return true;
      return (
        cmd.label.toLowerCase().includes(q) ||
        cmd.sub.toLowerCase().includes(q) ||
        cmd.group.toLowerCase().includes(q)
      );
    });

    const mappedOrders = orderMatches.map((ord) => ({
      id: `order-${ord.id}`,
      group: 'HASIL PESANAN POSTGRESQL',
      label: `${ord.kodePesanan} · ${ord.namaPembeli}`,
      sub: `${(ord.games || []).join(', ') || 'Voucher'} · ${formatRupiah(ord.totalHarga)}`,
      to: `/orders/${ord.id}`,
      logoName: ord.games?.[0] || '',
      badge: ord.status,
    }));

    return [...mappedOrders, ...matchedStatic];
  }, [query, orderMatches]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, query]);

  const executeItem = (item) => {
    if (!item) return;
    setOpen(false);
    navigate(item.to);
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      executeItem(items[activeIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          id="quick-command-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Pintasan perintah cepat Madtpedia"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] pb-6 sm:pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-[#111111]/70"
          />

          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -8 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-xl"
          >
            <PoolWindow
              title="PINTASAN CEPAT · TEKAN /"
              tone="cyan"
              shadow="cyan"
              rightSlot={
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup pintasan cepat"
                  className="font-mono-tabular flex h-6 w-6 items-center justify-center rounded-[2px] border border-[#111111] bg-white text-xs font-extrabold text-[#111111] hover:bg-[#111111] hover:text-white"
                >
                  X
                </button>
              }
              bodyClassName="bg-white"
            >
              {/* Search Bar */}
              <div className="border-b-2 border-[#111111] bg-[#FAFAFA] p-3.5">
                <label htmlFor="quick-cmd-input" className="sr-only">
                  Cari rute admin, kode pesanan, atau nama pembeli
                </label>
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="font-mono-tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border-2 border-[#111111] bg-[#111111] text-xs font-bold text-[#00CCFF]"
                  >
                    /
                  </span>
                  <input
                    ref={inputRef}
                    id="quick-cmd-input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Ketik rute, kode TOP-..., atau nama pembeli..."
                    className="h-10 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm font-medium text-[#111111] placeholder-[#52525B]"
                  />
                </div>
              </div>

              {/* Command & Live Order Results */}
              <div className="max-h-[52dvh] overflow-y-auto p-2">
                {searching && (
                  <p className="font-mono-tabular px-3 py-2 text-[11px] font-bold text-[#0369A1] uppercase">
                    Mencari pesanan di PostgreSQL...
                  </p>
                )}

                {items.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs font-semibold text-[#52525B]">
                    Tidak ada rute atau pesanan yang cocok dengan &quot;{query}&quot;.
                  </p>
                ) : (
                  <ul role="listbox" aria-label="Daftar perintah cepat" className="hover-dim-list space-y-1">
                    {items.map((item, idx) => {
                      const isActive = idx === activeIndex;
                      return (
                        <li key={item.id} className="hover-dim-item">
                          <button
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => executeItem(item)}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[4px] border-2 px-3 py-2 text-left transition-colors ${
                              isActive
                                ? 'border-[#111111] bg-[#00CCFF] text-[#111111] shadow-[2px_2px_0_#111111]'
                                : 'border-transparent bg-white text-[#111111] hover:border-[#111111] hover:bg-[#F4F4F5]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              {(item.logoCode || item.logoName) && (
                                <GameLogo
                                  code={item.logoCode}
                                  name={item.logoName}
                                  size="sm"
                                  shadow={false}
                                />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-[#111111]">
                                  {item.label}
                                </p>
                                <p
                                  className={`font-mono-tabular truncate text-[11px] ${
                                    isActive ? 'text-[#111111]/80' : 'text-[#52525B]'
                                  }`}
                                >
                                  {item.sub}
                                </p>
                              </div>
                            </div>

                            {item.badge ? (
                              <StatusBadge status={item.badge} size="sm" />
                            ) : (
                              <span className="font-mono-tabular shrink-0 rounded-[3px] border border-[#111111] bg-[#111111] px-2 py-0.5 text-[10px] font-bold text-[#00CCFF] uppercase">
                                {item.group === 'NAVIGASI' ? 'BUKA' : 'FILTER'}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Footer Hint */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#111111] bg-[#111111] px-4 py-2.5 text-white">
                <span className="font-mono-tabular text-[10px] font-bold tracking-[0.06em] text-[#D4D4D8] uppercase">
                  ATAS/BAWAH PILIH · ENTER BUKA
                </span>
                <span className="font-mono-tabular text-[10px] font-bold tracking-[0.06em] text-[#00CCFF] uppercase">
                  ESC TUTUP
                </span>
              </div>
            </PoolWindow>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
