// Định tuyến API báo cáo tháng (FR-10, FR-11)
import { Router } from 'express';
import { getMonthlyReport } from '../controllers/reportController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);
router.get('/monthly', getMonthlyReport);

export default router;
