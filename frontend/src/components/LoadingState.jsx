import PoolWindow from './PoolWindow.jsx';

export default function LoadingState({
  variant = 'page',
  label = 'MEMUAT DATA DARI POSTGRESQL...',
}) {
  if (variant === 'cards') {
    return (
      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        aria-busy="true"
        aria-label={label}
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <PoolWindow
            key={idx}
            title={`SLOT 0${idx + 1} · SYNC`}
            tone={idx === 0 ? 'cyan' : idx === 1 ? 'violet' : idx === 2 ? 'gold' : 'mint'}
            compact
            bodyClassName="p-4 space-y-3 bg-white"
          >
            <div className="h-6 w-24 animate-pulse rounded-[3px] bg-[#E4E4E7]" />
            <div className="h-4 w-full animate-pulse rounded-[3px] bg-[#F4F4F5]" />
            <div className="h-3 w-28 animate-pulse rounded-[3px] bg-[#E4E4E7]" />
          </PoolWindow>
        ))}
      </div>
    );
  }

  return (
    <PoolWindow
      title="POSTGRESQL SYNC"
      tone="cyan"
      shadow="cyan"
      darkBody
      role="status"
      aria-live="polite"
      aria-busy="true"
      bodyClassName="bg-[#111111] p-6 space-y-3"
    >
      <p className="font-mono-tabular text-xs font-bold tracking-[0.08em] text-[#00CCFF] uppercase">
        {label}
      </p>
      <div className="space-y-2.5 pt-1">
        <div className="h-3.5 w-full animate-pulse rounded-[3px] bg-[#27272A]" />
        <div className="h-3.5 w-4/5 animate-pulse rounded-[3px] bg-[#A855F7]" />
        <div className="h-3.5 w-11/12 animate-pulse rounded-[3px] bg-[#27272A]" />
        {variant === 'table' && (
          <>
            <div className="h-3.5 w-3/4 animate-pulse rounded-[3px] bg-[#27272A]" />
            <div className="h-3.5 w-5/6 animate-pulse rounded-[3px] bg-[#27272A]" />
          </>
        )}
      </div>
    </PoolWindow>
  );
}
