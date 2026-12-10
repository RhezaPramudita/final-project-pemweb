import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { X } from 'lucide-react';
import { GAME_LOGO_MAP, STATUS_CONFIG, resolveGameLogoKey, useDismiss } from '../lib/core.js';

// --- 1. POOL WINDOW ---
const LIGHT_G = { grip: 'bg-[#111111]/45', box: 'border-[#111111] bg-white', dot: 'bg-[#111111]' };
const DARK_G = { grip: 'bg-white/35', box: 'border-white bg-[#0369A1]', dot: 'bg-[#00CCFF]' };
const WIN_TONES = {
  cyan: { bar: 'bg-[#00CCFF] text-[#111111]', ...LIGHT_G },
  blue: { bar: 'bg-[#0369A1] text-white', ...DARK_G },
  violet: { bar: 'bg-[#0369A1] text-white', ...DARK_G },
  gradient: { bar: 'madt-grad-brand text-[#111111]', ...LIGHT_G },
  gold: { bar: 'madt-grad-brand text-[#111111]', ...LIGHT_G },
  mint: { bar: 'bg-[#7DD3FC] text-[#111111]', ...LIGHT_G },
  white: { bar: 'bg-white text-[#111111]', ...LIGHT_G },
  dark: { bar: 'bg-[#111111] text-white', grip: 'bg-white/30', box: 'border-white bg-[#111111]', dot: 'bg-[#00CCFF]' },
};

export function PoolWindow({
  title, tone = 'white', rightSlot = null, shadow = 'ink', darkBody = false,
  compact = false, showDot = true, className = '', bodyClassName = '', children, as: Tag = 'section', ...rest
}) {
  const p = WIN_TONES[tone] || WIN_TONES.white;
  const shell = shadow === 'cyan' ? 'pool-window-dark' : darkBody ? 'pool-window bg-[#111111] text-white' : 'pool-window';
  const Grip = () => (
    <div className="hidden min-w-[12px] flex-1 flex-col gap-[3px] sm:flex" aria-hidden="true">
      {[0, 1, 2].map((i) => <span key={i} className={`block h-[1.5px] w-full ${p.grip}`} />)}
    </div>
  );
  return (
    <Tag className={`${shell} ${className}`} {...rest}>
      <div className={`flex items-center gap-2.5 rounded-t-[4px] border-b-2 border-[#111111] ${compact ? 'px-3 py-2' : 'px-3.5 py-2'} ${p.bar}`}>
        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span className={`block h-3 w-3 border-[1.5px] ${p.box}`} />
          {showDot && <span className={`hidden h-[5px] w-[5px] sm:block ${p.dot}`} />}
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Grip /><span className="font-mono-tabular truncate text-[11px] font-bold tracking-[0.06em] uppercase">{title}</span><Grip />
        </div>
        {rightSlot && <div className="flex shrink-0 items-center gap-2">{rightSlot}</div>}
      </div>
      <div className={`rounded-b-[4px] ${bodyClassName}`}>{children}</div>
    </Tag>
  );
}

// --- 2. TACTILE BUTTON ---
const BTN_VARIANTS = {
  primary: 'tactile-btn bg-[#00CCFF] text-[#111111] hover:bg-[#7DD3FC]',
  secondary: 'tactile-btn bg-white text-[#111111] hover:bg-[#F0FBFF]',
  dark: 'tactile-btn-cyan hover:bg-[#1D1D20]',
  violet: 'tactile-btn bg-[#0369A1] text-white hover:bg-[#111111]',
  gold: 'tactile-btn bg-[#7DD3FC] text-[#111111] hover:bg-[#00CCFF]',
  mint: 'tactile-btn bg-[#38BDF8] text-[#111111] hover:bg-[#7DD3FC]',
  danger: 'tactile-btn-danger',
};
const BTN_SIZES = {
  xs: 'min-h-[34px] px-2.5 py-1 text-[11px] gap-1',
  sm: 'min-h-[38px] px-3.5 py-1.5 text-xs gap-1.5',
  md: 'min-h-[42px] px-4 py-2 text-xs gap-2',
  lg: 'min-h-[46px] px-5 py-2.5 text-sm gap-2',
};

