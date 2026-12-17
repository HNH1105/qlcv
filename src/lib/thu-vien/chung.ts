// ==========================================================================================
// MỚI (17/12/2026) – THƯ VIỆN "HƯỚNG DẪN & PHẦN MỀM": hàm & kiểu dùng chung (client + server).
// File THUẦN (không import prisma / next) — Server Action luôn kiểm tra lại bằng chính các hàm này.
// Bảng: tai_lieu_thu_vien (cuối prisma/schema.prisma + migration 20261217110000_thu_vien_luot_xem).
// Dùng lại phần link (nhận diện Drive / YouTube, kiểm tra https) của tài liệu họp.
// ==========================================================================================

import {
  BANG_CHU_MA,
  chuanHoaMuc,
  type HanhDongLuu,
  type MucTaiLieu,
  type NguoiGon,
  type TabTaiLieu,
  type TrangThaiTaiLieuKey,
} from "@/lib/tai-lieu/chung";

export type { HanhDongLuu, NguoiGon, TrangThaiTaiLieuKey };
export type TabThuVien = TabTaiLieu;

export type NhomThuVienKey = "HUONG_DAN" | "KY_THUAT";
export type ChuDeThuVienKey = "PHAN_MEM_DUNG_CHUNG" | "CHUYEN_MON" | "MAY_TINH_THIET_BI";
export type DoiTuongThuVienKey = "CO_QUAN_SO" | "BENH_VIEN" | "TRAM_Y_TE" | "DON_VI_KHAC";

export const NHOM_THU_VIEN_KEYS: NhomThuVienKey[] = ["HUONG_DAN", "KY_THUAT"];
export const NHOM_THU_VIEN: Record<NhomThuVienKey, { ten: string; ngan: string; slug: string; moTa: string; nhan: string }> = {
  HUONG_DAN: {
    ten: "Hướng dẫn sử dụng",
    ngan: "Hướng dẫn",
    slug: "huong-dan",
    moTa: "Tài liệu, video hướng dẫn dùng phần mềm, thiết bị",
    nhan: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  },
  KY_THUAT: {
    ten: "Kỹ thuật – phần mềm",
    ngan: "Kỹ thuật",
    slug: "ky-thuat",
    moTa: "File cài đặt, driver, tài liệu kỹ thuật (chỉ admin đăng)",
    nhan: "bg-[#F4F3FF] text-[#5925DC] dark:bg-[#7A5AF8]/15 dark:text-[#BDB4FE]",
  },
};

export const CHU_DE_KEYS: ChuDeThuVienKey[] = ["PHAN_MEM_DUNG_CHUNG", "CHUYEN_MON", "MAY_TINH_THIET_BI"];
export const CHU_DE: Record<ChuDeThuVienKey, { ten: string; moTa: string }> = {
  PHAN_MEM_DUNG_CHUNG: { ten: "Phần mềm dùng chung", moTa: "iOffice, ký số, họp trực tuyến, thư điện tử…" },
  CHUYEN_MON: { ten: "Phần mềm chuyên môn", moTa: "HIS, bệnh án điện tử, phần mềm nghiệp vụ y tế…" },
  MAY_TINH_THIET_BI: { ten: "Máy tính & thiết bị", moTa: "Máy in, máy quét, mạng, Windows, Office…" },
};

export const DOI_TUONG_KEYS: DoiTuongThuVienKey[] = ["CO_QUAN_SO", "BENH_VIEN", "TRAM_Y_TE", "DON_VI_KHAC"];
export const DOI_TUONG: Record<DoiTuongThuVienKey, string> = {
  CO_QUAN_SO: "Cơ quan Sở",
  BENH_VIEN: "Bệnh viện",
  TRAM_Y_TE: "Trạm y tế",
  DON_VI_KHAC: "Đơn vị khác thuộc Sở",
};

