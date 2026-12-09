// Middleware xác thực JWT và kiểm tra quyền sở hữu dữ liệu (FR-02, FR-03)
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import prisma from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';

// Xác thực token JWT trong header Authorization: Bearer <token>
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'Vui lòng đăng nhập để tiếp tục');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError(401, 'Vui lòng đăng nhập để tiếp tục');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    }
    throw new AppError(401, 'Token xác thực không hợp lệ');
  }

  if (!decoded?.userId) {
    throw new AppError(401, 'Token xác thực không hợp lệ');
  }

  const user = await prisma.user.findUnique({
    where: { userId: decoded.userId },
    select: {
      userId: true,
      email: true,
      fullName: true,
      currency: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, 'Tài khoản không tồn tại hoặc đã bị xóa');
  }

  req.user = user;
  next();
});

// Kiểm tra bản ghi thuộc về chính người dùng đang đăng nhập (FR-03)
export function ensureOwnership(resourceUserId, currentUserId) {
  if (!resourceUserId || resourceUserId !== currentUserId) {
    throw new AppError(403, 'Bạn không có quyền truy cập dữ liệu của người dùng khác');
  }
}
