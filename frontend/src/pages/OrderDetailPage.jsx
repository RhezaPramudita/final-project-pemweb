import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../lib/api.js';
import {
  ACTION_CONFIG,
  STATUS_CONFIG,
  formatRupiah,
  formatDateTime,
  formatPaymentMethod,
} from '../lib/format.js';
import PoolWindow from '../components/PoolWindow.jsx';
import GameLogo from '../components/GameLogo.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TactileButton from '../components/TactileButton.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ConfirmModal from '../components/admin/ConfirmModal.jsx';
import { HeroTilt3D, RollingText, ScrollReveal } from '../components/InteractionPrimitives.jsx';

const STATE_MACHINE_GUIDE = {
  MENUNGGU:
    'PROSES -> DIPROSES (potong stok atomik) atau BATALKAN -> DIBATALKAN (tanpa ubah stok).',
  DIPROSES:
    'SELESAI -> SELESAI (kunci omzet) atau REFUND -> REFUND (pulihkan stok secara atomik).',
  SELESAI: 'Status final terkunci. Omzet telah tercatat di rekap PostgreSQL.',
  DIBATALKAN: 'Status final terkunci. Pesanan ini masih dapat dihapus dari daftar antrean.',
  REFUND: 'Status final terkunci. Stok seluruh item telah dipulihkan secara atomik.',
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const [pendingAction, setPendingAction] = useState(null);
  const [actionNote, setActionNote] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getOrderDetail(id);
      setOrder(res.data);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleConfirmTransition = async () => {
    if (!pendingAction || !order) return;
    setSubmittingAction(true);
    setError(null);
    try {
      const res = await api.transitionOrderStatus(order.id, {
        action: pendingAction,
        keterangan: actionNote.trim() || undefined,
      });
      setOrder(res.data);
      setToast(`Status pesanan berhasil diubah menjadi ${res.data.status}.`);
      setPendingAction(null);
      setActionNote('');
    } catch (err) {
      setError(err);
      setPendingAction(null);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!order) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteOrder(order.id);
      navigate('/admin/orders', { replace: true });
    } catch (err) {
      setError(err);
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const totalUnits = useMemo(
    () => (order?.items || []).reduce((sum, item) => sum + Number(item.jumlah || 0), 0),
    [order]
  );

  if (loading && !order) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="MEMUAT DETAIL TIKET PESANAN & LOG..." />
      </div>
    );
  }

  if (!order && error) {
    return (
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/admin/orders"
          className="font-mono-tabular inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1] hover:underline"
        >
          &lt;- Kembali ke Daftar Pesanan
        </Link>
        <ErrorAlert error={error} onRetry={fetchOrder} />
      </div>
    );
  }

  const allowedActions = order?.allowedActions || [];
  const canDelete = ['MENUNGGU', 'DIBATALKAN'].includes(order?.status);
  const actionMeta = pendingAction ? ACTION_CONFIG[pendingAction] : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Breadcrumb Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/orders"
          className="rolling-link font-mono-tabular inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1] hover:underline"
        >
          <RollingText>&lt;- Kembali ke Daftar Pesanan</RollingText>
        </Link>
        <TactileButton variant="secondary" size="sm" disabled={loading} onClick={fetchOrder}>
          {loading ? 'Memuat...' : 'Muat Ulang'}
        </TactileButton>
      </div>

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

      {/* Dark Ticket Console Window with 3D Cursor Tilt */}
      <ScrollReveal index={0}>
      <HeroTilt3D maxTilt={2.6}>
      <PoolWindow
        title={`TIKET PESANAN · ${order.kodePesanan}`}
        tone="cyan"
        shadow="cyan"
        darkBody
        showDot={false}
        rightSlot={
          <span className="font-mono-tabular text-[11px] font-bold text-[#111111] uppercase">
            {formatPaymentMethod(order.metodeBayar)} · {totalUnits} UNIT
          </span>
        }
        bodyClassName="bg-[#111111]"
      >
        {/* Top Dark Ticket Header */}
        <div className="flex flex-col justify-between gap-6 p-5 sm:p-7 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3.5">
              <h1 className="font-display text-2xl leading-none text-white sm:text-4xl">
                {order.kodePesanan}
              </h1>
              <StatusBadge status={order.status} size="md" tilted />
            </div>
            <p className="font-mono-tabular mt-2.5 text-xs text-[#A1A1AA]">
              Dibuat {formatDateTime(order.createdAt)} · {(order.items || []).length} produk (
              {totalUnits} unit total)
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center lg:justify-end">
            <div className="sm:text-right">
              <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#A1A1AA] uppercase">
                TOTAL PEMBAYARAN
              </p>
              <p className="font-display mt-1 text-3xl leading-none text-[#00CCFF] sm:text-4xl">
                {formatRupiah(order.totalHarga).toUpperCase()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {allowedActions.map((act) => {
                const cfg = ACTION_CONFIG[act] || { label: act, tone: 'neutral' };
                const btnVariant =
                  cfg.tone === 'cyan'
                    ? 'primary'
                    : cfg.tone === 'danger'
                      ? 'danger'
                      : 'secondary';
                return (
                  <TactileButton
                    key={act}
                    variant={btnVariant}
                    size="md"
                    disabled={submittingAction}
                    onClick={() => {
                      setPendingAction(act);
                      setActionNote('');
                    }}
                  >
                    {cfg.label}
                  </TactileButton>
                );
              })}

              {canDelete && (
                <TactileButton
                  variant="danger"
                  size="md"
                  disabled={deleting}
                  onClick={() => setDeleteOpen(true)}
                >
                  Hapus
                </TactileButton>
              )}

              {allowedActions.length === 0 && !canDelete && (
                <span className="font-mono-tabular rounded-[4px] border border-[#3F3F46] bg-[#1A1A1D] px-3 py-2 text-[11px] font-bold text-[#A1A1AA] uppercase">
                  Status Final Terkunci
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Fused 4-Column White Buyer Rail */}
        <div className="grid grid-cols-1 divide-y-2 divide-[#111111] border-t-2 border-[#111111] bg-white text-[#111111] sm:grid-cols-2 sm:divide-x-2 lg:grid-cols-4 lg:divide-y-0">
          <div className="p-4">
            <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#52525B] uppercase">
              NAMA PEMBELI
            </p>
            <p className="mt-1 text-sm font-bold text-[#111111]">{order.namaPembeli}</p>
          </div>
          <div className="p-4">
            <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#52525B] uppercase">
              KONTAK PEMBELI
            </p>
            <p className="font-mono-tabular mt-1 text-sm font-bold text-[#111111]">
              {order.kontakPembeli}
            </p>
          </div>
          <div className="p-4">
            <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#52525B] uppercase">
              METODE BAYAR
            </p>
            <p className="mt-1 text-sm font-bold text-[#111111]">
              {formatPaymentMethod(order.metodeBayar)}
            </p>
          </div>
          <div className="p-4">
            <p className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[#52525B] uppercase">
              CATATAN PEMBELI
            </p>
            <p className="mt-1 text-sm font-semibold text-[#111111]">
              {order.catatan ? `"${order.catatan}"` : 'Tidak ada catatan'}
            </p>
          </div>
        </div>
      </PoolWindow>
      </HeroTilt3D>
      </ScrollReveal>

      {/* Split 409 ROLLBACK / Error Alert */}
      {error && (
        <div className="mt-5">
          <ErrorAlert
            error={error}
            onDismiss={() => setError(null)}
            actionNode={
              error.code === 'INSUFFICIENT_STOCK' ? (
                <TactileButton variant="dark" size="sm" to="/admin/catalog">
                  Tambah Stok di Katalog
                </TactileButton>
              ) : null
            }
          />
        </div>
      )}

      {/* Bottom 2-Column Split: RINCIAN ITEM (Left 7 cols) + LOG STATUS (Right 5 cols) */}
      <div className="mt-6 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left: RINCIAN ITEM */}
        <ScrollReveal index={1} className="lg:col-span-7">
        <PoolWindow
          title={`RINCIAN ITEM PESANAN · ${(order.items || []).length} BARIS`}
          tone="white"
          showDot={false}
          className="flex h-full flex-col"
          bodyClassName="flex flex-1 flex-col p-5"
        >
          <h2 className="font-display text-2xl leading-none text-[#111111] uppercase">
            RINCIAN ITEM
          </h2>

          <div className="mt-4 overflow-hidden rounded-[4px] border-2 border-[#111111]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#111111] font-mono-tabular text-[10px] font-bold tracking-[0.06em] text-white uppercase">
                    <th className="px-4 py-2.5">Produk</th>
                    <th className="px-3 py-2.5">Akun Tujuan</th>
                    <th className="px-3 py-2.5 text-center">Qty</th>
                    <th className="px-3 py-2.5 text-right">Harga</th>
                    <th className="px-4 py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="hover-dim-list divide-y divide-[#E4E4E7]">
                  {(order.items || []).map((item) => (
                    <tr key={item.id} className="hover-dim-item bg-white">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <GameLogo
                            code={item.produk?.game?.kode}
                            name={item.produk?.game?.nama}
                            size="sm"
                            shadow={false}
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-[#111111]">{item.produk?.nama}</p>
                            <p className="font-mono-tabular text-[11px] text-[#52525B]">
                              {item.produk?.game?.kode || item.produk?.game?.nama} · Stok kini:{' '}
                              {item.produk?.stok}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="font-mono-tabular px-3 py-3.5 text-xs font-medium text-[#3F3F46]">
                        {item.gameUserId}
                        {item.gameZoneId ? ` (${item.gameZoneId})` : ''}
                      </td>

                      <td className="font-mono-tabular px-3 py-3.5 text-center font-bold text-[#111111]">
                        {item.jumlah}
                      </td>

                      <td className="font-mono-tabular px-3 py-3.5 text-right text-xs text-[#3F3F46]">
                        {formatRupiah(item.hargaSatuan)}
                      </td>

                      <td className="font-mono-tabular px-4 py-3.5 text-right font-bold text-[#111111]">
                        {formatRupiah(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#111111] text-white">
                    <td
                      colSpan={4}
                      className="font-mono-tabular px-4 py-3 text-xs font-bold tracking-[0.06em] uppercase"
                    >
                      TOTAL PESANAN ({totalUnits} UNIT)
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right text-sm font-bold text-[#00CCFF]">
                      {formatRupiah(order.totalHarga)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </PoolWindow>
        </ScrollReveal>

        {/* Right: LOG STATUS & STATE MACHINE */}
        <ScrollReveal index={2} className="lg:col-span-5">
        <PoolWindow
          title="LOG PESANAN · STATE MACHINE"
          tone="violet"
          showDot={false}
          className="flex h-full flex-col"
          bodyClassName="flex flex-1 flex-col justify-between gap-5 p-5"
        >
          <div>
            <h2 className="font-display text-2xl leading-none text-[#111111] uppercase">
              LOG STATUS
            </h2>

            <ol className="hover-dim-list mt-4 space-y-4">
              {(order.logs || []).map((log, idx) => {
                const isLast = idx === (order.logs || []).length - 1;
                const dotBg = STATUS_CONFIG[log.statusSesudah]?.barColor || '#00CCFF';
                return (
                  <li key={log.id} className="hover-dim-item relative flex gap-3">
                    {!isLast && (
                      <span
                        className="absolute left-[5px] top-4 h-[calc(100%+12px)] w-[2px] bg-[#111111]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className="mt-1 h-3 w-3 shrink-0 border-2 border-[#111111]"
                      style={{ backgroundColor: dotBg }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-tabular text-xs font-bold text-[#111111] uppercase">
                        {log.aksi}
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-[11px] text-[#52525B]">
                        {log.statusSebelum ? `${log.statusSebelum} -> ` : 'Status awal -> '}
                        {log.statusSesudah} · {formatDateTime(log.createdAt)}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#3F3F46]">{log.keterangan}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="rounded-[4px] border-2 border-[#111111] bg-[#F4F4F5] p-3.5">
            <p className="font-mono-tabular text-[11px] font-bold tracking-[0.06em] text-[#7E22CE] uppercase">
              TRANSISI VALID DARI {order.status}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#111111]">
              {STATE_MACHINE_GUIDE[order.status] || STATUS_CONFIG[order.status]?.description}
            </p>
          </div>
        </PoolWindow>
        </ScrollReveal>
      </div>

      {/* Transition Confirmation Modal */}
      <ConfirmModal
        open={Boolean(pendingAction)}
        title={actionMeta?.confirmTitle || 'Konfirmasi Transisi'}
        description={actionMeta?.confirmDesc}
        confirmLabel={actionMeta?.label || 'Jalankan'}
        tone={actionMeta?.tone || 'cyan'}
        loading={submittingAction}
        onConfirm={handleConfirmTransition}
        onClose={() => !submittingAction && setPendingAction(null)}
      >
        <div>
          <label
            htmlFor="transition-note"
            className="font-mono-tabular block text-[11px] font-bold tracking-[0.06em] text-[#111111] uppercase"
          >
            Keterangan Log (Opsional)
          </label>
          <input
            id="transition-note"
            type="text"
            value={actionNote}
            onChange={(e) => setActionNote(e.target.value)}
            placeholder="Kosongkan untuk memakai keterangan default server..."
            className="mt-1.5 h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm text-[#111111]"
          />
        </div>
      </ConfirmModal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={deleteOpen}
        title="Hapus Pesanan?"
        description={`Pesanan ${order.kodePesanan} milik ${order.namaPembeli} akan dihapus permanen beserta seluruh detail item dan log-nya.`}
        confirmLabel="Ya, Hapus Permanen"
        tone="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteOpen(false)}
      />
    </div>
  );
}
