import { apiClient } from './apiClient.js';

export async function fetchMatchLeaderboard(matchId, { page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/leaderboard?${params.toString()}`);
}

export async function fetchMyLeaderboardStats() {
  return apiClient.get('/leaderboard/me');
}
