# Environment Reference

## Frontend

| Variable | Visibility | Example |
| --- | --- | --- |
| `VITE_API_URL` | Public | `https://api.example.com/api` |
| `VITE_WS_URL` | Public | `wss://api.example.com` |

## Backend

| Variable | Visibility | Required |
| --- | --- | --- |
| `NODE_ENV` | Private | Yes |
| `PORT` | Private | Host-managed or local development |
| `CLIENT_URL` | Private | Production |
| `MONGODB_URI` | Private | Production and database features |
| `JWT_SECRET` | Private | Production |
| `GEMINI_API_KEY` | Private | Optional |
| `SIMULATOR_ENABLED` | Private | Optional; false in production |
| `SIMULATOR_INTERVAL_MS` | Private | Optional |

## One-time admin provisioning

| Variable | Visibility |
| --- | --- |
| `ADMIN_NAME` | Private |
| `ADMIN_EMAIL` | Private |
| `ADMIN_PASSWORD` | Private |

The admin provisioning variables are used only by `npm run seed:admin --prefix server`.

## Security rules

- Never commit `.env` files.
- Never add private keys to `VITE_*`.
- Never print database URIs or API keys in logs or screenshots.
- Use a unique strong JWT secret in production.
- Keep Gemini disabled or provide a server-only key.
