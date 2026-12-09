// Trang giữ chỗ cho các chức năng sẽ triển khai ở các giai đoạn tiếp theo
export default function StagePlaceholderPage({ title, description }) {
  return (
    <section className="card">
      <h1 className="page-title">{title}</h1>
      <p className="text-muted">{description}</p>
    </section>
  );
}
