// Định tuyến API danh mục (FR-07)
import { Router } from 'express';
import {
  createCategory,
  listCategories,
  updateCategory,
} from '../controllers/categoryController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listCategories);
router.post('/', createCategory);
router.patch('/:categoryId', updateCategory);

export default router;
