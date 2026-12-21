import { getBallsAfterSequence } from '../services/ballService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateGetBallsQuery } from '../validators/ballValidator.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getMatchBallsController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const query = validateGetBallsQuery(req.query);
  const result = await getBallsAfterSequence({
    matchId,
    since: query.since,
    limit: query.limit,
    innings: query.innings,
  });
  res.status(200).json(result);
});
