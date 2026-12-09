import { Link } from 'react-router-dom';

const VARIANT_CLASSES = {
  primary: 'tactile-btn bg-[#00CCFF] text-[#111111] hover:bg-[#38D7FF]',
  secondary: 'tactile-btn bg-white text-[#111111] hover:bg-[#F4F4F5]',
  dark: 'tactile-btn-cyan hover:bg-[#1D1D20]',
  violet: 'tactile-btn bg-[#A855F7] text-[#111111] hover:bg-[#B973F9]',
  gold: 'tactile-btn bg-[#FBBF24] text-[#111111] hover:bg-[#FCD34D]',
  mint: 'tactile-btn bg-[#34D399] text-[#111111] hover:bg-[#5EEAD4]',
  danger: 'tactile-btn-danger',
};

const SIZE_CLASSES = {
  xs: 'min-h-[34px] px-2.5 py-1 text-[11px] gap-1',
  sm: 'min-h-[38px] px-3.5 py-1.5 text-xs gap-1.5',
  md: 'min-h-[42px] px-4 py-2 text-xs gap-2',
  lg: 'min-h-[46px] px-5 py-2.5 text-sm gap-2',
};

export default function TactileButton({
  children,
  variant = 'primary',
  size = 'md',
  to,
  type = 'button',
  disabled = false,
  className = '',
  onClick,
  ...rest
}) {
  const base = `inline-flex items-center justify-center font-bold tracking-[0.02em] whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
  } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`;

  if (to) {
    return (
      <Link to={to} className={base} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled} onClick={onClick} className={base} {...rest}>
      {children}
    </button>
  );
}
