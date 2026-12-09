// HTTP client dùng chung cho toàn bộ Frontend, tự động đính kèm JWT và chuẩn hóa thông báo lỗi

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_STORAGE_KEY = 'qlct_access_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function removeStoredToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

let unauthorizedHandler = null;

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuth = false } = options;

  const requestHeaders = { ...headers };
  const isFormData = body instanceof FormData;

  if (!isFormData && body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Không thể kết nối đến máy chủ API. Vui lòng kiểm tra lại kết nối.');
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const errorMessage = data?.error || 'Đã xảy ra lỗi không xác định';
    const error = new Error(errorMessage);
    error.status = response.status;
    throw error;
  }

  return data;
}
