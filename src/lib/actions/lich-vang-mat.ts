"use server";

// ==========================================================================================
// ====================   LỊCH VẮNG MẶT (công tác / nghỉ phép / học tập / khác)   ===========
// ==========================================================================================
// Bảng lich_vang_mat: MỖI LẦN VẮNG = 1 DÒNG (tuNgay+tuBuoi → denNgay+denBuoi, tính cả 2 đầu), dù
// chỉ 1 buổi hay kéo dài nhiều ngày, vắt qua nhiều tuần. Xem theo tuần = lấy mọi dòng có phần nằm
// trong Thứ 2 → Chủ nhật của tuần đó (1 câu truy vấn, dùng chỉ mục [tuNgay, denNgay]).
//
// QUY ƯỚC TRẢ LỖI: các lỗi NGHIỆP VỤ dự kiến (trùng lịch, sai ngày, không có quyền…) được TRẢ VỀ
// dạng { ok: false, loi } thay vì throw — vì ở bản build production Next.js có thể ẩn message của
// lỗi throw từ Server Action, người dùng sẽ không đọc được lý do. Chỉ lỗi bất ngờ mới throw.
//
// QUYỀN (xem chi tiết ở src/lib/lich-vang-mat/chung.ts):
// - Nhập: cho chính mình; Lãnh đạo phòng/đơn vị nhập hộ người cùng phòng; Admin nhập hộ mọi người.
// - Sửa/xoá: người vắng, người đã nhập, Lãnh đạo cùng phòng người vắng, Admin.
// - Lịch đã qua (ngày kết thúc < hôm nay) bị khoá — chỉ Admin sửa/xoá.
// - Xem (tra cứu): mọi người đã đăng nhập QLCV.
//
// Trạng thái: hiện CHƯA bật quy trình duyệt → nhập xong là DA_DUYET. Các cột nguoiDuyetId,
// duyetLuc, yKienDuyet để dành cho sau này, file này chưa ghi vào.

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma, type PrismaTx } from "@/lib/prisma";
import { requireSession, type SessionPayload } from "@/lib/auth/session";
import {
  BUOI_KEYS,
  LOAI_VANG_MAT,
  LOAI_VANG_MAT_KEYS,
  SO_NGAY_NHAP_LUI,
  TRANG_THAI_HIEU_LUC,
  chongNhau,
  chuoiSangDate,
  coQuyenNhapCho,
  coQuyenSuaXoa,
  daKhoa,
  dateSangChuoi,
  homNayVN,
  laChuoiNgay,
  moTaKhoang,
  slot,
  thuHaiCuaTuan,
  toN,
  toS,
  type BuoiKey,
  type LichVangMatRow,
  type LoaiVangMatKey,
  type NhanVienGon,
  type TrangThaiVangMatKey,
} from "@/lib/lich-vang-mat/chung";

export type KetQua<T = undefined> = ({ ok: true } & (T extends undefined ? unknown : T)) | { ok: false; loi: string };

export type LichVangMatInput = {
  maNV: string;
  loai: LoaiVangMatKey;
  tuNgay: string; // YYYY-MM-DD
  tuBuoi: BuoiKey;
  denNgay: string;
  denBuoi: BuoiKey;
  diaDiem?: string | null;
  noiDung?: string | null;
};

const DUONG_DAN = ["/ca-nhan/lich-cong-tac", "/tra-cuu/lich-cong-tac"];
const DIA_DIEM_TOI_DA = 200;
const NOI_DUNG_TOI_DA = 2000;
const SO_NGAY_TOI_DA = 366; // 1 lịch dài tối đa 1 năm — chặn gõ nhầm năm

const SELECT_ROW = {
  id: true,
  maNV: true,
  loai: true,
  tuNgay: true,
  tuBuoi: true,
  denNgay: true,
  denBuoi: true,
  diaDiem: true,
  noiDung: true,
  trangThai: true,
  nguoiTaoId: true,
  taoLuc: true,
  ngayCapNhat: true,
  nhanVien: { select: { hoTen: true, chucVu: true, maPhong: true } },
  nguoiTao: { select: { maNV: true, hoTen: true } },
  nguoiCapNhat: { select: { maNV: true, hoTen: true } },
} satisfies Prisma.LichVangMatSelect;

