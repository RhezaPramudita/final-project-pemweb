import { useCallback, useEffect, useState } from 'react';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const MERCHANT_QRIS_INFO = {
  name: 'AZFAR TAMBAL BAN',
  city: 'JEMBER',
  nmid: 'ID1025438841088',
  staticImageUrl: '/qris-madtpedia.jpg',
};

export function downloadStaticQrisPoster(kodePesanan) {
  const link = document.createElement('a');
  link.href = MERCHANT_QRIS_INFO.staticImageUrl;
  link.download = `QRIS-STATIS-${kodePesanan || 'MADTPEDIA'}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// --- API CLIENT ---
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
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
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
    throw new ApiError(response.status, e.code || `HTTP_${response.status}`, e.message || `Error ${response.status}`, e.details ?? null);
  }
  return payload;
}

export const api = {
  getOptions: (signal) => apiRequest('/api/options', { signal }),
  getDashboardSummary: (f = {}, signal) =>
    apiRequest(`/api/dashboard/summary${buildQuery({ search: f.search, status: f.status, gameId: f.gameId })}`, { signal }),
  getOrders: (p = {}, signal) => apiRequest(`/api/orders${buildQuery(p)}`, { signal }),
  getOrderDetail: (idOrCode, signal) => apiRequest(`/api/orders/${encodeURIComponent(idOrCode)}`, { signal }),
  createOrder: (body) => apiRequest('/api/orders', { method: 'POST', body }),
  transitionOrderStatus: (id, body) => apiRequest(`/api/orders/${id}/status`, { method: 'PATCH', body }),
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

// --- FORMAT & CONFIG ---
const makeStatus = (label, titleCase, hex, darkText = true, description = label) => ({
  label, shortLabel: label, titleCase, color: hex, bgHex: hex, barColor: hex, dotColorHex: hex,
  textHex: darkText ? '#111111' : '#FFFFFF',
  bgClass: `bg-[${hex}] ${darkText ? 'text-[#111111]' : 'text-white'} border-[#111111]`,
  dotClass: darkText ? 'bg-[#111111]' : 'bg-white',
  description,
});

const CANCELLED = makeStatus('DIBATALKAN', 'Dibatalkan', '#0369A1', false, 'Pesanan dibatalkan');

export const STATUS_CONFIG = {
  MENUNGGU: makeStatus('MENUNGGU PEMBAYARAN', 'Menunggu Pembayaran', '#7DD3FC', true, 'Menunggu pembayaran'),
  DIPROSES: makeStatus('MENUNGGU PEMBAYARAN', 'Menunggu Pembayaran', '#38BDF8', true, 'Menunggu konfirmasi'),
  SELESAI: makeStatus('SELESAI', 'Selesai', '#00CCFF', true, 'Pesanan selesai'),
  DIBATALKAN: CANCELLED,
  REFUND: CANCELLED,
};

export const PAYMENT_LABELS = { QRIS: 'QRIS', TRANSFER_BANK: 'Transfer', EWALLET: 'E-Wallet' };

const DONE_ACT = { label: 'Selesaikan Pesanan', confirmTitle: 'Selesaikan pesanan ini?', confirmDesc: 'Status pesanan diubah menjadi Selesai.', tone: 'cyan' };
const CANCEL_ACT = { label: 'Batalkan', confirmTitle: 'Batalkan pesanan ini?', confirmDesc: 'Status pesanan diubah menjadi Dibatalkan.', tone: 'danger' };
export const ACTION_CONFIG = { PROSES: DONE_ACT, SELESAI: { ...DONE_ACT, label: 'Tandai Selesai' }, BATALKAN: CANCEL_ACT, REFUND: CANCEL_ACT };

export const GAME_LOGO_MAP = {
  VALO: { key: 'VALO', src: '/logos/valorant.png', banner: '/store-art/bg-valorant.webp', cardArt: '/store-art/game-valorant.jpg', publisher: 'Riot Games', genre: 'FPS', hot: true, alt: 'Logo Valorant', bg: '#FFFFFF', accent: '#0369A1', chromeTone: 'blue', eventTitle: 'Snowfall Bundle' },
  MLBB: { key: 'MLBB', src: '/logos/mlbb.png', banner: '/store-art/bg-mlbb.jpg', cardArt: '/store-art/game-mlbb.webp', publisher: 'Moonton', genre: 'MOBA', hot: true, alt: 'Logo Mobile Legends', bg: '#111111', accent: '#00CCFF', chromeTone: 'cyan', eventTitle: 'SpongeBob x MLBB' },
  GI: { key: 'GI', src: '/logos/genshin.png', banner: '/store-art/bg-genshin.jpg', cardArt: '/store-art/game-genshin.webp', publisher: 'HoYoverse', genre: 'RPG', hot: false, alt: 'Logo Genshin Impact', bg: '#FFFFFF', accent: '#00CCFF', chromeTone: 'cyan', eventTitle: 'The Lone Light Knocks at Night' },
  FF: { key: 'FF', src: '/logos/freefire.png', banner: '/store-art/bg-freefire.jpg', cardArt: '/store-art/game-freefire.webp', publisher: 'Garena', genre: 'Battle Royale', hot: false, alt: 'Logo Free Fire', bg: '#FFFFFF', accent: '#0369A1', chromeTone: 'blue', eventTitle: 'Theatre of Torment' },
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
    src: m?.src || null, banner: m?.banner || '/store-art/bg-mlbb.jpg', cardArt: m?.cardArt || '/store-art/game-mlbb.webp',
    publisher: m?.publisher || 'Official Top-Up', genre: m?.genre || 'Top Up', hot: Boolean(m?.hot),
    bg: m?.bg || '#111111', accent: m?.accent || '#00CCFF', chromeTone: m?.chromeTone || 'cyan',
    eventTitle: m?.eventTitle || game?.nama || 'Event Spesial',
  };
}

const rupiahFmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const numberFmt = new Intl.NumberFormat('id-ID');
export const formatRupiah = (n) => (Number.isFinite(Number(n ?? 0)) ? rupiahFmt.format(Number(n ?? 0)) : 'Rp 0');
export const formatNumber = (n) => (Number.isFinite(Number(n ?? 0)) ? numberFmt.format(Number(n ?? 0)) : '0');
export const formatPaymentMethod = (code) => PAYMENT_LABELS[code] || code || '-';

export function formatDateTime(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

export function formatCompactDateTime(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '-';
  const day = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
  const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace('.', ':');
  return `${day} · ${time}`;
}

// --- SHARED WORKFLOW HOOKS (1 logic shared across screens) ---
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
    try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  }, [key, value]);
  return [value, setValue];
}

export function useAuthSession(storageKey) {
  const [user, setUser] = useState(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(storageKey) || '');
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  });
  const login = useCallback((payload) => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(payload)); } catch { /* ignore */ }
    setUser(payload);
  }, [storageKey]);
  const logout = useCallback(() => {
    try { window.localStorage.removeItem(storageKey); } catch { /* ignore */ }
    setUser(null);
  }, [storageKey]);
  return { user, login, logout };
}

export function useDismiss(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const onOut = (e) => { if (ref?.current && !ref.current.contains(e.target)) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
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
    try { await navigator.clipboard.writeText(String(text)); } catch { /* ignore */ }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 2000);
    setToast(`${label} disalin.`);
  }, []);

  return { toast, setToast, copiedKey, copy };
}
