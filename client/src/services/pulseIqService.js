import { apiClient } from './apiClient.js';

export function fetchPulseIq(matchId) {
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/pulseiq`);
}

export function fetchPulseIqExplanation(matchId) {
  return apiClient.get(`/matches/${encodeURIComponent(matchId)}/pulseiq/explanation`);
}

export function refreshPulseIqExplanation(matchId) {
  return apiClient.post(`/matches/${encodeURIComponent(matchId)}/pulseiq/explanation/refresh`, {});
}
