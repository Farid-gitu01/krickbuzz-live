import { Router } from 'express';
import {
  getMatchChatController,
  postMatchChatController,
} from '../controllers/chatController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.get('/', getMatchChatController);
router.post('/', authenticate, authorize('fan'), postMatchChatController);

export default router;
