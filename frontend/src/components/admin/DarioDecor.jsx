import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/* Smooth ease-out counter for real PostgreSQL KPI numbers */
export function AnimatedNumber({ value = 0, format = (n) => String(Math.round(n)), className = '' }) {
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(Number(value) || 0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (prefersReduced) {
      setDisplayValue(target);
      return undefined;
    }

    let frameId;
    const startVal = displayValue;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.01) {
      setDisplayValue(target);
      return undefined;
    }

    const duration = 380;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startVal + diff * eased);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, prefersReduced]);

  return <span className={`tabular-nums-clean ${className}`}>{format(Math.round(displayValue))}</span>;
}

/* ToyFight tilted tactile stamp badge */
export function ToyStamp({
  children,
  tone = 'violet',
  tilt = -3,
  onDark = false,
  className = '',
}) {
  const toneClass =
    tone === 'cyan'
      ? 'bg-[#00CCFF] text-[#111111]'
      : tone === 'gold'
        ? 'bg-[#FBBF24] text-[#111111]'
        : tone === 'mint'
          ? 'bg-[#34D399] text-[#111111]'
          : 'bg-[#A855F7] text-[#111111]';

  const borderClass = onDark
    ? 'border-2 border-white shadow-[3px_3px_0_#00CCFF]'
    : 'border-2 border-[#111111] shadow-[3px_3px_0_#111111]';

  return (
    <span
      style={{ transform: `rotate(${tilt}deg)` }}
      className={`toy-sticker toy-sticker-interactive font-mono-tabular inline-flex items-center rounded-[3px] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase ${toneClass} ${borderClass} ${className}`}
    >
      {children}
    </span>
  );
}
