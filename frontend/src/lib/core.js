import { useCallback, useEffect, useState } from 'react';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

// [FITUR] Nomor WhatsApp CS & konfigurasi QRIS Statis Asli (AZFAR TAMBAL BAN)
export const CS_WHATSAPP_NUMBER = '6281230816631';
export const CS_WHATSAPP_DISPLAY = '0812-3081-6631';

export const MERCHANT_QRIS_INFO = {
  name: 'AZFAR TAMBAL BAN',
  city: 'JEMBER',
  nmid: 'ID1025438841088',
  staticImageUrl: '/qris-madtpedia.jpg',
};

// [FITUR] Unduh gambar QRIS Statis & cetak/simpan Invoice ke PDF
export function downloadStaticQrisPoster(kodePesanan) {
  const link = document.createElement('a');
  link.href = MERCHANT_QRIS_INFO.staticImageUrl;
  link.download = `QRIS-STATIS-${kodePesanan || 'MADTPEDIA'}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const escHtml = (v) =>
  String(v ?? '-').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

export function downloadInvoicePdf(order) {
  if (!order) return;
  const statusLabel = STATUS_CONFIG[order.status]?.titleCase || order.status || '-';
  const rows = (order.items || [])
    .map(
      (it) => `
    <tr>
      <td><strong>${escHtml(it.produk?.nama || '-')}</strong><br/><span class="muted">${escHtml(it.produk?.game?.nama || '')}</span></td>
      <td class="mono">${escHtml(it.gameUserId)}${it.gameZoneId ? ` (${escHtml(it.gameZoneId)})` : ''}</td>
      <td class="mono center">${Number(it.jumlah || 0)}x</td>
      <td class="mono right">${escHtml(formatRupiah(it.subtotal))}</td>
    </tr>`
    )
    .join('');
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"/><title>Invoice-${escHtml(order.kodePesanan)}</title>
  <style>
    @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font-family:system-ui,-apple-system,sans-serif;color:#111;margin:0;padding:24px;background:#fff}
    .sheet{max-width:720px;margin:0 auto;border:2px solid #111;border-radius:14px;overflow:hidden}
    .head{background:#0369A1;color:#fff;padding:20px 24px;display:flex;justify-content:space-between;align-items:center}
    .brand{font-size:20px;font-weight:900;letter-spacing:.04em}.sub{font-size:11px;color:#7DD3FC;margin-top:2px}
    .badge{background:#00CCFF;color:#111;font-weight:800;font-size:11px;padding:6px 12px;border-radius:999px;text-transform:uppercase}
    .body{padding:22px 24px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 20px;margin-bottom:20px;font-size:12px}
    .lbl{color:#52525B;font-size:10px;text-transform:uppercase;font-weight:700}.val{font-weight:700;margin-top:2px}
    table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
    th{background:#111;color:#fff;text-align:left;padding:9px 10px;font-size:10px;text-transform:uppercase}
    td{padding:10px;border-bottom:1px solid #E4E4E7;vertical-align:top}.muted{color:#52525B;font-size:11px}
    .mono{font-family:ui-monospace,Consolas,monospace}.center{text-align:center}.right{text-align:right}
    .total{margin-top:18px;display:flex;justify-content:space-between;align-items:center;background:#F0FBFF;border:2px solid #0369A1;border-radius:10px;padding:14px 16px}
    .total strong{font-size:18px;color:#0369A1}.foot{margin-top:18px;font-size:11px;color:#52525B;text-align:center}
    @media print{body{padding:0}.sheet{border:1.5px solid #111}}
  </style></head><body><div class="sheet">
    <div class="head"><div><div class="brand">MADTPEDIA STORE</div><div class="sub">INVOICE TOP-UP GAME RESMI</div></div><span class="badge">${escHtml(statusLabel)}</span></div>
    <div class="body">
      <div class="grid">
        <div><div class="lbl">Nomor Invoice</div><div class="val mono">${escHtml(order.kodePesanan)}</div></div>
        <div><div class="lbl">Tanggal Transaksi</div><div class="val mono">${escHtml(formatDateTime(order.createdAt))}</div></div>
        <div><div class="lbl">Nama Pembeli</div><div class="val">${escHtml(order.namaPembeli)}</div></div>
        <div><div class="lbl">Kontak Pembeli</div><div class="val mono">${escHtml(order.kontakPembeli)}</div></div>
        <div><div class="lbl">Metode Pembayaran</div><div class="val">${escHtml(formatPaymentMethod(order.metodeBayar))}</div></div>
        <div><div class="lbl">Penerima QRIS</div><div class="val mono">${escHtml(MERCHANT_QRIS_INFO.name)}</div></div>
      </div>
      <table><thead><tr><th>Produk</th><th>Akun Tujuan</th><th class="center">Qty</th><th class="right">Subtotal</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="total"><span><strong>TOTAL PEMBAYARAN</strong></span><strong class="mono">${escHtml(formatRupiah(order.totalHarga))}</strong></div>
      <div class="foot">Terima kasih telah berbelanja di MADTPEDIA Store · CS WhatsApp: ${CS_WHATSAPP_DISPLAY}</div>
    </div></div><script>window.onload=function(){window.print();};</script></body></html>`;
  const win = window.open('', '_blank', 'width=820,height=900');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

// [FITUR] Koneksi Fetch API terpusat ke Backend Express (GET/POST/PUT/PATCH/DELETE)
export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message || 'Terjadi kesalahan saat menghubungi server');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'API_ERROR';
    this.details = details;
  }
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    const val = typeof v === 'string' ? v.trim() : v;
    if (val !== undefined && val !== null && val !== '') sp.set(k, String(val));
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export async function apiRequest(path, { body, headers, signal, ...rest } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
      ...rest,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server API (localhost:3001).');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const e = payload?.error || {};
    throw new ApiError(
      response.status,
      e.code || `HTTP_${response.status}`,
      e.message || `Error ${response.status}`,
      e.details ?? null
    );
  }
  return payload;
}

