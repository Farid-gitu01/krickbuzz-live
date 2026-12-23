import { WebSocket, WebSocketServer } from 'ws';
import { isDatabaseReady } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { Match } from '../models/Match.js';
import { getLatestPersistedSequence, getReplayBatch } from '../services/ballService.js';
import { generateBallCommentary } from '../services/commentaryService.js';
import { getMatchScore } from '../services/scoringService.js';
import { isOriginAllowed, parseAndValidateWsRequest } from './wsValidator.js';

const DEFAULT_HEARTBEAT_MS = 30000;
const DEFAULT_REPLAY_BATCH_SIZE = 100;
const DEFAULT_MAX_REPLAY_BUFFERED_BYTES = 512 * 1024;
const DEFAULT_REPLAY_DRAIN_TIMEOUT_MS = 2000;
const DEFAULT_MAX_LIVE_BUFFER_SIZE = 500;
const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_BUFFERED_BYTES = 1024 * 1024;
const MAX_TOTAL_CONNECTIONS = 1000;

let wss = null;
let heartbeatTimer = null;
let attachedHttpServer = null;
let upgradeHandler = null;
let hubOptions = {
  replayBatchSize: DEFAULT_REPLAY_BATCH_SIZE,
  maxReplayBufferedBytes: DEFAULT_MAX_REPLAY_BUFFERED_BYTES,
  replayDrainTimeoutMs: DEFAULT_REPLAY_DRAIN_TIMEOUT_MS,
  maxLiveBufferSize: DEFAULT_MAX_LIVE_BUFFER_SIZE,
};

const matchSubscriptions = new Map();
const lastBroadcastSeqByMatch = new Map();

function rejectUpgrade(socket, statusCode, message) {
  const statusText =
    statusCode === 400
      ? 'Bad Request'
      : statusCode === 403
        ? 'Forbidden'
        : statusCode === 404
          ? 'Not Found'
          : statusCode === 429
            ? 'Too Many Requests'
            : 'Service Unavailable';

  if (!socket.destroyed) {
    socket.write(
      `HTTP/1.1 ${statusCode} ${statusText}\r\n` +
        'Content-Type: text/plain\r\n' +
        'Connection: close\r\n' +
        `Content-Length: ${Buffer.byteLength(message)}\r\n\r\n` +
        message
    );
    socket.destroy();
  }
}

function addSubscription(matchId, client) {
  let subscribers = matchSubscriptions.get(matchId);
  if (!subscribers) {
    subscribers = new Set();
    matchSubscriptions.set(matchId, subscribers);
  }
  subscribers.add(client);
}

function removeSubscription(client) {
  const matchId = client?.matchId;
  if (!matchId) {
    return;
  }
  const subscribers = matchSubscriptions.get(matchId);
  if (!subscribers) {
    return;
  }
  subscribers.delete(client);
  if (subscribers.size === 0) {
    matchSubscriptions.delete(matchId);
  }
}

function closeSlowClient(client, reason = 'Slow consumer: backpressure exceeded') {
  removeSubscription(client);
  try {
    if (client.readyState === WebSocket.OPEN) {
      client.close(1008, reason);
    } else {
      client.terminate();
    }
  } catch {}
}

function safeSend(client, serializedPayload) {
  if (!client || client.readyState !== WebSocket.OPEN) {
    return false;
  }

  if (client.bufferedAmount > MAX_BUFFERED_BYTES) {
    closeSlowClient(client);
    return false;
  }

  try {
    client.send(serializedPayload, (err) => {
      if (err) {
        removeSubscription(client);
        try {
          client.terminate();
        } catch {}
      }
    });
    return true;
  } catch {
    removeSubscription(client);
    try {
      client.terminate();
    } catch {}
    return false;
  }
}

