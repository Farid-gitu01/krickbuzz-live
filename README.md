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
