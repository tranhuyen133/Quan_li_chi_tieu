// Trang tổng quan sau khi đăng nhập thành công
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateVi } from '../utils/formatters.js';

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="page-stack">
      <section className="card">
        <h1 className="page-title">Tổng quan tài khoản</h1>
        <p className="text-muted">
          Bạn đã đăng nhập bằng email <strong>{user?.email}</strong>. Đơn vị tiền tệ mặc định:{' '}
          <strong>{user?.currency || 'VND'}</strong>. Ngày tạo tài khoản:{' '}
          <strong>{formatDateVi(user?.createdAt)}</strong>.
        </p>
      </section>

      <section className="grid-cards">
        <div className="card">
          <h2 className="card-title">Giao dịch thu chi</h2>
          <p className="text-muted">Thêm, sửa, xóa và lọc giao dịch theo tháng, danh mục (sẽ hoàn thiện ở GĐ3).</p>
          <Link to="/transactions" className="btn btn-outline">
            Đi tới Giao dịch
          </Link>
        </div>

        <div className="card">
          <h2 className="card-title">Danh mục &amp; Ngân sách</h2>
          <p className="text-muted">Quản lý danh mục riêng và cảnh báo 80% / 100% hạn mức (sẽ hoàn thiện ở GĐ4).</p>
          <Link to="/budgets" className="btn btn-outline">
            Đi tới Ngân sách
          </Link>
        </div>

        <div className="card">
          <h2 className="card-title">Hồ sơ cá nhân</h2>
          <p className="text-muted">Xem thông tin tài khoản và cập nhật họ tên của bạn.</p>
          <Link to="/profile" className="btn btn-outline">
            Mở Hồ sơ
          </Link>
        </div>
      </section>
    </div>
  );
}
