// Bộ điều khiển CRUD giao dịch, lọc và tìm kiếm (FR-03 → FR-06)
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { ensureOwnership } from '../middlewares/authMiddleware.js';
import { checkCategoryBudgetAlert } from '../utils/budgetHelper.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  getMonthDateRange,
  getTodayDateString,
  parseDateOnlyToUtc,
  serializeTransaction,
} from '../utils/formatters.js';
import { getFirstZodErrorMessage, isValidUuid } from '../utils/validators.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const transactionPayloadSchema = z.object({
  type: z.enum(['thu', 'chi'], {
    errorMap: () => ({ message: 'Loại giao dịch phải là "thu" hoặc "chi"' }),
  }),
  amount: z.coerce
    .number({ invalid_type_error: 'Số tiền phải là số nguyên dương' })
    .int('Số tiền phải là số nguyên (đơn vị đồng)')
    .positive('Số tiền phải lớn hơn 0')
    .max(9000000000000, 'Số tiền vượt quá giới hạn cho phép'),
  occurredOn: z
    .string({ required_error: 'Vui lòng chọn ngày giao dịch' })
    .regex(DATE_REGEX, 'Ngày giao dịch phải có định dạng YYYY-MM-DD')
    .refine((value) => {
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    }, 'Ngày giao dịch không tồn tại')
    .refine((value) => value <= getTodayDateString(), 'Ngày giao dịch không được lớn hơn ngày hiện tại'),
  categoryId: z
    .string({ required_error: 'Vui lòng chọn danh mục' })
    .uuid('Mã danh mục không hợp lệ'),
  note: z
    .string()
    .trim()
    .max(255, 'Ghi chú tối đa 255 ký tự')
    .optional()
    .nullable()
    .transform((value) => (value && value.length > 0 ? value : null)),
  source: z
    .enum(['manual', 'ai_text', 'receipt'])
    .optional()
    .default('manual'),
  receiptId: z
    .string()
    .uuid('Mã hóa đơn không hợp lệ')
    .optional()
    .nullable(),
});

// Kiểm tra danh mục có tồn tại, thuộc quyền dùng và cùng loại thu/chi với giao dịch (Mục 4.3 SRS)
async function validateCategoryForTransaction(categoryId, userId, transactionType) {
  const category = await prisma.category.findUnique({
    where: { categoryId },
    select: {
      categoryId: true,
      userId: true,
      name: true,
      type: true,
      isHidden: true,
    },
  });

  if (!category) {
    throw new AppError(404, 'Không tìm thấy danh mục đã chọn');
  }

  // Chỉ được dùng danh mục mặc định (userId = null) hoặc danh mục của chính mình
  if (category.userId !== null && category.userId !== userId) {
    throw new AppError(403, 'Bạn không có quyền sử dụng danh mục của người dùng khác');
  }

  if (category.type !== transactionType) {
    throw new AppError(400, 'Danh mục không khớp với loại giao dịch thu/chi');
  }

  return category;
}

// GET /api/transactions?month=YYYY-MM&categoryId=...&type=thu|chi&search=...
export const listTransactions = asyncHandler(async (req, res) => {
  const { month, categoryId, type, search } = req.query;

  const where = {
    userId: req.user.userId,
  };

  if (month) {
    if (!MONTH_REGEX.test(month)) {
      throw new AppError(400, 'Tháng lọc phải có định dạng YYYY-MM');
    }
    const { startDate, endDateExclusive } = getMonthDateRange(month);
    where.occurredOn = {
      gte: startDate,
      lt: endDateExclusive,
    };
  }

  if (categoryId) {
    if (!isValidUuid(categoryId)) {
      throw new AppError(400, 'Mã danh mục lọc không hợp lệ');
    }
    where.categoryId = categoryId;
  }

  if (type) {
    if (type !== 'thu' && type !== 'chi') {
      throw new AppError(400, 'Loại giao dịch lọc phải là "thu" hoặc "chi"');
    }
    where.type = type;
  }

  if (search && search.trim().length > 0) {
    where.note = {
      contains: search.trim(),
      mode: 'insensitive',
    };
  }

  const transactions = await prisma.transaction.findMany({
    where,
    include: {
      category: {
        select: {
          categoryId: true,
          userId: true,
          name: true,
          type: true,
          isHidden: true,
        },
      },
    },
    orderBy: [{ occurredOn: 'desc' }, { transactionId: 'desc' }],
  });

  let totalIncome = 0;
  let totalExpense = 0;
  const serialized = transactions.map((item) => {
    const formatted = serializeTransaction(item);
    if (formatted.type === 'thu') {
      totalIncome += formatted.amount;
    } else {
      totalExpense += formatted.amount;
    }
    return formatted;
  });

  res.status(200).json({
    transactions: serialized,
    summary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      count: serialized.length,
    },
  });
});

