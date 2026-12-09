import { STATUS_CONFIG } from '../lib/format.js';

export default function StatusBadge({ status, size = 'md', tilted = false, className = '' }) {
  const cfg = STATUS_CONFIG[status] || {
    label: status || 'UNKNOWN',
    bgClass: 'bg-[#D4D4D8] text-[#111111] border-[#111111]',
  };

  const sizeClass =
    size === 'sm'
      ? 'px-2 py-0.5 text-[10px] gap-1.5'
      : size === 'lg'
        ? 'px-3 py-1 text-xs gap-2'
        : 'px-2.5 py-0.5 text-[11px] gap-1.5';

  return (
    <span
      style={tilted ? { transform: 'rotate(-4deg)' } : undefined}
      className={`font-mono-tabular inline-flex items-center whitespace-nowrap rounded-[3px] border-2 font-bold tracking-[0.05em] uppercase shadow-[2px_2px_0_#111111] ${cfg.bgClass} ${sizeClass} ${
        tilted ? 'toy-sticker toy-sticker-interactive' : ''
      } ${className}`}
    >
      <span className="h-[5px] w-[5px] shrink-0 bg-[#111111]" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
