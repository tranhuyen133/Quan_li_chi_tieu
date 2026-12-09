// Các hàm gọi API ngân sách tháng và cảnh báo (FR-08, FR-09)
import { apiRequest } from './client.js';

export function getBudgetsApi(month) {
  const query = month ? `?month=${encodeURIComponent(month)}` : '';
  return apiRequest(`/budgets${query}`);
}

export function upsertBudgetApi(payload) {
  return apiRequest('/budgets', {
    method: 'PUT',
    body: payload,
  });
}

export function deleteBudgetApi(budgetId) {
  return apiRequest(`/budgets/${budgetId}`, {
    method: 'DELETE',
  });
}
