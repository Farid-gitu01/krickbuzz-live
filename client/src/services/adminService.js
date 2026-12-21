import { apiClient } from './apiClient.js';

export async function fetchAdminOverview() {
  return apiClient.get('/admin/overview');
}

export async function fetchAdminUsers({
  search = '',
  role = 'all',
  status = 'all',
  page = 1,
  limit = 10,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set('search', search);
  if (role && role !== 'all') params.set('role', role);
  if (status && status !== 'all') params.set('status', status);
  return apiClient.get(`/admin/users?${params.toString()}`);
}

export async function updateAdminUserStatus(userId, isActive) {
  return apiClient.patch(`/admin/users/${encodeURIComponent(userId)}/status`, { isActive });
}

export async function fetchAdminChat({ matchId = '', search = '', page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (matchId && matchId !== 'all') params.set('matchId', matchId);
  if (search) params.set('search', search);
  return apiClient.get(`/admin/chat?${params.toString()}`);
}

export async function createAdminMatch(payload) {
  return apiClient.post('/matches', payload);
}

export async function updateAdminMatch(matchId, updates) {
  return apiClient.patch(`/matches/${encodeURIComponent(matchId)}`, updates);
}

export async function deleteAdminMatch(matchId) {
  return apiClient.delete(`/matches/${encodeURIComponent(matchId)}`);
}

export async function fetchAdminSimulatorStatus(matchId) {
  return apiClient.get(`/admin/matches/${encodeURIComponent(matchId)}/simulator/status`);
}

export async function controlAdminSimulator(matchId, action, body = undefined) {
  return apiClient.post(
    `/admin/matches/${encodeURIComponent(matchId)}/simulator/${encodeURIComponent(action)}`,
    body
  );
}
