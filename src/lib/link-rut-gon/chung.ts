// ==========================================================================================
// MỚI (17/12/2026) – LINK RÚT GỌN sytvl.pages.dev/r/<mã>: hàm & kiểu dùng chung (client + server).
// File THUẦN (không import prisma / next). Server Action luôn kiểm tra lại bằng các hàm này.
// Bảng: link_rut_gon (cuối prisma/schema.prisma + migration 20261217110100_link_rut_gon).
// ==========================================================================================

import { homNayVN, type NguoiGon, type TabTaiLieu, type TrangThaiTaiLieuKey } from "@/lib/tai-lieu/chung";

export type { NguoiGon, TrangThaiTaiLieuKey };
export type TabLink = TabTaiLieu;
export type HanhDongLink = "nhap" | "gui" | "dang";

export const GIOI_HAN_LINK = { tieuDe: 200, dich: 2000, maMin: 3, maMax: 40, yKien: 500, soNgayHanToiDa: 3660 } as const;

// Mã tự sinh: 5 ký tự chữ thường + số, bỏ i l o 0 1 (dễ nhầm khi đọc / gõ tay) → 31^5 ≈ 28 triệu mã
export const BANG_CHU_LINK = "abcdefghjkmnpqrstuvwxyz23456789";
export const DO_DAI_MA_TU_SINH = 5;
export const RE_MA_LINK = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function sinhMaLink(): string {
  const n = BANG_CHU_LINK.length;
  const gioiHan = 256 - (256 % n);
  let out = "";
  while (out.length < DO_DAI_MA_TU_SINH) {
    const buf = new Uint8Array(16);
    globalThis.crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < gioiHan && out.length < DO_DAI_MA_TU_SINH) out += BANG_CHU_LINK[b % n];
    }
  }
  return out;
}

export function laMaLink(s: unknown): s is string {
  return typeof s === "string" && s.length >= GIOI_HAN_LINK.maMin && s.length <= GIOI_HAN_LINK.maMax && RE_MA_LINK.test(s);
}

/** "Hội nghị 2027" → "hoi-nghi-2027" (bỏ dấu, chữ thường, khoảng trắng → "-") */
export function chuanHoaMa(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function duongDanLink(goc: string, ma: string): string {
  return `${goc.replace(/\/+$/, "")}/r/${ma}`;
}

/**
 * Kiểm tra địa chỉ đích. goc = địa chỉ trang công khai (TAI_LIEU_URL) để chặn link trỏ vòng.
 * canhBao (không chặn): đích là 1 tài liệu trên trang công khai → nên dùng link sẵn có của tài liệu.
 */
export function kiemTraDich(vao: unknown, goc: string | null): { ok: true; url: string; canhBao: string | null } | { ok: false; loi: string } {
  const s = typeof vao === "string" ? vao.trim() : "";
  if (!s) return { ok: false, loi: "Dán địa chỉ đích (link dài cần rút gọn)." };
  if (s.length > GIOI_HAN_LINK.dich) return { ok: false, loi: `Địa chỉ đích dài quá ${GIOI_HAN_LINK.dich} ký tự.` };
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { ok: false, loi: "Địa chỉ đích không đúng dạng, phải bắt đầu bằng https://" };
  }
  if (u.protocol !== "https:") return { ok: false, loi: "Địa chỉ đích phải bắt đầu bằng https:// (an toàn)." };
  if (u.username || u.password) return { ok: false, loi: "Địa chỉ đích không được chứa tên đăng nhập / mật khẩu." };
  const host = u.hostname.toLowerCase();
  if (!host.includes(".") || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) {
    return { ok: false, loi: "Địa chỉ đích phải là tên miền (VD https://soyte.vinhlong.gov.vn/…)." };
  }
  const url = u.toString();
  if (/\s/.test(url)) return { ok: false, loi: "Địa chỉ đích không được có khoảng trắng." };

  let canhBao: string | null = null;
  const hostGoc = (() => {
    try {
      return goc ? new URL(goc).hostname.toLowerCase() : null;
    } catch {
      return null;
    }
  })();
  if (hostGoc && host === hostGoc) {
    if (u.pathname === "/r" || u.pathname.startsWith("/r/")) return { ok: false, loi: "Không rút gọn 1 link rút gọn khác (sẽ thành vòng lặp)." };
    const m = u.pathname.match(/^\/tai-lieu\/(?:[a-z-]+\/)?([A-Za-z0-9]{8,9})(?:\/|$)/);
    if (m) {
      canhBao = `Đây là tài liệu trên trang công khai – tài liệu đã có link ngắn sẵn ${hostGoc}/tai-lieu/${m[1].toUpperCase()} và mã QR riêng, không cần tạo thêm.`;
    }
  }
  return { ok: true, url, canhBao };
}

