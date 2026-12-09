// Trang quản lý danh mục (mặc định + riêng) và ngân sách tháng kèm cảnh báo 80% / 100% (FR-07 → FR-09)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { deleteBudgetApi, getBudgetsApi, upsertBudgetApi } from '../api/budgetApi.js';
import {
  createCategoryApi,
  getCategoriesApi,
  updateCategoryApi,
} from '../api/categoryApi.js';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { formatCurrency, getCurrentMonthInput } from '../utils/formatters.js';

export default function BudgetsPage() {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthInput());

  // Dữ liệu ngân sách & cảnh báo
  const [budgets, setBudgets] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [budgetSummary, setBudgetSummary] = useState({ totalBudget: 0, totalSpent: 0 });
  const [isLoadingBudgets, setIsLoadingBudgets] = useState(true);
  const [budgetError, setBudgetError] = useState('');
  const [budgetSuccess, setBudgetSuccess] = useState('');

  // Form đặt / cập nhật ngân sách
  const [budgetCategoryId, setBudgetCategoryId] = useState('');
  const [budgetLimitAmount, setBudgetLimitAmount] = useState('');
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  // Xóa ngân sách có xác nhận
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeletingBudget, setIsDeletingBudget] = useState(false);

  // Dữ liệu danh mục (bao gồm cả danh mục riêng đang ẩn)
  const [allCategories, setAllCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState('');
  const [categorySuccess, setCategorySuccess] = useState('');

  // Form thêm danh mục riêng
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryType, setNewCategoryType] = useState('chi');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Đổi tên danh mục riêng
  const [renamingCategoryId, setRenamingCategoryId] = useState(null);
  const [renamingValue, setRenamingValue] = useState('');
  const [isUpdatingCategory, setIsUpdatingCategory] = useState(false);

  const loadCategories = useCallback(async () => {
    setIsLoadingCategories(true);
    setCategoryError('');
    try {
      const data = await getCategoriesApi({ includeHidden: true });
      setAllCategories(data.categories || []);
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setIsLoadingCategories(false);
    }
  }, []);

  const loadBudgets = useCallback(async () => {
    setIsLoadingBudgets(true);
    setBudgetError('');
    try {
      const data = await getBudgetsApi(selectedMonth);
      setBudgets(data.budgets || []);
      setAlerts(data.alerts || []);
      setBudgetSummary(data.summary || { totalBudget: 0, totalSpent: 0 });
    } catch (err) {
      setBudgetError(err.message);
    } finally {
      setIsLoadingBudgets(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  // Danh mục chi đang hiển thị dùng cho form đặt ngân sách (FR-08)
  const expenseCategories = useMemo(
    () => allCategories.filter((cat) => cat.type === 'chi' && !cat.isHidden),
    [allCategories]
  );

  useEffect(() => {
    if (expenseCategories.length === 0) {
      setBudgetCategoryId('');
      return;
    }
    const stillValid = expenseCategories.some((cat) => cat.categoryId === budgetCategoryId);
    if (!stillValid) {
      setBudgetCategoryId(expenseCategories[0].categoryId);
    }
  }, [expenseCategories, budgetCategoryId]);

  const customCategories = useMemo(
    () => allCategories.filter((cat) => cat.userId !== null),
    [allCategories]
  );

  const defaultCategories = useMemo(
    () => allCategories.filter((cat) => cat.userId === null),
    [allCategories]
  );

  async function handleBudgetSubmit(event) {
    event.preventDefault();
    setBudgetError('');
    setBudgetSuccess('');

    const parsedLimit = Number(budgetLimitAmount);
    if (!budgetCategoryId) {
      setBudgetError('Vui lòng chọn danh mục chi tiêu');
      return;
    }
    if (!Number.isInteger(parsedLimit) || parsedLimit <= 0) {
      setBudgetError('Hạn mức ngân sách phải là số nguyên dương (đơn vị đồng)');
      return;
    }

    setIsSavingBudget(true);
    try {
      await upsertBudgetApi({
        categoryId: budgetCategoryId,
        month: selectedMonth,
        limitAmount: parsedLimit,
      });
      setBudgetSuccess(`Đã lưu ngân sách tháng ${selectedMonth}`);
      setBudgetLimitAmount('');
      await loadBudgets();
    } catch (err) {
      setBudgetError(err.message);
    } finally {
      setIsSavingBudget(false);
    }
  }

  function handleEditBudget(budget) {
    setBudgetCategoryId(budget.categoryId);
    setBudgetLimitAmount(String(budget.limitAmount));
    setBudgetError('');
    setBudgetSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleConfirmDeleteBudget() {
    if (!deleteTarget) return;
    setIsDeletingBudget(true);
    setBudgetError('');
    try {
      await deleteBudgetApi(deleteTarget.budgetId);
      setDeleteTarget(null);
      setBudgetSuccess('Đã xóa ngân sách thành công');
      await loadBudgets();
    } catch (err) {
      setBudgetError(err.message);
      setDeleteTarget(null);
    } finally {
      setIsDeletingBudget(false);
    }
  }

  async function handleCreateCategory(event) {
    event.preventDefault();
    setCategoryError('');
    setCategorySuccess('');

    if (!newCategoryName.trim()) {
      setCategoryError('Vui lòng nhập tên danh mục');
      return;
    }

    setIsCreatingCategory(true);
    try {
      await createCategoryApi({
        name: newCategoryName.trim(),
        type: newCategoryType,
      });
      setNewCategoryName('');
      setCategorySuccess('Đã thêm danh mục mới');
      await loadCategories();
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setIsCreatingCategory(false);
    }
  }

  function startRenameCategory(category) {
    setRenamingCategoryId(category.categoryId);
    setRenamingValue(category.name);
    setCategoryError('');
    setCategorySuccess('');
  }

  async function handleSaveRename(categoryId) {
    if (!renamingValue.trim()) {
      setCategoryError('Tên danh mục không được để trống');
      return;
    }

    setIsUpdatingCategory(true);
    setCategoryError('');
    setCategorySuccess('');
    try {
      await updateCategoryApi(categoryId, { name: renamingValue.trim() });
      setRenamingCategoryId(null);
      setRenamingValue('');
      setCategorySuccess('Đã đổi tên danh mục');
      await Promise.all([loadCategories(), loadBudgets()]);
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setIsUpdatingCategory(false);
    }
  }

  async function handleToggleHideCategory(category) {
    setIsUpdatingCategory(true);
    setCategoryError('');
    setCategorySuccess('');
    try {
      await updateCategoryApi(category.categoryId, { isHidden: !category.isHidden });
      setCategorySuccess(
        category.isHidden
          ? `Đã hiện lại danh mục "${category.name}"`
          : `Đã ẩn danh mục "${category.name}"`
      );
      await loadCategories();
    } catch (err) {
      setCategoryError(err.message);
    } finally {
      setIsUpdatingCategory(false);
    }
  }

  const parsedLimitPreview = Number(budgetLimitAmount);
  const showLimitPreview = Number.isInteger(parsedLimitPreview) && parsedLimitPreview > 0;

  return (
    <div className="page-stack">
      {/* Cảnh báo ngân sách đạt >= 80% và >= 100% (FR-09) */}
      {alerts.length > 0 && (
        <section className="page-stack" aria-label="Cảnh báo ngân sách">
          {alerts.map((alert) => (
            <div
              key={alert.categoryId}
              className={`alert ${
                alert.alertLevel === 'exceeded_100' ? 'alert-error' : 'alert-warning'
              }`}
              role="alert"
            >
              {alert.alertMessage}
            </div>
          ))}
        </section>
      )}

      {/* Quản lý ngân sách theo tháng (FR-08, FR-09) */}
      <section className="card">
        <div className="section-header">
          <h1 className="page-title">Ngân sách tháng</h1>
          <div className="month-picker-inline">
            <label htmlFor="budget-month">Tháng:</label>
            <input
              id="budget-month"
              type="month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
            />
          </div>
        </div>

        <div className="summary-grid" style={{ marginBottom: '16px' }}>
          <div className="summary-card">
            <span className="summary-label">Tổng ngân sách đặt</span>
            <strong className="summary-value">{formatCurrency(budgetSummary.totalBudget)}</strong>
          </div>
          <div className="summary-card">
            <span className="summary-label">Đã chi ở các mục có ngân sách</span>
            <strong className="summary-value text-expense">
              {formatCurrency(budgetSummary.totalSpent)}
            </strong>
          </div>
        </div>

        {budgetError && (
          <div className="alert alert-error" role="alert">
            {budgetError}
          </div>
        )}
        {budgetSuccess && (
          <div className="alert alert-success" role="status">
            {budgetSuccess}
          </div>
        )}

        <form onSubmit={handleBudgetSubmit} className="budget-form-grid" noValidate>
          <div className="form-group">
            <label htmlFor="budget-category">Danh mục chi tiêu</label>
            <select
              id="budget-category"
              value={budgetCategoryId}
              onChange={(event) => setBudgetCategoryId(event.target.value)}
              required
            >
              {expenseCategories.length === 0 ? (
                <option value="">Không có danh mục chi khả dụng</option>
              ) : (
                expenseCategories.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="budget-limit">Hạn mức tháng (đồng)</label>
            <input
              id="budget-limit"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              placeholder="Ví dụ: 2000000"
              value={budgetLimitAmount}
              onChange={(event) => setBudgetLimitAmount(event.target.value)}
              required
            />
            {showLimitPreview && (
              <span className="input-hint">Hiển thị: {formatCurrency(parsedLimitPreview)}</span>
            )}
          </div>

          <div className="budget-submit-wrap">
            <button type="submit" className="btn btn-primary btn-full" disabled={isSavingBudget}>
              {isSavingBudget ? 'Đang lưu...' : 'Lưu ngân sách'}
            </button>
          </div>
        </form>

        <hr className="divider" />

        <h2 className="card-title">Tiến độ ngân sách tháng {selectedMonth}</h2>
        {isLoadingBudgets ? (
          <p className="text-muted">Đang tải ngân sách...</p>
        ) : budgets.length === 0 ? (
          <p className="text-muted">Bạn chưa đặt ngân sách cho danh mục nào trong tháng này.</p>
        ) : (
          <div className="budget-list">
            {budgets.map((budget) => {
              const progressWidth = Math.min(budget.percentage, 100);
              const barClass =
                budget.alertLevel === 'exceeded_100'
                  ? 'progress-fill-danger'
                  : budget.alertLevel === 'warning_80'
                    ? 'progress-fill-warning'
                    : 'progress-fill-safe';

              return (
                <article key={budget.budgetId} className="budget-item">
                  <div className="budget-item-header">
                    <div className="budget-item-title-group">
                      <strong>{budget.category?.name || 'Danh mục'}</strong>
                      {budget.alertLevel === 'exceeded_100' && (
                        <span className="badge badge-danger">Vượt 100%</span>
                      )}
                      {budget.alertLevel === 'warning_80' && (
                        <span className="badge badge-warning">Đạt 80%</span>
                      )}
                    </div>
                    <span className="budget-percent">{budget.percentage}%</span>
                  </div>

                  <div className="progress-track" aria-label={`Tiến độ ${budget.percentage}%`}>
                    <div className={`progress-fill ${barClass}`} style={{ width: `${progressWidth}%` }} />
                  </div>

                  <div className="budget-item-footer">
                    <span className="text-muted-sm">
                      Đã chi <strong>{formatCurrency(budget.spentAmount)}</strong> /{' '}
                      {formatCurrency(budget.limitAmount)} (
                      {budget.remainingAmount >= 0
                        ? `Còn lại ${formatCurrency(budget.remainingAmount)}`
                        : `Vượt ${formatCurrency(Math.abs(budget.remainingAmount))}`}
                      )
                    </span>

                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleEditBudget(budget)}
                      >
                        Sửa hạn mức
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setDeleteTarget(budget)}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Quản lý danh mục cá nhân & danh mục mặc định (FR-07) */}
      <section className="card">
        <h2 className="page-title">Quản lý danh mục</h2>
        <p className="text-muted">
          Tài khoản có sẵn các danh mục mặc định. Bạn có thể tạo, đổi tên hoặc ẩn danh mục riêng của mình.
        </p>

        {categoryError && (
          <div className="alert alert-error" role="alert">
            {categoryError}
          </div>
        )}
        {categorySuccess && (
          <div className="alert alert-success" role="status">
            {categorySuccess}
          </div>
        )}

        <form onSubmit={handleCreateCategory} className="category-create-grid" noValidate>
          <div className="form-group">
            <label htmlFor="cat-name">Tên danh mục mới</label>
            <input
              id="cat-name"
              type="text"
              maxLength={100}
              placeholder="Ví dụ: Thú cưng, Freelance..."
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="cat-type">Loại</label>
            <select
              id="cat-type"
              value={newCategoryType}
              onChange={(event) => setNewCategoryType(event.target.value)}
            >
              <option value="chi">Chi tiêu</option>
              <option value="thu">Thu nhập</option>
            </select>
          </div>

          <div className="budget-submit-wrap">
            <button type="submit" className="btn btn-primary btn-full" disabled={isCreatingCategory}>
              {isCreatingCategory ? 'Đang thêm...' : 'Thêm danh mục'}
            </button>
          </div>
        </form>

        <hr className="divider" />

        <h3 className="card-title">Danh mục riêng của bạn</h3>
        {isLoadingCategories ? (
          <p className="text-muted">Đang tải danh mục...</p>
        ) : customCategories.length === 0 ? (
          <p className="text-muted">Bạn chưa tự tạo danh mục riêng nào.</p>
        ) : (
          <div className="category-list">
            {customCategories.map((cat) => (
              <div key={cat.categoryId} className="category-row">
                <div className="category-row-info">
                  {renamingCategoryId === cat.categoryId ? (
                    <div className="category-rename-inline">
                      <input
                        type="text"
                        maxLength={100}
                        value={renamingValue}
                        onChange={(event) => setRenamingValue(event.target.value)}
                        aria-label="Tên danh mục mới"
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isUpdatingCategory}
                        onClick={() => handleSaveRename(cat.categoryId)}
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setRenamingCategoryId(null)}
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className={cat.isHidden ? 'category-name-hidden' : 'fw-bold'}>
                        {cat.name}
                      </span>
                      <span className={`badge ${cat.type === 'thu' ? 'badge-income' : 'badge-expense'}`}>
                        {cat.type === 'thu' ? 'Thu' : 'Chi'}
                      </span>
                      {cat.isHidden && <span className="badge badge-muted">Đang ẩn</span>}
                    </>
                  )}
                </div>

                {renamingCategoryId !== cat.categoryId && (
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => startRenameCategory(cat)}
                    >
                      Đổi tên
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={isUpdatingCategory}
                      onClick={() => handleToggleHideCategory(cat)}
                    >
                      {cat.isHidden ? 'Hiện lại' : 'Ẩn'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <hr className="divider" />

        <h3 className="card-title">Danh mục mặc định của hệ thống</h3>
        <div className="default-category-chips">
          {defaultCategories.map((cat) => (
            <span
              key={cat.categoryId}
              className={`badge ${cat.type === 'thu' ? 'badge-income' : 'badge-expense'}`}
            >
              {cat.name} ({cat.type === 'thu' ? 'Thu' : 'Chi'})
            </span>
          ))}
        </div>
      </section>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Xác nhận xóa ngân sách"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa ngân sách "${deleteTarget.category?.name || ''}" tháng ${deleteTarget.month} (${formatCurrency(deleteTarget.limitAmount)}) không?`
            : ''
        }
        confirmLabel="Xác nhận xóa"
        cancelLabel="Hủy"
        isProcessing={isDeletingBudget}
        onConfirm={handleConfirmDeleteBudget}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
