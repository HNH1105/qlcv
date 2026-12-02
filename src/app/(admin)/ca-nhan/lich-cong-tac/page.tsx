import { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import LichCongTacCaNhanBoard from "@/components/lich-vang-mat/LichCongTacCaNhanBoard";

export const metadata: Metadata = {
  title: "Lịch công tác",
  description: "Nhập lịch công tác, nghỉ phép, học tập của cá nhân theo tuần",
};

export default function CaNhanLichCongTacPage() {
  return (
    <div>
      <PageBreadcrumb pageTitle="Lịch công tác" />
      <LichCongTacCaNhanBoard />
    </div>
  );
}
