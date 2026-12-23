# Krickbuzz Live

Krickbuzz Live is a real-time cricket match centre built with React, Vite, Tailwind CSS, Node.js,
Express, MongoDB Atlas, native WebSockets, and Gemini AI. It includes live scorecards, persisted
ball-by-ball feeds, predictions, leaderboards, fan chat, admin controls, PulseIQ analytics,
grounded Match Q&A, and historical IPL statistics.

## Features

- JWT authentication for fan and administrator roles
- Live match scoreboard and replayable ball-by-ball feed
- Native WebSocket subscription, replay, reconnection, and sequence ordering
- Over predictions, locking, settlement, and match leaderboards
- Fan chat with AI moderation
- Gemini-powered commentary, PulseIQ explanations, and grounded Ask the Match
- Historical IPL coverage, player statistics, matchups, venues, and team head-to-head
- Responsive React UI for mobile and desktop
- Permanent demo match: `demo`

## Technology stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7 |
| Backend | Node.js, Express 5, Mongoose 9 |
| Database | MongoDB Atlas |
| Real-time | Native WebSocket server using `ws` |
| AI | Gemini API with deterministic fallbacks |
| Testing | Node test runner |

## Repository structure

```text
client/                 React/Vite frontend
server/                 Express/WebSocket backend
server/src/models/      Mongoose models
server/src/services/    Domain and integration services
server/src/websocket/   WebSocket hub and validation
docs/                   Architecture and operational documentation
data/                   Local-only historical source data, excluded from Git
```

## Local installation

Requirements:

- Node.js 20 or newer
- npm 10 or newer
- MongoDB Atlas or a reachable MongoDB instance
- Optional Gemini API key

```bash
npm run install:all
cp client/.env.example client/.env
cp server/.env.example server/.env
npm run dev
```

The frontend is available at `http://localhost:5173` and the backend at
`http://localhost:5055`.

## Environment variables

### Frontend public variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | Yes in deployed frontend | Full backend API base, such as `https://api.example.com/api` |
| `VITE_WS_URL` | Yes in deployed frontend | Full backend WebSocket base, such as `wss://api.example.com` |

These variables are public. Never place credentials or private keys in `VITE_*` variables.

### Backend private variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | Yes | HTTP listening port |
| `CLIENT_URL` | Yes in production | Exact deployed frontend origin for CORS and WebSocket validation |
| `MONGODB_URI` | Yes | MongoDB Atlas connection URI |
| `JWT_SECRET` | Yes | JWT signing and verification secret; at least 16 characters in production |
| `GEMINI_API_KEY` | Optional | Enables Gemini features |
| `SIMULATOR_ENABLED` | Optional | Defaults false in production |
| `SIMULATOR_INTERVAL_MS` | Optional | Simulator tick interval; 100–60000 ms |

One-time provisioning variables:

| Variable | Purpose |
| --- | --- |
| `ADMIN_NAME` | Admin name for `npm run seed:admin --prefix server` |
| `ADMIN_EMAIL` | Admin email for one-time provisioning |
| `ADMIN_PASSWORD` | Secure admin password; never commit it |

## MongoDB setup

Create a MongoDB Atlas user and allow the deployed backend service's outbound network.
Set `MONGODB_URI` to the Atlas connection string. The application does not reset or re-import
historical data during startup.

Do not run the importer or destructive database scripts in production. The historical dataset and
permanent demo match must remain unchanged.

## Gemini setup

Set `GEMINI_API_KEY` only in the backend environment. Model discovery and generation are attempted
through the server. Gemini failures fall back to deterministic commentary or analytics where the
implemented fallback exists.

## Authentication

Users receive a JWT and authenticate API requests with the `Authorization: Bearer <token>` header.
Admin routes require an administrator role. The frontend stores the token in local storage.

No authentication cookies or cookie proxy configuration are implemented.

## WebSocket architecture

- Endpoint: `GET /ws?matchId=<id>&since=<sequence>`
- Replay begins from the requested sequence.
- Delivery events use monotonic `seq` values.
- Clients reconnect and request replay from their last processed sequence.
- Production origin validation requires `Origin` to equal `CLIENT_URL`.
- Payload and connection limits are enforced by the server.

## Historical IPL dataset

The existing imported dataset contains 1,243 matches, 2,514 innings, and 295,732 deliveries.
Historical APIs are MongoDB-backed and read-only from the application.

Public endpoints:

- `GET /api/historical/ipl/coverage`
- `GET /api/historical/ipl/players`
- `GET /api/historical/ipl/matchups`
- `GET /api/historical/ipl/venues`
- `GET /api/historical/ipl/teams/head-to-head`

This project uses Cricsheet IPL male JSON 1.3.0. The data is licensed under the
ODC Attribution License (ODC-By) and is attributed to Cricsheet.

The importer is a server-only script. It must not be run for deployment verification or re-imported:

```bash
npm run import:ipl --prefix server
```

## API overview

- `GET /api/health`
- `GET /api/health/ready`
- `/api/auth/*`
- `/api/matches/*`
- `/api/admin/*`
- `/api/leaderboard/*`
- `/api/historical/ipl/*`

See [docs/API.md](docs/API.md) for the detailed route summary.

## Testing

```bash
npm test
npm run build
git diff --check
```

Backend tests use Node's built-in test runner. The frontend build is a Vite production build.

## Local production-style build

```bash
npm run build
npm start --prefix server
```

Set `NODE_ENV=production`, `CLIENT_URL`, `MONGODB_URI`, and `JWT_SECRET` before starting the
backend in production mode.

## Deployment

Deployment templates are included:

- `vercel.json` — Vite frontend build and SPA fallback
- `render.yaml` — Express backend build, start command, health check, and environment checklist

Frontend deployment:

1. Import the repository into Vercel.
2. Vercel should use the root configuration.
3. Set `VITE_API_URL` to `https://<backend-host>/api`.
4. Set `VITE_WS_URL` to `wss://<backend-host>`.

Backend deployment:

1. Create a Render Web Service from `render.yaml`.
2. Set `CLIENT_URL` to the exact Vercel origin.
3. Set `MONGODB_URI` and `GEMINI_API_KEY`.
4. Keep `SIMULATOR_ENABLED=false` unless a single safe production simulator is explicitly configured.
5. Verify `/api/health` and `/api/health/ready`.

The backend and frontend must be deployed separately. The frontend must not be given private
credentials.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).

## Permanent demo match safety

The demo match is part of the permanent application state:

- ID: `demo`
- Never reset it or delete its balls
- Never re-import the historical IPL dataset
- Keep the existing sequence unchanged unless application behavior legitimately advances it
- Disable `SIMULATOR_ENABLED` for production unless duplicate simulator loops are prevented

## Known limitations

- Deployment credentials and cloud account authorization are not bundled in the repository.
- Production free-tier availability and account billing cannot be verified without account access.
- The backend does not provide cookie-based authentication.
- Multiple backend replicas would require explicit simulator leader-election to prevent duplicate loops.
- A Gemini API key is optional; AI behavior can use deterministic or fallback responses.

## Future scalability

- Add Redis or MongoDB-based simulator leader election
- Add an explicit WebSocket Redis adapter for multi-instance pub/sub
- Add structured query indexes and aggregation caching for large historical datasets
- Add managed CDN assets and image optimization
- Add distributed rate limiting for multi-instance deployments
