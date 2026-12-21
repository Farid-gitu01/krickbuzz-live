import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { Match } from '../models/Match.js';

export const DEMO_MATCH_SEED = Object.freeze({
  _id: 'demo',
  title: 'India vs Australia — Krikbuzz Live Demo T20',
  teamA: {
    name: 'India',
    shortName: 'IND',
    logo: '',
  },
  teamB: {
    name: 'Australia',
    shortName: 'AUS',
    logo: '',
  },
  format: 'T20',
  venue: 'Wankhede Stadium',
  location: 'Mumbai, India',
  tournament: 'Krikbuzz Live Demo Showcase',
  status: 'upcoming',
  scheduledAt: new Date('2026-12-21T14:00:00.000Z'),
  currentInnings: null,
  toss: {
    winnerShortName: 'IND',
    decision: 'bat',
  },
  isDemo: true,
});

export async function ensureDemoMatchExists() {
  const existing = await Match.findById('demo');
  if (existing) {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'demo_match_already_exists',
        id: 'demo',
        timestamp: new Date().toISOString(),
      })
    );
    return { created: false, id: 'demo' };
  }

  try {
    await Match.create(DEMO_MATCH_SEED);
  } catch (error) {
    if (error?.code === 11000) {
      console.log(
        JSON.stringify({
          level: 'info',
          event: 'demo_match_already_exists',
          id: 'demo',
          timestamp: new Date().toISOString(),
        })
      );
      return { created: false, id: 'demo' };
    }
    throw error;
  }

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'demo_match_seeded',
      id: 'demo',
      timestamp: new Date().toISOString(),
    })
  );

  return { created: true, id: 'demo' };
}

export async function seedDemoMatch(source = process.env) {
  const config = loadEnv(source);
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is required to seed the demo match.');
  }

  await connectDatabase(config.mongoUri);
  try {
    return await ensureDemoMatchExists();
  } finally {
    await disconnectDatabase();
  }
}

const isDirectExecution = process.argv[1] && process.argv[1].endsWith('seedDemoMatch.js');
if (isDirectExecution) {
  seedDemoMatch().catch((error) => {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'demo_match_seed_failed',
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
    process.exit(1);
  });
}
