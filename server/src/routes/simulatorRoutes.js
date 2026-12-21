import { Router } from 'express';
import {
  getSimulatorStatusController,
  pauseSimulatorController,
  resumeSimulatorController,
  startSimulatorController,
  stopSimulatorController,
} from '../controllers/simulatorController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.use(authenticate, authorize('admin'));

router.get('/status', getSimulatorStatusController);
router.post('/start', startSimulatorController);
router.post('/pause', pauseSimulatorController);
router.post('/resume', resumeSimulatorController);
router.post('/stop', stopSimulatorController);

export default router;
