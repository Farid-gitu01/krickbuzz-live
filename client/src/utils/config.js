function normalizeBaseUrl(rawUrl, fallback) {
  const value = (rawUrl || '').trim();
  if (!value) {
    return fallback;
  }
  return value.replace(/\/+$/, '');
}

export function getApiBaseUrl() {
  return normalizeBaseUrl(import.meta?.env?.VITE_API_URL, '/api');
}

export function getWsBaseUrl() {
  const configured = normalizeBaseUrl(import.meta?.env?.VITE_WS_URL, '');
  if (configured) {
    return configured;
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}`;
  }
  return 'ws://localhost:5000';
}
