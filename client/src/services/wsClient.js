import { getWsBaseUrl } from '../utils/config.js';

const MAX_RECONNECT_DELAY_MS = 15000;
const BASE_RECONNECT_DELAY_MS = 1000;

export function buildMatchWsUrl(matchId, since = 0) {
  const base = getWsBaseUrl().replace(/\/ws$/, '');
  const params = new URLSearchParams({
    matchId: String(matchId),
    since: String(Math.max(0, Number(since) || 0)),
  });
  return `${base}/ws?${params.toString()}`;
}

export class MatchWebSocketClient {
  constructor() {
    this.socket = null;
    this.matchId = null;
    this.lastProcessedSeq = 0;
    this.status = 'idle';
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.manualDisconnect = false;
    this.autoReconnect = true;
    this.eventListeners = new Map();
    this.statusListeners = new Set();
  }

  setStatus(nextStatus) {
    this.status = nextStatus;
    for (const listener of this.statusListeners) {
      try {
        listener(nextStatus);
      } catch {}
    }
  }

  onStatusChange(listener) {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  on(eventType, handler) {
    let handlers = this.eventListeners.get(eventType);
    if (!handlers) {
      handlers = new Set();
      this.eventListeners.set(eventType, handlers);
    }
    handlers.add(handler);
    return () => handlers.delete(handler);
  }

  emitEvent(eventType, payload) {
    const handlers = this.eventListeners.get(eventType);
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(payload);
        } catch {}
      }
    }
    const wildcard = this.eventListeners.get('*');
    if (wildcard) {
      for (const handler of wildcard) {
        try {
          handler(payload);
        } catch {}
      }
    }
  }

  connect({ matchId, since = 0, autoReconnect = true } = {}) {
    if (!matchId) {
      throw new Error('matchId is required to connect to WebSocket');
    }

    this.disconnect();
    this.matchId = matchId;
    this.lastProcessedSeq = Math.max(0, Number(since) || 0);
    this.autoReconnect = autoReconnect;
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    this.openSocket();
  }

  openSocket() {
    if (!this.matchId || this.manualDisconnect) {
      return;
    }

    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
    const wsUrl = buildMatchWsUrl(this.matchId, this.lastProcessedSeq);
    const socket = new WebSocket(wsUrl);
    this.socket = socket;

    socket.onopen = () => {
      if (this.socket !== socket) {
        return;
      }
      this.reconnectAttempts = 0;
      this.setStatus('connected');
    };

    socket.onmessage = (messageEvent) => {
      if (this.socket !== socket) {
        return;
      }

      let data;
      try {
        data = JSON.parse(messageEvent.data);
      } catch {
        return;
      }

      if (data.type === 'replay_started') {
        this.setStatus('replaying');
      } else if (data.type === 'replay_completed') {
        this.setStatus('connected');
      }

      // Duplicate protection for delivery events using monotonic sequence numbers.
      if (data.type === 'ball') {
        const seq = Number(data.seq);
        if (!Number.isInteger(seq) || seq <= this.lastProcessedSeq) {
          return;
        }
        this.lastProcessedSeq = seq;
      }

      this.emitEvent(data.type, data);
    };

    socket.onerror = () => {
      if (this.socket !== socket) {
        return;
      }
      this.setStatus('error');
    };

    socket.onclose = () => {
      if (this.socket !== socket) {
        return;
      }
      this.socket = null;

      if (this.manualDisconnect || !this.autoReconnect) {
        this.setStatus('disconnected');
        return;
      }

      this.scheduleReconnect();
    };
  }

  scheduleReconnect() {
    if (this.reconnectTimer || this.manualDisconnect || !this.matchId) {
      return;
    }

    const delay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_DELAY_MS * Math.pow(2, this.reconnectAttempts)
    );
    this.reconnectAttempts += 1;
    this.setStatus('reconnecting');

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  disconnect() {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      const active = this.socket;
      this.socket = null;
      active.onopen = null;
      active.onmessage = null;
      active.onerror = null;
      active.onclose = null;
      try {
        active.close(1000, 'Client disconnected');
      } catch {}
    }
    this.setStatus('disconnected');
  }
}

export function createMatchWebSocketClient() {
  return new MatchWebSocketClient();
}
