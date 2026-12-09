import { api } from './api';

export const bitcoinApi = {
  overview: () => api.get('/bitcoin/overview'),
  saveProgress: (payload) => api.post('/bitcoin/progress', payload),
  toggleBookmark: (lessonId) => api.post(`/bitcoin/bookmarks/${lessonId}`),
  history: () => api.get('/bitcoin/history'),
  recordHistory: (payload) => api.post('/bitcoin/history', payload),
};
