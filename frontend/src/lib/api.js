const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message || 'Terjadi kesalahan saat menghubungi server');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'API_ERROR';
    this.details = details;
  }
}

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    searchParams.set(key, String(value));
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export async function apiRequest(path, options = {}) {
  const { body, headers, signal, ...rest } = options;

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
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Tidak dapat terhubung ke server API. Pastikan backend Express berjalan di http://localhost:3001.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errObj = payload?.error || {};
    throw new ApiError(
      response.status,
      errObj.code || `HTTP_${response.status}`,
      errObj.message || `Permintaan gagal dengan status ${response.status}`,
      errObj.details ?? null
    );
  }

  return payload;
}

export const api = {
  getOptions(signal) {
    return apiRequest('/api/options', { signal });
  },

  getDashboardSummary(filters = {}, signal) {
    const qs = buildQueryString({
      search: filters.search?.trim(),
      status: filters.status,
      gameId: filters.gameId,
    });
    return apiRequest(`/api/dashboard/summary${qs}`, { signal });
  },

  getOrders(params = {}, signal) {
    const qs = buildQueryString({
      search: params.search?.trim(),
      status: params.status,
      gameId: params.gameId,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
      page: params.page,
      limit: params.limit,
    });
    return apiRequest(`/api/orders${qs}`, { signal });
  },

  getOrderDetail(idOrCode, signal) {
    return apiRequest(`/api/orders/${encodeURIComponent(idOrCode)}`, { signal });
  },

  createOrder(payload) {
    return apiRequest('/api/orders', { method: 'POST', body: payload });
  },

  transitionOrderStatus(id, payload) {
    return apiRequest(`/api/orders/${id}/status`, { method: 'PATCH', body: payload });
  },

  deleteOrder(id) {
    return apiRequest(`/api/orders/${id}`, { method: 'DELETE' });
  },

  getGames(params = {}, signal) {
    const qs = buildQueryString({
      search: params.search?.trim(),
      aktif: params.aktif,
    });
    return apiRequest(`/api/games${qs}`, { signal });
  },

  createGame(payload) {
    return apiRequest('/api/games', { method: 'POST', body: payload });
  },

  updateGame(id, payload) {
    return apiRequest(`/api/games/${id}`, { method: 'PUT', body: payload });
  },

  deleteGame(id) {
    return apiRequest(`/api/games/${id}`, { method: 'DELETE' });
  },

  getProducts(params = {}, signal) {
    const qs = buildQueryString({
      gameId: params.gameId,
      aktif: params.aktif,
      onlyInStock: params.onlyInStock,
      search: params.search?.trim(),
    });
    return apiRequest(`/api/products${qs}`, { signal });
  },

  createProduct(payload) {
    return apiRequest('/api/products', { method: 'POST', body: payload });
  },

  updateProduct(id, payload) {
    return apiRequest(`/api/products/${id}`, { method: 'PUT', body: payload });
  },

  deleteProduct(id) {
    return apiRequest(`/api/products/${id}`, { method: 'DELETE' });
  },
};
