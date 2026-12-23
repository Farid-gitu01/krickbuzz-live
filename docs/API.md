# API Reference

All REST routes are prefixed with `/api`.

## Health

- `GET /api/health`
- `GET /api/health/ready`

## Authentication

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/auth/admin-check`

Authenticated requests use `Authorization: Bearer <jwt>`.

## Matches

- `GET /api/matches`
- `POST /api/matches`
- `GET /api/matches/:id`
- `PATCH /api/matches/:id`
- `DELETE /api/matches/:id`
- `GET /api/matches/:id/balls`
- `GET /api/matches/:id/score`
- `GET /api/matches/:id/ai-commentary`
- `POST /api/matches/:id/simulate`

## Predictions

Nested under `/api/matches/:id/predictions`:

- `GET /`
- `POST /`
- `GET /history`

Predictions require a fan role.

## Leaderboards

- `GET /api/matches/:id/leaderboard`
- `GET /api/leaderboard/me`

## Chat

- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/chat`

Chat posting requires a fan role.

## Ask the Match and PulseIQ

- `POST /api/matches/:id/ask`
- `GET /api/matches/:id/pulseiq`
- `GET /api/matches/:id/pulseiq/turning-points`
- `GET /api/matches/:id/pulseiq/phases`
- `GET /api/matches/:id/pulseiq/explanation`
- `POST /api/matches/:id/pulseiq/explanation/refresh`

## Admin

- `GET /api/admin/overview`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id/status`
- `GET /api/admin/chat`
- `GET|POST /api/admin/matches/:id/simulator/*`

Admin routes require an administrator role.

## Historical IPL

- `GET /api/historical/ipl/coverage`
- `GET /api/historical/ipl/players`
- `GET /api/historical/ipl/matchups`
- `GET /api/historical/ipl/venues`
- `GET /api/historical/ipl/teams/head-to-head`

## WebSocket

`ws(s)://<backend-host>/ws?matchId=<id>&since=<non-negative-sequence>`
