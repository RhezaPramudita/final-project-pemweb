export const STATUS_CONFIG = {
  MENUNGGU: {
    label: 'MENUNGGU',
    shortLabel: 'MENUNGGU',
    titleCase: 'Menunggu',
    color: '#FBBF24',
    bgHex: '#FBBF24',
    textHex: '#111111',
    bgClass: 'bg-[#FBBF24] text-[#111111] border-[#111111]',
    dotClass: 'bg-[#111111]',
    dotColorHex: '#FBBF24',
    barColor: '#FBBF24',
    description: 'Pesanan baru masuk, stok belum dikurangi',
  },
  DIPROSES: {
    label: 'DIPROSES',
    shortLabel: 'DIPROSES',
    titleCase: 'Diproses',
    color: '#38BDF8',
    bgHex: '#38BDF8',
    textHex: '#111111',
    bgClass: 'bg-[#38BDF8] text-[#111111] border-[#111111]',
    dotClass: 'bg-[#111111]',
    dotColorHex: '#38BDF8',
    barColor: '#38BDF8',
    description: 'Stok dipotong atomik, top-up sedang berjalan',
  },
  SELESAI: {
    label: 'SELESAI',
    shortLabel: 'SELESAI',
    titleCase: 'Selesai',
    color: '#34D399',
    bgHex: '#34D399',
    textHex: '#111111',
    bgClass: 'bg-[#34D399] text-[#111111] border-[#111111]',
    dotClass: 'bg-[#111111]',
    dotColorHex: '#34D399',
    barColor: '#34D399',
    description: 'Top-up selesai dikirim ke akun tujuan',
  },
  DIBATALKAN: {
    label: 'DIBATALKAN',
    shortLabel: 'DIBATALKAN',
    titleCase: 'Dibatalkan',
    color: '#A1A1AA',
    bgHex: '#D4D4D8',
    textHex: '#111111',
    bgClass: 'bg-[#D4D4D8] text-[#111111] border-[#111111]',
    dotClass: 'bg-[#111111]',
    dotColorHex: '#A1A1AA',
    barColor: '#A1A1AA',
    description: 'Dibatalkan sebelum diproses (stok utuh)',
  },
  REFUND: {
    label: 'REFUND',
    shortLabel: 'REFUND',
    titleCase: 'Refund',
    color: '#FB7185',
    bgHex: '#FB7185',
    textHex: '#111111',
    bgClass: 'bg-[#FB7185] text-[#111111] border-[#111111]',
    dotClass: 'bg-[#111111]',
    dotColorHex: '#FB7185',
    barColor: '#FB7185',
    description: 'Gagal kirim setelah diproses, stok dikembalikan',
  },
};

export const PAYMENT_LABELS = {
  QRIS: 'QRIS',
  TRANSFER_BANK: 'Transfer',
  EWALLET: 'E-Wallet',
};

export const ACTION_CONFIG = {
  PROSES: {
    label: 'Proses Pesanan',
    confirmTitle: 'Proses pesanan & potong stok?',
    confirmDesc: 'Stok seluruh item akan diverifikasi dan dikurangi dalam 1 transaksi atomik PostgreSQL.',
    tone: 'cyan',
  },
  BATALKAN: {
    label: 'Batalkan',
    confirmTitle: 'Batalkan pesanan ini?',
    confirmDesc: 'Status berpindah ke DIBATALKAN dan tidak dapat diproses lagi. Stok tidak berubah.',
    tone: 'neutral',
  },
  SELESAI: {
    label: 'Tandai Selesai',
    confirmTitle: 'Selesaikan pesanan ini?',
    confirmDesc: 'Status final SELESAI akan terkunci dan omzet langsung masuk rekap dashboard.',
    tone: 'cyan',
  },
  REFUND: {
    label: 'Refund & Pulihkan Stok',
    confirmTitle: 'Refund pesanan & pulihkan stok?',
    confirmDesc: 'Status berubah ke REFUND dan stok seluruh item akan ditambah kembali secara atomik.',
    tone: 'danger',
  },
};

export const GAME_LOGO_MAP = {
  VALO: {
    key: 'VALO',
    src: '/logos/valorant.png',
    alt: 'Logo Valorant',
    bg: '#FFFFFF',
    accent: '#A855F7',
    chromeTone: 'violet',
  },
  MLBB: {
    key: 'MLBB',
    src: '/logos/mlbb.png',
    alt: 'Logo Mobile Legends',
    bg: '#111111',
    accent: '#00CCFF',
    chromeTone: 'cyan',
  },
  GI: {
    key: 'GI',
    src: '/logos/genshin.png',
    alt: 'Logo Genshin Impact',
    bg: '#FFFFFF',
    accent: '#FBBF24',
    chromeTone: 'gold',
  },
  FF: {
    key: 'FF',
    src: '/logos/freefire.png',
    alt: 'Logo Free Fire',
    bg: '#FFFFFF',
    accent: '#34D399',
    chromeTone: 'mint',
  },
};

export function resolveGameLogoKey(codeOrName) {
  if (!codeOrName) return null;
  const normalized = String(codeOrName).trim().toUpperCase();
  if (GAME_LOGO_MAP[normalized]) return normalized;
  if (normalized.includes('VALORANT') || normalized.includes('VALO')) return 'VALO';
  if (normalized.includes('MOBILE LEGENDS') || normalized.includes('MLBB')) return 'MLBB';
  if (normalized.includes('GENSHIN') || normalized === 'GI') return 'GI';
  if (normalized.includes('FREE FIRE') || normalized === 'FF') return 'FF';
  return null;
}

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat('id-ID');

export function formatRupiah(amount) {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return rupiahFormatter.format(num);
}

export function formatNumber(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return compactFormatter.format(num);
}

export function formatDateTime(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatCompactDateTime(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  const day = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(date);
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace('.', ':');
  return `${day} · ${time}`;
}

export function formatTimeOnly(isoString) {
  if (!isoString) return '--:--:--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(/\./g, ':');
}

export function formatPaymentMethod(code) {
  return PAYMENT_LABELS[code] || code || '-';
}
