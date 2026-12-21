import { Router } from 'express';
import {
  getPredictionHistoryController,
  getPredictionsController,
  submitPredictionController,
} from '../controllers/predictionController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.use(authenticate, authorize('fan'));

router.get('/', getPredictionsController);
router.post('/', submitPredictionController);
router.get('/history', getPredictionHistoryController);

export default router;
