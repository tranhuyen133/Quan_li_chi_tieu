// Bộ điều khiển xác thực tài khoản: đăng ký, đăng nhập, đăng xuất và lấy thông tin phiên (FR-01, FR-02)
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import prisma from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { getFirstZodErrorMessage } from '../utils/validators.js';

const SALT_ROUNDS = 10;

const registerSchema = z.object({
  email: z
    .string({ required_error: 'Vui lòng nhập email' })
    .trim()
    .email('Email không đúng định dạng')
    .max(255, 'Email tối đa 255 ký tự')
    .transform((value) => value.toLowerCase()),
  password: z
    .string({ required_error: 'Vui lòng nhập mật khẩu' })
    .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
    .max(100, 'Mật khẩu tối đa 100 ký tự'),
  fullName: z
    .string({ required_error: 'Vui lòng nhập họ và tên' })
    .trim()
    .min(1, 'Họ và tên không được để trống')
    .max(255, 'Họ và tên tối đa 255 ký tự'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Vui lòng nhập email' })
    .trim()
    .email('Email không đúng định dạng')
    .transform((value) => value.toLowerCase()),
  password: z
    .string({ required_error: 'Vui lòng nhập mật khẩu' })
    .min(1, 'Vui lòng nhập mật khẩu'),
});

// Tạo JWT hết hạn sau 7 ngày theo FR-02
function signAccessToken(userId) {
  return jwt.sign({ userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

// POST /api/auth/register
export const register = asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { email, password, fullName } = parsed.data;

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { userId: true },
  });

  if (existingUser) {
    throw new AppError(409, 'Email này đã được sử dụng');
  }

  // Băm mật khẩu bằng bcrypt trước khi lưu (NFR-03)
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const createdUser = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName,
      currency: 'VND',
    },
    select: {
      userId: true,
      email: true,
      fullName: true,
      currency: true,
      createdAt: true,
    },
  });

  const token = signAccessToken(createdUser.userId);

  res.status(201).json({
    token,
    user: createdUser,
  });
});

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      userId: true,
      email: true,
      passwordHash: true,
      fullName: true,
      currency: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, 'Email hoặc mật khẩu không đúng');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Email hoặc mật khẩu không đúng');
  }

  const token = signAccessToken(user.userId);

  res.status(200).json({
    token,
    user: {
      userId: user.userId,
      email: user.email,
      fullName: user.fullName,
      currency: user.currency,
      createdAt: user.createdAt,
    },
  });
});

// POST /api/auth/logout
export const logout = asyncHandler(async (_req, res) => {
  res.status(200).json({
    message: 'Đăng xuất thành công',
  });
});

// GET /api/auth/me
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    user: req.user,
  });
});
