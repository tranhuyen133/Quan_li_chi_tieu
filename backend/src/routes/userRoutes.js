// Định tuyến các API thao tác hồ sơ người dùng (yêu cầu JWT và đúng chủ sở hữu)
import { Router } from 'express';
import { getUserById, updateUserProfile } from '../controllers/userController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/:userId', getUserById);
router.patch('/:userId', updateUserProfile);

export default router;
