// MỚI (17/12/2026) – Thư viện "Hướng dẫn & phần mềm". Mọi cán bộ đã đăng nhập vào được (layout
// (admin) đã chặn người chưa đăng nhập); quyền từng thao tác kiểm tra trong src/lib/actions/thu-vien.ts.
import { Metadata } from "next";
import ThuVienBoard from "@/components/thu-vien/ThuVienBoard";

export const metadata: Metadata = {
  title: "Hướng dẫn & phần mềm",
  description: "Thư viện hướng dẫn sử dụng phần mềm, thiết bị và file cài đặt trên trang công khai, kèm mã QR",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Hướng dẫn &amp; phần mềm</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Cán bộ gửi hướng dẫn → admin duyệt → hiện ở mục Hướng dẫn / Kỹ thuật trang công khai</p>
      </div>
      <ThuVienBoard tabDau={tab} />
    </div>
  );
}
