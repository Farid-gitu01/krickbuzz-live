import { apiClient } from './apiClient.js';

export async function fetchMatchPredictions(matchId) {
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/predictions`);
}

export async function submitMatchPrediction(matchId, { innings, over, bucket }) {
  return apiClient.post(`/matches/${encodeURIComponent(matchId)}/predictions`, {
    innings,
    over,
    bucket,
  });
}

export async function fetchMatchPredictionHistory(matchId) {
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/predictions/history`);
}

export async function loginWithPassword({ email, password }) {
  return apiClient.post('/auth/login', { email, password });
}

export async function signupFanAccount({ name, email, password }) {
  return apiClient.post('/auth/signup', { name, email, password });
}