async function waitForBufferDrain(client, maxBytes, timeoutMs) {
  if (!client || client.readyState !== WebSocket.OPEN) {
    return false;
  }

  if (client.bufferedAmount <= maxBytes) {
    return true;
  }

  const deadline = Date.now() + timeoutMs;
  while (client.readyState === WebSocket.OPEN && client.bufferedAmount > maxBytes) {
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  return client.readyState === WebSocket.OPEN && client.bufferedAmount <= maxBytes;
}

export function buildBallEvent(ball, matchId) {
  const seq = ball.seq ?? ball.sequence;
  return {
    type: 'ball',
    seq,
    matchId,
    inningsNumber: ball.inningsNumber,
    overNumber: ball.overNumber,
    ballInOver: ball.ballInOver,
    ballDisplay: ball.ballDisplay,
    isLegalDelivery: ball.isLegalDelivery,
    runs: ball.totalRuns,
    batterRuns: ball.batterRuns,
    extras: ball.extraRuns,
    extraType: ball.extraType,
    isBoundary: Boolean(ball.isBoundary),
    isWicket: Boolean(ball.isWicket),
    wicketType: ball.wicketType || 'none',
    dismissedPlayer: ball.dismissedPlayer || '',
    batterName: ball.batterName,
    nonStrikerName: ball.nonStrikerName,
    bowlerName: ball.bowlerName,
    description: ball.description,
    commentary: ball.commentary || generateBallCommentary(ball),
    scoreSnapshot: ball.scoreSnapshot,
    timestamp: ball.createdAt || new Date().toISOString(),
  };
}

export function buildScoreEvent(scoreSummary, seq, matchId, timestamp) {
  return {
    type: 'score',
    seq,
    matchId,
    ...scoreSummary,
    timestamp,
  };
}

export function buildMatchStatusEvent({
  seq,
  matchId,
  status,
  currentInnings,
  transitionedInnings = false,
  completed = false,
  resultSummary = '',
  timestamp,
}) {
  return {
    type: 'match_status',
    seq,
    matchId,
    status,
    currentInnings,
    transitionedInnings: Boolean(transitionedInnings),
    completed: Boolean(completed),
    resultSummary: resultSummary || '',
    timestamp,
  };
}

function buildDeliverySerializedPayloads(matchId, deliveryResult) {
  const ball = deliveryResult.ball;
  const seq = ball.seq ?? ball.sequence;
  const timestamp = ball.createdAt || new Date().toISOString();

  const serializedPayloads = [JSON.stringify(buildBallEvent(ball, matchId))];

  if (deliveryResult.scoreSummary) {
    serializedPayloads.push(
      JSON.stringify(buildScoreEvent(deliveryResult.scoreSummary, seq, matchId, timestamp))
    );
  }

  if (deliveryResult.transitionedInnings || deliveryResult.completed) {
    serializedPayloads.push(
      JSON.stringify(
        buildMatchStatusEvent({
          seq,
          matchId,
          status: deliveryResult.matchStatus,
          currentInnings: deliveryResult.currentInnings,
          transitionedInnings: deliveryResult.transitionedInnings,
          completed: deliveryResult.completed,
          resultSummary: deliveryResult.resultSummary,
          timestamp,
        })
      )
    );
  }

  return { seq, serializedPayloads };
}

export function broadcastToMatch(matchId, eventPayload) {
  const subscribers = matchSubscriptions.get(matchId);
  if (!subscribers || subscribers.size === 0) {
    return 0;
  }

  let serialized;
  try {
    serialized = JSON.stringify(eventPayload);
  } catch {
    return 0;
  }

  let sentCount = 0;
  for (const client of Array.from(subscribers)) {
    if (client.readyState === WebSocket.OPEN) {
      if (safeSend(client, serialized)) {
        sentCount += 1;
      }
    } else if (client.readyState === WebSocket.CLOSED || client.readyState === WebSocket.CLOSING) {
      removeSubscription(client);
    }
  }

  return sentCount;
}

export function buildChatEvent(matchId, chatMessage) {
  return {
    type: 'chat',
    matchId,
    message: chatMessage,
    timestamp: chatMessage?.createdAt || new Date().toISOString(),
  };
}

export function broadcastChatMessage(matchId, chatMessage) {
  if (!matchId || !chatMessage) {
    return 0;
  }
  return broadcastToMatch(matchId, buildChatEvent(matchId, chatMessage));
}

export function buildAiCommentaryEvent(matchId, aiCommentary) {
  return {
    type: 'ai_commentary',
    matchId,
    seq: aiCommentary?.seq ?? aiCommentary?.ballSequence,
    ballId: aiCommentary?.ballId,
    inningsNumber: aiCommentary?.inningsNumber,
    commentary: aiCommentary?.commentary,
    model: aiCommentary?.model,
    aiCommentary,
    timestamp: aiCommentary?.createdAt || new Date().toISOString(),
  };
}

export function broadcastAiCommentary(matchId, aiCommentary) {
  if (!matchId || !aiCommentary) {
    return 0;
  }
  return broadcastToMatch(matchId, buildAiCommentaryEvent(matchId, aiCommentary));
}

export function broadcastMatchControlStatus(matchId, statusPayload = {}) {
  if (!matchId) {
    return 0;
  }
  return broadcastToMatch(matchId, {
    ...buildMatchStatusEvent({
      seq: statusPayload.seq ?? 0,
      matchId,
      status: statusPayload.status,
      currentInnings: statusPayload.currentInnings ?? null,
      transitionedInnings: false,
      completed: Boolean(statusPayload.completed),
      resultSummary: statusPayload.resultSummary || '',
      timestamp: new Date().toISOString(),
    }),
    simulationStatus: statusPayload.simulationStatus || 'idle',
    isRunning: Boolean(statusPayload.isRunning),
  });
}

export function broadcastPulseIqUpdate(matchId, snapshot) {
  if (!matchId || !snapshot) return 0;
  return broadcastToMatch(matchId, {
    type: 'pulseiq_update',
    matchId,
    seq: snapshot.sourceSequence?.last ?? 0,
    snapshot,
    timestamp: snapshot.calculationTimestamp,
  });
}

/**
 * Broadcasts persisted delivery events in strict logical order:
 * 1. ball
 * 2. score
 * 3. match_status (only on innings transition or match completion)
 *
 * Clients currently replaying history buffer incoming live events so replay-to-live
 * transitions are race-free without losing or duplicating sequences.
 */
export function broadcastDeliveryEvents(matchId, deliveryResult) {
  if (!deliveryResult?.generated || !deliveryResult?.ball) {
    return { broadcasted: false };
  }

  const ball = deliveryResult.ball;
  const seq = ball.seq ?? ball.sequence;
  const lastBroadcastSeq = lastBroadcastSeqByMatch.get(matchId) || 0;

  if (!Number.isInteger(seq) || seq <= lastBroadcastSeq) {
    return { broadcasted: false, duplicate: true };
  }

  lastBroadcastSeqByMatch.set(matchId, seq);

  const subscribers = matchSubscriptions.get(matchId);
  if (!subscribers || subscribers.size === 0) {
    return { broadcasted: true, seq, recipients: 0 };
  }

  const { serializedPayloads } = buildDeliverySerializedPayloads(matchId, deliveryResult);

  for (const client of Array.from(subscribers)) {
    if (client.readyState !== WebSocket.OPEN) {
      if (client.readyState === WebSocket.CLOSED || client.readyState === WebSocket.CLOSING) {
        removeSubscription(client);
      }
      continue;
    }

    if (client.replayState === 'buffering') {
      if (client.liveBuffer.length >= hubOptions.maxLiveBufferSize) {
        closeSlowClient(client, 'Slow consumer: live buffer overflow during replay');
        continue;
      }
      client.liveBuffer.push({ seq, serializedPayloads });
      continue;
    }

    if (seq <= client.lastSentSeq) {
      continue;
    }
    client.lastSentSeq = seq;

    for (const serialized of serializedPayloads) {
      if (!safeSend(client, serialized)) {
        break;
      }
    }
  }

  return { broadcasted: true, seq };
}

async function runClientReplay(client) {
  const { matchId, since } = client;

  try {
    // Capture the stable persisted boundary strictly AFTER subscribing in buffering mode.
    const replayBoundary = await getLatestPersistedSequence(matchId);
    let replayedCount = 0;

    if (client.readyState !== WebSocket.OPEN) {
      return;
    }

    if (replayBoundary > since) {
      safeSend(
        client,
        JSON.stringify({
          type: 'replay_started',
          matchId,
          fromSeq: since,
          toSeq: replayBoundary,
          timestamp: new Date().toISOString(),
        })
      );

      let cursorSeq = since;
      while (cursorSeq < replayBoundary && client.readyState === WebSocket.OPEN) {
        const batch = await getReplayBatch({
          matchId,
          afterSeq: cursorSeq,
          upToSeq: replayBoundary,
          limit: hubOptions.replayBatchSize,
        });

        if (batch.length === 0) {
          break;
        }

        for (const ball of batch) {
          if (client.readyState !== WebSocket.OPEN) {
            return;
          }

          const drained = await waitForBufferDrain(
            client,
            hubOptions.maxReplayBufferedBytes,
            hubOptions.replayDrainTimeoutMs
          );
          if (!drained) {
            closeSlowClient(client, 'Slow consumer: replay backpressure exceeded');
            return;
          }

          if (ball.seq <= client.lastSentSeq) {
            cursorSeq = Math.max(cursorSeq, ball.seq);
            continue;
          }

          client.lastSentSeq = ball.seq;
          cursorSeq = ball.seq;

          if (!safeSend(client, JSON.stringify(buildBallEvent(ball, matchId)))) {
            return;
          }
          replayedCount += 1;
        }
      }

      if (client.readyState !== WebSocket.OPEN) {
        return;
      }

      if (replayedCount > 0) {
        const matchScore = await getMatchScore(matchId);
        if (client.readyState !== WebSocket.OPEN) {
          return;
        }

        const timestamp = new Date().toISOString();
        if (matchScore.currentScore) {
          safeSend(
            client,
            JSON.stringify(
              buildScoreEvent(matchScore.currentScore, client.lastSentSeq, matchId, timestamp)
            )
          );
        }

        if (matchScore.status === 'completed') {
          safeSend(
            client,
            JSON.stringify(
              buildMatchStatusEvent({
                seq: client.lastSentSeq,
                matchId,
                status: matchScore.status,
                currentInnings: matchScore.currentInnings,
                completed: true,
                resultSummary: matchScore.resultSummary,
                timestamp,
              })
            )
          );
        }
      }

      safeSend(
        client,
        JSON.stringify({
          type: 'replay_completed',
          matchId,
          lastSeq: client.lastSentSeq,
          replayedCount,
          timestamp: new Date().toISOString(),
        })
      );
    }

    // Drain any live events buffered during replay, discarding already-replayed sequences.
    while (client.readyState === WebSocket.OPEN && client.liveBuffer.length > 0) {
      const pending = client.liveBuffer.splice(0, client.liveBuffer.length);
      pending.sort((a, b) => a.seq - b.seq);

      for (const item of pending) {
        if (item.seq <= client.lastSentSeq) {
          continue;
        }

        const drained = await waitForBufferDrain(
          client,
          hubOptions.maxReplayBufferedBytes,
          hubOptions.replayDrainTimeoutMs
        );
        if (!drained) {
          closeSlowClient(client, 'Slow consumer: live buffer drain timeout');
          return;
        }

        client.lastSentSeq = item.seq;
        for (const serialized of item.serializedPayloads) {
          if (!safeSend(client, serialized)) {
            return;
          }
        }
      }
    }

    if (client.readyState === WebSocket.OPEN) {
      client.replayState = 'live';
      client.liveBuffer = [];
    }
  } catch (error) {
    removeSubscription(client);
    if (client.readyState === WebSocket.OPEN) {
      safeSend(
        client,
        JSON.stringify({
          type: 'error',
          message: 'Replay failed; please reconnect',
          timestamp: new Date().toISOString(),
        })
      );
      try {
        client.close(1011, 'Replay failed');
      } catch {}
    }
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'ws_replay_error',
        matchId,
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
  }
}

export function attachWebSocketServer(httpServer, config = getEnv(), options = {}) {
  if (wss) {
    return wss;
  }

  const heartbeatMs = options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS;
  const maxConnections = options.maxConnections ?? MAX_TOTAL_CONNECTIONS;
  hubOptions = {
    replayBatchSize: options.replayBatchSize ?? DEFAULT_REPLAY_BATCH_SIZE,
    maxReplayBufferedBytes: options.maxReplayBufferedBytes ?? DEFAULT_MAX_REPLAY_BUFFERED_BYTES,
    replayDrainTimeoutMs: options.replayDrainTimeoutMs ?? DEFAULT_REPLAY_DRAIN_TIMEOUT_MS,
    maxLiveBufferSize: options.maxLiveBufferSize ?? DEFAULT_MAX_LIVE_BUFFER_SIZE,
  };

  wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  wss.on('connection', (client, _req, context) => {
    client.matchId = context.matchId;
    client.since = context.since;
    client.lastSentSeq = context.since;
    client.replayState = 'buffering';
    client.liveBuffer = [];
    client.isAlive = true;

    // Register client in buffering mode BEFORE capturing replay boundary.
    addSubscription(context.matchId, client);

    safeSend(
      client,
      JSON.stringify({
        type: 'connected',
        matchId: context.matchId,
        since: context.since,
        timestamp: new Date().toISOString(),
      })
    );

    client.on('pong', () => {
      client.isAlive = true;
    });

    // Fans are read-only WebSocket subscribers.
    client.on('message', () => {
      safeSend(
        client,
        JSON.stringify({
          type: 'error',
          message: 'WebSocket subscription is read-only',
          timestamp: new Date().toISOString(),
        })
      );
    });

    client.on('close', () => {
      removeSubscription(client);
    });

    client.on('error', () => {
      removeSubscription(client);
    });

    void runClientReplay(client);
  });

  heartbeatTimer = setInterval(() => {
    if (!wss) {
      return;
    }
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        removeSubscription(client);
        try {
          client.terminate();
        } catch {}
        continue;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        removeSubscription(client);
        try {
          client.terminate();
        } catch {}
      }
    }
  }, heartbeatMs);
  if (typeof heartbeatTimer.unref === 'function') {
    heartbeatTimer.unref();
  }

  attachedHttpServer = httpServer;
  upgradeHandler = async (req, socket, head) => {
    if (!wss) {
      rejectUpgrade(socket, 503, 'WebSocket server unavailable');
      return;
    }

    if (!isOriginAllowed(req.headers.origin, config)) {
      rejectUpgrade(socket, 403, 'Origin not allowed');
      return;
    }

    if (wss.clients.size >= maxConnections) {
      rejectUpgrade(socket, 429, 'Too many WebSocket connections');
      return;
    }

    const parsed = parseAndValidateWsRequest(req.url);
    if (!parsed.valid) {
      rejectUpgrade(socket, parsed.statusCode, parsed.reason);
      return;
    }

    if (!isDatabaseReady()) {
      rejectUpgrade(socket, 503, 'Service unavailable');
      return;
    }

    try {
      const matchExists = await Match.exists({ _id: parsed.matchId });
      if (!matchExists) {
        rejectUpgrade(socket, 404, 'Match not found');
        return;
      }
    } catch {
      rejectUpgrade(socket, 503, 'Unable to validate match');
      return;
    }

    if (socket.destroyed || !wss) {
      return;
    }

    wss.handleUpgrade(req, socket, head, (client) => {
      wss.emit('connection', client, req, parsed);
    });
  };

  httpServer.on('upgrade', upgradeHandler);
  return wss;
}

