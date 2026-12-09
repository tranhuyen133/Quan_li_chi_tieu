// Khung giao diện chính cho người dùng đã đăng nhập, đáp ứng từ 360px đến desktop
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-title">Quản Lý Chi Tiêu</span>
          </div>

          <div className="header-user">
            <span className="user-greeting">Xin chào, {user?.fullName}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={logout}>
              Đăng xuất
            </button>
          </div>
        </div>

        <nav className="app-nav" aria-label="Điều hướng chính">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Tổng quan
          </NavLink>
          <NavLink
            to="/transactions"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Giao dịch
          </NavLink>
          <NavLink
            to="/budgets"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Danh mục &amp; Ngân sách
          </NavLink>
          <NavLink
            to="/reports"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Báo cáo
          </NavLink>
          <NavLink
            to="/profile"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Hồ sơ
          </NavLink>
        </nav>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
