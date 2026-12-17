// ==========================================================================================
// ==========  TÍNH NĂNG MỚI – TÀI LIỆU TẬP HUẤN / CUỘC HỌP (QR) — HÀM DÙNG CHUNG  ==========
// ==========================================================================================
// File THUẦN (không import prisma / next / server-only) — dùng được ở cả component client và
// Server Action. Server Action LUÔN kiểm tra lại bằng chính các hàm này, không tin dữ liệu client.
//
// Quy ước ngày: chuỗi "YYYY-MM-DD" (ngày lịch, không giờ) giống tính năng Lịch công tác.
// Bảng: tai_lieu_su_kien (xem prisma/schema.prisma cuối file + migration 20261216090000).

import { docBanDo } from "./ban-do"; // MỚI 17/12/2026 – bản đồ Google Maps

export type LoaiSuKienKey = "TAP_HUAN" | "HOP" | "HOI_NGHI" | "KHAC";
export type TrangThaiTaiLieuKey = "NHAP" | "CHO_DUYET" | "TRA_LAI" | "DA_DANG";
export type LoaiLink = "drive" | "video" | "link";
export type MucTaiLieu = { ten: string; url: string; loai: LoaiLink };
export type TabTaiLieu = "cua-toi" | "cho-duyet" | "tat-ca" | "da-xoa";
export type HanhDongLuu = "nhap" | "gui" | "dang";

export const LOAI_SU_KIEN_KEYS: LoaiSuKienKey[] = ["TAP_HUAN", "HOP", "HOI_NGHI", "KHAC"];

export const LOAI_SU_KIEN: Record<
  LoaiSuKienKey,
  { ten: string; slug: string; nhan: string; chip: string }
