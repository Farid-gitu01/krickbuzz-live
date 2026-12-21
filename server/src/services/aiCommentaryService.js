import { isDatabaseReady } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { AiCommentary } from '../models/AiCommentary.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { broadcastAiCommentary } from '../websocket/wsHub.js';
import {
  callGeminiGenerateContent,
  DEFAULT_GEMINI_MODEL,
  isGeminiConfigured,
} from './geminiClient.js';

export const MAX_AI_COMMENTARY_ATTEMPTS = 2;
export const DEFAULT_BACKFILL_CAP = 5;

const inFlightBallIds = new Set();

const COMMENTARY_SYSTEM_INSTRUCTION = [
  'You are a concise, engaging live cricket TV commentator.',
  'Generate EXACTLY ONE short natural commentary sentence (max 220 characters, plain text, no markdown, no bullet points) describing ONLY the single delivery JSON provided.',
  'Strict rules:',
  '- Use ONLY the facts in the delivery JSON.',
  '- Never invent player names, partnerships, strike rates, match pressure, pitch conditions, or statistics not present.',
  '- If batterName or bowlerName is null/empty, describe the delivery without naming the missing player.',
  '- Distinguish legal deliveries vs wides/no-balls accurately and state exact runs/wicket details.',
].join('\n');

function buildBallFactContext(ball) {
  return {
    inningsNumber: ball.inningsNumber,
    overNumber: ball.overNumber,
    ballInOver: ball.ballInOver,
    ballDisplay: ball.ballDisplay,
    isLegalDelivery: Boolean(ball.isLegalDelivery),
    batterName: typeof ball.batterName === 'string' && ball.batterName.trim() ? ball.batterName.trim() : null,
    nonStrikerName:
      typeof ball.nonStrikerName === 'string' && ball.nonStrikerName.trim()
        ? ball.nonStrikerName.trim()
        : null,
    bowlerName: typeof ball.bowlerName === 'string' && ball.bowlerName.trim() ? ball.bowlerName.trim() : null,
    batterRuns: Number(ball.batterRuns) || 0,
    extraType: ball.extraType || 'none',
    extraRuns: Number(ball.extraRuns) || 0,
    totalRuns: Number(ball.totalRuns ?? ball.runs ?? 0),
    isBoundary: Boolean(ball.isBoundary),
    isWicket: Boolean(ball.isWicket),
    wicketType: ball.isWicket ? ball.wicketType || 'none' : 'none',
    dismissedPlayer:
      ball.isWicket && typeof ball.dismissedPlayer === 'string' && ball.dismissedPlayer.trim()
        ? ball.dismissedPlayer.trim()
        : null,
    scoreSnapshot: ball.scoreSnapshot
      ? {
          totalRuns: ball.scoreSnapshot.totalRuns,
          wickets: ball.scoreSnapshot.wickets,
          oversDisplay: ball.scoreSnapshot.oversDisplay,
        }
      : null,
  };
}

function serializeCommentaryDto(doc) {
  return {
    id: String(doc._id || doc.id),
    matchId: doc.matchId,
    ballId: String(doc.ballId),
    inningsNumber: doc.inningsNumber,
    seq: doc.ballSequence,
    ballSequence: doc.ballSequence,
    commentary: doc.commentary,
    model: doc.model,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  };
}