type DongDb = Prisma.LichVangMatGetPayload<{ select: typeof SELECT_ROW }>;

function sangRow(d: DongDb): LichVangMatRow {
  return {
    id: d.id,
    maNV: d.maNV,
    hoTen: d.nhanVien.hoTen,
    chucVu: d.nhanVien.chucVu,
    maPhong: d.nhanVien.maPhong,
    loai: d.loai as LoaiVangMatKey,
    tuNgay: dateSangChuoi(d.tuNgay),
    tuBuoi: d.tuBuoi as BuoiKey,
    denNgay: dateSangChuoi(d.denNgay),
    denBuoi: d.denBuoi as BuoiKey,
    diaDiem: d.diaDiem,
    noiDung: d.noiDung,
    trangThai: d.trangThai as TrangThaiVangMatKey,
    nguoiTao: d.nguoiTao,
    taoLuc: d.taoLuc.toISOString(),
    nguoiCapNhat: d.nguoiCapNhat,
    ngayCapNhat: d.ngayCapNhat.toISOString(),
  };
}

function nguoiDung(s: SessionPayload) {
  return { maNV: s.maNV, maPhong: s.maPhong, quyen: s.quyen, isAdmin: !!s.isAdmin };
}

/** Điều kiện "lịch có phần nằm trong [tu, den]" + đang hiệu lực (chưa xoá, chờ duyệt / đã duyệt) */
function whereTrongKhoang(tu: string, den: string): Prisma.LichVangMatWhereInput {
  return {
    isDeleted: false,
    trangThai: { in: TRANG_THAI_HIEU_LUC },
    tuNgay: { lte: chuoiSangDate(den) },
    denNgay: { gte: chuoiSangDate(tu) },
  };
}

function kiemTraTuan(nam: number, tuan: number): boolean {
  return Number.isInteger(nam) && Number.isInteger(tuan) && nam >= 2000 && nam <= 2100 && tuan >= 1 && tuan <= 53;
}

function chuanHoaChuoi(s: string | null | undefined): string | null {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t ? t : null;
}

// ==========================================================================================
// ĐỌC
// ==========================================================================================

/** Danh sách cán bộ người đang đăng nhập được phép nhập lịch hộ (luôn có chính mình, đứng đầu) */
export async function getNguoiCoTheNhapCho(): Promise<NhanVienGon[]> {
  const s = await requireSession();
  const u = nguoiDung(s);
  const laLanhDao = u.quyen === "LANHDAOPHONG" || u.quyen === "LANHDAODONVI";
  if (!u.isAdmin && !laLanhDao) {
    return [{ maNV: s.maNV, hoTen: s.hoTen, chucVu: s.chucVu, maPhong: s.maPhong, tenPhong: s.tenPhong }];
  }
  const ds = await prisma.nhanVien.findMany({
    where: { hoatDong: true, ...(u.isAdmin ? {} : { maPhong: u.maPhong }) },
    orderBy: [{ phong: { thuTu: "asc" } }, { thuTu: "asc" }, { hoTen: "asc" }],
    select: { maNV: true, hoTen: true, chucVu: true, maPhong: true, phong: { select: { tenPhong: true } } },
  });
  const out = ds.map((x) => ({ maNV: x.maNV, hoTen: x.hoTen, chucVu: x.chucVu, maPhong: x.maPhong, tenPhong: x.phong.tenPhong }));
  const toi = out.find((x) => x.maNV === s.maNV);
  return toi ? [toi, ...out.filter((x) => x.maNV !== s.maNV)] : out;
}