/** Hạn dùng: người dùng chọn NGÀY cuối (giờ VN) → lưu thời điểm 00:00 ngày hôm sau (giờ VN) = 17:00 UTC ngày đó */
export function ngayHetHanSangDate(ngay: string): Date {
  return new Date(`${ngay}T17:00:00.000Z`);
}

export function dateSangNgayHetHan(iso: string | null): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : homNayVN(new Date(t - 1));
}

export type LinkRow = {
  id: number;
  ma: string;
  tieuDe: string;
  dich: string;
  dichChoDuyet: string | null;
  dangBat: boolean;
  hetHan: string | null; // ISO
  ngayHetHan: string | null; // "YYYY-MM-DD" giờ VN (ngày cuối còn dùng được)
  soLanMo: number;
  moLanCuoi: string | null;
  trangThai: TrangThaiTaiLieuKey;
  nguoiTao: NguoiGon;
  taoLuc: string;
  nguoiCapNhat: NguoiGon | null;
  capNhatLuc: string;
  nguoiDuyet: NguoiGon | null;
  duyetLuc: string | null;
  yKienDuyet: string | null;
  xoaLuc: string | null;
};

export type TinhTrangLink = "nhap" | "cho-duyet" | "tra-lai" | "dang-chay" | "tam-tat" | "het-han";

export function tinhTrangLink(r: Pick<LinkRow, "trangThai" | "dangBat" | "hetHan">, now = Date.now()): TinhTrangLink {
  if (r.trangThai === "NHAP") return "nhap";
  if (r.trangThai === "CHO_DUYET") return "cho-duyet";
  if (r.trangThai === "TRA_LAI") return "tra-lai";
  if (!r.dangBat) return "tam-tat";
  if (r.hetHan && new Date(r.hetHan).getTime() <= now) return "het-han";
  return "dang-chay";
}

export const TINH_TRANG_LINK: Record<TinhTrangLink, { ten: string; nhan: string }> = {
  nhap: { ten: "Nháp", nhan: "bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-300" },
  "cho-duyet": { ten: "Chờ duyệt", nhan: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" },
  "tra-lai": { ten: "Bị trả lại", nhan: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400" },
  "dang-chay": { ten: "Đang chạy", nhan: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400" },
  "tam-tat": { ten: "Tạm tắt", nhan: "bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-400" },
  "het-han": { ten: "Hết hạn", nhan: "bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-400" },
};

export type QuyenLink = {
  xem: boolean;
  sua: boolean;
  doiMa: boolean;
  duyet: boolean; // link mới chờ duyệt HOẶC đích mới chờ duyệt
  traLai: boolean;
  batTat: boolean;
  xoa: boolean;
  khoiPhuc: boolean;
  maQr: boolean;
};

export function quyenLink(
  u: { maNV: string; isAdmin: boolean },
  r: { nguoiTao: string; trangThai: TrangThaiTaiLieuKey; xoaLuc: string | null; dichChoDuyet: string | null }
): QuyenLink {
  const admin = u.isAdmin;
  const laChu = r.nguoiTao === u.maNV;
  const khong: QuyenLink = { xem: admin || laChu, sua: false, doiMa: false, duyet: false, traLai: false, batTat: false, xoa: false, khoiPhuc: false, maQr: false };
  if (r.xoaLuc) return { ...khong, khoiPhuc: admin };
  const daChay = r.trangThai === "DA_DANG";
  const coViecDuyet = r.trangThai === "CHO_DUYET" || (daChay && !!r.dichChoDuyet);
  return {
    ...khong,
    sua: admin || laChu,
    doiMa: (admin || laChu) && !daChay, // đã chạy (có thể đã in QR) thì không đổi mã
    duyet: admin && coViecDuyet,
    traLai: admin && coViecDuyet,
    batTat: (admin || laChu) && daChay,
    xoa: admin || (laChu && !daChay),
    maQr: daChay ? admin || laChu : admin,
  };
}
