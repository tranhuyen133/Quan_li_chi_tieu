// Trang hồ sơ cá nhân: xem và cập nhật thông tin của chính người dùng (FR-03)
import { useState } from 'react';
import { updateUserProfileApi } from '../api/authApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateVi } from '../utils/formatters.js';

export default function ProfilePage() {
  const { user, updateCurrentUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!fullName.trim()) {
      setError('Họ và tên không được để trống');
      return;
    }

    setIsSaving(true);
    try {
      const data = await updateUserProfileApi(user.userId, { fullName: fullName.trim() });
      updateCurrentUser(data.user);
      setSuccessMessage('Cập nhật hồ sơ thành công');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1 className="page-title">Hồ sơ cá nhân</h1>

        <div className="info-list">
          <div className="info-row">
            <span className="info-label">Mã người dùng:</span>
            <span className="info-value mono">{user?.userId}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Email:</span>
            <span className="info-value">{user?.email}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Tiền tệ mặc định:</span>
            <span className="info-value">{user?.currency || 'VND'}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Ngày tham gia:</span>
            <span className="info-value">{formatDateVi(user?.createdAt)}</span>
          </div>
        </div>

        <hr className="divider" />

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="alert alert-success" role="status">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-group">
            <label htmlFor="profile-fullname">Họ và tên</label>
            <input
              id="profile-fullname"
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>
      </section>
    </div>
  );
}
