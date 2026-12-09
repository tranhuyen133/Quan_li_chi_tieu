// Bộ điều khiển ngân sách tháng và tính toán cảnh báo 80% / 100% (FR-03, FR-08, FR-09)
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { ensureOwnership } from '../middlewares/authMiddleware.js';
import { evaluateBudgetStatus } from '../utils/budgetHelper.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { getCurrentMonthString, getMonthDateRange } from '../utils/formatters.js';
import { getFirstZodErrorMessage, isValidUuid } from '../utils/validators.js';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const upsertBudgetSchema = z.object({
  categoryId: z
    .string({ required_error: 'Vui lòng chọn danh mục chi' })
    .uuid('Mã danh mục không hợp lệ'),
  month: z
    .string({ required_error: 'Vui lòng chọn tháng' })
    .regex(MONTH_REGEX, 'Tháng phải có định dạng YYYY-MM'),
  limitAmount: z.coerce
    .number({ invalid_type_error: 'Hạn mức ngân sách phải là số nguyên dương' })
    .int('Hạn mức ngân sách phải là số nguyên (đơn vị đồng)')
    .positive('Hạn mức ngân sách phải lớn hơn 0')
    .max(9000000000000, 'Hạn mức ngân sách vượt quá giới hạn cho phép'),
});

// GET /api/budgets?month=YYYY-MM
export const listBudgets = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonthString();

  if (!MONTH_REGEX.test(month)) {
    throw new AppError(400, 'Tháng phải có định dạng YYYY-MM');
  }

  const { startDate, endDateExclusive } = getMonthDateRange(month);

  const [budgets, expenseGroups] = await Promise.all([
    prisma.budget.findMany({
      where: {
        userId: req.user.userId,
        month,
      },
      include: {
        category: {
          select: {
            categoryId: true,
            name: true,
            type: true,
            isHidden: true,
          },
        },
      },
      orderBy: {
        category: { name: 'asc' },
      },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId: req.user.userId,
        type: 'chi',
        occurredOn: {
          gte: startDate,
          lt: endDateExclusive,
        },
      },
      _sum: {
        amount: true,
      },
    }),
  ]);

  const spentByCategory = new Map(
    expenseGroups.map((group) => [group.categoryId, Number(group._sum.amount || 0n)])
  );

  let totalBudget = 0;
  let totalSpent = 0;
  const alerts = [];

  const serializedBudgets = budgets.map((budget) => {
    const spentAmount = spentByCategory.get(budget.categoryId) || 0;
    const limitAmount = Number(budget.limitAmount);
    totalBudget += limitAmount;
    totalSpent += spentAmount;

    const status = evaluateBudgetStatus({
      categoryId: budget.categoryId,
      categoryName: budget.category?.name || 'Danh mục',
      month: budget.month,
      spentAmount,
      limitAmount,
    });

    if (status.alertLevel !== 'normal') {
      alerts.push(status);
    }

    return {
      budgetId: budget.budgetId,
      userId: budget.userId,
      categoryId: budget.categoryId,
      month: budget.month,
      limitAmount,
      spentAmount: status.spentAmount,
      remainingAmount: status.remainingAmount,
      percentage: status.percentage,
      alertLevel: status.alertLevel,
      alertMessage: status.alertMessage,
      category: budget.category,
    };
  });

  res.status(200).json({
    month,
    budgets: serializedBudgets,
    alerts,
    summary: {
      totalBudget,
      totalSpent,
    },
  });
});

// PUT /api/budgets — Tạo mới hoặc cập nhật ngân sách theo ràng buộc unique (userId, categoryId, month)
export const upsertBudget = asyncHandler(async (req, res) => {
  const parsed = upsertBudgetSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, getFirstZodErrorMessage(parsed.error));
  }

  const { categoryId, month, limitAmount } = parsed.data;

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
    throw new AppError(404, 'Không tìm thấy danh mục');
  }

  if (category.userId !== null && category.userId !== req.user.userId) {
    throw new AppError(403, 'Bạn không có quyền đặt ngân sách cho danh mục của người dùng khác');
  }

  if (category.type !== 'chi') {
    throw new AppError(400, 'Chỉ có thể đặt ngân sách cho danh mục chi tiêu');
  }

  const budget = await prisma.budget.upsert({
    where: {
      userId_categoryId_month: {
        userId: req.user.userId,
        categoryId,
        month,
      },
    },
    update: {
      limitAmount: BigInt(limitAmount),
    },
    create: {
      userId: req.user.userId,
      categoryId,
      month,
      limitAmount: BigInt(limitAmount),
    },
    include: {
      category: {
        select: {
          categoryId: true,
          name: true,
          type: true,
          isHidden: true,
        },
      },
    },
  });

  const { startDate, endDateExclusive } = getMonthDateRange(month);
  const aggregate = await prisma.transaction.aggregate({
    where: {
      userId: req.user.userId,
      categoryId,
      type: 'chi',
      occurredOn: {
        gte: startDate,
        lt: endDateExclusive,
      },
    },
    _sum: { amount: true },
  });

  const status = evaluateBudgetStatus({
    categoryId,
    categoryName: category.name,
    month,
    spentAmount: aggregate._sum.amount || 0n,
    limitAmount: budget.limitAmount,
  });

  res.status(200).json({
    budget: {
      budgetId: budget.budgetId,
      userId: budget.userId,
      categoryId: budget.categoryId,
      month: budget.month,
      limitAmount: Number(budget.limitAmount),
      spentAmount: status.spentAmount,
      remainingAmount: status.remainingAmount,
      percentage: status.percentage,
      alertLevel: status.alertLevel,
      alertMessage: status.alertMessage,
      category: budget.category,
    },
  });
});

// DELETE /api/budgets/:budgetId
export const deleteBudget = asyncHandler(async (req, res) => {
  const { budgetId } = req.params;

  if (!isValidUuid(budgetId)) {
    throw new AppError(400, 'Mã ngân sách không hợp lệ');
  }

  const existing = await prisma.budget.findUnique({
    where: { budgetId },
    select: { budgetId: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy ngân sách');
  }

  ensureOwnership(existing.userId, req.user.userId);

  await prisma.budget.delete({
    where: { budgetId },
  });

  res.status(200).json({
    message: 'Đã xóa ngân sách thành công',
  });
});
