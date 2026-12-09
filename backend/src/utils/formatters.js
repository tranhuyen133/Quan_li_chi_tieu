// Các hàm xử lý ngày tháng (theo múi giờ Việt Nam) và chuyển đổi BigInt sang Number an toàn cho JSON

const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

// Lấy chuỗi ngày hiện tại dạng YYYY-MM-DD theo giờ Việt Nam
export function getTodayDateString() {
  return new Date().toLocaleDateString('en-CA', { timeZone: VIETNAM_TIMEZONE });
}

// Lấy chuỗi tháng hiện tại dạng YYYY-MM theo giờ Việt Nam
export function getCurrentMonthString() {
  return getTodayDateString().slice(0, 7);
}

// Chuyển chuỗi YYYY-MM-DD thành Date UTC midnight để lưu đúng vào cột PostgreSQL DATE
export function parseDateOnlyToUtc(dateString) {
  return new Date(`${dateString}T00:00:00.000Z`);
}

// Định dạng Date từ PostgreSQL thành chuỗi YYYY-MM-DD
export function formatDateOnly(dateValue) {
  if (!dateValue) return null;
  return new Date(dateValue).toISOString().slice(0, 10);
}

// Tính khoảng [startDate, endDateExclusive) cho một tháng YYYY-MM
export function getMonthDateRange(monthString) {
  const [yearStr, monthStr] = monthString.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDateExclusive = new Date(Date.UTC(year, month, 1));
  return { startDate, endDateExclusive };
}

// Chuẩn hóa bản ghi giao dịch từ Prisma (chuyển BigInt -> Number, Date -> YYYY-MM-DD)
export function serializeTransaction(transaction) {
  if (!transaction) return null;
  return {
    transactionId: transaction.transactionId,
    userId: transaction.userId,
    categoryId: transaction.categoryId,
    receiptId: transaction.receiptId,
    amount: Number(transaction.amount),
    type: transaction.type,
    occurredOn: formatDateOnly(transaction.occurredOn),
    note: transaction.note || '',
    source: transaction.source,
    category: transaction.category
      ? {
          categoryId: transaction.category.categoryId,
          userId: transaction.category.userId,
          name: transaction.category.name,
          type: transaction.category.type,
          isHidden: transaction.category.isHidden,
        }
      : undefined,
  };
}
