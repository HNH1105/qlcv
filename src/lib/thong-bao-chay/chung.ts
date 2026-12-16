// ==========================================================================================
// TÍNH NĂNG MỚI – Thông báo chạy chữ: kiểu dữ liệu, hằng, kiểm tra nhập liệu, giờ Việt Nam.
// File thuần (không "use server", không import Prisma) → dùng được cả ở trình duyệt lẫn máy chủ.
// ==========================================================================================

export type MucTB = "THUONG" | "KHAN";
export type TocDoTB = "CHAM" | "VUA" | "NHANH";

export const MUC_TB: Record<MucTB, { ten: string; moTa: string }> = {
  THUONG: { ten: "Thường", moTa: "Chữ đỏ trên nền đỏ nhạt" },
  KHAN: { ten: "Khẩn", moTa: "Nền đỏ, chữ trắng, có nhãn KHẨN" },
};

/** Tốc độ chạy: số điểm ảnh mỗi giây */
export const TOC_DO_TB: Record<TocDoTB, { ten: string; pxGiay: number }> = {
  CHAM: { ten: "Chậm", pxGiay: 45 },
  VUA: { ten: "Vừa", pxGiay: 75 },
  NHANH: { ten: "Nhanh", pxGiay: 115 },
};

export const GIOI_HAN_TB = { noiDung: 300, lienKet: 1000 } as const;
export const TAG_THONG_BAO_CHAY = "thong-bao-chay";

/** Phần đủ để hiển thị dải chạy chữ (kèm khung giờ để trình duyệt tự ẩn/hiện đúng giờ) */
export type ThongBaoChayHien = {
  id: number;
  noiDung: string;
  muc: MucTB;
  tocDo: TocDoTB;
  lienKet: string | null;
  batDau?: string | null;
  ketThuc?: string | null;
};

/** Dòng đầy đủ cho trang cấu hình (thời gian dạng chuỗi ISO) */
export type ThongBaoChayRow = ThongBaoChayHien & {
  batDau: string | null;
  ketThuc: string | null;
  dangBat: boolean;
  hienQlcv: boolean;
  hienCongKhai: boolean;
  phongApDung: string[];
  thuTu: number;
  nguoiTao: string;
  nguoiCapNhat: string | null;
  capNhatLuc: string;
};

/** Dữ liệu form gửi lên (thời gian dạng "YYYY-MM-DDTHH:mm" giờ Việt Nam, rỗng = không đặt) */
export type ThongBaoChayInput = {
  noiDung: string;
  muc: MucTB;
  tocDo: TocDoTB;
  lienKet: string;
  batDau: string;
  ketThuc: string;
  dangBat: boolean;
  hienQlcv: boolean;
  hienCongKhai: boolean;
  phongApDung: string[];
};

export type ThongBaoChayHopLe = {
  noiDung: string;
  muc: MucTB;
  tocDo: TocDoTB;
  lienKet: string | null;
  batDau: Date | null;
  ketThuc: Date | null;
  dangBat: boolean;
  hienQlcv: boolean;
  hienCongKhai: boolean;
  phongApDung: string[];
};

// ------------------------------------------------------------------------------------------
// Giờ Việt Nam (UTC+7) ⇄ Date
// ------------------------------------------------------------------------------------------
const RE_GIO_NHAP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** "2026-12-16T14:00" (giờ VN) → Date; chuỗi rỗng → null; sai dạng → undefined */
export function gioVNSangDate(s: string): Date | null | undefined {
  const t = (s ?? "").trim();
  if (!t) return null;
  if (!RE_GIO_NHAP.test(t)) return undefined;
  const d = new Date(`${t}:00+07:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Date / chuỗi ISO → "2026-12-16T14:00" (giờ VN) cho ô datetime-local */
export function dateSangGioVN(v: Date | string | null): string {
  if (!v) return "";
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

/** Hiển thị "14:00 16/12/2026" */
export function moTaGioVN(v: Date | string | null): string {
  const s = dateSangGioVN(v);
  if (!s) return "";
  return `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}

// ------------------------------------------------------------------------------------------
// Trạng thái hiển thị
// ------------------------------------------------------------------------------------------
export type TinhTrangTB = "dang-hien" | "chua-toi-gio" | "het-han" | "dang-tat";

export function tinhTrangTB(r: { dangBat: boolean; batDau: Date | string | null; ketThuc: Date | string | null }, now = Date.now()): TinhTrangTB {
  if (!r.dangBat) return "dang-tat";
  const bd = r.batDau ? new Date(r.batDau).getTime() : null;
  const kt = r.ketThuc ? new Date(r.ketThuc).getTime() : null;
  if (kt !== null && kt <= now) return "het-han";
  if (bd !== null && bd > now) return "chua-toi-gio";
  return "dang-hien";
}

/** Thông báo này có hiện cho người thuộc phòng `maPhong` trong QLCV không */
export function hienChoPhong(r: { hienQlcv: boolean; phongApDung: string[] }, maPhong: string): boolean {
  if (!r.hienQlcv) return false;
  return r.phongApDung.length === 0 || r.phongApDung.includes(maPhong);
}

// ------------------------------------------------------------------------------------------
// Kiểm tra dữ liệu form
// ------------------------------------------------------------------------------------------
export function laLinkHttps(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && !/\s/.test(url);
  } catch {
    return false;
  }
}

export function kiemTraThongBao(v: ThongBaoChayInput): { ok: true; data: ThongBaoChayHopLe } | { ok: false; loi: string } {
  const noiDung = (v.noiDung ?? "").replace(/\s+/g, " ").trim();
  if (!noiDung) return { ok: false, loi: "Chưa nhập nội dung thông báo." };
  if (noiDung.length > GIOI_HAN_TB.noiDung) return { ok: false, loi: `Nội dung tối đa ${GIOI_HAN_TB.noiDung} ký tự.` };
  if (!(v.muc in MUC_TB)) return { ok: false, loi: "Mức thông báo không hợp lệ." };
  if (!(v.tocDo in TOC_DO_TB)) return { ok: false, loi: "Tốc độ không hợp lệ." };

  const lienKet = (v.lienKet ?? "").trim();
  if (lienKet && (lienKet.length > GIOI_HAN_TB.lienKet || !laLinkHttps(lienKet))) {
    return { ok: false, loi: "Link phải bắt đầu bằng https:// (để trống nếu không cần)." };
  }

  const batDau = gioVNSangDate(v.batDau);
  const ketThuc = gioVNSangDate(v.ketThuc);
  if (batDau === undefined || ketThuc === undefined) return { ok: false, loi: "Thời gian hiển thị không hợp lệ." };
  if (batDau && ketThuc && ketThuc.getTime() <= batDau.getTime()) return { ok: false, loi: "Giờ kết thúc phải sau giờ bắt đầu." };

  const hienQlcv = !!v.hienQlcv;
  const hienCongKhai = !!v.hienCongKhai;
  if (!hienQlcv && !hienCongKhai) return { ok: false, loi: "Chọn ít nhất 1 nơi hiển thị (QLCV hoặc trang công khai)." };

  const phongApDung = [...new Set((Array.isArray(v.phongApDung) ? v.phongApDung : []).map((x) => String(x).trim()).filter(Boolean))].slice(0, 100);

  return {
    ok: true,
    data: { noiDung, muc: v.muc, tocDo: v.tocDo, lienKet: lienKet || null, batDau, ketThuc, dangBat: !!v.dangBat, hienQlcv, hienCongKhai, phongApDung },
  };
}
