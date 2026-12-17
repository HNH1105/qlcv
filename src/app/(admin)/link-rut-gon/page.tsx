// MỚI (17/12/2026) – Link rút gọn sytvl.pages.dev/r/<mã>. Chỉ cán bộ đã đăng nhập QLCV mới tạo được
// (layout (admin) chặn người chưa đăng nhập); quyền từng thao tác kiểm tra trong src/lib/actions/link-rut-gon.ts.
import { Metadata } from "next";
import LinkRutGonBoard from "@/components/link-rut-gon/LinkRutGonBoard";

export const metadata: Metadata = {
  title: "Link rút gọn",
  description: "Rút gọn đường dẫn dài cho giấy mời, khảo sát, đăng ký – kèm mã QR",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Link rút gọn</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Tạo link ngắn dạng sytvl.pages.dev/r/… → admin duyệt → dùng được ngay, có mã QR</p>
      </div>
      <LinkRutGonBoard tabDau={tab} />
    </div>
  );
}
