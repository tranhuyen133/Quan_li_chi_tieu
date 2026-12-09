// Bộ điều khiển báo cáo tháng: tổng thu/chi/chênh lệch, biểu đồ và so sánh tháng trước (FR-10, FR-11)
import { AppError, asyncHandler } from '../utils/errors.js';
import { getCurrentMonthString } from '../utils/formatters.js';
import { buildMonthlyReport } from '../utils/reportHelper.js';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

// GET /api/reports/monthly?month=YYYY-MM
export const getMonthlyReport = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonthString();

  if (!MONTH_REGEX.test(month)) {
    throw new AppError(400, 'Tháng báo cáo phải có định dạng YYYY-MM');
  }

  const report = await buildMonthlyReport(req.user.userId, month);
  res.status(200).json(report);
});
