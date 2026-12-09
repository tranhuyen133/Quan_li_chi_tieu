// Các hàm gọi API báo cáo tháng (FR-10, FR-11)
import { apiRequest } from './client.js';

export function getMonthlyReportApi(month) {
  const query = month ? `?month=${encodeURIComponent(month)}` : '';
  return apiRequest(`/reports/monthly${query}`);
}
