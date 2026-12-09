// Các hàm gọi API quản lý giao dịch thu chi (FR-04 → FR-06)
import { apiRequest } from './client.js';

export function getTransactionsApi(filters = {}) {
  const searchParams = new URLSearchParams();
  if (filters.month) searchParams.set('month', filters.month);
  if (filters.categoryId) searchParams.set('categoryId', filters.categoryId);
  if (filters.type) searchParams.set('type', filters.type);
  if (filters.search && filters.search.trim()) {
    searchParams.set('search', filters.search.trim());
  }

  const query = searchParams.toString();
  return apiRequest(`/transactions${query ? `?${query}` : ''}`);
}

export function createTransactionApi(payload) {
  return apiRequest('/transactions', {
    method: 'POST',
    body: payload,
  });
}

export function updateTransactionApi(transactionId, payload) {
  return apiRequest(`/transactions/${transactionId}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteTransactionApi(transactionId) {
  return apiRequest(`/transactions/${transactionId}`, {
    method: 'DELETE',
  });
}
