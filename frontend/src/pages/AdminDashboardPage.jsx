import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, STATUS_CONFIG, formatRupiah, formatNumber } from '../lib/core.js';
import {
  PoolWindow,
  PoolSelect,
  GameLogo,
  StatusBadge,
  TactileButton,
  ErrorAlert,
  LoadingState,
  EmptyState,
  HeroTilt3D,
  RollingText,
  ScrollReveal,
} from '../components/ui.jsx';
import { AnimatedNumber, ToyStamp } from '../components/admin/DarioDecor.jsx';

const REFRESH_INTERVAL_SEC = 10;
const STATUS_DISPLAY_ORDER = ['SELESAI', 'MENUNGGU', 'DIBATALKAN'];
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Status: Semua' },
  { value: 'MENUNGGU', label: 'Status: Menunggu Pembayaran' },
  { value: 'SELESAI', label: 'Status: Selesai' },
  { value: 'DIBATALKAN', label: 'Status: Dibatalkan' },
];
const SCOREBOARD_BAR_COLORS = ['#00CCFF', '#0369A1', '#38BDF8', '#7DD3FC'];

export default function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(() => {
    const raw = searchParams.get('status') || '';
    return STATUS_DISPLAY_ORDER.includes(raw) ? raw : '';
  });
  const [gameFilter, setGameFilter] = useState(() => searchParams.get('gameId') || '');

  const [options, setOptions] = useState({ games: [], statuses: [], paymentMethods: [] });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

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
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchSummary({ silent: true });
      }
    }, REFRESH_INTERVAL_SEC * 1000);
    return () => window.clearInterval(timer);
  }, [fetchSummary]);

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
  };
  const byStatusRaw = summary?.byStatus || [];
  const byGame = summary?.byGame || [];

  // Map strictly to 3 statuses: SELESAI, MENUNGGU (Menunggu Pembayaran), DIBATALKAN
  const byStatus = useMemo(() => {
    const buckets = {
      SELESAI: { status: 'SELESAI', jumlahPesanan: 0, totalNominal: 0 },
      MENUNGGU: { status: 'MENUNGGU', jumlahPesanan: 0, totalNominal: 0 },
      DIBATALKAN: { status: 'DIBATALKAN', jumlahPesanan: 0, totalNominal: 0 },
    };
    for (const row of byStatusRaw) {
      const targetKey =
        row.status === 'SELESAI'
          ? 'SELESAI'
          : row.status === 'DIBATALKAN' || row.status === 'REFUND'
            ? 'DIBATALKAN'
            : 'MENUNGGU';
      buckets[targetKey].jumlahPesanan += Number(row.jumlahPesanan || 0);
      buckets[targetKey].totalNominal += Number(row.totalNominal || 0);
    }
    return STATUS_DISPLAY_ORDER.map((st) => buckets[st]);
  }, [byStatusRaw]);

  const selesaiRow = byStatus.find((s) => s.status === 'SELESAI');
  const menungguRow = byStatus.find((s) => s.status === 'MENUNGGU');
  const dibatalkanRow = byStatus.find((s) => s.status === 'DIBATALKAN');

  const totalDisplayedOrders = useMemo(
    () => byStatus.reduce((sum, r) => sum + r.jumlahPesanan, 0),
    [byStatus]
  );

  const completionRate = useMemo(() => {
    if (!totalDisplayedOrders) return 0;
    return Math.round(((selesaiRow?.jumlahPesanan ?? 0) / totalDisplayedOrders) * 100);
  }, [selesaiRow, totalDisplayedOrders]);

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
      {error && (
        <div className="mb-5">
          <ErrorAlert
            error={error}
            onDismiss={() => setError(null)}
            onRetry={() => fetchSummary()}
          />
        </div>
      )}

      {loading && !summary ? (
        <div className="space-y-6">
          <LoadingState label="MEMUAT DASHBOARD..." />
          <LoadingState variant="cards" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* ROW 1: Full-Width Blue-Gradient Monitoring Console (Zero Stock Card, 3 Statuses Only) */}
          <ScrollReveal index={0}>
            <HeroTilt3D maxTilt={2.2}>
              <PoolWindow
                title="DASHBOARD MONITORING"
                tone="gradient"
                shadow="cyan"
                darkBody
                showDot={false}
                bodyClassName="bg-[#111111]"
                rightSlot={
                  <span className="font-mono-tabular text-[11px] font-bold text-[#111111] uppercase">
                    {formatNumber(totalDisplayedOrders)} PESANAN
                  </span>
                }
              >
                <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-end sm:p-7">
                  <div>
                    <h1 className="font-display text-2xl leading-none tracking-[0.03em] text-white uppercase sm:text-3xl">
                      DASHBOARD MONITORING
                    </h1>
                    <p className="font-mono-tabular mt-4 text-[11px] font-bold tracking-[0.08em] text-[#7DD3FC] uppercase">
                      TOTAL OMZET SELESAI
                    </p>
                    <p className="font-display mt-1 text-4xl leading-none text-[#00CCFF] sm:text-5xl xl:text-[56px]">
                      <AnimatedNumber
                        value={totals.totalOmzetSelesai}
                        format={(n) => formatRupiah(n).toUpperCase()}
                      />
                    </p>
                  </div>

                  <ToyStamp tone="cyan" tilt={-2} onDark>
                    {formatNumber(selesaiRow?.jumlahPesanan ?? 0)} SELESAI · {completionRate}%
                  </ToyStamp>
                </div>

                {/* 3-Status Clickable Strip: Menunggu Pembayaran · Selesai · Dibatalkan */}
                <div className="grid grid-cols-1 divide-y divide-[#27272A] border-t-2 border-[#27272A] bg-[#161618] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <button
                    type="button"
                    onClick={() => toggleStatusFilter('MENUNGGU')}
                    className={`focus-on-dark p-4 text-left transition-colors sm:px-6 ${
                      statusFilter === 'MENUNGGU' ? 'bg-[#0369A1]/35' : 'hover:bg-[#1E1E22]'
                    }`}
                  >
                    <p className="font-mono-tabular text-[10.5px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                      MENUNGGU PEMBAYARAN
                    </p>
                    <p className="font-display mt-1.5 text-xl leading-tight text-[#7DD3FC]">
                      {formatNumber(menungguRow?.jumlahPesanan ?? 0)} PESANAN
                    </p>
                    <p className="font-mono-tabular mt-1 text-xs font-semibold text-[#D4D4D8]">
                      {formatRupiah(menungguRow?.totalNominal ?? 0)}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleStatusFilter('SELESAI')}
                    className={`focus-on-dark p-4 text-left transition-colors sm:px-6 ${
                      statusFilter === 'SELESAI' ? 'bg-[#0369A1]/35' : 'hover:bg-[#1E1E22]'
                    }`}
                  >
                    <p className="font-mono-tabular text-[10.5px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                      SELESAI
                    </p>
                    <p className="font-display mt-1.5 text-xl leading-tight text-[#00CCFF]">
                      {formatNumber(selesaiRow?.jumlahPesanan ?? 0)} PESANAN
                    </p>
                    <p className="font-mono-tabular mt-1 text-xs font-semibold text-[#D4D4D8]">
                      {formatRupiah(selesaiRow?.totalNominal ?? 0)}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleStatusFilter('DIBATALKAN')}
                    className={`focus-on-dark p-4 text-left transition-colors sm:px-6 ${
                      statusFilter === 'DIBATALKAN' ? 'bg-[#0369A1]/35' : 'hover:bg-[#1E1E22]'
                    }`}
                  >
                    <p className="font-mono-tabular text-[10.5px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                      DIBATALKAN
                    </p>
                    <p className="font-display mt-1.5 text-xl leading-tight text-[#38BDF8]">
                      {formatNumber(dibatalkanRow?.jumlahPesanan ?? 0)} PESANAN
                    </p>
                    <p className="font-mono-tabular mt-1 text-xs font-semibold text-[#D4D4D8]">
                      {formatRupiah(dibatalkanRow?.totalNominal ?? 0)}
                    </p>
                  </button>
                </div>
              </PoolWindow>
            </HeroTilt3D>
          </ScrollReveal>

          {/* ROW 2: Compact Filter Bar */}
          <ScrollReveal index={1}>
            <section
              aria-label="Filter dashboard"
              className="pool-window bg-white p-3.5 sm:p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <label htmlFor="dash-search" className="sr-only">
                    Cari pesanan
                  </label>
                  <input
                    id="dash-search"
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari kode pesanan, pembeli, atau ID game..."
                    className="h-11 w-full rounded-[4px] border-2 border-[#111111] bg-[#F7FAFF] px-3.5 pr-10 text-sm text-[#111111] placeholder-[#52525B] focus:bg-white"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput('')}
                      aria-label="Hapus pencarian"
                      className="font-mono-tabular absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[3px] border border-[#111111] bg-[#F4F4F5] text-xs font-bold text-[#111111] hover:bg-[#111111] hover:text-white"
                    >
                      X
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
                  <PoolSelect
                    id="dash-status"
                    ariaLabel="Filter status pesanan"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    className="w-full lg:w-56"
                    options={STATUS_FILTER_OPTIONS}
                  />

                  <PoolSelect
                    id="dash-game"
                    ariaLabel="Filter game"
                    value={gameFilter}
                    onChange={setGameFilter}
                    className="w-full lg:w-48"
                    options={[
                      { value: '', label: 'Game: Semua' },
                      ...options.games.map((g) => ({
                        value: String(g.id),
                        label: `Game: ${g.nama}`,
                      })),
                    ]}
                  />

                  <div className="flex items-center gap-2.5 sm:col-span-2 lg:col-span-1">
                    {hasActiveFilters && (
                      <TactileButton variant="secondary" size="md" onClick={resetFilters}>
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
                      {refreshing ? 'Memuat...' : 'Muat Ulang'}
                    </TactileButton>

                    <TactileButton
                      variant="primary"
                      size="md"
                      to={ordersQueryLink}
                      className="rolling-link flex-1 lg:flex-none"
                    >
                      <RollingText>Daftar Pesanan</RollingText>
                    </TactileButton>
                  </div>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* ROW 3: STATUS PESANAN (3 statuses) + VOLUME PER GAME (Blue Scoreboard) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <ScrollReveal index={0} className="lg:col-span-5">
              <PoolWindow
                title={`STATUS PESANAN · ${formatNumber(totalDisplayedOrders)}`}
                tone="blue"
                showDot={false}
                className="flex h-full flex-col"
                bodyClassName="flex flex-1 flex-col bg-white p-5"
              >
                <h2 className="font-display text-2xl leading-none text-[#111111] uppercase">
                  STATUS PESANAN
                </h2>

                <div
                  className="mt-4 flex h-[22px] w-full overflow-hidden rounded-[3px] border-2 border-[#111111] bg-[#F4F4F5]"
                  aria-label="Proporsi status pesanan"
                >
                  {byStatus.map((row) => {
                    const pct =
                      totalDisplayedOrders > 0
                        ? (row.jumlahPesanan / totalDisplayedOrders) * 100
                        : 0;
                    if (pct <= 0) return null;
                    const cfg = STATUS_CONFIG[row.status];
                    return (
                      <button
                        key={row.status}
                        type="button"
                        onClick={() => toggleStatusFilter(row.status)}
                        title={`${cfg?.titleCase}: ${row.jumlahPesanan} (${Math.round(pct)}%)`}
                        aria-label={`Filter ${cfg?.titleCase}: ${row.jumlahPesanan} pesanan`}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: cfg?.barColor || '#00CCFF',
                        }}
                        className="h-full border-r-2 border-[#111111] transition-opacity last:border-r-0 hover:opacity-80"
                      />
                    );
                  })}
                </div>

                <div className="hover-dim-list mt-4 divide-y divide-[#E4E4E7]">
                  {byStatus.map((row) => {
                    const pct =
                      totalDisplayedOrders > 0
                        ? Math.round((row.jumlahPesanan / totalDisplayedOrders) * 100)
                        : 0;
                    const isSelected = statusFilter === row.status;

                    return (
                      <button
                        key={row.status}
                        type="button"
                        onClick={() => toggleStatusFilter(row.status)}
                        className={`hover-dim-item flex min-h-[52px] w-full items-center justify-between gap-2 px-2 py-2.5 text-left transition-colors ${
                          isSelected ? 'bg-[#00CCFF]/20' : 'hover:bg-[#F7FAFF]'
                        }`}
                      >
                        <StatusBadge status={row.status} size="sm" />
                        <span className="font-mono-tabular text-xs font-semibold text-[#3F3F46]">
                          {formatNumber(row.jumlahPesanan)}
                        </span>
                        <span className="font-mono-tabular w-10 text-right text-xs font-bold text-[#0369A1]">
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

            <ScrollReveal index={1} className="lg:col-span-7">
              <PoolWindow
                title="VOLUME PER GAME"
                tone="gradient"
                showDot={false}
                className="flex h-full flex-col"
                bodyClassName="flex flex-1 flex-col bg-white p-5"
                rightSlot={
                  topGame ? (
                    <span className="font-mono-tabular hidden rounded-[3px] bg-[#111111] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-[#00CCFF] uppercase sm:inline-block">
                      TOP · {topGame.namaGame}
                    </span>
                  ) : null
                }
              >
                <h2 className="font-display text-2xl leading-none text-[#111111] uppercase">
                  VOLUME PER GAME
                </h2>

                {byGame.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState
                      compact
                      chromeTitle="0 DATA"
                      title="Belum ada data transaksi"
                      actionLabel={hasActiveFilters ? 'Reset Filter' : undefined}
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
                          className={`hover-dim-item group block w-full rounded-[6px] p-2 text-left transition-colors ${
                            isFilteredGame
                              ? 'bg-[#F0FBFF] ring-2 ring-[#0369A1]'
                              : 'hover:bg-[#F7FAFF]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="font-mono-tabular w-6 shrink-0 text-xs font-bold text-[#0369A1]">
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
                                {formatNumber(gameRow.jumlahPesanan)} pesanan
                              </span>
                            </div>

                            <div className="flex shrink-0 items-baseline gap-2">
                              <span className="font-mono-tabular text-sm font-bold text-[#111111]">
                                {formatRupiah(gameRow.totalNominal)}
                              </span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#0369A1]">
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
