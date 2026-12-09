const TONE_MAP = {
  cyan: {
    bar: 'bg-[#00CCFF] text-[#111111]',
    grip: 'bg-[#111111]/45',
    box: 'border-[#111111] bg-white',
    dot: 'bg-[#111111]',
  },
  gold: {
    bar: 'bg-[#FBBF24] text-[#111111]',
    grip: 'bg-[#111111]/45',
    box: 'border-[#111111] bg-white',
    dot: 'bg-[#111111]',
  },
  violet: {
    bar: 'bg-[#A855F7] text-[#111111]',
    grip: 'bg-[#111111]/45',
    box: 'border-[#111111] bg-white',
    dot: 'bg-[#111111]',
  },
  mint: {
    bar: 'bg-[#34D399] text-[#111111]',
    grip: 'bg-[#111111]/45',
    box: 'border-[#111111] bg-white',
    dot: 'bg-[#111111]',
  },
  white: {
    bar: 'bg-white text-[#111111]',
    grip: 'bg-[#111111]/35',
    box: 'border-[#111111] bg-white',
    dot: 'bg-[#111111]',
  },
  dark: {
    bar: 'bg-[#111111] text-white',
    grip: 'bg-white/30',
    box: 'border-white bg-[#111111]',
    dot: 'bg-[#00CCFF]',
  },
};

export default function PoolWindow({
  title,
  tone = 'white',
  rightSlot = null,
  shadow = 'ink',
  darkBody = false,
  compact = false,
  showDot = true,
  className = '',
  bodyClassName = '',
  children,
  as: Tag = 'section',
  ...rest
}) {
  const palette = TONE_MAP[tone] || TONE_MAP.white;
  const shellClass =
    shadow === 'cyan'
      ? 'pool-window-dark'
      : darkBody
        ? 'pool-window bg-[#111111] text-white'
        : 'pool-window';

  return (
    <Tag className={`${shellClass} ${className}`} {...rest}>
      <div
        className={`flex items-center gap-2.5 rounded-t-[4px] border-b-2 border-[#111111] ${
          compact ? 'px-3 py-2' : 'px-3.5 py-2'
        } ${palette.bar}`}
      >
        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span className={`block h-3 w-3 border-[1.5px] ${palette.box}`} />
          {showDot && <span className={`hidden h-[5px] w-[5px] sm:block ${palette.dot}`} />}
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="hidden min-w-[12px] flex-1 flex-col gap-[3px] sm:flex" aria-hidden="true">
            <span className={`block h-[1.5px] w-full ${palette.grip}`} />
            <span className={`block h-[1.5px] w-full ${palette.grip}`} />
            <span className={`block h-[1.5px] w-full ${palette.grip}`} />
          </div>

          <span className="font-mono-tabular truncate text-[11px] font-bold tracking-[0.06em] uppercase">
            {title}
          </span>

          <div className="hidden min-w-[12px] flex-1 flex-col gap-[3px] sm:flex" aria-hidden="true">
            <span className={`block h-[1.5px] w-full ${palette.grip}`} />
            <span className={`block h-[1.5px] w-full ${palette.grip}`} />
            <span className={`block h-[1.5px] w-full ${palette.grip}`} />
          </div>
        </div>

        {rightSlot && <div className="flex shrink-0 items-center gap-2">{rightSlot}</div>}
      </div>

      <div className={`rounded-b-[4px] ${bodyClassName}`}>{children}</div>
    </Tag>
  );
}
