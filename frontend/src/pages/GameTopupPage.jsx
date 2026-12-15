import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  CreditCard,
  Gem,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { api, formatRupiah, getGameVisualMeta, useFeedback, useSessionState } from '../lib/core.js';
import { BuyerNavbar, BuyerFooter, CelebrationModal } from '../components/Shell.jsx';
import { GameLogo, ErrorAlert, LoadingState, EmptyState, ToastBanner } from '../components/ui.jsx';

const CART_KEY = 'madtpedia_store_cart_v1';
const RECENT_KEY = 'madtpedia_recent_orders_v1';
// [FITUR] Konfigurasi kolom ID Akun dinamis per game (MLBB, Valorant, Genshin, Free Fire)
const ACCOUNT_FIELDS = {
  MLBB: {
    uid: 'User ID',
    uidPh: 'Masukkan User ID (angka)',
    uidNumeric: true,
    zone: 'Server',
    zonePh: 'Masukkan Server (angka)',
    zoneNumeric: true,
    hasZone: true,
  },
  VALO: {
    uid: 'Riot ID',
    uidPh: 'Contoh: Nama#TAG',
    uidNumeric: false,
    zone: 'Region (Opsional)',
    zonePh: 'AP / SG',
    zoneNumeric: false,
    hasZone: true,
  },
  GI: {
    uid: 'UID',
    uidPh: 'Masukkan UID (angka)',
    uidNumeric: true,
    zone: 'Server',
    zonePh: 'Asia / America / Europe',
    zoneNumeric: false,
    hasZone: true,
  },
  FF: {
    uid: 'Player ID',
    uidPh: 'Masukkan Player ID (angka)',
    uidNumeric: true,
    zone: '',
    zonePh: '',
    zoneNumeric: false,
    hasZone: false,
  },
  DEFAULT: {
    uid: 'ID Akun',
    uidPh: 'Masukkan ID Akun',
    uidNumeric: false,
    zone: 'Server (Opsional)',
    zonePh: 'Opsional',
    zoneNumeric: false,
    hasZone: true,
  },
};