export const api = {
  getOptions: (signal) => apiRequest('/api/options', { signal }),
  getDashboardSummary: (f = {}, signal) =>
    apiRequest(
      `/api/dashboard/summary${buildQuery({ search: f.search, status: f.status, gameId: f.gameId })}`,
      { signal }
    ),
  getOrders: (p = {}, signal) => apiRequest(`/api/orders${buildQuery(p)}`, { signal }),
  getOrderDetail: (idOrCode, signal) =>
    apiRequest(`/api/orders/${encodeURIComponent(idOrCode)}`, { signal }),
  createOrder: (body) => apiRequest('/api/orders', { method: 'POST', body }),
  transitionOrderStatus: (id, body) =>
    apiRequest(`/api/orders/${id}/status`, { method: 'PATCH', body }),
  deleteOrder: (id) => apiRequest(`/api/orders/${id}`, { method: 'DELETE' }),
  getGames: (p = {}, signal) => apiRequest(`/api/games${buildQuery(p)}`, { signal }),
  createGame: (body) => apiRequest('/api/games', { method: 'POST', body }),
  updateGame: (id, body) => apiRequest(`/api/games/${id}`, { method: 'PUT', body }),
  deleteGame: (id) => apiRequest(`/api/games/${id}`, { method: 'DELETE' }),
  getProducts: (p = {}, signal) => apiRequest(`/api/products${buildQuery(p)}`, { signal }),
  createProduct: (body) => apiRequest('/api/products', { method: 'POST', body }),
  updateProduct: (id, body) => apiRequest(`/api/products/${id}`, { method: 'PUT', body }),
  deleteProduct: (id) => apiRequest(`/api/products/${id}`, { method: 'DELETE' }),
};

// [FITUR] Konfigurasi status pesanan, peta visual game, & formatter Rupiah/tanggal
const makeStatus = (label, titleCase, hex, darkText = true, description = label) => ({
  label,
  shortLabel: label,
  titleCase,
  color: hex,
  bgHex: hex,
  barColor: hex,
  dotColorHex: hex,
  textHex: darkText ? '#111111' : '#FFFFFF',
  bgClass: `bg-[${hex}] ${darkText ? 'text-[#111111]' : 'text-white'} border-[#111111]`,
  dotClass: darkText ? 'bg-[#111111]' : 'bg-white',
  description,
});

export const STATUS_CONFIG = {
  MENUNGGU: makeStatus('MENUNGGU', 'Menunggu', '#7DD3FC', true, 'Menunggu pembayaran'),
  DIPROSES: makeStatus('DIPROSES', 'Diproses', '#38BDF8', true, 'Sedang diproses'),
  SELESAI: makeStatus('SELESAI', 'Selesai', '#00CCFF', true, 'Pesanan selesai'),
  DIBATALKAN: makeStatus('DIBATALKAN', 'Dibatalkan', '#0369A1', false, 'Pesanan dibatalkan'),
  REFUND: makeStatus('REFUND', 'Refund', '#111111', false, 'Pesanan di-refund'),
};

export const PAYMENT_LABELS = { QRIS: 'QRIS', TRANSFER_BANK: 'Transfer', EWALLET: 'E-Wallet' };

export const ACTION_CONFIG = {
  PROSES: {
    label: 'Proses Pesanan',
    confirmTitle: 'Proses pesanan ini?',
    confirmDesc: 'Status berubah ke Diproses dan stok semua item dikurangi secara atomik.',
    tone: 'cyan',
  },
  SELESAI: {
    label: 'Tandai Selesai',
    confirmTitle: 'Selesaikan pesanan ini?',
    confirmDesc: 'Status pesanan diubah menjadi Selesai (status final).',
    tone: 'cyan',
  },
  BATALKAN: {
    label: 'Batalkan',
    confirmTitle: 'Batalkan pesanan ini?',
    confirmDesc: 'Status pesanan diubah menjadi Dibatalkan (stok tidak berubah).',
    tone: 'danger',
  },
  REFUND: {
    label: 'Refund & Pulihkan Stok',
    confirmTitle: 'Refund pesanan ini?',
    confirmDesc: 'Status berubah ke Refund dan stok semua item dikembalikan secara atomik.',
    tone: 'danger',
  },
};

