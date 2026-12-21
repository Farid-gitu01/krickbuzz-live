import { apiClient } from './apiClient.js';

export async function fetchMatchAiCommentary(matchId, { since = 0, limit = 100 } = {}) {
  const params = new URLSearchParams({
    since: String(since),
    limit: String(limit),
  });
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/ai-commentary?${params.toString()}`);
}

export async function askMatchQuestion(matchId, question) {
  return apiClient.post(`/matches/${encodeURIComponent(matchId)}/ask`, { question });
}
