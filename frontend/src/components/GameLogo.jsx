import { GAME_LOGO_MAP, resolveGameLogoKey } from '../lib/format.js';

const SIZES = {
  xs: { box: 'h-6 w-6 p-[3px]', px: 18, text: 'text-[9px]' },
  sm: { box: 'h-7 w-7 p-[3px]', px: 20, text: 'text-[10px]' },
  md: { box: 'h-9 w-9 p-1', px: 26, text: 'text-[11px]' },
  lg: { box: 'h-12 w-12 p-1.5', px: 34, text: 'text-xs' },
  xl: { box: 'h-14 w-14 p-1.5', px: 42, text: 'text-sm' },
};

export default function GameLogo({
  code,
  name,
  size = 'md',
  tilt = 0,
  shadow = true,
  interactive = false,
  className = '',
}) {
  const logoKey = resolveGameLogoKey(code || name);
  const meta = logoKey ? GAME_LOGO_MAP[logoKey] : null;
  const dim = SIZES[size] || SIZES.md;

  const fallbackLabel = String(code || name || 'GM')
    .trim()
    .toUpperCase()
    .slice(0, 4);

  return (
    <span
      style={{
        backgroundColor: meta ? meta.bg : '#111111',
        transform: tilt ? `rotate(${tilt}deg)` : undefined,
      }}
      className={`toy-sticker ${interactive ? 'toy-sticker-spin' : ''} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[4px] border-2 border-[#111111] ${
        shadow ? 'shadow-[2px_2px_0_#111111]' : ''
      } ${dim.box} ${className}`}
    >
      {meta ? (
        <img
          src={meta.src}
          alt={name ? `Logo ${name}` : meta.alt}
          width={dim.px}
          height={dim.px}
          loading="eager"
          decoding="async"
          className="h-full w-full object-contain select-none"
        />
      ) : (
        <span className={`font-display leading-none text-[#00CCFF] ${dim.text}`}>
          {fallbackLabel}
        </span>
      )}
    </span>
  );
}
