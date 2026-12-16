// ==========================================================================================
// TÍNH NĂNG MỚI – Thông báo chạy chữ: phần chạy ở máy chủ, gắn trong src/app/(admin)/layout.tsx
// (bọc <Suspense> nên không làm chậm trang). Không có thông báo → không hiện gì.
// ==========================================================================================
import { layThongBaoChayChoPhong } from "@/lib/thong-bao-chay/doc";
import DaiThongBaoChay from "./DaiThongBaoChay";

export default async function ThongBaoChayServer({ maPhong }: { maPhong: string }) {
  const ds = await layThongBaoChayChoPhong(maPhong);
  if (ds.length === 0) return null;
  // eslint-disable-next-line react-hooks/purity -- mốc giờ máy chủ dựng trang, chỉ dùng cho lần hiển thị đầu
  return <DaiThongBaoChay ds={ds} mocGio={Date.now()} />;
}
