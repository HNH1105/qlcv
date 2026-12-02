// ==========================================================================================
// ====================   LỊCH VẮNG MẶT — HÀM DÙNG CHUNG (client + server)   =================
// ==========================================================================================
// File THUẦN (không import server-only/prisma/next) — dùng được ở cả component client, server
// action, API route và script kiểm thử.
//
// Quy ước ngày: mọi ngày đi qua lại giữa client/server đều là CHUỖI "YYYY-MM-DD" (ngày lịch, không
// có giờ) — tránh lệch ngày do múi giờ (cột DB là @db.Date). Đổi sang "số ngày" (toN) để so sánh.
// Quy ước BUỔI: mỗi ngày có 2 "ô buổi" — slot = soNgay*2 (+1 nếu CHIỀU). Lịch phủ từ slot đầu đến
// slot cuối (gồm cả 2 đầu). Kiểm tra trùng / vẽ ô / đếm ngày làm việc đều dựa trên slot.

import { getISOWeek, getISOWeekStart } from "@/lib/week";

export type LoaiVangMatKey = "CONG_TAC" | "NGHI_PHEP" | "HOC_TAP" | "KHAC";
export type BuoiKey = "SANG" | "CHIEU";
export type TrangThaiVangMatKey = "CHO_DUYET" | "DA_DUYET" | "TU_CHOI" | "DA_HUY";

export const LOAI_VANG_MAT_KEYS: LoaiVangMatKey[] = ["CONG_TAC", "NGHI_PHEP", "HOC_TAP", "KHAC"];
export const BUOI_KEYS: BuoiKey[] = ["SANG", "CHIEU"];

// Trạng thái được coi là "đang có hiệu lực" khi kiểm tra trùng và khi hiển thị trong QLCV.
// (TU_CHOI, DA_HUY bỏ qua: người đó vẫn có mặt.) API bản đồ 3D chỉ lấy DA_DUYET.
export const TRANG_THAI_HIEU_LUC: TrangThaiVangMatKey[] = ["CHO_DUYET", "DA_DUYET"];

export const LOAI_VANG_MAT: Record<
  LoaiVangMatKey,
  {
    ten: string; // nhãn đầy đủ (nút chọn loại, chi tiết)
    ngan: string; // nhãn ngắn trên thẻ
    api: string; // giá trị "type" của API bản đồ 3D
    di: string; // ngày đầu của lịch nhiều ngày
    ve: string; // ngày cuối của lịch nhiều ngày
    giua: string; // các ngày giữa
    coNoiDen: boolean; // có ô "Nơi đến" không (nghỉ phép: không)
    nhanNoiDen: string;
    goiYNoiDen: string;
    the: string; // class Tailwind cho thẻ (nền + chữ + viền)
    chip: string; // class Tailwind cho nút chọn loại khi đang chọn
  }
> = {
  CONG_TAC: {
    ten: "Đi công tác",
    ngan: "Công tác",
    api: "cong-tac",
    di: "Đi",
    ve: "Về",
    giua: "Đang đi",
    coNoiDen: true,
    nhanNoiDen: "Nơi công tác",
    goiYNoiDen: "VD: Cần Thơ",
    the: "border-[#F79009] bg-[#FEF0C7] text-[#7A2E0E]",
    chip: "border-[#F79009] bg-[#FEF0C7] text-[#7A2E0E]",
  },
  NGHI_PHEP: {
    ten: "Nghỉ phép",
    ngan: "Nghỉ phép",
    api: "nghi-phep",
    di: "Bắt đầu",
    ve: "Kết thúc",
    giua: "Đang nghỉ",
    coNoiDen: false,
    nhanNoiDen: "",
    goiYNoiDen: "",
    the: "border-[#98A2B3] bg-[#EAECF0] text-[#344054]",
    chip: "border-[#98A2B3] bg-[#EAECF0] text-[#344054]",
  },
  HOC_TAP: {
    ten: "Học tập, tập huấn",
    ngan: "Học tập",
    api: "hoc-tap",
    di: "Bắt đầu",
    ve: "Kết thúc",
    giua: "Đang học",
    coNoiDen: true,
    nhanNoiDen: "Nơi học",
    goiYNoiDen: "VD: Trường Chính trị tỉnh",
    the: "border-[#7A5AF8] bg-[#EBE9FE] text-[#3E1C96]",
    chip: "border-[#7A5AF8] bg-[#EBE9FE] text-[#3E1C96]",
  },
  KHAC: {
    ten: "Khác",
    ngan: "Khác",
    api: "khac",
    di: "Bắt đầu",
    ve: "Kết thúc",
    giua: "Đang vắng",
    coNoiDen: true,
    nhanNoiDen: "Nơi đến",
    goiYNoiDen: "VD: UBND xã Tân Ngãi",
    the: "border-[#15B79E] bg-[#CCFBEF] text-[#134E48]",
    chip: "border-[#15B79E] bg-[#CCFBEF] text-[#134E48]",
  },
};

