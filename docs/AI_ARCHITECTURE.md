# AI Architecture — Krikbuzz Live

## 1. Core Design Guarantees

1. **Fact-Grounded Only**: AI services receive strictly verified MongoDB match/ball records and must never invent scores, player stats, strike rates, or match events.
2. **Non-Blocking Live Pipeline**: AI latency or external LLM outages must **never** delay or block ball persistence or WebSocket delivery (`ball:new`).
3. **Graceful Fallbacks**: Every AI service degrades safely (deterministic template fallback for commentary, explicit data-unavailable handling for Q&A, local rule-based filter fallback for moderation).
4. **Separation of Concerns**: Three independent services under `server/src/services/`:
   - `aiCommentaryService.js`
   - `askMatchService.js`
   - `aiModerationService.js`

## 2. AI Data Flow Diagram

```mermaid
flowchart LR
  subgraph LivePath["Critical Live Delivery Path (Zero AI Dependency)"]
    SIM["Simulator / Admin Step"] --> SCORE["Scoring Service"]
    SCORE --> DB_BALL[("MongoDB: balls & innings")]
    DB_BALL --> WS["WebSocket Hub: ball:new"]
  end

  subgraph AsyncAI["Async Post-Broadcast AI Commentary"]
    SCORE -. "Fire & forget (non-blocking)" .-> COMM["aiCommentaryService"]
    COMM --> LLM1["LLM API (Timeout <= 3s)"]
    LLM1 -- "On failure/timeout" --> FB1["Rule-Based Cricket Template"]
    COMM --> DB_COMM[("MongoDB: aiCommentaries")]
    DB_COMM --> WS_AI["WebSocket Hub: ai:commentary"]
  end

  subgraph SyncMod["Synchronous Pre-Save Chat Moderation"]
    CHAT_IN["POST /api/matches/:matchId/chat"] --> RULE["Stage 1: Local Profanity/Spam Filter"]
    RULE -- "Flagged" --> REJ["Reject 422 (Not Saved)"]
    RULE -- "Clean" --> LLM2["Stage 2: AI Toxicity Classifier"]
    LLM2 -- "Abusive" --> REJ
    LLM2 -- "Approved" --> DB_CHAT[("MongoDB: chatMessages")]
    DB_CHAT --> WS_CHAT["WebSocket Hub: chat:message"]
  end

  subgraph AskMatch["On-Demand Ask the Match Assistant"]
    ASK_IN["POST /api/matches/:matchId/ask"] --> FETCH["Fetch Match + Innings + Balls from DB"]
    FETCH --> LLM3["LLM Grounded Q&A Prompt"]
    LLM3 --> ASK_OUT["JSON Answer (Grounded Facts Only)"]
  end
```

---

## 3. Service 1 — AI Ball Commentary (`aiCommentaryService`)

- **Trigger**: Called asynchronously (`void generateBallCommentary(ballContext)`) **after** `Ball` persistence and `ball:new` WebSocket broadcast complete.
- **Execution Isolation**: Wrapped in `try/catch` with a strict timeout (e.g., `3000ms`). Failures are logged and never thrown back into `scoringService` or `simulator`.
- **Input Context (Factual Only)**:
  - `ballDisplay` (`"4.2"`), `batterName`, `bowlerName`, `batterRuns`, `extraType`, `extraRuns`, `isWicket`, `wicketType`, `dismissedPlayer`, `fielderName`, `scoreSnapshot` (`totalRuns`, `wickets`, `oversDisplay`).
- **Prompt Constraints**:
  - Generate **exactly 1 concise commentary line** (max ~200 characters).
  - Do not mention any runs, players, milestones, or events not present in the input JSON.
- **Fallback**:
  - If the LLM API key is unset, rate-limited, or times out, a deterministic template formatter builds a clean factual line (e.g., `"4.2: M. Starc to R. Sharma, FOUR runs! Score moves to 42/1."`) and saves `provider: "fallback"`.
- **Persistence & Delivery**:
  - Saved in `aiCommentaries` with unique `(matchId, inningsNumber, ballSequence)`.
  - Broadcast via `wsHub` as `ai:commentary` so clients attach the line to the already-displayed ball row.

---

## 4. Service 2 — Ask the Match Assistant (`askMatchService`)

- **Trigger**: `POST /api/matches/:matchId/ask` with `{ question }`.
- **Grounding Pipeline**:
  1. Validate `question` length (e.g., 3–300 chars) and verify `matchId` exists.
  2. Query MongoDB directly for authoritative context:
     - `Match` document (`title`, `teams`, `venue`, `toss`, `status`, `resultSummary`).
     - `Innings` documents (`totalRuns`, `wickets`, `oversDisplay`, `runRate`, `extras`, `targetRuns`).
     - Aggregated ball stats (e.g., recent balls, boundaries, wicket deliveries, top run-scorers/wicket-takers computed deterministically in Node from `balls`).
  3. Pass the serialized factual context + user question to the LLM with strict system instructions:
     - Answer **only** using the provided JSON match facts.
     - If the answer cannot be derived from the provided data (e.g., weather forecast, career stats, or players not in the match), respond clearly that the information is not available in the recorded match data.
     - Never extrapolate or fabricate statistics.
- **Fallback**: If the LLM provider is unavailable, return a structured summary generated directly from the computed innings totals and recent wicket/boundary events, or a clean `503` service-unavailable message if free-form Q&A cannot run.

---

## 5. Service 3 — AI Chat Moderation (`aiModerationService`)

- **Trigger**: Synchronously inside `POST /api/matches/:matchId/chat` **before** creating a `chatMessages` document.
- **Two-Stage Moderation Pipeline**:
  1. **Stage 1 — Local Rule Filter (0ms latency)**:
     - Normalizes text (lowercase, whitespace/leetspeak normalization) and checks against a curated profanity/slur blocklist, URL/spam patterns, and excessive repetition.
     - If matched, rejects immediately without calling the external LLM.
  2. **Stage 2 — AI Toxicity Classification**:
     - Evaluates subtle harassment, hate speech, threats, or disguised abuse in cricket-fan context.
     - Returns structured verdict `{ allowed: boolean, reason?: string }` with a short timeout (`2500ms`).
     - **Degraded behavior**: If the LLM moderation endpoint is unavailable or unconfigured, Stage 1 local rules still enforce baseline safety (`moderationSource: 'rule'`), or configurable strict fail-closed mode can be enabled in production.
- **Enforcement Guarantee**:
  - Rejected messages **never** enter the `chatMessages` collection and **never** reach `wsHub.broadcastToMatch`.
  - The client receives `422 Unprocessable Entity` with a polite moderation notice.
