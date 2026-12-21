# Real-Time Architecture — Krikbuzz Live

## 1. WebSocket Transport Setup

- **Library**: Native `ws` (`WebSocketServer`), attached to the same Node HTTP server created in `server/src/server.js`.
- **Endpoint**: `/ws` with query parameters:
  - `matchId` (required, e.g., `demo`)
  - `since` (optional non-negative integer, defaults to `0`)
- **Example URL**: `ws://localhost:5000/ws?matchId=demo&since=0`
- **Room Registry**: In-memory `Map<string, Set<WebSocket>>` keyed by `matchId` inside `server/src/websocket/wsHub.js`. Each connected socket also stores metadata (`matchId`, `isAlive`).

## 2. Connection, Replay & Live Broadcast Sequence

```mermaid
sequenceDiagram
  autonumber
  participant C as React Client (useWebSocket)
  participant WS as WebSocket Hub (/ws)
  participant DB as MongoDB Atlas
  participant SIM as Simulator & Scoring
  participant AI as AI Commentary Service

  C->>WS: Connect /ws?matchId=demo&since=0
  WS->>DB: Find Match ("demo") + Innings
  alt Match not found
    WS-->>C: Close (4004, "Match not found")
  else Match exists
    WS->>DB: Query Balls where matchId="demo" AND sequence > since (sort sequence ASC)
    WS-->>C: Send "match:snapshot" (match + innings)
    WS-->>C: Send "ball:replay" (missed balls in ascending order)
    WS->>WS: Subscribe socket to room["demo"]
  end

  loop Each simulated or stepped delivery
    SIM->>DB: Persist Ball (sequence N) + Update Innings + Match.lastSequence
    DB-->>SIM: Persisted OK
    SIM->>WS: broadcast("demo", "ball:new", ballPayload)
    WS-->>C: Push "ball:new" (sequence N)
    SIM--)AI: Trigger async commentary(ball)
    AI->>DB: Save aiCommentaries (ballSequence N)
    AI->>WS: broadcast("demo", "ai:commentary", commentaryPayload)
    WS-->>C: Push "ai:commentary" (ballSequence N)
  end
```

## 3. Step-by-Step Server Flow

### 3.1 Handshake & Validation
1. On HTTP `upgrade` for path `/ws`, parse `URL` search params `matchId` and `since`.
2. Validate `matchId` is a non-empty string and `since` parses to an integer `>= 0` (fallback `0` if omitted; reject malformed negative/non-numeric values with close code `4000`).
3. Query `Match.findById(matchId)` in MongoDB. If no match exists, send an `error` frame or close immediately with `4004`.

### 3.2 Missed-Ball Replay (`since`)
1. Fetch active `Innings` documents for `matchId` and send `match:snapshot` so the scoreboard reflects current totals even if `since` equals `lastSequence`.
2. Query `Ball.find({ matchId, sequence: { $gt: since } }).sort({ sequence: 1 }).lean()` along with matching `AiCommentary` records.
3. Emit a `ball:replay` message (containing the ordered array of missed deliveries) **before** adding the socket to the live room set—or buffer live events emitted during the async DB query and deduplicate by `sequence`—so the client never receives out-of-order deliveries.

### 3.3 Persist-Before-Broadcast Invariant
Every new delivery follows strict ordering:
1. `scoringService` computes `sequence = match.lastSequence + 1`, `overNumber`, `ballInOver`, `isLegalDelivery`, `totalRuns`, and updated innings totals.
2. `Ball` and `Innings` / `Match` updates are persisted to MongoDB first.
3. Only after MongoDB confirms the write does `wsHub.broadcastToMatch(matchId, event)` send `ball:new` to all open sockets in `room[matchId]`.
4. If persistence fails, no WebSocket event is emitted, ensuring connected clients never display phantom deliveries that disappear on refresh or replay.

## 4. WebSocket Event Contracts

Every server-to-client frame uses a uniform JSON envelope:

```json
{
  "type": "ball:new",
  "matchId": "demo",
  "sequence": 25,
  "timestamp": "2026-12-21T10:35:12.400Z",
  "payload": {}
}
```

| Event `type` | `sequence` | Purpose & Payload |
| --- | --- | --- |
| `match:snapshot` | `match.lastSequence` | Initial match metadata and `innings[]` totals sent on connect/reconnect |
| `ball:replay` | Highest replayed `sequence` | Ordered `balls[]` where `sequence > since` with any existing AI commentary |
| `ball:new` | `ball.sequence` | Newly persisted delivery + `scoreSnapshot` |
| `ai:commentary` | `ballSequence` | Asynchronous single-line AI commentary attached to an existing ball |
| `prediction:settled` | `null` | Over settlement summary (`inningsNumber`, `overNumber`, `actualOverRuns`) prompting leaderboard refresh |
| `chat:message` | `null` | Approved fan chat message broadcast to match viewers |
| `match:status` | `match.lastSequence` | Match lifecycle change (`live`, `innings_break`, `completed`, `reset`) |
| `error` | `null` | Non-fatal protocol/validation error message |

## 5. Reconnect, Deduplication & Heartbeat

1. **Client Sequence Tracking (`useWebSocket`)**:
   - The client maintains `lastSequence` in state/ref, initialized to `0` on fresh page load and updated monotonically whenever `ball:replay` or `ball:new` arrives (`lastSequence = Math.max(lastSequence, event.sequence)`).
2. **Preventing Missed Balls**:
   - On unexpected disconnect (`onclose` with non-normal code), the client schedules a reconnect with exponential backoff (e.g., `1s -> 2s -> 4s -> max 15s` with jitter) to `/ws?matchId=<id>&since=<lastSequence>`.
   - The server replays every persisted delivery with `sequence > lastSequence`, seamlessly bridging any offline window.
3. **Preventing Duplicated Deliveries**:
   - If a live `ball:new` arrives during replay or reconnect overlap, the client checks `if (ball.sequence <= lastSequence) return;` and keeps balls keyed/deduplicated by `sequence`.
4. **Connection Health (Heartbeat)**:
   - The server runs a 30-second `ping`/`pong` interval across open sockets and terminates stale connections (`!ws.isAlive`) so dead mobile sockets do not leak memory.
5. **Match Reset Handling**:
   - When an admin resets the `demo` match, `wsHub` broadcasts `match:status` with `{ status: 'upcoming', reset: true, lastSequence: 0 }` so connected clients reset `lastSequence = 0` and clear stale ball feeds.
