// Các hàm gọi API danh mục
import { apiRequest } from './client.js';

export function getCategoriesApi(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.type) searchParams.set('type', params.type);
  if (params.includeHidden) searchParams.set('includeHidden', 'true');

  const query = searchParams.toString();
  return apiRequest(`/categories${query ? `?${query}` : ''}`);
}
