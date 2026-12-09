// Lớp lỗi chuẩn hóa và middleware xử lý lỗi trả về đúng định dạng { "error": "thông điệp" }

export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';
  }
}

// Bọc hàm controller bất đồng bộ để tự động chuyển lỗi về errorHandler
export function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

// Middleware xử lý đường dẫn không tồn tại
export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Không tìm thấy đường dẫn API yêu cầu' });
}

// Middleware xử lý lỗi tập trung cho toàn bộ Express app
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Xử lý lỗi dữ liệu JSON không hợp lệ từ client gửi lên
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Dữ liệu JSON gửi lên không hợp lệ' });
  }

  // Xử lý lỗi vi phạm ràng buộc duy nhất của Prisma
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'Dữ liệu đã tồn tại trong hệ thống' });
  }

  console.error('Lỗi hệ thống chưa được xử lý:', err);
  return res.status(500).json({ error: 'Lỗi hệ thống, vui lòng thử lại sau' });
}
