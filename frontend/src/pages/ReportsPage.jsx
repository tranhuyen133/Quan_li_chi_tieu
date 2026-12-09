// Trang báo cáo tháng: tổng thu/chi/chênh lệch, biểu đồ tròn danh mục, biểu đồ cột theo ngày và so sánh tháng trước (FR-10, FR-11)
import { useEffect, useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import { getMonthlyReportApi } from '../api/reportApi.js';
import { formatCurrency, getCurrentMonthInput } from '../utils/formatters.js';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const PIE_COLORS = [
  '#2563eb',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
  '#f97316',
  '#64748b',
];

function formatCompactVnd(value) {
  const num = Number(value || 0);
  if (num >= 1000000) {
    return `${(num / 1000000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  }
  if (num >= 1000) {
    return `${Math.round(num / 1000).toLocaleString('vi-VN')}k`;
  }
  return String(num);
}

function renderComparisonBadge(item) {
  if (item.trend === 'new') {
    return <span className="badge badge-warning">Mới phát sinh</span>;
  }
  if (item.trend === 'increase') {
    return <span className="badge badge-danger">Tăng {item.changePercent}%</span>;
  }
  if (item.trend === 'decrease') {
    return <span className="badge badge-income">Giảm {Math.abs(item.changePercent)}%</span>;
  }
  return <span className="badge badge-muted">Không đổi (0%)</span>;
}

export default function ReportsPage() {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthInput());
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadReport() {
      setIsLoading(true);
      setError('');
      try {
        const data = await getMonthlyReportApi(selectedMonth);
        setReport(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    }
    loadReport();
  }, [selectedMonth]);

  const pieData = useMemo(() => {
    const items = report?.categoryBreakdown || [];
    return {
      labels: items.map((item) => item.categoryName),
      datasets: [
        {
          label: 'Chi tiêu',
          data: items.map((item) => item.amount),
          backgroundColor: items.map((_, idx) => PIE_COLORS[idx % PIE_COLORS.length]),
          borderWidth: 1,
          borderColor: '#ffffff',
        },
      ],
    };
  }, [report]);

  const pieOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 12,
            padding: 12,
          },
        },
        tooltip: {
          callbacks: {
            label: (context) => {
              const item = report?.categoryBreakdown?.[context.dataIndex];
              if (!item) return formatCurrency(context.raw);
              return ` ${item.categoryName}: ${formatCurrency(item.amount)} (${item.percentage}%)`;
            },
          },
        },
      },
    }),
    [report]
  );

  const barData = useMemo(() => {
    const days = report?.dailyBreakdown || [];
    return {
      labels: days.map((item) => item.label),
      datasets: [
        {
          label: 'Thu nhập',
          data: days.map((item) => item.income),
          backgroundColor: '#16a34a',
          borderRadius: 4,
        },
        {
          label: 'Chi tiêu',
          data: days.map((item) => item.expense),
          backgroundColor: '#dc2626',
          borderRadius: 4,
        },
      ],
    };
  }, [report]);

  const barOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
        },
        tooltip: {
          callbacks: {
            title: (items) => {
              const first = items?.[0];
              if (!first) return '';
              return `Ngày ${first.label}/${selectedMonth.slice(5, 7)}/${selectedMonth.slice(0, 4)}`;
            },
            label: (context) => ` ${context.dataset.label}: ${formatCurrency(context.raw)}`,
          },
        },
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'Ngày trong tháng',
          },
        },
        y: {
          beginAtZero: true,
          ticks: {
            callback: (value) => formatCompactVnd(value),
          },
        },
      },
    }),
    [selectedMonth]
  );

  const summary = report?.summary;
  const comparisons = report?.categoryComparison || [];

  return (
    <div className="page-stack">
      {/* Thanh tiêu đề & chọn tháng */}
      <section className="card">
        <div className="section-header">
          <h1 className="page-title">Báo cáo tháng</h1>
          <div className="month-picker-inline">
            <label htmlFor="report-month">Tháng:</label>
            <input
              id="report-month"
              type="month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {isLoading ? (
          <p className="text-muted">Đang tổng hợp dữ liệu báo cáo...</p>
        ) : (
          <div className="summary-grid">
            <div className="summary-card">
              <span className="summary-label">Tổng thu tháng {report?.month}</span>
              <strong className="summary-value text-income">
                {formatCurrency(summary?.totalIncome)}
              </strong>
            </div>

            <div className="summary-card">
              <span className="summary-label">Tổng chi tháng {report?.month}</span>
              <strong className="summary-value text-expense">
                {formatCurrency(summary?.totalExpense)}
              </strong>
              <span className="text-muted-sm">
                {summary?.expenseChangePercent === null
                  ? 'Tháng trước chưa có chi tiêu'
                  : summary?.expenseChangePercent > 0
                    ? `Tăng ${summary.expenseChangePercent}% so với tháng ${report?.previousMonth}`
                    : summary?.expenseChangePercent < 0
                      ? `Giảm ${Math.abs(summary.expenseChangePercent)}% so với tháng ${report?.previousMonth}`
                      : `Không đổi so với tháng ${report?.previousMonth}`}
              </span>
            </div>

            <div className="summary-card">
              <span className="summary-label">
                Chênh lệch ({summary?.transactionCount || 0} giao dịch)
              </span>
              <strong
                className={`summary-value ${
                  (summary?.balance || 0) >= 0 ? 'text-income' : 'text-expense'
                }`}
              >
                {formatCurrency(summary?.balance)}
              </strong>
            </div>
          </div>
        )}
      </section>

      {/* Hai biểu đồ chính: Biểu đồ tròn theo danh mục & Biểu đồ cột theo ngày (FR-10) */}
      {!isLoading && report && (
        <section className="charts-grid">
          <div className="card">
            <h2 className="card-title">Cơ cấu chi tiêu theo danh mục</h2>
            {report.categoryBreakdown.length === 0 ? (
              <p className="text-muted">Chưa có khoản chi nào trong tháng {report.month}.</p>
            ) : (
              <div className="chart-box chart-box-pie">
                <Pie data={pieData} options={pieOptions} />
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="card-title">Thu chi theo ngày trong tháng</h2>
            <div className="chart-box chart-box-bar">
              <Bar data={barData} options={barOptions} />
            </div>
          </div>
        </section>
      )}

      {/* Bảng so sánh chi từng danh mục với tháng trước (FR-11) */}
      {!isLoading && report && (
        <section className="card">
          <h2 className="card-title">
            So sánh chi tiêu từng danh mục với tháng trước ({report.previousMonth})
          </h2>

          {comparisons.length === 0 ? (
            <p className="text-muted">
              Chưa có dữ liệu chi tiêu ở tháng {report.month} và tháng {report.previousMonth} để so sánh.
            </p>
          ) : (
            <>
              <div className="tx-table-wrapper">
                <table className="tx-table">
                  <thead>
                    <tr>
                      <th>Danh mục</th>
                      <th className="text-right">Tháng trước</th>
                      <th className="text-right">Tháng này</th>
                      <th className="text-right">Chênh lệch</th>
                      <th className="text-right">Thay đổi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisons.map((item) => (
                      <tr key={item.categoryId}>
                        <td className="fw-bold">{item.categoryName}</td>
                        <td className="text-right">{formatCurrency(item.previousAmount)}</td>
                        <td className="text-right fw-bold">{formatCurrency(item.currentAmount)}</td>
                        <td
                          className={`text-right ${
                            item.difference > 0
                              ? 'text-expense'
                              : item.difference < 0
                                ? 'text-income'
                                : ''
                          }`}
                        >
                          {item.difference > 0 ? '+' : ''}
                          {formatCurrency(item.difference)}
                        </td>
                        <td className="text-right">{renderComparisonBadge(item)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="tx-mobile-list">
                {comparisons.map((item) => (
                  <article key={item.categoryId} className="tx-mobile-item">
                    <div className="tx-mobile-top">
                      <strong>{item.categoryName}</strong>
                      {renderComparisonBadge(item)}
                    </div>
                    <div className="comparison-mobile-row">
                      <span>Tháng này: {formatCurrency(item.currentAmount)}</span>
                      <span>Tháng trước: {formatCurrency(item.previousAmount)}</span>
                    </div>
                    <div className="text-muted-sm">
                      Chênh lệch:{' '}
                      <strong
                        className={
                          item.difference > 0
                            ? 'text-expense'
                            : item.difference < 0
                              ? 'text-income'
                              : ''
                        }
                      >
                        {item.difference > 0 ? '+' : ''}
                        {formatCurrency(item.difference)}
                      </strong>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
