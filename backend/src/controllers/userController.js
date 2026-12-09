// Bộ điều khiển hồ sơ người dùng, áp dụng kiểm tra quyền sở hữu dữ liệu (FR-03)
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { ensureOwnership } from '../middlewares/authMiddleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { getFirstZodErrorMessage, isValidUuid } from '../utils/validators.js';

const updateProfileSchema = z.object({
  fullName: z
    .string({ required_error: 'Vui lòng nhập họ và tên' })
    .trim()
    .min(1, 'Họ và tên không được để trống')
    .max(255, 'Họ và tên tối đa 255 ký tự'),
});

// GET /api/users/:userId — Chỉ cho phép xem dữ liệu của chính mình
export const getUserById = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (!isValidUuid(userId)) {
    throw new AppError(400, 'Mã người dùng không hợp lệ');
  }

  ensureOwnership(userId, req.user.userId);

  const user = await prisma.user.findUnique({
    where: { userId },
    select: {
      userId: true,
      email: true,
      fullName: true,
      currency: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, 'Không tìm thấy người dùng');
  }

  res.status(200).json({ user });
});

// PATCH /api/users/:userId — Chỉ cho phép cập nhật hồ sơ của chính mình
export const updateUserProfile = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (!isValidUuid(userId)) {
    throw new AppError(400, 'Mã người dùng không hợp lệ');
  }

  ensureOwnership(userId, req.user.userId);

  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const updatedUser = await prisma.user.update({
    where: { userId },
    data: { fullName: parsed.data.fullName },
    select: {
      userId: true,
      email: true,
      fullName: true,
      currency: true,
      createdAt: true,
    },
  });

  res.status(200).json({ user: updatedUser });
});
