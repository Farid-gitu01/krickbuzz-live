# API Design — Krikbuzz Live

## 1. Conventions

- **Base URL**: `/api` (proxied in development by Vite from `http://localhost:5173/api` to `http://localhost:5000/api`).
- **Content Type**: `application/json`.
- **Authentication**: Bearer JWT (`Authorization: Bearer <token>`).
- **Roles**: `fan` (default on registration) and `admin`.
- **Error Envelope**:
  ```json
  {
    "message": "Human-readable error description",
    "code": "OPTIONAL_ERROR_CODE"
  }
  ```

> **Note on Route Contracts**: `GET /api/health` (`{ "status": "ok" }`) is already implemented in Phase 01 (`server/src/routes/healthRoutes.js`). No external competition specification file was present in the repository; the endpoints below define consistent REST contracts ready for Phase 03+ implementation and can be mapped 1:1 to any final brief requirements.

---

## 2. Health Check

### `GET /api/health`
- **Access**: Public
- **Response `200 OK`**:
  ```json
  { "status": "ok" }
  ```

---

## 3. Authentication Routes (`/api/auth`)

### `POST /api/auth/register`
- **Access**: Public
- **Request Body**:
  ```json
  {
    "name": "Aarav Sharma",
    "email": "aarav@example.com",
    "password": "strongPassword123"
  }
  ```
- **Behavior**: Hashes password with `bcryptjs`, creates user with `role: "fan"`, returns JWT + sanitized user.
- **Response `201 Created`**:
  ```json
  {
    "token": "<jwt>",
    "user": {
      "id": "6650...",
      "name": "Aarav Sharma",
      "email": "aarav@example.com",
      "role": "fan"
    }
  }
  ```
- **Errors**: `400` validation error, `409` email already registered.

### `POST /api/auth/login`
- **Access**: Public
- **Request Body**:
  ```json
  {
    "email": "aarav@example.com",
    "password": "strongPassword123"
  }
  ```
- **Response `200 OK`**:
  ```json
  {
    "token": "<jwt>",
    "user": {
      "id": "6650...",
      "name": "Aarav Sharma",
      "email": "aarav@example.com",
      "role": "fan"
    }
  }
  ```
- **Errors**: `401` invalid credentials.

### `GET /api/auth/me`
- **Access**: Authenticated (`fan` or `admin`)
- **Response `200 OK`**:
  ```json
  {
    "user": {
      "id": "6650...",
      "name": "Aarav Sharma",
      "email": "aarav@example.com",
      "role": "fan"
    }
  }
  ```

---

## 4. Matches Routes (`/api/matches`)

### `GET /api/matches`
- **Access**: Public
- **Query Params**: `status` (optional: `upcoming | live | innings_break | completed`)
- **Response `200 OK`**:
  ```json
  {
    "matches": [
      {
        "id": "demo",
        "title": "India vs Australia — Demo T20",
        "format": "T20",
        "oversLimit": 20,
        "venue": "Wankhede Stadium, Mumbai",
        "status": "live",
        "currentInnings": 1,
        "lastSequence": 24,
        "teamA": { "name": "India", "shortName": "IND" },
        "teamB": { "name": "Australia", "shortName": "AUS" }
      }
    ]
  }
  ```

### `GET /api/matches/:matchId`
- **Access**: Public (`:matchId` supports `"demo"`)
- **Response `200 OK`**: Returns match metadata plus both innings summaries (`innings`) and recent balls/commentaries if requested.
  ```json
  {
    "match": {
      "id": "demo",
      "title": "India vs Australia — Demo T20",
      "status": "live",
      "currentInnings": 1,
      "lastSequence": 24,
      "teamA": { "name": "India", "shortName": "IND" },
      "teamB": { "name": "Australia", "shortName": "AUS" }
    },
    "innings": [
      {
        "inningsNumber": 1,
        "battingTeam": "IND",
        "bowlingTeam": "AUS",
        "totalRuns": 38,
        "wickets": 1,
        "legalBalls": 24,
        "oversDisplay": "4.0",
        "runRate": 9.5,
        "extras": { "wides": 2, "noBalls": 1, "byes": 0, "legByes": 1, "total": 4 }
      }
    ]
  }
  ```
- **Errors**: `404` match not found.

### `POST /api/matches`
- **Access**: Admin only
- **Request Body**: Match metadata (`id` optional slug or auto-generated, `title`, `format`, `oversLimit`, `venue`, `teamA`, `teamB`).
- **Response `201 Created`**: Created match and initialized `innings` documents.

### `PATCH /api/matches/:matchId`
- **Access**: Admin only
- **Request Body**: Allowed metadata/status updates (`status`, `venue`, `toss`, `resultSummary`).
- **Response `200 OK`**: Updated match document.

---

## 5. Balls & Replay Routes

### `GET /api/matches/:matchId/balls`
- **Access**: Public
- **Query Params**:
  - `since` (integer >= 0, default `0`) — returns deliveries with `sequence > since` in ascending `sequence` order
  - `innings` (optional `1` or `2`)
  - `limit` (optional integer, default `100`, max `500`)
- **Response `200 OK`**:
  ```json
  {
    "matchId": "demo",
    "since": 0,
    "balls": [
      {
        "id": "6651...",
        "inningsNumber": 1,
        "sequence": 1,
        "overNumber": 1,
        "ballInOver": 1,
        "ballDisplay": "0.1",
        "isLegalDelivery": true,
        "batterName": "R. Sharma",
        "bowlerName": "M. Starc",
        "batterRuns": 4,
        "extraType": "none",
        "extraRuns": 0,
        "totalRuns": 4,
        "isWicket": false,
        "scoreSnapshot": {
          "totalRuns": 4,
          "wickets": 0,
          "oversDisplay": "0.1",
          "runRate": 24.0
        },
        "commentary": "Crisp cover drive races away to the boundary for four!"
      }
    ]
  }
  ```

