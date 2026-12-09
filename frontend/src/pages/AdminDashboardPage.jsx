import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../lib/api.js';
import {
  STATUS_CONFIG,
  formatRupiah,
  formatNumber,
  formatTimeOnly,
} from '../lib/format.js';
import PoolWindow from '../components/PoolWindow.jsx';
import PoolSelect from '../components/PoolSelect.jsx';
import GameLogo from '../components/GameLogo.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TactileButton from '../components/TactileButton.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import LoadingState from '../components/LoadingState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { HeroTilt3D, RollingText, ScrollReveal } from '../components/InteractionPrimitives.jsx';
import { AnimatedNumber, ToyStamp } from '../components/admin/DarioDecor.jsx';

const REFRESH_INTERVAL_SEC = 10;
const STATUS_DISPLAY_ORDER = ['SELESAI', 'MENUNGGU', 'DIPROSES', 'DIBATALKAN', 'REFUND'];
const SCOREBOARD_BAR_COLORS = ['#00CCFF', '#A855F7', '#111111', '#A1A1AA', '#38BDF8'];

export default function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [gameFilter, setGameFilter] = useState(() => searchParams.get('gameId') || '');

  const [options, setOptions] = useState({ games: [], statuses: [], paymentMethods: [] });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL_SEC);
  const [restockingId, setRestockingId] = useState(null);
  const [toast, setToast] = useState(null);

  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch) next.set('search', debouncedSearch);
    if (statusFilter) next.set('status', statusFilter);
    if (gameFilter) next.set('gameId', gameFilter);
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, statusFilter, gameFilter, setSearchParams]);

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

  const fetchSummary = useCallback(
    async ({ silent = false } = {}) => {
      if (silent && hasLoadedOnceRef.current) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await api.getDashboardSummary({
          search: debouncedSearch,
          status: statusFilter,
          gameId: gameFilter,
        });
        setSummary(res.data);
        setError(null);
        hasLoadedOnceRef.current = true;
        setCountdown(REFRESH_INTERVAL_SEC);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, statusFilter, gameFilter]
  );

  useEffect(() => {
    fetchSummary({ silent: hasLoadedOnceRef.current });
  }, [fetchSummary]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const tick = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchSummary({ silent: true });
          return REFRESH_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [autoRefresh, fetchSummary]);

  useEffect(() => {
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchSummary({ silent: true });
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [fetchSummary]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleQuickRestock = async (product, addAmount = 10) => {
    setRestockingId(product.id);
    setError(null);
    try {
      const nextStock = Number(product.stok) + addAmount;
      await api.updateProduct(product.id, { stok: nextStock });
      setToast(`Stok "${product.nama}" ditambah +${addAmount} menjadi ${nextStock} unit.`);
      await fetchSummary({ silent: true });
    } catch (err) {
      setError(err);
    } finally {
      setRestockingId(null);
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setGameFilter('');
  };

  const toggleStatusFilter = (status) => {
    setStatusFilter((prev) => (prev === status ? '' : status));
  };

  const hasActiveFilters = Boolean(debouncedSearch || statusFilter || gameFilter);

  const ordersQueryLink = useMemo(() => {
    const qs = new URLSearchParams();
    if (debouncedSearch) qs.set('search', debouncedSearch);
    if (statusFilter) qs.set('status', statusFilter);
    if (gameFilter) qs.set('gameId', gameFilter);
    const str = qs.toString();
    return str ? `/admin/orders?${str}` : '/admin/orders';
  }, [debouncedSearch, statusFilter, gameFilter]);

  const totals = summary?.totals || {
    totalPesanan: 0,
    totalOmzetSelesai: 0,
    totalNominalFilter: 0,
    pesananMenunggu: 0,
    pesananDiproses: 0,
  };
  const byStatusRaw = summary?.byStatus || [];
  const byGame = summary?.byGame || [];
  const lowStockProducts = summary?.lowStockProducts || [];

  const byStatus = useMemo(() => {
    const map = new Map(byStatusRaw.map((row) => [row.status, row]));
    return STATUS_DISPLAY_ORDER.map(
      (st) => map.get(st) || { status: st, jumlahPesanan: 0, totalNominal: 0 }
    );
  }, [byStatusRaw]);

  const selesaiRow = byStatus.find((s) => s.status === 'SELESAI');
  const menungguRow = byStatus.find((s) => s.status === 'MENUNGGU');
  const diprosesRow = byStatus.find((s) => s.status === 'DIPROSES');

  const completionRate = useMemo(() => {
    if (!totals.totalPesanan) return 0;
    return Math.round(((selesaiRow?.jumlahPesanan ?? 0) / totals.totalPesanan) * 100);
  }, [selesaiRow, totals.totalPesanan]);

  const totalGameNominal = useMemo(
    () => byGame.reduce((sum, g) => sum + Number(g.totalNominal || 0), 0),
    [byGame]
  );

  const maxGameNominal = useMemo(
    () => Math.max(...byGame.map((g) => Number(g.totalNominal || 0)), 1),
    [byGame]
  );

  const topGame = byGame[0] || null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Crisp Poolsuite Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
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

      {/* API Error Alert */}
      {error && (
        <div className="mb-5">
          <ErrorAlert error={error} onDismiss={() => setError(null)} onRetry={() => fetchSummary()} />
        </div>
      )}

      {/* Initial Loading State */}
      {loading && !summary ? (
        <div className="space-y-6">
          <LoadingState label="MEMUAT RINGKASAN DASHBOARD DARI POSTGRESQL..." />
          <LoadingState variant="cards" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* ROW 1: Dark Revenue Console (Left) + Gold Low-Stock Console (Right) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left (7 cols): Poolsuite Cyan-Chrome Dark Revenue Console with 3D Cursor Tilt */}
            <ScrollReveal index={0} className="lg:col-span-7">
              <HeroTilt3D maxTilt={3.2} className="h-full">
                <PoolWindow
                  title="MONITORING · POSTGRESQL LIVE"
                  tone="cyan"
                  shadow="cyan"
                  darkBody
                  className="flex h-full flex-col"
                  bodyClassName="flex flex-1 flex-col justify-between bg-[#111111]"
                  rightSlot={
                    <>
                      <span className="font-mono-tabular hidden text-[11px] font-bold text-[#111111] sm:inline">
                        {formatTimeOnly(summary?.updatedAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAutoRefresh((prev) => !prev)}
                        aria-label={autoRefresh ? 'Jeda sinkronisasi otomatis' : 'Lanjutkan sinkronisasi otomatis'}
                        className="font-mono-tabular rounded-[3px] border-2 border-[#111111] bg-[#111111] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-[#00CCFF] uppercase transition-colors hover:bg-white hover:text-[#111111]"
                      >
                        {autoRefresh ? `JEDA (${countdown}D)` : 'LANJUT'}
                      </button>
                    </>
                  }
                >
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <h1 className="font-display text-2xl leading-none tracking-[0.03em] text-white uppercase sm:text-3xl">
                    DASHBOARD MONITORING
                  </h1>
                  <ToyStamp tone="violet" tilt={-3} onDark>
                    {formatNumber(selesaiRow?.jumlahPesanan ?? 0)} SELESAI · {completionRate}%
                  </ToyStamp>
                </div>

                <p className="font-mono-tabular mt-5 text-[11px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                  OMZET SELESAI LINTAS HALAMAN
                </p>
                <p className="font-display mt-1 text-4xl leading-none text-[#00CCFF] sm:text-5xl xl:text-[58px]">
                  <AnimatedNumber
                    value={totals.totalOmzetSelesai}
                    format={(n) => formatRupiah(n).toUpperCase()}
                  />
                </p>
                <p className="mt-3 max-w-xl text-sm text-[#D4D4D8]">
                  Agregasi langsung di database atas seluruh pesanan berstatus SELESAI pada filter aktif.
                </p>
              </div>

              {/* Fused 3-Slot Dark Telemetry Strip */}
              <div className="grid grid-cols-1 divide-y divide-[#27272A] border-t-2 border-[#27272A] bg-[#161618] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-4 sm:px-5">
                  <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                    TOTAL NILAI FILTER
                  </p>
                  <p className="font-mono-tabular mt-1.5 text-lg font-bold text-white">
                    <AnimatedNumber value={totals.totalNominalFilter} format={formatRupiah} />
                  </p>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">
                    {formatNumber(totals.totalPesanan)} pesanan aktif
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleStatusFilter('MENUNGGU')}
                  className={`focus-on-dark p-4 text-left transition-colors sm:px-5 ${
                    statusFilter === 'MENUNGGU' ? 'bg-[#29210D]' : 'hover:bg-[#1E1E22]'
                  }`}
                >
                  <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                    MENUNGGU PROSES
                  </p>
                  <p className="font-display mt-1.5 text-lg leading-tight text-[#FBBF24]">
                    {formatNumber(totals.pesananMenunggu)} PESANAN
                  </p>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">
                    {formatRupiah(menungguRow?.totalNominal ?? 0)} cek stok
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => toggleStatusFilter('DIPROSES')}
                  className={`focus-on-dark p-4 text-left transition-colors sm:px-5 ${
                    statusFilter === 'DIPROSES' ? 'bg-[#0D2230]' : 'hover:bg-[#1E1E22]'
                  }`}
                >
                  <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                    SEDANG DIPROSES
                  </p>
                  <p className="font-display mt-1.5 text-lg leading-tight text-[#38BDF8]">
                    {formatNumber(totals.pesananDiproses)} PESANAN
                  </p>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">
                    {formatRupiah(diprosesRow?.totalNominal ?? 0)} terpotong
                  </p>
                </button>
              </div>
                </PoolWindow>
              </HeroTilt3D>
            </ScrollReveal>

            {/* Right (5 cols): Poolsuite Gold-Chrome STOK MENIPIS Console */}
            <ScrollReveal index={1} className="lg:col-span-5">
            <PoolWindow
              title="STOK MENIPIS"
              tone="gold"
              className="flex h-full flex-col"
              bodyClassName="flex flex-1 flex-col bg-white"
              rightSlot={
                <span
                  className={`font-mono-tabular rounded-[3px] border-2 border-[#111111] px-2 py-0.5 text-[10px] font-bold uppercase ${
                    lowStockProducts.length > 0
                      ? 'bg-[#FB7185] text-[#111111]'
                      : 'bg-[#34D399] text-[#111111]'
                  }`}
                >
                  {lowStockProducts.length} &lt;= 5 UNIT
                </span>
              }
            >
              {lowStockProducts.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <span className="font-mono-tabular rounded-[3px] border-2 border-[#111111] bg-[#34D399] px-3 py-1 text-xs font-bold text-[#111111] shadow-[2px_2px_0_#111111]">
                    STOK AMAN
                  </span>
                  <p className="mt-3 text-base font-bold text-[#111111]">
                    Semua produk aktif memiliki stok di atas 5 unit
                  </p>
                  <div className="mt-4">
                    <TactileButton variant="secondary" size="sm" to="/admin/catalog">
                      Buka Katalog Voucher
                    </TactileButton>
                  </div>
                </div>
              ) : (
                <div className="hover-dim-list divide-y-2 divide-[#E4E4E7]">
                  {lowStockProducts.map((prod, idx) => {
                    const isCritical = prod.stok <= 2;
                    const busy = restockingId === prod.id;
                    const tiltDeg = idx % 2 === 0 ? -5 : 5;

                    return (
                      <div
                        key={prod.id}
                        className="hover-dim-item group flex items-center justify-between gap-2 px-3 py-3 transition-colors hover:bg-[#FAFAFA] sm:gap-3 sm:px-4 sm:py-3.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                          <GameLogo
                            code={prod.game?.kode}
                            name={prod.game?.nama}
                            size="md"
                            tilt={tiltDeg}
                            interactive
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#111111]">{prod.nama}</p>
                            <p className="font-mono-tabular whitespace-nowrap text-[11px] text-[#52525B] sm:text-xs">
                              {prod.game?.kode || 'GAME'} · {formatRupiah(prod.harga)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                          <span
                            className={`font-mono-tabular rounded-[3px] border-2 border-[#111111] px-1.5 py-1 text-[10px] font-bold text-[#111111] uppercase sm:px-2 sm:text-[11px] ${
                              isCritical ? 'bg-[#FB7185]' : 'bg-[#FBBF24]'
                            }`}
                          >
                            SISA {prod.stok}
                          </span>
                          <TactileButton
                            variant={isCritical ? 'primary' : 'secondary'}
                            size="xs"
                            disabled={busy}
                            onClick={() => handleQuickRestock(prod, 10)}
                            className="min-h-[38px] px-2 font-mono-tabular uppercase sm:px-2.5"
                          >
                            {busy ? '...' : '+10 STOK'}
                          </TactileButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </PoolWindow>
            </ScrollReveal>
          </div>

          {/* ROW 2: Hardware Filter Dock */}
          <ScrollReveal index={2}>
          <section
            aria-label="Filter dashboard monitoring"
            className="pool-window bg-white p-3.5 sm:p-4"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <label htmlFor="dash-search" className="sr-only">
                  Cari kode pesanan, nama pembeli, atau Game User ID
                </label>
                <input
                  id="dash-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari kode pesanan, nama pembeli, atau Game UID..."
                  className="h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3.5 pr-10 text-sm text-[#111111] placeholder-[#52525B] focus:bg-[#FAFAFA]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    aria-label="Hapus kata kunci pencarian"
                    className="font-mono-tabular absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[3px] border border-[#111111] bg-[#F4F4F5] text-xs font-bold text-[#111111] hover:bg-[#111111] hover:text-white"
                  >
                    X
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
                <div className="flex items-center">
                  <PoolSelect
                    id="dash-status"
                    ariaLabel="Filter status pesanan"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    className="w-full lg:w-48"
                    options={[
                      { value: '', label: 'Status: Semua Status' },
                      ...options.statuses.map((st) => ({
                        value: st.value,
                        label: `Status: ${st.label}`,
                      })),
                    ]}
                  />
                </div>

                <div className="flex items-center">
                  <PoolSelect
                    id="dash-game"
                    ariaLabel="Filter game"
                    value={gameFilter}
                    onChange={setGameFilter}
                    className="w-full lg:w-48"
                    options={[
                      { value: '', label: 'Game: Semua Game' },
                      ...options.games.map((g) => ({
                        value: String(g.id),
                        label: `Game: ${g.nama}${!g.aktif ? ' (Nonaktif)' : ''}`,
                      })),
                    ]}
                  />
                </div>

                <div className="flex items-center gap-2.5 sm:col-span-2 lg:col-span-1">
                  {hasActiveFilters && (
                    <TactileButton variant="gold" size="md" onClick={resetFilters}>
                      Reset
                    </TactileButton>
                  )}

                  <TactileButton
                    variant="secondary"
                    size="md"
                    disabled={refreshing}
                    onClick={() => fetchSummary({ silent: true })}
                    className="flex-1 lg:flex-none"
                  >
                    {refreshing ? 'Menyinkron...' : 'Muat Ulang'}
                  </TactileButton>

                  <TactileButton
                    variant="dark"
                    size="md"
                    to={ordersQueryLink}
                    className="rolling-link flex-1 lg:flex-none"
                  >
                    <RollingText>Buka Daftar Pesanan</RollingText>
                  </TactileButton>
                </div>
              </div>
            </div>
          </section>
          </ScrollReveal>

          {/* ROW 3: STATUS PESANAN (Left 5 cols) + SCOREBOARD VOLUME PER GAME (Right 7 cols) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left (5 cols): STATUS PESANAN */}
            <ScrollReveal index={0} className="lg:col-span-5">
            <PoolWindow
              title={`STATUS PESANAN · ${formatNumber(totals.totalPesanan)} TOTAL`}
              tone="white"
              className="flex h-full flex-col"
              bodyClassName="flex flex-1 flex-col p-5"
            >
              <h2 className="font-display text-2xl leading-none text-[#111111] uppercase">
                STATUS PESANAN
              </h2>
              <p className="mt-1.5 text-xs text-[#52525B]">
                Ke mana alur {formatNumber(totals.totalPesanan)} pesanan pada filter aktif (
                {formatRupiah(totals.totalNominalFilter)})?
              </p>

              {/* Crisp 22px Segmented Bar */}
              <div
                className="mt-4 flex h-[22px] w-full overflow-hidden rounded-[3px] border-2 border-[#111111] bg-[#F4F4F5]"
                aria-label="Proporsi visual 5 status pesanan"
              >
                {byStatus.map((row) => {
                  const pct =
                    totals.totalPesanan > 0
                      ? (row.jumlahPesanan / totals.totalPesanan) * 100
                      : 0;
                  if (pct <= 0) return null;
                  const cfg = STATUS_CONFIG[row.status];
                  return (
                    <button
                      key={row.status}
                      type="button"
                      onClick={() => toggleStatusFilter(row.status)}
                      title={`${cfg?.titleCase}: ${row.jumlahPesanan} pesanan (${Math.round(pct)}%)`}
                      aria-label={`Filter status ${cfg?.titleCase}: ${row.jumlahPesanan} pesanan`}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: cfg?.barColor || '#00CCFF',
                      }}
                      className="h-full border-r-2 border-[#111111] last:border-r-0 transition-opacity hover:opacity-80"
                    />
                  );
                })}
              </div>

              {/* 5 Clickable Status Rows */}
              <div className="hover-dim-list mt-4 divide-y divide-[#E4E4E7]">
                {byStatus.map((row) => {
                  const pct =
                    totals.totalPesanan > 0
                      ? Math.round((row.jumlahPesanan / totals.totalPesanan) * 100)
                      : 0;
                  const isSelected = statusFilter === row.status;

                  return (
                    <button
                      key={row.status}
                      type="button"
                      onClick={() => toggleStatusFilter(row.status)}
                      className={`hover-dim-item flex min-h-[48px] w-full items-center justify-between gap-2 px-2 py-2.5 text-left transition-colors ${
                        isSelected ? 'bg-[#00CCFF]/18' : 'hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <div className="min-w-[112px] shrink-0">
                        <StatusBadge status={row.status} size="sm" />
                      </div>
                      <span className="font-mono-tabular text-xs text-[#3F3F46]">
                        {formatNumber(row.jumlahPesanan)} pesanan
                      </span>
                      <span className="font-mono-tabular w-10 text-right text-xs font-bold text-[#111111]">
                        {pct}%
                      </span>
                      <span className="font-mono-tabular min-w-[96px] text-right text-xs font-bold text-[#111111]">
                        {formatRupiah(row.totalNominal)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </PoolWindow>
            </ScrollReveal>

            {/* Right (7 cols): SCOREBOARD VOLUME PER GAME */}
            <ScrollReveal index={1} className="lg:col-span-7">
            <PoolWindow
              title="SCOREBOARD · VOLUME PER GAME"
              tone="violet"
              className="flex h-full flex-col"
              bodyClassName="flex flex-1 flex-col p-5"
              rightSlot={
                topGame ? (
                  <span className="font-mono-tabular hidden rounded-[3px] bg-[#111111] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-[#00CCFF] uppercase sm:inline-block">
                    RANK 1 · {topGame.namaGame}
                  </span>
                ) : null
              }
            >
              <h2 className="font-display text-2xl leading-none text-[#111111] uppercase">
                VOLUME PER GAME
              </h2>
              <p className="mt-1.5 text-xs text-[#52525B]">
                Game mana penyumbang subtotal item tertinggi di seluruh filter? Klik baris untuk memfilter game.
              </p>

              {byGame.length === 0 ? (
                <div className="mt-5">
                  <EmptyState
                    compact
                    chromeTitle="SCOREBOARD · 0 ITEM"
                    title="Belum ada rincian per game"
                    description="Tidak ada item pesanan yang cocok dengan kombinasi filter saat ini."
                    actionLabel={hasActiveFilters ? 'Reset Semua Filter' : undefined}
                    onAction={hasActiveFilters ? resetFilters : undefined}
                  />
                </div>
              ) : (
                <div className="hover-dim-list mt-5 space-y-4">
                  {byGame.map((gameRow, idx) => {
                    const sharePct =
                      totalGameNominal > 0
                        ? Math.round((Number(gameRow.totalNominal) / totalGameNominal) * 100)
                        : 0;
                    const barWidth = Math.max(
                      Math.round((Number(gameRow.totalNominal) / maxGameNominal) * 100),
                      6
                    );
                    const isFilteredGame = String(gameFilter) === String(gameRow.gameId);
                    const barColor = SCOREBOARD_BAR_COLORS[idx % SCOREBOARD_BAR_COLORS.length];

                    return (
                      <button
                        key={gameRow.gameId}
                        type="button"
                        onClick={() =>
                          setGameFilter((prev) =>
                            String(prev) === String(gameRow.gameId) ? '' : String(gameRow.gameId)
                          )
                        }
                        className={`hover-dim-item group block w-full rounded-[5px] p-2 text-left transition-colors ${
                          isFilteredGame
                            ? 'bg-[#00CCFF]/15 ring-2 ring-[#111111]'
                            : 'hover:bg-[#F4F4F5]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="font-mono-tabular w-6 shrink-0 text-xs font-bold text-[#52525B]">
                              0{idx + 1}
                            </span>
                            <GameLogo
                              name={gameRow.namaGame}
                              size="sm"
                              shadow={false}
                              interactive
                            />
                            <span className="truncate text-sm font-bold text-[#111111]">
                              {gameRow.namaGame}
                            </span>
                            <span className="font-mono-tabular hidden text-xs text-[#52525B] sm:inline">
                              {formatNumber(gameRow.jumlahPesanan)} pesanan ·{' '}
                              {formatNumber(gameRow.totalUnit)} unit
                            </span>
                          </div>

                          <div className="flex shrink-0 items-baseline gap-2">
                            <span className="font-mono-tabular text-sm font-bold text-[#111111]">
                              {formatRupiah(gameRow.totalNominal)}
                            </span>
                            <span className="font-mono-tabular text-xs text-[#52525B]">
                              ({sharePct}%)
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 h-3 w-full overflow-hidden rounded-[2px] border-2 border-[#111111] bg-[#F4F4F5]">
                          <div
                            className="h-full transition-[width] duration-300 ease-out"
                            style={{
                              width: `${barWidth}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </PoolWindow>
            </ScrollReveal>
          </div>
        </div>
      )}
    </div>
  );
}
