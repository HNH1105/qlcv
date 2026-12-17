"use server";

// ==========================================================================================
// ==========  TÍNH NĂNG MỚI – TÀI LIỆU TẬP HUẤN / CUỘC HỌP (QR) — SERVER ACTIONS  ==========
// ==========================================================================================
// Bảng tai_lieu_su_kien (cuối prisma/schema.prisma). File mới, không sửa tính năng cũ nào.
//
// QUY TRÌNH:
//   • Mọi cán bộ đã đăng nhập tạo được. Chuyên viên: Lưu nháp / Gửi duyệt (→ CHO_DUYET).
//     Admin: Lưu nháp / Đăng ngay (→ DA_DANG).
//   • Admin duyệt (→ DA_DANG, chọn công khai / không công khai) hoặc trả lại (→ TRA_LAI + ý kiến).
//   • Tài liệu ĐÃ ĐĂNG: chuyên viên sửa → lưu vào cột ban_sua (bản sửa chờ duyệt), trang công khai
//     vẫn hiện bản cũ tới khi admin duyệt bản sửa. Admin sửa → áp dụng ngay.
//   • Xoá mềm (xoa_luc). Bản đã xoá quá 90 ngày tự xoá hẳn khi admin mở danh sách.
//
// QUY ƯỚC TRẢ LỖI: lỗi nghiệp vụ trả { ok: false, loi } (giống lich-vang-mat.ts) để bản production
// vẫn hiện được lý do. Mọi thao tác ghi dùng điều kiện "capNhatLuc chưa đổi" để tránh 2 người sửa
// đè nhau: ai lưu sau sẽ được báo tải lại.

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSession, type SessionPayload } from "@/lib/auth/session";
import {
  GIOI_HAN,
  SO_NGAY_GIU_BAN_XOA,
  docBanSua,
  docDanhSachLink,
  giongNhau,
  homNayVN,
  kiemTraNoiDung,
  noiDungCua,
  quyenTaiLieu,
  sinhMa,
  type BanSua,
  type HanhDongLuu,
  type LoaiSuKienKey,
  type NguoiGon,
  type NoiDungTaiLieu,
  type TabTaiLieu,
  type TaiLieuRow,
  type TrangThaiTaiLieuKey,
} from "@/lib/tai-lieu/chung";

export type KetQuaTL<T = undefined> = ({ ok: true } & (T extends undefined ? unknown : T)) | { ok: false; loi: string };

const DUONG_DAN = "/tai-lieu";
const LOI_DOI_NGAM = "Tài liệu vừa được người khác thay đổi. Đóng cửa sổ, tải lại danh sách rồi thử lại.";
const LOI_KHONG_THAY = "Không tìm thấy tài liệu (có thể đã bị xoá).";

const SELECT = {
  id: true,
  ma: true,
  loai: true,
  tieuDe: true,
  tuNgay: true,
  denNgay: true,
  gio: true,
  diaDiem: true,
  noiDung: true,
  taiLieu: true,
  banDo: true, // MỚI 17/12/2026 – bản đồ Google Maps
  trangThai: true,
  congKhai: true,
  dangLuc: true,
  doiNoiDungLuc: true,
  banSua: true,
  nguoiTao: true,
  taoLuc: true,
  nguoiCapNhat: true,
  capNhatLuc: true,
  nguoiDuyet: true,
  duyetLuc: true,
  yKienDuyet: true,
  xoaLuc: true,
} satisfies Prisma.TaiLieuSuKienSelect;

type DongDb = Prisma.TaiLieuSuKienGetPayload<{ select: typeof SELECT }>;

