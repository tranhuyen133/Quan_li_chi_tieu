// Context quản lý trạng thái đăng nhập JWT xuyên suốt ứng dụng
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMeApi, loginApi, logoutApi, registerApi } from '../api/authApi.js';
import {
  getStoredToken,
  registerUnauthorizedHandler,
  removeStoredToken,
  setStoredToken,
} from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    removeStoredToken();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
  }, [clearSession]);

  // Kiểm tra token hiện có khi tải lại trang
  useEffect(() => {
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await getMeApi();
        setUser(data.user);
      } catch {
        clearSession();
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();
  }, [clearSession]);

  const register = useCallback(async ({ email, password, fullName }) => {
    const data = await registerApi({ email, password, fullName });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginApi({ email, password });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutApi();
      }
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất để luôn xóa được phiên ở trình duyệt
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateCurrentUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        register,
        login,
        logout,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
}
