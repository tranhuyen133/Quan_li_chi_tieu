// Các hàm định dạng tiền tệ và ngày tháng theo quy ước của ứng dụng

// Hiển thị số tiền dạng "35.000 ₫"
export function formatCurrency(amount) {
  const numericValue = Number(amount) || 0;
  return `${numericValue.toLocaleString('vi-VN')} ₫`;
}

// Định dạng ngày ISO thành dd/MM/yyyy
export function formatDateVi(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN');
}
