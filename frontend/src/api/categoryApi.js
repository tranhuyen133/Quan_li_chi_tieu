// Các hàm gọi API danh mục (FR-07)
import { apiRequest } from './client.js';

export function getCategoriesApi(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.type) searchParams.set('type', params.type);
  if (params.includeHidden) searchParams.set('includeHidden', 'true');

  const query = searchParams.toString();
  return apiRequest(`/categories${query ? `?${query}` : ''}`);
}

export function createCategoryApi(payload) {
  return apiRequest('/categories', {
    method: 'POST',
    body: payload,
  });
}

export function updateCategoryApi(categoryId, payload) {
  return apiRequest(`/categories/${categoryId}`, {
    method: 'PATCH',
    body: payload,
  });
}
