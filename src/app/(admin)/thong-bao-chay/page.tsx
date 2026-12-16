// TÍNH NĂNG MỚI – Cấu hình Thông báo chạy chữ (chỉ admin).
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import ThongBaoChayBoard from "@/components/thong-bao-chay/ThongBaoChayBoard";

export const metadata: Metadata = {
  title: "Thông báo chạy chữ",
  description: "Cấu hình dải thông báo chạy chữ trên QLCV và trang công khai tài liệu",
};

export default async function Page() {
  const session = await requireSession();
  if (!session.isAdmin) redirect("/");
  return <ThongBaoChayBoard />;
}
