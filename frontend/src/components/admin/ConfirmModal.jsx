import { useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import PoolWindow from '../PoolWindow.jsx';
import TactileButton from '../TactileButton.jsx';

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'danger',
  loading = false,
  onConfirm,
  onClose,
  children,
}) {
  const prefersReduced = useReducedMotion();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    dialogRef.current?.focus();
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) {
        e.preventDefault();
        onCloseRef.current?.();
      }
    };
    document.addEventListener('keydown', handleKey, true);
    return () => document.removeEventListener('keydown', handleKey, true);
  }, [open, loading]);

  const confirmVariant =
    tone === 'danger' ? 'danger' : tone === 'cyan' || tone === 'lime' ? 'primary' : 'dark';
  const chromeTone = tone === 'danger' ? 'gold' : 'cyan';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !loading && onClose?.()}
            className="fixed inset-0 bg-[#111111]/70"
          />

          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-md outline-none"
          >
            <PoolWindow
              title={tone === 'danger' ? 'KONFIRMASI AKSI BERISIKO' : 'KONFIRMASI TRANSAKSI'}
              tone={chromeTone}
              rightSlot={
                <button
                  type="button"
                  disabled={loading}
                  onClick={onClose}
                  aria-label="Tutup dialog"
                  className="font-mono-tabular flex h-6 w-6 items-center justify-center rounded-[2px] border border-[#111111] bg-white text-xs font-extrabold text-[#111111] hover:bg-[#111111] hover:text-white disabled:opacity-40"
                >
                  X
                </button>
              }
              bodyClassName="bg-white p-5 sm:p-6"
            >
              <h2
                id="confirm-modal-title"
                className="font-display text-2xl leading-tight text-[#111111] uppercase"
              >
                {title}
              </h2>

              {description && (
                <p className="mt-2.5 text-sm leading-relaxed text-[#3F3F46]">{description}</p>
              )}

              {children && <div className="mt-4">{children}</div>}

              <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t-2 border-[#E4E4E7] pt-4">
                <TactileButton
                  variant="secondary"
                  size="sm"
                  disabled={loading}
                  onClick={onClose}
                >
                  {cancelLabel}
                </TactileButton>
                <TactileButton
                  variant={confirmVariant}
                  size="sm"
                  disabled={loading}
                  onClick={onConfirm}
                >
                  {loading ? 'Memproses...' : confirmLabel}
                </TactileButton>
              </div>
            </PoolWindow>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