/** Lịch trong 1 tuần của 1 cán bộ (mặc định: chính mình). Ai đăng nhập cũng xem được. */
export async function getLichVangMatTuan(
  nam: number,
  tuan: number,
  maNV?: string
): Promise<{ homNay: string; nhanVien: NhanVienGon | null; rows: LichVangMatRow[] }> {
  const s = await requireSession();
  const homNay = homNayVN();
  if (!kiemTraTuan(nam, tuan)) return { homNay, nhanVien: null, rows: [] };
  const ma = maNV || s.maNV;
  const nv = await prisma.nhanVien.findUnique({
    where: { maNV: ma },
    select: { maNV: true, hoTen: true, chucVu: true, maPhong: true, phong: { select: { tenPhong: true } } },
  });
  if (!nv) return { homNay, nhanVien: null, rows: [] };
  const n0 = thuHaiCuaTuan(nam, tuan);
  const ds = await prisma.lichVangMat.findMany({
    where: { maNV: ma, ...whereTrongKhoang(toS(n0), toS(n0 + 6)) },
    orderBy: [{ tuNgay: "asc" }, { tuBuoi: "asc" }, { id: "asc" }],
    select: SELECT_ROW,
  });
  return {
    homNay,
    nhanVien: { maNV: nv.maNV, hoTen: nv.hoTen, chucVu: nv.chucVu, maPhong: nv.maPhong, tenPhong: nv.phong.tenPhong },
    rows: ds.map(sangRow),
  };
}

export type TraCuuTheoPhong = {
  homNay: string;
  phongs: { maPhong: string; tenPhong: string }[];
  nhanViens: NhanVienGon[]; // cán bộ trong phạm vi đang xem (theo thứ tự phòng → thứ tự cán bộ)
  rows: LichVangMatRow[]; // lịch có phần nằm trong tuần
  vangHomNay: { maNV: string; loai: LoaiVangMatKey }[]; // ai vắng (ít nhất 1 buổi) hôm nay
};

/** Tra cứu theo phòng (maPhong rỗng = tất cả các phòng). Ai đăng nhập cũng xem được. */
export async function getTraCuuLichVangMatTheoPhong(
  nam: number,
  tuan: number,
  maPhong?: string
): Promise<TraCuuTheoPhong> {
  await requireSession();
  const homNay = homNayVN();
  const phongs = await prisma.phong.findMany({
    where: { hoatDong: true },
    orderBy: { thuTu: "asc" },
    select: { maPhong: true, tenPhong: true, thuTu: true },
  });
  if (!kiemTraTuan(nam, tuan)) {
    return { homNay, phongs: phongs.map(({ maPhong, tenPhong }) => ({ maPhong, tenPhong })), nhanViens: [], rows: [], vangHomNay: [] };
  }
  const phamVi: Prisma.NhanVienWhereInput = maPhong ? { maPhong } : {};
  const n0 = thuHaiCuaTuan(nam, tuan);

  const [nvs, ds, homNayDs] = await Promise.all([
    prisma.nhanVien.findMany({
      where: { hoatDong: true, ...phamVi },
      orderBy: [{ phong: { thuTu: "asc" } }, { thuTu: "asc" }, { hoTen: "asc" }],
      select: { maNV: true, hoTen: true, chucVu: true, maPhong: true, phong: { select: { tenPhong: true } } },
    }),
    prisma.lichVangMat.findMany({
      where: { ...whereTrongKhoang(toS(n0), toS(n0 + 6)), nhanVien: phamVi },
      orderBy: [{ tuNgay: "asc" }, { tuBuoi: "asc" }, { id: "asc" }],
      select: SELECT_ROW,
    }),
    prisma.lichVangMat.findMany({
      where: { ...whereTrongKhoang(homNay, homNay), nhanVien: { hoatDong: true, ...phamVi } },
      orderBy: [{ tuNgay: "asc" }, { tuBuoi: "asc" }],
      select: { maNV: true, loai: true },
    }),
  ]);

  const nhanViens: NhanVienGon[] = nvs.map((x) => ({
    maNV: x.maNV,
    hoTen: x.hoTen,
    chucVu: x.chucVu,
    maPhong: x.maPhong,
    tenPhong: x.phong.tenPhong,
  }));
  // Cán bộ đã nghỉ hẳn (hoatDong=false) nhưng còn lịch trong tuần vẫn hiện, xếp cuối phòng.
  const coSan = new Set(nhanViens.map((x) => x.maNV));
  const tenPhong = new Map(phongs.map((p) => [p.maPhong, p.tenPhong]));
  for (const d of ds) {
    if (!coSan.has(d.maNV)) {
      coSan.add(d.maNV);
      nhanViens.push({
        maNV: d.maNV,
        hoTen: d.nhanVien.hoTen,
        chucVu: d.nhanVien.chucVu,
        maPhong: d.nhanVien.maPhong,
        tenPhong: tenPhong.get(d.nhanVien.maPhong) ?? d.nhanVien.maPhong,
      });
    }
  }
  const thuTuPhong = new Map(phongs.map((p, i) => [p.maPhong, i]));
  const viTri = new Map(nhanViens.map((x, i) => [x.maNV, i]));
  nhanViens.sort(
    (a, b) =>
      (thuTuPhong.get(a.maPhong) ?? 9999) - (thuTuPhong.get(b.maPhong) ?? 9999) ||
      (viTri.get(a.maNV) ?? 0) - (viTri.get(b.maNV) ?? 0)
  );

  const daCo = new Set<string>();
  const vangHomNay: TraCuuTheoPhong["vangHomNay"] = [];
  for (const d of homNayDs) {
    if (daCo.has(d.maNV)) continue;
    daCo.add(d.maNV);
    vangHomNay.push({ maNV: d.maNV, loai: d.loai as LoaiVangMatKey });
  }

  return {
    homNay,
    phongs: phongs.map(({ maPhong, tenPhong }) => ({ maPhong, tenPhong })),
    nhanViens,
    rows: ds.map(sangRow),
    vangHomNay,
  };
}

