import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../lib/api.js';
import {
  STATUS_CONFIG,
  formatRupiah,
  formatNumber,
  formatCompactDateTime,
  formatPaymentMethod,
} from '../lib/format.js';
import PoolWindow from '../components/PoolWindow.jsx';
import PoolSelect from '../components/PoolSelect.jsx';
import GameLogo from '../components/GameLogo.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TactileButton from '../components/TactileButton.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import LoadingState from '../components/LoadingState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ConfirmModal from '../components/admin/ConfirmModal.jsx';
import { RollingText, ScrollReveal } from '../components/InteractionPrimitives.jsx';
import { ToyStamp } from '../components/admin/DarioDecor.jsx';

const SORT_OPTIONS = [
  { value: 'createdAt', label: 'Terbaru' },
  { value: 'totalHarga', label: 'Total Harga' },
  { value: 'status', label: 'Status' },
];

const LIMIT_OPTIONS = [5, 10, 20, 50];

const STATUS_TAB_ORDER = ['', 'MENUNGGU', 'DIPROSES', 'SELESAI', 'DIBATALKAN', 'REFUND'];

function parsePositiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export default function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [gameFilter, setGameFilter] = useState(() => searchParams.get('gameId') || '');
  const [sortBy, setSortBy] = useState(() => searchParams.get('sortBy') || 'createdAt');
  const [sortOrder, setSortOrder] = useState(() => searchParams.get('sortOrder') || 'desc');
  const [page, setPage] = useState(() => parsePositiveInt(searchParams.get('page'), 1));
  const [limit, setLimit] = useState(() => {
    const parsed = parsePositiveInt(searchParams.get('limit'), 10);
    return LIMIT_OPTIONS.includes(parsed) ? parsed : 10;
  });

  const [options, setOptions] = useState({ games: [], statuses: [], paymentMethods: [] });
  const [statusCounts, setStatusCounts] = useState({});
  const [allCount, setAllCount] = useState(null);
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, totalItems: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const cleaned = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== cleaned) setPage(1);
        return cleaned;
      });
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch) next.set('search', debouncedSearch);
    if (statusFilter) next.set('status', statusFilter);
    if (gameFilter) next.set('gameId', gameFilter);
    if (sortBy !== 'createdAt') next.set('sortBy', sortBy);
    if (sortOrder !== 'desc') next.set('sortOrder', sortOrder);
    if (page > 1) next.set('page', String(page));
    if (limit !== 10) next.set('limit', String(limit));
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, statusFilter, gameFilter, sortBy, sortOrder, page, limit, setSearchParams]);

  useEffect(() => {
    const controller = new AbortController();
    api
      .getOptions(controller.signal)
      .then((res) => setOptions(res.data || { games: [], statuses: [], paymentMethods: [] }))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      });
    return () => controller.abort();
  }, []);

  const fetchTabCounts = useCallback(async () => {
    try {
      const res = await api.getDashboardSummary({
        search: debouncedSearch,
        gameId: gameFilter,
      });
      const counts = {};
      for (const row of res.data?.byStatus || []) {
        counts[row.status] = row.jumlahPesanan;
      }
      setStatusCounts(counts);
      setAllCount(res.data?.totals?.totalPesanan ?? 0);
    } catch {
      // handled gracefully by main orders fetch
    }
  }, [debouncedSearch, gameFilter]);

  const fetchOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (silent && hasLoadedRef.current) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await api.getOrders({
          search: debouncedSearch,
          status: statusFilter,
          gameId: gameFilter,
          sortBy,
          sortOrder,
          page,
          limit,
        });
        setOrders(res.data || []);
        setMeta(res.meta || { page, limit, totalItems: 0, totalPages: 0 });
        setError(null);
        hasLoadedRef.current = true;
      } catch (err) {
        if (err.name !== 'AbortError') setError(err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, statusFilter, gameFilter, sortBy, sortOrder, page, limit]
  );

  useEffect(() => {
    fetchOrders({ silent: hasLoadedRef.current });
  }, [fetchOrders]);

  useEffect(() => {
    fetchTabCounts();
  }, [fetchTabCounts]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleStatusChange = (value) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleGameChange = (value) => {
    setGameFilter(value);
    setPage(1);
  };

  const handleSortFieldChange = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const resetAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setGameFilter('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteOrder(deleteTarget.id);
      setToast(`Pesanan ${deleteTarget.kodePesanan} berhasil dihapus permanen.`);
      setDeleteTarget(null);
      fetchTabCounts();
      if (orders.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await fetchOrders({ silent: true });
      }
    } catch (err) {
      setError(err);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(debouncedSearch || statusFilter || gameFilter);

  const pageTotalNominal = useMemo(
    () => orders.reduce((sum, o) => sum + Number(o.totalHarga || 0), 0),
    [orders]
  );

  const pageNumbers = useMemo(() => {
    const total = meta.totalPages || 0;
    if (total <= 1) return [];
    const current = meta.page || 1;
    const pages = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  }, [meta.page, meta.totalPages]);

  const startItem = meta.totalItems === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endItem = Math.min(meta.page * meta.limit, meta.totalItems);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mb-5 flex items-center justify-between gap-3 rounded-[6px] border-2 border-[#111111] bg-[#34D399] px-4 py-3 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border-2 border-[#111111] bg-white text-xs font-extrabold hover:bg-[#111111] hover:text-white"
            >
              X
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Page Header + ToyFight Tilted Subtotal Stamp */}
      <ScrollReveal index={0}>
      <header className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-3xl leading-none text-[#111111] uppercase sm:text-5xl">
            DAFTAR PESANAN
          </h1>
          <p className="mt-2 text-sm text-[#3F3F46]">
            Triase antrean transaksi top-up, verifikasi stok sebelum proses, dan lacak status pesanan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ToyStamp tone="cyan" tilt={-2}>
            SUBTOTAL HAL. {meta.page}: {formatRupiah(pageTotalNominal)}
          </ToyStamp>
          <TactileButton
            variant="secondary"
            size="md"
            disabled={refreshing}
            onClick={() => {
              fetchOrders({ silent: true });
              fetchTabCounts();
            }}
          >
            {refreshing ? 'Menyinkron...' : 'Muat Ulang'}
          </TactileButton>
        </div>
      </header>
      </ScrollReveal>

      {/* API Error */}
      {error && (
        <div className="mb-5">
          <ErrorAlert error={error} onDismiss={() => setError(null)} onRetry={() => fetchOrders()} />
        </div>
      )}

      {/* Main Poolsuite Gold Window */}
      <ScrollReveal index={1}>
      <PoolWindow
        title={`ANTREAN TRANSAKSI TOP-UP · ${formatNumber(meta.totalItems)} PESANAN`}
        tone="gold"
        rightSlot={
          <span className="font-mono-tabular text-[11px] font-bold text-[#111111]">
            HAL {meta.page} / {Math.max(meta.totalPages, 1)}
          </span>
        }
        bodyClassName="bg-white"
      >
        {/* 6-Cell Flat Status Tabs */}
        <div
          role="tablist"
          aria-label="Filter status pesanan"
          className="grid grid-cols-2 border-b-2 border-[#111111] sm:grid-cols-3 lg:grid-cols-6"
        >
          {STATUS_TAB_ORDER.map((val, idx) => {
            const active = statusFilter === val;
            const cfg = val ? STATUS_CONFIG[val] : null;
            const countVal = val ? statusCounts[val] : allCount;
            return (
              <button
                key={val || 'SEMUA'}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleStatusChange(val)}
                className={`font-mono-tabular flex min-h-[44px] items-center justify-center gap-2 border-[#111111] px-3 py-2.5 text-[11px] font-bold tracking-[0.04em] uppercase transition-colors ${
                  idx > 0 ? 'border-t sm:border-t-0' : ''
                } ${
                  idx % 2 === 1 ? 'border-l' : ''
                } ${
                  idx % 3 !== 0 ? 'sm:border-l' : 'sm:border-l-0'
                } ${
                  idx > 0 ? 'lg:border-l-2' : 'lg:border-l-0'
                } ${
                  active
                    ? 'bg-[#111111] text-[#00CCFF]'
                    : 'bg-white text-[#111111] hover:bg-[#F4F4F5]'
                }`}
              >
                {cfg && (
                  <span
                    className="h-2.5 w-2.5 shrink-0 border border-[#111111]"
                    style={{ backgroundColor: cfg.dotColorHex }}
                    aria-hidden="true"
                  />
                )}
                <span>{cfg ? cfg.label : 'SEMUA'}</span>
                {countVal !== null && countVal !== undefined && (
                  <span className={active ? 'text-white' : 'text-[#52525B]'}>
                    {formatNumber(countVal)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Filter Bar inside Window */}
        <div className="border-b-2 border-[#111111] bg-white p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <label htmlFor="orders-search" className="sr-only">
                Cari kode pesanan, nama pembeli, atau Game User ID
              </label>
              <input
                id="orders-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode pesanan, nama pembeli, atau Game UID..."
                className="h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3.5 pr-10 text-sm text-[#111111] placeholder-[#52525B]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Hapus pencarian"
                  className="font-mono-tabular absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[3px] border border-[#111111] bg-[#F4F4F5] text-xs font-bold hover:bg-[#111111] hover:text-white"
                >
                  X
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
              <PoolSelect
                ariaLabel="Filter game"
                value={gameFilter}
                onChange={handleGameChange}
                className="w-full lg:w-44"
                options={[
                  { value: '', label: 'Game: Semua' },
                  ...options.games.map((g) => ({
                    value: String(g.id),
                    label: `Game: ${g.nama}${!g.aktif ? ' (Nonaktif)' : ''}`,
                  })),
                ]}
              />

              <div className="flex items-center gap-1.5">
                <PoolSelect
                  ariaLabel="Urutkan pesanan"
                  value={sortBy}
                  onChange={(val) => {
                    setSortBy(val);
                    setPage(1);
                  }}
                  className="flex-1 lg:w-44"
                  options={SORT_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: `Urutkan: ${opt.label}`,
                  }))}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
                    setPage(1);
                  }}
                  aria-label={sortOrder === 'desc' ? 'Urutan menurun, ubah ke menaik' : 'Urutan menaik, ubah ke menurun'}
                  title={sortOrder === 'desc' ? 'Menurun (DESC)' : 'Menaik (ASC)'}
                  className="tactile-btn font-mono-tabular flex h-11 w-11 shrink-0 items-center justify-center bg-[#111111] text-xs font-bold text-[#00CCFF]"
                >
                  {sortOrder === 'desc' ? 'DESC' : 'ASC'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <PoolSelect
                  ariaLabel="Jumlah pesanan per halaman"
                  value={String(limit)}
                  onChange={(val) => {
                    setLimit(Number(val));
                    setPage(1);
                  }}
                  className="flex-1 lg:w-36"
                  options={LIMIT_OPTIONS.map((size) => ({
                    value: String(size),
                    label: `${size} / halaman`,
                  }))}
                />

                {hasActiveFilters && (
                  <TactileButton variant="gold" size="md" onClick={resetAll}>
                    Reset
                  </TactileButton>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Orders Content */}
        {loading && !hasLoadedRef.current ? (
          <div className="p-5">
            <LoadingState variant="table" label="MEMUAT DAFTAR PESANAN DARI POSTGRESQL..." />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-5">
            <EmptyState
              chromeTitle="HASIL FILTER · 0 BARIS"
              title="Tidak ada pesanan cocok dengan filter"
              description={
                hasActiveFilters
                  ? 'Filter status dan kata kunci saat ini menghasilkan 0 baris dari PostgreSQL. Reset filter untuk menampilkan seluruh pesanan.'
                  : 'Belum ada pesanan masuk. Buat pesanan pertama melalui halaman Etalase Toko.'
              }
              actionLabel={hasActiveFilters ? 'Reset Semua Filter' : undefined}
              onAction={hasActiveFilters ? resetAll : undefined}
            />
          </div>
        ) : (
          <>
            {/* Desktop Black-Header Ledger Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#111111] font-mono-tabular text-[11px] font-bold tracking-[0.06em] text-white uppercase">
                    <th className="py-3 pl-5 pr-3">Kode Pesanan</th>
                    <th className="px-3 py-3">Pembeli</th>
                    <th className="px-3 py-3">Ringkasan Item</th>
                    <th className="px-3 py-3">Bayar</th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => handleSortFieldChange('status')}
                        className="focus-on-dark inline-flex items-center gap-1 uppercase text-white hover:text-[#00CCFF]"
                      >
                        <span>STATUS</span>
                        {sortBy === 'status' && (
                          <span className="text-[#00CCFF]">{sortOrder === 'desc' ? 'v' : '^'}</span>
                        )}
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortFieldChange('totalHarga')}
                        className="focus-on-dark inline-flex items-center gap-1 uppercase text-white hover:text-[#00CCFF]"
                      >
                        <span>TOTAL</span>
                        {sortBy === 'totalHarga' && (
                          <span className="text-[#00CCFF]">{sortOrder === 'desc' ? 'v' : '^'}</span>
                        )}
                      </button>
                    </th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => handleSortFieldChange('createdAt')}
                        className="focus-on-dark inline-flex items-center gap-1 uppercase text-white hover:text-[#00CCFF]"
                      >
                        <span>WAKTU</span>
                        {sortBy === 'createdAt' && (
                          <span className="text-[#00CCFF]">{sortOrder === 'desc' ? 'v' : '^'}</span>
                        )}
                      </button>
                    </th>
                    <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="hover-dim-list divide-y divide-[#E4E4E7]">
                  {orders.map((order, idx) => {
                    const primaryGame = order.games?.[0] || '';
                    const extraGames = Math.max((order.games?.length || 0) - 1, 0);
                    return (
                      <tr
                        key={order.id}
                        className={`hover-dim-item transition-colors hover:bg-[#00CCFF]/10 ${
                          idx % 2 === 1 ? 'bg-[#F4F4F5]/75' : 'bg-white'
                        }`}
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <Link
                            to={`/orders/${order.id}`}
                            className="rolling-link font-mono-tabular inline-block text-xs font-bold text-[#0369A1] hover:underline"
                          >
                            <RollingText>{order.kodePesanan}</RollingText>
                          </Link>
                        </td>

                        <td className="px-3 py-3.5">
                          <p className="font-bold text-[#111111]">{order.namaPembeli}</p>
                          <p className="font-mono-tabular text-xs text-[#52525B]">
                            {order.kontakPembeli}
                          </p>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <GameLogo name={primaryGame} size="sm" shadow={false} />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#111111]">
                                {primaryGame || 'Multi-Game'}
                                {extraGames > 0 ? ` +${extraGames} game` : ''}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-[#52525B]">
                                {order.jumlahItem} paket · {order.totalUnit} unit
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-xs font-medium text-[#3F3F46]">
                          {formatPaymentMethod(order.metodeBayar)}
                        </td>

                        <td className="px-3 py-3.5">
                          <StatusBadge status={order.status} size="sm" />
                        </td>

                        <td className="font-mono-tabular px-3 py-3.5 text-right text-sm font-bold text-[#111111]">
                          {formatRupiah(order.totalHarga)}
                        </td>

                        <td className="font-mono-tabular px-3 py-3.5 text-xs text-[#52525B]">
                          {formatCompactDateTime(order.createdAt)}
                        </td>

                        <td className="py-3.5 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-2">
                            <TactileButton variant="secondary" size="xs" to={`/orders/${order.id}`}>
                              Detail
                            </TactileButton>
                            {order.canDelete ? (
                              <TactileButton
                                variant="danger"
                                size="xs"
                                onClick={() => setDeleteTarget(order)}
                                aria-label={`Hapus pesanan ${order.kodePesanan}`}
                              >
                                Hapus
                              </TactileButton>
                            ) : (
                              <span
                                title={`Status ${order.status} terkunci untuk menjaga konsistensi stok & log`}
                                className="font-mono-tabular min-w-[60px] text-center text-xs font-medium text-[#71717A]"
                              >
                                Terkunci
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Stacked Cards (Zero Horizontal Overflow, 44px Targets) */}
            <div className="hover-dim-list divide-y-2 divide-[#111111] lg:hidden">
              {orders.map((order, idx) => {
                const primaryGame = order.games?.[0] || '';
                return (
                  <ScrollReveal key={order.id} index={idx} className="hover-dim-item">
                  <article className="space-y-3 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-mono-tabular text-xs font-bold text-[#0369A1] hover:underline"
                        >
                          {order.kodePesanan}
                        </Link>
                        <p className="mt-0.5 text-base font-bold text-[#111111]">
                          {order.namaPembeli}
                        </p>
                        <p className="font-mono-tabular text-xs text-[#52525B]">
                          {order.kontakPembeli} · {formatPaymentMethod(order.metodeBayar)}
                        </p>
                      </div>
                      <StatusBadge status={order.status} size="sm" />
                    </div>

                    <div className="flex items-center gap-2.5 rounded-[4px] border border-[#E4E4E7] bg-[#F4F4F5] p-2.5">
                      <GameLogo name={primaryGame} size="sm" shadow={false} />
                      <div className="min-w-0 text-xs">
                        <p className="truncate font-semibold text-[#111111]">
                          {(order.games || []).join(', ') || 'Voucher Game'}
                        </p>
                        <p className="font-mono-tabular text-[#52525B]">
                          {order.jumlahItem} paket ({order.totalUnit} unit) ·{' '}
                          {formatCompactDateTime(order.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <p className="font-mono-tabular text-base font-bold text-[#111111]">
                        {formatRupiah(order.totalHarga)}
                      </p>
                      <div className="flex items-center gap-2">
                        <TactileButton
                          variant="primary"
                          size="md"
                          to={`/orders/${order.id}`}
                          className="min-h-[44px]"
                        >
                          Detail
                        </TactileButton>
                        {order.canDelete && (
                          <TactileButton
                            variant="danger"
                            size="md"
                            onClick={() => setDeleteTarget(order)}
                            className="min-h-[44px]"
                          >
                            Hapus
                          </TactileButton>
                        )}
                      </div>
                    </div>
                  </article>
                  </ScrollReveal>
                );
              })}
            </div>

            {/* Integrated Pagination Footer */}
            <nav
              aria-label="Navigasi halaman pesanan"
              className="flex flex-col items-center justify-between gap-3 border-t-2 border-[#111111] bg-white px-4 py-3.5 sm:flex-row sm:px-5"
            >
              <p className="font-mono-tabular text-xs text-[#3F3F46]">
                Menampilkan {startItem}-{endItem} dari {formatNumber(meta.totalItems)} pesanan ·
                Halaman {meta.page} / {Math.max(meta.totalPages, 1)}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <TactileButton
                  variant="secondary"
                  size="sm"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </TactileButton>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    aria-current={num === meta.page ? 'page' : undefined}
                    className={`font-mono-tabular flex h-9 w-9 items-center justify-center rounded-[4px] border-2 border-[#111111] text-xs font-bold transition-colors ${
                      num === meta.page
                        ? 'bg-[#111111] text-[#00CCFF]'
                        : 'bg-white text-[#111111] hover:bg-[#F4F4F5]'
                    }`}
                  >
                    {num}
                  </button>
                ))}

                <TactileButton
                  variant="secondary"
                  size="sm"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                >
                  Berikutnya
                </TactileButton>
              </div>
            </nav>
          </>
        )}
      </PoolWindow>
      </ScrollReveal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Pesanan?"
        description={
          deleteTarget
            ? `Pesanan ${deleteTarget.kodePesanan} milik ${deleteTarget.namaPembeli} (${formatRupiah(
                deleteTarget.totalHarga
              )}) akan dihapus permanen beserta detail item dan log-nya.`
            : ''
        }
        confirmLabel="Ya, Hapus Permanen"
        tone="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
