import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getMatchAiCommentaryController } from '../controllers/aiCommentaryController.js';
import { askMatchController } from '../controllers/askController.js';
import { getMatchBallsController } from '../controllers/ballController.js';
import { getMatchLeaderboardController } from '../controllers/leaderboardController.js';
import { getMatchScoreController } from '../controllers/scoreController.js';
import {
  createMatchController,
  deleteMatchController,
  getMatchController,
  listMatchesController,
  updateMatchController,
} from '../controllers/matchController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import chatRoutes from './chatRoutes.js';
import predictionRoutes from './predictionRoutes.js';
import simulatorRoutes from './simulatorRoutes.js';
import { simulateDeliveryController } from '../controllers/simulatorController.js';
import {
  getPulseIqController,
  getPulseIqExplanationController,
  getPulseIqRecentPhasesController,
  getPulseIqTurningPointsController,
  refreshPulseIqExplanationController,
} from '../controllers/pulseIqController.js';

const router = Router();

const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Too many Ask the Match requests. Please wait a minute before asking again.',
  },
});

router.get('/', listMatchesController);
router.get('/:id', getMatchController);
router.get('/:id/balls', getMatchBallsController);
router.get('/:id/ai-commentary', getMatchAiCommentaryController);
router.get('/:id/score', getMatchScoreController);
router.get('/:id/leaderboard', getMatchLeaderboardController);
router.get('/:id/pulseiq', getPulseIqController);
router.get('/:id/pulseiq/turning-points', getPulseIqTurningPointsController);
router.get('/:id/pulseiq/phases', getPulseIqRecentPhasesController);
router.get('/:id/pulseiq/explanation', getPulseIqExplanationController);

router.post('/', authenticate, authorize('admin'), createMatchController);
router.patch('/:id', authenticate, authorize('admin'), updateMatchController);
router.delete('/:id', authenticate, authorize('admin'), deleteMatchController);
router.post('/:id/simulate', authenticate, authorize('admin'), simulateDeliveryController);
router.post('/:id/pulseiq/explanation/refresh', authenticate, refreshPulseIqExplanationController);

router.post('/:id/ask', askLimiter, askMatchController);
router.use('/:id/chat', chatRoutes);
router.use('/:id/predictions', predictionRoutes);
router.use('/:id/simulator', simulatorRoutes);

export default router;
