import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import healthRoutes from './healthRoutes.js';
import leaderboardRoutes from './leaderboardRoutes.js';
import matchRoutes from './matchRoutes.js';
import historicalIplRoutes from './historicalIplRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/matches', matchRoutes);
router.use('/leaderboard', leaderboardRoutes);
router.use('/historical/ipl', historicalIplRoutes);

export default router;