function ngay(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

function chuoiSangDate(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

function nguoiDung(s: SessionPayload) {
  return { maNV: s.maNV, isAdmin: !!s.isAdmin };
}

function noiDungDb(d: DongDb): NoiDungTaiLieu {
  return {
    loai: d.loai as LoaiSuKienKey,
    tieuDe: d.tieuDe,
    tuNgay: ngay(d.tuNgay)!,
    denNgay: ngay(d.denNgay),
    gio: d.gio,
    diaDiem: d.diaDiem,
    noiDung: d.noiDung,
    taiLieu: docDanhSachLink(d.taiLieu),
    banDo: d.banDo, // MỚI 17/12/2026
  };
}

/** Các cột ghi xuống DB từ 1 bản nội dung đã kiểm tra */
function cotNoiDung(nd: NoiDungTaiLieu) {
  return {
    loai: nd.loai,
    tieuDe: nd.tieuDe,
    tuNgay: chuoiSangDate(nd.tuNgay),
    denNgay: nd.denNgay ? chuoiSangDate(nd.denNgay) : null,
    gio: nd.gio,
    diaDiem: nd.diaDiem,
    noiDung: nd.noiDung,
    taiLieu: nd.taiLieu as unknown as Prisma.InputJsonValue,
    banDo: nd.banDo, // MỚI 17/12/2026
  };
}

async function layTen(maNVs: (string | null | undefined)[]): Promise<Map<string, string>> {
  const ds = [...new Set(maNVs.filter((x): x is string => !!x))];
  if (ds.length === 0) return new Map();
  const nv = await prisma.nhanVien.findMany({ where: { maNV: { in: ds } }, select: { maNV: true, hoTen: true } });
  return new Map(nv.map((x) => [x.maNV, x.hoTen]));
}

function gon(ten: Map<string, string>, ma: string | null): NguoiGon | null {
  return ma ? { maNV: ma, hoTen: ten.get(ma) ?? ma } : null;
}

// MỚI 17/12/2026 – bản sửa gửi TRƯỚC khi có ô "Bản đồ" không có trường banDo → coi như giữ bản đồ hiện tại
// (tránh duyệt bản sửa cũ làm mất bản đồ admin vừa gắn).
function docBanSuaDb(d: DongDb): BanSua | null {
  const bs = docBanSua(d.banSua);
  if (!bs) return null;
  const nd = (d.banSua as unknown as { noiDung?: Record<string, unknown> } | null)?.noiDung;
  if (!nd || !("banDo" in nd)) bs.noiDung = { ...bs.noiDung, banDo: d.banDo };
  return bs;
}

function sangRow(d: DongDb, ten: Map<string, string>): TaiLieuRow {
  const banSua = docBanSuaDb(d); // MỚI 17/12/2026 (trước: docBanSua(d.banSua))
  return {
    ...noiDungDb(d),
    id: d.id,
    ma: d.ma,
    trangThai: d.trangThai as TrangThaiTaiLieuKey,
    congKhai: d.congKhai,
    dangLuc: iso(d.dangLuc),
    doiNoiDungLuc: iso(d.doiNoiDungLuc),
    banSua,
    nguoiTao: gon(ten, d.nguoiTao)!,
    taoLuc: d.taoLuc.toISOString(),
    nguoiCapNhat: gon(ten, d.nguoiCapNhat),
    capNhatLuc: d.capNhatLuc.toISOString(),
    nguoiDuyet: gon(ten, d.nguoiDuyet),
    duyetLuc: iso(d.duyetLuc),
    yKienDuyet: d.yKienDuyet,
    xoaLuc: iso(d.xoaLuc),
    tenNguoiGuiBanSua: banSua ? ten.get(banSua.nguoiGui) ?? banSua.nguoiGui : null,
  };
}

async function sangRows(ds: DongDb[]): Promise<TaiLieuRow[]> {
  const ma: string[] = [];
  for (const d of ds) {
    ma.push(d.nguoiTao);
    if (d.nguoiCapNhat) ma.push(d.nguoiCapNhat);
    if (d.nguoiDuyet) ma.push(d.nguoiDuyet);
    const bs = docBanSua(d.banSua);
    if (bs) ma.push(bs.nguoiGui);
  }
  const ten = await layTen(ma);
  return ds.map((d) => sangRow(d, ten));
}

/** Lấy 1 dòng + quyền của người đang đăng nhập (chưa kiểm tra quyền cụ thể) */
async function layDong(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  return prisma.taiLieuSuKien.findUnique({ where: { id }, select: SELECT });
}

function quyenCua(s: SessionPayload, d: DongDb) {
  return quyenTaiLieu(nguoiDung(s), {
    nguoiTao: d.nguoiTao,
    trangThai: d.trangThai as TrangThaiTaiLieuKey,
    xoaLuc: iso(d.xoaLuc),
    banSua: docBanSua(d.banSua),
  });
}

/** Ghi có điều kiện: chỉ ghi khi bản ghi chưa bị ai thay đổi kể từ lúc đọc */
async function ghiNeuChuaDoi(d: DongDb, data: Prisma.TaiLieuSuKienUpdateManyMutationInput): Promise<boolean> {
  const kq = await prisma.taiLieuSuKien.updateMany({
    where: { id: d.id, capNhatLuc: d.capNhatLuc },
    data: { ...data, capNhatLuc: new Date() },
  });
  return kq.count === 1;
}

function chuoiYKien(s: unknown): string {
  return typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "";
}

/** Xoá hẳn các bản đã xoá mềm quá 90 ngày (chạy khi admin mở danh sách) */
async function donBanXoaCu() {
  const moc = new Date(Date.now() - SO_NGAY_GIU_BAN_XOA * 86400000);
  // MỚI 17/12/2026 – xoá luôn lượt xem của các bản sắp xoá hẳn
  const cu = await prisma.taiLieuSuKien.findMany({ where: { xoaLuc: { lt: moc } }, select: { ma: true } });
  if (cu.length > 0) {
    await prisma.luotXemTaiLieu.deleteMany({ where: { ma: { in: cu.map((x) => x.ma) } } }).catch(() => undefined);
  }
  await prisma.taiLieuSuKien.deleteMany({ where: { xoaLuc: { lt: moc } } });
}

/** MỚI 17/12/2026 – lượt xem trên trang công khai (bảng luot_xem_tai_lieu, hàm cong_khai.dem_xem ghi).
 *  Lỗi (VD chưa chạy migration) → trả rỗng, danh sách vẫn hiện bình thường. */
async function docLuotXem(cacMa: string[]): Promise<Record<string, number>> {
  if (cacMa.length === 0) return {};
  try {
    const ds = await prisma.luotXemTaiLieu.findMany({ where: { ma: { in: cacMa } }, select: { ma: true, luot: true } });
    return Object.fromEntries(ds.map((x) => [x.ma, x.luot]));
  } catch (e) {
    console.error("Không đọc được lượt xem", e);
    return {};
  }
}

function lamMoi() {
  revalidatePath(DUONG_DAN);
}

// ==========================================================================================
// ĐỌC
// ==========================================================================================

export type DanhSachTaiLieu = {
  rows: TaiLieuRow[];
  tab: TabTaiLieu;
  laAdmin: boolean;
  maNV: string;
  demChoDuyet: number;
  cacNam: number[];
  homNay: string;
  goc: string | null; // địa chỉ trang công khai (biến môi trường TAI_LIEU_URL), null = chưa đặt
  luotXem: Record<string, number>; // MỚI 17/12/2026 – mã → số lượt xem trên trang công khai
};

export async function getTaiLieuDanhSach(input: { tab?: TabTaiLieu; nam?: number | null; tuKhoa?: string }): Promise<DanhSachTaiLieu> {
  const s = await requireSession();
  const laAdmin = !!s.isAdmin;
  const tabHopLe: TabTaiLieu[] = ["cua-toi", "cho-duyet", "tat-ca", "da-xoa"];
  let tab: TabTaiLieu = tabHopLe.includes(input.tab as TabTaiLieu) ? (input.tab as TabTaiLieu) : "cua-toi";
  if (!laAdmin) tab = "cua-toi";
  if (laAdmin) await donBanXoaCu();

  let where: Prisma.TaiLieuSuKienWhereInput;
  if (tab === "cua-toi") where = { nguoiTao: s.maNV, xoaLuc: null };
  else if (tab === "cho-duyet")
    where = {
      xoaLuc: null,
      OR: [{ trangThai: "CHO_DUYET" }, { banSua: { path: ["trangThai"], equals: "CHO_DUYET" } }],
    };
  else if (tab === "tat-ca") where = { xoaLuc: null };
  else where = { xoaLuc: { not: null } };

  // Danh sách năm có dữ liệu (theo tab) để chọn
  const moc = await prisma.taiLieuSuKien.aggregate({ where, _min: { tuNgay: true }, _max: { tuNgay: true } });
  const namHienTai = Number(homNayVN().slice(0, 4));
  const namMin = moc._min.tuNgay ? moc._min.tuNgay.getUTCFullYear() : namHienTai;
  const namMax = Math.max(moc._max.tuNgay ? moc._max.tuNgay.getUTCFullYear() : namHienTai, namHienTai);
  const cacNam: number[] = [];
  for (let y = namMax; y >= namMin && cacNam.length < 30; y--) cacNam.push(y);

  const loc: Prisma.TaiLieuSuKienWhereInput[] = [where];
  const nam = input.nam;
  if (tab !== "cho-duyet" && typeof nam === "number" && Number.isInteger(nam) && nam >= 2000 && nam <= 2100) {
    loc.push({ tuNgay: { gte: chuoiSangDate(`${nam}-01-01`), lte: chuoiSangDate(`${nam}-12-31`) } });
  }
  const tuKhoa = (input.tuKhoa ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  if (tuKhoa) loc.push({ tieuDe: { contains: tuKhoa, mode: "insensitive" } });

  const ds = await prisma.taiLieuSuKien.findMany({
    where: { AND: loc },
    orderBy: tab === "cho-duyet" ? [{ capNhatLuc: "asc" }] : [{ tuNgay: "desc" }, { id: "desc" }],
    take: 500,
    select: SELECT,
  });

  const demChoDuyet = laAdmin
    ? await prisma.taiLieuSuKien.count({
        where: {
          xoaLuc: null,
          OR: [{ trangThai: "CHO_DUYET" }, { banSua: { path: ["trangThai"], equals: "CHO_DUYET" } }],
        },
      })
    : 0;

  const goc = (process.env.TAI_LIEU_URL ?? "").trim().replace(/\/+$/, "");

  return {
    luotXem: await docLuotXem(ds.map((d) => d.ma)), // MỚI 17/12/2026
    rows: await sangRows(ds),
    tab,
    laAdmin,
    maNV: s.maNV,
    demChoDuyet,
    cacNam,
    homNay: homNayVN(),
    goc: /^https?:\/\/[^\s/]+/.test(goc) ? goc : null,
  };
}

/** 1 tài liệu (để mở form sửa / duyệt với dữ liệu mới nhất) */
export async function getTaiLieu(id: number): Promise<KetQuaTL<{ row: TaiLieuRow }>> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d) return { ok: false, loi: LOI_KHONG_THAY };
  if (!quyenCua(s, d).xem) return { ok: false, loi: "Bạn không có quyền xem tài liệu này." };
  const [row] = await sangRows([d]);
  return { ok: true, row };
}

// ==========================================================================================
// TẠO / SỬA
// ==========================================================================================

export type TaiLieuInput = NoiDungTaiLieu & { congKhai: boolean };

/** Tạo mới. Chuyên viên: nhap | gui (→ Chờ duyệt). Admin: nhap | dang (→ Đã đăng ngay). */
export async function taoTaiLieu(
  input: TaiLieuInput,
  hanhDong: HanhDongLuu
): Promise<KetQuaTL<{ id: number; ma: string; trangThai: TrangThaiTaiLieuKey; thongBao: string }>> {
  const s = await requireSession();
  const laAdmin = !!s.isAdmin;
  const nhap = hanhDong === "nhap";
  const kt = kiemTraNoiDung(input, !nhap);
  if (!kt.ok) return kt;
  const congKhai = input?.congKhai !== false;
  const bayGio = new Date();

  const trangThai: TrangThaiTaiLieuKey = nhap ? "NHAP" : laAdmin ? "DA_DANG" : "CHO_DUYET";
  const data = {
    ...cotNoiDung(kt.data),
    congKhai,
    trangThai,
    nguoiTao: s.maNV,
    nguoiCapNhat: s.maNV,
    ...(trangThai === "DA_DANG" ? { dangLuc: bayGio, nguoiDuyet: s.maNV, duyetLuc: bayGio } : {}),
  };

  // Mã ngẫu nhiên: trùng (rất hiếm) thì sinh lại
  for (let lan = 0; lan < 6; lan++) {
    try {
      const r = await prisma.taiLieuSuKien.create({ data: { ...data, ma: sinhMa() }, select: { id: true, ma: true } });
      lamMoi();
      const thongBao =
        trangThai === "DA_DANG"
          ? "Đã đăng. Có thể tải mã QR ngay."
          : trangThai === "CHO_DUYET"
            ? "Đã gửi duyệt. Admin duyệt xong mới hiện trên trang công khai."
            : "Đã lưu nháp.";
      return { ok: true, id: r.id, ma: r.ma, trangThai, thongBao };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  return { ok: false, loi: "Không tạo được mã cho tài liệu, vui lòng thử lại." };
}

/**
 * Sửa. capNhatLucDaXem = capNhatLuc lúc mở form (chống sửa đè).
 *   • Chưa đăng (Nháp / Chờ duyệt / Trả lại): người tạo hoặc admin sửa; hanhDong quyết trạng thái mới.
 *   • Đã đăng – admin: áp dụng ngay (đổi nội dung thì cập nhật doiNoiDungLuc).
 *   • Đã đăng – người tạo (chuyên viên): lưu thành BẢN SỬA CHỜ DUYỆT, bản công khai giữ nguyên.
 */
export async function suaTaiLieu(
  id: number,
  input: TaiLieuInput,
  hanhDong: HanhDongLuu,
  capNhatLucDaXem: string
): Promise<KetQuaTL<{ trangThai: TrangThaiTaiLieuKey; thongBao: string; laBanSua: boolean }>> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || d.xoaLuc) return { ok: false, loi: LOI_KHONG_THAY };
  if (d.capNhatLuc.toISOString() !== capNhatLucDaXem) return { ok: false, loi: LOI_DOI_NGAM };
  const q = quyenCua(s, d);
  if (!q.sua) return { ok: false, loi: "Bạn không có quyền sửa tài liệu này." };

  const laAdmin = !!s.isAdmin;
  const trangThaiCu = d.trangThai as TrangThaiTaiLieuKey;
  const bayGio = new Date();
  const congKhai = input?.congKhai !== false;

  // ----- Đã đăng -----
  if (trangThaiCu === "DA_DANG") {
    const kt = kiemTraNoiDung(input, true);
    if (!kt.ok) return kt;
    const cu = noiDungDb(d);
    const doiNoiDung = !giongNhau(cu, kt.data);

    if (laAdmin) {
      const ok = await ghiNeuChuaDoi(d, {
        ...cotNoiDung(kt.data),
        congKhai,
        nguoiCapNhat: s.maNV,
        ...(doiNoiDung ? { doiNoiDungLuc: bayGio } : {}),
      });
      if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
      lamMoi();
      return {
        ok: true,
        trangThai: "DA_DANG",
        laBanSua: false,
        thongBao: doiNoiDung
          ? "Đã cập nhật. Trang công khai đổi sau tối đa khoảng 1 phút, mã QR giữ nguyên."
          : "Đã lưu.",
      };
    }

    // Chuyên viên → bản sửa chờ duyệt
    if (!q.guiBanSua) return { ok: false, loi: "Bạn không có quyền sửa tài liệu này." };
    if (!doiNoiDung) return { ok: false, loi: "Chưa có thay đổi nào so với bản đang công khai." };
    const banSua: BanSua = {
      trangThai: "CHO_DUYET",
      goc: d.capNhatLuc.toISOString(),
      nguoiGui: s.maNV,
      guiLuc: bayGio.toISOString(),
      yKien: null,
      noiDung: kt.data,
    };
    const ok = await ghiNeuChuaDoi(d, { banSua: banSua as unknown as Prisma.InputJsonValue, nguoiCapNhat: s.maNV });
    if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
    lamMoi();
    return {
      ok: true,
      trangThai: "DA_DANG",
      laBanSua: true,
      thongBao: "Đã gửi bản sửa. Trang công khai vẫn hiện bản cũ tới khi admin duyệt.",
    };
  }

  // ----- Chưa đăng -----
  const nhap = hanhDong === "nhap";
  const kt = kiemTraNoiDung(input, !nhap);
  if (!kt.ok) return kt;
  const trangThai: TrangThaiTaiLieuKey = nhap ? "NHAP" : laAdmin ? "DA_DANG" : "CHO_DUYET";
  const ok = await ghiNeuChuaDoi(d, {
    ...cotNoiDung(kt.data),
    congKhai,
    trangThai,
    nguoiCapNhat: s.maNV,
    ...(trangThai === "CHO_DUYET" ? { yKienDuyet: null } : {}),
    ...(trangThai === "DA_DANG"
      ? { dangLuc: d.dangLuc ?? bayGio, nguoiDuyet: s.maNV, duyetLuc: bayGio, yKienDuyet: null }
      : {}),
  });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return {
    ok: true,
    trangThai,
    laBanSua: false,
    thongBao:
      trangThai === "DA_DANG"
        ? "Đã đăng. Có thể tải mã QR ngay."
        : trangThai === "CHO_DUYET"
          ? "Đã gửi duyệt."
          : "Đã lưu nháp.",
  };
}

// ==========================================================================================
// DUYỆT (chỉ admin)
// ==========================================================================================

async function batDauThaoTac(id: number, capNhatLucDaXem: string | undefined) {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || d.xoaLuc) return { s, d: null as DongDb | null, loi: LOI_KHONG_THAY };
  if (capNhatLucDaXem && d.capNhatLuc.toISOString() !== capNhatLucDaXem) return { s, d: null, loi: LOI_DOI_NGAM };
  return { s, d, loi: "" };
}

