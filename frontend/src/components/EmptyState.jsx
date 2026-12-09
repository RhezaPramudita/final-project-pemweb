import PoolWindow from './PoolWindow.jsx';
import TactileButton from './TactileButton.jsx';

export default function EmptyState({
  chromeTitle = 'HASIL FILTER · 0 BARIS',
  title = 'Tidak ada pesanan cocok dengan filter',
  description = 'Coba ubah kata kunci pencarian atau reset filter untuk menampilkan seluruh data PostgreSQL.',
  actionLabel,
  onAction,
  compact = false,
}) {
  return (
    <PoolWindow
      title={chromeTitle}
      tone="gold"
      compact={compact}
      bodyClassName={`bg-[#F4F4F5] text-center ${compact ? 'px-5 py-7' : 'px-6 py-11'}`}
    >
      <h3 className="text-lg font-extrabold text-[#111111] sm:text-xl">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#3F3F46]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <TactileButton variant="primary" size="md" onClick={onAction}>
            {actionLabel}
          </TactileButton>
        </div>
      )}
    </PoolWindow>
  );
}
