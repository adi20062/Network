import { api, ApiError, extractRetryAfter, getCsrfToken } from './api';

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/+$/, '');

export const aiApi = {
  status: () => api.get('/ai/status'),
  usage: () => api.get('/ai/usage'),
  listConversations: (params) => api.get('/ai/conversations', params),
  createConversation: (payload) => api.post('/ai/conversations', payload),
  getConversation: (id) => api.get(`/ai/conversations/${id}`),
  updateConversation: (id, payload) => api.patch(`/ai/conversations/${id}`, payload),
  deleteConversation: (id) => api.delete(`/ai/conversations/${id}`),
  sendChat: (payload) => api.post('/ai/chat', payload),
  sendFeedback: (payload) => api.post('/ai/feedback', payload),
  uploadAttachment: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.upload('/ai/attachments', fd);
  },

  /**
   * Streams SSE events from /api/ai/chat when supported; parses JSON errors cleanly on non-SSE failures.
   */
  async streamChat(payload, { onMeta, onDelta, onDone, onError, signal } = {}) {
    const csrf = getCsrfToken();
    const res = await fetch(`${API_BASE}/ai/chat`, {
      method: 'POST',
      credentials: 'include',
      signal,
      headers: {
        Accept: 'text/event-stream, application/json',
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify({ ...payload, stream: true }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream')) {
      const data = contentType.includes('application/json') ? await res.json() : null;
      const retryAfter = extractRetryAfter(res, data);
      throw new ApiError(
        data?.message || `Request failed with status ${res.status}`,
        res.status,
        data?.errors || null,
        data?.data ?? null,
        retryAfter,
        data?.error || null
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';

      for (const block of blocks) {
        let eventName = 'message';
        let dataLine = '';
        for (const rawLine of block.split('\n')) {
          if (rawLine.startsWith('event:')) {
            eventName = rawLine.slice(6).trim();
          } else if (rawLine.startsWith('data:')) {
            dataLine += rawLine.slice(5).trim();
          }
        }
        if (!dataLine) continue;
        try {
          const parsed = JSON.parse(dataLine);
          if (eventName === 'meta') onMeta?.(parsed);
          else if (eventName === 'delta') onDelta?.(parsed.text || '');
          else if (eventName === 'done') onDone?.(parsed);
          else if (eventName === 'error') onError?.(parsed);
        } catch {
          // ignore malformed SSE keepalive frame
        }
      }
    }
  },

  // Admin AI Management endpoints
  adminSettings: () => api.get('/admin/ai/settings'),
  adminUpdateSettings: (payload) => api.patch('/admin/ai/settings', payload),
  adminUsage: () => api.get('/admin/ai/usage'),
  adminLogs: (params) => api.get('/admin/ai/logs', params),
  adminKnowledge: () => api.get('/admin/ai/knowledge'),
  adminCreateKnowledge: (payload) => api.post('/admin/ai/knowledge', payload),
  adminDeleteKnowledge: (id) => api.delete(`/admin/ai/knowledge/${id}`),
};