export const GAME_LOGO_MAP = {
  VALO: {
    key: 'VALO',
    src: '/logos/valorant.png',
    banner: '/store-art/bg-valorant.webp',
    cardArt: '/store-art/game-valorant.jpg',
    publisher: 'Riot Games',
    genre: 'FPS',
    hot: true,
    alt: 'Logo Valorant',
    bg: '#FFFFFF',
    accent: '#0369A1',
    chromeTone: 'blue',
    eventTitle: 'Snowfall Bundle',
  },
  MLBB: {
    key: 'MLBB',
    src: '/logos/mlbb.png',
    banner: '/store-art/bg-mlbb.jpg',
    cardArt: '/store-art/game-mlbb.webp',
    publisher: 'Moonton',
    genre: 'MOBA',
    hot: true,
    alt: 'Logo Mobile Legends',
    bg: '#111111',
    accent: '#00CCFF',
    chromeTone: 'cyan',
    eventTitle: 'SpongeBob x MLBB',
  },
  GI: {
    key: 'GI',
    src: '/logos/genshin.png',
    banner: '/store-art/bg-genshin.jpg',
    cardArt: '/store-art/game-genshin.webp',
    publisher: 'HoYoverse',
    genre: 'RPG',
    hot: false,
    alt: 'Logo Genshin Impact',
    bg: '#FFFFFF',
    accent: '#00CCFF',
    chromeTone: 'cyan',
    eventTitle: 'The Lone Light Knocks at Night',
  },
  FF: {
    key: 'FF',
    src: '/logos/freefire.png',
    banner: '/store-art/bg-freefire.jpg',
    cardArt: '/store-art/game-freefire.webp',
    publisher: 'Garena',
    genre: 'Battle Royale',
    hot: false,
    alt: 'Logo Free Fire',
    bg: '#FFFFFF',
    accent: '#0369A1',
    chromeTone: 'blue',
    eventTitle: 'Theatre of Torment',
  },
};

export function resolveGameLogoKey(codeOrName) {
  if (!codeOrName) return null;
  const s = String(codeOrName).trim().toUpperCase();
  if (GAME_LOGO_MAP[s]) return s;
  if (s.includes('VALORANT') || s.includes('VALO')) return 'VALO';
  if (s.includes('MOBILE LEGENDS') || s.includes('MLBB')) return 'MLBB';
  if (s.includes('GENSHIN') || s === 'GI') return 'GI';
  if (s.includes('FREE FIRE') || s === 'FF') return 'FF';
  return null;
}

export function getGameVisualMeta(game) {
  const key = resolveGameLogoKey(game?.kode || game?.nama);
  const m = key ? GAME_LOGO_MAP[key] : null;
  return {
    key: key || String(game?.kode || 'GAME').toUpperCase(),
    src: m?.src || null,
    banner: m?.banner || '/store-art/bg-mlbb.jpg',
    cardArt: m?.cardArt || '/store-art/game-mlbb.webp',
    publisher: m?.publisher || 'Official Top-Up',
    genre: m?.genre || 'Top Up',
    hot: Boolean(m?.hot),
    bg: m?.bg || '#111111',
    accent: m?.accent || '#00CCFF',
    chromeTone: m?.chromeTone || 'cyan',
    eventTitle: m?.eventTitle || game?.nama || 'Event Spesial',
  };
}

const rupiahFmt = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
const numberFmt = new Intl.NumberFormat('id-ID');
export const formatRupiah = (n) =>
  Number.isFinite(Number(n ?? 0)) ? rupiahFmt.format(Number(n ?? 0)) : 'Rp 0';
export const formatNumber = (n) =>
  Number.isFinite(Number(n ?? 0)) ? numberFmt.format(Number(n ?? 0)) : '0';
export const formatPaymentMethod = (code) => PAYMENT_LABELS[code] || code || '-';

export function formatDateTime(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatCompactDateTime(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '-';
  const day = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(d)
    .replace('.', ':');
  return `${day} · ${time}`;
}

// [FITUR] Shared Hooks bersama (sinkron keranjang sessionStorage, klik-luar/Escape, toast & salin teks)
export function useSessionState(key, fallback = []) {
  const [value, setValue] = useState(() => {
    try {
      const parsed = JSON.parse(window.sessionStorage.getItem(key) || '');
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(value));
      window.dispatchEvent(new CustomEvent('madtpedia-session-sync', { detail: { key } }));
    } catch {
      // abaikan error penyimpanan browser (mode privat/kuota penuh)
    }
  }, [key, value]);
  return [value, setValue];
}

export function useDismiss(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined;

    const onOut = (e) => {
      if (ref?.current && !ref.current.contains(e.target)) {
        onClose();
      }
    };

    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', onOut);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOut);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, onClose]);
}

export function useFeedback(initialToast = null) {
  const [toast, setToast] = useState(initialToast);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const copy = useCallback(async (key, text, label) => {
    try {
      await navigator.clipboard.writeText(String(text));
    } catch {
      // abaikan jika izin clipboard tidak tersedia
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 2000);
    setToast(`${label} disalin.`);
  }, []);

  return { toast, setToast, copiedKey, copy };
}
