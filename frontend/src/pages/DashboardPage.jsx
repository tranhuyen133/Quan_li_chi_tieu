// Trang tổng quan sau khi đăng nhập, hiển thị thu chi tháng hiện tại, cảnh báo ngân sách và giao dịch gần đây
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getBudgetsApi } from '../api/budgetApi.js';
import { getTransactionsApi } from '../api/transactionApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  formatCurrency,
  formatDateVi,
  getCurrentMonthInput,
} from '../utils/formatters.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const currentMonth = getCurrentMonthInput();
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    count: 0,
  });
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [budgetAlerts, setBudgetAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDashboard() {
      setIsLoading(true);
      setError('');
      try {
        const [txData, budgetData] = await Promise.all([
          getTransactionsApi({ month: currentMonth }),
          getBudgetsApi(currentMonth),
        ]);
        setSummary(
          txData.summary || {
            totalIncome: 0,
            totalExpense: 0,
            balance: 0,
            count: 0,
          }
        );
        setRecentTransactions((txData.transactions || []).slice(0, 5));
        setBudgetAlerts(budgetData.alerts || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    }
    loadDashboard();
  }, [currentMonth]);

  return (
    <div className="page-stack">
      {budgetAlerts.length > 0 && (
        <section className="page-stack" aria-label="Cảnh báo ngân sách tháng">
          {budgetAlerts.map((alert) => (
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

      <section className="card">
        <h1 className="page-title">Xin chào, {user?.fullName}</h1>
        <p className="text-muted">
          Tổng quan thu chi tháng <strong>{currentMonth}</strong> (Đơn vị: {user?.currency || 'VND'}).
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div className="summary-grid">
          <div className="summary-card">
            <span className="summary-label">Tổng thu tháng này</span>
            <strong className="summary-value text-income">
              {isLoading ? '...' : formatCurrency(summary.totalIncome)}
            </strong>
          </div>
          <div className="summary-card">
            <span className="summary-label">Tổng chi tháng này</span>
            <strong className="summary-value text-expense">
              {isLoading ? '...' : formatCurrency(summary.totalExpense)}
            </strong>
          </div>
          <div className="summary-card">
            <span className="summary-label">Chênh lệch ({summary.count} giao dịch)</span>
            <strong
              className={`summary-value ${summary.balance >= 0 ? 'text-income' : 'text-expense'}`}
            >
              {isLoading ? '...' : formatCurrency(summary.balance)}
            </strong>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="section-header">
          <h2 className="card-title">Giao dịch gần đây trong tháng</h2>
          <Link to="/transactions" className="btn btn-primary btn-sm">
            Quản lý giao dịch
          </Link>
        </div>

        {isLoading ? (
          <p className="text-muted">Đang tải dữ liệu...</p>
        ) : recentTransactions.length === 0 ? (
          <p className="text-muted">Chưa có giao dịch nào trong tháng này. Hãy thêm giao dịch đầu tiên!</p>
        ) : (
          <div className="tx-mobile-list always-show">
            {recentTransactions.map((tx) => (
              <div key={tx.transactionId} className="tx-mobile-item">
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
                  {tx.note && (
                    <>
                      <span>•</span>
                      <span>{tx.note}</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
