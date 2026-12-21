import { apiClient } from './apiClient.js';

export async function fetchMatchChatHistory(matchId, { limit = 40, before = '' } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) {
    params.set('before', String(before));
  }
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/chat?${params.toString()}`);
}

export async function sendMatchChatMessage(matchId, text) {
  return apiClient.post(`/matches/${encodeURIComponent(matchId)}/chat`, { text });
}
