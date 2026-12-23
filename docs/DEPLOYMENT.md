# Deployment Guide

## Supported topology

The frontend and backend are deployed independently:

- Vercel: React/Vite frontend
- Render: Express and WebSocket backend
- MongoDB Atlas: existing database
- Gemini: backend-only API integration

## Frontend

Use the repository root Vercel configuration. Set:

- `VITE_API_URL=https://<render-host>/api`
- `VITE_WS_URL=wss://<render-host>`

Do not place the Gemini key, MongoDB URI, or JWT secret in Vercel variables.

## Backend

Deploy `render.yaml` as a Render Blueprint or create a Node web service with:

- Build: `npm install --prefix server`
- Start: `npm start --prefix server`
- Health: `/api/health/ready`

Set private environment variables:

- `NODE_ENV=production`
- `CLIENT_URL=<exact-vercel-origin>`
- `MONGODB_URI=<Atlas URI>`
- `JWT_SECRET=<strong secret>`
- `GEMINI_API_KEY=<optional>`
- `SIMULATOR_ENABLED=false`

Render's deployed port should be used automatically. Do not set a fixed local port.

## CORS and WebSocket origin

`CLIENT_URL` must exactly match the deployed frontend origin, including scheme and port when present.
The WebSocket validator rejects production origins that do not match it.

## MongoDB network access

Configure the Atlas cluster to allow the deployed backend's outbound network. Do not expose or print
the MongoDB URI.

## Simulator safety

The simulator defaults to disabled in production. Keep it disabled for deployments where multiple
instances may run. Starting the permanent demo simulator through a manual endpoint is an
administrator action and must not reset existing match state.

## Verification

1. Open `/api/health`.
2. Open `/api/health/ready`.
3. Retrieve `/api/matches/demo`.
4. Retrieve `/api/matches/demo/balls`.
5. Open the frontend and verify API and WebSocket console behavior.
6. Verify the demo match sequence remains unchanged.