/** Danh sách mọi cán bộ đang hoạt động (cho ô chọn "Theo cá nhân" ở trang tra cứu) */
export async function getDanhSachCanBo(): Promise<NhanVienGon[]> {
  await requireSession();
  const ds = await prisma.nhanVien.findMany({
    where: { hoatDong: true },
    orderBy: [{ phong: { thuTu: "asc" } }, { thuTu: "asc" }, { hoTen: "asc" }],
    select: { maNV: true, hoTen: true, chucVu: true, maPhong: true, phong: { select: { tenPhong: true } } },
  });
  return ds.map((x) => ({ maNV: x.maNV, hoTen: x.hoTen, chucVu: x.chucVu, maPhong: x.maPhong, tenPhong: x.phong.tenPhong }));
}

// ==========================================================================================
// KIỂM TRA DỮ LIỆU NHẬP + TRÙNG LỊCH
// ==========================================================================================

type DuLieuSach = {
  maNV: string;
  loai: LoaiVangMatKey;
  tuNgay: string;
  tuBuoi: BuoiKey;
  denNgay: string;
  denBuoi: BuoiKey;
  diaDiem: string | null;
  noiDung: string | null;
};

function lamSach(input: LichVangMatInput): { ok: true; data: DuLieuSach } | { ok: false; loi: string } {
  if (!input || typeof input !== "object") return { ok: false, loi: "Dữ liệu không hợp lệ" };
  const maNV = typeof input.maNV === "string" ? input.maNV.trim() : "";
  if (!maNV) return { ok: false, loi: "Chưa chọn người vắng" };
  if (!LOAI_VANG_MAT_KEYS.includes(input.loai)) return { ok: false, loi: "Chưa chọn loại lịch" };
  if (!laChuoiNgay(input.tuNgay) || !laChuoiNgay(input.denNgay)) return { ok: false, loi: "Ngày không hợp lệ" };
  if (!BUOI_KEYS.includes(input.tuBuoi) || !BUOI_KEYS.includes(input.denBuoi)) return { ok: false, loi: "Buổi không hợp lệ" };
  if (slot(input.tuNgay, input.tuBuoi) > slot(input.denNgay, input.denBuoi)) {
    return { ok: false, loi: "Thời điểm kết thúc phải sau thời điểm bắt đầu" };
  }
  if (toN(input.denNgay) - toN(input.tuNgay) > SO_NGAY_TOI_DA) {
    return { ok: false, loi: `Một lịch dài tối đa ${SO_NGAY_TOI_DA} ngày — vui lòng kiểm tra lại năm` };
  }
  // Nghỉ phép không có nơi đến
  const diaDiem = LOAI_VANG_MAT[input.loai].coNoiDen ? chuanHoaChuoi(input.diaDiem) : null;
  const noiDung = typeof input.noiDung === "string" && input.noiDung.trim() ? input.noiDung.trim() : null;
  if (diaDiem && diaDiem.length > DIA_DIEM_TOI_DA) return { ok: false, loi: `Nơi đến dài tối đa ${DIA_DIEM_TOI_DA} ký tự` };
  if (noiDung && noiDung.length > NOI_DUNG_TOI_DA) return { ok: false, loi: `Nội dung dài tối đa ${NOI_DUNG_TOI_DA} ký tự` };
  return {
    ok: true,
    data: { maNV, loai: input.loai, tuNgay: input.tuNgay, tuBuoi: input.tuBuoi, denNgay: input.denNgay, denBuoi: input.denBuoi, diaDiem, noiDung },
  };
}

