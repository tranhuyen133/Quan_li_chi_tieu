// Script seed danh mục mặc định dùng chung (user_id = null)
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  // Danh mục chi tiêu mặc định
  { name: 'Ăn uống', type: 'chi' },
  { name: 'Đi lại', type: 'chi' },
  { name: 'Nhà ở & Hóa đơn', type: 'chi' },
  { name: 'Mua sắm', type: 'chi' },
  { name: 'Giải trí', type: 'chi' },
  { name: 'Sức khỏe', type: 'chi' },
  { name: 'Giáo dục', type: 'chi' },
  { name: 'Chi khác', type: 'chi' },
  // Danh mục thu nhập mặc định
  { name: 'Lương', type: 'thu' },
  { name: 'Thưởng', type: 'thu' },
  { name: 'Đầu tư', type: 'thu' },
  { name: 'Thu nhập phụ', type: 'thu' },
  { name: 'Thu khác', type: 'thu' },
];

async function seedDefaultCategories() {
  const existingDefaults = await prisma.category.findMany({
    where: { userId: null },
    select: { name: true, type: true },
  });

  const existingKeys = new Set(
    existingDefaults.map((category) => `${category.type}:${category.name.toLowerCase()}`)
  );

  const missingCategories = DEFAULT_CATEGORIES.filter(
    (category) => !existingKeys.has(`${category.type}:${category.name.toLowerCase()}`)
  );

  if (missingCategories.length === 0) {
    console.log('Các danh mục mặc định đã tồn tại đầy đủ, không cần thêm mới.');
    return;
  }

  const result = await prisma.category.createMany({
    data: missingCategories.map((category) => ({
      userId: null,
      name: category.name,
      type: category.type,
      isHidden: false,
    })),
  });

  console.log(`Đã tạo thành công ${result.count} danh mục mặc định.`);
}

async function main() {
  console.log('Bắt đầu seed dữ liệu danh mục mặc định...');
  await seedDefaultCategories();
}

main()
  .catch((error) => {
    console.error('Lỗi khi chạy seed dữ liệu:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
