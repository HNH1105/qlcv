"use client";
// ==========================================================================================
// TÍNH NĂNG MỚI – Dải thông báo chạy chữ (hiện ngay dưới thanh đầu trang QLCV; dùng lại ở trang
// cấu hình để xem trước).
//   - Chữ chạy từ phải sang trái; rê chuột / chọn bằng bàn phím thì dừng để đọc.
//   - Nhiều thông báo chạy nối nhau, cách bằng dấu •. Có mức Khẩn → cả dải nền đỏ chữ trắng.
//   - Tự ẩn / hiện đúng khung giờ (kiểm tra lại mỗi 30 giây), không cần tải lại trang.
//   - Máy bật "giảm chuyển động" → chữ đứng yên, xuống dòng bình thường.
// ==========================================================================================
import { Fragment, useEffect, useRef, useState } from "react";
import { TOC_DO_TB, type ThongBaoChayHien } from "@/lib/thong-bao-chay/chung";
import styles from "./DaiThongBaoChay.module.css";

function dangTrongGio(m: ThongBaoChayHien, now: number): boolean {
  if (m.batDau && new Date(m.batDau).getTime() > now) return false;
  if (m.ketThuc && new Date(m.ketThuc).getTime() <= now) return false;
  return true;
}

export default function DaiThongBaoChay({
  ds,
  mocGio,
  xemTruoc = false,
}: {
  ds: ThongBaoChayHien[];
  /** Thời điểm máy chủ dựng trang (ms) – để lần hiển thị đầu khớp với HTML máy chủ */
  mocGio?: number;
  /** true = khung xem trước trong trang cấu hình (bỏ qua khung giờ) */
  xemTruoc?: boolean;
}) {
  const [now, setNow] = useState<number | null>(mocGio ?? null);
  useEffect(() => {
    if (xemTruoc) return;
    const capNhat = () => setNow(Date.now());
    capNhat();
    const hen = window.setInterval(capNhat, 30_000);
    return () => window.clearInterval(hen);
  }, [xemTruoc]);

  const hien = xemTruoc ? ds : now === null ? [] : ds.filter((m) => dangTrongGio(m, now));
  const khan = hien.some((m) => m.muc === "KHAN");
  const pxGiay = Math.min(...hien.map((m) => TOC_DO_TB[m.tocDo]?.pxGiay ?? 75), 999);

  // Thời gian chạy hết 1 vòng = (bề ngang khung + bề dài chữ) / tốc độ
  const khungRef = useRef<HTMLDivElement>(null);
  const chuRef = useRef<HTMLDivElement>(null);
  const [tg, setTg] = useState(20);
  const khoa = hien.map((m) => `${m.id}:${m.noiDung}:${m.tocDo}`).join("|");
  useEffect(() => {
    const chu = chuRef.current;
    if (!chu) return;
    const tinh = () => setTg(Math.max(6, chu.offsetWidth / pxGiay));
    tinh();
    const ro = new ResizeObserver(tinh);
    if (khungRef.current) ro.observe(khungRef.current);
    return () => ro.disconnect();
  }, [khoa, pxGiay]);

  if (hien.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Thông báo"
      className={`flex items-stretch text-sm font-semibold ${
        khan
          ? "bg-red-600 text-white"
          : "border-y border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
      }`}
    >
      <div className={`flex shrink-0 items-center gap-1.5 px-3 text-xs font-bold uppercase tracking-wide ${khan ? "bg-red-700 text-white" : "bg-red-600 text-white"}`}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
        </svg>
        <span className="hidden sm:inline">Thông báo</span>
      </div>
      <div ref={khungRef} className={`${styles.khung} min-w-0 flex-1`}>
        <div ref={chuRef} className={styles.chu} style={{ "--tg": `${tg}s` } as React.CSSProperties}>
          {hien.map((m, i) => (
            <Fragment key={m.id}>
              {i > 0 && (
                <span className="mx-8 opacity-60" aria-hidden="true">
                  •
                </span>
              )}
              {m.muc === "KHAN" && (
                <span className={`mr-2 rounded px-1.5 py-0.5 text-[11px] font-bold ${khan ? "bg-white text-red-700" : "bg-red-600 text-white"}`}>KHẨN</span>
              )}
              {m.lienKet ? (
                <a href={m.lienKet} target="_blank" rel="noopener noreferrer" className="underline decoration-1 underline-offset-4 hover:decoration-2">
                  {m.noiDung}
                </a>
              ) : (
                <span>{m.noiDung}</span>
              )}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
