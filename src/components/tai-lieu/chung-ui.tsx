"use client";

// ==========================================================================================
// TÍNH NĂNG MỚI – Tài liệu họp / tập huấn: các mảnh giao diện dùng chung (nhãn, biểu tượng link,
// khung xem trước giống trang công khai). Không dùng ở tính năng cũ nào.
// ==========================================================================================

import { useState } from "react";
import KhungBanDo from "./BanDo"; // MỚI 17/12/2026 – bản đồ Google Maps
import {
  KIEU_LINK,
  LOAI_SU_KIEN,
  TRANG_THAI_TAI_LIEU,
  moTaThoiGian,
  phanTichLink,
  urlNhung,
  type KieuLink,
  type LoaiSuKienKey,
  type MucTaiLieu,
  type NoiDungTaiLieu,
  type TrangThaiTaiLieuKey,
} from "@/lib/tai-lieu/chung";

export const INPUT_GOC =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
export const INPUT = `h-11 ${INPUT_GOC}`;
export const NHAN = "mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300";
export const NUT_CHINH =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-brand-300";
export const NUT_PHU =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]";
export const NUT_NHO =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-200 hover:bg-gray-50 hover:text-gray-800 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.05]";

export function XoayTron({ trang = false }: { trang?: boolean }) {
  return (
    <span
      className={`inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 ${
        trang ? "border-white/70 border-t-transparent" : "border-gray-300 border-t-brand-500"
      }`}
    />
  );
}

