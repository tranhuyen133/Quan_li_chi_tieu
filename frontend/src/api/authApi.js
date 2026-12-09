// Các hàm gọi API xác thực và quản lý hồ sơ cá nhân
import { apiRequest } from './client.js';

export function registerApi(payload) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export function loginApi(payload) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export function logoutApi() {
  return apiRequest('/auth/logout', {
    method: 'POST',
  });
}

export function getMeApi() {
  return apiRequest('/auth/me');
}

export function updateUserProfileApi(userId, payload) {
  return apiRequest(`/users/${userId}`, {
    method: 'PATCH',
    body: payload,
  });
}
