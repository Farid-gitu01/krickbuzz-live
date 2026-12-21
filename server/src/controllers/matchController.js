import {
  createMatch,
  deleteMatch,
  getMatchById,
  listMatches,
  updateMatch,
} from '../services/matchService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateCreateMatchPayload,
  validateListMatchesQuery,
  validateMatchIdParam,
  validateUpdateMatchPayload,
} from '../validators/matchValidator.js';

export const listMatchesController = asyncHandler(async (req, res) => {
  const query = validateListMatchesQuery(req.query);
  const result = await listMatches(query);
  res.status(200).json(result);
});

export const getMatchController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const result = await getMatchById(matchId);
  res.status(200).json(result);
});

export const createMatchController = asyncHandler(async (req, res) => {
  const payload = validateCreateMatchPayload(req.body);
  const result = await createMatch(payload);
  res.status(201).json(result);
});

export const updateMatchController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const updates = validateUpdateMatchPayload(req.body);
  const result = await updateMatch(matchId, updates);
  res.status(200).json(result);
});

export const deleteMatchController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const result = await deleteMatch(matchId);
  res.status(200).json(result);
});
