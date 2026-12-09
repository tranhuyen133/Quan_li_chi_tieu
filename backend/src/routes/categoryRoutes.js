// Định tuyến API danh mục
import { Router } from 'express';
import { listCategories } from '../controllers/categoryController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);
router.get('/', listCategories);

export default router;
