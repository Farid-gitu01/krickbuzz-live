# Database Schema — Krikbuzz Live

## 1. Design Principles

- **Database**: MongoDB Atlas accessed via Mongoose (`server/src/models/`).
- **8 Collections**: `users`, `matches`, `innings`, `balls`, `predictions`, `leaderboard`, `chatMessages`, `aiCommentaries`.
- **Match ID Strategy**: The `matches` collection uses a string `_id` (e.g., `"demo"` for the permanent demo match, and generated slug/UUID strings for admin-created matches). All child collections store `matchId` as a `String` referencing `matches._id` so REST routes (`/api/matches/demo`) and WebSocket subscriptions (`/ws?matchId=demo&since=0`) resolve directly without dual-ID translation.
- **Monotonic Ball Sequence**: Every ball in a match receives a strictly increasing integer `sequence` (`1, 2, 3, ...`) so missed-ball replay (`sequence > since`) works cleanly both within an innings and across innings transitions.

## 2. Entity Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ PREDICTIONS : places
  USERS ||--o{ LEADERBOARD : ranks_on
  USERS ||--o{ CHAT_MESSAGES : sends
  MATCHES ||--|{ INNINGS : contains
  MATCHES ||--o{ BALLS : records
  MATCHES ||--o{ PREDICTIONS : hosts
  MATCHES ||--o{ LEADERBOARD : scores
  MATCHES ||--o{ CHAT_MESSAGES : has
  MATCHES ||--o{ AI_COMMENTARIES : summarizes
  INNINGS ||--o{ BALLS : comprises
  BALLS ||--o| AI_COMMENTARIES : annotated_by

  USERS {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    string role
  }

  MATCHES {
    string _id PK "e.g. demo"
    string title
    string status
    number currentInnings
    number lastSequence
  }

  INNINGS {
    ObjectId _id PK
    string matchId FK
    number inningsNumber
    number totalRuns
    number wickets
    number legalBalls
  }

  BALLS {
    ObjectId _id PK
    string matchId FK
    ObjectId inningsId FK
    number inningsNumber
    number sequence
    number overNumber
    number ballInOver
    boolean isLegalDelivery
    number totalRuns
  }

  PREDICTIONS {
    ObjectId _id PK
    ObjectId userId FK
    string matchId FK
    number inningsNumber
    number overNumber
    string bucket
    number awardedPoints
  }

  LEADERBOARD {
    ObjectId _id PK
    string matchId FK
    ObjectId userId FK
    number totalPoints
    number correctPredictions
  }

  CHAT_MESSAGES {
    ObjectId _id PK
    string matchId FK
    ObjectId userId FK
    string message
    string moderationStatus
  }

  AI_COMMENTARIES {
    ObjectId _id PK
    string matchId FK
    ObjectId ballId FK
    number inningsNumber
    number ballSequence
    string commentary
  }
```

## 3. Collection Specifications

### 3.1 `users`

Stores registered fans and administrators.

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Unique user identifier |
| `name` | `String` | Yes | Trim, min 2, max 60 | Display name shown in chat and leaderboard |
| `email` | `String` | Yes | Lowercase, trim, unique | Login identifier |
| `passwordHash` | `String` | Yes | `select: false` | `bcryptjs` hash |
| `role` | `String` | Yes | Enum: `['fan', 'admin']`, default `'fan'` | Role-based access control |
| `createdAt` | `Date` | Auto | `timestamps: true` | Account creation timestamp |
| `updatedAt` | `Date` | Auto | `timestamps: true` | Last update timestamp |

**Indexes**:
- `{ email: 1 }` — `unique: true`

---

### 3.2 `matches`

Stores match metadata, teams, current match state, and sequence counter. Supports permanent `_id: "demo"`.

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `String` | Yes | Custom string ID (e.g., `'demo'`) | Match identifier used in REST & WS URLs |
| `title` | `String` | Yes | Trim | Match headline (e.g., `'India vs Australia - T20 Demo'`) |
| `format` | `String` | Yes | Enum: `['T20', 'ODI']`, default `'T20'` | Match format |
| `oversLimit` | `Number` | Yes | Default `20` | Max legal overs per innings |
| `venue` | `String` | Yes | Trim | Stadium / city |
| `teamA` | `Object` | Yes | `{ name, shortName, color }` | First team metadata |
| `teamB` | `Object` | Yes | `{ name, shortName, color }` | Second team metadata |
| `toss` | `Object` | No | `{ winnerShortName, decision }` | Toss winner and `'bat'` / `'bowl'` |
| `status` | `String` | Yes | Enum: `['upcoming', 'live', 'innings_break', 'completed']`, default `'upcoming'` | Current lifecycle status |
| `currentInnings` | `Number` | Yes | Enum: `[1, 2]`, default `1` | Active innings number |
| `lastSequence` | `Number` | Yes | Min `0`, default `0` | Highest persisted ball `sequence` for replay/generation |
| `resultSummary` | `String` | No | Default `''` | Final result string once completed |
| `isDemo` | `Boolean` | Yes | Default `false` (`true` for `'demo'`) | Marks resettable permanent demo fixture |
| `simulationState` | `Object` | Yes | `{ isRunning: Boolean, intervalMs: Number }` | Tracks auto-simulation state |
| `createdAt` | `Date` | Auto | `timestamps: true` | Creation time |
| `updatedAt` | `Date` | Auto | `timestamps: true` | Last update time |

**Indexes**:
- `_id` (Primary string index, supports direct lookup for `'demo'`)
- `{ status: 1, updatedAt: -1 }` — Match listing sorted by live/recent matches

---

### 3.3 `innings`

Tracks aggregated totals and active state for each innings of a match (1 or 2 per match).

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Innings identifier |
| `matchId` | `String` | Yes | Ref: `'Match'` | Parent match ID |
| `inningsNumber` | `Number` | Yes | Enum: `[1, 2]` | 1st or 2nd innings |
| `battingTeam` | `String` | Yes | Trim | Short name of batting team |
| `bowlingTeam` | `String` | Yes | Trim | Short name of bowling team |
| `totalRuns` | `Number` | Yes | Min `0`, default `0` | Cumulative runs (batter + extras) |
| `wickets` | `Number` | Yes | Min `0`, max `10`, default `0` | Total wickets fallen |
| `legalBalls` | `Number` | Yes | Min `0`, default `0` | Total legal deliveries bowled |
| `oversDisplay` | `String` | Yes | Default `'0.0'` | Derived `"completedOvers.ballsInOver"` |
| `runRate` | `Number` | Yes | Min `0`, default `0` | Current run rate `(totalRuns * 6) / legalBalls` |
| `targetRuns` | `Number` | No | Default `null` | Target score for 2nd innings |
| `extras` | `Object` | Yes | `{ wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 }` | Extras breakdown |
| `currentStriker` | `String` | No | Default `''` | Current batter on strike |
| `currentNonStriker` | `String` | No | Default `''` | Current non-striker |
| `currentBowler` | `String` | No | Default `''` | Current bowler |
| `status` | `String` | Yes | Enum: `['not_started', 'in_progress', 'completed']`, default `'not_started'` | Innings status |
| `createdAt` | `Date` | Auto | `timestamps: true` | Creation time |
| `updatedAt` | `Date` | Auto | `timestamps: true` | Last update time |

**Indexes**:
- `{ matchId: 1, inningsNumber: 1 }` — `unique: true` (at most one 1st and one 2nd innings per match)

---

### 3.4 `balls`

Immutable event log of every delivery bowled in a match.

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Delivery identifier |
| `matchId` | `String` | Yes | Ref: `'Match'` | Parent match ID |
| `inningsId` | `ObjectId` | Yes | Ref: `'Innings'` | Parent innings document |
| `inningsNumber` | `Number` | Yes | Enum: `[1, 2]` | Innings number |
| `sequence` | `Number` | Yes | Integer >= 1 | Strictly increasing per-match sequence number |
| `overNumber` | `Number` | Yes | Integer >= 1 | 1-based over index |
| `ballInOver` | `Number` | Yes | Integer >= 0, <= 6 | Legal ball count within the over (`1..6` for legal balls) |
| `ballDisplay` | `String` | Yes | e.g. `'1.4'`, `'1.4wd'` | Human-readable ball notation |
| `isLegalDelivery` | `Boolean` | Yes | Default `true` | `false` for `wide` and `no_ball` |
| `batterName` | `String` | Yes | Trim | Striker facing the delivery |
| `nonStrikerName` | `String` | Yes | Trim | Non-striker |
| `bowlerName` | `String` | Yes | Trim | Bowler delivering the ball |
| `batterRuns` | `Number` | Yes | Min `0`, max `6`, default `0` | Runs scored off the bat |
| `extraType` | `String` | Yes | Enum: `['none', 'wide', 'no_ball', 'bye', 'leg_bye']`, default `'none'` | Delivery extra classification |
| `extraRuns` | `Number` | Yes | Min `0`, default `0` | Extra runs awarded |
| `totalRuns` | `Number` | Yes | Min `0` | `batterRuns + extraRuns` |
| `isBoundary` | `Boolean` | Yes | Default `false` | True for 4 or 6 off the bat |
| `isWicket` | `Boolean` | Yes | Default `false` | Whether a dismissal occurred |
| `wicketType` | `String` | No | Enum: `['none', 'bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket']`, default `'none'` | Mode of dismissal |
| `dismissedPlayer` | `String` | No | Default `''` | Player dismissed (striker or non-striker on run out) |
| `fielderName` | `String` | No | Default `''` | Catcher / run-out fielder if applicable |
| `scoreSnapshot` | `Object` | Yes | `{ totalRuns, wickets, oversDisplay, runRate }` | Innings score immediately after this delivery |
| `createdAt` | `Date` | Auto | `timestamps: true` | Persistence timestamp |

**Indexes**:
- `{ matchId: 1, inningsNumber: 1, sequence: 1 }` — `unique: true` (prevents duplicate sequence numbers within the same match and innings)
- `{ matchId: 1, sequence: 1 }` — `unique: true` (supports ascending replay query `Ball.find({ matchId, sequence: { $gt: since } }).sort({ sequence: 1 })`)
- `{ matchId: 1, inningsNumber: 1, overNumber: 1 }` — Non-unique index for summing runs in an over during prediction settlement

---

### 3.5 `predictions`

Stores fan over-by-over run-bucket predictions.

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Prediction ID |
| `userId` | `ObjectId` | Yes | Ref: `'User'` | Predicting fan |
| `matchId` | `String` | Yes | Ref: `'Match'` | Target match |
| `inningsNumber` | `Number` | Yes | Enum: `[1, 2]` | Target innings |
| `overNumber` | `Number` | Yes | Integer >= 1 | Target over (`1..oversLimit`) |
| `bucket` | `String` | Yes | Enum: `['0-5', '6-10', '11+']` | Predicted runs range for the over |
| `actualRuns` | `Number` | No | Min `0`, default `null` | Actual runs scored in the over upon completion |
| `status` | `String` | Yes | Enum: `['open', 'locked', 'settled']`, default `'open'` | Prediction lifecycle state |
| `points` | `Number` | Yes | Min `0`, default `0` | Points earned (`10` exact, `3` adjacent, `0` otherwise) |
| `lockedAt` | `Date` | No | Default `null` | Time the target over started and locked predictions |
| `settledAt` | `Date` | No | Default `null` | Time of settlement |
| `createdAt` | `Date` | Auto | `timestamps: true` | Submission time |
| `updatedAt` | `Date` | Auto | `timestamps: true` | Update time |

**Indexes**:
- `{ userId: 1, matchId: 1, inningsNumber: 1, overNumber: 1 }` — `unique: true` (enforces one prediction per user per match, innings, and over)
- `{ matchId: 1, inningsNumber: 1, overNumber: 1, status: 1 }` — Efficient batch lookup when settling a completed over

---

### 3.6 `leaderboard`

Materialized per-match fan standings updated whenever predictions settle.

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Entry ID |
| `matchId` | `String` | Yes | Ref: `'Match'` | Match ID |
| `userId` | `ObjectId` | Yes | Ref: `'User'` | Fan user ID |
| `userName` | `String` | Yes | Trim | Denormalized display name for fast read |
| `totalPoints` | `Number` | Yes | Min `0`, default `0` | Cumulative points in this match |
| `correctPredictions` | `Number` | Yes | Min `0`, default `0` | Count of won predictions |
| `totalPredictions` | `Number` | Yes | Min `0`, default `0` | Count of settled predictions |
| `createdAt` | `Date` | Auto | `timestamps: true` | Creation time |
| `updatedAt` | `Date` | Auto | `timestamps: true` | Last score update (tie-breaker) |

**Indexes**:
- `{ matchId: 1, userId: 1 }` — `unique: true` (one leaderboard row per user per match)
- `{ matchId: 1, totalPoints: -1, correctPredictions: -1, updatedAt: 1 }` — Ranked leaderboard query

---

### 3.7 `chatMessages`

Stores moderated live fan chat messages for a match. Only approved messages are saved (rejected messages are blocked prior to persistence).

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Message ID |
| `matchId` | `String` | Yes | Ref: `'Match'` | Match room ID |
| `userId` | `ObjectId` | Yes | Ref: `'User'` | Author ID |
| `userName` | `String` | Yes | Trim | Author display name |
| `message` | `String` | Yes | Trim, min 1, max 300 | Chat message text |
| `moderationStatus` | `String` | Yes | Enum: `['approved']`, default `'approved'` | Moderation verification status |
| `moderationSource` | `String` | Yes | Enum: `['rule', 'ai']`, default `'ai'` | Whether approved by rule filter or AI check |
| `createdAt` | `Date` | Auto | `timestamps: true` | Message timestamp |

**Indexes**:
- `{ matchId: 1, createdAt: -1 }` — Fast retrieval of latest match chat messages
- `{ userId: 1, createdAt: -1 }` — Per-user chat rate/history lookup

---

### 3.8 `aiCommentaries`

Stores AI-generated single-line commentary linked to a specific delivery.

| Field | Type | Required | Constraints / Default | Description |
| --- | --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto | Primary key | Commentary ID |
| `matchId` | `String` | Yes | Ref: `'Match'` | Match ID |
| `ballId` | `ObjectId` | Yes | Ref: `'Ball'` | Source delivery document |
| `inningsNumber` | `Number` | Yes | Enum: `[1, 2]` | Innings number |
| `ballSequence` | `Number` | Yes | Integer >= 1 | Corresponding ball `sequence` |
| `commentary` | `String` | Yes | Trim, max 280 | Single-line factual ball commentary |
| `provider` | `String` | Yes | Enum: `['llm', 'fallback']` | Indicates LLM output or deterministic fallback |
| `createdAt` | `Date` | Auto | `timestamps: true` | Generation timestamp |

**Indexes**:
- `{ matchId: 1, inningsNumber: 1, ballSequence: 1 }` — `unique: true` (one commentary per delivery)
- `{ ballId: 1 }` — `unique: true`