type ClientDoc = Pick<typeof prisma, "lichVangMat">;

/** Tìm lịch đang hiệu lực của cùng người bị chồng buổi với khoảng mới (bỏ qua chính dòng đang sửa) */
async function timLichTrung(
  db: ClientDoc,
  d: Pick<DuLieuSach, "maNV" | "tuNgay" | "tuBuoi" | "denNgay" | "denBuoi">,
  boQuaId?: number
) {
  const ung = await db.lichVangMat.findMany({
    where: {
      maNV: d.maNV,
      ...whereTrongKhoang(d.tuNgay, d.denNgay),
      ...(boQuaId ? { id: { not: boQuaId } } : {}),
    },
    select: { id: true, loai: true, tuNgay: true, tuBuoi: true, denNgay: true, denBuoi: true, diaDiem: true },
    orderBy: [{ tuNgay: "asc" }, { tuBuoi: "asc" }],
  });
  const a1 = slot(d.tuNgay, d.tuBuoi);
  const a2 = slot(d.denNgay, d.denBuoi);
  return ung
    .map((x) => ({
      id: x.id,
      loai: x.loai as LoaiVangMatKey,
      tuNgay: dateSangChuoi(x.tuNgay),
      tuBuoi: x.tuBuoi as BuoiKey,
      denNgay: dateSangChuoi(x.denNgay),
      denBuoi: x.denBuoi as BuoiKey,
      diaDiem: x.diaDiem,
    }))
    .filter((x) => chongNhau(a1, a2, slot(x.tuNgay, x.tuBuoi), slot(x.denNgay, x.denBuoi)));
}

function cauBaoTrung(ds: Awaited<ReturnType<typeof timLichTrung>>): string {
  const x = ds[0];
  const L = LOAI_VANG_MAT[x.loai];
  const noi = L.coNoiDen && x.diaDiem ? ` (${x.diaDiem})` : "";
  const them = ds.length > 1 ? ` và ${ds.length - 1} lịch khác` : "";
  return `Trùng buổi với lịch đã có: ${L.ten} – ${moTaKhoang(x)}${noi}${them}`;
}

