# Krikbuzz Live

Real-time AI-powered cricket match centre built with React, Vite, Tailwind CSS, Node.js, Express.js, MongoDB Atlas (Mongoose), and native WebSockets (`ws`).

## Project Structure

```text
krikbuzz-live/
├── client/                 # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   └── utils/
│   └── .env.example
├── server/                 # Node.js + Express.js backend (ES modules)
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── simulator/
│   │   ├── utils/
│   │   ├── validators/
│   │   └── websocket/
│   └── .env.example
├── .gitignore
├── package.json            # Root scripts with concurrently
└── README.md
```

## Prerequisites

- Node.js 20+ (tested on Node v22)
- npm 10+

## Setup

1. Install dependencies for root, client, and server:

```bash
npm run install:all
```

2. Configure environment variables:

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

Update `server/.env` with your MongoDB Atlas URI and JWT secret when database and authentication features are enabled in later phases. Never commit `.env` files.

## Running the Application

Run both frontend and backend together from the repository root:

```bash
npm run dev
```

Or run each workspace individually:

```bash
# Backend (http://localhost:5000)
npm run dev:server

# Frontend (http://localhost:5173)
npm run dev:client
```

## Production Build

```bash
npm run build
```

## Health Check

```bash
GET http://localhost:5000/api/health
```

Expected response:

```json
{ "status": "ok" }
```

## PulseIQ

PulseIQ adds explainable, persisted-data-only cricket analytics to the Match Centre.

### Analytics formulas

- **Momentum index:** A deterministic 0–100 rolling-window score using run rate, boundary percentage,
  dot-ball percentage, wickets and recent run-rate trend across the latest 12 legal deliveries.
  It represents recent match momentum only, not win probability.
- **Batting pressure index:** A deterministic 0–100 score using wickets lost, recent dot-ball percentage,
  current run rate, chase required run rate, wickets remaining and overs remaining.
- **Turning points:** Persisted wickets, sixes, scoring bursts, dot-ball sequences and boundaries are
  classified using documented thresholds. Only meaningful events are returned.
- **Recent phases:** The latest and previous 12-legal-ball windows are compared. Incomplete phases are
  labeled with `dataAvailable` and `completedOver`.

### REST endpoints

- `GET /api/matches/:id/pulseiq`
- `GET /api/matches/:id/pulseiq/turning-points`
- `GET /api/matches/:id/pulseiq/phases`
- `GET /api/matches/:id/pulseiq/explanation`
- `POST /api/matches/:id/pulseiq/explanation/refresh` (authenticated)

PulseIQ analytics are calculated from persisted `Ball` and `Innings` records. Realtime updates use
the existing WebSocket server and are emitted as `pulseiq_update` events. AI explanations use only
server-calculated PulseIQ snapshots and Gemini failures fall back to verified deterministic statistics.

## Historical IPL Data

The Cricsheet IPL male dataset is extracted under `data/ipl_male`. It contains 1,243 matches,
2,514 innings and 295,732 deliveries. Historical data retains Cricsheet people and venue registry IDs
where available and is licensed under ODC-By with attribution.

Import or restart the import idempotently:

```bash
npm run import:ipl --prefix server
npm run import:ipl --prefix server -- --limit 5
```

MongoDB collections:

- `historicalMatches`
- `historicalInnings`
- `historicalDeliveries`
- `historicalImportStatus`

Public read-only APIs:

- `GET /api/historical/ipl/coverage`
- `GET /api/historical/ipl/players?name=V%20Kohli&registryId=<optional>`
- `GET /api/historical/ipl/matchups?batter=V%20Kohli&bowler=JJ%20Bumrah`
- `GET /api/historical/ipl/venues?venue=M%20Chinnaswamy%20Stadium&page=1&limit=20`
- `GET /api/historical/ipl/teams/head-to-head?teamA=Mumbai%20Indians&teamB=Chennai%20Super%20Kings`

The importer is a server-only script and is not exposed by an HTTP endpoint. Historical context is
supplementary to live Match Centre/PulseIQ data and is omitted unless player, team or venue identities
are sufficiently reliable.
