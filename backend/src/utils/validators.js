// Các hàm kiểm tra dữ liệu đầu vào dùng chung
import { z } from 'zod';

const uuidSchema = z.string().uuid();

// Kiểm tra chuỗi có đúng định dạng UUID hay không
export function isValidUuid(value) {
  return uuidSchema.safeParse(value).success;
}

// Trích xuất thông báo lỗi đầu tiên từ ZodError
export function getFirstZodErrorMessage(zodError) {
  return zodError.issues?.[0]?.message || 'Dữ liệu đầu vào không hợp lệ';
}
