// Định tuyến API ngân sách tháng (FR-08, FR-09)
import { Router } from 'express';
import { deleteBudget, listBudgets, upsertBudget } from '../controllers/budgetController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listBudgets);
router.put('/', upsertBudget);
router.delete('/:budgetId', deleteBudget);

export default router;
