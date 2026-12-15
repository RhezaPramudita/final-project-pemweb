import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  FileDown,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import {
  api,
  ACTION_CONFIG,
  CS_WHATSAPP_NUMBER,
  STATUS_CONFIG,
  MERCHANT_QRIS_INFO,
  downloadInvoicePdf,
  formatDateTime,
  formatPaymentMethod,
  formatRupiah,
  getGameVisualMeta,
  useFeedback,
} from '../lib/core.js';
import {
  BuyerNavbar,
  BuyerFooter,
  QrisPaymentCard,
  CelebrationModal,
} from '../components/Shell.jsx';
import {
  PoolWindow,
  GameLogo,
  StatusBadge,
  TactileButton,
  ErrorAlert,
  LoadingState,
  ToastBanner,
  HeroTilt3D,
  RollingText,
  ScrollReveal,
} from '../components/ui.jsx';
import ConfirmModal from '../components/admin/ConfirmModal.jsx';

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const isBuyer = searchParams.get('mode') === 'buyer';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const {
    toast,
    setToast,
    copiedKey: copied,
    copy: copyText,
  } = useFeedback(
    state?.justCreated ? 'Pesanan berhasil dibuat! Silakan selesaikan pembayaran.' : null
  );
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [remainingSec, setRemainingSec] = useState(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [mismatch, setMismatch] = useState(null);
  const [mismatchOpen, setMismatchOpen] = useState(false);
  const lastMismatchIdRef = useRef('');

  const [pendingAction, setPendingAction] = useState(null);
  const [actionNote, setActionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const seqRef = useRef(0);
  const prevStatusRef = useRef(null);

  const fetchOrder = useCallback(
    async ({ silent = false, signal } = {}) => {
      const seq = ++seqRef.current;
      if (!silent) setLoading(true);
      try {
        const res = await api.getOrderDetail(id, signal);
        if (seq !== seqRef.current) return;
        setOrder(res.data);
        if (!silent) setError(null);
      } catch (err) {
        if (err.name !== 'AbortError' && seq === seqRef.current && !silent) setError(err);
      } finally {
        if (seq === seqRef.current && !silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const c = new AbortController();
    fetchOrder({ signal: c.signal });
    return () => c.abort();
  }, [fetchOrder]);

  // [FITUR] Auto-polling status pesanan & deteksi Error Case Nominal QRIS Tidak Sesuai (tiap 3 detik)
  useEffect(() => {
    const status = order?.status;
    const createdAt = order?.createdAt;
    if (!status || !['MENUNGGU', 'DIPROSES'].includes(status)) return undefined;

    const checkQrisMismatch = async () => {
      if (!isBuyer) return;
      try {
        const qrisHost = `${window.location.protocol}//${window.location.hostname}:3002`;
        const res = await fetch(`${qrisHost}/api/status`);
        if (!res.ok) return;
        const data = await res.json();
        const createdMs = new Date(createdAt).getTime();
        const hit = (data.events || []).find(
          (ev) =>
            ev.status === 'NO_MATCHING_ORDER' &&
            Number(ev.amount) > 0 &&
            new Date(ev.timestamp).getTime() >= createdMs
        );
        if (hit && hit.id !== lastMismatchIdRef.current) {
          lastMismatchIdRef.current = hit.id;
          setMismatch(hit);
          setMismatchOpen(true);
        }
      } catch {
        // QRIS listener sedang tidak aktif — abaikan tanpa mengganggu halaman
      }
    };

    const onFocus = () => {
      fetchOrder({ silent: true });
      checkQrisMismatch();
    };

    window.addEventListener('focus', onFocus);
    const poll = window.setInterval(() => {
      fetchOrder({ silent: true });
      checkQrisMismatch();
    }, 3000);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(poll);
    };
  }, [order?.status, order?.createdAt, isBuyer, fetchOrder]);

  // [FITUR] Memicu Pop-up Pembayaran Berhasil otomatis saat status berubah jadi SELESAI
  useEffect(() => {
    if (!order?.status) return;
    if (
      isBuyer &&
      ['MENUNGGU', 'DIPROSES'].includes(prevStatusRef.current) &&
      order.status === 'SELESAI'
    ) {
      setSuccessOpen(true);
    }
    prevStatusRef.current = order.status;
  }, [order?.status, isBuyer]);

  useEffect(() => {
    if (!order?.createdAt || !['MENUNGGU', 'DIPROSES'].includes(order.status)) {
      setRemainingSec(null);
      return undefined;
    }
    const deadline = new Date(order.createdAt).getTime() + 3 * 3600 * 1000;
    const tick = () => setRemainingSec(Math.max(0, Math.floor((deadline - Date.now()) / 1000)));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [order?.createdAt, order?.status]);

  const totalUnits = useMemo(
    () => (order?.items || []).reduce((s, i) => s + Number(i.jumlah || 0), 0),
    [order]
  );
  const countdown = useMemo(() => {
    if (remainingSec === null) return null;
    return `${Math.floor(remainingSec / 3600)} Jam ${Math.floor((remainingSec % 3600) / 60)} Menit ${remainingSec % 60} Detik`;
  }, [remainingSec]);

  // [FITUR] Transisi status pesanan oleh Admin (PATCH /api/orders/:id/status) & hapus pesanan
  const handleTransition = async () => {
    if (!pendingAction || !order) return;
    setSubmitting(true);
    try {
      const res = await api.transitionOrderStatus(order.id, {
        action: pendingAction,
        keterangan: actionNote.trim() || undefined,
      });
      setOrder(res.data);
      setToast(
        `Status diubah menjadi ${STATUS_CONFIG[res.data.status]?.titleCase || res.data.status}.`
      );
      setPendingAction(null);
      setActionNote('');
    } catch (err) {
      setError(err);
      setPendingAction(null);
      fetchOrder({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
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

  const wrap = (body) =>
    isBuyer ? (
      <div className="madt-hero-canvas flex min-h-dvh flex-col text-[#111111]">
        <BuyerNavbar activeTab="track" />
        <div className="flex-1">{body}</div>
        <BuyerFooter />
      </div>
    ) : (
      body
    );

  if (loading && !order)
    return wrap(
      <div className="mx-auto max-w-[1440px] px-4 py-8">
        <LoadingState label="MEMUAT DETAIL PESANAN..." />
      </div>
    );
  if (!order && error)
    return wrap(
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-8">
        <Link to="/" className="font-mono-tabular text-xs font-bold text-[#0369A1] hover:underline">
          &lt;- Kembali
        </Link>
        <ErrorAlert error={error} onRetry={() => fetchOrder()} />
      </div>
    );
  if (!order)
    return wrap(
      <div className="mx-auto max-w-[1440px] px-4 py-8">
        <LoadingState label="MEMUAT DETAIL PESANAN..." />
      </div>
    );

  const isWaiting = order.status === 'MENUNGGU';
  const isProcessing = order.status === 'DIPROSES';
  const isDone = order.status === 'SELESAI';
  const isRefund = order.status === 'REFUND';
  const isCancelled = order.status === 'DIBATALKAN' || isRefund;
  const firstItem = (order.items || [])[0] || null;
  const firstMeta = getGameVisualMeta(firstItem?.produk?.game);

  // [FITUR] Tampilan Invoice Pembeli (QRIS Statis, Unduh PDF, Pop-up Sukses & Error Nominal Salah)
  if (isBuyer) {
    const steps = [
      {
        title: 'Transaksi Dibuat',
        desc: 'Transaksi berhasil dibuat',
        state: 'done',
        icon: Check,
      },
      {
        title: 'Pembayaran',
        desc: isWaiting
          ? 'Silakan lakukan pembayaran QRIS'
          : isProcessing
            ? 'Pesanan sedang diproses'
            : isDone
              ? 'Pembayaran terverifikasi'
              : isRefund
                ? 'Dana di-refund'
                : 'Pembayaran dibatalkan',
        state: isWaiting || isProcessing ? 'active' : isDone ? 'done' : 'cancel',
        icon: Wallet,
      },
      {
        title: isRefund ? 'Refund' : isCancelled ? 'Dibatalkan' : 'Transaksi Selesai',
        desc: isDone
          ? 'Top-up selesai dikirim'
          : isProcessing
            ? 'Sedang dikirim ke akunmu'
            : isRefund
              ? 'Pesanan di-refund'
              : isCancelled
                ? 'Pesanan dibatalkan'
                : 'Menunggu pembayaran',
        state: isDone ? 'done' : isCancelled ? 'cancel' : 'idle',
        icon: CheckCircle2,
      },
    ];
    const waText = encodeURIComponent(
      mismatch
        ? `Halo Admin MADTPEDIA, saya salah transfer nominal QRIS untuk invoice ${order.kodePesanan}. Tagihan ${formatRupiah(order.totalHarga)}, tetapi yang terkirim ${formatRupiah(mismatch.amount)}. Mohon bantuannya.`
        : `Halo Admin MADTPEDIA, saya sudah bayar QRIS untuk invoice ${order.kodePesanan} (${formatRupiah(order.totalHarga)}).`
    );
    const mismatchDiff = mismatch ? Number(mismatch.amount) - Number(order.totalHarga) : 0;

    return wrap(
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="rolling-link font-mono-tabular text-xs font-bold text-[#0369A1] hover:underline"
          >
            <RollingText>&lt;- Kembali ke Etalase</RollingText>
          </Link>
          <div className="flex flex-wrap gap-2">
            <TactileButton variant="primary" size="sm" onClick={() => downloadInvoicePdf(order)}>
              <FileDown className="h-3.5 w-3.5" />
              <span>Unduh PDF</span>
            </TactileButton>
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={() => copyText('code', order.kodePesanan, 'Nomor invoice')}
            >
              {copied === 'code' ? 'Tersalin' : 'Salin Invoice'}
            </TactileButton>
            <TactileButton
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => fetchOrder()}
            >
              {loading ? 'Memuat...' : 'Cek Status'}
            </TactileButton>
          </div>
        </div>

        <ToastBanner message={toast} onDismiss={() => setToast(null)} />

        <div className="overflow-hidden rounded-[22px] border-2 border-[#111111] bg-white shadow-[6px_6px_0_#0369A1]">
          <div className="border-b-2 border-[#111111] bg-[#F7FAFF] px-5 py-6 sm:px-8">
            <p className="text-xs font-extrabold tracking-[0.06em] text-[#0369A1] uppercase">
              Progress Transaksi
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {steps.map(({ title, desc, state: st, icon: Icon }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 sm:flex-col sm:items-center sm:text-center"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${
                      st === 'done'
                        ? 'border-[#111111] bg-[#00CCFF] text-[#111111] shadow-[2px_2px_0_#111111]'
                        : st === 'active' || st === 'cancel'
                          ? 'border-[#111111] bg-[#0369A1] text-white shadow-[2px_2px_0_#00CCFF]'
                          : 'border-[#D4D4D8] bg-white text-[#71717A]'
                    }`}
                  >
                    {st === 'done' ? (
                      <Check className="h-5 w-5" strokeWidth={3} />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-sm font-extrabold ${st === 'done' || st === 'active' ? 'text-[#0369A1]' : 'text-[#52525B]'}`}
                    >
                      {title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52525B]">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-7 bg-white p-5 sm:p-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              {isWaiting && countdown && (
                <div className="inline-flex items-center gap-2 rounded-[10px] border-2 border-[#111111] bg-[#0369A1] px-4 py-2 text-xs font-extrabold text-white shadow-[2px_2px_0_#00CCFF]">
                  <Clock className="h-4 w-4 text-[#00CCFF]" />
                  <span className="font-mono-tabular">{countdown}</span>
                </div>
              )}

              <div className="rounded-[16px] border-2 border-[#E4E4E7] bg-[#F7FAFF] p-4">
                <div className="flex items-start gap-4">
                  <img
                    src={firstMeta.cardArt}
                    alt=""
                    className="h-24 w-20 shrink-0 rounded-[12px] border-2 border-[#111111] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-[#0369A1] uppercase">
                      Informasi Akun
                    </p>
                    <p className="mt-1 truncate text-sm font-extrabold">
                      {firstItem?.produk?.game?.nama || 'MADTPEDIA'}
                    </p>
                    <p className="truncate text-xs font-bold text-[#0369A1]">
                      {firstItem?.produk?.nama}
                    </p>
                    <dl className="mt-2 space-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#52525B]">Pembeli</dt>
                        <dd className="truncate font-bold">{order.namaPembeli}</dd>
                      </div>
                      {firstItem?.gameUserId && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-[#52525B]">ID</dt>
                          <dd className="font-mono-tabular font-bold">{firstItem.gameUserId}</dd>
                        </div>
                      )}
                      {firstItem?.gameZoneId && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-[#52525B]">Server</dt>
                          <dd className="font-mono-tabular font-bold">{firstItem.gameZoneId}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-[14px] border-2 border-[#E4E4E7] bg-white">
                <button
                  type="button"
                  onClick={() => setDetailsOpen((v) => !v)}
                  className="flex w-full items-center justify-between border-b border-[#E4E4E7] bg-[#F7FAFF] px-4 py-3 text-xs font-extrabold"
                >
                  <span>Rincian Pembayaran</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#0369A1] transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {detailsOpen && (
                  <div className="space-y-2.5 p-4 text-xs">
                    {(order.items || []).map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between gap-3 border-b border-[#E4E4E7] pb-2 last:border-b-0 last:pb-0"
                      >
                        <div>
                          <p className="font-bold">{item.produk?.nama}</p>
                          <p className="font-mono-tabular text-[11px] text-[#52525B]">
                            {item.jumlah}x @ {formatRupiah(item.hargaSatuan)}
                          </p>
                        </div>
                        <span className="font-mono-tabular font-bold">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-[#E4E4E7] pt-2 text-[#52525B]">
                      <span>Biaya Admin</span>
                      <span className="font-mono-tabular font-bold text-[#0369A1]">Rp 0</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-[14px] border-2 border-[#0369A1] bg-[#F0FBFF] px-4 py-3.5">
                <span className="text-sm font-extrabold">Total Pembayaran</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-lg font-extrabold text-[#0369A1]">
                    {formatRupiah(order.totalHarga)}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('amt', order.totalHarga, 'Nominal')}
                    aria-label="Salin nominal"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border-2 border-[#0369A1] bg-white text-[#0369A1] hover:bg-[#0369A1] hover:text-white"
                  >
                    {copied === 'amt' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-[16px] border-2 border-[#E4E4E7] bg-white p-5 sm:p-6 lg:col-span-7">
              <p className="text-xs font-bold text-[#52525B]">Metode Pembayaran</p>
              <p className="mt-0.5 text-base font-extrabold">
                {order.metodeBayar === 'QRIS'
                  ? `QRIS (All Payment · ${MERCHANT_QRIS_INFO.name})`
                  : formatPaymentMethod(order.metodeBayar)}
              </p>

              <dl className="mt-4 space-y-2.5 border-y-2 border-[#E4E4E7] py-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#52525B]">Nomor Invoice</dt>
                  <dd className="flex items-center gap-2">
                    <span className="font-mono-tabular font-extrabold">{order.kodePesanan}</span>
                    <button
                      type="button"
                      onClick={() => copyText('code', order.kodePesanan, 'Nomor invoice')}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#D4D4D8] bg-[#F7FAFF] text-[#0369A1]"
                    >
                      {copied === 'code' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#52525B]">Status Pembayaran</dt>
                  <dd>
                    <StatusBadge status={order.status} size="sm" />
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#52525B]">Penerima QRIS</dt>
                  <dd className="font-mono-tabular font-bold text-[#0369A1]">
                    {MERCHANT_QRIS_INFO.name} · {MERCHANT_QRIS_INFO.nmid}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#52525B]">Waktu Transaksi</dt>
                  <dd className="font-mono-tabular text-[#3F3F46]">
                    {formatDateTime(order.createdAt)}
                  </dd>
                </div>
              </dl>

              {isWaiting ? (
                <>
                  {mismatch && (
                    <div
                      role="alert"
                      className="mt-5 rounded-[14px] border-2 border-[#111111] bg-[#F0FBFF] p-4 shadow-[3px_3px_0_#0369A1]"
                    >
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[#111111] bg-[#0369A1] text-white">
                          <AlertTriangle className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1 text-left">
                          <p className="text-xs font-extrabold text-[#0369A1] uppercase">
                            Pembayaran Tidak Sesuai Invoice
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#111111]">
                            Dana masuk{' '}
                            <strong className="font-mono-tabular">
                              {formatRupiah(mismatch.amount)}
                            </strong>
                            , tidak cocok dengan tagihan{' '}
                            <strong className="font-mono-tabular text-[#0369A1]">
                              {formatRupiah(order.totalHarga)}
                            </strong>{' '}
                            (
                            {mismatchDiff < 0
                              ? `kurang ${formatRupiah(Math.abs(mismatchDiff))}`
                              : `lebih ${formatRupiah(mismatchDiff)}`}
                            ). Silakan ulangi pembayaran dengan nominal persis sesuai invoice.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setMismatch(null)}
                              className="min-h-[34px] rounded-[8px] border-2 border-[#111111] bg-[#00CCFF] px-3 text-[11px] font-extrabold text-[#111111]"
                            >
                              Ulangi Pembayaran
                            </button>
                            <button
                              type="button"
                              onClick={() => setMismatchOpen(true)}
                              className="min-h-[34px] rounded-[8px] border-2 border-[#0369A1] bg-white px-3 text-[11px] font-extrabold text-[#0369A1]"
                            >
                              Detail Selisih
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  <QrisPaymentCard
                    order={order}
                    waHref={`https://wa.me/${CS_WHATSAPP_NUMBER}?text=${waText}`}
                    onRefreshStatus={() => fetchOrder()}
                    onToast={setToast}
                  />
                </>
              ) : isProcessing ? (
                <div className="mt-6 rounded-[14px] border-2 border-[#0369A1] bg-[#F0FBFF] p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#111111] bg-[#38BDF8] shadow-[2px_2px_0_#111111]">
                    <Clock className="h-7 w-7" />
                  </div>
                  <h2 className="mt-3 text-lg font-extrabold">Pesanan Sedang Diproses</h2>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Pembayaran diterima. Admin sedang menyelesaikan pengiriman top-up untuk{' '}
                    {order.kodePesanan}.
                  </p>
                </div>
              ) : isDone ? (
                <div className="mt-6 rounded-[14px] border-2 border-[#0369A1] bg-[#F0FBFF] p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#111111] bg-[#00CCFF] shadow-[2px_2px_0_#111111]">
                    <Check className="h-8 w-8" strokeWidth={3} />
                  </div>
                  <h2 className="mt-3 text-lg font-extrabold">
                    Pembayaran Diterima &amp; Selesai!
                  </h2>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Pesanan {order.kodePesanan} sudah selesai diproses ke akun tujuanmu.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(order)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border-2 border-[#111111] bg-white px-4 text-xs font-extrabold text-[#111111] hover:bg-[#E0F2FE]"
                    >
                      <FileDown className="h-4 w-4 text-[#0369A1]" />
                      <span>Unduh Invoice PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSuccessOpen(true)}
                      className="min-h-[42px] rounded-[10px] border-2 border-[#0369A1] bg-white px-4 text-xs font-extrabold text-[#0369A1] hover:bg-[#0369A1] hover:text-white"
                    >
                      Lihat Pop-Up Bukti
                    </button>
                    <Link
                      to="/"
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-5 text-xs font-extrabold shadow-[2px_2px_0_#111111] hover:bg-[#7DD3FC]"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>Pesan Lagi</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-[14px] border-2 border-[#0369A1] bg-[#F7FAFF] p-6 text-center">
                  <h2 className="text-lg font-extrabold">
                    {isRefund ? 'Pesanan Di-Refund' : 'Pesanan Dibatalkan'}
                  </h2>
                  <Link
                    to="/"
                    className="mt-4 inline-flex min-h-[42px] items-center rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-5 text-xs font-extrabold"
                  >
                    Kembali ke Etalase
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Shared Payment Mismatch Error Pop-Up */}
        <CelebrationModal
          open={mismatchOpen && Boolean(mismatch)}
          variant="error"
          badge="INVOICE TIDAK SESUAI"
          title="Nominal Pembayaran Tidak Sesuai!"
          subtitle="Pembayaran yang diterima tidak cocok dengan tagihan invoice. Silakan lakukan pembayaran ulang dengan nominal persis sesuai tagihan."
          rows={
            mismatch
              ? [
                  { label: 'Nomor Invoice', value: order.kodePesanan, mono: true },
                  {
                    label: 'Tagihan Seharusnya',
                    value: formatRupiah(order.totalHarga),
                    mono: true,
                    accent: true,
                  },
                  { label: 'Nominal Diterima', value: formatRupiah(mismatch.amount), mono: true },
                  {
                    label: 'Selisih',
                    value:
                      mismatchDiff < 0
                        ? `Kurang ${formatRupiah(Math.abs(mismatchDiff))}`
                        : `Lebih ${formatRupiah(mismatchDiff)}`,
                    mono: true,
                  },
                  { label: 'Status Pesanan', value: 'Menunggu Pembayaran Ulang' },
                ]
              : []
          }
          totalLabel="Nominal Wajib Dibayar"
          totalValue={formatRupiah(order.totalHarga)}
          primaryLabel="Ulangi Pembayaran"
          onPrimary={() => {
            setMismatchOpen(false);
            setToast(`Silakan bayar ulang tepat ${formatRupiah(order.totalHarga)} via QRIS.`);
          }}
          secondaryLabel="Hubungi Admin (WA)"
          onSecondary={() =>
            window.open(
              `https://wa.me/${CS_WHATSAPP_NUMBER}?text=${waText}`,
              '_blank',
              'noopener,noreferrer'
            )
          }
          onClose={() => setMismatchOpen(false)}
        />

        {/* Shared Payment Success Pop-Up */}
        <CelebrationModal
          open={successOpen}
          badge="TRANSAKSI SELESAI"
          title="Pembayaran Berhasil!"
          subtitle="Pembayaran telah diterima dan pesanan top-up selesai diproses ke akun tujuanmu."
          rows={[
            { label: 'Nomor Invoice', value: order.kodePesanan, mono: true },
            { label: 'Pembeli', value: order.namaPembeli },
            {
              label: 'Produk',
              value: `${firstItem?.produk?.game?.nama || 'Game'} · ${firstItem?.produk?.nama || ''}`,
            },
            firstItem?.gameUserId && {
              label: 'Akun Tujuan',
              value: `${firstItem.gameUserId}${firstItem.gameZoneId ? ` (${firstItem.gameZoneId})` : ''}`,
              mono: true,
            },
            {
              label: 'Pembayaran',
              value:
                order.metodeBayar === 'QRIS'
                  ? `QRIS · ${MERCHANT_QRIS_INFO.name}`
                  : formatPaymentMethod(order.metodeBayar),
              accent: true,
            },
            {
              label: 'Waktu',
              value: formatDateTime(order.updatedAt || order.createdAt),
              mono: true,
            },
          ]}
          totalLabel="Total Dibayar"
          totalValue={formatRupiah(order.totalHarga)}
          primaryLabel="Pesan Lagi"
          onPrimary={() => {
            setSuccessOpen(false);
            navigate('/');
          }}
          secondaryLabel="Lihat Invoice"
          onClose={() => setSuccessOpen(false)}
        />
      </div>
    );
  }

  // [FITUR] Tampilan Detail Pesanan Admin (Rincian Item, Tombol Aksi Status, & Timeline LogPesanan)
  const allowedActions = order.allowedActions || [];
  const canDelete = ['MENUNGGU', 'DIBATALKAN'].includes(order.status);
  const actMeta = pendingAction ? ACTION_CONFIG[pendingAction] : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/orders"
          className="rolling-link font-mono-tabular text-xs font-bold text-[#0369A1] hover:underline"
        >
          <RollingText>&lt;- Daftar Pesanan</RollingText>
        </Link>
        <div className="flex flex-wrap gap-2">
          <TactileButton variant="primary" size="sm" onClick={() => downloadInvoicePdf(order)}>
            <FileDown className="h-3.5 w-3.5" />
            <span>Unduh PDF</span>
          </TactileButton>
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => copyText('code', order.kodePesanan, 'Kode pesanan')}
          >
            {copied === 'code' ? 'Tersalin' : 'Salin Kode'}
          </TactileButton>
          <TactileButton
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={() => fetchOrder()}
          >
            {loading ? 'Memuat...' : 'Muat Ulang'}
          </TactileButton>
        </div>
      </div>

      <ToastBanner message={toast} onDismiss={() => setToast(null)} />

      <ScrollReveal index={0}>
        <HeroTilt3D maxTilt={2.4}>
          <PoolWindow
            title={`TIKET PESANAN · ${order.kodePesanan}`}
            tone="cyan"
            shadow="cyan"
            darkBody
            showDot={false}
            bodyClassName="bg-[#111111]"
          >
            <div className="flex flex-col justify-between gap-5 p-5 sm:p-7 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-2xl text-white sm:text-4xl">
                    {order.kodePesanan}
                  </h1>
                  <StatusBadge status={order.status} size="md" tilted />
                </div>
                <p className="font-mono-tabular mt-2 text-xs text-[#D4D4D8]">
                  {formatDateTime(order.createdAt)} · {totalUnits} unit
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-display text-3xl text-[#00CCFF]">
                  {formatRupiah(order.totalHarga).toUpperCase()}
                </p>
                {allowedActions.map((act) => {
                  const cfg = ACTION_CONFIG[act] || { label: act, tone: 'neutral' };
                  return (
                    <TactileButton
                      key={act}
                      variant={cfg.tone === 'cyan' ? 'primary' : 'danger'}
                      size="md"
                      disabled={submitting}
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
              </div>
            </div>

            <div className="grid grid-cols-1 divide-y-2 divide-[#111111] border-t-2 border-[#111111] bg-white text-[#111111] sm:grid-cols-2 sm:divide-x-2 lg:grid-cols-4 lg:divide-y-0">
              {[
                ['NAMA PEMBELI', order.namaPembeli],
                ['KONTAK', order.kontakPembeli],
                ['METODE BAYAR', formatPaymentMethod(order.metodeBayar)],
                ['CATATAN', order.catatan || '-'],
              ].map(([l, v]) => (
                <div key={l} className="p-4">
                  <p className="font-mono-tabular text-[10px] font-bold text-[#52525B] uppercase">
                    {l}
                  </p>
                  <p className="mt-1 text-sm font-bold">{v}</p>
                </div>
              ))}
            </div>
          </PoolWindow>
        </HeroTilt3D>
      </ScrollReveal>

      {error && (
        <div className="mt-5">
          <ErrorAlert error={error} onDismiss={() => setError(null)} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <ScrollReveal index={1} className="lg:col-span-7">
          <PoolWindow title="RINCIAN ITEM" tone="white" showDot={false} bodyClassName="p-5">
            <div className="overflow-x-auto rounded-[4px] border-2 border-[#111111]">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#111111] font-mono-tabular text-[10px] text-white uppercase">
                    <th className="px-4 py-2.5">Produk</th>
                    <th className="px-3 py-2.5">Akun</th>
                    <th className="px-3 py-2.5 text-center">Qty</th>
                    <th className="px-4 py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {(order.items || []).map((item) => (
                    <tr key={item.id} className="bg-white">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <GameLogo
                            code={item.produk?.game?.kode}
                            name={item.produk?.game?.nama}
                            size="sm"
                            shadow={false}
                          />
                          <div>
                            <p className="font-bold">{item.produk?.nama}</p>
                            <p className="font-mono-tabular text-[11px] text-[#52525B]">
                              {item.produk?.game?.nama} · Stok kini:{' '}
                              <strong className="text-[#0369A1]">{item.produk?.stok ?? '-'}</strong>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono-tabular px-3 py-3 text-xs">
                        {item.gameUserId}
                        {item.gameZoneId ? ` (${item.gameZoneId})` : ''}
                      </td>
                      <td className="font-mono-tabular px-3 py-3 text-center font-bold">
                        {item.jumlah}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right font-bold">
                        {formatRupiah(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PoolWindow>
        </ScrollReveal>

        <ScrollReveal index={2} className="lg:col-span-5">
          <PoolWindow title="LOG STATUS" tone="blue" showDot={false} bodyClassName="bg-white p-5">
            <ol className="space-y-3">
              {(order.logs || []).map((log) => (
                <li key={log.id} className="flex items-start gap-3">
                  <span
                    className="mt-1 h-3 w-3 shrink-0 border-2 border-[#111111]"
                    style={{
                      backgroundColor: STATUS_CONFIG[log.statusSesudah]?.barColor || '#00CCFF',
                    }}
                  />
                  <div>
                    <p className="font-mono-tabular text-xs font-bold uppercase">
                      {STATUS_CONFIG[log.statusSesudah]?.titleCase || log.aksi}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#52525B]">
                      {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </PoolWindow>
        </ScrollReveal>
      </div>

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={actMeta?.confirmTitle || 'Konfirmasi'}
        description={actMeta?.confirmDesc}
        confirmLabel={actMeta?.label || 'Lanjut'}
        tone={actMeta?.tone || 'cyan'}
        loading={submitting}
        onConfirm={handleTransition}
        onClose={() => !submitting && setPendingAction(null)}
      >
        <input
          type="text"
          value={actionNote}
          onChange={(e) => setActionNote(e.target.value)}
          placeholder="Keterangan log (opsional)..."
          className="h-11 w-full rounded-[4px] border-2 border-[#111111] bg-white px-3 text-sm"
        />
      </ConfirmModal>

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Pesanan?"
        description={`Pesanan ${order.kodePesanan} akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => !deleting && setDeleteOpen(false)}
      />
    </div>
  );
}
