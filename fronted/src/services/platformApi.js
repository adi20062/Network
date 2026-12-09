import { api } from './api';

export const protocolsApi = {
  list: (params) => api.get('/protocols', params),
  categories: () => api.get('/protocols/categories'),
  get: (idOrSlug) => api.get(`/protocols/${encodeURIComponent(idOrSlug)}`),
  create: (payload) => api.post('/protocols', payload),
  update: (id, payload) => api.put(`/protocols/${id}`, payload),
  remove: (id) => api.delete(`/protocols/${id}`),
  toggleBookmark: (id, personalNote) =>
    api.post(`/protocols/${id}/bookmark`, personalNote !== undefined ? { personal_note: personalNote } : {}),
  bookmarks: () => api.get('/protocols/bookmarks'),
};

export const platformApi = {
  health: () => api.get('/health'),
  languages: (params) => api.get('/languages', params),
  languageDetail: (idOrSlug) => api.get(`/languages/${encodeURIComponent(idOrSlug)}`),
  technologies: (params) => api.get('/technologies', params),
  technologyDetail: (idOrSlug) => api.get(`/technologies/${encodeURIComponent(idOrSlug)}`),
  tools: (params) => api.get('/tools', params),

  learningSummary: () => api.get('/learning/summary'),
  learningProgress: () => api.get('/learning/progress'),
  updateLearningProgress: (payload) => api.post('/learning/progress', payload),

  projects: (params) => api.get('/projects', params),
  updateProjectProgress: (id, payload) => api.post(`/projects/${id}/progress`, payload),

  examCategories: () => api.get('/exams/categories'),
  examQuestions: (params) => api.get('/exams/questions', params),
  submitExamAttempt: (payload) => api.post('/exams/attempts', payload),
  examAttempts: () => api.get('/exams/attempts'),
  examAttemptDetail: (id) => api.get(`/exams/attempts/${id}`),

  topologies: () => api.get('/topologies'),
  saveTopology: (payload) => api.post('/topologies', payload),
  deleteTopology: (id) => api.delete(`/topologies/${id}`),

  simulatorProgress: () => api.get('/simulators/progress'),
  saveSimulatorProgress: (payload) => api.post('/simulators/progress', payload),
  toggleSimulatorBookmark: (id) => api.post(`/simulators/${encodeURIComponent(id)}/bookmark`),
  submitSimulatorChallenge: (id, payload) => api.post(`/simulators/${encodeURIComponent(id)}/challenge`, payload),

  playgroundExecute: (payload) => api.post('/playground/execute', payload),
  playgroundDemoEcho: (payload) => api.post('/playground/demo-echo', payload),
  playgroundHistory: () => api.get('/playground/history'),
  playgroundDeleteHistory: (id) => api.delete(`/playground/history/${id}`),

  toolDnsLookup: (payload) => api.post('/tools/dns-lookup', payload),
  toolHttpHeaders: (payload) => api.post('/tools/http-headers', payload),
  toolIpInfo: (payload) => api.post('/tools/ip-info', payload),

  getCookieConsent: () => api.get('/cookie-consent'),
  saveCookieConsent: (payload) => api.post('/cookie-consent', payload),
  revokeCookieConsent: () => api.post('/cookie-consent/revoke'),

  adminOverview: () => api.get('/admin/overview'),
  adminUsers: (params) => api.get('/admin/users', params),
  adminUserDetail: (id) => api.get(`/admin/users/${id}`),
  adminUpdateUser: (id, payload) => api.patch(`/admin/users/${id}`, payload),
  adminSuspendUser: (id, reason) => api.post(`/admin/users/${id}/suspend`, { reason }),
  adminRestoreUser: (id) => api.post(`/admin/users/${id}/restore`),
  adminUpdateUserRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  adminUpdateUserStatus: (id, status) => api.put(`/admin/users/${id}/status`, { status }),
  adminRoles: () => api.get('/admin/roles'),
  adminCreateRole: (payload) => api.post('/admin/roles', payload),
  adminUpdateRole: (id, payload) => api.patch(`/admin/roles/${id}`, payload),
  adminDeleteRole: (id) => api.delete(`/admin/roles/${id}`),
  adminPermissions: () => api.get('/admin/permissions'),
  adminAssignRolePermission: (roleId, permissionId) =>
    api.post(`/admin/roles/${roleId}/permissions`, { permission_id: permissionId }),
  adminRevokeRolePermission: (roleId, permissionId) =>
    api.delete(`/admin/roles/${roleId}/permissions/${permissionId}`),
  adminCreateCategory: (payload) => api.post('/admin/categories', payload),
  adminDeleteCategory: (id) => api.delete(`/admin/categories/${id}`),
  adminCreateLanguage: (payload) => api.post('/admin/languages', payload),
  adminDeleteLanguage: (id) => api.delete(`/admin/languages/${id}`),
  adminCreateTechnology: (payload) => api.post('/admin/technologies', payload),
  adminDeleteTechnology: (id) => api.delete(`/admin/technologies/${id}`),
  adminCreateProject: (payload) => api.post('/admin/projects', payload),
  adminDeleteProject: (id) => api.delete(`/admin/projects/${id}`),
  adminQuestions: (params) => api.get('/admin/questions', params),
  adminCreateQuestion: (payload) => api.post('/admin/questions', payload),
  adminDeleteQuestion: (id) => api.delete(`/admin/questions/${id}`),
  adminSettings: () => api.get('/admin/settings'),
  adminUpdateSettings: (settings) => api.put('/admin/settings', { settings }),
  adminAuditLogs: (params) => api.get('/admin/audit-logs', params),
  adminSecurityEvents: (params) => api.get('/admin/security-events', params),
  adminSecurityAnalytics: (params) => api.get('/admin/security-analytics', params),
};