export function TactileButton({ children, variant = 'primary', size = 'md', to, type = 'button', disabled = false, className = '', onClick, ...rest }) {
  const cls = `inline-flex items-center justify-center font-bold tracking-[0.02em] whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${BTN_VARIANTS[variant] || BTN_VARIANTS.primary} ${BTN_SIZES[size] || BTN_SIZES.md} ${className}`;
  return to ? <Link to={to} className={cls} {...rest}>{children}</Link> : <button type={type} disabled={disabled} onClick={onClick} className={cls} {...rest}>{children}</button>;
}

// --- 3. STATUS BADGE & GAME LOGO ---
export function StatusBadge({ status, size = 'md', tilted = false, className = '' }) {
  const cfg = STATUS_CONFIG[status] || { label: status || 'UNKNOWN', bgClass: 'bg-[#D4D4D8] text-[#111111] border-[#111111]' };
  const sz = size === 'sm' ? 'px-2 py-0.5 text-[10px] gap-1.5' : size === 'lg' ? 'px-3 py-1 text-xs gap-2' : 'px-2.5 py-0.5 text-[11px] gap-1.5';
  return (
    <span style={tilted ? { transform: 'rotate(-4deg)' } : undefined} className={`font-mono-tabular inline-flex items-center whitespace-nowrap rounded-[3px] border-2 font-bold tracking-[0.05em] uppercase shadow-[2px_2px_0_#111111] ${cfg.bgClass} ${sz} ${tilted ? 'toy-sticker toy-sticker-interactive' : ''} ${className}`}>
      <span className={`h-[5px] w-[5px] shrink-0 ${cfg.dotClass || 'bg-[#111111]'}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

const LOGO_SZ = { xs: ['h-6 w-6 p-[3px]', 18], sm: ['h-7 w-7 p-[3px]', 20], md: ['h-9 w-9 p-1', 26], lg: ['h-12 w-12 p-1.5', 34], xl: ['h-14 w-14 p-1.5', 42] };
export function GameLogo({ code, name, size = 'md', tilt = 0, shadow = true, interactive = false, className = '' }) {
  const key = resolveGameLogoKey(code || name);
  const meta = key ? GAME_LOGO_MAP[key] : null;
  const [boxCls, px] = LOGO_SZ[size] || LOGO_SZ.md;
  return (
    <span style={{ backgroundColor: meta?.bg || '#111111', transform: tilt ? `rotate(${tilt}deg)` : undefined }} className={`toy-sticker ${interactive ? 'toy-sticker-spin' : ''} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[4px] border-2 border-[#111111] ${shadow ? 'shadow-[2px_2px_0_#111111]' : ''} ${boxCls} ${className}`}>
      {meta ? <img src={meta.src} alt={name ? `Logo ${name}` : meta.alt} width={px} height={px} className="h-full w-full object-contain select-none" /> : <span className="font-display text-[10px] leading-none text-[#00CCFF]">{String(code || name || 'GM').toUpperCase().slice(0, 4)}</span>}
    </span>
  );
}

// --- 4. POOL SELECT ---
export function PoolSelect({ id, ariaLabel, value, onChange, options = [], placeholder = 'Pilih...', className = '', disabled = false }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listId = useId();
  useDismiss(rootRef, open, () => setOpen(false));
  const strVal = String(value ?? '');
  const sel = options.find((o) => String(o.value) === strVal);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button id={id} type="button" disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => !disabled && setOpen((v) => !v)} className="flex h-11 w-full items-center justify-between gap-2 rounded-[4px] border-2 border-[#111111] bg-white px-3 text-left text-xs font-bold hover:bg-[#FAFAFA] disabled:opacity-45">
        <span className="truncate">{sel ? sel.label : placeholder}</span>
        <svg viewBox="0 0 12 12" fill="none" className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}><path d="M2 4L6 8L10 4" stroke="#111111" strokeWidth="2.2" /></svg>
      </button>
      {open && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-[4px] border-2 border-[#111111] bg-white py-1 shadow-[3px_3px_0_#111111]">
          {options.map((opt) => {
            const isSel = String(opt.value) === strVal;
            return (
              <li key={String(opt.value)} role="option" aria-selected={isSel}>
                <button
                  type="button"
                  onClick={() => { onChange?.(String(opt.value)); setOpen(false); }}
                  className={`flex min-h-[38px] w-full items-center justify-between px-3 py-2 text-left text-xs font-bold ${isSel ? 'bg-[#00CCFF]' : 'hover:bg-[#F4F4F5]'}`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSel && <span className="font-mono-tabular text-[10px] font-extrabold">OK</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// --- 5. STATES & ALERTS ---
export function LoadingState({ variant = 'page', label = 'MEMUAT DATA...' }) {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <PoolWindow key={i} title={`SLOT 0${i + 1}`} tone={i % 2 === 0 ? 'cyan' : 'blue'} compact bodyClassName="p-4 space-y-3 bg-white">
            <div className="h-6 w-24 animate-pulse rounded bg-[#E4E4E7]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#F4F4F5]" />
          </PoolWindow>
        ))}
      </div>
    );
  }
  return (
    <PoolWindow title="MADTPEDIA SYNC" tone="cyan" shadow="cyan" darkBody bodyClassName="bg-[#111111] p-6 space-y-3">
      <p className="font-mono-tabular text-xs font-bold text-[#00CCFF] uppercase">{label}</p>
      <div className="h-3.5 w-full animate-pulse rounded bg-[#27272A]" />
      <div className="h-3.5 w-4/5 animate-pulse rounded bg-[#0369A1]" />
    </PoolWindow>
  );
}

export function EmptyState({ chromeTitle = '0 HASIL', title = 'Data kosong', description = 'Ubah kata kunci atau reset filter.', actionLabel, onAction, compact = false }) {
  return (
    <PoolWindow title={chromeTitle} tone="gold" compact={compact} bodyClassName={`bg-[#F4F4F5] text-center ${compact ? 'px-5 py-7' : 'px-6 py-11'}`}>
      <h3 className="text-lg font-extrabold">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#3F3F46]">{description}</p>
      {actionLabel && onAction && <div className="mt-5"><TactileButton onClick={onAction}>{actionLabel}</TactileButton></div>}
    </PoolWindow>
  );
}

export function ErrorAlert({ error, onDismiss, onRetry, actionNode, className = '' }) {
  if (!error) return null;
  const msg = typeof error === 'string' ? error : error.message || 'Terjadi kesalahan.';
  const status = typeof error === 'object' ? error.status : null;
  const code = typeof error === 'object' ? error.code : null;
  return (
    <div role="alert" className={`pool-window flex flex-col overflow-hidden sm:flex-row ${className}`}>
      <div className="flex shrink-0 items-center justify-center gap-2 border-b-2 border-[#111111] bg-[#111111] px-5 py-3 sm:min-w-[96px] sm:flex-col sm:border-r-2 sm:border-b-0">
        <span className="font-display text-2xl text-[#00CCFF]">{status || 'ERR'}</span>
        <span className="font-mono-tabular text-[10px] font-bold text-[#7DD3FC] uppercase">{status === 409 ? 'CONFLICT' : 'ALERT'}</span>
      </div>
      <div className="flex flex-1 flex-col justify-between gap-3 bg-[#F0FBFF] p-4 sm:flex-row sm:items-center">
        <p className="text-sm font-bold text-[#0369A1]">{code ? `${code}: ` : ''}{msg}</p>
        <div className="flex shrink-0 gap-2">
          {onRetry && <TactileButton variant="dark" size="sm" onClick={onRetry}>Coba Lagi</TactileButton>}
          {actionNode}
          {onDismiss && <TactileButton variant="secondary" size="sm" onClick={onDismiss}>Tutup</TactileButton>}
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({ message, onDismiss }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mb-5 flex items-center justify-between gap-3 rounded-[10px] border-2 border-[#111111] bg-[#00CCFF] px-4 py-3 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]">
          <span>{message}</span>
          <button type="button" onClick={onDismiss} aria-label="Tutup" className="font-mono-tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border-2 border-[#111111] bg-white text-xs font-extrabold hover:bg-[#111111] hover:text-white">X</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// --- 6. INTERACTION PRIMITIVES ---
export function HeroTilt3D({ children, maxTilt = 3.5, className = '' }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 240, damping: 24 });
  const rotateY = useSpring(ry, { stiffness: 240, damping: 24 });
  const onMove = (e) => {
    const r = ref.current?.getBoundingClientRect();
    if (reduced || !r || r.width <= 0) return;
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * maxTilt * 2);
    ry.set(((e.clientX - r.left) / r.width - 0.5) * maxTilt * 2);
  };
  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={() => { rx.set(0); ry.set(0); }} style={{ perspective: 1100 }} className={className}>
      <motion.div style={reduced ? undefined : { rotateX, rotateY }} className="h-full w-full">{children}</motion.div>
    </div>
  );
}

export function RollingText({ children, className = '' }) {
  return (
    <span className={`rolling-text-wrap ${className}`}>
      <span className="rolling-text-primary">{children}</span>
      <span className="rolling-text-clone" aria-hidden="true">{children}</span>
    </span>
  );
}

export function ScrollReveal({ children, index = 0, className = '' }) {
  const reduced = useReducedMotion();
  return (
    <motion.div initial={{ opacity: 0, y: reduced ? 0 : 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.06 }} transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.14) }} className={className}>
      {children}
    </motion.div>
  );
}

