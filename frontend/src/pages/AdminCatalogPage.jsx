import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  api,
  GAME_LOGO_MAP,
  resolveGameLogoKey,
  formatRupiah,
  formatNumber,
} from '../lib/core.js';
import {
  PoolWindow,
  PoolSelect,
  GameLogo,
  TactileButton,
  ErrorAlert,
  LoadingState,
  EmptyState,
  ScrollReveal,
} from '../components/ui.jsx';
import ConfirmModal from '../components/admin/ConfirmModal.jsx';

const CARTRIDGE_TONES = ['cyan', 'blue'];

function FormModal({
  open,
  chromeTitle,
  chromeTone = 'cyan',
  title,
  subtitle,
  onClose,
  onSubmit,
  submitting,
  submitLabel,
  children,
}) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-form-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !submitting && onClose?.()}
            className="fixed inset-0 bg-[#111111]/70"
          />

          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-lg"
          >
            <PoolWindow
              title={chromeTitle}
              tone={chromeTone}
              rightSlot={
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  aria-label="Tutup form"
                  className="font-mono-tabular flex h-6 w-6 items-center justify-center rounded-[2px] border border-[#111111] bg-white text-xs font-extrabold text-[#111111] hover:bg-[#111111] hover:text-white disabled:opacity-40"
                >
                  X
                </button>
              }
              bodyClassName="max-h-[82dvh] overflow-y-auto bg-white p-5 sm:p-6"
            >
              <h2
                id="catalog-form-title"
                className="font-display text-2xl leading-none text-[#111111] uppercase"
              >
                {title}
              </h2>
              {subtitle && <p className="mt-1.5 text-xs text-[#52525B]">{subtitle}</p>}

              <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
                {children}

                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t-2 border-[#E4E4E7] pt-4">
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    disabled={submitting}
                    onClick={onClose}
                  >
                    Batal
                  </TactileButton>
                  <TactileButton variant="primary" size="sm" type="submit" disabled={submitting}>
                    {submitting ? 'Menyimpan...' : submitLabel}
                  </TactileButton>
                </div>
              </form>
            </PoolWindow>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default function AdminCatalogPage() {
  const [games, setGames] = useState([]);
  const [products, setProducts] = useState([]);
  const [allProductsForCount, setAllProductsForCount] = useState([]);
  const [allGamesOptions, setAllGamesOptions] = useState([]);

  const [productSearch, setProductSearch] = useState('');
  const [productGameFilter, setProductGameFilter] = useState('');
  const [productActiveFilter, setProductActiveFilter] = useState('');

  const [loadingGames, setLoadingGames] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState(null);
  const [errorRecovery, setErrorRecovery] = useState(null);
  const [toast, setToast] = useState(null);

  const [gameModalOpen, setGameModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [gameForm, setGameForm] = useState({ nama: '', kode: '', deskripsi: '', aktif: true });
  const [gameFormErrors, setGameFormErrors] = useState({});
  const [savingGame, setSavingGame] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    gameId: '',
    nama: '',
    harga: '',
    aktif: true,
  });
  const [productFormErrors, setProductFormErrors] = useState({});
  const [savingProduct, setSavingProduct] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [mutatingId, setMutatingId] = useState(null);

  const loadGameOptions = useCallback(async () => {
    try {
      const [optRes, allProdRes] = await Promise.all([api.getOptions(), api.getProducts({})]);
      setAllGamesOptions(optRes.data?.games || []);
      setAllProductsForCount(allProdRes.data || []);
    } catch {
      // surfaced via primary fetches
    }
  }, []);

  const fetchGames = useCallback(async () => {
    setLoadingGames(true);
    try {
      const res = await api.getGames({});
      setGames(res.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingGames(false);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await api.getProducts({
        gameId: productGameFilter,
        aktif: productActiveFilter,
        search: productSearch,
      });
      setProducts(res.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingProducts(false);
    }
  }, [productGameFilter, productActiveFilter, productSearch]);

  useEffect(() => {
    loadGameOptions();
    fetchGames();
  }, [loadGameOptions, fetchGames]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      fetchProducts();
    }, 220);
    return () => window.clearTimeout(t);
  }, [fetchProducts]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showSuccess = (msg) => {
    setToast(msg);
    setError(null);
    setErrorRecovery(null);
  };

  /* ---------------- GAME CRUD ---------------- */
  const openCreateGame = () => {
    setEditingGame(null);
    setGameForm({ nama: '', kode: '', deskripsi: '', aktif: true });
    setGameFormErrors({});
    setGameModalOpen(true);
  };

  const openEditGame = (game) => {
    setEditingGame(game);
    setGameForm({
      nama: game.nama || '',
      kode: game.kode || '',
      deskripsi: game.deskripsi || '',
      aktif: Boolean(game.aktif),
    });
    setGameFormErrors({});
    setGameModalOpen(true);
  };

  const handleSaveGame = async (e) => {
    e.preventDefault();
    const fieldErrors = {};
    if (!gameForm.nama.trim()) fieldErrors.nama = 'Nama game wajib diisi.';
    if (!gameForm.kode.trim()) fieldErrors.kode = 'Kode singkat wajib diisi (contoh: MLBB).';

    if (Object.keys(fieldErrors).length > 0) {
      setGameFormErrors(fieldErrors);
      return;
    }

    setSavingGame(true);
    setGameFormErrors({});
    try {
      const payload = {
        nama: gameForm.nama.trim(),
        kode: gameForm.kode.trim().toUpperCase(),
        deskripsi: gameForm.deskripsi.trim(),
        aktif: Boolean(gameForm.aktif),
      };

      if (editingGame) {
        await api.updateGame(editingGame.id, payload);
        showSuccess(`Game "${payload.nama}" berhasil diperbarui.`);
      } else {
        await api.createGame(payload);
        showSuccess(`Game "${payload.nama}" berhasil ditambahkan ke katalog.`);
      }

      setGameModalOpen(false);
      await Promise.all([fetchGames(), fetchProducts(), loadGameOptions()]);
    } catch (err) {
      setGameFormErrors({ api: err });
    } finally {
      setSavingGame(false);
    }
  };

  const handleToggleGameActive = async (game) => {
    setMutatingId(`game-${game.id}`);
    setError(null);
    setErrorRecovery(null);
    try {
      const nextState = !game.aktif;
      await api.updateGame(game.id, { aktif: nextState });
      showSuccess(`Game "${game.nama}" sekarang ${nextState ? 'aktif' : 'nonaktif'}.`);
      await Promise.all([fetchGames(), loadGameOptions()]);
    } catch (err) {
      setError(err);
    } finally {
      setMutatingId(null);
    }
  };

  /* ---------------- PRODUCT CRUD ---------------- */
  const openCreateProduct = () => {
    setEditingProduct(null);
    const defaultGameId = productGameFilter || allGamesOptions[0]?.id || '';
    setProductForm({
      gameId: String(defaultGameId),
      nama: '',
      harga: '',
      aktif: true,
    });
    setProductFormErrors({});
    setProductModalOpen(true);
  };

  const openEditProduct = (prod) => {
    setEditingProduct(prod);
    setProductForm({
      gameId: String(prod.gameId),
      nama: prod.nama || '',
      harga: String(prod.harga),
      aktif: Boolean(prod.aktif),
    });
    setProductFormErrors({});
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const fieldErrors = {};
    const parsedGameId = Number(productForm.gameId);
    const parsedHarga = Number(productForm.harga);

    if (!Number.isInteger(parsedGameId) || parsedGameId <= 0) {
      fieldErrors.gameId = 'Pilih game untuk produk ini.';
    }
    if (!productForm.nama.trim()) {
      fieldErrors.nama = 'Nama paket produk wajib diisi.';
    }
    if (!Number.isInteger(parsedHarga) || parsedHarga <= 0) {
      fieldErrors.harga = 'Harga wajib bilangan bulat lebih dari 0.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      setProductFormErrors(fieldErrors);
      return;
    }

    setSavingProduct(true);
    setProductFormErrors({});
    try {
      const payload = {
        gameId: parsedGameId,
        nama: productForm.nama.trim(),
        harga: parsedHarga,
        stok: editingProduct ? Math.max(Number(editingProduct.stok) || 9999, 9999) : 9999,
        aktif: Boolean(productForm.aktif),
      };

      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
        showSuccess(`Produk "${payload.nama}" berhasil diperbarui.`);
      } else {
        await api.createProduct(payload);
        showSuccess(`Produk "${payload.nama}" berhasil ditambahkan.`);
      }

      setProductModalOpen(false);
      await Promise.all([fetchProducts(), fetchGames(), loadGameOptions()]);
    } catch (err) {
      setProductFormErrors({ api: err });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductActive = async (prod) => {
    setMutatingId(`prod-${prod.id}`);
    setError(null);
    setErrorRecovery(null);
    try {
      const nextState = !prod.aktif;
      await api.updateProduct(prod.id, { aktif: nextState });
      showSuccess(`Produk "${prod.nama}" sekarang ${nextState ? 'aktif' : 'nonaktif'}.`);
      await Promise.all([fetchProducts(), loadGameOptions()]);
    } catch (err) {
      setError(err);
    } finally {
      setMutatingId(null);
    }
  };

  /* ---------------- DELETE WITH 409 RECOVERY ---------------- */
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setErrorRecovery(null);
    try {
      if (deleteTarget.type === 'game') {
        await api.deleteGame(deleteTarget.item.id);
        showSuccess(`Game "${deleteTarget.item.nama}" berhasil dihapus.`);
        await Promise.all([fetchGames(), loadGameOptions()]);
      } else {
        await api.deleteProduct(deleteTarget.item.id);
        showSuccess(`Produk "${deleteTarget.item.nama}" berhasil dihapus.`);
        await Promise.all([fetchProducts(), fetchGames(), loadGameOptions()]);
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(err);
      if (err.status === 409 && deleteTarget.item.aktif) {
        setErrorRecovery({ type: deleteTarget.type, item: deleteTarget.item });
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleDeactivateRecovery = async () => {
    if (!errorRecovery) return;
    if (errorRecovery.type === 'game') {
      await handleToggleGameActive(errorRecovery.item);
    } else {
      await handleToggleProductActive(errorRecovery.item);
    }
  };

  const hasProductFilters = Boolean(
    productSearch || productGameFilter || productActiveFilter
  );

  const resetProductFilters = () => {
    setProductSearch('');
    setProductGameFilter('');
    setProductActiveFilter('');
  };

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
            className="mb-5 flex items-center justify-between gap-3 rounded-[6px] border-2 border-[#111111] bg-[#00CCFF] px-4 py-3 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]"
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

      {/* Page Header */}
      <ScrollReveal index={0}>
      <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl leading-none text-[#111111] uppercase sm:text-5xl">
            KATALOG GAME
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <TactileButton variant="secondary" size="md" onClick={openCreateGame}>
            + Tambah Game
          </TactileButton>
          <TactileButton variant="primary" size="md" onClick={openCreateProduct}>
            + Tambah Produk
          </TactileButton>
        </div>
      </header>
      </ScrollReveal>

      {/* Collectible Game Cartridges Row */}
      <section aria-label="Daftar game terdaftar" className="mb-6">
        {loadingGames ? (
          <LoadingState variant="cards" label="MEMUAT KARTU GAME..." />
        ) : games.length === 0 ? (
          <EmptyState
            compact
            chromeTitle="KATALOG GAME · 0 ITEM"
            title="Belum ada game terdaftar"
            description="Tambahkan game pertama agar Anda dapat menambahkan paket top-up di dalamnya."
            actionLabel="+ Tambah Game"
            onAction={openCreateGame}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {games.map((game, idx) => {
              const logoKey = resolveGameLogoKey(game.kode || game.nama);
              const chromeTone = logoKey
                ? GAME_LOGO_MAP[logoKey].chromeTone
                : CARTRIDGE_TONES[idx % CARTRIDGE_TONES.length];
              const isSelectedGame = String(productGameFilter) === String(game.id);
              const productCount = game._count?.produk ?? 0;
              const isBusy = mutatingId === `game-${game.id}`;

              return (
                <ScrollReveal key={game.id} index={idx} className="h-full">
                <PoolWindow
                  as="article"
                  title={game.nama.toUpperCase()}
                  tone={chromeTone}
                  compact
                  showDot={false}
                  className={`card-zoom group flex h-full flex-col ${
                    isSelectedGame ? 'ring-2 ring-[#00CCFF] ring-offset-2' : ''
                  } ${!game.aktif ? 'opacity-70' : ''}`}
                  bodyClassName="flex flex-1 flex-col justify-between bg-white p-4"
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => openEditGame(game)}
                      aria-label={`Edit game ${game.nama}`}
                      className="font-mono-tabular text-[11px] font-bold uppercase underline-offset-2 hover:underline"
                    >
                      EDIT
                    </button>
                  }
                >
                  <div className="flex items-center gap-3">
                    <GameLogo
                      code={game.kode}
                      name={game.nama}
                      size="lg"
                      tilt={idx % 2 === 0 ? -5 : 5}
                      interactive
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-extrabold text-[#111111]">
                        {game.nama}
                      </h2>
                      <p className="font-mono-tabular text-xs font-semibold text-[#0369A1]">
                        {formatNumber(productCount)} produk
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setProductGameFilter((prev) =>
                          String(prev) === String(game.id) ? '' : String(game.id)
                        )
                      }
                      className="font-mono-tabular text-[11px] font-bold text-[#0369A1] hover:underline"
                    >
                      {isSelectedGame ? 'Tampilkan Semua' : 'Filter Produk'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleGameActive(game)}
                        className={`font-mono-tabular rounded-[3px] border border-[#111111] px-2 py-0.5 text-[10px] font-bold uppercase ${
                          game.aktif
                            ? 'bg-[#00CCFF] text-[#111111]'
                            : 'bg-[#D4D4D8] text-[#111111]'
                        }`}
                      >
                        {game.aktif ? 'AKTIF' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'game', item: game })}
                        aria-label={`Hapus game ${game.nama}`}
                        className="font-mono-tabular rounded-[3px] border border-[#0369A1] bg-white px-2 py-0.5 text-[10px] font-bold text-[#0369A1] uppercase hover:bg-[#F0FBFF]"
                      >
                        HAPUS
                      </button>
                    </div>
                  </div>
                </PoolWindow>
                </ScrollReveal>
              );
            })}
          </div>
        )}
      </section>

      {/* Split 409 CONFLICT Error Banner with 1-Click Deactivate Recovery */}
      {error && (
        <div className="mb-6">
          <ErrorAlert
            error={error}
            onDismiss={() => {
              setError(null);
              setErrorRecovery(null);
            }}
            actionNode={
              errorRecovery && (
                <TactileButton variant="danger" size="sm" onClick={handleDeactivateRecovery}>
                  Nonaktifkan &quot;{errorRecovery.item.nama}&quot;
                </TactileButton>
              )
            }
          />
        </div>
      )}

      {/* Main Product Inventory Poolsuite Window */}
      <ScrollReveal index={1}>
      <PoolWindow
        title={`DAFTAR PRODUK · ${formatNumber(products.length)} ITEM`}
        tone="gradient"
        showDot={false}
        bodyClassName="bg-white"
      >
        {/* Filter Bar */}
        <div className="border-b-2 border-[#111111] bg-[#F7FAFF] p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex-1">
              <label htmlFor="prod-search" className="sr-only">
                Cari nama produk atau game
              </label>
              <input
                id="prod-search"
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Cari paket atau game..."
                className="h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3.5 text-sm text-[#111111] placeholder-[#52525B]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <PoolSelect
                ariaLabel="Filter game produk"
                value={productGameFilter}
                onChange={setProductGameFilter}
                className="min-w-[168px]"
                options={[
                  { value: '', label: 'Game: Semua' },
                  ...allGamesOptions.map((g) => ({
                    value: String(g.id),
                    label: g.nama,
                  })),
                ]}
              />

              <PoolSelect
                ariaLabel="Filter status aktif produk"
                value={productActiveFilter}
                onChange={setProductActiveFilter}
                className="min-w-[152px]"
                options={[
                  { value: '', label: 'Status: Semua' },
                  { value: 'true', label: 'Status: Aktif' },
                  { value: 'false', label: 'Status: Nonaktif' },
                ]}
              />

              {hasProductFilters && (
                <TactileButton variant="secondary" size="md" onClick={resetProductFilters}>
                  Reset
                </TactileButton>
              )}
            </div>
          </div>
        </div>

        {/* Product Table / Mobile Cards */}
        {loadingProducts ? (
          <div className="p-5">
            <LoadingState variant="table" label="MEMUAT PRODUK..." />
          </div>
        ) : products.length === 0 ? (
          <div className="p-5">
            <EmptyState
              chromeTitle="0 PRODUK"
              title="Belum ada produk"
              actionLabel={hasProductFilters ? 'Reset Filter' : '+ Tambah Produk'}
              onAction={hasProductFilters ? resetProductFilters : openCreateProduct}
            />
          </div>
        ) : (
          <>
            {/* Desktop Table (Zero Stock Column) */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#111111] font-mono-tabular text-[11px] font-bold tracking-[0.06em] text-white uppercase">
                    <th className="py-3 pl-5 pr-3">Game</th>
                    <th className="px-3 py-3">Nama Produk</th>
                    <th className="px-3 py-3 text-right">Harga</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="hover-dim-list divide-y divide-[#E4E4E7]">
                  {products.map((prod, idx) => {
                    const isBusy = mutatingId === `prod-${prod.id}`;

                    return (
                      <tr
                        key={prod.id}
                        className={`hover-dim-item transition-colors hover:bg-[#00CCFF]/10 ${
                          idx % 2 === 1 ? 'bg-[#F7FAFF]' : 'bg-white'
                        } ${!prod.aktif ? 'opacity-65' : ''}`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <GameLogo
                              code={prod.game?.kode}
                              name={prod.game?.nama}
                              size="sm"
                              shadow={false}
                            />
                            <span className="text-xs font-semibold text-[#3F3F46]">
                              {prod.game?.nama}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3 font-bold text-[#111111]">{prod.nama}</td>

                        <td className="font-mono-tabular px-3 py-3 text-right font-bold text-[#0369A1]">
                          {formatRupiah(prod.harga)}
                        </td>

                        <td className="px-3 py-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleProductActive(prod)}
                            className={`font-mono-tabular rounded-[3px] border-2 border-[#111111] px-2.5 py-1 text-[11px] font-bold text-[#111111] uppercase shadow-[2px_2px_0_#111111] transition-colors ${
                              prod.aktif
                                ? 'bg-[#00CCFF] hover:bg-[#7DD3FC]'
                                : 'bg-[#D4D4D8] hover:bg-[#E4E4E7]'
                            }`}
                          >
                            {prod.aktif ? 'AKTIF' : 'NONAKTIF'}
                          </button>
                        </td>

                        <td className="py-3 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-2">
                            <TactileButton
                              variant="secondary"
                              size="xs"
                              onClick={() => openEditProduct(prod)}
                            >
                              Edit
                            </TactileButton>
                            <TactileButton
                              variant="danger"
                              size="xs"
                              onClick={() => setDeleteTarget({ type: 'product', item: prod })}
                            >
                              Hapus
                            </TactileButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Product Cards (Zero Stock Controls) */}
            <div className="divide-y-2 divide-[#111111] lg:hidden">
              {products.map((prod) => {
                const isBusy = mutatingId === `prod-${prod.id}`;

                return (
                  <article key={prod.id} className="space-y-3 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <GameLogo
                          code={prod.game?.kode}
                          name={prod.game?.nama}
                          size="md"
                          shadow={false}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#111111]">{prod.nama}</p>
                          <p className="font-mono-tabular text-xs font-semibold text-[#0369A1]">
                            {prod.game?.nama} · {formatRupiah(prod.harga)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleProductActive(prod)}
                        className={`font-mono-tabular shrink-0 rounded-[3px] border-2 border-[#111111] px-2.5 py-1 text-[10px] font-bold text-[#111111] uppercase ${
                          prod.aktif ? 'bg-[#00CCFF]' : 'bg-[#D4D4D8]'
                        }`}
                      >
                        {prod.aktif ? 'AKTIF' : 'NONAKTIF'}
                      </button>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <TactileButton
                        variant="secondary"
                        size="md"
                        onClick={() => openEditProduct(prod)}
                        className="min-h-[44px]"
                      >
                        Edit
                      </TactileButton>
                      <TactileButton
                        variant="danger"
                        size="md"
                        onClick={() => setDeleteTarget({ type: 'product', item: prod })}
                        className="min-h-[44px]"
                      >
                        Hapus
                      </TactileButton>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </PoolWindow>
      </ScrollReveal>

      {/* GAME CREATE / EDIT MODAL */}
      <FormModal
        open={gameModalOpen}
        chromeTitle={editingGame ? `EDIT GAME · ${editingGame.nama}` : 'TAMBAH GAME BARU'}
        chromeTone="blue"
        title={editingGame ? 'Edit Game' : 'Tambah Game Baru'}
        submitLabel={editingGame ? 'Simpan Perubahan' : 'Buat Game'}
        submitting={savingGame}
        onClose={() => setGameModalOpen(false)}
        onSubmit={handleSaveGame}
      >
        {gameFormErrors.api && (
          <ErrorAlert
            error={gameFormErrors.api}
            onDismiss={() => setGameFormErrors((p) => ({ ...p, api: null }))}
          />
        )}

        <div>
          <label
            htmlFor="game-nama"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Nama Game *
          </label>
          <input
            id="game-nama"
            type="text"
            value={gameForm.nama}
            onChange={(e) => {
              setGameForm((f) => ({ ...f, nama: e.target.value }));
              setGameFormErrors((err) => ({ ...err, nama: undefined }));
            }}
            placeholder="Contoh: Honor of Kings"
            className="mt-1.5 h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
          />
          {gameFormErrors.nama && (
            <p className="mt-1 text-xs font-semibold text-[#0369A1]">{gameFormErrors.nama}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="game-kode"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Kode Singkat *
          </label>
          <input
            id="game-kode"
            type="text"
            value={gameForm.kode}
            onChange={(e) => {
              setGameForm((f) => ({ ...f, kode: e.target.value.toUpperCase() }));
              setGameFormErrors((err) => ({ ...err, kode: undefined }));
            }}
            placeholder="Contoh: HOK, MLBB, VALO"
            className="font-mono-tabular mt-1.5 h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm uppercase text-[#111111]"
          />
          {gameFormErrors.kode && (
            <p className="mt-1 text-xs font-semibold text-[#0369A1]">{gameFormErrors.kode}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="game-desc"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Deskripsi (Opsional)
          </label>
          <textarea
            id="game-desc"
            rows={3}
            value={gameForm.deskripsi}
            onChange={(e) => setGameForm((f) => ({ ...f, deskripsi: e.target.value }))}
            placeholder="Keterangan wilayah server atau jenis voucher..."
            className="mt-1.5 w-full rounded-[4px] border-2 border-[#111111] bg-white p-3 text-sm text-[#111111]"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-[4px] border-2 border-[#111111] bg-[#F4F4F5] px-3.5 py-3">
          <input
            type="checkbox"
            checked={gameForm.aktif}
            onChange={(e) => setGameForm((f) => ({ ...f, aktif: e.target.checked }))}
            className="h-4 w-4 accent-[#111111]"
          />
          <div>
            <p className="text-sm font-bold text-[#111111]">Game Aktif</p>
          </div>
        </label>
      </FormModal>

      {/* PRODUCT CREATE / EDIT MODAL */}
      <FormModal
        open={productModalOpen}
        chromeTitle={editingProduct ? 'EDIT PRODUK' : 'TAMBAH PRODUK'}
        chromeTone="cyan"
        title={editingProduct ? 'Edit Produk Top-Up' : 'Tambah Produk Top-Up'}
        submitLabel={editingProduct ? 'Simpan Perubahan' : 'Buat Produk'}
        submitting={savingProduct}
        onClose={() => setProductModalOpen(false)}
        onSubmit={handleSaveProduct}
      >
        {productFormErrors.api && (
          <ErrorAlert
            error={productFormErrors.api}
            onDismiss={() => setProductFormErrors((p) => ({ ...p, api: null }))}
          />
        )}

        <div>
          <label
            htmlFor="prod-game"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Game *
          </label>
          <PoolSelect
            id="prod-game"
            ariaLabel="Pilih game untuk produk"
            value={productForm.gameId}
            onChange={(val) => {
              setProductForm((f) => ({ ...f, gameId: val }));
              setProductFormErrors((err) => ({ ...err, gameId: undefined }));
            }}
            placeholder="Pilih Game..."
            className="mt-1.5 w-full"
            options={[
              { value: '', label: 'Pilih Game...' },
              ...allGamesOptions.map((g) => ({
                value: String(g.id),
                label: `${g.nama} (${g.kode})${!g.aktif ? ' [Nonaktif]' : ''}`,
              })),
            ]}
          />
          {productFormErrors.gameId && (
            <p className="mt-1 text-xs font-semibold text-[#0369A1]">{productFormErrors.gameId}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="prod-nama"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Nama Paket Top-Up *
          </label>
          <input
            id="prod-nama"
            type="text"
            value={productForm.nama}
            onChange={(e) => {
              setProductForm((f) => ({ ...f, nama: e.target.value }));
              setProductFormErrors((err) => ({ ...err, nama: undefined }));
            }}
            placeholder="Contoh: 172 Diamonds / 1000 VP"
            className="mt-1.5 h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
          />
          {productFormErrors.nama && (
            <p className="mt-1 text-xs font-semibold text-[#0369A1]">{productFormErrors.nama}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="prod-harga"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Harga (Rp) *
          </label>
          <input
            id="prod-harga"
            type="number"
            min="1"
            step="1"
            value={productForm.harga}
            onChange={(e) => {
              setProductForm((f) => ({ ...f, harga: e.target.value }));
              setProductFormErrors((err) => ({ ...err, harga: undefined }));
            }}
            placeholder="28000"
            className="font-mono-tabular mt-1.5 h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
          />
          {productFormErrors.harga && (
            <p className="mt-1 text-xs font-semibold text-[#0369A1]">{productFormErrors.harga}</p>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-[4px] border-2 border-[#111111] bg-[#F7FAFF] px-3.5 py-3">
          <input
            type="checkbox"
            checked={productForm.aktif}
            onChange={(e) => setProductForm((f) => ({ ...f, aktif: e.target.checked }))}
            className="h-4 w-4 accent-[#0369A1]"
          />
          <p className="text-sm font-bold text-[#111111]">Produk Aktif</p>
        </label>
      </FormModal>

      {/* DELETE CONFIRMATION MODAL */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.type === 'game' ? 'Hapus Game?' : 'Hapus Produk Top-Up?'}
        description={
          deleteTarget?.type === 'game'
            ? `Hapus game "${deleteTarget.item.nama}"?`
            : deleteTarget
              ? `Hapus produk "${deleteTarget.item.nama}"?`
              : ''
        }
        confirmLabel="Hapus Sekarang"
        tone="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
