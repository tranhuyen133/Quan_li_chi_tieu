// Khởi tạo một thực thể PrismaClient dùng chung cho toàn bộ ứng dụng
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default prisma;