/** Kiểm tra nhanh khi đang nhập (để báo trùng ngay trên form). Server vẫn kiểm tra lại khi lưu. */
export async function kiemTraTrungLichVangMat(
  input: Pick<LichVangMatInput, "maNV" | "tuNgay" | "tuBuoi" | "denNgay" | "denBuoi">,
  boQuaId?: number
): Promise<{ trung: string | null }> {
  await requireSession();
  if (
    !input ||
    typeof input.maNV !== "string" ||
    !laChuoiNgay(input.tuNgay) ||
    !laChuoiNgay(input.denNgay) ||
    !BUOI_KEYS.includes(input.tuBuoi) ||
    !BUOI_KEYS.includes(input.denBuoi) ||
    slot(input.tuNgay, input.tuBuoi) > slot(input.denNgay, input.denBuoi) ||
    toN(input.denNgay) - toN(input.tuNgay) > SO_NGAY_TOI_DA
  ) {
    return { trung: null };
  }
  const ds = await timLichTrung(prisma, input, typeof boQuaId === "number" ? boQuaId : undefined);
  return { trung: ds.length ? cauBaoTrung(ds) : null };
}

/** Khoá theo từng cán bộ trong transaction — 2 lần lưu cùng lúc cho cùng 1 người không thể cùng lọt
 *  qua bước kiểm tra trùng. Khoá tự nhả khi transaction kết thúc. */
