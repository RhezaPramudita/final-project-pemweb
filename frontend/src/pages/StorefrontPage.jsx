import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Flame, Search, Sparkle, Ticket } from 'lucide-react';
import { api, getGameVisualMeta, useSessionState } from '../lib/core.js';
import { BuyerNavbar, BuyerFooter } from '../components/Shell.jsx';
import {
  HeroOrbitLogo,
  PoolWindow,
  GameLogo,
  TactileButton,
  ErrorAlert,
  LoadingState,
  EmptyState,
} from '../components/ui.jsx';

const ORBIT_POS = [
  'top-[8%] left-[7%] xl:left-[16%] -rotate-6',
  'top-[8%] right-[7%] xl:right-[16%] rotate-5',
  'bottom-[16%] left-[7%] xl:left-[12%] -rotate-5',
  'bottom-[16%] right-[7%] xl:right-[12%] rotate-6',
];
const RIBBON_ITEMS = [
  'WINTER SALE!!',
  'MADTPEDIA STORE',
  'MULTI-GAME CART',
  'TOP UP RESMI',
  'WINTER SALE!!',
  'PAKET TERMURAH',
  'TOP UP INSTAN',
];
const PROMO_PRIORITY = ['MLBB', 'VALO', 'FF', 'GI'];

function SaleRibbon({ reverse, className }) {
  return (
    <div
      aria-hidden="true"
      className={`madt-grad-brand relative z-10 -mx-8 overflow-hidden border-y-2 border-[#111111] py-2 sm:py-2.5 ${className}`}
    >
      <div
        className={`${reverse ? 'madt-marquee-reverse' : 'madt-marquee-track'} items-center gap-7`}
      >
        {[...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS].map((txt, i) => (
          <span key={i} className="inline-flex shrink-0 items-center gap-7">
            <span className="font-display text-sm tracking-[0.04em] text-[#111111] sm:text-xl">
              {txt}
            </span>
            <Sparkle className="h-4 w-4 fill-white text-[#111111]" />
          </span>
        ))}
      </div>
    </div>
  );
}

