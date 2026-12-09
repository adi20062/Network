const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/+$/, '');

let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

export function getCsrfToken() {
  return csrfToken;
}

export class ApiError extends Error {
  constructor(message, status = 500, errors = null, data = null, retryAfter = 0, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.data = data;
    this.retryAfter = Number(retryAfter) || 0;
    this.code = code;
  }
}

export function extractRetryAfter(response, payload) {
  const fromBody = Number(payload?.retry_after ?? payload?.errors?.retry_after ?? payload?.data?.retry_after ?? 0);
  if (fromBody > 0) return fromBody;
  const headerVal = Number(response?.headers?.get?.('Retry-After') ?? 0);
  return Number.isFinite(headerVal) && headerVal > 0 ? headerVal : 0;
}

export function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    signal,
    timeoutMs = 15000,
    retries,
  } = options;
  const upperMethod = method.toUpperCase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isIdempotent = upperMethod === 'GET' || upperMethod === 'HEAD';
  const maxRetries = Number.isFinite(retries) ? Math.max(0, Math.min(2, retries)) : (isIdempotent ? 1 : 0);

  const csrfHeader =
    csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(upperMethod)
      ? { 'X-CSRF-Token': csrfToken }
      : {};

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const serializedBody =
    body !== undefined
      ? (isFormData ? body : typeof body === 'string' ? body : JSON.stringify(body))
      : undefined;

  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        if (timer) clearTimeout(timer);
        const abortErr = new DOMException('Request aborted', 'AbortError');
        throw abortErr;
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const config = {
      method: upperMethod,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...csrfHeader,
        ...headers,
      },
      ...(serializedBody !== undefined ? { body: serializedBody } : {}),
    };

    let response;
    try {
      response = await fetch(`${API_BASE}${normalizedPath}`, config);
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);

      if (err.name === 'AbortError' && signal?.aborted) {
        throw err;
      }
      lastError = new ApiError(
        err.name === 'AbortError'
          ? 'Request timed out while waiting for the server.'
          : 'Network error: unable to reach the API server.',
        err.name === 'AbortError' ? 504 : 0,
        null,
        null,
        0,
        err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR'
      );
      if (attempt < maxRetries && isIdempotent) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        continue;
      }
      throw lastError;
    }

    if (timer) clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);

    const contentType = response.headers.get('content-type') || '';
    let payload;
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = { success: response.ok, message: response.ok ? text : response.statusText, data: null };
    }

    if (!response.ok || payload?.success === false) {
      if (attempt < maxRetries && isIdempotent && [502, 503, 504].includes(response.status)) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        continue;
      }
      const retryAfter = extractRetryAfter(response, payload);
      throw new ApiError(
        payload?.message || `Request failed with status ${response.status}`,
        response.status,
        payload?.errors || null,
        payload?.data ?? null,
        retryAfter,
        payload?.code || payload?.error || null
      );
    }

    return payload;
  }

  throw lastError || new ApiError('Request failed.', 500, null, null, 0, 'SERVER_ERROR');
}

export const api = {
  get: (path, params, opts = {}) => apiRequest(`${path}${buildQuery(params)}`, { ...opts, method: 'GET' }),
  post: (path, body, opts = {}) => apiRequest(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts = {}) => apiRequest(path, { ...opts, method: 'PUT', body }),
  patch: (path, body, opts = {}) => apiRequest(path, { ...opts, method: 'PATCH', body }),
  delete: (path, opts = {}) => apiRequest(path, { ...opts, method: 'DELETE' }),
  upload: (path, formData, opts = {}) => apiRequest(path, { ...opts, method: 'POST', body: formData }),
};