/** Duyệt tài liệu đang Chờ duyệt → Đã đăng (admin chọn công khai / không công khai) */
export async function duyetTaiLieu(id: number, congKhai: boolean, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).duyet) return { ok: false, loi: "Tài liệu không ở trạng thái chờ duyệt, hoặc bạn không có quyền duyệt." };
  const kt = kiemTraNoiDung(noiDungDb(d), true);
  if (!kt.ok) return { ok: false, loi: `Chưa duyệt được: ${kt.loi}` };
  const bayGio = new Date();
  const ok = await ghiNeuChuaDoi(d, {
    trangThai: "DA_DANG",
    congKhai: congKhai !== false,
    dangLuc: d.dangLuc ?? bayGio,
    nguoiDuyet: s.maNV,
    duyetLuc: bayGio,
    yKienDuyet: null,
  });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Trả lại tài liệu đang Chờ duyệt (bắt buộc ý kiến) */
export async function traLaiTaiLieu(id: number, yKien: string, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).traLai) return { ok: false, loi: "Tài liệu không ở trạng thái chờ duyệt, hoặc bạn không có quyền." };
  const yk = chuoiYKien(yKien);
  if (!yk) return { ok: false, loi: "Nhập ý kiến (lý do trả lại) để người gửi biết cần sửa gì." };
  if (yk.length > GIOI_HAN.yKien) return { ok: false, loi: `Ý kiến dài quá ${GIOI_HAN.yKien} ký tự.` };
  const ok = await ghiNeuChuaDoi(d, {
    trangThai: "TRA_LAI",
    yKienDuyet: yk,
    nguoiDuyet: s.maNV,
    duyetLuc: new Date(),
  });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Duyệt bản sửa: chép nội dung đề xuất vào bản chính, mã QR giữ nguyên */