function sanitizeCommentaryLine(rawText) {
  return String(rawText || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim()
    .slice(0, 320);
}

async function recordCommentaryFailure({
  existingDoc,
  matchId,
  ballId,
  inningsNumber,
  ballSequence,
  model,
  errorCode,
}) {
  try {
    if (existingDoc) {
      await AiCommentary.updateOne(
        { _id: existingDoc._id, status: 'failed' },
        {
          $set: {
            errorCode: String(errorCode || 'GEMINI_ERROR').slice(0, 80),
            lastErrorAt: new Date(),
            model,
          },
          $inc: { attempts: 1 },
        }
      );
      return;
    }

    await AiCommentary.create({
      matchId,
      ballId,
      inningsNumber,
      ballSequence,
      commentary: '',
      status: 'failed',
      provider: 'gemini',
      model,
      attempts: 1,
      errorCode: String(errorCode || 'GEMINI_ERROR').slice(0, 80),
      lastErrorAt: new Date(),
    });
  } catch {
    // Ignore duplicate key races on failure recording
  }
}

export async function generateAndPersistAiCommentary(matchId, ball, options = {}) {
  if (!isDatabaseReady() || !ball) {
    return { generated: false, reason: 'unavailable' };
  }

  const config = options.config || getEnv();
  if (!isGeminiConfigured(config)) {
    return { generated: false, reason: 'unconfigured' };
  }

  const ballId = ball.id || ball._id;
  const ballSequence = ball.seq ?? ball.sequence;
  if (!ballId || !Number.isInteger(ballSequence) || ballSequence < 1) {
    return { generated: false, reason: 'invalid_ball' };
  }

  const ballKey = String(ballId);
  if (inFlightBallIds.has(ballKey)) {
    return { generated: false, reason: 'in_flight' };
  }

  inFlightBallIds.add(ballKey);

  try {
    const existing = await AiCommentary.findOne({
      $or: [{ ballId }, { matchId, ballSequence }],
    }).lean();

    if (existing?.status === 'generated') {
      return {
        generated: false,
        alreadyExists: true,
        aiCommentary: serializeCommentaryDto(existing),
      };
    }

    if (existing?.status === 'failed' && (existing.attempts || 1) >= MAX_AI_COMMENTARY_ATTEMPTS) {
      return {
        generated: false,
        maxAttemptsReached: true,
      };
    }

    const model = options.model || DEFAULT_GEMINI_MODEL;
    const factContext = buildBallFactContext(ball);

    let commentaryLine = '';
    try {
      const result = await callGeminiGenerateContent({
        systemInstruction: COMMENTARY_SYSTEM_INSTRUCTION,
        userContent: JSON.stringify(factContext),
        temperature: 0.25,
        maxOutputTokens: 120,
        responseMimeType: 'text/plain',
        timeoutMs: options.timeoutMs,
        model,
        config,
        fetchImpl: options.fetchImpl,
      });
      commentaryLine = sanitizeCommentaryLine(result.text);
      if (!commentaryLine) {
        const emptyErr = new Error('Generated commentary was empty');
        emptyErr.code = 'GEMINI_EMPTY_TEXT';
        throw emptyErr;
      }
    } catch (error) {
      await recordCommentaryFailure({
        existingDoc: existing,
        matchId,
        ballId,
        inningsNumber: ball.inningsNumber || 1,
        ballSequence,
        model,
        errorCode: error?.code || 'GEMINI_FAILURE',
      });
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: 'ai_commentary_generation_failed',
          matchId,
          ballSequence,
          code: error?.code || 'GEMINI_FAILURE',
          timestamp: new Date().toISOString(),
        })
      );
      return {
        generated: false,
        failed: true,
        errorCode: error?.code || 'GEMINI_FAILURE',
      };
    }

    let savedDoc;
    try {
      if (existing && existing.status === 'failed') {
        savedDoc = await AiCommentary.findOneAndUpdate(
          { _id: existing._id, status: 'failed' },
          {
            $set: {
              commentary: commentaryLine,
              status: 'generated',
              provider: 'gemini',
              model,
              errorCode: '',
              lastErrorAt: null,
            },
            $inc: { attempts: 1 },
          },
          { returnDocument: 'after' }
        ).lean();
      } else {
        const created = await AiCommentary.create({
          matchId,
          ballId,
          inningsNumber: ball.inningsNumber || 1,
          ballSequence,
          commentary: commentaryLine,
          status: 'generated',
          provider: 'gemini',
          model,
          attempts: 1,
        });
        savedDoc = created.toJSON();
      }
    } catch (dbErr) {
      if (dbErr?.code === 11000) {
        const raced = await AiCommentary.findOne({ ballId, status: 'generated' }).lean();
        if (raced) {
          return {
            generated: false,
            alreadyExists: true,
            aiCommentary: serializeCommentaryDto(raced),
          };
        }
      }
      throw dbErr;
    }

    if (!savedDoc) {
      return { generated: false, reason: 'not_saved' };
    }

    const dto = serializeCommentaryDto(savedDoc);

    try {
      broadcastAiCommentary(matchId, dto);
    } catch (wsErr) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: 'ws_ai_commentary_broadcast_error',
          matchId,
          ballSequence,
          message: wsErr.message,
          timestamp: new Date().toISOString(),
        })
      );
    }

    return {
      generated: true,
      aiCommentary: dto,
    };
  } finally {
    inFlightBallIds.delete(ballKey);
  }
}

export function queueAiCommentaryForBall(matchId, ball, options = {}) {
  if (!matchId || !ball || !isGeminiConfigured(options.config)) {
    return false;
  }

  setImmediate(() => {
    void generateAndPersistAiCommentary(matchId, ball, options).catch((error) => {
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: 'ai_commentary_background_error',
          matchId,
          message: error.message,
          timestamp: new Date().toISOString(),
        })
      );
    });
  });

  return true;
}

export async function getMatchAiCommentary({ matchId, since = 0, limit = 50 }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const matchExists = await Match.exists({ _id: matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const docs = await AiCommentary.find({
    matchId,
    status: 'generated',
    ballSequence: { $gt: since },
  })
    .sort({ ballSequence: 1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const pageDocs = hasMore ? docs.slice(0, limit) : docs;
  const commentaries = pageDocs.map(serializeCommentaryDto);
  const nextSince =
    commentaries.length > 0 ? commentaries[commentaries.length - 1].ballSequence : since;

  return {
    matchId,
    configured: isGeminiConfigured(),
    commentaries,
    pagination: {
      since,
      limit,
      hasMore,
      nextSince,
    },
  };
}

/**
 * Controlled bounded backfill for recent balls missing AI commentary.
 * Strictly capped at DEFAULT_BACKFILL_CAP (5) balls per call to prevent
 * uncontrolled API bursts across large historical matches.
 */
export async function backfillMissingAiCommentary(matchId, options = {}) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  if (!isGeminiConfigured(options.config)) {
    return { backfilledCount: 0, configured: false };
  }

  const cap = Math.min(DEFAULT_BACKFILL_CAP, Math.max(1, Number(options.limit) || 3));
  const recentBalls = await Ball.find({ matchId }).sort({ sequence: -1 }).limit(cap * 2).lean();
  if (recentBalls.length === 0) {
    return { backfilledCount: 0, configured: true };
  }

  const existing = await AiCommentary.find({
    matchId,
    ballId: { $in: recentBalls.map((b) => b._id) },
  })
    .select('ballId status attempts')
    .lean();

  const skipIds = new Set(
    existing
      .filter(
        (item) =>
          item.status === 'generated' ||
          (item.status === 'failed' && (item.attempts || 1) >= MAX_AI_COMMENTARY_ATTEMPTS)
      )
      .map((item) => String(item.ballId))
  );

  const candidates = recentBalls
    .filter((b) => !skipIds.has(String(b._id)))
    .reverse()
    .slice(0, cap);

  let backfilledCount = 0;
  for (const ball of candidates) {
    const res = await generateAndPersistAiCommentary(matchId, ball, options);
    if (res.generated) {
      backfilledCount += 1;
    }
  }

  return { backfilledCount, configured: true };
}
