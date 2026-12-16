// TÍNH NĂNG MỚI – Tài liệu họp / tập huấn (QR). Mọi cán bộ đã đăng nhập vào được (layout (admin)
// đã chặn người chưa đăng nhập); quyền từng thao tác kiểm tra trong src/lib/actions/tai-lieu.ts.
import { Metadata } from "next";
import TaiLieuBoard from "@/components/tai-lieu/TaiLieuBoard";

export const metadata: Metadata = {
  title: "Tài liệu họp – tập huấn",
  description: "Đưa tài liệu tập huấn, cuộc họp, hội nghị lên trang công khai kèm mã QR",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Tài liệu họp – tập huấn</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Chuyên viên gửi → admin duyệt → hiện trên trang công khai, quét mã QR để xem
        </p>
      </div>
      <TaiLieuBoard tabDau={tab} />
    </div>
  );
}
