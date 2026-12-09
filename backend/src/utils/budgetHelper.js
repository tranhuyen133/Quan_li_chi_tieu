// Tiện ích tính toán tiến độ ngân sách và phát sinh cảnh báo 80% / 100% (FR-09)
import prisma from '../config/prisma.js';
import { getMonthDateRange } from './formatters.js';

export function formatVndText(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;
}

// Đánh giá mức cảnh báo ngân sách dựa trên số đã chi và hạn mức
export function evaluateBudgetStatus({ categoryId, categoryName, month, spentAmount, limitAmount }) {
  const spent = Number(spentAmount || 0);
  const limit = Number(limitAmount || 0);
  const percentage = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;
  const remainingAmount = limit - spent;

  let alertLevel = 'normal';
  let alertMessage = null;

  if (limit > 0 && spent >= limit) {
    alertLevel = 'exceeded_100';
    alertMessage = `Vượt ngưỡng 100%: Chi tiêu danh mục "${categoryName}" tháng ${month} đã đạt ${percentage}% (${formatVndText(spent)} / ${formatVndText(limit)}).`;
  } else if (limit > 0 && spent * 100 >= limit * 80) {
    alertLevel = 'warning_80';
    alertMessage = `Cảnh báo 80%: Chi tiêu danh mục "${categoryName}" tháng ${month} đã đạt ${percentage}% (${formatVndText(spent)} / ${formatVndText(limit)}).`;
  }

  return {
    categoryId,
    categoryName,
    month,
    spentAmount: spent,
    limitAmount: limit,
    remainingAmount,
    percentage,
    alertLevel,
    alertMessage,
  };
}

// Kiểm tra ngân sách của một danh mục trong tháng sau khi thêm/sửa giao dịch chi
export async function checkCategoryBudgetAlert({ userId, categoryId, month }) {
  const budget = await prisma.budget.findUnique({
    where: {
      userId_categoryId_month: {
        userId,
        categoryId,
        month,
      },
    },
    include: {
      category: {
        select: { name: true },
      },
    },
  });

  if (!budget) {
    return null;
  }

  const { startDate, endDateExclusive } = getMonthDateRange(month);
  const aggregate = await prisma.transaction.aggregate({
    where: {
      userId,
      categoryId,
      type: 'chi',
      occurredOn: {
        gte: startDate,
        lt: endDateExclusive,
      },
    },
    _sum: {
      amount: true,
    },
  });

  const status = evaluateBudgetStatus({
    categoryId,
    categoryName: budget.category?.name || 'Danh mục',
    month,
    spentAmount: aggregate._sum.amount || 0n,
    limitAmount: budget.limitAmount,
  });

  if (status.alertLevel === 'normal') {
    return null;
  }

  return status;
}
