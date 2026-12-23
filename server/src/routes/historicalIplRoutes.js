import { Router } from 'express';
import {
  getHistoricalCoverageController,
  getMatchupHistoricalStatsController,
  getPlayerHistoricalStatsController,
  getTeamHeadToHeadController,
  getVenueHistoricalStatsController,
} from '../controllers/historicalIplController.js';

const router = Router();

router.get('/coverage', getHistoricalCoverageController);
router.get('/players', getPlayerHistoricalStatsController);
router.get('/matchups', getMatchupHistoricalStatsController);
router.get('/venues', getVenueHistoricalStatsController);
router.get('/teams/head-to-head', getTeamHeadToHeadController);

export default router;
