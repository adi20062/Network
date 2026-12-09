import { api } from './api';

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/+$/, '');

export const authApi = {
  csrf: () => api.get('/auth/csrf'),
  me: () => api.get('/auth/me'),
  login: (payload) => api.post('/auth/login', payload),
  verifyTwoFactorLogin: (payload) => api.post('/auth/2fa/verify-login', payload),
  register: (payload) => api.post('/auth/register', payload),
  logout: () => api.post('/auth/logout'),
  logoutAll: () => api.post('/auth/logout-all'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  verifyEmail: (token) => api.post('/auth/verify-email', { token }),
  resendVerification: (email) => api.post('/auth/resend-verification', email ? { email } : {}),
  sendVerificationOtp: (email) => api.post('/auth/send-verification-otp', { email }),
  resendVerificationOtp: (email) => api.post('/auth/resend-verification-otp', { email }),
  verifyEmailOtp: (payload) => api.post('/auth/verify-email-otp', payload),
  verificationStatus: (email) => api.get('/auth/verification-status', { email }),
  googleStatus: () => api.get('/auth/google/status'),
  googleAuthUrl: () => `${API_BASE}/auth/google`,
  changePassword: (payload) => api.post('/auth/change-password', payload),
  requestAccountRecovery: (identifier) => api.post('/auth/account-recovery', { identifier }),
  confirmAccountRecovery: (payload) => api.post('/auth/account-recovery/confirm', payload),

  // Sessions
  getSessions: () => api.get('/auth/sessions'),
  revokeSession: (id) => api.delete(`/auth/sessions/${id}`),

  // TOTP Two-Factor Authentication
  setupTwoFactor: () => api.post('/auth/2fa/setup'),
  verifyTwoFactorSetup: (code) => api.post('/auth/2fa/verify-setup', { code }),
  disableTwoFactor: (payload) => api.post('/auth/2fa/disable', payload),
  regenerateRecoveryCodes: (password) => api.post('/auth/2fa/recovery-codes', { password }),
};

export const profileApi = {
  get: () => api.get('/profile'),
  update: (payload) => api.patch('/profile', payload),
  uploadAvatar: (file) => {
    const fd = new FormData();
    fd.append('avatar', file);
    return api.upload('/profile/avatar', fd);
  },
  requestEmailChange: (payload) => api.post('/profile/change-email', payload),
  deleteAccount: (password) => api.delete('/profile/account', { body: { password } }),
};

export const usersApi = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (payload) => api.put('/users/profile', payload),
  getSettings: () => api.get('/users/settings'),
  updateSettings: (payload) => api.put('/users/settings', payload),
  getNotifications: () => api.get('/users/notifications'),
  markNotificationRead: (id) => api.put(`/users/notifications/${id}/read`),
  getActivity: () => api.get('/users/activity'),
};
