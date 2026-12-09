// Tiện ích tổng hợp số liệu báo cáo tháng từ database (dùng cho GĐ5 và tái sử dụng cho AI tóm tắt ở GĐ8)
import prisma from '../config/prisma.js';
import { formatDateOnly, getMonthDateRange } from './formatters.js';

// Tính chuỗi tháng trước dạng YYYY-MM
export function getPreviousMonthString(monthString) {
  const [yearStr, monthStr] = monthString.split('-');
  let year = Number(yearStr);
  let month = Number(monthStr) - 1;

  if (month === 0) {
    month = 12;
    year -= 1;
  }

  return `${year}-${String(month).padStart(2, '0')}`;
}

// Tính số ngày trong một tháng YYYY-MM
export function getDaysInMonth(monthString) {
  const [yearStr, monthStr] = monthString.split('-');
  return new Date(Number(yearStr), Number(monthStr), 0).getDate();
}

// Tính % thay đổi so với kỳ trước (trả null nếu kỳ trước = 0 và kỳ này > 0)
function computeChangePercent(currentAmount, previousAmount) {
  if (previousAmount === 0) {
    return currentAmount === 0 ? 0 : null;
  }
  return Math.round(((currentAmount - previousAmount) / previousAmount) * 1000) / 10;
}

// Tổng hợp báo cáo thu chi tháng và so sánh với tháng trước
export async function buildMonthlyReport(userId, month) {
  const previousMonth = getPreviousMonthString(month);
  const { startDate: currentStart, endDateExclusive: currentEnd } = getMonthDateRange(month);
  const { startDate: prevStart } = getMonthDateRange(previousMonth);

  // Truy vấn một lần toàn bộ giao dịch trong 2 tháng liên tiếp của người dùng
  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      occurredOn: {
        gte: prevStart,
        lt: currentEnd,
      },
    },
    include: {
      category: {
        select: {
          categoryId: true,
          name: true,
        },
      },
    },
    orderBy: { occurredOn: 'asc' },
  });

  let totalIncome = 0;
  let totalExpense = 0;
  let transactionCount = 0;
  let previousTotalIncome = 0;
  let previousTotalExpense = 0;

  const daysInMonth = getDaysInMonth(month);
  const dailyMap = new Map();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayPadded = String(day).padStart(2, '0');
    dailyMap.set(day, {
      day,
      label: dayPadded,
      date: `${month}-${dayPadded}`,
      income: 0,
      expense: 0,
    });
  }

  const currentExpenseByCategory = new Map();
  const previousExpenseByCategory = new Map();
  const categoryNameMap = new Map();

  for (const tx of transactions) {
    const amount = Number(tx.amount);
    const txDate = formatDateOnly(tx.occurredOn);
    const txMonth = txDate.slice(0, 7);
    const categoryName = tx.category?.name || 'Khác';
    categoryNameMap.set(tx.categoryId, categoryName);

    if (txMonth === month) {
      transactionCount += 1;
      const dayNumber = Number(txDate.slice(8, 10));
      const dayBucket = dailyMap.get(dayNumber);

      if (tx.type === 'thu') {
        totalIncome += amount;
        if (dayBucket) dayBucket.income += amount;
      } else {
        totalExpense += amount;
        if (dayBucket) dayBucket.expense += amount;
        currentExpenseByCategory.set(
          tx.categoryId,
          (currentExpenseByCategory.get(tx.categoryId) || 0) + amount
        );
      }
    } else if (txMonth === previousMonth) {
      if (tx.type === 'thu') {
        previousTotalIncome += amount;
      } else {
        previousTotalExpense += amount;
        previousExpenseByCategory.set(
          tx.categoryId,
          (previousExpenseByCategory.get(tx.categoryId) || 0) + amount
        );
      }
    }
  }

  // Dữ liệu biểu đồ tròn theo danh mục chi
  const categoryBreakdown = Array.from(currentExpenseByCategory.entries())
    .map(([categoryId, amount]) => ({
      categoryId,
      categoryName: categoryNameMap.get(categoryId) || 'Khác',
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // So sánh chi từng danh mục với tháng trước (FR-11)
  const allExpenseCategoryIds = new Set([
    ...currentExpenseByCategory.keys(),
    ...previousExpenseByCategory.keys(),
  ]);

  const categoryComparison = Array.from(allExpenseCategoryIds)
    .map((categoryId) => {
      const currentAmount = currentExpenseByCategory.get(categoryId) || 0;
      const previousAmount = previousExpenseByCategory.get(categoryId) || 0;
      const difference = currentAmount - previousAmount;
      const changePercent = computeChangePercent(currentAmount, previousAmount);

      let trend = 'unchanged';
      if (previousAmount === 0 && currentAmount > 0) {
        trend = 'new';
      } else if (difference > 0) {
        trend = 'increase';
      } else if (difference < 0) {
        trend = 'decrease';
      }

      return {
        categoryId,
        categoryName: categoryNameMap.get(categoryId) || 'Khác',
        currentAmount,
        previousAmount,
        difference,
        changePercent,
        trend,
      };
    })
    .sort((a, b) => b.currentAmount - a.currentAmount || b.previousAmount - a.previousAmount);

  return {
    month,
    previousMonth,
    summary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      transactionCount,
      previousTotalIncome,
      previousTotalExpense,
      expenseChangePercent: computeChangePercent(totalExpense, previousTotalExpense),
    },
    categoryBreakdown,
    dailyBreakdown: Array.from(dailyMap.values()),
    categoryComparison,
  };
}
