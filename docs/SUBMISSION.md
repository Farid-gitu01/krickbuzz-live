# Krickbuzz Live — AccioJob Project Submission

## Project overview

Krickbuzz Live is a real-time, AI-assisted cricket match centre designed for live match viewing,
ball-by-ball updates, fan engagement, predictions, leaderboard rankings, grounded match questions,
and historical IPL context.

## Core features

- Fan and administrator authentication
- Live match centre and persisted scorecard
- Native WebSocket replay and reconnection
- Over prediction creation, locking, settlement, and leaderboard
- Fan chat with moderation
- Gemini commentary and AI fallback behavior
- PulseIQ momentum, pressure, turning points, and explanations
- Ask the Match grounded in persisted records
- Historical IPL player, matchup, venue, and team analysis
- Responsive desktop and mobile interfaces

## Technology stack

React, Vite, Tailwind CSS, React Router, Node.js, Express, Mongoose, MongoDB Atlas,
native WebSockets, and Gemini API.

## Architecture

The React frontend communicates with an Express REST API and WebSocket endpoint. MongoDB persists
live cricket data and historical IPL collections. Gemini is used only through the backend, and
deterministic fallback behavior is available.

## Repository

- GitHub: `https://github.com/Farid-gitu01/krickbuzz-live`
- Permanent demo match ID: `demo`

## Local setup

1. Install dependencies with `npm run install:all`.
2. Copy the frontend and backend `.env.example` files.
3. Configure MongoDB, JWT secret, and optional Gemini key.
4. Run `npm run dev`.

## Testing evidence

Final verification is recorded in the project Phase 19 completion history and repository test suite.
Run:

```bash
npm test
npm run build
git diff --check
```

## Deployment status

Actual public deployment URLs are to be added only after account-level deployment and live endpoint
verification. This repository is prepared with Vercel and Render deployment templates.

## Demo walkthrough

1. Open the Home page and demonstrate the permanent demo match.
2. Open Live Matches and select the demo match.
3. Open Match Centre and show the scoreboard and ball feed.
4. Open Predictions and demonstrate fan sign-in requirements.
5. View the leaderboard and settled-prediction state.
6. Open fan chat and demonstrate moderation behavior.
7. Ask the Match an analytical question.
8. Open PulseIQ for recent momentum, pressure, turning points, and explanations.
9. Explore historical IPL player and matchup analysis.
10. Open the Admin route to demonstrate the authentication gate and, after admin login, controls.

## Known limitations

- Gemini requires a valid server-side key.
- Public deployment requires external Vercel/Render account authorization.
- Simulator startup is disabled by default in production.
- Multiple backend replicas require additional leader election and WebSocket fanout infrastructure.

## Historical attribution

Historical data: Cricsheet IPL male JSON 1.3.0. Licensed under ODC-By with Cricsheet attribution.
