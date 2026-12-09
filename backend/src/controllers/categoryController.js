// Bộ điều khiển danh mục: xem danh mục mặc định + riêng, thêm, đổi tên và ẩn danh mục riêng (FR-03, FR-07)
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { getFirstZodErrorMessage, isValidUuid } from '../utils/validators.js';

const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'Vui lòng nhập tên danh mục' })
    .trim()
    .min(1, 'Tên danh mục không được để trống')
    .max(100, 'Tên danh mục tối đa 100 ký tự'),
  type: z.enum(['thu', 'chi'], {
    errorMap: () => ({ message: 'Loại danh mục phải là "thu" hoặc "chi"' }),
  }),
});

const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Tên danh mục không được để trống')
      .max(100, 'Tên danh mục tối đa 100 ký tự')
      .optional(),
    isHidden: z.boolean({ invalid_type_error: 'Trạng thái ẩn phải là boolean' }).optional(),
  })
  .refine((data) => data.name !== undefined || data.isHidden !== undefined, {
    message: 'Vui lòng cung cấp tên mới hoặc trạng thái ẩn cần cập nhật',
  });

// Kiểm tra trùng tên danh mục trong phạm vi mặc định + của người dùng
async function ensureUniqueCategoryName({ userId, type, name, excludeCategoryId = null }) {
  const existing = await prisma.category.findFirst({
    where: {
      type,
      name: {
        equals: name,
        mode: 'insensitive',
      },
      OR: [{ userId: null }, { userId }],
      ...(excludeCategoryId ? { categoryId: { not: excludeCategoryId } } : {}),
    },
    select: { categoryId: true },
  });

  if (existing) {
    throw new AppError(409, 'Tên danh mục này đã tồn tại trong cùng loại thu/chi');
  }
}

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

// POST /api/categories — Tạo danh mục riêng cho người dùng hiện tại
export const createCategory = asyncHandler(async (req, res) => {
  const parsed = createCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { name, type } = parsed.data;

  await ensureUniqueCategoryName({
    userId: req.user.userId,
    type,
    name,
  });

  const created = await prisma.category.create({
    data: {
      userId: req.user.userId,
      name,
      type,
      isHidden: false,
    },
    select: {
      categoryId: true,
      userId: true,
      name: true,
      type: true,
      isHidden: true,
    },
  });

  res.status(201).json({ category: created });
});

// PATCH /api/categories/:categoryId — Đổi tên hoặc ẩn/hiện danh mục riêng của người dùng
export const updateCategory = asyncHandler(async (req, res) => {
  const { categoryId } = req.params;

  if (!isValidUuid(categoryId)) {
    throw new AppError(400, 'Mã danh mục không hợp lệ');
  }

  const existing = await prisma.category.findUnique({
    where: { categoryId },
    select: {
      categoryId: true,
      userId: true,
      name: true,
      type: true,
      isHidden: true,
    },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy danh mục');
  }

  // Không cho sửa danh mục mặc định (userId = null) hoặc danh mục của người khác
  if (existing.userId === null) {
    throw new AppError(403, 'Không thể chỉnh sửa hoặc ẩn danh mục mặc định của hệ thống');
  }

  if (existing.userId !== req.user.userId) {
    throw new AppError(403, 'Bạn không có quyền chỉnh sửa danh mục của người dùng khác');
  }

  const parsed = updateCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { name, isHidden } = parsed.data;

  if (name !== undefined && name.toLowerCase() !== existing.name.toLowerCase()) {
    await ensureUniqueCategoryName({
      userId: req.user.userId,
      type: existing.type,
      name,
      excludeCategoryId: categoryId,
    });
  }

  const updated = await prisma.category.update({
    where: { categoryId },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(isHidden !== undefined ? { isHidden } : {}),
    },
    select: {
      categoryId: true,
      userId: true,
      name: true,
      type: true,
      isHidden: true,
    },
  });

  res.status(200).json({ category: updated });
});
