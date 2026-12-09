// Các hàm định dạng tiền tệ và ngày tháng theo quy ước của ứng dụng

// Hiển thị số tiền dạng "35.000 ₫"
export function formatCurrency(amount) {
  const numericValue = Number(amount) || 0;
  return `${numericValue.toLocaleString('vi-VN')} ₫`;
}

// Định dạng ngày YYYY-MM-DD hoặc ISO thành dd/MM/yyyy không bị lệch múi giờ
export function formatDateVi(dateString) {
  if (!dateString) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    const [year, month, day] = dateString.split('-');
    return `${day}/${month}/${year}`;
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN');
}

// Lấy ngày hôm nay dạng YYYY-MM-DD theo giờ Việt Nam
export function getTodayInputDate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

// Lấy tháng hiện tại dạng YYYY-MM theo giờ Việt Nam
export function getCurrentMonthInput() {
  return getTodayInputDate().slice(0, 7);
}
