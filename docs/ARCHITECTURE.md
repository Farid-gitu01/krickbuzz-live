# Architecture

## Runtime components

- React/Vite frontend
- Express REST and WebSocket backend
- MongoDB Atlas persistence
- Gemini API integration
- Native `ws` real-time transport

## Request flow

The browser sends REST requests to `VITE_API_URL` and WebSocket connections to `VITE_WS_URL`.
The Express server applies Helmet, CORS, rate limiting, JSON parsing, logging, authentication,
controllers, services, and centralized error handling.

MongoDB stores users, matches, innings, balls, predictions, chat, AI explanation caches, and
historical IPL documents. The demo match uses the public match ID `demo`.

## WebSocket flow

1. The frontend validates a match ID.
2. It connects to `/ws?matchId=<id>&since=<sequence>`.
3. The server validates the request and Origin.
4. Persisted balls at and above the requested sequence are replayed.
5. Live delivery and score events use monotonic sequence numbers.
6. Duplicate or out-of-order events are ignored by the client.
7. Reconnection restarts replay from the last processed sequence.

## AI flow

PulseIQ calculations are deterministic and server-calculated. Optional Gemini explanations receive
only the calculated context and may fall back to persisted statistics if the provider is unavailable.
Ask the Match retrieves persisted match context and sends it to the grounded server flow.

## Historical flow

Cricsheet JSON is imported into historical match, innings, and delivery collections by an explicit
server script. Runtime APIs read these collections only. The importer is not an HTTP endpoint.
