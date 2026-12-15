import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileSearch,
  Menu,
  MessageCircle,
  Radio,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  MERCHANT_QRIS_INFO,
  api,
  downloadStaticQrisPoster,
  formatRupiah,
  getGameVisualMeta,
  useDismiss,
  useFeedback,
} from '../lib/core.js';
import { GameLogo, RollingText, ScrollProgressBar } from './ui.jsx';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/orders', label: 'Pesanan', end: false },
  { to: '/admin/catalog', label: 'Katalog', end: false },
];

// [FITUR] Pencarian instan game & paket top-up (filter lokal di memori)
function SearchBox({
  inputId,
  value,
  onChange,
  games,
  products,
  onPickGame,
  onPickProduct,
  onEnterFallback,
}) {
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  useDismiss(wrapRef, open, () => setOpen(false));
  const q = (value || '').trim().toLowerCase();

  const suggestions = useMemo(() => {
    const gList = (games || []).filter((g) => g.aktif !== false);
    const pList = (products || []).filter((p) => p.aktif !== false);
    const toGame = (g) => {
      const m = getGameVisualMeta(g);
      return {
        kind: 'game',
        id: `g-${g.id}`,
        game: g,
        title: g.nama,
        sub: `${m.genre} · ${m.publisher}`,
      };
    };
    if (!q) return gList.slice(0, 4).map(toGame);
    const gHits = gList
      .filter((g) =>
        `${g.nama} ${g.kode} ${getGameVisualMeta(g).publisher}`.toLowerCase().includes(q)
      )
      .map(toGame);
    const pHits = pList
      .filter((p) => `${p.nama} ${p.game?.nama || ''}`.toLowerCase().includes(q))
      .slice(0, 6)
      .map((p) => ({
        kind: 'product',
        id: `p-${p.id}`,
        game: gList.find((g) => String(g.id) === String(p.gameId)) || p.game,
        product: p,
        title: p.nama,
        sub: p.game?.nama || 'Game',
        price: formatRupiah(p.harga),
      }));
    return [...gHits, ...pHits].slice(0, 8);
  }, [games, products, q]);

  const pick = (item) => {
    setOpen(false);
    if (item.kind === 'game') onPickGame?.(item.game);
    else onPickProduct?.(item.game, item.product);
  };

  const handleKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (suggestions[0]) {
      pick(suggestions[0]);
    } else {
      setOpen(false);
      onEnterFallback?.();
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full">
      <div className="flex h-11 items-center gap-2.5 rounded-[6px] border border-[#3F3F46] bg-[#1A1A1D] px-3.5 focus-within:border-[#00CCFF]">
        <Search className="h-4 w-4 shrink-0 text-[#00CCFF]" />
        <input
          id={inputId}
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange?.(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Cari game atau paket top-up..."
          className="w-full bg-transparent text-xs font-medium text-white placeholder-[#A1A1AA] focus:outline-none sm:text-[13px]"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange?.('')}
            aria-label="Hapus"
            className="text-[#A1A1AA] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {open && (
        <div className="absolute inset-x-0 z-50 mt-2 overflow-hidden rounded-[8px] border-2 border-[#111111] bg-white text-[#111111] shadow-[5px_5px_0_#00CCFF]">
          <div className="flex justify-between border-b-2 border-[#111111] bg-[#00CCFF] px-3.5 py-1.5 font-mono-tabular text-[10px] font-extrabold uppercase">
            <span>{q ? `HASIL "${value.trim()}"` : 'GAME POPULER'}</span>
            <span>{suggestions.length} ITEM</span>
          </div>
          {suggestions.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs font-bold text-[#52525B]">
              Tidak ditemukan hasil
            </p>
          ) : (
            <ul className="max-h-[300px] divide-y divide-[#E4E4E7] overflow-y-auto p-1.5">
              {suggestions.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => pick(item)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-left hover:bg-[#F0FBFF]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <GameLogo
                        code={item.game?.kode}
                        name={item.game?.nama}
                        size="sm"
                        shadow={false}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">{item.title}</p>
                        <p className="font-mono-tabular truncate text-[10.5px] text-[#52525B]">
                          {item.sub}
                        </p>
                      </div>
                    </div>
                    {item.kind === 'game' ? (
                      <span className="font-mono-tabular inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[#111111] px-2 py-0.5 text-[10px] font-bold text-[#00CCFF]">
                        TOP UP <ArrowUpRight className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="font-mono-tabular shrink-0 text-xs font-extrabold text-[#0369A1]">
                        {item.price}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function NavAction({ to, onClick, active, mobile, icon: Icon, label }) {
  const cls = mobile
    ? `flex min-h-[42px] items-center gap-2.5 rounded-[8px] px-3 text-left text-xs font-bold ${active ? 'bg-[#00CCFF] text-[#111111]' : 'bg-[#1A1A1D] text-white'}`
    : `focus-on-dark relative flex h-full items-center gap-2 text-[13.5px] ${active ? 'font-bold text-[#00CCFF]' : 'font-medium text-[#E4E4E7] hover:text-[#00CCFF]'}`;
  const inner = (
    <>
      <Icon
        className={`h-4 w-4 shrink-0 ${!mobile && (active ? 'text-[#00CCFF]' : 'text-[#A1A1AA]')}`}
      />
      <span>{label}</span>
      {!mobile && active && <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#00CCFF]" />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  ) : (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  );
}

// [FITUR] Navbar Pembeli (responsif desktop/HP) + Dropdown Detail Keranjang real-time
const CART_KEY = 'madtpedia_store_cart_v1';
const readCart = () => {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export function BuyerNavbar({
  activeTab = 'topup',
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  searchGames,
  searchProducts,
  cartCount,
  onJumpTopup,
  onJumpTrack,
  onJumpCart,
}) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState(readCart);
  const [localSearch, setLocalSearch] = useState('');
  const [fallback, setFallback] = useState({ games: [], products: [] });
  const cartRef = useRef(null);
  useDismiss(cartRef, cartOpen, () => setCartOpen(false));

  const query = onSearchChange ? searchQuery : localSearch;
  const setQuery = onSearchChange || setLocalSearch;

  useEffect(() => {
    const sync = (e) => {
      if (!e?.detail?.key || e.detail.key === CART_KEY) {
        setCartItems(readCart());
      }
    };
    window.addEventListener('madtpedia-session-sync', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('madtpedia-session-sync', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (Array.isArray(searchGames) && Array.isArray(searchProducts)) return undefined;
    const c = new AbortController();
    Promise.all([
      api.getOptions(c.signal).catch(() => null),
      api.getProducts({ aktif: 'true' }, c.signal).catch(() => null),
    ]).then(([o, p]) => {
      setFallback({
        games: o?.data?.games || [],
        products: p?.data || [],
      });
    });
    return () => c.abort();
  }, [searchGames, searchProducts]);

  const games = Array.isArray(searchGames) ? searchGames : fallback.games;
  const products = Array.isArray(searchProducts) ? searchProducts : fallback.products;
  const liveUnits = useMemo(
    () => cartItems.reduce((s, i) => s + Number(i.jumlah || 0), 0),
    [cartItems]
  );
  const liveTotal = useMemo(
    () => cartItems.reduce((s, i) => s + Number(i.harga || 0) * Number(i.jumlah || 0), 0),
    [cartItems]
  );
  const badgeCount = typeof cartCount === 'number' ? cartCount : liveUnits;

  const closeMenus = () => {
    setMobileOpen(false);
    setMobileSearchOpen(false);
    setCartOpen(false);
  };

  const goCheckout = () => {
    closeMenus();
    if (onJumpCart) return onJumpCart();
    const target =
      games.find(
        (g) => String(g.kode).toUpperCase() === String(cartItems[0]?.kodeGame || '').toUpperCase()
      ) || games[0];
    navigate(target ? `/topup/${target.slug || target.id}#checkout` : '/#katalog');
  };

  const pickGame = (g) => {
    closeMenus();
    setQuery('');
    navigate(`/topup/${g.slug || g.id}`);
  };

  const pickProd = (g, p) => {
    closeMenus();
    setQuery('');
    navigate(`/topup/${g.slug || g.id}?q=${encodeURIComponent(p.nama)}`);
  };
  const toggleCart = () => {
    setCartItems(readCart());
    setCartOpen((v) => !v);
  };

  const toggleMobileSearch = () => {
    setMobileSearchOpen((v) => !v);
    setMobileOpen(false);
  };

  const toggleMobileMenu = () => {
    setMobileOpen((v) => !v);
    setMobileSearchOpen(false);
  };

  const isTopup = activeTab === 'topup' || activeTab === 'catalog';
  const isTrack = activeTab === 'track';

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#111111] bg-[#111111] text-white">
      <div className="mx-auto flex h-[62px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:h-[74px] sm:gap-5 sm:px-6 lg:px-10">
        <Link to="/" onClick={closeMenus} className="flex shrink-0 items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border-2 border-[#00CCFF] bg-[#1A1A1D] p-1.5 shadow-[2px_2px_0_#00CCFF] sm:h-11 sm:w-11">
            <img
              src="/logos/madtpedia-logo.png"
              alt="MADTPEDIA"
              width={28}
              height={40}
              className="h-full w-full object-contain"
            />
          </span>
          <div className="hidden flex-col md:flex">
            <span className="font-display text-xl leading-none tracking-[0.06em]">MADTPEDIA</span>
            <span className="font-mono-tabular mt-1 inline-flex w-fit rounded-[3px] bg-[#00CCFF] px-1.5 py-[1px] text-[9px] font-extrabold text-[#111111] uppercase">
              TOP UP STORE
            </span>
          </div>
        </Link>

        <div className="hidden flex-1 md:block">
          <SearchBox
            inputId="buyer-nav-search"
            value={query}
            onChange={setQuery}
            games={games}
            products={products}
            onPickGame={pickGame}
            onPickProduct={pickProd}
            onEnterFallback={onSearchSubmit}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div ref={cartRef} className="relative hidden md:block">
            <button
              type="button"
              aria-expanded={cartOpen}
              onClick={toggleCart}
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border-2 border-white bg-[#00CCFF] px-4 text-xs font-extrabold text-[#111111] shadow-[3px_3px_0_#0369A1] hover:bg-[#7DD3FC]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Keranjang</span>
              <span className="font-mono-tabular rounded-[4px] bg-[#111111] px-1.5 py-0.5 text-[11px] font-bold text-[#00CCFF]">
                {badgeCount}
              </span>
            </button>
            {cartOpen && (
              <div className="absolute right-0 z-50 mt-2 w-[340px] overflow-hidden rounded-[12px] border-2 border-[#111111] bg-white text-[#111111] shadow-[5px_5px_0_#00CCFF]">
                <div className="flex items-center justify-between border-b-2 border-[#111111] bg-[#00CCFF] px-4 py-2 font-mono-tabular text-[11px] font-extrabold uppercase">
                  <span>Keranjang Pembelian</span>
                  <span>{liveUnits} Item</span>
                </div>
                {cartItems.length === 0 ? (
                  <div className="p-5 text-center">
                    <p className="text-xs font-bold text-[#52525B]">Keranjang masih kosong.</p>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenus();
                        navigate('/#katalog');
                      }}
                      className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] border-2 border-[#111111] bg-[#00CCFF] px-4 text-xs font-extrabold shadow-[2px_2px_0_#111111] hover:bg-[#7DD3FC]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Pilih Game</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3">
                    <ul className="max-h-[240px] space-y-2 overflow-y-auto pr-0.5">
                      {cartItems.map((item) => (
                        <li
                          key={item.produkId}
                          className="flex items-center justify-between gap-2.5 rounded-[8px] border border-[#E4E4E7] bg-[#F7FAFF] p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <GameLogo
                              code={item.kodeGame}
                              name={item.namaGame}
                              size="xs"
                              shadow={false}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold">{item.namaProduk}</p>
                              <p className="font-mono-tabular truncate text-[10.5px] text-[#52525B]">
                                {item.namaGame} · {item.jumlah}x · ID {item.gameUserId}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-tabular shrink-0 text-xs font-extrabold text-[#0369A1]">
                            {formatRupiah(Number(item.harga || 0) * Number(item.jumlah || 0))}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex items-center justify-between border-t-2 border-[#E4E4E7] pt-2.5 text-xs">
                      <span className="font-bold text-[#52525B]">Total</span>
                      <span className="font-mono-tabular text-sm font-extrabold text-[#0369A1]">
                        {formatRupiah(liveTotal)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={goCheckout}
                      className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[8px] border-2 border-[#111111] bg-[#00CCFF] text-xs font-extrabold shadow-[2px_2px_0_#111111] hover:bg-[#7DD3FC]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Lanjut Checkout</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Pencarian"
            onClick={toggleMobileSearch}
            className={`flex h-10 w-10 items-center justify-center rounded-[8px] border md:hidden ${mobileSearchOpen ? 'border-[#00CCFF] bg-[#00CCFF] text-[#111111]' : 'border-[#3F3F46] bg-[#1A1A1D] text-[#00CCFF]'}`}
          >
            {mobileSearchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>
          <button
            type="button"
            aria-label="Menu"
            onClick={toggleMobileMenu}
            className={`flex h-10 w-10 items-center justify-center rounded-[8px] border md:hidden ${mobileOpen ? 'border-[#00CCFF] bg-[#00CCFF] text-[#111111]' : 'border-[#3F3F46] bg-[#1A1A1D] text-[#00CCFF]'}`}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileSearchOpen && (
        <div className="border-t border-[#27272A] bg-[#161618] px-4 py-3 md:hidden">
          <SearchBox
            inputId="buyer-mobile-search"
            value={query}
            onChange={setQuery}
            games={games}
            products={products}
            onPickGame={pickGame}
            onPickProduct={pickProd}
            onEnterFallback={() => {
              setMobileSearchOpen(false);
              onSearchSubmit?.();
            }}
          />
        </div>
      )}

      <div className="hidden border-t border-[#27272A] md:block">
        <div className="mx-auto flex h-[48px] max-w-[1440px] items-center justify-between px-6 lg:px-10">
          <nav className="flex h-full items-center gap-7">
            <NavAction
              to="/#katalog"
              onClick={
                onJumpTopup
                  ? () => {
                      closeMenus();
                      onJumpTopup();
                    }
                  : null
              }
              active={isTopup}
              icon={ShoppingBag}
              label="Topup"
            />
            <NavAction
              to="/#lacak-pesanan"
              onClick={
                onJumpTrack
                  ? () => {
                      closeMenus();
                      onJumpTrack();
                    }
                  : null
              }
              active={isTrack}
              icon={FileSearch}
              label="Cek Transaksi"
            />
          </nav>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#27272A] bg-[#161618] px-4 py-3.5 md:hidden">
          <nav className="flex flex-col gap-1.5">
            <NavAction
              mobile
              to="/#katalog"
              onClick={
                onJumpTopup
                  ? () => {
                      closeMenus();
                      onJumpTopup();
                    }
                  : closeMenus
              }
              active={isTopup}
              icon={ShoppingBag}
              label="Topup"
            />
            <NavAction
              mobile
              to="/#lacak-pesanan"
              onClick={
                onJumpTrack
                  ? () => {
                      closeMenus();
                      onJumpTrack();
                    }
                  : closeMenus
              }
              active={isTrack}
              icon={FileSearch}
              label="Cek Transaksi"
            />
            <button
              type="button"
              onClick={goCheckout}
              className="flex min-h-[42px] items-center justify-between rounded-[8px] border border-[#00CCFF]/50 bg-[#1A1A1D] px-3 text-xs font-bold text-[#00CCFF]"
            >
              <span className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4" />
                <span>Keranjang</span>
              </span>
              <span className="font-mono-tabular rounded-[4px] bg-[#00CCFF] px-2 py-0.5 text-[11px] font-extrabold text-[#111111]">
                {badgeCount}
              </span>
            </button>
          </nav>
        </div>
      )}

      <ScrollProgressBar />
    </header>
  );
}

// --- 3. BUYER FOOTER ---
export function BuyerFooter({
  games = [],
  onSelectGame,
  onJumpTopup,
  onJumpPromo,
  onJumpCatalog,
  onJumpTrack,
}) {
  const listGames = games.length
    ? games
    : [
        { id: 'mlbb', nama: 'Mobile Legends', slug: 'mobile-legends' },
        { id: 'valo', nama: 'Valorant', slug: 'valorant' },
        { id: 'gi', nama: 'Genshin Impact', slug: 'genshin-impact' },
        { id: 'ff', nama: 'Free Fire', slug: 'free-fire' },
      ];
  return (
    <footer className="border-t-2 border-[#111111] bg-[#111111] text-white">
      <div className="mx-auto max-w-[1440px] px-4 pt-12 pb-8 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-10 lg:flex-row">
          <div className="max-w-md space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-[8px] border-2 border-[#00CCFF] bg-[#1A1A1D] p-1.5">
                <img
                  src="/logos/madtpedia-logo.png"
                  alt="MADTPEDIA"
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <p className="font-display text-lg">MADTPEDIA</p>
                <p className="font-mono-tabular text-[10px] font-bold text-[#00CCFF] uppercase">
                  TOP UP GAME STORE
                </p>
              </div>
            </div>
            <p className="text-sm text-[#D4D4D8]">
              Etalase top-up game resmi untuk Mobile Legends, Valorant, Genshin Impact, dan Free
              Fire dalam satu keranjang checkout.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:gap-14">
            <div>
              <h3 className="text-sm font-extrabold text-[#00CCFF]">Etalase Pembeli</h3>
              <ul className="mt-3 space-y-2 text-xs text-[#D4D4D8]">
                {[
                  ['Beranda Store', '/', onJumpTopup],
                  ['Winter Sale', '/#promo', onJumpPromo],
                  ['Populer Sekarang', '/#katalog', onJumpCatalog],
                  ['Cek Transaksi', '/#lacak-pesanan', onJumpTrack],
                ].map(([l, href, fn]) => (
                  <li key={l}>
                    {fn ? (
                      <button type="button" onClick={fn} className="hover:text-[#00CCFF]">
                        {l}
                      </button>
                    ) : (
                      <Link to={href} className="hover:text-[#00CCFF]">
                        {l}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#00CCFF]">Game Tersedia</h3>
              <ul className="mt-3 space-y-2 text-xs text-[#D4D4D8]">
                {listGames.map((g) => (
                  <li key={g.id}>
                    {onSelectGame ? (
                      <button
                        type="button"
                        onClick={() => onSelectGame(g.id)}
                        className="hover:text-[#00CCFF]"
                      >
                        {g.nama}
                      </button>
                    ) : (
                      <Link to={`/topup/${g.slug || g.id}`} className="hover:text-[#00CCFF]">
                        {g.nama}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 border-t border-[#27272A] pt-6">
          <p className="font-mono-tabular text-xs text-[#A1A1AA]">
            © 2026 MADTPEDIA Store · Etalase Top-Up Game Resmi.
          </p>
        </div>
      </div>
    </footer>
  );
}

// --- 4. ADMIN NAVBAR ---
export function AdminNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  useEffect(() => setMobileOpen(false), [pathname]);

  const isAct = (item) => {
    if (item.to === '/admin/orders' && pathname.startsWith('/orders/')) return true;
    return item.end ? pathname === item.to : pathname.startsWith(item.to);
  };

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#111111] bg-[#111111] text-white">
      <div className="mx-auto flex h-[70px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 lg:gap-7">
          <Link to="/admin" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border-2 border-[#00CCFF] bg-[#1A1A1D] p-1.5 shadow-[2px_2px_0_#00CCFF]">
              <img
                src="/logos/madtpedia-logo.png"
                alt="MADTPEDIA"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-display text-xl sm:text-2xl">MADTPEDIA</span>
            <span className="font-mono-tabular hidden rounded-[3px] bg-[#00CCFF] px-2 py-0.5 text-[10px] font-extrabold text-[#111111] sm:inline-block">
              ADMIN
            </span>
          </Link>
          <nav className="hidden items-center gap-2 md:flex">
            {ADMIN_NAV.map((item) => {
              const active = isAct(item);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={`rolling-link relative inline-flex h-10 items-center rounded-[6px] px-4 text-xs font-bold ${active ? 'text-[#111111]' : 'border border-[#3F3F46] bg-[#1A1A1D] text-[#E4E4E7] hover:border-[#00CCFF]'}`}
                >
                  {active && (
                    <motion.span
                      layoutId="madtpedia-nav-active"
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { type: 'spring', stiffness: 460, damping: 34 }
                      }
                      className="absolute inset-0 rounded-[6px] border-2 border-white bg-[#00CCFF] shadow-[3px_3px_0_#0369A1]"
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
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Menu admin"
          className="flex h-10 w-10 items-center justify-center rounded-[8px] border-2 border-[#00CCFF] bg-[#1A1A1D] text-[#00CCFF] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {mobileOpen && (
        <div className="border-t border-[#27272A] bg-[#161618] px-4 py-3.5 md:hidden">
          <nav className="flex flex-col gap-2">
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`flex min-h-[42px] items-center rounded-[8px] px-3.5 text-xs font-bold ${isAct(item) ? 'bg-[#00CCFF] text-[#111111]' : 'bg-[#1A1A1D] text-white'}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
      <ScrollProgressBar />
    </header>
  );
}

// [FITUR] Kartu Pembayaran QRIS Statis Asli (AZFAR TAMBAL BAN) + unduh QRIS & konfirmasi WA
export function QrisPaymentCard({ order, waHref, onRefreshStatus, onToast }) {
  const { copiedKey, copy } = useFeedback();

  const handleCopyAmount = () => {
    copy('nom', order.totalHarga, 'Nominal');
    onToast?.(`Nominal ${formatRupiah(order.totalHarga)} disalin.`);
  };

  const handleDownloadQris = () => {
    downloadStaticQrisPoster(order.kodePesanan);
    onToast?.('Gambar QRIS berhasil diunduh!');
  };

  return (
    <div className="mt-5 flex flex-col items-center text-center">
      <div className="overflow-hidden rounded-[18px] border-2 border-[#111111] bg-white p-3 shadow-[4px_4px_0_#00CCFF]">
        <img
          src={MERCHANT_QRIS_INFO.staticImageUrl}
          alt={`QRIS ${MERCHANT_QRIS_INFO.name}`}
          className="h-auto w-[250px] max-w-full rounded-[10px] object-contain sm:w-[270px]"
        />
      </div>
      <div className="mt-3.5 flex w-full max-w-sm items-center justify-between gap-2 rounded-[10px] border-2 border-[#0369A1] bg-[#F0FBFF] px-3.5 py-2.5 text-left">
        <div>
          <span className="block text-[10px] font-bold text-[#0369A1] uppercase">
            Masukkan Nominal Persis
          </span>
          <span className="font-mono-tabular text-base font-extrabold">
            {formatRupiah(order.totalHarga)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopyAmount}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border-2 border-[#0369A1] bg-white px-2.5 text-[11px] font-bold text-[#0369A1] hover:bg-[#0369A1] hover:text-white"
        >
          {copiedKey === 'nom' ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copiedKey === 'nom' ? 'Tersalin' : 'Salin'}</span>
        </button>
      </div>
      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#7DD3FC] bg-[#F0FBFF] px-3.5 py-1.5 text-[11px] font-bold text-[#0369A1]">
        <Radio className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none" />
        <span>Otomatis selesai begitu pembayaran QRIS terdeteksi</span>
      </div>
      <div className="mt-4 flex w-full max-w-sm flex-col gap-2.5">
        <button
          type="button"
          onClick={handleDownloadQris}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-4 text-xs font-extrabold shadow-[3px_3px_0_#111111] hover:bg-[#7DD3FC]"
        >
          <Download className="h-4 w-4" />
          <span>Unduh Gambar QRIS</span>
        </button>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onRefreshStatus}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] border-2 border-[#0369A1] bg-white px-3 text-xs font-extrabold text-[#0369A1] hover:bg-[#F0FBFF]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Cek Status</span>
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] border-2 border-[#111111] bg-[#0369A1] px-3 text-xs font-extrabold text-white hover:bg-[#0284C7]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Konfirmasi WA</span>
          </a>
        </div>
      </div>
    </div>
  );
}

// [FITUR] Pop-up serbaguna: Konfirmasi Buat Pesanan, Pembayaran Berhasil, & Error Nominal Tidak Sesuai
const BURST = [0, 45, 90, 135, 180, 225, 270, 315];
const CONFETTI = [
  { left: '10%', d: 0, dur: 2.6, bg: '#00CCFF', r: 25 },
  { left: '24%', d: 0.2, dur: 3.0, bg: '#38BDF8', r: -35 },
  { left: '38%', d: 0.08, dur: 2.5, bg: '#7DD3FC', r: 45 },
  { left: '52%', d: 0.3, dur: 2.9, bg: '#0369A1', r: -20 },
  { left: '66%', d: 0.14, dur: 2.7, bg: '#00CCFF', r: 30 },
  { left: '80%', d: 0.24, dur: 3.1, bg: '#38BDF8', r: -40 },
];

export function CelebrationModal({
  open,
  variant = 'success',
  badge,
  title,
  subtitle,
  rows = [],
  totalLabel,
  totalValue,
  extraContent,
  primaryLabel,
  primaryDisabled,
  onPrimary,
  secondaryLabel,
  onSecondary,
  onClose,
}) {
  const reduced = useReducedMotion();
  const isError = variant === 'error';
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#111111]/55 p-4 backdrop-blur-sm"
        >
          {!reduced && !isError && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              {CONFETTI.map((p, i) => (
                <motion.span
                  key={i}
                  initial={{ y: -30, opacity: 0, rotate: p.r }}
                  animate={{ y: '105vh', opacity: [0, 1, 1, 0], rotate: p.r + 260 }}
                  transition={{ duration: p.dur, delay: p.d, repeat: Infinity, ease: 'linear' }}
                  style={{ left: p.left, width: 10, height: 6, backgroundColor: p.bg }}
                  className="absolute top-0 rounded-[2px]"
                />
              ))}
            </div>
          )}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 w-full max-w-[460px] rounded-[22px] border-2 border-[#111111] bg-white p-6 text-[#111111] ${isError ? 'shadow-[0_28px_70px_rgba(3,105,161,0.28),6px_6px_0_#0369A1]' : 'shadow-[0_28px_70px_rgba(3,105,161,0.24),6px_6px_0_#00CCFF]'}`}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-[8px] border-2 border-[#E4E4E7] bg-[#F7FAFF] text-[#52525B] hover:border-[#0369A1]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex flex-col items-center text-center">
              <div
                className="relative flex h-[72px] w-[72px] items-center justify-center"
                aria-hidden="true"
              >
                {!reduced && (
                  <motion.span
                    initial={{ scale: 0.75, opacity: 0.8 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    transition={{ duration: 1.6, repeat: Infinity, delay: 0.35 }}
                    className={`absolute inset-0 rounded-full border-2 ${isError ? 'border-[#0369A1]' : 'border-[#00CCFF]'}`}
                  />
                )}
                {!isError &&
                  BURST.map((deg, idx) => (
                    <motion.span
                      key={deg}
                      initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                      animate={{
                        opacity: [0, 1, 0],
                        scale: [0.4, 1.1, 0.6],
                        x: Math.cos((deg * Math.PI) / 180) * 48,
                        y: Math.sin((deg * Math.PI) / 180) * 48,
                      }}
                      transition={{ delay: 0.4 + (idx % 2) * 0.05, duration: 0.62 }}
                      className="absolute h-2 w-2 rounded-full"
                      style={{ backgroundColor: idx % 2 === 0 ? '#00CCFF' : '#0369A1' }}
                    />
                  ))}
                <motion.div
                  initial={{ scale: 0.45, opacity: 0 }}
                  animate={{ scale: [0.45, 1.08, 1], opacity: 1 }}
                  transition={{ duration: 0.42 }}
                  className={`relative flex h-full w-full items-center justify-center rounded-full border-2 border-[#111111] shadow-[0_8px_24px_rgba(3,105,161,0.28)] ${isError ? 'bg-[#0369A1]' : 'bg-[#00CCFF]'}`}
                >
                  <svg viewBox="0 0 76 76" fill="none" className="h-full w-full">
                    <motion.circle
                      cx="38"
                      cy="38"
                      r="33"
                      stroke={isError ? '#00CCFF' : '#0369A1'}
                      strokeWidth="3"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, rotate: -90 }}
                      animate={{ pathLength: 1, rotate: -90 }}
                      style={{ originX: '38px', originY: '38px' }}
                      transition={{ duration: 0.42 }}
                    />
                    {isError ? (
                      <>
                        <motion.path
                          d="M27 27L49 49"
                          stroke="#FFFFFF"
                          strokeWidth="6"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ delay: 0.2, duration: 0.28 }}
                        />
                        <motion.path
                          d="M49 27L27 49"
                          stroke="#FFFFFF"
                          strokeWidth="6"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ delay: 0.34, duration: 0.28 }}
                        />
                      </>
                    ) : (
                      <motion.path
                        d="M23 39.5L33.5 50L54 27.5"
                        stroke="#111111"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ delay: 0.24, duration: 0.42 }}
                      />
                    )}
                  </svg>
                </motion.div>
              </div>
              {badge && (
                <span
                  className={`font-mono-tabular mt-3.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase ${isError ? 'border-[#111111] bg-[#0369A1] text-white' : 'border-[#0369A1]/40 bg-[#E0F2FE] text-[#0369A1]'}`}
                >
                  <Sparkles className="h-3 w-3" />
                  {badge}
                </span>
              )}
              <h2 className="mt-3 text-xl font-extrabold">{title}</h2>
              {subtitle && <p className="mt-1 max-w-sm text-xs text-[#52525B]">{subtitle}</p>}
            </div>
            <div className="mt-5 rounded-[14px] border-2 border-[#E4E4E7] bg-[#F7FAFF] p-4">
              <dl className="space-y-2 text-xs">
                {rows
                  .filter((r) => r && r.value)
                  .map((r) => (
                    <div key={r.label} className="flex justify-between gap-3">
                      <dt className="text-[#52525B]">{r.label}</dt>
                      <dd
                        className={`text-right font-bold ${r.accent ? 'text-[#0369A1]' : ''} ${r.mono ? 'font-mono-tabular' : ''}`}
                      >
                        {r.value}
                      </dd>
                    </div>
                  ))}
                {totalValue && (
                  <div className="flex justify-between gap-3 border-t-2 border-[#E4E4E7] pt-2.5">
                    <dt className="font-extrabold">{totalLabel || 'Total Pembayaran'}</dt>
                    <dd className="font-mono-tabular text-base font-extrabold text-[#0369A1]">
                      {totalValue}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            {extraContent}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={primaryDisabled}
                onClick={onPrimary}
                className="min-h-[44px] rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-4 text-xs font-extrabold shadow-[2px_2px_0_#111111] hover:bg-[#7DD3FC] disabled:opacity-45"
              >
                {primaryLabel}
              </button>
              <button
                type="button"
                onClick={onSecondary || onClose}
                className="min-h-[44px] rounded-[10px] border-2 border-[#0369A1] bg-white px-4 text-xs font-extrabold text-[#0369A1] hover:bg-[#F0FBFF]"
              >
                {secondaryLabel || 'Tutup'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
