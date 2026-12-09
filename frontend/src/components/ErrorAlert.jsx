import { motion, AnimatePresence } from 'framer-motion';
import TactileButton from './TactileButton.jsx';

export default function ErrorAlert({ error, onDismiss, onRetry, actionNode, className = '' }) {
  if (!error) return null;

  const message =
    typeof error === 'string'
      ? error
      : error.message || 'Terjadi kesalahan saat memproses permintaan.';
  const status = typeof error === 'object' && error.status ? error.status : null;
  const code = typeof error === 'object' ? error.code : null;
  const details = typeof error === 'object' ? error.details : null;

  const leftTitle = status ? String(status) : 'ERR';
  const leftSub =
    code === 'INSUFFICIENT_STOCK'
      ? 'ROLLBACK'
      : status === 409
        ? 'CONFLICT'
        : status === 404
          ? 'NOT FOUND'
          : status === 400
            ? 'INVALID'
            : 'ALERT';

  return (
    <AnimatePresence>
      <motion.div
        role="alert"
        aria-live="assertive"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className={`pool-window flex flex-col overflow-hidden sm:flex-row ${className}`}
      >
        <div className="flex shrink-0 flex-row items-center justify-center gap-2 border-b-2 border-[#111111] bg-[#111111] px-5 py-3 text-center sm:min-w-[104px] sm:flex-col sm:gap-0.5 sm:border-r-2 sm:border-b-0 sm:py-4">
          <span className="font-display text-2xl leading-none text-[#FB7185] sm:text-3xl">
            {leftTitle}
          </span>
          <span className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] text-[#A1A1AA] uppercase">
            {leftSub}
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-3 bg-[#FFF1F2] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#9F1239]">
              {code ? `${code}: ` : ''}
              {message}
            </p>

            {details && typeof details === 'object' && (
              <div className="mt-2 flex flex-wrap gap-2">
                {details.namaProduk && (
                  <span className="font-mono-tabular rounded-[3px] border border-[#9F1239]/40 bg-white px-2 py-0.5 text-[11px] text-[#111111]">
                    Produk: <strong>{details.namaProduk}</strong>
                  </span>
                )}
                {details.diminta !== undefined && (
                  <span className="font-mono-tabular rounded-[3px] border border-[#9F1239]/40 bg-white px-2 py-0.5 text-[11px] text-[#111111]">
                    Diminta: <strong>{details.diminta}</strong>
                  </span>
                )}
                {details.tersedia !== undefined && (
                  <span className="font-mono-tabular rounded-[3px] border border-[#9F1239]/40 bg-white px-2 py-0.5 text-[11px] text-[#111111]">
                    Tersedia: <strong>{details.tersedia}</strong>
                  </span>
                )}
                {details.jumlahProduk !== undefined && (
                  <span className="font-mono-tabular rounded-[3px] border border-[#9F1239]/40 bg-white px-2 py-0.5 text-[11px] text-[#111111]">
                    Produk terkait: <strong>{details.jumlahProduk}</strong>
                  </span>
                )}
                {details.jumlahDetailPesanan !== undefined && (
                  <span className="font-mono-tabular rounded-[3px] border border-[#9F1239]/40 bg-white px-2 py-0.5 text-[11px] text-[#111111]">
                    Item pesanan terkait: <strong>{details.jumlahDetailPesanan}</strong>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onRetry && (
              <TactileButton variant="dark" size="sm" onClick={onRetry}>
                Coba Lagi
              </TactileButton>
            )}
            {actionNode}
            {onDismiss && (
              <TactileButton variant="secondary" size="sm" onClick={onDismiss}>
                Tutup
              </TactileButton>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
