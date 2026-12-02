import { Metadata } from "next";
import TraCuuLichCongTacBoard from "@/components/lich-vang-mat/TraCuuLichCongTacBoard";

export const metadata: Metadata = {
  title: "Tra cứu lịch công tác",
  description: "Xem ai đi công tác, nghỉ phép, học tập trong tuần theo phòng hoặc theo cá nhân",
};

export default function Page() {
  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-gray-800 dark:text-white/90">Tra cứu lịch công tác</h1>
      <TraCuuLichCongTacBoard />
    </div>
  );
}