export async function closeWebSocketServer() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  if (attachedHttpServer && upgradeHandler) {
    attachedHttpServer.removeListener('upgrade', upgradeHandler);
    attachedHttpServer = null;
    upgradeHandler = null;
  }

  if (!wss) {
    matchSubscriptions.clear();
    lastBroadcastSeqByMatch.clear();
    return;
  }

  const activeWss = wss;
  wss = null;

  for (const client of activeWss.clients) {
    try {
      if (client.readyState === WebSocket.OPEN) {
        client.close(1001, 'Server shutting down');
      } else {
        client.terminate();
      }
    } catch {}
  }

  await new Promise((resolve) => {
    const forceClose = setTimeout(resolve, 1500);
    if (typeof forceClose.unref === 'function') {
      forceClose.unref();
    }
    activeWss.close(() => {
      clearTimeout(forceClose);
      resolve();
    });
  });

  matchSubscriptions.clear();
  lastBroadcastSeqByMatch.clear();
}

export function getWebSocketStats() {
  const rooms = {};
  for (const [matchId, clients] of matchSubscriptions.entries()) {
    rooms[matchId] = clients.size;
  }
  return {
    isRunning: Boolean(wss),
    totalClients: wss ? wss.clients.size : 0,
    rooms,
  };
}

export function resetBroadcastTracking(matchId) {
  if (matchId) {
    lastBroadcastSeqByMatch.delete(matchId);
  } else {
    lastBroadcastSeqByMatch.clear();
  }
}