function StepCard({ id, number, title, children }) {
  return (
    <section
      id={id}
      className="overflow-hidden rounded-[18px] border-2 border-[#111111] bg-white shadow-[0_10px_28px_rgba(3,105,161,0.08)]"
    >
      <div className="flex items-center gap-3.5 border-b-2 border-[#111111] bg-[#F7FAFF] px-4 py-3 sm:px-5">
        <span className="font-mono-tabular inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[#111111] bg-[#0369A1] text-sm font-extrabold text-white shadow-[2px_2px_0_#00CCFF]">
          {number}
        </span>
        <h2 className="text-[15px] font-extrabold sm:text-base">{title}</h2>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export default function GameTopupPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [searchParams] = useSearchParams();
  const checkoutRef = useRef(null);

  const [options, setOptions] = useState({ games: [], paymentMethods: [] });
  const [allProducts, setAllProducts] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingProds, setLoadingProds] = useState(true);
  const [initError, setInitError] = useState(null);
  const [error, setError] = useState(null);
  const { toast, setToast } = useFeedback();

  const [navSearch, setNavSearch] = useState('');
  const [prodSearch, setProdSearch] = useState(() => searchParams.get('q') || '');
  const [accounts, setAccounts] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useSessionState(CART_KEY, []);
  const [recentOrders, setRecentOrders] = useSessionState(RECENT_KEY, []);

  const [nama, setNama] = useState('');
  const [kontak, setKontak] = useState('');
  const [metode, setMetode] = useState('QRIS');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [draft, setDraft] = useState(null);

  const activeGames = useMemo(() => (options.games || []).filter((g) => g.aktif), [options.games]);
  const game = useMemo(() => {
    const raw = String(slug || '').toLowerCase();
    return (
      activeGames.find((g) =>
        [g.slug, g.kode, String(g.id)].some((v) => String(v || '').toLowerCase() === raw)
      ) ||
      activeGames[0] ||
      null
    );
  }, [activeGames, slug]);

  const gameId = game ? String(game.id) : '';
  const visual = useMemo(() => getGameVisualMeta(game), [game]);
  const fields = ACCOUNT_FIELDS[visual.key] || ACCOUNT_FIELDS.DEFAULT;
  const account = accounts[gameId] || { uid: '', zone: '' };

  const loadInit = useCallback(async (signal) => {
    setLoadingInit(true);
    setInitError(null);
    try {
      const [o, p] = await Promise.all([
        api.getOptions(signal),
        api.getProducts({ aktif: 'true' }, signal),
      ]);
      const data = o.data || { games: [], paymentMethods: [] };
      const live = p.data || [];
      setOptions(data);
      setAllProducts(live);
      if (data.paymentMethods?.[0]?.value) {
        setMetode((prev) => prev || data.paymentMethods[0].value);
      }
      const byId = new Map(live.map((x) => [x.id, x]));
      setCart((prev) =>
        prev
          .filter((i) => byId.has(i.produkId))
          .map((i) => ({ ...i, harga: byId.get(i.produkId).harga }))
      );
    } catch (err) {
      if (err.name !== 'AbortError') {
        setInitError(err);
        setLoadingProds(false);
      }
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    const c = new AbortController();
    loadInit(c.signal);
    return () => c.abort();
  }, [loadInit]);

  useEffect(() => {
    if (!gameId) return undefined;
    const c = new AbortController();
    setLoadingProds(true);
    api
      .getProducts({ gameId, aktif: 'true' }, c.signal)
      .then((res) => {
        const list = res.data || [];
        setProducts(list);
        setSelectedId((prev) =>
          prev && list.some((p) => p.id === prev && Number(p.stok ?? 0) > 0)
            ? prev
            : list.find((p) => Number(p.stok ?? 0) > 0)?.id || null
        );
        setQty(1);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => setLoadingProds(false));
    return () => c.abort();
  }, [gameId]);

  useEffect(() => {
    setProdSearch(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    if (hash === '#checkout' && !loadingInit) {
      checkoutRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash, loadingInit]);

  const visibleProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return q ? products.filter((p) => p.nama.toLowerCase().includes(q)) : products;
  }, [products, prodSearch]);

  const selectedProd = useMemo(
    () => products.find((p) => p.id === selectedId) || null,
    [products, selectedId]
  );
  const hasCart = cart.length > 0;
  const totalCartUnits = useMemo(() => cart.reduce((s, i) => s + i.jumlah, 0), [cart]);
  const summaryTotal = hasCart
    ? cart.reduce((s, i) => s + i.harga * i.jumlah, 0)
    : (selectedProd?.harga || 0) * qty;
  const summaryUnits = hasCart ? totalCartUnits : selectedProd ? qty : 0;

  const setAccField = (k, v) => {
    const isNumeric = (k === 'uid' && fields.uidNumeric) || (k === 'zone' && fields.zoneNumeric);
    const cleaned = isNumeric ? v.replace(/\D/g, '') : v;
    setAccounts((prev) => ({ ...prev, [gameId]: { ...account, [k]: cleaned } }));
  };
  const clampQty = (v) => setQty(Math.max(1, Math.min(99, Math.floor(Number(v) || 1))));

  // [FITUR] Tambah & ubah item Keranjang Multi-Game (tersimpan di sessionStorage)
  const addToCart = () => {
    if (!selectedProd) {
      setError('Pilih nominal paket terlebih dahulu.');
      return;
    }
    const uid = account.uid.trim();
    if (!uid) {
      setError(`Isi ${fields.uid} pada Langkah 1 terlebih dahulu.`);
      return;
    }
    setError(null);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.produkId === selectedProd.id);
      if (idx >= 0) {
        return prev.map((i, k) =>
          k === idx
            ? { ...i, gameUserId: uid, gameZoneId: account.zone.trim(), jumlah: i.jumlah + qty }
            : i
        );
      }
      return [
        ...prev,
        {
          produkId: selectedProd.id,
          namaProduk: selectedProd.nama,
          kodeGame: game?.kode || '',
          namaGame: game?.nama || '',
          harga: selectedProd.harga,
          gameUserId: uid,
          gameZoneId: account.zone.trim(),
          jumlah: qty,
        },
      ];
    });
    setToast(`${qty}x ${selectedProd.nama} ditambahkan ke keranjang.`);
    setQty(1);
  };

  const updateCart = (id, delta) => {
    setCart((prev) =>
      prev.flatMap((i) => {
        if (i.produkId !== id) return [i];
        const nextQty = i.jumlah + delta;
        if (nextQty <= 0) return [];
        return [{ ...i, jumlah: Math.min(99, nextQty) }];
      })
    );
  };

  // [FITUR] Validasi form 5 langkah & buka Pop-up Konfirmasi Buat Pesanan
  const openConfirmModal = (e) => {
    e.preventDefault();
    setError(null);
    let items = [];
    let preview = {};

    if (hasCart) {
      items = cart.map((i) => ({
        produkId: i.produkId,
        gameUserId: i.gameUserId,
        gameZoneId: i.gameZoneId || undefined,
        jumlah: i.jumlah,
      }));
      preview = {
        uid: cart[0].gameUserId,
        zone: cart[0].gameZoneId,
        item:
          cart.length === 1
            ? `${cart[0].namaProduk} (${cart[0].jumlah}x)`
            : `${cart[0].namaProduk} + ${cart.length - 1} lainnya`,
        product: cart.length === 1 ? cart[0].namaGame : `${cart[0].namaGame} & Multi-Game`,
      };
    } else {
      const uid = account.uid.trim();
      if (!uid) {
        setError(`Isi ${fields.uid} pada Langkah 1.`);
        document.getElementById('step-1')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (!selectedProd) {
        setError('Pilih nominal paket pada Langkah 2.');
        return;
      }
      items = [
        {
          produkId: selectedProd.id,
          gameUserId: uid,
          gameZoneId: account.zone.trim() || undefined,
          jumlah: qty,
        },
      ];
      preview = {
        uid,
        zone: account.zone.trim(),
        item: `${selectedProd.nama}${qty > 1 ? ` (${qty}x)` : ''}`,
        product: game?.nama || 'Top-Up',
      };
    }

    if (!nama.trim() || !kontak.trim()) {
      setError('Nama pembeli dan nomor WhatsApp wajib diisi pada Langkah 5.');
      document.getElementById('step-5')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (kontak.trim().length < 9) {
      setError('Nomor WhatsApp minimal 9 digit angka pada Langkah 5.');
      document.getElementById('step-5')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const payLabel =
      (options.paymentMethods || []).find((m) => m.value === metode)?.label || metode;
    setDraft({
      nama: nama.trim(),
      kontak: kontak.trim(),
      metode,
      payLabel,
      catatan: catatan.trim() || undefined,
      items,
      total: summaryTotal,
      ...preview,
    });
  };

  // [FITUR] Kirim pesanan multi-item ke Backend (POST /api/orders) lalu arahkan ke halaman Invoice
  const confirmCreateOrder = async () => {
    if (!draft || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const phone =
        draft.kontak.startsWith('0') || draft.kontak.startsWith('+')
          ? draft.kontak
          : `0${draft.kontak}`;
      const res = await api.createOrder({
        namaPembeli: draft.nama,
        kontakPembeli: phone,
        metodeBayar: draft.metode,
        catatan: draft.catatan,
        items: draft.items,
      });
      const created = res.data;
      const nextRecent = [
        { id: created.id, kodePesanan: created.kodePesanan, totalHarga: created.totalHarga },
        ...recentOrders.filter((r) => r.id !== created.id),
      ].slice(0, 3);
      setRecentOrders(nextRecent);
      setCart([]);
      setDraft(null);
      navigate(`/orders/${created.id}?mode=buyer`, { state: { justCreated: true } });
    } catch (err) {
      setDraft(null);
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'mt-1.5 h-11 w-full rounded-[10px] border-2 border-[#D4D4D8] bg-[#F7FAFF] px-3.5 text-sm font-semibold text-[#111111] placeholder-[#52525B] focus:border-[#0369A1] focus:bg-white focus:outline-none';

  return (
    <div className="madt-hero-canvas flex min-h-dvh flex-col text-[#111111]">
      <BuyerNavbar
        activeTab="topup"
        searchQuery={navSearch}
        onSearchChange={setNavSearch}
        searchGames={activeGames}
        searchProducts={allProducts}
        cartCount={totalCartUnits}
        onJumpTopup={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onJumpTrack={() => navigate('/#lacak-pesanan')}
        onJumpCart={() => checkoutRef.current?.scrollIntoView({ behavior: 'smooth' })}
      />

      {loadingInit ? (
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12">
          <LoadingState label="MEMUAT HALAMAN TOP-UP..." />
        </div>
      ) : initError && !game ? (
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12">
          <ErrorAlert error={initError} onRetry={() => loadInit()} />
        </div>
      ) : (
        <div className="flex-1 pb-16">
          {game && (
            <section>
              <div className="relative h-[180px] w-full overflow-hidden bg-[#111111] sm:h-[236px] lg:h-[276px]">
                <img src={visual.banner} alt={game.nama} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-b from-[#111111]/15 via-[#111111]/35 to-[#111111]/75" />
              </div>
              <div className="border-b-2 border-[#111111] bg-white">
                <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-5 px-4 pt-4 pb-6 sm:px-6 lg:flex-row lg:items-end lg:px-10">
                  <div className="flex items-end gap-4 sm:gap-7">
                    <div className="relative z-10 -mt-[78px] h-[112px] w-[112px] shrink-0 overflow-hidden rounded-[20px] border-4 border-white bg-[#111111] shadow-[0_16px_36px_rgba(3,105,161,0.22)] sm:-mt-[104px] sm:h-[172px] sm:w-[172px]">
                      <img
                        src={visual.cardArt}
                        alt={game.nama}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 pb-1">
                      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#52525B]">
                        <Link to="/" className="text-[#0369A1] hover:underline">
                          Beranda
                        </Link>
                        <span>/</span>
                        <Link to="/#katalog" className="text-[#0369A1] hover:underline">
                          Top Up Game
                        </Link>
                        <span>/</span>
                        <span className="text-[#3F3F46]">{game.nama}</span>
                      </nav>
                      <h1 className="font-display mt-1 text-xl uppercase sm:text-3xl">
                        {game.nama}
                      </h1>
                      <p className="mt-0.5 text-sm font-semibold text-[#52525B]">
                        {visual.publisher}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          <div className="mx-auto mt-7 max-w-[1440px] px-4 sm:px-6 lg:px-10">
            <ToastBanner message={toast} onDismiss={() => setToast(null)} />
            {error && (
              <div className="mb-5">
                <ErrorAlert error={error} onDismiss={() => setError(null)} />
              </div>
            )}

            <form
              id="topup-checkout-form"
              onSubmit={openConfirmModal}
              noValidate
              className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12"
            >
              <div className="space-y-5 lg:col-span-8">
                <StepCard id="step-1" number={1} title="Masukkan Data Akun">
                  <div
                    className={`grid grid-cols-1 gap-4 ${fields.hasZone ? 'sm:grid-cols-2' : ''}`}
                  >
                    <div>
                      <label htmlFor="topup-uid" className="block text-xs font-extrabold">
                        {fields.uid}
                      </label>
                      <input
                        id="topup-uid"
                        type="text"
                        inputMode={fields.uidNumeric ? 'numeric' : undefined}
                        value={account.uid}
                        onChange={(e) => setAccField('uid', e.target.value)}
                        placeholder={fields.uidPh}
                        className={`font-mono-tabular ${inputCls}`}
                      />
                    </div>
                    {fields.hasZone && (
                      <div>
                        <label htmlFor="topup-zone" className="block text-xs font-extrabold">
                          {fields.zone}
                        </label>
                        <input
                          id="topup-zone"
                          type="text"
                          inputMode={fields.zoneNumeric ? 'numeric' : undefined}
                          value={account.zone}
                          onChange={(e) => setAccField('zone', e.target.value)}
                          placeholder={fields.zonePh}
                          className={`font-mono-tabular ${inputCls}`}
                        />
                      </div>
                    )}
                  </div>
                </StepCard>

                <StepCard id="step-2" number={2} title="Pilih Nominal">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h3 className="text-sm font-extrabold">Top Up {game?.nama}</h3>
                    {products.length > 3 && (
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#52525B]" />
                        <input
                          type="search"
                          value={prodSearch}
                          onChange={(e) => setProdSearch(e.target.value)}
                          placeholder="Cari nominal..."
                          className="h-10 w-full rounded-[10px] border-2 border-[#D4D4D8] bg-[#F7FAFF] pr-3 pl-9 text-xs font-semibold focus:border-[#0369A1] focus:bg-white focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {loadingProds ? (
                    <LoadingState variant="cards" label="MEMUAT NOMINAL..." />
                  ) : visibleProducts.length === 0 ? (
                    <EmptyState
                      chromeTitle="0 HASIL"
                      title="Nominal tidak ditemukan"
                      description="Ubah kata kunci pencarian."
                      actionLabel="Reset"
                      onAction={() => setProdSearch('')}
                    />
                  ) : (
                    <div
                      role="radiogroup"
                      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      {visibleProducts.map((p) => {
                        const sel = selectedId === p.id;
                        const stok = Number(p.stok ?? 0);
                        const outOfStock = stok <= 0;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={sel}
                            disabled={outOfStock}
                            onClick={() => {
                              setSelectedId(p.id);
                              setQty(1);
                              setError(null);
                            }}
                            className={`flex min-h-[104px] flex-col justify-between rounded-[12px] border-2 p-3.5 text-left transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                              sel
                                ? 'border-[#0369A1] bg-[#F0FBFF] shadow-[0_0_0_2px_rgba(0,204,255,0.45)]'
                                : 'border-[#D4D4D8] bg-[#F7FAFF] hover:border-[#0369A1] hover:bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[13.5px] font-bold">{p.nama}</span>
                              {sel && (
                                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0369A1] text-white">
                                  <Check className="h-3 w-3" strokeWidth={2.5} />
                                </span>
                              )}
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#0369A1] text-[#00CCFF]">
                                  <Gem className="h-4 w-4" />
                                </span>
                                <span className="font-mono-tabular text-[15px] font-extrabold text-[#0369A1]">
                                  {formatRupiah(p.harga)}
                                </span>
                              </div>
                              <span
                                className={`font-mono-tabular rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold ${
                                  outOfStock
                                    ? 'bg-[#111111] text-white'
                                    : stok <= 5
                                      ? 'border border-[#0369A1]/40 bg-[#E0F2FE] text-[#0369A1]'
                                      : 'text-[#52525B]'
                                }`}
                              >
                                {outOfStock ? 'HABIS' : `Stok: ${stok}`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </StepCard>

                <StepCard id="step-3" number={3} title="Masukkan Jumlah Pembelian">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex flex-1 items-center gap-2.5">
                      <input
                        type="number"
                        min="1"
                        max="99"
                        value={qty}
                        onChange={(e) => clampQty(e.target.value)}
                        className="font-mono-tabular h-11 flex-1 rounded-[10px] border-2 border-[#D4D4D8] bg-[#F7FAFF] px-3.5 text-sm font-bold focus:border-[#0369A1] focus:bg-white focus:outline-none"
                      />
                      {[
                        [-1, Minus, qty <= 1],
                        [1, Plus, qty >= 99],
                      ].map(([d, Icon, dis]) => (
                        <button
                          key={d}
                          type="button"
                          disabled={dis}
                          onClick={() => clampQty(qty + d)}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border-2 border-[#111111] bg-[#0369A1] text-white disabled:opacity-40"
                        >
                          <Icon className="h-4 w-4" />
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={addToCart}
                      disabled={!selectedProd}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border-2 border-[#111111] bg-[#F0FBFF] px-4 text-xs font-extrabold text-[#0369A1] hover:bg-[#00CCFF] hover:text-[#111111] disabled:opacity-45"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah ke Keranjang</span>
                    </button>
                  </div>
                </StepCard>

                <StepCard id="step-4" number={4} title="Pilih Pembayaran">
                  <div role="radiogroup" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(options.paymentMethods || []).map((m) => {
                      const sel = metode === m.value;
                      const Icon = m.value === 'EWALLET' ? Wallet : CreditCard;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          role="radio"
                          aria-checked={sel}
                          onClick={() => setMetode(m.value)}
                          className={`flex min-h-[72px] items-center justify-between gap-3 rounded-[12px] border-2 px-4 py-3 text-left ${
                            sel
                              ? 'border-[#0369A1] bg-[#F0FBFF] shadow-[0_0_0_2px_rgba(0,204,255,0.45)]'
                              : 'border-[#D4D4D8] bg-[#F7FAFF] hover:border-[#0369A1] hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-[8px] ${sel ? 'bg-[#0369A1] text-[#00CCFF]' : 'bg-[#E4E4E7] text-[#3F3F46]'}`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div>
                              <span className="block text-sm font-extrabold">{m.label}</span>
                              <span className="font-mono-tabular block text-xs font-bold text-[#0369A1]">
                                {summaryTotal > 0 ? formatRupiah(summaryTotal) : 'Pilih nominal'}
                              </span>
                            </div>
                          </div>
                          {sel && (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0369A1] text-white">
                              <Check className="h-3 w-3" strokeWidth={2.5} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </StepCard>

                <StepCard id="step-5" number={5} title="Detail Kontak">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="topup-nama" className="block text-xs font-extrabold">
                        Nama Pembeli
                      </label>
                      <input
                        id="topup-nama"
                        type="text"
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Masukkan nama"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="topup-kontak" className="block text-xs font-extrabold">
                        No. WhatsApp
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        <span className="font-mono-tabular inline-flex items-center rounded-[10px] border-2 border-[#D4D4D8] bg-[#F4F4F5] px-3 text-xs font-extrabold">
                          +62
                        </span>
                        <input
                          id="topup-kontak"
                          type="tel"
                          inputMode="numeric"
                          maxLength={15}
                          value={kontak}
                          onChange={(e) =>
                            setKontak(e.target.value.replace(/\D/g, '').slice(0, 15))
                          }
                          placeholder="81234567890"
                          className="font-mono-tabular h-11 flex-1 rounded-[10px] border-2 border-[#D4D4D8] bg-[#F7FAFF] px-3.5 text-sm font-semibold focus:border-[#0369A1] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label htmlFor="topup-catatan" className="block text-xs font-extrabold">
                      Catatan (Opsional)
                    </label>
                    <input
                      id="topup-catatan"
                      type="text"
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Tambahkan catatan jika diperlukan"
                      className={inputCls}
                    />
                  </div>
                </StepCard>
              </div>

              <aside id="checkout" ref={checkoutRef} className="lg:col-span-4">
                <div className="overflow-hidden rounded-[18px] border-2 border-[#111111] bg-white shadow-[5px_5px_0_#111111] lg:sticky lg:top-[136px]">
                  <div className="flex items-center justify-between border-b-2 border-[#111111] bg-[#0369A1] px-5 py-3.5 text-white">
                    <h2 className="text-sm font-extrabold uppercase">Ringkasan Pesanan</h2>
                    {hasCart && (
                      <button
                        type="button"
                        onClick={() => setCart([])}
                        className="rounded-[6px] border border-white/40 px-2.5 py-1 text-[11px] font-bold hover:bg-white hover:text-[#111111]"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                  <div className="space-y-4 p-5">
                    {hasCart ? (
                      <ul className="space-y-2.5">
                        {cart.map((item) => (
                          <li
                            key={item.produkId}
                            className="rounded-[12px] border-2 border-[#E4E4E7] bg-[#F7FAFF] p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 gap-2.5">
                                <GameLogo
                                  code={item.kodeGame}
                                  name={item.namaGame}
                                  size="sm"
                                  shadow={false}
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-extrabold">
                                    {item.namaProduk}
                                  </p>
                                  <p className="font-mono-tabular text-[11px] text-[#52525B]">
                                    {item.namaGame} ({item.gameUserId}
                                    {item.gameZoneId ? `, ${item.gameZoneId}` : ''})
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateCart(item.produkId, -item.jumlah)}
                                aria-label="Hapus item"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#0369A1] hover:text-[#0369A1]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="mt-2 flex items-center justify-between border-t border-[#E4E4E7] pt-2">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => updateCart(item.produkId, -1)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#111111] bg-white"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="font-mono-tabular min-w-[22px] text-center text-xs font-bold">
                                  {item.jumlah}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCart(item.produkId, 1)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#111111] bg-white hover:bg-[#00CCFF]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="font-mono-tabular text-xs font-extrabold text-[#0369A1]">
                                {formatRupiah(item.harga * item.jumlah)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : selectedProd ? (
                      <div className="rounded-[12px] border-2 border-dashed border-[#0369A1]/45 bg-[#F7FAFF] p-4">
                        <div className="flex items-center gap-3">
                          <GameLogo code={game?.kode} name={game?.nama} size="sm" shadow={false} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold">{selectedProd.nama}</p>
                            <p className="text-xs font-semibold text-[#52525B]">{game?.nama}</p>
                          </div>
                        </div>
                        <dl className="mt-3 space-y-1.5 border-t border-[#D4D4D8] pt-3 text-xs">
                          <div className="flex justify-between">
                            <dt className="text-[#52525B]">Harga</dt>
                            <dd className="font-mono-tabular font-bold">
                              {formatRupiah(selectedProd.harga)}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#52525B]">Jumlah</dt>
                            <dd className="font-mono-tabular font-bold">{qty}x</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#52525B]">Pembayaran</dt>
                            <dd className="font-bold text-[#0369A1]">
                              {(options.paymentMethods || []).find((m) => m.value === metode)
                                ?.label || metode}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between rounded-[12px] border-2 border-[#111111] bg-[#111111] px-4 py-3.5 text-white">
                      <div>
                        <span className="font-mono-tabular block text-[10.5px] font-bold text-[#A1A1AA] uppercase">
                          Total Pembayaran
                        </span>
                        <span className="font-mono-tabular text-xs text-[#D4D4D8]">
                          {summaryUnits} item
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xl font-extrabold text-[#00CCFF]">
                        {formatRupiah(summaryTotal)}
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || summaryTotal <= 0}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-5 text-sm font-extrabold text-[#111111] shadow-[3px_3px_0_#111111] hover:bg-[#7DD3FC] disabled:opacity-45"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>{submitting ? 'Memproses...' : 'Pesan Sekarang!'}</span>
                    </button>
                  </div>
                </div>
              </aside>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Bottom Checkout Bar */}
      <div className="sticky bottom-0 z-30 border-t-2 border-[#111111] bg-white px-4 py-3 lg:hidden">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#52525B]">
              {hasCart
                ? `${totalCartUnits} item di keranjang`
                : selectedProd
                  ? `${selectedProd.nama} (${qty}x)`
                  : 'Pilih paket'}
            </p>
            <p className="font-mono-tabular text-lg font-extrabold text-[#0369A1]">
              {formatRupiah(summaryTotal)}
            </p>
          </div>
          <button
            type="submit"
            form="topup-checkout-form"
            disabled={submitting || summaryTotal <= 0}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-5 text-xs font-extrabold shadow-[2px_2px_0_#111111] disabled:opacity-45"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Pesan Sekarang!</span>
          </button>
        </div>
      </div>

      {/* Shared Buat Pesanan Confirmation Pop-Up */}
      <CelebrationModal
        open={Boolean(draft)}
        title="Buat Pesanan"
        subtitle="Pastikan data akun Kamu dan produk yang Kamu pilih valid dan sesuai."
        rows={
          draft
            ? [
                { label: 'Nama Pembeli', value: draft.nama },
                { label: 'ID', value: draft.uid, mono: true },
                draft.zone && { label: 'Server', value: draft.zone, mono: true },
                { label: 'Item', value: draft.item },
                { label: 'Produk', value: draft.product },
                { label: 'Pembayaran', value: draft.payLabel, accent: true },
              ]
            : []
        }
        totalValue={draft ? formatRupiah(draft.total) : ''}
        primaryLabel={submitting ? 'Membuat Pesanan...' : 'Pesan Sekarang!'}
        primaryDisabled={submitting}
        onPrimary={confirmCreateOrder}
        secondaryLabel="Batalkan"
        onClose={() => !submitting && setDraft(null)}
      />

      <BuyerFooter games={activeGames} paymentMethods={options.paymentMethods} />
    </div>
  );
}
