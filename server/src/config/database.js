import mongoose from 'mongoose';

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on('connected', () => {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'database_connected',
        database: mongoose.connection.name || 'default',
        timestamp: new Date().toISOString(),
      })
    );
  });

  mongoose.connection.on('disconnected', () => {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'database_disconnected',
        timestamp: new Date().toISOString(),
      })
    );
  });

  mongoose.connection.on('reconnected', () => {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'database_reconnected',
        timestamp: new Date().toISOString(),
      })
    );
  });

  mongoose.connection.on('error', (error) => {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'database_error',
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
  });

  listenersRegistered = true;
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'database_skipped',
        message: 'MONGODB_URI is not configured; starting without an active MongoDB connection.',
        timestamp: new Date().toISOString(),
      })
    );
    return null;
  }

  // Avoid duplicate connections when already connected (1) or connecting (2).
  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
    return mongoose.connection;
  }

  registerConnectionListeners();
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000,
        heartbeatFrequencyMS: 10000,
      });
      return mongoose.connection;
    } catch (error) {
      lastError = error;
      await mongoose.disconnect().catch(() => {});
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 750 * attempt));
      }
    }
  }

  throw new Error(`Failed to connect to MongoDB: ${lastError?.message || 'Unknown connection error'}`);
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}
