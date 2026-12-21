import { useEffect, useRef, useState } from 'react';
import { createMatchWebSocketClient } from '../services/wsClient.js';

export function useWebSocket({ matchId, initialSince = 0, enabled = false, onEvent } = {}) {
  const clientRef = useRef(null);
  const onEventRef = useRef(onEvent);
  const sinceRef = useRef(initialSince);
  const [status, setStatus] = useState('idle');
  const [lastSeq, setLastSeq] = useState(initialSince);

  onEventRef.current = onEvent;
  sinceRef.current = initialSince;

  useEffect(() => {
    setLastSeq(sinceRef.current);
    if (!enabled || !matchId) {
      setStatus('idle');
      return undefined;
    }

    const client = createMatchWebSocketClient();
    clientRef.current = client;

    const unsubStatus = client.onStatusChange((nextStatus) => {
      setStatus(nextStatus);
    });

    const unsubAll = client.on('*', (event) => {
      if (event?.type === 'ball' && Number.isInteger(event.seq)) {
        setLastSeq((prev) => Math.max(prev, event.seq));
      }
      if (typeof onEventRef.current === 'function') {
        onEventRef.current(event);
      }
    });

    client.connect({ matchId, since: sinceRef.current });

    return () => {
      unsubStatus();
      unsubAll();
      client.disconnect();
      clientRef.current = null;
    };
  }, [matchId, enabled]);

  return {
    status,
    lastSeq,
    disconnect: () => clientRef.current?.disconnect(),
  };
}
