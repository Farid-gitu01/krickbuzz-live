# System Architecture — Krikbuzz Live

## 1. Architectural Style

Krikbuzz Live uses a **modular monolithic architecture** designed for a solo developer. A single Node.js/Express backend process hosts the REST API, the live match simulator, the AI integration services, and the native WebSocket (`ws`) server, backed by MongoDB Atlas via Mongoose. The React frontend communicates over HTTP (`/api/*`) for state mutations and queries, and over a persistent WebSocket (`/ws`) for low-latency live match updates.

This keeps deployment, debugging, and local development (`npm run dev` via `concurrently`) simple while maintaining clear service boundaries inside `server/src/` and `client/src/`.

## 2. High-Level System Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend (React + Vite + Tailwind CSS)"]
    UI["Pages & Components"]
    CTX["Context & Hooks (Auth, Match, WS)"]
    API["REST Service Layer (/api)"]
    WSC["WebSocket Client (/ws)"]
    UI --> CTX
    CTX --> API
    CTX --> WSC
  end

  subgraph Server["Backend Monolith (Node.js + Express + ws)"]
    REST["REST Routes & Controllers"]
    AUTH["Auth & RBAC Middleware (JWT)"]
    SIM["Match Simulator Engine"]
    SCORE["Cricket Scoring Service"]
    PRED["Prediction & Leaderboard Service"]
    CHAT["Chat Service"]
    WSS["WebSocket Hub (ws)"]

    subgraph AIServices["Isolated AI Services"]
      AICOMM["AI Ball Commentary"]
      AIASK["Ask the Match Assistant"]
      AIMOD["AI Chat Moderation"]
    end

    REST --> AUTH
    REST --> PRED
    REST --> CHAT
    REST --> AIASK
    REST --> SIM
    SIM --> SCORE
    SCORE --> WSS
    SCORE -. "Async (Non-blocking)" .-> AICOMM
    AICOMM -. "Push commentary event" .-> WSS
    CHAT --> AIMOD
    CHAT --> WSS
    PRED --> WSS
  end

  DB[("MongoDB Atlas (Mongoose)")]
  LLM["External LLM Provider (with Local Fallback)"]

  API -- "HTTPS / JSON" --> REST
  WSC <-- "WS /ws?matchId=...&since=..." --> WSS
  SCORE --> DB
  REST --> DB
  PRED --> DB
  CHAT --> DB
  WSS --> DB
  AICOMM --> DB
  AIASK --> DB
  AICOMM -.-> LLM
  AIASK --> LLM
  AIMOD --> LLM
```

## 3. Repository & Module Mapping

The Phase 01 workspace already establishes the module boundaries:

### 3.1 Frontend (`client/src/`)

| Directory | Responsibility |
| --- | --- |
| `layouts/` | Page shells (`MainLayout.jsx`), mobile-first navigation, responsive containers. |
| `pages/` | Route views: Live Match Centre (`demo` & match list), Auth (Login/Register), Leaderboard, Admin Control Panel. |
| `components/` | Reusable UI: Scoreboard header, Ball-by-Ball feed, Over Prediction card, Live Chat box, Ask the Match drawer. |
| `context/` | Lightweight state via React Context: `AuthContext` (JWT + user role), `MatchContext` (live score, balls, commentary). |
| `hooks/` | Custom hooks such as `useWebSocket` (connect, reconnect, sequence tracking) and `useAuth`. |
| `services/` | Fetch/API wrappers for `/api/auth`, `/api/matches`, `/api/predictions`, `/api/chat`, `/api/ask`, `/api/admin`. |
| `utils/` | Pure formatters (overs display, run rate, ball badge styling, timestamps). |
| `styles/` | Tailwind CSS v4 theme tokens (`#101512`, `#202B23`, `#B8F34A`, `#FFFFFF`, `#F28C45`). |

### 3.2 Backend (`server/src/`)

| Directory | Responsibility |
| --- | --- |
| `config/` | Environment loading (`env.js`), MongoDB Atlas connection setup, AI provider config. |
| `routes/` | Express routers mapping HTTP endpoints to validators, middleware, and controllers. |
| `controllers/` | Thin HTTP handlers: parse validated input, call services, return JSON responses. |
| `middleware/` | JWT verification (`authenticate`), role checks (`requireRole('admin')`), error handler, rate limiting. |
| `validators/` | Request body/query validation before controllers execute. |
| `models/` | Mongoose schemas and indexes for all 8 collections. |
| `services/` | Core business logic: scoring, predictions, leaderboard calculation, chat, and isolated AI services. |
| `simulator/` | Stateful/DB-backed ball-by-ball simulation loop (start, pause, step, reset) for live and `demo` matches. |
| `websocket/` | Native `ws` server attached to the HTTP server, room registry by `matchId`, replay and broadcast helpers. |
| `utils/` | Cricket math helpers (legal ball counting, overs formatting, run rate), custom error classes, logger. |

## 4. Core Module Responsibilities & Communication

1. **Authentication & Authorization (`auth` middleware + service)**
   - Registers fans (`role: 'fan'`) and authenticates fans/admins with `bcryptjs` password hashing and signed `jsonwebtoken` tokens.
   - Protects write endpoints (predictions, chat, Ask the Match) and restricts simulation/match-management routes to `admin`.