export const THU = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];

const MOT_NGAY = 86400000;
const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;

export function laChuoiNgay(s: unknown): s is string {
  if (typeof s !== "string" || !RE_NGAY.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** "YYYY-MM-DD" → số ngày kể từ 1970-01-01 */
export function toN(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MOT_NGAY);
}

/** số ngày → "YYYY-MM-DD" */
export function toS(n: number): string {
  return new Date(n * MOT_NGAY).toISOString().slice(0, 10);
}

/** Thứ trong tuần: 0 = Thứ 2 … 6 = Chủ nhật */
export function thuTrongTuan(n: number): number {
  return (new Date(n * MOT_NGAY).getUTCDay() + 6) % 7;
}

/** dd/mm */
export function ngayThang(n: number): string {
  const s = toS(n);
  return `${s.slice(8, 10)}/${s.slice(5, 7)}`;
}

/** dd/mm/yyyy */
export function ngayThangNam(n: number): string {
  const s = toS(n);
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}

/** Date (cột @db.Date, Prisma trả về 00:00 UTC) → "YYYY-MM-DD" */
export function dateSangChuoi(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" → Date 00:00 UTC (ghi vào cột @db.Date) */
export function chuoiSangDate(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

/** Hôm nay theo giờ Việt Nam (máy chủ có thể chạy giờ UTC) */
export function homNayVN(now: Date = new Date()): string {
  // en-CA cho ra đúng dạng YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Thứ 2 của tuần ISO (nam, tuan) → số ngày */
export function thuHaiCuaTuan(nam: number, tuan: number): number {
  return Math.round(getISOWeekStart(nam, tuan).getTime() / MOT_NGAY);
}

/** Tuần ISO chứa ngày n */
export function tuanCuaNgay(n: number): { nam: number; tuan: number } {
  const d = new Date(n * MOT_NGAY);
  const { week, year } = getISOWeek(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return { nam: year, tuan: week };
}

export function slot(ngay: string, buoi: BuoiKey): number {
  return toN(ngay) * 2 + (buoi === "CHIEU" ? 1 : 0);
}

/** Hai khoảng buổi [a1,a2] và [b1,b2] có chồng nhau không */
export function chongNhau(a1: number, a2: number, b1: number, b2: number): boolean {
  return a1 <= b2 && b1 <= a2;
}

export type KhoangVang = { tuNgay: string; tuBuoi: BuoiKey; denNgay: string; denBuoi: BuoiKey };

export function khoangHopLe(k: KhoangVang): boolean {
  return slot(k.tuNgay, k.tuBuoi) <= slot(k.denNgay, k.denBuoi);
}

/** Câu mô tả dễ đọc: "Cả ngày Thứ 3 01/12", "Buổi chiều Thứ 4 02/12",
 *  "Từ chiều Thứ 5 03/12 đến hết buổi sáng Thứ 3 08/12" */
export function moTaKhoang(k: KhoangVang): string {
  const a = toN(k.tuNgay);
  const b = toN(k.denNgay);
  if (a === b) {
    const dau =
      k.tuBuoi === k.denBuoi ? (k.tuBuoi === "SANG" ? "Buổi sáng" : "Buổi chiều") : "Cả ngày";
    return `${dau} ${THU[thuTrongTuan(a)]} ${ngayThang(a)}`;
  }
  return (
    `Từ ${k.tuBuoi === "CHIEU" ? "chiều " : ""}${THU[thuTrongTuan(a)]} ${ngayThang(a)}` +
    ` đến ${k.denBuoi === "SANG" ? "hết buổi sáng " : "hết "}${THU[thuTrongTuan(b)]} ${ngayThang(b)}`
  );
}

/** Số ngày làm việc vắng (không tính Thứ 7, Chủ nhật), mỗi buổi = 0,5 ngày */
export function soNgayLamViec(k: KhoangVang): number {
  const s0 = slot(k.tuNgay, k.tuBuoi);
  const s1 = slot(k.denNgay, k.denBuoi);
  let c = 0;
  for (let s = s0; s <= s1; s++) if (thuTrongTuan(Math.floor(s / 2)) < 5) c++;
  return c / 2;
}

export function chuSoNgay(x: number): string {
  return `${String(x).replace(".", ",")} ngày làm việc`;
}

// ==========================================================================================
// Dòng dữ liệu gửi xuống client
// ==========================================================================================
export type LichVangMatRow = KhoangVang & {
  id: number;
  maNV: string;
  hoTen: string;
  chucVu: string | null;
  maPhong: string;
  loai: LoaiVangMatKey;
  diaDiem: string | null;
  noiDung: string | null;
  trangThai: TrangThaiVangMatKey;
  nguoiTao: { maNV: string; hoTen: string };
  taoLuc: string; // ISO
  nguoiCapNhat: { maNV: string; hoTen: string } | null;
  ngayCapNhat: string; // ISO
};

export type NhanVienGon = {
  maNV: string;
  hoTen: string;
  chucVu: string | null;
  maPhong: string;
  tenPhong: string;
};

// ==========================================================================================
// Quyền — dùng chung cho server (chốt chặn thật) và client (chỉ để ẩn/hiện nút)
// ==========================================================================================
export type NguoiDungQuyen = { maNV: string; maPhong: string; quyen: string; isAdmin: boolean };

function laLanhDao(u: NguoiDungQuyen) {
  return u.quyen === "LANHDAOPHONG" || u.quyen === "LANHDAODONVI";
}

/** Nhập lịch cho cán bộ nv: chính mình; Lãnh đạo nhập hộ người CÙNG PHÒNG; Admin nhập hộ mọi người */
export function coQuyenNhapCho(u: NguoiDungQuyen, nv: { maNV: string; maPhong: string }): boolean {
  if (nv.maNV === u.maNV) return true;
  if (u.isAdmin) return true;
  return laLanhDao(u) && u.maPhong === nv.maPhong;
}

/** Sửa/xoá 1 lịch: người vắng, người đã nhập, Lãnh đạo cùng phòng người vắng, Admin */
export function coQuyenSuaXoa(
  u: NguoiDungQuyen,
  r: { maNV: string; maPhong: string; nguoiTaoId: string }
): boolean {
  if (u.isAdmin) return true;
  if (r.maNV === u.maNV || r.nguoiTaoId === u.maNV) return true;
  return laLanhDao(u) && u.maPhong === r.maPhong;
}

/** Lịch đã qua (ngày kết thúc trước hôm nay) thì khoá — chỉ Admin sửa/xoá được */
export function daKhoa(r: { denNgay: string }, homNay: string): boolean {
  return toN(r.denNgay) < toN(homNay);
}

/** Được nhập lùi tối đa bao nhiêu ngày */
export const SO_NGAY_NHAP_LUI = 7;

// ==========================================================================================
// Trải 1 lịch ra ô ngày / buổi để vẽ bảng tuần
// ==========================================================================================
export type TheLich = {
  row: LichVangMatRow;
  l1: string; // dòng 1: loại (kèm ← nếu bắt đầu từ tuần trước, → nếu còn sang tuần sau)
  l2: string; // dòng 2: "Cả ngày · Hà Nội", "Chiều · Cần Thơ – Đi", "Cần Thơ – Đang đi"…
  motDong: string; // 1 dòng gọn cho ô nửa ngày ở bảng tra cứu theo phòng
  tip: string; // chú thích khi rê chuột
};

export type ONgay =
  | { kieu: "caNgay"; the: TheLich }
  | { kieu: "haiBuoi"; sang: TheLich | null; chieu: TheLich | null };

function taoThe(r: LichVangMatRow, n: number, phan: "CA" | BuoiKey): TheLich {
  const L = LOAI_VANG_MAT[r.loai];
  const a = toN(r.tuNgay);
  const b = toN(r.denNgay);
  const s0 = slot(r.tuNgay, r.tuBuoi);
  const s1 = slot(r.denNgay, r.denBuoi);
  const noi = L.coNoiDen && r.diaDiem ? r.diaDiem : "";
  const buoi = phan === "CA" ? "" : phan === "SANG" ? "Sáng · " : "Chiều · ";
  let l2: string;
  let motDong: string;
  if (a === b) {
    l2 = (phan === "CA" ? "Cả ngày" : phan === "SANG" ? "Buổi sáng" : "Buổi chiều") + (noi ? ` · ${noi}` : "");
    motDong = buoi + L.ngan + (noi ? ` · ${noi}` : "");
  } else {
    // Nơi đến đứng TRƯỚC, việc đi/về đứng SAU: "Cần Thơ – Về" (không dễ nhầm thành "về Cần Thơ")
    const viTri = n === a ? L.di : n === b ? L.ve : L.giua;
    l2 = buoi + (noi ? `${noi} – ${viTri}` : viTri);
    motDong = buoi + (noi || L.ngan) + ` – ${viTri}`;
  }
  const truoc = thuTrongTuan(n) === 0 && s0 < n * 2 ? "← " : "";
  const sau = thuTrongTuan(n) === 6 && s1 > n * 2 + 1 ? " →" : "";
  return {
    row: r,
    l1: truoc + L.ngan + sau,
    l2,
    motDong: truoc + motDong + sau,
    tip: `${r.hoTen} – ${L.ten}: ${moTaKhoang(r)}${noi ? ` – ${noi}` : ""}`,
  };
}

/** Ô của 1 người trong 1 ngày (n = số ngày). rows: lịch của chính người đó. */
export function oNgay(rows: LichVangMatRow[], n: number): ONgay {
  const phu = (s: number) =>
    rows.find((r) => slot(r.tuNgay, r.tuBuoi) <= s && s <= slot(r.denNgay, r.denBuoi)) ?? null;
  const sang = phu(n * 2);
  const chieu = phu(n * 2 + 1);
  if (sang && chieu && sang.id === chieu.id) return { kieu: "caNgay", the: taoThe(sang, n, "CA") };
  return {
    kieu: "haiBuoi",
    sang: sang ? taoThe(sang, n, "SANG") : null,
    chieu: chieu ? taoThe(chieu, n, "CHIEU") : null,
  };
}

/** Lịch có phần nằm trong tuần bắt đầu từ thứ Hai n0 không */
export function namTrongTuan(r: KhoangVang, n0: number): boolean {
  return chongNhau(slot(r.tuNgay, r.tuBuoi), slot(r.denNgay, r.denBuoi), n0 * 2, n0 * 2 + 13);
}

// ==========================================================================================
// API bản đồ 3D: tách lịch thành các mục, mỗi mục có đúng 1 "session"
// ==========================================================================================
export type MucApiVangMat = {
  staffId: string;
  type: string;
  from: string;
  to: string;
  session: "ca-ngay" | "sang" | "chieu";
  note?: string;
};

export function tachMucApi(r: {
  maNV: string;
  loai: LoaiVangMatKey;
  tuNgay: string;
  tuBuoi: BuoiKey;
  denNgay: string;
  denBuoi: BuoiKey;
  diaDiem: string | null;
}): MucApiVangMat[] {
  const L = LOAI_VANG_MAT[r.loai];
  // note: CHỈ lấy nơi đến của lịch công tác, học tập — không bao giờ lấy nội dung/ý kiến duyệt
  const note =
    (r.loai === "CONG_TAC" || r.loai === "HOC_TAP") && r.diaDiem && r.diaDiem.trim()
      ? r.diaDiem.trim()
      : undefined;
  const muc = (x: number, y: number, session: MucApiVangMat["session"]): MucApiVangMat => ({
    staffId: r.maNV,
    type: L.api,
    from: toS(x),
    to: toS(y),
    session,
    ...(note ? { note } : {}),
  });
  const a = toN(r.tuNgay);
  const b = toN(r.denNgay);
  if (a === b) {
    const ss = r.tuBuoi === r.denBuoi ? (r.tuBuoi === "SANG" ? "sang" : "chieu") : "ca-ngay";
    return [muc(a, a, ss)];
  }
  const out: MucApiVangMat[] = [];
  let x = a;
  let y = b;
  if (r.tuBuoi === "CHIEU") {
    out.push(muc(a, a, "chieu"));
    x = a + 1;
  }
  const cuoiSang = r.denBuoi === "SANG";
  if (cuoiSang) y = b - 1;
  if (x <= y) out.push(muc(x, y, "ca-ngay"));
  if (cuoiSang) out.push(muc(b, b, "sang"));
  return out;
}