---

## 6. Predictions & Leaderboard Routes

### `GET /api/matches/:matchId/predictions`
- **Access**: Authenticated (`fan`)
- **Response `200 OK`**: Returns the authenticated fan's current prediction state, open over window, and active predictions for the match.

### `POST /api/matches/:matchId/predictions`
- **Access**: Authenticated (`fan`)
- **Request Body**:
  ```json
  {
    "innings": 1,
    "over": 5,
    "bucket": "6-10"
  }
  ```
- **Validation**:
  - `bucket` must be one of `["0-5", "6-10", "11+"]`.
  - Target over must still be open (no deliveries bowled in that over yet, and match/innings not completed).
  - Enforces unique `(userId, matchId, inningsNumber, overNumber)`; updates existing open prediction or creates a new one.
- **Response `200 OK` / `201 Created`**: Saved prediction with `status: "open"`.
- **Errors**: `400` over locked/started/completed or invalid bucket, `403` non-fan role.

### `GET /api/matches/:matchId/predictions/history`
- **Access**: Authenticated (`fan`)
- **Response `200 OK`**: Returns the authenticated fan's past predictions and earned points (`10` exact, `3` adjacent, `0` otherwise).

### `GET /api/matches/:matchId/leaderboard`
- **Access**: Public
- **Query Params**: `limit` (default `20`, max `100`)
- **Response `200 OK`**:
  ```json
  {
    "matchId": "demo",
    "leaderboard": [
      {
        "rank": 1,
        "userId": "6650...",
        "userName": "Aarav Sharma",
        "totalPoints": 40,
        "correctPredictions": 4,
        "totalPredictions": 6
      }
    ]
  }
  ```

---

## 7. Chat Routes

### `GET /api/matches/:matchId/chat`
- **Access**: Public
- **Query Params**: `limit` (default `50`, max `100`), `before` (optional ISO timestamp for pagination)
- **Response `200 OK`**: Returns latest approved chat messages in chronological order.

### `POST /api/matches/:matchId/chat`
- **Access**: Authenticated (`fan` or `admin`) + strict rate limit
- **Request Body**:
  ```json
  {
    "message": "What a yorker by Bumrah!"
  }
  ```
- **Behavior**:
  1. Runs `aiModerationService.moderate(message)` synchronously **before** DB insert.
  2. If flagged abusive/spam, rejects with `422 Unprocessable Entity` and does **not** save or broadcast.
  3. If approved, persists to `chatMessages` and broadcasts `chat:message` over WebSocket.
- **Response `201 Created`**:
  ```json
  {
    "chatMessage": {
      "id": "6652...",
      "matchId": "demo",
      "userId": "6650...",
      "userName": "Aarav Sharma",
      "message": "What a yorker by Bumrah!",
      "moderationStatus": "approved",
      "createdAt": "2026-12-21T10:30:00.000Z"
    }
  }
  ```

---

## 8. Ask the Match AI Route

### `POST /api/matches/:matchId/ask`
- **Access**: Authenticated (`fan` or `admin`) + AI rate limit
- **Request Body**:
  ```json
  {
    "question": "How many extras have been bowled in this innings?"
  }
  ```
- **Behavior**: Fetches persisted match, innings, and relevant balls from MongoDB and prompts the LLM (or structured fallback) to answer **strictly** from stored facts.
- **Response `200 OK`**:
  ```json
  {
    "matchId": "demo",
    "question": "How many extras have been bowled in this innings?",
    "answer": "In innings 1, India's innings includes 4 extras (2 wides, 1 no-ball, 0 byes, 1 leg-bye).",
    "groundedAtSequence": 24
  }
  ```

---

## 9. Admin Simulation Control Routes (`/api/admin/matches/:matchId/simulation`)

All routes below require `authenticate` + `requireRole('admin')`.

| Method & Path | Purpose | Response `200 OK` |
| --- | --- | --- |
| `POST /api/admin/matches/:matchId/simulation/start` | Starts timed ball-by-ball simulation loop (`intervalMs` optional) | `{ "matchId": "demo", "isRunning": true, "status": "live" }` |
| `POST /api/admin/matches/:matchId/simulation/pause` | Pauses automatic ball generation | `{ "matchId": "demo", "isRunning": false, "status": "live" }` |
| `POST /api/admin/matches/:matchId/simulation/step` | Generates and broadcasts exactly 1 next delivery immediately | `{ "matchId": "demo", "ball": { ... } }` |
| `POST /api/admin/matches/:matchId/simulation/reset` | Resets `demo` (or test match) balls, innings, commentaries, predictions, and `lastSequence` back to `0` | `{ "matchId": "demo", "reset": true, "lastSequence": 0 }` |

## 10. Route Summary Diagram

```mermaid
flowchart LR
  Client --> Health["GET /api/health"]
  Client --> Auth["/api/auth/* (register, login, me)"]
  Client --> Matches["/api/matches/:matchId (GET, POST, PATCH)"]
  Matches --> Balls["GET .../balls?since=0"]
  Matches --> Preds["GET/POST .../predictions"]
  Matches --> LB["GET .../leaderboard"]
  Matches --> Chat["GET/POST .../chat"]
  Matches --> Ask["POST .../ask"]
  Client --> AdminSim["/api/admin/matches/:matchId/simulation/*"]
```
