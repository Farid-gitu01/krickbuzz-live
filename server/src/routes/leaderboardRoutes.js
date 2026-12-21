import { Router } from 'express';
import { getMyLeaderboardController } from '../controllers/leaderboardController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/me', authenticate, authorize('fan'), getMyLeaderboardController);

export default router;
