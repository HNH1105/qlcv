"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Khung bản đồ Google Maps (xem trước trong form / hộp duyệt của QLCV).
// Dạng "Nhúng bản đồ" → hiện khung bản đồ; link thường → chỉ hiện nút Mở / Chỉ đường.
// ==========================================================================================

import { linkChiDuong, linkMoBanDo, nhungBanDo } from "@/lib/tai-lieu/ban-do";
// Không import từ ./chung-ui (chung-ui dùng file này) để tránh vòng import
const NUT_NHO =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-200 hover:bg-gray-50 hover:text-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.05]";

export default function KhungBanDo({ url, cao = "h-56" }: { url: string; cao?: string }) {
  const nhung = nhungBanDo(url);
  const chiDuong = linkChiDuong(url);
  const mo = linkMoBanDo(url);
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800">
      {nhung ? (
        <iframe
          src={nhung}
          title="Bản đồ"
          className={`block w-full ${cao} bg-gray-50 dark:bg-gray-900`}
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <div className="bg-gray-50 px-3 py-2.5 text-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
          Link Google Maps thường – Google không cho nhúng loại này, trang công khai sẽ hiện nút &quot;Mở Google Maps&quot; / &quot;Chỉ đường&quot;. Muốn
          hiện khung bản đồ: Google Maps → Chia sẻ → <b>Nhúng bản đồ</b> → Sao chép HTML.
        </div>
      )}
      {(mo || chiDuong) && (
        <div className="flex flex-wrap gap-1.5 border-t border-gray-200 px-3 py-2 dark:border-gray-800">
          {mo && (
            <a href={mo} target="_blank" rel="noopener noreferrer" className={NUT_NHO}>
              Mở Google Maps ↗
            </a>
          )}
          {chiDuong && chiDuong !== mo && (
            <a href={chiDuong} target="_blank" rel="noopener noreferrer" className={NUT_NHO}>
              Chỉ đường ↗
            </a>
          )}
        </div>
      )}
    </div>
  );
}