> = {
  TAP_HUAN: {
    ten: "Tập huấn",
    slug: "tap-huan",
    nhan: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
    chip: "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  },
  HOP: {
    ten: "Cuộc họp",
    slug: "hop",
    nhan: "bg-[#ECFDF3] text-[#027A48] dark:bg-[#12B76A]/15 dark:text-[#6CE9A6]",
    chip: "border-[#12B76A] bg-[#ECFDF3] text-[#027A48] dark:bg-[#12B76A]/15 dark:text-[#6CE9A6]",
  },
  HOI_NGHI: {
    ten: "Hội nghị – Hội thảo",
    slug: "hoi-nghi",
    nhan: "bg-[#FEF0C7] text-[#93370D] dark:bg-[#F79009]/15 dark:text-[#FEC84B]",
    chip: "border-[#F79009] bg-[#FEF0C7] text-[#93370D] dark:bg-[#F79009]/15 dark:text-[#FEC84B]",
  },
  KHAC: {
    ten: "Khác",
    slug: "khac",
    nhan: "bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-300",
    chip: "border-gray-500 bg-gray-100 text-gray-800 dark:bg-white/[0.06] dark:text-gray-200",
  },
};

export const TRANG_THAI_TAI_LIEU: Record<TrangThaiTaiLieuKey, { ten: string; nhan: string }> = {
  NHAP: { ten: "Nháp", nhan: "bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-300" },
  CHO_DUYET: { ten: "Chờ duyệt", nhan: "bg-[#F4F3FF] text-[#5925DC] dark:bg-[#7A5AF8]/15 dark:text-[#BDB4FE]" },
  TRA_LAI: { ten: "Trả lại", nhan: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400" },
  DA_DANG: { ten: "Đã đăng", nhan: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400" },
};

export const GIOI_HAN = {
  tieuDe: 300,
  diaDiem: 200,
  noiDung: 5000,
  tenLink: 200,
  url: 1000,
  soLink: 30,
  yKien: 500,
} as const;

/** Bản ghi đã xoá giữ bao nhiêu ngày rồi xoá hẳn */
export const SO_NGAY_GIU_BAN_XOA = 90;

// ------------------------------------------------------------------------------------------
// NGÀY
// ------------------------------------------------------------------------------------------
const MOT_NGAY = 86400000;
const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;
const RE_GIO = /^([01]\d|2[0-3]):[0-5]\d$/;

export function laChuoiNgay(s: unknown): s is string {
  if (typeof s !== "string" || !RE_NGAY.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function laGio(s: unknown): s is string {
  return typeof s === "string" && RE_GIO.test(s);
}

/** "YYYY-MM-DD" → số ngày kể từ 1970-01-01 */
export function toN(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MOT_NGAY);
}

/** Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
export function homNayVN(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** "YYYY-MM-DD" → "dd/mm/yyyy" */
export function ngayVN(s: string | null | undefined): string {
  if (!s || !laChuoiNgay(s)) return "";
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}

/** Thời điểm ISO → "HH:mm dd/mm/yyyy" giờ Việt Nam */
export function thoiDiemVN(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("hour")}:${g("minute")} ${g("day")}/${g("month")}/${g("year")}`;
}

/** "16/12/2026" · "16–17/12/2026" · "30/12/2026 – 02/01/2027", kèm " · 08:00" nếu có giờ */
export function moTaThoiGian(tuNgay: string, denNgay: string | null, gio: string | null): string {
  let s = ngayVN(tuNgay);
  if (denNgay && denNgay !== tuNgay && laChuoiNgay(denNgay)) {
    if (denNgay.slice(0, 7) === tuNgay.slice(0, 7)) s = `${tuNgay.slice(8, 10)}–${ngayVN(denNgay)}`;
    else s = `${ngayVN(tuNgay)} – ${ngayVN(denNgay)}`;
  }
  return gio ? `${s} · ${gio}` : s;
}

// ------------------------------------------------------------------------------------------
// MÃ QR – 8 ký tự, bỏ các ký tự dễ đọc nhầm (0/O, 1/I/L). Khớp CHECK chk_tlsk_ma trong migration.
// ------------------------------------------------------------------------------------------
export const BANG_CHU_MA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const RE_MA = /^[A-HJKMNP-Z2-9]{8}$/;

export function laMaHopLe(s: unknown): s is string {
  return typeof s === "string" && RE_MA.test(s);
}

/** Sinh mã ngẫu nhiên bằng crypto (có ở Node 20+ và mọi trình duyệt), không lệch phân bố */
export function sinhMa(): string {
  const n = BANG_CHU_MA.length; // 31
  const gioiHan = 256 - (256 % n); // bỏ các byte ≥ 248 để mỗi ký tự có xác suất như nhau
  let out = "";
  while (out.length < 8) {
    const buf = new Uint8Array(16);
    globalThis.crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < gioiHan && out.length < 8) out += BANG_CHU_MA[b % n];
    }
  }
  return out;
}

/** Đường dẫn công khai (đích của QR): <gốc>/tai-lieu/<loại>/<mã> */
export function duongDanCongKhai(goc: string, loai: LoaiSuKienKey, ma: string): string {
  return `${goc.replace(/\/+$/, "")}/tai-lieu/${LOAI_SU_KIEN[loai].slug}/${ma}`;
}

// ------------------------------------------------------------------------------------------
// NHẬN DIỆN LINK & NHÚNG — khớp mục 8 của bản thiết kế. Chỉ nhúng tên miền Google / YouTube.
// ------------------------------------------------------------------------------------------
export type KieuLink = "docs" | "sheets" | "slides" | "drive-file" | "drive-folder" | "youtube" | "khac";

export const KIEU_LINK: Record<KieuLink, { ten: string; mau: string }> = {
  docs: { ten: "Google Docs", mau: "text-[#2563EB]" },
  sheets: { ten: "Google Sheets", mau: "text-[#16A34A]" },
  slides: { ten: "Google Slides", mau: "text-[#D97706]" },
  "drive-file": { ten: "Tệp Google Drive", mau: "text-[#DC2626]" },
  "drive-folder": { ten: "Thư mục Drive", mau: "text-[#CA8A04]" },
  youtube: { ten: "YouTube", mau: "text-[#DC2626]" },
  khac: { ten: "Liên kết", mau: "text-gray-500" },
};

const RE_ID = /^[A-Za-z0-9_-]{10,}$/;
const RE_YT_ID = /^[A-Za-z0-9_-]{11}$/;

function docUrl(s: string): URL | null {
  try {
    return new URL(s);
  } catch {
    return null;
  }
}

export function phanTichLink(url: string): { kieu: KieuLink; id: string | null } {
  const u = docUrl(url.trim());
  if (!u || u.protocol !== "https:") return { kieu: "khac", id: null };
  const host = u.hostname.toLowerCase();
  const p = u.pathname.split("/").filter(Boolean);

  if (host === "docs.google.com") {
    const i = p.indexOf("d");
    const id = i >= 0 ? p[i + 1] : null;
    if (id && RE_ID.test(id)) {
      if (p.includes("document")) return { kieu: "docs", id };
      if (p.includes("spreadsheets")) return { kieu: "sheets", id };
      if (p.includes("presentation")) return { kieu: "slides", id };
    }
    return { kieu: "khac", id: null };
  }
  if (host === "drive.google.com") {
    const iFile = p.indexOf("file");
    if (iFile >= 0 && p[iFile + 1] === "d" && p[iFile + 2] && RE_ID.test(p[iFile + 2])) {
      return { kieu: "drive-file", id: p[iFile + 2] };
    }
    const iFolder = p.indexOf("folders");
    if (iFolder >= 0 && p[iFolder + 1] && RE_ID.test(p[iFolder + 1])) {
      return { kieu: "drive-folder", id: p[iFolder + 1] };
    }
    const idQ = u.searchParams.get("id");
    if ((p[0] === "open" || p[0] === "uc") && idQ && RE_ID.test(idQ)) return { kieu: "drive-file", id: idQ };
    return { kieu: "khac", id: null };
  }
  if (host === "youtu.be") {
    const id = p[0];
    return id && RE_YT_ID.test(id) ? { kieu: "youtube", id } : { kieu: "khac", id: null };
  }
  if (host === "youtube.com" || host === "www.youtube.com" || host === "m.youtube.com") {
    const v = u.searchParams.get("v");
    if (p[0] === "watch" && v && RE_YT_ID.test(v)) return { kieu: "youtube", id: v };
    if ((p[0] === "live" || p[0] === "shorts" || p[0] === "embed") && p[1] && RE_YT_ID.test(p[1])) {
      return { kieu: "youtube", id: p[1] };
    }
  }
  return { kieu: "khac", id: null };
}

/** Loại gợi ý khi vừa dán link */
export function goiYLoaiLink(url: string): LoaiLink {
  const { kieu } = phanTichLink(url);
  if (kieu === "youtube") return "video";
  if (kieu === "khac") return "link";
  return "drive";
}

/** Loại link có hợp với URL không (drive / video chỉ nhận đúng mẫu Google / YouTube) */
export function loaiHopLe(url: string, loai: LoaiLink): boolean {
  const { kieu } = phanTichLink(url);
  if (loai === "link") return true;
  if (loai === "video") return kieu === "youtube" || kieu === "drive-file";
  return kieu === "docs" || kieu === "sheets" || kieu === "slides" || kieu === "drive-file" || kieu === "drive-folder";
}

/** URL khung nhúng (chỉ Google / YouTube). null = không nhúng được, chỉ "Mở". */
export function urlNhung(url: string, loai: LoaiLink): string | null {
  if (loai === "link") return null;
  const { kieu, id } = phanTichLink(url);
  if (!id) return null;
  switch (kieu) {
    case "docs":
      return `https://docs.google.com/document/d/${id}/preview`;
    case "sheets":
      return `https://docs.google.com/spreadsheets/d/${id}/preview`;
    case "slides":
      return `https://docs.google.com/presentation/d/${id}/preview`;
    case "drive-file":
      return `https://drive.google.com/file/d/${id}/preview`;
    case "drive-folder":
      return `https://drive.google.com/embeddedfolderview?id=${id}#list`;
    case "youtube":
      return `https://www.youtube-nocookie.com/embed/${id}`;
    default:
      return null;
  }
}

// ------------------------------------------------------------------------------------------
// NỘI DUNG & KIỂM TRA
// ------------------------------------------------------------------------------------------
export type NoiDungTaiLieu = {
  loai: LoaiSuKienKey;
  tieuDe: string;
  tuNgay: string;
  denNgay: string | null;
  gio: string | null;
  diaDiem: string | null;
  noiDung: string | null;
  taiLieu: MucTaiLieu[];
  banDo: string | null; // MỚI 17/12/2026 – bản đồ Google Maps (link nhúng / link thường), null = không có
};

function motDong(s: unknown): string {
  return typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "";
}

function nhieuDong(s: unknown): string {
  if (typeof s !== "string") return "";
  return s
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((d) => d.replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Chuẩn hoá + kiểm tra 1 link. Trả lỗi dễ hiểu (kèm số thứ tự) nếu sai. */
export function chuanHoaMuc(m: unknown, stt: number): { ok: true; muc: MucTaiLieu } | { ok: false; loi: string } {
  const o = (m ?? {}) as Record<string, unknown>;
  const ten = motDong(o.ten);
  const url = typeof o.url === "string" ? o.url.trim() : "";
  if (!ten) return { ok: false, loi: `Tài liệu số ${stt}: chưa nhập tên.` };
  if (ten.length > GIOI_HAN.tenLink) return { ok: false, loi: `Tài liệu số ${stt}: tên dài quá ${GIOI_HAN.tenLink} ký tự.` };
  if (!url) return { ok: false, loi: `Tài liệu số ${stt}: chưa dán link.` };
  if (url.length > GIOI_HAN.url) return { ok: false, loi: `Tài liệu số ${stt}: link dài quá ${GIOI_HAN.url} ký tự.` };
  const u = docUrl(url);
  if (!u || u.protocol !== "https:" || !u.hostname.includes(".")) {
    return { ok: false, loi: `Tài liệu số ${stt}: link phải bắt đầu bằng https:// (VD https://drive.google.com/...).` };
  }
  if (u.username || u.password) return { ok: false, loi: `Tài liệu số ${stt}: link không hợp lệ.` };
  const loaiVao = o.loai === "drive" || o.loai === "video" || o.loai === "link" ? (o.loai as LoaiLink) : goiYLoaiLink(url);
  const loai: LoaiLink = loaiHopLe(url, loaiVao) ? loaiVao : goiYLoaiLink(url); // chọn sai loại → dùng loại tự nhận
  return { ok: true, muc: { ten, url: u.toString(), loai } };
}

/** Kiểm tra toàn bộ nội dung nhập. canLink = true khi Gửi duyệt / Đăng (phải có ít nhất 1 link). */
export function kiemTraNoiDung(
  vao: unknown,
  canLink: boolean
): { ok: true; data: NoiDungTaiLieu } | { ok: false; loi: string } {
  const o = (vao ?? {}) as Record<string, unknown>;
  const loai = LOAI_SU_KIEN_KEYS.includes(o.loai as LoaiSuKienKey) ? (o.loai as LoaiSuKienKey) : null;
  if (!loai) return { ok: false, loi: "Chọn loại (Tập huấn / Cuộc họp / Hội nghị – Hội thảo / Khác)." };

  const tieuDe = motDong(o.tieuDe);
  if (!tieuDe) return { ok: false, loi: "Nhập tiêu đề." };
  if (tieuDe.length > GIOI_HAN.tieuDe) return { ok: false, loi: `Tiêu đề dài quá ${GIOI_HAN.tieuDe} ký tự.` };

  if (!laChuoiNgay(o.tuNgay)) return { ok: false, loi: "Chọn ngày (từ ngày)." };
  const tuNgay = o.tuNgay;
  let denNgay: string | null = null;
  if (o.denNgay !== null && o.denNgay !== undefined && o.denNgay !== "") {
    if (!laChuoiNgay(o.denNgay)) return { ok: false, loi: "Đến ngày không hợp lệ." };
    if (toN(o.denNgay) < toN(tuNgay)) return { ok: false, loi: "Đến ngày phải bằng hoặc sau Từ ngày." };
    if (toN(o.denNgay) - toN(tuNgay) > 366) return { ok: false, loi: "Một sự kiện dài tối đa 366 ngày — kiểm tra lại năm." };
    denNgay = o.denNgay === tuNgay ? null : o.denNgay;
  }

  let gio: string | null = null;
  if (o.gio !== null && o.gio !== undefined && o.gio !== "") {
    if (!laGio(o.gio)) return { ok: false, loi: "Giờ phải có dạng HH:mm, VD 08:00." };
    gio = o.gio;
  }

  const diaDiem = motDong(o.diaDiem) || null;
  if (diaDiem && diaDiem.length > GIOI_HAN.diaDiem) return { ok: false, loi: `Địa điểm dài quá ${GIOI_HAN.diaDiem} ký tự.` };

  const noiDung = nhieuDong(o.noiDung) || null;
  if (noiDung && noiDung.length > GIOI_HAN.noiDung) return { ok: false, loi: `Nội dung dài quá ${GIOI_HAN.noiDung} ký tự.` };

  const ds = Array.isArray(o.taiLieu) ? o.taiLieu : [];
  if (ds.length > GIOI_HAN.soLink) return { ok: false, loi: `Tối đa ${GIOI_HAN.soLink} link. Có thể gom file vào 1 thư mục Drive.` };
  const taiLieu: MucTaiLieu[] = [];
  for (let i = 0; i < ds.length; i++) {
    const kq = chuanHoaMuc(ds[i], i + 1);
    if (!kq.ok) return kq;
    taiLieu.push(kq.muc);
  }
  if (canLink && taiLieu.length === 0) return { ok: false, loi: "Thêm ít nhất 1 link tài liệu trước khi gửi / đăng." };

  // MỚI 17/12/2026 – bản đồ Google Maps (không bắt buộc)
  const bd = docBanDo(o.banDo);
  if (!bd.ok) return bd;

  return { ok: true, data: { loai, tieuDe, tuNgay, denNgay, gio, diaDiem, noiDung, taiLieu, banDo: bd.url } };
}

/** Hai bản nội dung có giống hệt nhau không (để biết có "đổi nội dung" thật hay không) */
export function giongNhau(a: NoiDungTaiLieu, b: NoiDungTaiLieu): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Đọc mảng link từ cột JSONB (bỏ phần tử sai dạng) */
export function docDanhSachLink(json: unknown): MucTaiLieu[] {
  if (!Array.isArray(json)) return [];
  const out: MucTaiLieu[] = [];
  for (const m of json) {
    const o = (m ?? {}) as Record<string, unknown>;
    if (typeof o.ten === "string" && typeof o.url === "string") {
      const loai: LoaiLink = o.loai === "drive" || o.loai === "video" ? o.loai : "link";
      out.push({ ten: o.ten, url: o.url, loai });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------
// BẢN SỬA CHỜ DUYỆT (cột ban_sua) — mục 4.4b bản thiết kế
// ------------------------------------------------------------------------------------------
export type BanSua = {
  trangThai: "CHO_DUYET" | "TRA_LAI";
  goc: string; // cap_nhat_luc của bản chính lúc gửi → lệch = admin đã sửa bản chính trong lúc chờ
  nguoiGui: string;
  guiLuc: string;
  yKien: string | null;
  noiDung: NoiDungTaiLieu;
};

export function docBanSua(json: unknown): BanSua | null {
  if (!json || typeof json !== "object" || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  if (o.trangThai !== "CHO_DUYET" && o.trangThai !== "TRA_LAI") return null;
  const nd = kiemTraNoiDung(o.noiDung, false);
  if (!nd.ok) return null;
  return {
    trangThai: o.trangThai,
    goc: typeof o.goc === "string" ? o.goc : "",
    nguoiGui: typeof o.nguoiGui === "string" ? o.nguoiGui : "",
    guiLuc: typeof o.guiLuc === "string" ? o.guiLuc : "",
    yKien: typeof o.yKien === "string" ? o.yKien : null,
    noiDung: nd.data,
  };
}

export type SoSanhBanSua = {
  truong: (keyof Omit<NoiDungTaiLieu, "taiLieu">)[];
  linkThem: MucTaiLieu[];
  linkBo: MucTaiLieu[];
  linkDoi: { cu: MucTaiLieu; moi: MucTaiLieu }[];
  doiThuTu: boolean;
};

export const TEN_TRUONG: Record<keyof Omit<NoiDungTaiLieu, "taiLieu">, string> = {
  loai: "Loại",
  tieuDe: "Tiêu đề",
  tuNgay: "Từ ngày",
  denNgay: "Đến ngày",
  gio: "Giờ",
  diaDiem: "Địa điểm",
  noiDung: "Nội dung",
  banDo: "Bản đồ", // MỚI 17/12/2026
};

export function soSanh(cu: NoiDungTaiLieu, moi: NoiDungTaiLieu): SoSanhBanSua {
  const truong = (Object.keys(TEN_TRUONG) as (keyof typeof TEN_TRUONG)[]).filter((k) => (cu[k] ?? null) !== (moi[k] ?? null));
  const theoUrlCu = new Map(cu.taiLieu.map((m) => [m.url, m]));
  const theoUrlMoi = new Map(moi.taiLieu.map((m) => [m.url, m]));
  const linkThem = moi.taiLieu.filter((m) => !theoUrlCu.has(m.url));
  const linkBo = cu.taiLieu.filter((m) => !theoUrlMoi.has(m.url));
  const linkDoi: { cu: MucTaiLieu; moi: MucTaiLieu }[] = [];
  for (const m of moi.taiLieu) {
    const c = theoUrlCu.get(m.url);
    if (c && (c.ten !== m.ten || c.loai !== m.loai)) linkDoi.push({ cu: c, moi: m });
  }
  const chungCu = cu.taiLieu.filter((m) => theoUrlMoi.has(m.url)).map((m) => m.url);
  const chungMoi = moi.taiLieu.filter((m) => theoUrlCu.has(m.url)).map((m) => m.url);
  return { truong, linkThem, linkBo, linkDoi, doiThuTu: chungCu.join("\n") !== chungMoi.join("\n") };
}

// ------------------------------------------------------------------------------------------
// DỮ LIỆU GỬI CHO GIAO DIỆN QLCV & QUYỀN
// ------------------------------------------------------------------------------------------
export type NguoiGon = { maNV: string; hoTen: string };

export type TaiLieuRow = NoiDungTaiLieu & {
  id: number;
  ma: string;
  trangThai: TrangThaiTaiLieuKey;
  congKhai: boolean;
  dangLuc: string | null;
  doiNoiDungLuc: string | null;
  banSua: BanSua | null;
  nguoiTao: NguoiGon;
  taoLuc: string;
  nguoiCapNhat: NguoiGon | null;
  capNhatLuc: string;
  nguoiDuyet: NguoiGon | null;
  duyetLuc: string | null;
  yKienDuyet: string | null;
  xoaLuc: string | null;
  tenNguoiGuiBanSua: string | null;
};

export function noiDungCua(r: NoiDungTaiLieu): NoiDungTaiLieu {
  return {
    loai: r.loai,
    tieuDe: r.tieuDe,
    tuNgay: r.tuNgay,
    denNgay: r.denNgay,
    gio: r.gio,
    diaDiem: r.diaDiem,
    noiDung: r.noiDung,
    taiLieu: r.taiLieu.map((m) => ({ ten: m.ten, url: m.url, loai: m.loai })),
    banDo: r.banDo ?? null, // MỚI 17/12/2026
  };
}

export type NguoiDungTL = { maNV: string; isAdmin: boolean };

export type QuyenTaiLieu = {
  xem: boolean;
  sua: boolean; // mở form sửa (chuyên viên với bài đã đăng → thành "Gửi bản sửa")
  guiBanSua: boolean;
  huyBanSua: boolean;
  duyet: boolean;
  traLai: boolean;
  duyetBanSua: boolean;
  traLaiBanSua: boolean;
  go: boolean;
  doiCongKhai: boolean;
  xoa: boolean;
  khoiPhuc: boolean;
  maQr: boolean;
};

export function quyenTaiLieu(
  u: NguoiDungTL,
  r: { nguoiTao: string; trangThai: TrangThaiTaiLieuKey; xoaLuc: string | null; banSua: BanSua | null }
): QuyenTaiLieu {
  const admin = u.isAdmin;
  const laChu = r.nguoiTao === u.maNV;
  const khong: QuyenTaiLieu = {
    xem: admin || laChu,
    sua: false,
    guiBanSua: false,
    huyBanSua: false,
    duyet: false,
    traLai: false,
    duyetBanSua: false,
    traLaiBanSua: false,
    go: false,
    doiCongKhai: false,
    xoa: false,
    khoiPhuc: false,
    maQr: false,
  };
  if (r.xoaLuc) return { ...khong, khoiPhuc: admin };
  const daDang = r.trangThai === "DA_DANG";
  return {
    ...khong,
    sua: admin || (laChu && r.trangThai !== "DA_DANG") || (laChu && daDang),
    guiBanSua: !admin && laChu && daDang,
    huyBanSua: !!r.banSua && (admin || laChu),
    duyet: admin && r.trangThai === "CHO_DUYET",
    traLai: admin && r.trangThai === "CHO_DUYET",
    duyetBanSua: admin && r.banSua?.trangThai === "CHO_DUYET",
    traLaiBanSua: admin && r.banSua?.trangThai === "CHO_DUYET",
    go: admin && daDang,
    doiCongKhai: admin && daDang,
    xoa: admin || (laChu && !daDang),
    maQr: daDang ? admin || laChu : admin,
  };
}