/** Câu cam kết bắt buộc tick khi gửi duyệt / đăng (không lưu vào CSDL) */
export const CAM_KET_BAO_MAT = "Tài liệu không chứa thông tin người bệnh, tài khoản, mật khẩu.";
/** Ghi chú hiện ở trang công khai (đặc biệt nhóm Phần mềm chuyên môn) */
export const GHI_CHU_CHUYEN_MON = "Tài liệu hướng dẫn sử dụng phần mềm, thiết bị; không thay thế văn bản chuyên môn, phác đồ của Bộ Y tế.";

export const GIOI_HAN_TV = {
  tieuDe: 300,
  noiDung: 5000,
  phienBan: 50,
  donViBienSoan: 120,
  soLink: 30,
  yKien: 500,
  thuTuMax: 999,
} as const;

export function moTaDoiTuong(ds: DoiTuongThuVienKey[]): string {
  return ds.length === 0 || ds.length === DOI_TUONG_KEYS.length ? "Tất cả đơn vị" : ds.map((k) => DOI_TUONG[k]).join(", ");
}

// ------------------------------------------------------------------------------------------
// MÃ 9 KÝ TỰ (tài liệu họp 8 ký tự → 2 loại không bao giờ trùng nhau)
// ------------------------------------------------------------------------------------------
export const RE_MA_TV = /^[A-HJKMNP-Z2-9]{9}$/;

export function laMaTV(s: unknown): s is string {
  return typeof s === "string" && RE_MA_TV.test(s);
}

export function sinhMaTV(): string {
  const n = BANG_CHU_MA.length; // 31
  const gioiHan = 256 - (256 % n);
  let out = "";
  while (out.length < 9) {
    const buf = new Uint8Array(16);
    globalThis.crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < gioiHan && out.length < 9) out += BANG_CHU_MA[b % n];
    }
  }
  return out;
}

/** Đường dẫn công khai (đích của QR): <gốc>/tai-lieu/<huong-dan|ky-thuat>/<mã 9 ký tự> */
export function duongDanThuVien(goc: string, nhom: NhomThuVienKey, ma: string): string {
  return `${goc.replace(/\/+$/, "")}/tai-lieu/${NHOM_THU_VIEN[nhom].slug}/${ma}`;
}

