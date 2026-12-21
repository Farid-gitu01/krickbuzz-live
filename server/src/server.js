import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, isDatabaseReady } from './config/database.js';
import { loadEnv } from './config/env.js';
import { ensureDemoMatchExists } from './scripts/seedDemoMatch.js';
import { startSimulator, stopAllSimulators } from './simulator/matchSimulator.js';
import { attachWebSocketServer, closeWebSocketServer } from './websocket/wsHub.js';

let server = null;
let isShuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'server_shutdown_started',
      signal,
      timestamp: new Date().toISOString(),
    })
  );

  const forceTimer = setTimeout(() => {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'server_shutdown_forced',
        timestamp: new Date().toISOString(),
      })
    );
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    await stopAllSimulators();
    await closeWebSocketServer();

    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
    clearTimeout(forceTimer);
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'server_shutdown_complete',
        timestamp: new Date().toISOString(),
      })
    );
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(forceTimer);
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'server_shutdown_error',
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'unhandled_rejection',
      message,
      timestamp: new Date().toISOString(),
    })
  );
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'uncaught_exception',
      message: error.message,
      timestamp: new Date().toISOString(),
    })
  );
  shutdown('uncaughtException', 1);
});

async function initializeDemoSimulator(config) {
  if (!config.simulatorEnabled) {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'simulator_disabled',
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  if (!isDatabaseReady()) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'simulator_skipped_db_not_ready',
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  try {
    await ensureDemoMatchExists();
    await startSimulator('demo', { intervalMs: config.simulatorIntervalMs });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'simulator_startup_failed',
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
  }
}

async function startServer() {
  // 1. Load and validate environment.
  const config = loadEnv();

  // 2. Connect to MongoDB (throws if configured URI fails to connect).
  await connectDatabase(config.mongoUri);

  // 3. Initialize the Express application.
  const app = createApp(config);

  // 4. Start the HTTP server and attach WebSocket hub on /ws.
  server = http.createServer(app);
  attachWebSocketServer(server, config);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'server_listening',
      port: config.port,
      nodeEnv: config.nodeEnv,
      timestamp: new Date().toISOString(),
    })
  );

  // 5. Start the demo match simulator only after DB and HTTP server are ready.
  await initializeDemoSimulator(config);
}

startServer().catch((error) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'server_startup_failed',
      message: error.message,
      timestamp: new Date().toISOString(),
    })
  );
  process.exit(1);
});
