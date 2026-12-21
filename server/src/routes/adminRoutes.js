import { Router } from 'express';
import {
  getAdminOverviewController,
  listAdminChatMessagesController,
  listAdminUsersController,
  updateAdminUserStatusController,
} from '../controllers/adminController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import simulatorRoutes from './simulatorRoutes.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/overview', getAdminOverviewController);
router.get('/users', listAdminUsersController);
router.patch('/users/:id/status', updateAdminUserStatusController);
router.get('/chat', listAdminChatMessagesController);
router.use('/matches/:id/simulator', simulatorRoutes);

export default router;
