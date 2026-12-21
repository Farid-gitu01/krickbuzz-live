import { apiClient } from './apiClient.js';

export async function fetchMatches({ status, tournament, search, page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status && status !== 'all') {
    params.set('status', status);
  }
  if (tournament) {
    params.set('tournament', tournament);
  }
  if (search) {
    params.set('search', search);
  }
  return apiClient.get(`/matches?${params.toString()}`);
}

export async function fetchMatchById(matchId) {
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}`);
}

export async function fetchMatchScore(matchId) {
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/score`);
}

export async function fetchMatchBalls(matchId, { since = 0, limit = 50, innings } = {}) {
  const params = new URLSearchParams({
    since: String(Math.max(0, Number(since) || 0)),
    limit: String(limit),
  });
  if (innings === 1 || innings === 2) {
    params.set('innings', String(innings));
  }
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/balls?${params.toString()}`);
}
