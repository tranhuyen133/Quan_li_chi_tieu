// Cấu hình định tuyến React Router cho toàn bộ ứng dụng
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PublicOnlyRoute from './components/PublicOnlyRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import StagePlaceholderPage from './pages/StagePlaceholderPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Nhóm route chỉ dành cho người chưa đăng nhập */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Nhóm route yêu cầu đã đăng nhập bằng JWT */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route
                path="/transactions"
                element={
                  <StagePlaceholderPage
                    title="Quản lý giao dịch"
                    description="Chức năng thêm, sửa, xóa, lọc và tìm kiếm giao dịch sẽ được triển khai ở GĐ3."
                  />
                }
              />
              <Route
                path="/budgets"
                element={
                  <StagePlaceholderPage
                    title="Danh mục & Ngân sách"
                    description="Chức năng danh mục và cảnh báo ngân sách 80% / 100% sẽ được triển khai ở GĐ4."
                  />
                }
              />
              <Route
                path="/reports"
                element={
                  <StagePlaceholderPage
                    title="Báo cáo tháng"
                    description="Biểu đồ tròn, biểu đồ cột và so sánh tháng trước sẽ được triển khai ở GĐ5."
                  />
                }
              />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
