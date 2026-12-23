import {
  buildPulseIqSnapshot,
  getPulseIqRecentPhases,
  getPulseIqTurningPoints,
  getOrGeneratePulseIqExplanation,
} from '../services/pulseIqService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getPulseIqController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  res.status(200).json(await buildPulseIqSnapshot(matchId));
});

export const getPulseIqTurningPointsController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  res.status(200).json(await getPulseIqTurningPoints(matchId));
});

export const getPulseIqRecentPhasesController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  res.status(200).json(await getPulseIqRecentPhases(matchId));
});

export const getPulseIqExplanationController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  res.status(200).json(await getOrGeneratePulseIqExplanation(matchId));
});

export const refreshPulseIqExplanationController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  res.status(200).json(await getOrGeneratePulseIqExplanation(matchId, { refresh: true }));
});