async function khoaTheoCanBo(tx: PrismaTx, maNV: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"lich_vang_mat:" + maNV}))`;
}

class LoiNghiepVu extends Error {}

// ==========================================================================================
// GHI
// ==========================================================================================

export async function taoLichVangMat(input: LichVangMatInput): Promise<KetQua<{ id: number }>> {
  const s = await requireSession();
  const u = nguoiDung(s);
  const sach = lamSach(input);
  if (!sach.ok) return sach;
  const d = sach.data;

  const nv = await prisma.nhanVien.findUnique({ where: { maNV: d.maNV }, select: { maNV: true, maPhong: true, hoatDong: true } });
  if (!nv || !nv.hoatDong) return { ok: false, loi: "Không tìm thấy cán bộ hoặc cán bộ đã ngừng hoạt động" };
  if (!coQuyenNhapCho(u, nv)) return { ok: false, loi: "Bạn không có quyền nhập lịch cho cán bộ này" };

  const homNay = homNayVN();
  if (!u.isAdmin && toN(d.tuNgay) < toN(homNay) - SO_NGAY_NHAP_LUI) {
    return { ok: false, loi: `Chỉ được nhập lùi tối đa ${SO_NGAY_NHAP_LUI} ngày` };
  }

  try {
    const id = await prisma.$transaction(async (tx) => {
      await khoaTheoCanBo(tx, d.maNV);
      const trung = await timLichTrung(tx, d);
      if (trung.length) throw new LoiNghiepVu(cauBaoTrung(trung));
      const moi = await tx.lichVangMat.create({
        data: {
          maNV: d.maNV,
          loai: d.loai,
          tuNgay: chuoiSangDate(d.tuNgay),
          tuBuoi: d.tuBuoi,
          denNgay: chuoiSangDate(d.denNgay),
          denBuoi: d.denBuoi,
          diaDiem: d.diaDiem,
          noiDung: d.noiDung,
          trangThai: "DA_DUYET", // chưa bật quy trình duyệt
          nguoiTaoId: s.maNV,
        },
        select: { id: true },
      });
      return moi.id;
    });
    DUONG_DAN.forEach((p) => revalidatePath(p));
    return { ok: true, id };
  } catch (e) {
    if (e instanceof LoiNghiepVu) return { ok: false, loi: e.message };
    throw e;
  }
}

/** Đọc dòng hiện có + kiểm tra quyền sửa/xoá + khoá lịch đã qua */
async function layDongDuocSua(
  db: ClientDoc,
  id: number,
  s: SessionPayload
): Promise<{ ok: true; row: { id: number; maNV: string; maPhong: string; nguoiTaoId: string; tuNgay: string; denNgay: string } } | { ok: false; loi: string }> {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, loi: "Lịch không hợp lệ" };
  const cu = await db.lichVangMat.findFirst({
    where: { id, isDeleted: false },
    select: { id: true, maNV: true, nguoiTaoId: true, tuNgay: true, denNgay: true, nhanVien: { select: { maPhong: true } } },
  });
  if (!cu) return { ok: false, loi: "Lịch không còn tồn tại (có thể đã bị xoá)" };
  const row = {
    id: cu.id,
    maNV: cu.maNV,
    maPhong: cu.nhanVien.maPhong,
    nguoiTaoId: cu.nguoiTaoId,
    tuNgay: dateSangChuoi(cu.tuNgay),
    denNgay: dateSangChuoi(cu.denNgay),
  };
  const u = nguoiDung(s);
  if (!coQuyenSuaXoa(u, row)) return { ok: false, loi: "Bạn không có quyền sửa/xoá lịch này" };
  if (!u.isAdmin && daKhoa(row, homNayVN())) return { ok: false, loi: "Lịch đã qua nên đã khoá, chỉ Admin sửa/xoá được" };
  return { ok: true, row };
}

export async function suaLichVangMat(id: number, input: LichVangMatInput): Promise<KetQua> {
  const s = await requireSession();
  const u = nguoiDung(s);
  const sach = lamSach(input);
  if (!sach.ok) return sach;
  const d = sach.data;

  const kt = await layDongDuocSua(prisma, id, s);
  if (!kt.ok) return kt;
  // Không đổi người vắng khi sửa — muốn đổi người thì xoá lịch này và nhập lịch mới.
  if (d.maNV !== kt.row.maNV) return { ok: false, loi: "Không đổi được người vắng khi sửa lịch" };

  const homNay = homNayVN();
  if (!u.isAdmin) {
    // Giữ nguyên ngày bắt đầu cũ thì được (lịch dài ngày đang diễn ra); đổi sang ngày mới thì chỉ lùi tối đa N ngày
    if (d.tuNgay !== kt.row.tuNgay && toN(d.tuNgay) < toN(homNay) - SO_NGAY_NHAP_LUI) {
      return { ok: false, loi: `Chỉ được nhập lùi tối đa ${SO_NGAY_NHAP_LUI} ngày` };
    }
    if (toN(d.denNgay) < toN(homNay) - SO_NGAY_NHAP_LUI) {
      return { ok: false, loi: `Chỉ được nhập lùi tối đa ${SO_NGAY_NHAP_LUI} ngày` };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await khoaTheoCanBo(tx, d.maNV);
      // Đọc + kiểm tra quyền lại trong transaction (dòng có thể vừa bị người khác xoá)
      const lai = await layDongDuocSua(tx, id, s);
      if (!lai.ok) throw new LoiNghiepVu(lai.loi);
      const trung = await timLichTrung(tx, d, id);
      if (trung.length) throw new LoiNghiepVu(cauBaoTrung(trung));
      await tx.lichVangMat.update({
        where: { id },
        data: {
          loai: d.loai,
          tuNgay: chuoiSangDate(d.tuNgay),
          tuBuoi: d.tuBuoi,
          denNgay: chuoiSangDate(d.denNgay),
          denBuoi: d.denBuoi,
          diaDiem: d.diaDiem,
          noiDung: d.noiDung,
          nguoiCapNhatId: s.maNV,
        },
      });
    });
    DUONG_DAN.forEach((p) => revalidatePath(p));
    return { ok: true };
  } catch (e) {
    if (e instanceof LoiNghiepVu) return { ok: false, loi: e.message };
    throw e;
  }
}

/** Xoá mềm (is_deleted = true) — dữ liệu vẫn còn trong DB để tra lại khi cần */
export async function xoaLichVangMat(id: number): Promise<KetQua> {
  const s = await requireSession();
  const kt = await layDongDuocSua(prisma, id, s);
  if (!kt.ok) return kt;
  const kq = await prisma.lichVangMat.updateMany({
    where: { id, isDeleted: false },
    data: { isDeleted: true, xoaLuc: new Date(), nguoiXoaId: s.maNV },
  });
  if (kq.count === 0) return { ok: false, loi: "Lịch không còn tồn tại (có thể đã bị xoá)" };
  DUONG_DAN.forEach((p) => revalidatePath(p));
  return { ok: true };
}
