// Trang quản lý giao dịch thu chi: thêm, sửa, xóa có xác nhận, lọc và tìm kiếm (FR-04 → FR-06)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCategoriesApi } from '../api/categoryApi.js';
import {
  createTransactionApi,
  deleteTransactionApi,
  getTransactionsApi,
  updateTransactionApi,
} from '../api/transactionApi.js';
import ConfirmModal from '../components/ConfirmModal.jsx';
import {
  formatCurrency,
  formatDateVi,
  getCurrentMonthInput,
  getTodayInputDate,
} from '../utils/formatters.js';

const SOURCE_LABELS = {
  manual: 'Nhập tay',
  ai_text: 'AI câu',
  receipt: 'Hóa đơn',
};

export default function TransactionsPage() {
  const todayDate = getTodayInputDate();

  // Danh sách danh mục và giao dịch
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    count: 0,
  });
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  // Bộ lọc (FR-06)
  const [filterMonth, setFilterMonth] = useState(getCurrentMonthInput());
  const [filterType, setFilterType] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Trạng thái biểu mẫu thêm / sửa (FR-04, FR-05)
  const [editingId, setEditingId] = useState(null);
  const [formType, setFormType] = useState('chi');
  const [formAmount, setFormAmount] = useState('');
  const [formOccurredOn, setFormOccurredOn] = useState(todayDate);
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [budgetAlert, setBudgetAlert] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Hộp thoại xác nhận xóa (FR-05)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce từ khóa tìm kiếm ghi chú 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchKeyword);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  // Tải danh sách danh mục khả dụng
  useEffect(() => {
    async function loadCategories() {
      try {
        const data = await getCategoriesApi();
        setCategories(data.categories || []);
      } catch (err) {
        setListError(err.message);
      }
    }
    loadCategories();
  }, []);

  // Lọc danh mục cùng loại thu/chi với biểu mẫu đang chọn
  const formCategories = useMemo(
    () => categories.filter((category) => category.type === formType),
    [categories, formType]
  );

  // Tự động chọn danh mục hợp lệ đầu tiên nếu danh mục hiện tại không khớp loại thu/chi
  useEffect(() => {
    if (formCategories.length === 0) {
      setFormCategoryId('');
      return;
    }
    const stillValid = formCategories.some((category) => category.categoryId === formCategoryId);
    if (!stillValid) {
      setFormCategoryId(formCategories[0].categoryId);
    }
  }, [formCategories, formCategoryId]);

  // Tải danh sách giao dịch theo bộ lọc
  const fetchTransactions = useCallback(async () => {
    setIsLoadingList(true);
    setListError('');
    try {
      const data = await getTransactionsApi({
        month: filterMonth,
        categoryId: filterCategoryId,
        type: filterType,
        search: debouncedSearch,
      });
      setTransactions(data.transactions || []);
      setSummary(
        data.summary || {
          totalIncome: 0,
          totalExpense: 0,
          balance: 0,
          count: 0,
        }
      );
    } catch (err) {
      setListError(err.message);
    } finally {
      setIsLoadingList(false);
    }
  }, [filterMonth, filterCategoryId, filterType, debouncedSearch]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  function resetForm() {
    setEditingId(null);
    setFormType('chi');
    setFormAmount('');
    setFormOccurredOn(todayDate);
    setFormNote('');
    setFormError('');
  }

  function handleStartEdit(transaction) {
    setEditingId(transaction.transactionId);
    setFormType(transaction.type);
    setFormAmount(String(transaction.amount));
    setFormOccurredOn(transaction.occurredOn);
    setFormCategoryId(transaction.categoryId);
    setFormNote(transaction.note || '');
    setFormError('');
    setFormSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setFormError('');
    setFormSuccess('');
    setBudgetAlert(null);

    const parsedAmount = Number(formAmount);
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      setFormError('Số tiền phải là số nguyên lớn hơn 0 (đơn vị đồng)');
      return;
    }

    if (!formOccurredOn) {
      setFormError('Vui lòng chọn ngày giao dịch');
      return;
    }

    if (formOccurredOn > todayDate) {
      setFormError('Ngày giao dịch không được lớn hơn ngày hiện tại');
      return;
    }

    if (!formCategoryId) {
      setFormError('Vui lòng chọn danh mục');
      return;
    }

    const payload = {
      type: formType,
      amount: parsedAmount,
      occurredOn: formOccurredOn,
      categoryId: formCategoryId,
      note: formNote.trim(),
      source: 'manual',
    };

    setIsSubmitting(true);
    try {
      let responseData;
      if (editingId) {
        responseData = await updateTransactionApi(editingId, payload);
        setFormSuccess('Đã cập nhật giao dịch thành công');
      } else {
        responseData = await createTransactionApi(payload);
        setFormSuccess('Đã thêm giao dịch thành công');
      }
      if (responseData?.budgetAlert) {
        setBudgetAlert(responseData.budgetAlert);
      }
      resetForm();
      await fetchTransactions();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setListError('');
    try {
      await deleteTransactionApi(deleteTarget.transactionId);
      if (editingId === deleteTarget.transactionId) {
        resetForm();
      }
      setDeleteTarget(null);
      setFormSuccess('Đã xóa giao dịch thành công');
      await fetchTransactions();
    } catch (err) {
      setListError(err.message);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  }

  function handleResetFilters() {
    setFilterMonth(getCurrentMonthInput());
    setFilterType('');
    setFilterCategoryId('');
    setSearchKeyword('');
  }

  const parsedPreviewAmount = Number(formAmount);
  const showAmountPreview = Number.isInteger(parsedPreviewAmount) && parsedPreviewAmount > 0;

  return (
    <div className="page-stack">
      {/* Thẻ thống kê nhanh theo bộ lọc hiện tại */}
      <section className="summary-grid" aria-label="Tóm tắt thu chi">
        <div className="summary-card">
          <span className="summary-label">Tổng thu</span>
          <strong className="summary-value text-income">{formatCurrency(summary.totalIncome)}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">Tổng chi</span>
          <strong className="summary-value text-expense">{formatCurrency(summary.totalExpense)}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">Chênh lệch ({summary.count} giao dịch)</span>
          <strong
            className={`summary-value ${summary.balance >= 0 ? 'text-income' : 'text-expense'}`}
          >
            {formatCurrency(summary.balance)}
          </strong>
        </div>
      </section>

      {/* Biểu mẫu thêm / chỉnh sửa giao dịch */}
      <section className="card">
        <div className="section-header">
          <h1 className="page-title">
            {editingId ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch mới'}
          </h1>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
              Hủy sửa
            </button>
          )}
        </div>

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}
        {formSuccess && (
          <div className="alert alert-success" role="status">
            {formSuccess}
          </div>
        )}
        {budgetAlert && (
          <div
            className={`alert ${
              budgetAlert.alertLevel === 'exceeded_100' ? 'alert-error' : 'alert-warning'
            }`}
            role="alert"
          >
            {budgetAlert.alertMessage}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="tx-form-grid" noValidate>
          <div className="form-group">
            <label htmlFor="tx-type">Loại giao dịch</label>
            <div className="type-toggle" id="tx-type">
              <button
                type="button"
                className={`toggle-btn ${formType === 'chi' ? 'active-expense' : ''}`}
                onClick={() => setFormType('chi')}
              >
                Chi tiêu
              </button>
              <button
                type="button"
                className={`toggle-btn ${formType === 'thu' ? 'active-income' : ''}`}
                onClick={() => setFormType('thu')}
              >
                Thu nhập
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="tx-amount">Số tiền (đồng)</label>
            <input
              id="tx-amount"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              placeholder="Ví dụ: 35000"
              value={formAmount}
              onChange={(event) => setFormAmount(event.target.value)}
              required
            />
            {showAmountPreview && (
              <span className="input-hint">Hiển thị: {formatCurrency(parsedPreviewAmount)}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="tx-date">Ngày giao dịch</label>
            <input
              id="tx-date"
              type="date"
              max={todayDate}
              value={formOccurredOn}
              onChange={(event) => setFormOccurredOn(event.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="tx-category">Danh mục</label>
            <select
              id="tx-category"
              value={formCategoryId}
              onChange={(event) => setFormCategoryId(event.target.value)}
              required
            >
              {formCategories.length === 0 ? (
                <option value="">Không có danh mục khả dụng</option>
              ) : (
                formCategories.map((category) => (
                  <option key={category.categoryId} value={category.categoryId}>
                    {category.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-group tx-note-field">
            <label htmlFor="tx-note">Ghi chú</label>
            <input
              id="tx-note"
              type="text"
              maxLength={255}
              placeholder="Ví dụ: Trà sữa buổi chiều"
              value={formNote}
              onChange={(event) => setFormNote(event.target.value)}
            />
          </div>

          <div className="tx-submit-wrap">
            <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
              {isSubmitting
                ? 'Đang lưu...'
                : editingId
                  ? 'Cập nhật giao dịch'
                  : 'Lưu giao dịch'}
            </button>
          </div>
        </form>
      </section>

      {/* Bộ lọc & tìm kiếm giao dịch (FR-06) */}
      <section className="card">
        <div className="section-header">
          <h2 className="card-title">Lọc và tìm kiếm giao dịch</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleResetFilters}>
            Đặt lại bộ lọc
          </button>
        </div>

        <div className="filter-grid">
          <div className="form-group">
            <label htmlFor="filter-month">Tháng</label>
            <div className="month-filter-row">
              <input
                id="filter-month"
                type="month"
                value={filterMonth}
                onChange={(event) => setFilterMonth(event.target.value)}
              />
              {filterMonth && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setFilterMonth('')}
                >
                  Tất cả
                </button>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="filter-type">Loại</label>
            <select
              id="filter-type"
              value={filterType}
              onChange={(event) => setFilterType(event.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="chi">Chi tiêu</option>
              <option value="thu">Thu nhập</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="filter-category">Danh mục</label>
            <select
              id="filter-category"
              value={filterCategoryId}
              onChange={(event) => setFilterCategoryId(event.target.value)}
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((category) => (
                <option key={category.categoryId} value={category.categoryId}>
                  {category.name} ({category.type === 'thu' ? 'Thu' : 'Chi'})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="filter-search">Tìm theo ghi chú</label>
            <input
              id="filter-search"
              type="search"
              placeholder="Nhập từ khóa ghi chú..."
              value={searchKeyword}
              onChange={(event) => setSearchKeyword(event.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Danh sách giao dịch */}
      <section className="card">
        <h2 className="card-title">Danh sách giao dịch</h2>

        {listError && (
          <div className="alert alert-error" role="alert">
            {listError}
          </div>
        )}

        {isLoadingList ? (
          <p className="text-muted">Đang tải danh sách giao dịch...</p>
        ) : transactions.length === 0 ? (
          <p className="text-muted">Chưa có giao dịch nào phù hợp với bộ lọc hiện tại.</p>
        ) : (
          <>
            {/* Bảng hiển thị trên màn hình lớn */}
            <div className="tx-table-wrapper">
              <table className="tx-table">
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th>Danh mục</th>
                    <th>Ghi chú</th>
                    <th>Nguồn</th>
                    <th className="text-right">Số tiền</th>
                    <th className="text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.transactionId}>
                      <td>{formatDateVi(tx.occurredOn)}</td>
                      <td>
                        <span className={`badge ${tx.type === 'thu' ? 'badge-income' : 'badge-expense'}`}>
                          {tx.category?.name || 'Không rõ'}
                        </span>
                      </td>
                      <td>{tx.note || <span className="text-muted">—</span>}</td>
                      <td>{SOURCE_LABELS[tx.source] || tx.source}</td>
                      <td
                        className={`text-right fw-bold ${
                          tx.type === 'thu' ? 'text-income' : 'text-expense'
                        }`}
                      >
                        {tx.type === 'thu' ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="text-right">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleStartEdit(tx)}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setDeleteTarget(tx)}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Danh sách thẻ hiển thị trên màn hình nhỏ (360px) */}
            <div className="tx-mobile-list">
              {transactions.map((tx) => (
                <article key={tx.transactionId} className="tx-mobile-item">
                  <div className="tx-mobile-top">
                    <span className={`badge ${tx.type === 'thu' ? 'badge-income' : 'badge-expense'}`}>
                      {tx.category?.name || 'Không rõ'}
                    </span>
                    <strong className={tx.type === 'thu' ? 'text-income' : 'text-expense'}>
                      {tx.type === 'thu' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </strong>
                  </div>
                  <div className="tx-mobile-meta">
                    <span>{formatDateVi(tx.occurredOn)}</span>
                    <span>•</span>
                    <span>{SOURCE_LABELS[tx.source] || tx.source}</span>
                  </div>
                  {tx.note && <p className="tx-mobile-note">{tx.note}</p>}
                  <div className="tx-mobile-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleStartEdit(tx)}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => setDeleteTarget(tx)}
                    >
                      Xóa
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xác nhận xóa giao dịch"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa giao dịch "${deleteTarget.category?.name || ''}" số tiền ${formatCurrency(deleteTarget.amount)} ngày ${formatDateVi(deleteTarget.occurredOn)} không?`
            : ''
        }
        confirmLabel="Xác nhận xóa"
        cancelLabel="Hủy"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
