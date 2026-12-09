import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { GAME_LOGO_MAP, resolveGameLogoKey, formatRupiah } from '../lib/format.js';
import PoolWindow from '../components/PoolWindow.jsx';
import PoolSelect from '../components/PoolSelect.jsx';
import GameLogo from '../components/GameLogo.jsx';
import TactileButton from '../components/TactileButton.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import LoadingState from '../components/LoadingState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { HeroTilt3D, ScrollReveal } from '../components/InteractionPrimitives.jsx';
import { ToyStamp } from '../components/admin/DarioDecor.jsx';

export default function StorefrontPage() {
  const navigate = useNavigate();

  const [options, setOptions] = useState({ games: [], paymentMethods: [] });
  const [selectedGameId, setSelectedGameId] = useState('');
  const [products, setProducts] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState(null);

  const [accountDrafts, setAccountDrafts] = useState({});
  const [cart, setCart] = useState([]);

  const [namaPembeli, setNamaPembeli] = useState('');
  const [kontakPembeli, setKontakPembeli] = useState('');
  const [metodeBayar, setMetodeBayar] = useState('QRIS');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeGames = useMemo(
    () => (options.games || []).filter((g) => g.aktif),
    [options.games]
  );

  const selectedGame = useMemo(
    () => activeGames.find((g) => String(g.id) === String(selectedGameId)) || null,
    [activeGames, selectedGameId]
  );

  useEffect(() => {
    const controller = new AbortController();
    api
      .getOptions(controller.signal)
      .then((res) => {
        const data = res.data || { games: [], paymentMethods: [] };
        setOptions(data);
        const firstActive = (data.games || []).find((g) => g.aktif);
        if (firstActive) {
          setSelectedGameId(String(firstActive.id));
        } else {
          setLoadingProducts(false);
        }
        if (data.paymentMethods?.[0]?.value) setMetodeBayar(data.paymentMethods[0].value);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => setLoadingInit(false));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedGameId) return undefined;
    const controller = new AbortController();
    setLoadingProducts(true);
    api
      .getProducts({ gameId: selectedGameId, aktif: 'true' }, controller.signal)
      .then((res) => setProducts(res.data || []))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => setLoadingProducts(false));
    return () => controller.abort();
  }, [selectedGameId]);

  const addToCart = (product) => {
    const draft = accountDrafts[product.id] || {};
    const gameUserId = (draft.gameUserId || '').trim();
    const gameZoneId = (draft.gameZoneId || '').trim();
    const qty = Math.max(1, Number(draft.jumlah || 1));

    if (!gameUserId) {
      setError(`Isi Game User ID untuk paket "${product.nama}" sebelum menambah ke keranjang.`);
      return;
    }

    setError(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.produkId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.produkId === product.id
            ? {
                ...item,
                gameUserId,
                gameZoneId,
                jumlah: item.jumlah + qty,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          produkId: product.id,
          namaProduk: product.nama,
          kodeGame: product.game?.kode || '',
          namaGame: product.game?.nama || '',
          harga: product.harga,
          gameUserId,
          gameZoneId,
          jumlah: qty,
        },
      ];
    });
  };

  const removeFromCart = (produkId) => {
    setCart((prev) => prev.filter((item) => item.produkId !== produkId));
  };

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.harga * item.jumlah, 0),
    [cart]
  );

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      setError('Keranjang masih kosong. Pilih minimal 1 paket top-up.');
      return;
    }
    if (!namaPembeli.trim() || !kontakPembeli.trim()) {
      setError('Nama pembeli dan kontak wajib diisi.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.createOrder({
        namaPembeli: namaPembeli.trim(),
        kontakPembeli: kontakPembeli.trim(),
        metodeBayar,
        catatan: catatan.trim() || undefined,
        items: cart.map((item) => ({
          produkId: item.produkId,
          gameUserId: item.gameUserId,
          gameZoneId: item.gameZoneId || undefined,
          jumlah: item.jumlah,
        })),
      });
      navigate(`/orders/${res.data.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="MEMUAT ETALASE TOP-UP MADTPEDIA..." />
      </div>
    );
  }

  const selectedLogoKey = resolveGameLogoKey(selectedGame?.kode || selectedGame?.nama);
  const selectedChromeTone = selectedLogoKey ? GAME_LOGO_MAP[selectedLogoKey].chromeTone : 'cyan';

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Poolsuite Cyan-Chrome Dark Hero Console + Collectible Game Selector with 3D Tilt */}
      <ScrollReveal index={0}>
      <HeroTilt3D maxTilt={2.8}>
      <PoolWindow
        title="ETALASE TOP-UP · MULTI-ITEM LINTAS GAME"
        tone="cyan"
        shadow="cyan"
        darkBody
        rightSlot={
          <span className="font-mono-tabular hidden text-[11px] font-bold text-[#111111] uppercase sm:inline">
            {activeGames.length} GAME AKTIF
          </span>
        }
        bodyClassName="bg-[#111111] p-5 sm:p-7"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="font-display text-3xl leading-none text-white uppercase sm:text-5xl">
              MADTPEDIA <span className="text-[#00CCFF]">STORE</span>
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#D4D4D8]">
              Gabungkan beberapa paket dari game berbeda ke satu keranjang checkout, lalu pantau
              status transaksi secara langsung.
            </p>
          </div>
          <ToyStamp tone="violet" tilt={-3} onDark className="self-start">
            MULTI-GAME CART
          </ToyStamp>
        </div>

        {/* Game Selector Cartridges */}
        <div
          role="tablist"
          aria-label="Pilih game top-up"
          className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {activeGames.map((g, idx) => {
            const active = String(g.id) === String(selectedGameId);
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedGameId(String(g.id))}
                className={`focus-on-dark card-zoom group flex min-h-[64px] items-center gap-3 rounded-[5px] border-2 px-3.5 py-3 text-left transition-colors ${
                  active
                    ? 'border-white bg-[#00CCFF] text-[#111111] shadow-[3px_3px_0_#A855F7]'
                    : 'border-[#3F3F46] bg-[#1A1A1D] text-white hover:border-[#00CCFF]'
                }`}
              >
                <GameLogo
                  code={g.kode}
                  name={g.nama}
                  size="md"
                  tilt={idx % 2 === 0 ? -5 : 5}
                  interactive
                  shadow={false}
                />
                <div className="min-w-0">
                  <span className="font-display block text-lg leading-none uppercase">
                    {g.kode}
                  </span>
                  <span
                    className={`mt-0.5 block truncate text-xs font-semibold ${
                      active ? 'text-[#111111]' : 'text-[#D4D4D8]'
                    }`}
                  >
                    {g.nama}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </PoolWindow>
      </HeroTilt3D>
      </ScrollReveal>

      {error && (
        <div className="mt-5">
          <ErrorAlert error={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {/* Main Storefront Split: Product Grid (Left 8 cols) + Sticky Gold Checkout Window (Right 4 cols) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section aria-label="Daftar paket voucher" className="lg:col-span-8">
          {loadingProducts ? (
            <LoadingState variant="cards" label="MEMUAT PAKET VOUCHER..." />
          ) : products.length === 0 ? (
            <EmptyState
              chromeTitle="ETALASE · 0 PRODUK"
              title="Belum ada paket tersedia untuk game ini"
              description="Pilih game lain di atas atau tambahkan produk aktif lewat halaman Katalog Admin."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {products.map((prod, idx) => {
                const draft = accountDrafts[prod.id] || {
                  gameUserId: '',
                  gameZoneId: '',
                  jumlah: 1,
                };
                const outOfStock = prod.stok <= 0;
                const isLow = prod.stok > 0 && prod.stok <= 5;
                const uidId = `store-uid-${prod.id}`;
                const zoneId = `store-zone-${prod.id}`;

                return (
                  <ScrollReveal key={prod.id} index={idx} className="h-full">
                  <PoolWindow
                    as="article"
                    title={`${prod.game?.kode || 'VOUCHER'} · PAKET 0${idx + 1}`}
                    tone={selectedChromeTone}
                    compact
                    showDot={false}
                    className="card-zoom group flex h-full flex-col"
                    bodyClassName="flex flex-1 flex-col justify-between bg-white p-4"
                    rightSlot={
                      <span
                        className={`font-mono-tabular rounded-[3px] border border-[#111111] px-2 py-0.5 text-[10px] font-bold text-[#111111] uppercase ${
                          outOfStock
                            ? 'bg-[#FB7185]'
                            : isLow
                              ? 'bg-[#FBBF24]'
                              : 'bg-white'
                        }`}
                      >
                        {outOfStock ? 'HABIS' : `STOK ${prod.stok}`}
                      </span>
                    }
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <GameLogo
                          code={prod.game?.kode}
                          name={prod.game?.nama}
                          size="md"
                          tilt={idx % 2 === 0 ? -4 : 4}
                          interactive
                        />
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-extrabold text-[#111111]">
                            {prod.nama}
                          </h2>
                          <p className="font-display mt-0.5 text-2xl leading-none text-[#111111]">
                            {formatRupiah(prod.harga).toUpperCase()}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={uidId}
                            className="font-mono-tabular block text-[10px] font-bold tracking-[0.06em] text-[#3F3F46] uppercase"
                          >
                            Game User ID *
                          </label>
                          <input
                            id={uidId}
                            type="text"
                            disabled={outOfStock}
                            value={draft.gameUserId}
                            onChange={(e) =>
                              setAccountDrafts((prev) => ({
                                ...prev,
                                [prod.id]: { ...draft, gameUserId: e.target.value },
                              }))
                            }
                            placeholder="Contoh: 11223344"
                            className="mt-1 h-10 w-full rounded-[4px] border-2 border-[#111111] bg-white px-2.5 text-xs font-medium text-[#111111] placeholder-[#71717A] disabled:bg-[#F4F4F5] disabled:opacity-50"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={zoneId}
                            className="font-mono-tabular block text-[10px] font-bold tracking-[0.06em] text-[#3F3F46] uppercase"
                          >
                            Zone / Server
                          </label>
                          <input
                            id={zoneId}
                            type="text"
                            disabled={outOfStock}
                            value={draft.gameZoneId}
                            onChange={(e) =>
                              setAccountDrafts((prev) => ({
                                ...prev,
                                [prod.id]: { ...draft, gameZoneId: e.target.value },
                              }))
                            }
                            placeholder="Opsional (2200)"
                            className="mt-1 h-10 w-full rounded-[4px] border-2 border-[#111111] bg-white px-2.5 text-xs font-medium text-[#111111] placeholder-[#71717A] disabled:bg-[#F4F4F5] disabled:opacity-50"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-[#E4E4E7] pt-3.5">
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, prod.stok)}
                        disabled={outOfStock}
                        value={draft.jumlah}
                        onChange={(e) =>
                          setAccountDrafts((prev) => ({
                            ...prev,
                            [prod.id]: { ...draft, jumlah: Number(e.target.value) || 1 },
                          }))
                        }
                        aria-label={`Jumlah ${prod.nama}`}
                        className="font-mono-tabular h-11 w-16 rounded-[4px] border-2 border-[#111111] bg-white text-center text-xs font-bold text-[#111111] disabled:bg-[#F4F4F5] disabled:opacity-50"
                      />
                      <TactileButton
                        variant="primary"
                        size="md"
                        disabled={outOfStock}
                        onClick={() => addToCart(prod)}
                        className="min-h-[44px] flex-1"
                      >
                        {outOfStock ? 'Stok Habis' : '+ Tambah Keranjang'}
                      </TactileButton>
                    </div>
                  </PoolWindow>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </section>

        {/* Sticky Poolsuite Gold Checkout Sidebar */}
        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-24">
            <PoolWindow
              title="KERANJANG CHECKOUT"
              tone="gold"
              showDot={false}
              rightSlot={
                <span className="font-mono-tabular rounded-[3px] bg-[#111111] px-2 py-0.5 text-[10px] font-bold text-[#00CCFF] uppercase">
                  {cart.length} ITEM
                </span>
              }
              bodyClassName="bg-white p-5"
            >
              <form onSubmit={handleCheckout} className="space-y-4">
                {cart.length === 0 ? (
                  <div className="rounded-[4px] border-2 border-dashed border-[#A1A1AA] bg-[#F4F4F5] p-5 text-center">
                    <p className="text-xs font-semibold text-[#3F3F46]">
                      Keranjang masih kosong. Isi Game User ID pada paket di sebelah kiri lalu klik{' '}
                      <strong>+ Tambah Keranjang</strong>.
                    </p>
                  </div>
                ) : (
                  <ul className="hover-dim-list space-y-2.5">
                    {cart.map((item) => (
                      <li
                        key={item.produkId}
                        className="hover-dim-item flex items-start justify-between gap-2.5 rounded-[4px] border-2 border-[#111111] bg-[#FAFAFA] p-3"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <GameLogo
                            code={item.kodeGame}
                            name={item.namaGame}
                            size="sm"
                            shadow={false}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#111111]">
                              {item.jumlah}x {item.namaProduk}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-[#52525B]">
                              UID: {item.gameUserId}
                              {item.gameZoneId ? ` (${item.gameZoneId})` : ''}
                            </p>
                            <p className="font-mono-tabular mt-0.5 text-xs font-bold text-[#0369A1]">
                              {formatRupiah(item.harga * item.jumlah)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.produkId)}
                          aria-label={`Hapus ${item.namaProduk} dari keranjang`}
                          className="font-mono-tabular shrink-0 rounded-[3px] border border-[#9F1239] bg-white px-2 py-1 text-[10px] font-bold text-[#9F1239] hover:bg-[#FFF1F2]"
                        >
                          HAPUS
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="space-y-3 border-t-2 border-[#111111] pt-4">
                  <div>
                    <label
                      htmlFor="checkout-nama"
                      className="font-mono-tabular block text-[10px] font-bold tracking-[0.06em] text-[#111111] uppercase"
                    >
                      Nama Pembeli *
                    </label>
                    <input
                      id="checkout-nama"
                      type="text"
                      value={namaPembeli}
                      onChange={(e) => setNamaPembeli(e.target.value)}
                      placeholder="Nama lengkap pembeli"
                      className="mt-1 h-10 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-kontak"
                      className="font-mono-tabular block text-[10px] font-bold tracking-[0.06em] text-[#111111] uppercase"
                    >
                      WhatsApp / Kontak *
                    </label>
                    <input
                      id="checkout-kontak"
                      type="text"
                      value={kontakPembeli}
                      onChange={(e) => setKontakPembeli(e.target.value)}
                      placeholder="081234567890"
                      className="font-mono-tabular mt-1 h-10 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-metode"
                      className="font-mono-tabular block text-[10px] font-bold tracking-[0.06em] text-[#111111] uppercase"
                    >
                      Metode Pembayaran
                    </label>
                    <PoolSelect
                      id="checkout-metode"
                      ariaLabel="Metode pembayaran"
                      value={metodeBayar}
                      onChange={setMetodeBayar}
                      className="mt-1 w-full"
                      options={(options.paymentMethods || []).map((m) => ({
                        value: m.value,
                        label: m.label,
                      }))}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-catatan"
                      className="font-mono-tabular block text-[10px] font-bold tracking-[0.06em] text-[#111111] uppercase"
                    >
                      Catatan (Opsional)
                    </label>
                    <input
                      id="checkout-catatan"
                      type="text"
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Contoh: Tolong proses cepat ya min"
                      className="mt-1 h-10 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
                    />
                  </div>
                </div>

                {/* Dark Total Bar */}
                <div className="flex items-center justify-between rounded-[4px] border-2 border-[#111111] bg-[#111111] px-4 py-3 text-white">
                  <span className="font-mono-tabular text-[11px] font-bold tracking-[0.06em] text-[#A1A1AA] uppercase">
                    TOTAL BAYAR
                  </span>
                  <span className="font-display text-2xl leading-none text-[#00CCFF]">
                    {formatRupiah(cartTotal).toUpperCase()}
                  </span>
                </div>

                <TactileButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting || cart.length === 0}
                  className="min-h-[48px] w-full"
                >
                  {submitting ? 'Membuat Pesanan...' : 'Checkout Sekarang'}
                </TactileButton>
              </form>
            </PoolWindow>
          </div>
        </aside>
      </div>
    </div>
  );
}
