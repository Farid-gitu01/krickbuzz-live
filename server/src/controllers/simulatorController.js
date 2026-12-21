import { getEnv } from '../config/env.js';
import {
  getSimulatorStatus,
  pauseSimulator,
  resumeSimulator,
  startSimulator,
  stopSimulator,
} from '../simulator/matchSimulator.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getSimulatorStatusController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const status = await getSimulatorStatus(matchId);
  res.status(200).json(status);
});

export const startSimulatorController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { simulatorIntervalMs } = getEnv();
  const intervalMs = req.body?.intervalMs ?? simulatorIntervalMs;
  const result = await startSimulator(matchId, { intervalMs });
  res.status(200).json(result);
});

export const pauseSimulatorController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const result = await pauseSimulator(matchId);
  res.status(200).json(result);
});

export const resumeSimulatorController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const intervalMs = req.body?.intervalMs;
  const result = await resumeSimulator(matchId, intervalMs !== undefined ? { intervalMs } : {});
  res.status(200).json(result);
});

export const stopSimulatorController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const result = await stopSimulator(matchId);
  res.status(200).json(result);
});
