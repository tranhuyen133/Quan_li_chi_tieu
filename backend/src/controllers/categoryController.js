// Bộ điều khiển lấy danh mục phục vụ chọn/lọc giao dịch (sẽ mở rộng CRUD ở GĐ4)
import prisma from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';

// GET /api/categories
export const listCategories = asyncHandler(async (req, res) => {
  const { type, includeHidden } = req.query;

  if (type && type !== 'thu' && type !== 'chi') {
    throw new AppError(400, 'Loại danh mục phải là "thu" hoặc "chi"');
  }

  const showHidden = includeHidden === 'true';

  const categories = await prisma.category.findMany({
    where: {
      OR: [{ userId: null }, { userId: req.user.userId }],
      ...(type ? { type } : {}),
      ...(!showHidden ? { isHidden: false } : {}),
    },
    orderBy: [{ type: 'asc' }, { userId: 'asc' }, { name: 'asc' }],
    select: {
      categoryId: true,
      userId: true,
      name: true,
      type: true,
      isHidden: true,
    },
  });

  res.status(200).json({ categories });
});