export function ScrollProgressBar() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32 });
  if (reduced) return null;
  return <motion.div aria-hidden="true" style={{ scaleX, transformOrigin: '0% 50%' }} className="pointer-events-none h-[2px] w-full bg-[#00CCFF]" />;
}

// --- 7. HERO ORBIT LOGO & PAGE TRANSITION ---
const FACES = [
  { src: '/orbit/face-1.png', tilt: -35, phase: 0 },
  { src: '/orbit/face-3.png', tilt: -35, phase: Math.PI },
  { src: '/orbit/face-2.png', tilt: 35, phase: Math.PI / 2 },
  { src: '/orbit/face-4.png', tilt: 35, phase: (3 * Math.PI) / 2 },
];

export function HeroOrbitLogo() {
  const stageRef = useRef(null);
  const faceRefs = useRef([]);
  const reduced = useReducedMotion();

  useEffect(() => {
    let raf = 0;
    let ang = 0.65;
    const place = (aNow) => {
      const compact = (stageRef.current?.offsetWidth || 440) < 380;
      const rx = compact ? 132 : 200;
      const ry = compact ? 46 : 68;
      FACES.forEach((f, idx) => {
        const el = faceRefs.current[idx];
        if (!el) return;
        const a = aNow + f.phase;
        const rad = (f.tilt * Math.PI) / 180;
        const x = rx * Math.cos(a) * Math.cos(rad) - ry * Math.sin(a) * Math.sin(rad);
        const y = rx * Math.cos(a) * Math.sin(rad) + ry * Math.sin(a) * Math.cos(rad);
        const depth = Math.sin(a);
        el.style.zIndex = depth >= 0 ? '20' : '5';
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(0.72 + (depth + 1) * 0.22).toFixed(3)})`;
      });
    };
    place(ang);
    if (reduced) return undefined;
    const tick = () => { ang += 0.016; place(ang); raf = window.requestAnimationFrame(tick); };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [reduced]);

  return (
    <div ref={stageRef} className="relative my-5 flex h-[240px] w-[320px] max-w-full items-center justify-center sm:my-7 sm:h-[310px] sm:w-[460px]">
      <img src="/logos/madtpedia-logo.png" alt="Logo MADTPEDIA" width={156} height={224} className="madt-float relative z-10 h-[156px] w-auto object-contain drop-shadow-[0_0_16px_rgba(0,204,255,0.38)] select-none sm:h-[208px]" />
      {FACES.map((f, idx) => (
        <img key={f.src} ref={(el) => { faceRefs.current[idx] = el; }} src={f.src} alt="" width={88} height={88} aria-hidden="true" className="pointer-events-none absolute h-[64px] w-[64px] object-contain sm:h-[88px] sm:w-[88px]" />
      ))}
    </div>
  );
}

const TORN = 'M0,48 L0,22 L82,11 L164,26 L248,15 L334,29 L418,12 L506,25 L590,14 L676,28 L762,12 L848,24 L934,13 L1022,27 L1106,11 L1194,25 L1278,15 L1362,27 L1440,16 L1440,48 Z';
const SHEETS = [
  { color: '#111111', z: 1, d: 0.14, y: ['112%', '0%', '0%', '-114%'], t: [0, 0.28, 0.72, 1] },
  { color: '#0369A1', z: 2, d: 0.07, y: ['112%', '112%', '0%', '0%', '-114%', '-114%'], t: [0, 0.06, 0.34, 0.66, 0.94, 1] },
  { color: '#00CCFF', z: 3, d: 0, y: ['112%', '112%', '0%', '0%', '-114%', '-114%'], t: [0, 0.12, 0.4, 0.6, 0.88, 1] },
];

export function PageTransitionCurtain({ enabled = true }) {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const prev = useRef(pathname);
  const labelOf = (p) => (p === '/' ? 'BERANDA' : p.startsWith('/orders/') ? 'DETAIL PESANAN' : p.replace('/topup/', '').replace(/-/g, ' ').toUpperCase() || 'MADTPEDIA');
  const [st, setSt] = useState(() => (enabled ? { key: `r-${Date.now()}`, reload: true, label: labelOf(pathname) } : null));

  useEffect(() => {
    if (!enabled) { setSt(null); prev.current = pathname; return; }
    if (prev.current !== pathname) { prev.current = pathname; setSt({ key: `n-${pathname}-${Date.now()}`, reload: false, label: labelOf(pathname) }); }
  }, [pathname, enabled]);

  useEffect(() => {
    if (!st) return undefined;
    const t = window.setTimeout(() => setSt(null), reduced ? 240 : st.reload ? 960 : 1080);
    return () => window.clearTimeout(t);
  }, [st, reduced]);

  if (!enabled || !st || reduced) return null;
  return (
    <div key={st.key} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] overflow-hidden select-none">
      {SHEETS.map((s) => (
        <motion.div key={s.color} style={{ backgroundColor: s.color, zIndex: s.z }} initial={{ y: st.reload ? '0%' : '112%' }} animate={st.reload ? { y: ['0%', '0%', '-114%'] } : { y: s.y }} transition={st.reload ? { duration: 0.76, delay: s.d, times: [0, 0.36, 1] } : { duration: 0.95, times: s.t }} className="fixed inset-x-0 top-0 h-[106dvh]">
          <svg viewBox="0 0 1440 48" preserveAspectRatio="none" className="absolute -top-[34px] left-0 block h-[36px] w-full"><path d={TORN} fill={s.color} /></svg>
        </motion.div>
      ))}
      <div className="fixed inset-0 z-10 flex items-center justify-center">
        <motion.div initial={{ opacity: 1, scale: 0.94 }} animate={{ opacity: [0, 1, 1, 0], scale: [0.92, 1, 1, 0.95] }} transition={{ duration: st.reload ? 0.56 : 0.9 }} className="flex -rotate-2 flex-col items-center rounded-[18px] border-[3px] border-[#111111] bg-white px-8 py-5 shadow-[7px_7px_0_#111111]">
          <div className="flex h-16 w-16 items-center justify-center rounded-[14px] border-2 border-[#111111] bg-[#111111] p-2.5 shadow-[3px_3px_0_#00CCFF]">
            <img src="/logos/madtpedia-logo.png" alt="" className="h-full w-full object-contain" />
          </div>
          <span className="font-display mt-3 text-xl text-[#0369A1]">MADTPEDIA</span>
          <span className="font-mono-tabular mt-1 rounded bg-[#111111] px-2.5 py-0.5 text-[10px] font-extrabold text-[#00CCFF]">{st.label}</span>
        </motion.div>
      </div>
    </div>
  );
}

// --- 8. SHARED AUTH MODAL ---
export function AuthModal({ open, mode = 'buyer', initialTab = 'masuk', onClose, onSuccess }) {
  const isAdmin = mode === 'admin';
  const [tab, setTab] = useState(initialTab);
  const [form, setForm] = useState({ name: '', identity: '', password: '' });
  const [msg, setMsg] = useState(null);
  const dialogRef = useRef(null);
  useDismiss(dialogRef, open, onClose);

  useEffect(() => { if (open) { setTab(initialTab); setMsg(null); setForm((p) => ({ ...p, password: '' })); } }, [open, initialTab]);
  if (!open) return null;

  const isMasuk = isAdmin || tab === 'masuk';
  const inputCls = 'mt-1.5 h-11 w-full rounded-[8px] border-2 border-[#111111] bg-[#F7FAFF] px-3.5 text-sm font-semibold focus:border-[#0369A1] focus:bg-white focus:outline-none';

  const submit = (e) => {
    e.preventDefault();
    if (!isMasuk && form.name.trim().length < 2) return setMsg({ err: true, text: 'Nama minimal 2 karakter.' });
    if (!form.identity.trim()) return setMsg({ err: true, text: 'Email / username wajib diisi.' });
    if (form.password.length < 6) return setMsg({ err: true, text: 'Kata sandi minimal 6 karakter.' });
    const display = isMasuk ? form.identity.trim().split('@')[0] : form.name.trim();
    onSuccess({ name: display, identity: form.identity.trim(), loggedInAt: new Date().toISOString() });
    setMsg({ err: false, text: 'Berhasil masuk!' });
    window.setTimeout(onClose, 450);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4 backdrop-blur-[2px]">
      <div ref={dialogRef} role="dialog" aria-modal="true" className="w-full max-w-md overflow-hidden rounded-[16px] border-2 border-[#111111] bg-white text-[#111111] shadow-[6px_6px_0_#00CCFF]">
        <div className="flex items-center justify-between border-b-2 border-[#111111] bg-[#111111] px-5 py-4 text-white">
          <h2 className="font-display text-base">{isAdmin ? 'LOGIN ADMIN' : isMasuk ? 'MASUK MADTPEDIA' : 'DAFTAR MADTPEDIA'}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#3F3F46] bg-[#1A1A1D] hover:text-[#00CCFF]"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-5 sm:p-6" noValidate>
          {!isAdmin && (
            <div className="grid grid-cols-2 gap-2 rounded-[10px] border-2 border-[#111111] bg-[#F4F4F5] p-1">
              {[['masuk', 'Masuk'], ['daftar', 'Daftar']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => { setTab(k); setMsg(null); }} className={`min-h-[38px] rounded-[7px] text-xs font-extrabold ${tab === k ? 'bg-[#00CCFF]' : 'text-[#52525B]'}`}>{l}</button>
              ))}
            </div>
          )}
          {!isMasuk && <div><label htmlFor="auth-name" className="block text-xs font-extrabold">Nama Lengkap</label><input id="auth-name" type="text" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Masukkan nama" className={inputCls} /></div>}
          <div><label htmlFor="auth-identity" className="block text-xs font-extrabold">{isAdmin ? 'Username / Email Admin' : 'Email / No. WhatsApp'}</label><input id="auth-identity" type="text" value={form.identity} onChange={(e) => setForm((p) => ({ ...p, identity: e.target.value }))} placeholder="admin@madtpedia.id" className={inputCls} /></div>
          <div><label htmlFor="auth-password" className="block text-xs font-extrabold">Kata Sandi</label><input id="auth-password" type="password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} placeholder="Minimal 6 karakter" className={inputCls} /></div>
          <button type="submit" className="tactile-btn min-h-[46px] w-full rounded-[8px] border-2 border-[#111111] bg-[#00CCFF] text-sm font-extrabold shadow-[3px_3px_0_#111111] hover:bg-[#7DD3FC]">{isMasuk ? 'Masuk' : 'Daftar Sekarang'}</button>
          {msg && <p className={`rounded-[8px] border-2 px-3 py-2 text-center text-xs font-bold ${msg.err ? 'border-[#111111] bg-[#111111] text-[#7DD3FC]' : 'border-[#0369A1] bg-[#F0FBFF] text-[#0369A1]'}`}>{msg.text}</p>}
        </form>
      </div>
    </div>
  );
}