export async function duyetBanSua(id: number, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).duyetBanSua) return { ok: false, loi: "Không có bản sửa đang chờ duyệt, hoặc bạn không có quyền." };
  const bs = docBanSuaDb(d)!; // MỚI 17/12/2026 (trước: docBanSua(d.banSua))
  const kt = kiemTraNoiDung(bs.noiDung, true);
  if (!kt.ok) return { ok: false, loi: `Bản sửa chưa hợp lệ: ${kt.loi}` };
  const bayGio = new Date();
  const ok = await ghiNeuChuaDoi(d, {
    ...cotNoiDung(kt.data),
    banSua: Prisma.DbNull,
    doiNoiDungLuc: bayGio,
    nguoiCapNhat: bs.nguoiGui || s.maNV,
    nguoiDuyet: s.maNV,
    duyetLuc: bayGio,
  });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Trả lại bản sửa (bản công khai không đổi) */
export async function traLaiBanSua(id: number, yKien: string, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).traLaiBanSua) return { ok: false, loi: "Không có bản sửa đang chờ duyệt, hoặc bạn không có quyền." };
  const yk = chuoiYKien(yKien);
  if (!yk) return { ok: false, loi: "Nhập ý kiến (lý do trả lại) để người gửi biết cần sửa gì." };
  if (yk.length > GIOI_HAN.yKien) return { ok: false, loi: `Ý kiến dài quá ${GIOI_HAN.yKien} ký tự.` };
  const bs = docBanSua(d.banSua)!;
  const moi: BanSua = { ...bs, trangThai: "TRA_LAI", yKien: yk };
  const ok = await ghiNeuChuaDoi(d, { banSua: moi as unknown as Prisma.InputJsonValue, nguoiDuyet: s.maNV, duyetLuc: new Date() });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Huỷ bản sửa (người gửi hoặc admin) */