// ------------------------------------------------------------------------------------------
// NỘI DUNG & KIỂM TRA
// ------------------------------------------------------------------------------------------
export type NoiDungThuVien = {
  nhom: NhomThuVienKey;
  chuDe: ChuDeThuVienKey;
  doiTuong: DoiTuongThuVienKey[]; // rỗng = tất cả đơn vị
  tieuDe: string;
  phienBan: string | null; // chỉ nhóm Kỹ thuật
  donViBienSoan: string | null;
  noiDung: string | null;
  taiLieu: MucTaiLieu[];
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

/** Kiểm tra toàn bộ nội dung nhập. canLink = true khi Gửi duyệt / Đăng (phải có ít nhất 1 link). */
export function kiemTraThuVien(vao: unknown, canLink: boolean): { ok: true; data: NoiDungThuVien } | { ok: false; loi: string } {
  const o = (vao ?? {}) as Record<string, unknown>;
  const nhom = NHOM_THU_VIEN_KEYS.includes(o.nhom as NhomThuVienKey) ? (o.nhom as NhomThuVienKey) : null;
  if (!nhom) return { ok: false, loi: "Chọn nhóm (Hướng dẫn / Kỹ thuật)." };
  const chuDe = CHU_DE_KEYS.includes(o.chuDe as ChuDeThuVienKey) ? (o.chuDe as ChuDeThuVienKey) : null;
  if (!chuDe) return { ok: false, loi: "Chọn chủ đề." };
  const vaoDT = Array.isArray(o.doiTuong) ? o.doiTuong : [];
  const doiTuong = DOI_TUONG_KEYS.filter((k) => vaoDT.includes(k)); // giữ đúng thứ tự, bỏ trùng / sai
  const chon = doiTuong.length === DOI_TUONG_KEYS.length ? [] : doiTuong; // chọn đủ 4 = tất cả

  const tieuDe = motDong(o.tieuDe);
  if (!tieuDe) return { ok: false, loi: "Nhập tiêu đề." };
  if (tieuDe.length > GIOI_HAN_TV.tieuDe) return { ok: false, loi: `Tiêu đề dài quá ${GIOI_HAN_TV.tieuDe} ký tự.` };

  const phienBan = nhom === "KY_THUAT" ? motDong(o.phienBan) || null : null;
  if (phienBan && phienBan.length > GIOI_HAN_TV.phienBan) return { ok: false, loi: `Phiên bản dài quá ${GIOI_HAN_TV.phienBan} ký tự.` };
  const donViBienSoan = motDong(o.donViBienSoan) || null;
  if (donViBienSoan && donViBienSoan.length > GIOI_HAN_TV.donViBienSoan) {
    return { ok: false, loi: `Đơn vị biên soạn dài quá ${GIOI_HAN_TV.donViBienSoan} ký tự.` };
  }
  const noiDung = nhieuDong(o.noiDung) || null;
  if (noiDung && noiDung.length > GIOI_HAN_TV.noiDung) return { ok: false, loi: `Ghi chú dài quá ${GIOI_HAN_TV.noiDung} ký tự.` };

  const ds = Array.isArray(o.taiLieu) ? o.taiLieu : [];
  if (ds.length > GIOI_HAN_TV.soLink) return { ok: false, loi: `Tối đa ${GIOI_HAN_TV.soLink} link. Có thể gom file vào 1 thư mục Drive.` };
  const taiLieu: MucTaiLieu[] = [];
  for (let i = 0; i < ds.length; i++) {
    const kq = chuanHoaMuc(ds[i], i + 1);
    if (!kq.ok) return kq;
    taiLieu.push(kq.muc);
  }
  if (canLink && taiLieu.length === 0) return { ok: false, loi: "Thêm ít nhất 1 link (file Drive, thư mục Drive, video…) trước khi gửi / đăng." };

  return { ok: true, data: { nhom, chuDe, doiTuong: chon, tieuDe, phienBan, donViBienSoan, noiDung, taiLieu } };
}

export function giongNhauTV(a: NoiDungThuVien, b: NoiDungThuVien): boolean {
  return JSON.stringify(noiDungCuaTV(a)) === JSON.stringify(noiDungCuaTV(b));
}

/** Chỉ giữ đúng các trường nội dung, đúng thứ tự (để so sánh / lưu bản sửa) */
export function noiDungCuaTV(r: NoiDungThuVien): NoiDungThuVien {
  return {
    nhom: r.nhom,
    chuDe: r.chuDe,
    doiTuong: [...r.doiTuong],
    tieuDe: r.tieuDe,
    phienBan: r.phienBan,
    donViBienSoan: r.donViBienSoan,
    noiDung: r.noiDung,
    taiLieu: r.taiLieu.map((m) => ({ ten: m.ten, url: m.url, loai: m.loai })),
  };
}

// ------------------------------------------------------------------------------------------
// BẢN SỬA CHỜ DUYỆT (cột ban_sua) – giống tài liệu họp
// ------------------------------------------------------------------------------------------
export type BanSuaTV = {
  trangThai: "CHO_DUYET" | "TRA_LAI";
  goc: string;
  nguoiGui: string;
  guiLuc: string;
  yKien: string | null;
  noiDung: NoiDungThuVien;
};

export function docBanSuaTV(json: unknown): BanSuaTV | null {
  if (!json || typeof json !== "object" || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  if (o.trangThai !== "CHO_DUYET" && o.trangThai !== "TRA_LAI") return null;
  const nd = kiemTraThuVien(o.noiDung, false);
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

export const TEN_TRUONG_TV: Record<keyof Omit<NoiDungThuVien, "taiLieu">, string> = {
  nhom: "Nhóm",
  chuDe: "Chủ đề",
  doiTuong: "Dành cho",
  tieuDe: "Tiêu đề",
  phienBan: "Phiên bản",
  donViBienSoan: "Đơn vị biên soạn",
  noiDung: "Ghi chú",
};

export function giaTriTruongTV(nd: NoiDungThuVien, k: keyof typeof TEN_TRUONG_TV): string {
  if (k === "nhom") return NHOM_THU_VIEN[nd.nhom].ten;
  if (k === "chuDe") return CHU_DE[nd.chuDe].ten;
  if (k === "doiTuong") return moTaDoiTuong(nd.doiTuong);
  const v = nd[k];
  return v ? String(v) : "(trống)";
}

export type SoSanhTV = {
  truong: (keyof typeof TEN_TRUONG_TV)[];
  linkThem: MucTaiLieu[];
  linkBo: MucTaiLieu[];
  linkDoi: { cu: MucTaiLieu; moi: MucTaiLieu }[];
  doiThuTu: boolean;
};

export function soSanhTV(cu: NoiDungThuVien, moi: NoiDungThuVien): SoSanhTV {
  const truong = (Object.keys(TEN_TRUONG_TV) as (keyof typeof TEN_TRUONG_TV)[]).filter(
    (k) => giaTriTruongTV(cu, k) !== giaTriTruongTV(moi, k)
  );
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
export type ThuVienRow = NoiDungThuVien & {
  id: number;
  ma: string;
  ghim: boolean;
  thuTu: number;
  thayBang: string | null;
  thayBangTieuDe: string | null; // tiêu đề bài mới (để hiện "Đã có bản mới: …")
  trangThai: TrangThaiTaiLieuKey;
  congKhai: boolean;
  dangLuc: string | null;
  doiNoiDungLuc: string | null;
  banSua: BanSuaTV | null;
  nguoiTao: NguoiGon;
  taoLuc: string;
  nguoiCapNhat: NguoiGon | null;
  capNhatLuc: string;
  nguoiDuyet: NguoiGon | null;
  duyetLuc: string | null;
  yKienDuyet: string | null;
  xoaLuc: string | null;
  tenNguoiGuiBanSua: string | null;
  luotXem: number;
};

export type QuyenThuVien = {
  xem: boolean;
  sua: boolean;
  guiBanSua: boolean;
  huyBanSua: boolean;
  duyet: boolean;
  traLai: boolean;
  duyetBanSua: boolean;
  traLaiBanSua: boolean;
  go: boolean;
  doiCongKhai: boolean;
  datThayBang: boolean;
  xoa: boolean;
  khoiPhuc: boolean;
  maQr: boolean;
};

export function quyenThuVien(
  u: { maNV: string; isAdmin: boolean },
  r: { nguoiTao: string; trangThai: TrangThaiTaiLieuKey; xoaLuc: string | null; banSua: { trangThai: string } | null; nhom: NhomThuVienKey }
): QuyenThuVien {
  const admin = u.isAdmin;
  const laChu = r.nguoiTao === u.maNV;
  const khong: QuyenThuVien = {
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
    datThayBang: false,
    xoa: false,
    khoiPhuc: false,
    maQr: false,
  };
  if (r.xoaLuc) return { ...khong, khoiPhuc: admin };
  const daDang = r.trangThai === "DA_DANG";
  const chuDuocSua = laChu && (r.nhom === "HUONG_DAN" || admin); // nhóm Kỹ thuật: chỉ admin
  return {
    ...khong,
    sua: admin || chuDuocSua,
    guiBanSua: !admin && chuDuocSua && daDang,
    huyBanSua: !!r.banSua && (admin || laChu),
    duyet: admin && r.trangThai === "CHO_DUYET",
    traLai: admin && r.trangThai === "CHO_DUYET",
    duyetBanSua: admin && r.banSua?.trangThai === "CHO_DUYET",
    traLaiBanSua: admin && r.banSua?.trangThai === "CHO_DUYET",
    go: admin && daDang,
    doiCongKhai: admin && daDang,
    datThayBang: admin,
    xoa: admin || (laChu && !daDang),
    maQr: daDang ? admin || laChu : admin,
  };
}
