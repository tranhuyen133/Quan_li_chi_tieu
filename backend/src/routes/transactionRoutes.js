// Định tuyến các API giao dịch thu chi (FR-03 → FR-06)
import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  listTransactions,
  updateTransaction,
} from '../controllers/transactionController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listTransactions);
router.get('/:transactionId', getTransactionById);
router.post('/', createTransaction);
router.put('/:transactionId', updateTransaction);
router.delete('/:transactionId', deleteTransaction);

export default router;