export async function huyBanSua(id: number, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).huyBanSua) return { ok: false, loi: "Không có bản sửa để huỷ, hoặc bạn không có quyền." };
  const ok = await ghiNeuChuaDoi(d, { banSua: Prisma.DbNull, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Đổi công khai / không công khai cho tài liệu đã đăng (admin) */
export async function doiCongKhaiTaiLieu(id: number, congKhai: boolean, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).doiCongKhai) return { ok: false, loi: "Bạn không có quyền đổi chế độ hiển thị." };
  const ok = await ghiNeuChuaDoi(d, { congKhai: congKhai !== false, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Gỡ tài liệu đã đăng xuống (về Nháp). Bản sửa đang chờ (nếu có) bị huỷ. Mã QR giữ nguyên. */
export async function goTaiLieu(id: number, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).go) return { ok: false, loi: "Bạn không có quyền gỡ tài liệu này." };
  const ok = await ghiNeuChuaDoi(d, { trangThai: "NHAP", banSua: Prisma.DbNull, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

// ==========================================================================================
// XOÁ / KHÔI PHỤC
// ==========================================================================================

/** Xoá mềm. Người tạo: khi chưa đăng. Admin: mọi lúc. Giữ 90 ngày rồi xoá hẳn. */
export async function xoaTaiLieu(id: number, capNhatLucDaXem?: string): Promise<KetQuaTL> {
  const { s, d, loi } = await batDauThaoTac(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).xoa) return { ok: false, loi: "Bạn không có quyền xoá tài liệu này (tài liệu đã đăng chỉ admin xoá được)." };
  const ok = await ghiNeuChuaDoi(d, { xoaLuc: new Date(), nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Khôi phục bản đã xoá (admin, trong 90 ngày) */
export async function khoiPhucTaiLieu(id: number): Promise<KetQuaTL> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || !d.xoaLuc) return { ok: false, loi: "Không tìm thấy tài liệu đã xoá này (có thể đã quá 90 ngày)." };
  if (!quyenCua(s, d).khoiPhuc) return { ok: false, loi: "Chỉ admin khôi phục được tài liệu." };
  const ok = await ghiNeuChuaDoi(d, { xoaLuc: null, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Bản nội dung hiện tại (để form sửa / so sánh dùng) – tiện ích cho client */
export async function getNoiDungHienTai(id: number): Promise<KetQuaTL<{ noiDung: NoiDungTaiLieu }>> {
  const kq = await getTaiLieu(id);
  if (!kq.ok) return kq;
  return { ok: true, noiDung: noiDungCua(kq.row) };
}