export function NhanLoai({ loai }: { loai: LoaiSuKienKey }) {
  const L = LOAI_SU_KIEN[loai];
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${L.nhan}`}>{L.ten}</span>;
}

export function NhanTrangThai({ trangThai, congKhai }: { trangThai: TrangThaiTaiLieuKey; congKhai: boolean }) {
  const T = TRANG_THAI_TAI_LIEU[trangThai];
  if (trangThai === "DA_DANG") {
    return (
      <span
        className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
          congKhai
            ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400"
            : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400"
        }`}
        title={congKhai ? "Hiện trên trang danh sách và mở được bằng QR" : "Không hiện trên danh sách, chỉ ai có QR / link mới xem được"}
      >
        Đã đăng · {congKhai ? "Công khai" : "Không công khai"}
      </span>
    );
  }
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${T.nhan}`}>{T.ten}</span>;
}

/** Biểu tượng nhỏ theo kiểu link (Docs / Sheets / Slides / PDF Drive / Thư mục / Video / Link) */
export function BieuTuongLink({ url, video = false, className = "h-5 w-5" }: { url: string; video?: boolean; className?: string }) {
  const kieu: KieuLink = video && phanTichLink(url).kieu === "drive-file" ? "youtube" : phanTichLink(url).kieu;
  const mau = KIEU_LINK[kieu].mau;
  const chung = { className: `${className} shrink-0 ${mau}`, fill: "none", stroke: "currentColor", strokeWidth: 1.8, viewBox: "0 0 24 24" } as const;
  switch (kieu) {
    case "docs":
      return (
        <svg {...chung} aria-hidden="true">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h6M9 9h2" />
        </svg>
      );
    case "sheets":
      return (
        <svg {...chung} aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M4 9h16M4 15h16M10 9v12" />
        </svg>
      );
    case "slides":
      return (
        <svg {...chung} aria-hidden="true">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M12 16v4M8 20h8" />
        </svg>
      );
    case "drive-folder":
      return (
        <svg {...chung} aria-hidden="true">
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...chung} aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="m10 9 5 3-5 3z" fill="currentColor" />
        </svg>
      );
    case "drive-file":
      return (
        <svg {...chung} aria-hidden="true">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
        </svg>
      );
    default:
      return (
        <svg {...chung} aria-hidden="true">
          <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
          <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        </svg>
      );
  }
}

export function moTaLoaiLink(m: MucTaiLieu): string {
  if (m.loai === "video") return "Video ghi hình";
  if (m.loai === "link") return "Liên kết";
  return KIEU_LINK[phanTichLink(m.url).kieu].ten;
}

/** 1 dòng tài liệu có nút Xem (mở khung nhúng ngay dưới) + Mở (tab mới) */
export function DongTaiLieu({ m, mau }: { m: MucTaiLieu; mau?: "them" | "bo" | "doi" }) {
  const [mo, setMo] = useState(false);
  const nhung = urlNhung(m.url, m.loai);
  const vien =
    mau === "them"
      ? "border-success-300 bg-success-50/60 dark:border-success-500/40 dark:bg-success-500/10"
      : mau === "bo"
        ? "border-error-300 bg-error-50/60 dark:border-error-500/40 dark:bg-error-500/10"
        : mau === "doi"
          ? "border-warning-300 bg-warning-50/60 dark:border-warning-500/40 dark:bg-warning-500/10"
          : "border-gray-200 dark:border-gray-800";
  return (
    <div className={`rounded-lg border ${vien}`}>
      <div className="flex items-center gap-3 px-3 py-2.5">
        <BieuTuongLink url={m.url} video={m.loai === "video"} />
        <div className="min-w-0 flex-1">
          <div className={`truncate text-sm font-medium text-gray-800 dark:text-white/90 ${mau === "bo" ? "line-through" : ""}`}>{m.ten}</div>
          <div className="truncate text-xs text-gray-500 dark:text-gray-400">
            {moTaLoaiLink(m)} · {m.url}
          </div>
        </div>
        {nhung && mau !== "bo" && (
          <button type="button" onClick={() => setMo((x) => !x)} className={NUT_NHO}>
            {mo ? "Đóng" : "Xem"}
          </button>
        )}
        <a href={m.url} target="_blank" rel="noopener noreferrer" className={NUT_NHO}>
          Mở ↗
        </a>
      </div>
      {mo && nhung && (
        <div className="border-t border-gray-200 p-2 dark:border-gray-800">
          <iframe
            src={nhung}
            title={m.ten}
            className="h-[420px] w-full rounded-md bg-gray-50 dark:bg-gray-900"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <p className="mt-1 text-xs text-gray-400">
            Khung không hiện tài liệu? File Drive cần chia sẻ &quot;Bất kỳ ai có đường liên kết – Người xem&quot;.
          </p>
        </div>
      )}
    </div>
  );
}

/** Xem trước giống trang công khai (dùng trong hộp duyệt) */
export function XemTruocTaiLieu({ nd }: { nd: NoiDungTaiLieu }) {
  const video = nd.taiLieu.filter((m) => m.loai === "video");
  const vanBan = nd.taiLieu.filter((m) => m.loai !== "video");
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <NhanLoai loai={nd.loai} />
          {video.length > 0 && (
            <span className="rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400">
              ▶ Có ghi hình
            </span>
          )}
        </div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{nd.tieuDe}</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {moTaThoiGian(nd.tuNgay, nd.denNgay, nd.gio)}
          {nd.diaDiem ? ` · ${nd.diaDiem}` : ""}
        </p>
        {nd.noiDung && (
          <p className="mt-3 whitespace-pre-line rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-white/[0.03] dark:text-gray-300">
            {nd.noiDung}
          </p>
        )}
      </div>
      {video.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Video ghi hình</div>
          {video.map((m, i) => (
            <DongTaiLieu key={`v${i}`} m={m} />
          ))}
        </div>
      )}
      {/* MỚI 17/12/2026 – bản đồ */}
      {nd.banDo && (
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Bản đồ</div>
          <KhungBanDo url={nd.banDo} cao="h-48" />
        </div>
      )}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tài liệu ({vanBan.length})</div>
        {vanBan.length === 0 && <p className="text-sm text-gray-400">Chưa có tài liệu.</p>}
        {vanBan.map((m, i) => (
          <DongTaiLieu key={`d${i}`} m={m} />
        ))}
      </div>
    </div>
  );
}