// GET /api/transactions/:transactionId
export const getTransactionById = asyncHandler(async (req, res) => {
  const { transactionId } = req.params;

  if (!isValidUuid(transactionId)) {
    throw new AppError(400, 'Mã giao dịch không hợp lệ');
  }

  const transaction = await prisma.transaction.findUnique({
    where: { transactionId },
    include: {
      category: {
        select: {
          categoryId: true,
          userId: true,
          name: true,
          type: true,
          isHidden: true,
        },
      },
    },
  });

  if (!transaction) {
    throw new AppError(404, 'Không tìm thấy giao dịch');
  }

  ensureOwnership(transaction.userId, req.user.userId);

  res.status(200).json({
    transaction: serializeTransaction(transaction),
  });
});

// POST /api/transactions
export const createTransaction = asyncHandler(async (req, res) => {
  const parsed = transactionPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { type, amount, occurredOn, categoryId, note, source, receiptId } = parsed.data;

  await validateCategoryForTransaction(categoryId, req.user.userId, type);

  if (receiptId) {
    const receipt = await prisma.receipt.findUnique({
      where: { receiptId },
      select: { receiptId: true, userId: true },
    });
    if (!receipt) {
      throw new AppError(404, 'Không tìm thấy hóa đơn liên kết');
    }
    ensureOwnership(receipt.userId, req.user.userId);
  }

  const created = await prisma.transaction.create({
    data: {
      userId: req.user.userId,
      categoryId,
      receiptId: receiptId || null,
      amount: BigInt(amount),
      type,
      occurredOn: parseDateOnlyToUtc(occurredOn),
      note,
      source,
    },
    include: {
      category: {
        select: {
          categoryId: true,
          userId: true,
          name: true,
          type: true,
          isHidden: true,
        },
      },
    },
  });

  res.status(201).json({
    transaction: serializeTransaction(created),
    budgetAlert:
      type === 'chi'
        ? await checkCategoryBudgetAlert({
            userId: req.user.userId,
            categoryId,
            month: occurredOn.slice(0, 7),
          })
        : null,
  });
});

// PUT /api/transactions/:transactionId
export const updateTransaction = asyncHandler(async (req, res) => {
  const { transactionId } = req.params;

  if (!isValidUuid(transactionId)) {
    throw new AppError(400, 'Mã giao dịch không hợp lệ');
  }

  const existing = await prisma.transaction.findUnique({
    where: { transactionId },
    select: { transactionId: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy giao dịch');
  }

  ensureOwnership(existing.userId, req.user.userId);

  const parsed = transactionPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { type, amount, occurredOn, categoryId, note } = parsed.data;

  await validateCategoryForTransaction(categoryId, req.user.userId, type);

  const updated = await prisma.transaction.update({
    where: { transactionId },
    data: {
      categoryId,
      amount: BigInt(amount),
      type,
      occurredOn: parseDateOnlyToUtc(occurredOn),
      note,
    },
    include: {
      category: {
        select: {
          categoryId: true,
          userId: true,
          name: true,
          type: true,
          isHidden: true,
        },
      },
    },
  });

  res.status(200).json({
    transaction: serializeTransaction(updated),
    budgetAlert:
      type === 'chi'
        ? await checkCategoryBudgetAlert({
            userId: req.user.userId,
            categoryId,
            month: occurredOn.slice(0, 7),
          })
        : null,
  });
});

// DELETE /api/transactions/:transactionId
export const deleteTransaction = asyncHandler(async (req, res) => {
  const { transactionId } = req.params;

  if (!isValidUuid(transactionId)) {
    throw new AppError(400, 'Mã giao dịch không hợp lệ');
  }

  const existing = await prisma.transaction.findUnique({
    where: { transactionId },
    select: { transactionId: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy giao dịch');
  }

  ensureOwnership(existing.userId, req.user.userId);

  await prisma.transaction.delete({
    where: { transactionId },
  });

  res.status(200).json({
    message: 'Đã xóa giao dịch thành công',
  });
});
