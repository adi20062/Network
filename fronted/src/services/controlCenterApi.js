import { api } from './api';

export const controlCenterApi = {
  csrf: () => api.get('/auth/csrf'),
  me: () => api.get('/admin/auth/me'),
  login: (payload) => api.post('/admin/auth/login', payload),
  logout: () => api.post('/admin/auth/logout'),
  forgotPassword: (email) => api.post('/admin/auth/forgot-password', { email }),
  resetPassword: (payload) => api.post('/admin/auth/reset-password', payload),

  dashboard: () => api.get('/control-center/dashboard'),
  users: (params) => api.get('/control-center/users', params),
  updateUserStatus: (id, account_status) => api.patch(`/control-center/users/${id}/status`, { account_status }),
  deleteUser: (id) => api.delete(`/control-center/users/${id}`),

  admins: () => api.get('/control-center/admins'),
  createAdmin: (payload) => api.post('/control-center/admins', payload),
  updateAdmin: (id, payload) => api.patch(`/control-center/admins/${id}`, payload),
  roles: () => api.get('/control-center/roles'),

  protocols: () => api.get('/control-center/protocols'),
  toggleProtocol: (id) => api.patch(`/control-center/protocols/${id}`),

  auditLogs: (params) => api.get('/control-center/audit-logs', params),
  security: (params) => api.get('/control-center/security', params),
  settings: () => api.get('/control-center/settings'),
  updateSettings: (payload) => api.put('/control-center/settings', payload),
};