export default function StorefrontPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const refs = { promo: useRef(null), catalog: useRef(null), track: useRef(null) };

  const [options, setOptions] = useState({ games: [], paymentMethods: [] });
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('topup');
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('ALL');
  const [trackCode, setTrackCode] = useState('');
  const [tracking, setTracking] = useState(false);

  const [cart] = useSessionState('madtpedia_store_cart_v1', []);
  const [recentOrders] = useSessionState('madtpedia_recent_orders_v1', []);

  const activeGames = useMemo(() => (options.games || []).filter((g) => g.aktif), [options.games]);
  const cartUnits = useMemo(() => cart.reduce((s, i) => s + Number(i.jumlah || 0), 0), [cart]);

  const promoGames = useMemo(
    () =>
      [...activeGames]
        .sort((a, b) => {
          const ia = PROMO_PRIORITY.indexOf(String(a.kode).toUpperCase());
          const ib = PROMO_PRIORITY.indexOf(String(b.kode).toUpperCase());
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        })
        .slice(0, 4),
    [activeGames]
  );

  const genres = useMemo(
    () => ['ALL', ...new Set(activeGames.map((g) => getGameVisualMeta(g).genre))],
    [activeGames]
  );

  // [FITUR] Filter katalog berdasarkan genre & kata kunci pencarian
  const catalogGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeGames.filter((g) => {
      const v = getGameVisualMeta(g);
      if (genre !== 'ALL' && v.genre !== genre) return false;
      if (!q) return true;
      return (
        `${g.nama} ${g.kode} ${v.genre} ${v.publisher}`.toLowerCase().includes(q) ||
        products.some((p) => String(p.gameId) === String(g.id) && p.nama.toLowerCase().includes(q))
      );
    });
  }, [activeGames, genre, search, products]);

  const jumpTo = useCallback((key, tab) => {
    if (tab) setActiveTab(tab);
    refs[key]?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const openGame = useCallback(
    (g) => {
      if (g) navigate(`/topup/${g.slug || g.id}`);
    },
    [navigate]
  );

  // [FITUR] Ambil daftar game & produk aktif dari Backend (/api/options & /api/products)
  const loadData = useCallback(async (signal) => {
    setLoading(true);
    setInitError(null);
    try {
      const [o, p] = await Promise.all([
        api.getOptions(signal),
        api.getProducts({ aktif: 'true' }, signal),
      ]);
      setOptions(o.data || { games: [], paymentMethods: [] });
      setProducts(p.data || []);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setInitError(err);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const c = new AbortController();
    loadData(c.signal);
    return () => c.abort();
  }, [loadData]);

  useEffect(() => {
    if (loading || !hash) return;
    const map = {
      '#promo': ['promo', 'topup'],
      '#katalog': ['catalog', 'catalog'],
      '#lacak-pesanan': ['track', 'track'],
    };
    if (map[hash]) {
      window.setTimeout(() => jumpTo(map[hash][0], map[hash][1]), 80);
    }
  }, [loading, hash, jumpTo]);

  // [FITUR] Lacak pesanan pembeli berdasarkan kode invoice (GET /api/orders/:kode)
  const handleTrack = async (e) => {
    e.preventDefault();
    const code = trackCode.trim();
    if (!code) {
      setError('Masukkan kode pesanan (contoh: TOP-20261205-0009).');
      return;
    }
    setTracking(true);
    setError(null);
    try {
      const res = await api.getOrderDetail(code);
      navigate(`/orders/${res.data.id}?mode=buyer`);
    } catch (err) {
      setError(err);
    } finally {
      setTracking(false);
    }
  };

  const openCart = () => {
    const firstCode = String(cart[0]?.kodeGame || 'MLBB').toUpperCase();
    const target =
      activeGames.find((g) => String(g.kode).toUpperCase() === firstCode) || activeGames[0];
    if (target) {
      navigate(`/topup/${target.slug || target.id}#checkout`);
    } else {
      jumpTo('catalog', 'catalog');
    }
  };

  return (
    <div className="madt-hero-canvas flex min-h-dvh flex-col text-[#111111]">
      <BuyerNavbar
        activeTab={activeTab}
        searchQuery={search}
        onSearchChange={setSearch}
        onSearchSubmit={() => jumpTo('catalog', 'catalog')}
        searchGames={activeGames}
        searchProducts={products}
        cartCount={cartUnits}
        onJumpTopup={() => jumpTo('catalog', 'topup')}
        onJumpTrack={() => jumpTo('track', 'track')}
        onJumpCart={openCart}
      />

      {loading ? (
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12">
          <LoadingState label="MEMUAT ETALASE MADTPEDIA..." />
        </div>
      ) : initError && activeGames.length === 0 ? (
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12">
          <ErrorAlert error={initError} onRetry={() => loadData()} />
        </div>
      ) : (
        <div className="flex-1">
          {/* 1. HERO */}
          <section id="hero" className="relative overflow-hidden py-12 sm:py-16 lg:py-22">
            <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
              {activeGames.slice(0, 4).map((g, idx) => {
                const v = getGameVisualMeta(g);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => openGame(g)}
                    aria-label={`Top up ${g.nama}`}
                    style={{ boxShadow: `4px 4px 0 ${v.accent}` }}
                    className={`group absolute z-10 hidden h-[116px] w-[116px] overflow-hidden rounded-[16px] border-2 border-[#111111] bg-[#111111] transition-transform duration-200 hover:scale-105 hover:rotate-0 lg:block ${ORBIT_POS[idx]}`}
                  >
                    <img
                      src={v.cardArt}
                      alt=""
                      width={116}
                      height={116}
                      className="h-full w-full object-cover transition-opacity group-hover:opacity-15"
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#111111]/70 opacity-0 transition-opacity group-hover:opacity-100">
                      <GameLogo code={g.kode} name={g.nama} size="lg" shadow={false} />
                    </span>
                  </button>
                );
              })}

              <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
                <h1 className="text-3xl leading-[1.08] font-extrabold tracking-tight sm:text-5xl lg:text-[54px]">
                  WELCOME TO{' '}
                  <span className="font-display inline-block text-[#0369A1]">MADTPEDIA!</span>
                </h1>
                <HeroOrbitLogo />
                <button
                  type="button"
                  onClick={() => jumpTo('catalog', 'catalog')}
                  className="madt-grad-tri group mt-1 rounded-full border-2 border-[#111111] p-[5px] shadow-[4px_4px_0_#111111] transition-transform hover:-translate-y-0.5"
                >
                  <span className="inline-flex min-h-[46px] items-center gap-2.5 rounded-full bg-white px-7 py-2.5 text-sm font-extrabold sm:px-10 sm:text-[15.5px]">
                    <span>Mulai Top Up Sekarang!</span>
                    <ArrowDownRight className="h-4 w-4 text-[#0369A1]" />
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* 2. WINTER SALE */}
          {promoGames.length > 0 && (
            <section
              id="promo"
              ref={refs.promo}
              className="relative overflow-hidden py-10 sm:py-14"
            >
              <div className="relative z-10 mx-auto flex max-w-[1440px] items-center justify-center gap-3 px-4">
                <div className="madt-grad-brand inline-flex items-center gap-2.5 rounded-full border-2 border-[#111111] px-6 py-2 shadow-[4px_4px_0_#111111]">
                  <span className="font-display text-base sm:text-xl">WINTER SALE!!</span>
                  <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
              </div>

              <SaleRibbon className="mt-7 -rotate-[1.7deg] sm:mt-8" />

              <div className="relative z-10 my-6 overflow-hidden py-2 sm:my-8">
                <div className="madt-sale-marquee items-center">
                  {[0, 1].map((dup) => (
                    <div
                      key={dup}
                      aria-hidden={dup === 1 || undefined}
                      className="flex shrink-0 items-center gap-4 pr-4 sm:gap-5 sm:pr-5"
                    >
                      {promoGames.map((g) => {
                        const v = getGameVisualMeta(g);
                        return (
                          <button
                            key={`${dup}-${g.id}`}
                            type="button"
                            tabIndex={dup === 1 ? -1 : 0}
                            onClick={() => openGame(g)}
                            className="card-zoom group h-[184px] w-[300px] shrink-0 overflow-hidden rounded-[14px] border-2 border-[#111111] bg-[#111111] shadow-[4px_4px_0_#111111] sm:h-[244px] sm:w-[400px] lg:h-[282px] lg:w-[468px]"
                          >
                            <img
                              src={v.banner}
                              alt={dup === 0 ? `Winter Sale ${g.nama}` : ''}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <SaleRibbon reverse className="rotate-[1.5deg]" />
            </section>
          )}

          {/* 3. POPULER SEKARANG & KATALOG PORTRAIT */}
          <section
            id="katalog"
            ref={refs.catalog}
            className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-14 lg:px-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Flame className="h-5 w-5 fill-[#00CCFF] text-[#111111] sm:h-6 sm:w-6" />
                  <h2 className="font-display text-lg sm:text-2xl">POPULER SEKARANG!</h2>
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#3F3F46] sm:text-sm">
                  {activeGames.length} game top-up resmi tersedia. Klik game untuk mulai top-up.
                </p>
              </div>
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="font-mono-tabular min-h-[36px] rounded-[5px] border-2 border-[#111111] bg-[#F4F4F5] px-3 text-xs font-bold hover:bg-[#00CCFF]"
                >
                  Reset &quot;{search}&quot;
                </button>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-5 lg:grid-cols-4">
              {activeGames.map((g) => {
                const v = getGameVisualMeta(g);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => openGame(g)}
                    className="card-zoom group flex flex-col overflow-hidden rounded-[12px] border-2 border-[#111111] bg-white text-left shadow-[3px_3px_0_#111111] sm:rounded-[14px]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#111111]">
                      <img
                        src={v.banner}
                        alt={v.eventTitle}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute bottom-2 left-2">
                        <span className="hidden h-9 w-9 overflow-hidden rounded-[8px] border-2 border-[#111111] bg-[#111111] group-hover:hidden md:block">
                          <img src={v.cardArt} alt="" className="h-full w-full object-cover" />
                        </span>
                        <span className="block md:hidden md:group-hover:block">
                          <GameLogo code={g.kode} name={g.nama} size="md" shadow />
                        </span>
                      </div>
                    </div>
                    <div className="madt-grad-brand flex flex-1 items-center border-t-2 border-[#111111] px-3 py-2.5">
                      <span className="truncate text-xs font-extrabold sm:text-sm">
                        {v.eventTitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Genre Filter + Portrait Cards */}
            <div className="mt-10 sm:mt-12">
              <div
                role="tablist"
                className="flex flex-nowrap gap-2 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-visible"
              >
                {genres.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={genre === item}
                    onClick={() => setGenre(item)}
                    className={`min-h-[38px] shrink-0 rounded-[8px] border-2 border-[#111111] px-3.5 text-xs font-extrabold whitespace-nowrap sm:min-h-[42px] sm:px-4 ${
                      genre === item
                        ? 'madt-grad-brand shadow-[3px_3px_0_#111111]'
                        : 'bg-white text-[#3F3F46] hover:bg-[#F4F4F5]'
                    }`}
                  >
                    {item === 'ALL' ? 'Semua Game' : item}
                  </button>
                ))}
              </div>

              {catalogGames.length === 0 ? (
                <div className="mt-6">
                  <EmptyState
                    chromeTitle="0 HASIL"
                    title="Game tidak ditemukan"
                    description="Reset pencarian atau pilih tab Semua Game."
                    actionLabel="Tampilkan Semua"
                    onAction={() => {
                      setSearch('');
                      setGenre('ALL');
                    }}
                  />
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-3.5 sm:mt-6 sm:grid-cols-4 sm:gap-5">
                  {catalogGames.map((g) => {
                    const v = getGameVisualMeta(g);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => openGame(g)}
                        aria-label={`Top up ${g.nama}`}
                        className="madt-portrait-card"
                      >
                        {v.hot && (
                          <span className="font-mono-tabular absolute top-2.5 right-2.5 z-[4] rounded-[6px] bg-[#00CCFF] px-2 py-[3px] text-[10px] font-extrabold text-[#111111] uppercase">
                            HOT
                          </span>
                        )}
                        <div className="madt-portrait-art">
                          <img src={v.cardArt} alt={g.nama} />
                          <span className="madt-side-watermark" aria-hidden="true">
                            MADTPEDIA
                          </span>
                        </div>
                        <div className="madt-portrait-arc" aria-hidden="true" />
                        <div className="madt-portrait-plate">
                          <span className="text-xs font-extrabold tracking-[0.04em] text-white uppercase sm:text-[13px]">
                            {g.nama}
                          </span>
                          <span className="text-[9.5px] font-bold tracking-[0.12em] text-[#00CCFF] uppercase">
                            {v.publisher}
                          </span>
                        </div>
                        <div className="madt-hover-scrim" aria-hidden="true" />
                        <div className="madt-hover-info">
                          <GameLogo code={g.kode} name={g.nama} size="lg" shadow />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* 4. LACAK PESANAN */}
          <section
            id="lacak-pesanan"
            ref={refs.track}
            className="mx-auto max-w-[1440px] px-4 pb-12 sm:px-6 lg:px-10"
          >
            {error && (
              <div className="mb-4">
                <ErrorAlert error={error} onDismiss={() => setError(null)} />
              </div>
            )}
            <PoolWindow
              title="LACAK TIKET PESANAN"
              tone="cyan"
              showDot={false}
              bodyClassName="bg-white p-4 sm:p-6"
            >
              <form
                onSubmit={handleTrack}
                className="flex flex-col gap-3.5 lg:flex-row lg:items-center"
              >
                <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Ticket className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#52525B]" />
                    <input
                      type="text"
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      placeholder="Masukkan kode pesanan (contoh: TOP-20261205-0009)"
                      className="font-mono-tabular h-11 w-full rounded-[6px] border-2 border-[#111111] bg-[#F4F4F5] pr-3 pl-10 text-xs font-semibold focus:bg-white sm:h-12 sm:text-sm"
                    />
                  </div>
                  <TactileButton
                    type="submit"
                    variant="dark"
                    size="md"
                    disabled={tracking}
                    className="min-h-[44px] shrink-0 px-6 sm:min-h-[48px]"
                  >
                    <Search className="h-4 w-4" />
                    <span>{tracking ? 'Mencari...' : 'Lacak Tiket'}</span>
                  </TactileButton>
                </div>
                {recentOrders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#E4E4E7] pt-3 lg:border-t-0 lg:border-l-2 lg:border-[#111111] lg:pt-0 lg:pl-5">
                    <span className="font-mono-tabular text-[10px] font-bold text-[#52525B] uppercase">
                      PESANANMU:
                    </span>
                    {recentOrders.map((o) => (
                      <Link
                        key={o.id}
                        to={`/orders/${o.id}?mode=buyer`}
                        className="font-mono-tabular inline-flex min-h-[36px] items-center gap-1.5 rounded-[5px] border-2 border-[#111111] bg-[#F4F4F5] px-2.5 text-[11px] font-bold hover:bg-[#00CCFF]"
                      >
                        <span className="h-2 w-2 rounded-full bg-[#00CCFF]" />
                        <span>{o.kodePesanan}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </form>
            </PoolWindow>
          </section>
        </div>
      )}

      <BuyerFooter
        games={activeGames}
        onSelectGame={(id) => openGame(activeGames.find((g) => String(g.id) === String(id)))}
        onJumpTopup={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onJumpPromo={() => jumpTo('promo', 'topup')}
        onJumpCatalog={() => jumpTo('catalog', 'catalog')}
        onJumpTrack={() => jumpTo('track', 'track')}
      />
    </div>
  );
}