2. **Match Management & Admin Controls (`matchService` + `simulator`)**
   - Manages match lifecycle (`upcoming`, `live`, `innings_break`, `completed`) and seeds/resets the permanent `demo` match.
   - Admin controls (`start`, `pause`, `step`, `reset`) drive the simulator without coupling HTTP requests directly to WebSocket internals.

3. **Ball-by-Ball Simulation & Cricket Scoring (`simulator` -> `scoringService`)**
   - The simulator generates the next delivery event (or accepts a manual step).
   - `scoringService` computes sequence number, legal-ball increment, runs, extras, wickets, innings totals, and run rate, then persists both the `Ball` and updated `Innings` / `Match` documents in MongoDB **before** notifying the WebSocket hub.

4. **Real-Time WebSocket Hub (`websocket/`)**
   - Shares the same port as Express by attaching `WebSocketServer` to Node's HTTP server at path `/ws`.
   - On connection (`/ws?matchId=demo&since=0`), validates the match, replays missed balls where `sequence > since`, and registers the socket in the match's subscriber set.

5. **Over Predictions & Leaderboard (`predictionService` + `leaderboardService`)**
   - Fans submit one prediction per `(user, match, innings, over)` selecting a runs-range bucket before or during the allowed prediction window.
   - When an over completes (6th legal delivery of that over), `scoringService` triggers `predictionService` to compute actual runs scored in that over, settle pending predictions, and atomically update `leaderboard` totals.

6. **Real-Time Fan Chat & Moderation (`chatService` + `aiModerationService`)**
   - Incoming chat messages pass through `aiModerationService` **before** database persistence.
   - Approved messages are saved to `chatMessages` and broadcast via `websocket/` as `chat:message` events; rejected messages return an error response and are never saved or broadcast.

7. **AI Commentary & Ask the Match (`aiCommentaryService` + `askMatchService`)**
   - `aiCommentaryService` runs asynchronously after a ball is broadcast, writes to `aiCommentaries`, and emits an `ai:commentary` WebSocket event.
   - `askMatchService` answers fan questions via REST using strictly retrieved MongoDB match/innings/ball records.

## 5. Cricket Data Model

Cricket rules distinguish between **deliveries** (every ball bowled, including wides and no-balls) and **legal deliveries** (deliveries that advance the over count). Treating every delivery as a legal ball corrupts overs, run rates, and over-prediction settlement.

### 5.1 Delivery Classification

| `extraType` | `isLegalDelivery` | Advances Over / `legalBalls`? | Counts as Batter Runs? | Counts Toward Team Total? |
| --- | --- | --- | --- | --- |
| `none` | `true` | Yes (+1) | Yes (`batterRuns`) | Yes (`batterRuns`) |
| `bye` | `true` | Yes (+1) | No (`batterRuns = 0`) | Yes (`extraRuns`) |
| `leg_bye` | `true` | Yes (+1) | No (`batterRuns = 0`) | Yes (`extraRuns`) |
| `wide` | `false` | No (+0) | No (`batterRuns = 0`) | Yes (`extraRuns`, min 1) |
| `no_ball` | `false` | No (+0) | Optional (`batterRuns >= 0`) | Yes (`batterRuns + extraRuns`, min 1 extra) |

### 5.2 Sequence Numbers vs. Over/Ball Notation

- **`sequence` (Integer, 1-based, strictly increasing per match)**: Increments by `1` for **every** delivery (including wides and no-balls). Used for WebSocket replay (`since`), ordering, and linking `aiCommentaries`.
- **`overNumber` (Integer, 1-based)**: The over currently being bowled (`Math.floor(priorLegalBalls / 6) + 1`, e.g., over `1` through over `20` in T20).
- **`ballInOver` (Integer, 1..6)**:
  - For a **legal delivery**, `ballInOver` equals `(priorLegalBalls % 6) + 1`.
  - For an **illegal delivery** (`wide` or `no_ball`), `legalBalls` does **not** increment; `ballInOver` records the current legal-ball position in the over (e.g., `0` if before the 1st legal ball, or the last legal ball number) with `isLegalDelivery: false` and display label such as `1.2wd` or `1.2nb`.
- **Over completion**: An over is complete when `isLegalDelivery === true` and `newLegalBalls % 6 === 0`. Only then are over predictions for `(matchId, inningsNumber, overNumber)` settled.

### 5.3 Innings Totals, Overs Display & Run Rate

Maintained on each `innings` document and updated atomically on each ball:
- **`totalRuns`**: Sum of `totalRuns` (`batterRuns + extraRuns`) across all deliveries in the innings.
- **`wickets`**: Count of deliveries in the innings where `isWicket === true`.
- **`legalBalls`**: Count of deliveries in the innings where `isLegalDelivery === true`.
- **`oversDisplay`** (derived/cached string):
  - `completedOvers = Math.floor(legalBalls / 6)`
  - `remainingBalls = legalBalls % 6`
  - Formatted as `"${completedOvers}.${remainingBalls}"` (e.g., `14` legal balls -> `"2.2"`, `12` legal balls -> `"2.0"`).
- **`extras`**: Breakdown object `{ wides, noBalls, byes, legByes, total }`.
- **`runRate`**:
  - If `legalBalls === 0`: `0` (formatted `"0.00"`).
  - Otherwise: `Number(((totalRuns * 6) / legalBalls).toFixed(2))`.
