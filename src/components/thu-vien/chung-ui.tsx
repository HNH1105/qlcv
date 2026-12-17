"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Thư viện "Hướng dẫn & phần mềm": nhãn + xem trước (dùng trong QLCV).
// Dùng lại kiểu nút / ô nhập / dòng link của tài liệu họp (components/tai-lieu/chung-ui.tsx).
// ==========================================================================================

import { DongTaiLieu } from "@/components/tai-lieu/chung-ui";
import {
  CAM_KET_BAO_MAT,
  CHU_DE,
  GHI_CHU_CHUYEN_MON,
  NHOM_THU_VIEN,
  moTaDoiTuong,
  type ChuDeThuVienKey,
  type NhomThuVienKey,
  type NoiDungThuVien,
} from "@/lib/thu-vien/chung";

export function NhanNhom({ nhom }: { nhom: NhomThuVienKey }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${NHOM_THU_VIEN[nhom].nhan}`}>{NHOM_THU_VIEN[nhom].ngan}</span>;
}

export function NhanChuDe({ chuDe }: { chuDe: ChuDeThuVienKey }) {
  return (
    <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-white/[0.06] dark:text-gray-300">
      {CHU_DE[chuDe].ten}
    </span>
  );
}

/** Ô tick bắt buộc trước khi gửi / đăng (y tế: không đưa thông tin người bệnh, tài khoản lên trang công khai) */
export function OCamKet({ checked, onChange, loi }: { checked: boolean; onChange: (v: boolean) => void; loi?: boolean }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${
        loi && !checked
          ? "border-error-300 bg-error-50 text-error-700 dark:border-error-500/40 dark:bg-error-500/10 dark:text-error-400"
          : "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-300"
      }`}
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-brand-500" />
      <span>
        <b>Tôi xác nhận:</b> {CAM_KET_BAO_MAT} <span className="text-error-500">*</span>
        <span className="block text-xs opacity-75">Trang công khai ai cũng xem được. Chỉ bắt buộc khi Gửi duyệt / Đăng / Lưu bài đã đăng.</span>
      </span>
    </label>
  );
}

/** Xem trước giống trang công khai (dùng trong hộp duyệt) */
export function XemTruocThuVien({ nd }: { nd: NoiDungThuVien }) {
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <NhanNhom nhom={nd.nhom} />
          <NhanChuDe chuDe={nd.chuDe} />
          {nd.phienBan && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-white/[0.06] dark:text-gray-400">Phiên bản {nd.phienBan}</span>}
        </div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{nd.tieuDe}</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Dành cho: {moTaDoiTuong(nd.doiTuong)}
          {nd.donViBienSoan ? ` · Biên soạn: ${nd.donViBienSoan}` : ""}
        </p>
        {nd.noiDung && (
          <p className="mt-3 whitespace-pre-line rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-white/[0.03] dark:text-gray-300">{nd.noiDung}</p>
        )}
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tài liệu / file ({nd.taiLieu.length})</div>
        {nd.taiLieu.length === 0 && <p className="text-sm text-gray-400">Chưa có link.</p>}
        {nd.taiLieu.map((m, i) => (
          <DongTaiLieu key={i} m={m} />
        ))}
      </div>
      <p className="text-xs text-gray-400">{GHI_CHU_CHUYEN_MON}</p>
    </div>
  );
}
