"use server";

// ==========================================================================================
// ====  MỚI (17/12/2026) – THƯ VIỆN "HƯỚNG DẪN & PHẦN MỀM" — SERVER ACTIONS  ================
// ==========================================================================================
// Bảng tai_lieu_thu_vien (cuối prisma/schema.prisma). File mới, không sửa tính năng cũ nào.
// Quy trình giống tài liệu họp (src/lib/actions/tai-lieu.ts):
//   • Mọi cán bộ: tạo bài nhóm "Hướng dẫn" → Lưu nháp / Gửi duyệt. Nhóm "Kỹ thuật" (file cài đặt):
//     chỉ admin.
//   • Gửi duyệt / Đăng / Gửi bản sửa: BẮT BUỘC tick "Tài liệu không chứa thông tin người bệnh,
//     tài khoản, mật khẩu" (kiểm tra ở server, không lưu).
//   • Bài đã đăng: chuyên viên sửa → bản sửa chờ duyệt; admin sửa → áp dụng ngay.
//   • Admin: ghim lên trang chủ, đánh dấu "đã có bản mới" (thay_bang), gỡ, xoá, khôi phục.
//   • Xoá mềm, quá 90 ngày tự xoá hẳn khi admin mở danh sách.
// Mọi thao tác ghi có điều kiện "capNhatLuc chưa đổi" (chống 2 người sửa đè nhau).

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSession, type SessionPayload } from "@/lib/auth/session";
import { SO_NGAY_GIU_BAN_XOA, docDanhSachLink, type NguoiGon } from "@/lib/tai-lieu/chung";
import {
  GIOI_HAN_TV,
  NHOM_THU_VIEN_KEYS,
  docBanSuaTV,
  giongNhauTV,
  kiemTraThuVien,
  laMaTV,
  noiDungCuaTV,
  quyenThuVien,
  sinhMaTV,
  type BanSuaTV,
  type ChuDeThuVienKey,
  type DoiTuongThuVienKey,
  type HanhDongLuu,
  type NhomThuVienKey,
  type NoiDungThuVien,
  type TabThuVien,
  type ThuVienRow,
  type TrangThaiTaiLieuKey,
} from "@/lib/thu-vien/chung";

type KetQua<T = undefined> = ({ ok: true } & (T extends undefined ? unknown : T)) | { ok: false; loi: string };

const DUONG_DAN = "/thu-vien";
const LOI_DOI_NGAM = "Bài vừa được người khác thay đổi. Đóng cửa sổ, tải lại danh sách rồi thử lại.";
const LOI_KHONG_THAY = "Không tìm thấy bài (có thể đã bị xoá).";
const LOI_CAM_KET = "Tick xác nhận \"Tài liệu không chứa thông tin người bệnh, tài khoản, mật khẩu\" trước khi gửi / đăng.";

const SELECT = {
  id: true,
  ma: true,
  nhom: true,
  chuDe: true,
  doiTuong: true,
  tieuDe: true,
  noiDung: true,
  phienBan: true,
  donViBienSoan: true,
  taiLieu: true,
  ghim: true,
  thuTu: true,
  thayBang: true,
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
} satisfies Prisma.TaiLieuThuVienSelect;

type DongDb = Prisma.TaiLieuThuVienGetPayload<{ select: typeof SELECT }>;

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

function noiDungDb(d: DongDb): NoiDungThuVien {
  return {
    nhom: d.nhom as NhomThuVienKey,
    chuDe: d.chuDe as ChuDeThuVienKey,
    doiTuong: (d.doiTuong ?? []) as DoiTuongThuVienKey[],
    tieuDe: d.tieuDe,
    phienBan: d.phienBan,
    donViBienSoan: d.donViBienSoan,
    noiDung: d.noiDung,
    taiLieu: docDanhSachLink(d.taiLieu),
  };
}

function cotNoiDung(nd: NoiDungThuVien) {
  return {
    nhom: nd.nhom,
    chuDe: nd.chuDe,
    doiTuong: nd.doiTuong,
    tieuDe: nd.tieuDe,
    phienBan: nd.phienBan,
    donViBienSoan: nd.donViBienSoan,
    noiDung: nd.noiDung,
    taiLieu: nd.taiLieu as unknown as Prisma.InputJsonValue,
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

async function sangRows(ds: DongDb[]): Promise<ThuVienRow[]> {
  const ma: string[] = [];
  for (const d of ds) {
    ma.push(d.nguoiTao);
    if (d.nguoiCapNhat) ma.push(d.nguoiCapNhat);
    if (d.nguoiDuyet) ma.push(d.nguoiDuyet);
    const bs = docBanSuaTV(d.banSua);
    if (bs) ma.push(bs.nguoiGui);
  }
  const cacMa = ds.map((d) => d.ma);
  const cacThay = [...new Set(ds.map((d) => d.thayBang).filter((x): x is string => !!x))];
  const [ten, luot, thay] = await Promise.all([
    layTen(ma),
    cacMa.length
      ? prisma.luotXemTaiLieu.findMany({ where: { ma: { in: cacMa } }, select: { ma: true, luot: true } }).catch(() => [])
      : Promise.resolve([]),
    cacThay.length
      ? prisma.taiLieuThuVien.findMany({ where: { ma: { in: cacThay } }, select: { ma: true, tieuDe: true } })
      : Promise.resolve([]),
  ]);
  const luotMap = new Map(luot.map((x) => [x.ma, x.luot]));
  const thayMap = new Map(thay.map((x) => [x.ma, x.tieuDe]));
  return ds.map((d) => {
    const banSua = docBanSuaTV(d.banSua);
    return {
      ...noiDungDb(d),
      id: d.id,
      ma: d.ma,
      ghim: d.ghim,
      thuTu: d.thuTu,
      thayBang: d.thayBang,
      thayBangTieuDe: d.thayBang ? thayMap.get(d.thayBang) ?? null : null,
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
      luotXem: luotMap.get(d.ma) ?? 0,
    };
  });
}

async function layDong(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  return prisma.taiLieuThuVien.findUnique({ where: { id }, select: SELECT });
}

function quyenCua(s: SessionPayload, d: DongDb) {
  return quyenThuVien(
    { maNV: s.maNV, isAdmin: !!s.isAdmin },
    { nguoiTao: d.nguoiTao, trangThai: d.trangThai as TrangThaiTaiLieuKey, xoaLuc: iso(d.xoaLuc), banSua: docBanSuaTV(d.banSua), nhom: d.nhom as NhomThuVienKey }
  );
}

async function ghiNeuChuaDoi(d: DongDb, data: Prisma.TaiLieuThuVienUpdateManyMutationInput): Promise<boolean> {
  const kq = await prisma.taiLieuThuVien.updateMany({
    where: { id: d.id, capNhatLuc: d.capNhatLuc },
    data: { ...data, capNhatLuc: new Date() },
  });
  return kq.count === 1;
}

function chuoiYKien(s: unknown): string {
  return typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "";
}

async function donBanXoaCu() {
  const moc = new Date(Date.now() - SO_NGAY_GIU_BAN_XOA * 86400000);
  const cu = await prisma.taiLieuThuVien.findMany({ where: { xoaLuc: { lt: moc } }, select: { ma: true } });
  if (cu.length === 0) return;
  await prisma.luotXemTaiLieu.deleteMany({ where: { ma: { in: cu.map((x) => x.ma) } } }).catch(() => undefined);
  await prisma.taiLieuThuVien.deleteMany({ where: { xoaLuc: { lt: moc } } });
}

function lamMoi() {
  revalidatePath(DUONG_DAN);
}

/** Ghim / thứ tự: chỉ admin gửi lên mới dùng */
function ghimThuTu(input: ThuVienInput | undefined) {
  const thuTu = Number(input?.thuTu);
  return {
    ghim: !!input?.ghim,
    thuTu: Number.isInteger(thuTu) ? Math.min(Math.max(thuTu, 0), GIOI_HAN_TV.thuTuMax) : 0,
  };
}

// ==========================================================================================
// ĐỌC
// ==========================================================================================
export type DanhSachThuVien = {
  rows: ThuVienRow[];
  tab: TabThuVien;
  laAdmin: boolean;
  maNV: string;
  demChoDuyet: number;
  goc: string | null;
};

const DIEU_KIEN_CHO_DUYET: Prisma.TaiLieuThuVienWhereInput = {
  xoaLuc: null,
  OR: [{ trangThai: "CHO_DUYET" }, { banSua: { path: ["trangThai"], equals: "CHO_DUYET" } }],
};

export async function getThuVienDanhSach(input: { tab?: TabThuVien; nhom?: NhomThuVienKey | null; tuKhoa?: string }): Promise<DanhSachThuVien> {
  const s = await requireSession();
  const laAdmin = !!s.isAdmin;
  const tabHopLe: TabThuVien[] = ["cua-toi", "cho-duyet", "tat-ca", "da-xoa"];
  let tab: TabThuVien = tabHopLe.includes(input.tab as TabThuVien) ? (input.tab as TabThuVien) : "cua-toi";
  if (!laAdmin) tab = "cua-toi";
  if (laAdmin) await donBanXoaCu();

  let where: Prisma.TaiLieuThuVienWhereInput;
  if (tab === "cua-toi") where = { nguoiTao: s.maNV, xoaLuc: null };
  else if (tab === "cho-duyet") where = DIEU_KIEN_CHO_DUYET;
  else if (tab === "tat-ca") where = { xoaLuc: null };
  else where = { xoaLuc: { not: null } };

  const loc: Prisma.TaiLieuThuVienWhereInput[] = [where];
  if (input.nhom && NHOM_THU_VIEN_KEYS.includes(input.nhom)) loc.push({ nhom: input.nhom });
  const tuKhoa = (input.tuKhoa ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  if (tuKhoa) loc.push({ OR: [{ tieuDe: { contains: tuKhoa, mode: "insensitive" } }, { ma: tuKhoa.toUpperCase() }] });

  const ds = await prisma.taiLieuThuVien.findMany({
    where: { AND: loc },
    orderBy: tab === "cho-duyet" ? [{ capNhatLuc: "asc" }] : [{ capNhatLuc: "desc" }, { id: "desc" }],
    take: 500,
    select: SELECT,
  });
  const demChoDuyet = laAdmin ? await prisma.taiLieuThuVien.count({ where: DIEU_KIEN_CHO_DUYET }) : 0;
  const goc = (process.env.TAI_LIEU_URL ?? "").trim().replace(/\/+$/, "");

  return {
    rows: await sangRows(ds),
    tab,
    laAdmin,
    maNV: s.maNV,
    demChoDuyet,
    goc: /^https?:\/\/[^\s/]+/.test(goc) ? goc : null,
  };
}

export async function getThuVien(id: number): Promise<KetQua<{ row: ThuVienRow }>> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d) return { ok: false, loi: LOI_KHONG_THAY };
  if (!quyenCua(s, d).xem) return { ok: false, loi: "Bạn không có quyền xem bài này." };
  const [row] = await sangRows([d]);
  return { ok: true, row };
}

// ==========================================================================================
// TẠO / SỬA
// ==========================================================================================
export type ThuVienInput = NoiDungThuVien & {
  congKhai: boolean;
  camKet?: boolean; // tick "không chứa thông tin người bệnh, tài khoản, mật khẩu" – bắt buộc khi gửi / đăng
  ghim?: boolean; // chỉ admin
  thuTu?: number; // chỉ admin
};

const THONG_BAO = {
  DA_DANG: "Đã đăng. Có thể tải mã QR ngay.",
  CHO_DUYET: "Đã gửi duyệt. Admin duyệt xong mới hiện trên trang công khai.",
  NHAP: "Đã lưu nháp.",
} as const;

export async function taoThuVien(
  input: ThuVienInput,
  hanhDong: HanhDongLuu
): Promise<KetQua<{ id: number; ma: string; trangThai: TrangThaiTaiLieuKey; thongBao: string }>> {
  const s = await requireSession();
  const laAdmin = !!s.isAdmin;
  const nhap = hanhDong === "nhap";
  const kt = kiemTraThuVien(input, !nhap);
  if (!kt.ok) return kt;
  if (kt.data.nhom === "KY_THUAT" && !laAdmin) return { ok: false, loi: "Nhóm Kỹ thuật (file cài đặt) chỉ admin đăng. Chọn nhóm Hướng dẫn." };
  if (!nhap && input?.camKet !== true) return { ok: false, loi: LOI_CAM_KET };
  const bayGio = new Date();
  const trangThai: TrangThaiTaiLieuKey = nhap ? "NHAP" : laAdmin ? "DA_DANG" : "CHO_DUYET";
  const data = {
    ...cotNoiDung(kt.data),
    ...(laAdmin ? ghimThuTu(input) : {}),
    congKhai: input?.congKhai !== false,
    trangThai,
    nguoiTao: s.maNV,
    nguoiCapNhat: s.maNV,
    ...(trangThai === "DA_DANG" ? { dangLuc: bayGio, nguoiDuyet: s.maNV, duyetLuc: bayGio } : {}),
  };
  for (let lan = 0; lan < 6; lan++) {
    try {
      const r = await prisma.taiLieuThuVien.create({ data: { ...data, ma: sinhMaTV() }, select: { id: true, ma: true } });
      lamMoi();
      return { ok: true, id: r.id, ma: r.ma, trangThai, thongBao: THONG_BAO[trangThai as keyof typeof THONG_BAO] };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  return { ok: false, loi: "Không tạo được mã cho bài, vui lòng thử lại." };
}

export async function suaThuVien(
  id: number,
  input: ThuVienInput,
  hanhDong: HanhDongLuu,
  capNhatLucDaXem: string
): Promise<KetQua<{ trangThai: TrangThaiTaiLieuKey; thongBao: string; laBanSua: boolean }>> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || d.xoaLuc) return { ok: false, loi: LOI_KHONG_THAY };
  if (d.capNhatLuc.toISOString() !== capNhatLucDaXem) return { ok: false, loi: LOI_DOI_NGAM };
  const q = quyenCua(s, d);
  if (!q.sua) return { ok: false, loi: "Bạn không có quyền sửa bài này." };
  const laAdmin = !!s.isAdmin;
  const bayGio = new Date();
  const congKhai = input?.congKhai !== false;

  // ----- Đã đăng -----
  if (d.trangThai === "DA_DANG") {
    const kt = kiemTraThuVien(input, true);
    if (!kt.ok) return kt;
    if (kt.data.nhom === "KY_THUAT" && !laAdmin) return { ok: false, loi: "Nhóm Kỹ thuật chỉ admin đăng." };
    if (input?.camKet !== true) return { ok: false, loi: LOI_CAM_KET };
    const doiNoiDung = !giongNhauTV(noiDungDb(d), kt.data);
    if (laAdmin) {
      const ok = await ghiNeuChuaDoi(d, {
        ...cotNoiDung(kt.data),
        ...ghimThuTu(input),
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
        thongBao: doiNoiDung ? "Đã cập nhật. Trang công khai đổi sau tối đa khoảng 1 phút, mã QR giữ nguyên." : "Đã lưu.",
      };
    }
    if (!q.guiBanSua) return { ok: false, loi: "Bạn không có quyền sửa bài này." };
    if (!doiNoiDung) return { ok: false, loi: "Chưa có thay đổi nào so với bản đang công khai." };
    const banSua: BanSuaTV = {
      trangThai: "CHO_DUYET",
      goc: d.capNhatLuc.toISOString(),
      nguoiGui: s.maNV,
      guiLuc: bayGio.toISOString(),
      yKien: null,
      noiDung: noiDungCuaTV(kt.data),
    };
    const ok = await ghiNeuChuaDoi(d, { banSua: banSua as unknown as Prisma.InputJsonValue, nguoiCapNhat: s.maNV });
    if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
    lamMoi();
    return { ok: true, trangThai: "DA_DANG", laBanSua: true, thongBao: "Đã gửi bản sửa. Trang công khai vẫn hiện bản cũ tới khi admin duyệt." };
  }

  // ----- Chưa đăng -----
  const nhap = hanhDong === "nhap";
  const kt = kiemTraThuVien(input, !nhap);
  if (!kt.ok) return kt;
  if (kt.data.nhom === "KY_THUAT" && !laAdmin) return { ok: false, loi: "Nhóm Kỹ thuật (file cài đặt) chỉ admin đăng. Chọn nhóm Hướng dẫn." };
  if (!nhap && input?.camKet !== true) return { ok: false, loi: LOI_CAM_KET };
  const trangThai: TrangThaiTaiLieuKey = nhap ? "NHAP" : laAdmin ? "DA_DANG" : "CHO_DUYET";
  const ok = await ghiNeuChuaDoi(d, {
    ...cotNoiDung(kt.data),
    ...(laAdmin ? ghimThuTu(input) : {}),
    congKhai,
    trangThai,
    nguoiCapNhat: s.maNV,
    ...(trangThai === "CHO_DUYET" ? { yKienDuyet: null } : {}),
    ...(trangThai === "DA_DANG" ? { dangLuc: d.dangLuc ?? bayGio, nguoiDuyet: s.maNV, duyetLuc: bayGio, yKienDuyet: null } : {}),
  });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true, trangThai, laBanSua: false, thongBao: THONG_BAO[trangThai as keyof typeof THONG_BAO] };
}

// ==========================================================================================
// DUYỆT & THAO TÁC (admin, trừ huỷ bản sửa / xoá bài chưa đăng của chính mình)
// ==========================================================================================
async function batDau(id: number, capNhatLucDaXem: string | undefined) {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || d.xoaLuc) return { s, d: null as DongDb | null, loi: LOI_KHONG_THAY };
  if (capNhatLucDaXem && d.capNhatLuc.toISOString() !== capNhatLucDaXem) return { s, d: null, loi: LOI_DOI_NGAM };
  return { s, d, loi: "" };
}

export async function duyetThuVien(id: number, congKhai: boolean, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).duyet) return { ok: false, loi: "Bài không ở trạng thái chờ duyệt, hoặc bạn không có quyền duyệt." };
  const kt = kiemTraThuVien(noiDungDb(d), true);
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

export async function traLaiThuVien(id: number, yKien: string, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).traLai) return { ok: false, loi: "Bài không ở trạng thái chờ duyệt, hoặc bạn không có quyền." };
  const yk = chuoiYKien(yKien);
  if (!yk) return { ok: false, loi: "Nhập ý kiến (lý do trả lại) để người gửi biết cần sửa gì." };
  if (yk.length > GIOI_HAN_TV.yKien) return { ok: false, loi: `Ý kiến dài quá ${GIOI_HAN_TV.yKien} ký tự.` };
  const ok = await ghiNeuChuaDoi(d, { trangThai: "TRA_LAI", yKienDuyet: yk, nguoiDuyet: s.maNV, duyetLuc: new Date() });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function duyetBanSuaThuVien(id: number, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).duyetBanSua) return { ok: false, loi: "Không có bản sửa đang chờ duyệt, hoặc bạn không có quyền." };
  const bs = docBanSuaTV(d.banSua)!;
  const kt = kiemTraThuVien(bs.noiDung, true);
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

export async function traLaiBanSuaThuVien(id: number, yKien: string, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).traLaiBanSua) return { ok: false, loi: "Không có bản sửa đang chờ duyệt, hoặc bạn không có quyền." };
  const yk = chuoiYKien(yKien);
  if (!yk) return { ok: false, loi: "Nhập ý kiến (lý do trả lại) để người gửi biết cần sửa gì." };
  if (yk.length > GIOI_HAN_TV.yKien) return { ok: false, loi: `Ý kiến dài quá ${GIOI_HAN_TV.yKien} ký tự.` };
  const bs = docBanSuaTV(d.banSua)!;
  const moi: BanSuaTV = { ...bs, trangThai: "TRA_LAI", yKien: yk };
  const ok = await ghiNeuChuaDoi(d, { banSua: moi as unknown as Prisma.InputJsonValue, nguoiDuyet: s.maNV, duyetLuc: new Date() });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function huyBanSuaThuVien(id: number, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).huyBanSua) return { ok: false, loi: "Không có bản sửa để huỷ, hoặc bạn không có quyền." };
  const ok = await ghiNeuChuaDoi(d, { banSua: Prisma.DbNull, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function doiCongKhaiThuVien(id: number, congKhai: boolean, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).doiCongKhai) return { ok: false, loi: "Bạn không có quyền đổi chế độ hiển thị." };
  const ok = await ghiNeuChuaDoi(d, { congKhai: congKhai !== false, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function goThuVien(id: number, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).go) return { ok: false, loi: "Bạn không có quyền gỡ bài này." };
  const ok = await ghiNeuChuaDoi(d, { trangThai: "NHAP", banSua: Prisma.DbNull, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

/** Tìm 1 bài theo mã 9 ký tự (hộp "Đã có bản mới" – admin gõ mã bài mới) */
export async function timThuVienTheoMa(ma: string): Promise<KetQua<{ id: number; tieuDe: string; trangThai: TrangThaiTaiLieuKey; nhom: NhomThuVienKey }>> {
  const s = await requireSession();
  if (!s.isAdmin) return { ok: false, loi: "Chỉ admin dùng được." };
  const m = String(ma ?? "").trim().toUpperCase();
  if (!laMaTV(m)) return { ok: false, loi: "Mã bài gồm 9 ký tự (xem cột Mã trong danh sách)." };
  const d = await prisma.taiLieuThuVien.findUnique({ where: { ma: m }, select: { id: true, tieuDe: true, trangThai: true, nhom: true, xoaLuc: true } });
  if (!d || d.xoaLuc) return { ok: false, loi: "Không tìm thấy bài có mã này." };
  return { ok: true, id: d.id, tieuDe: d.tieuDe, trangThai: d.trangThai as TrangThaiTaiLieuKey, nhom: d.nhom as NhomThuVienKey };
}

/**
 * Đánh dấu bài này đã có bản mới (maMoi = mã 9 ký tự) hoặc bỏ đánh dấu (maMoi = null).
 * Bài cũ: ẩn khỏi danh sách công khai khi bài mới đã đăng; mở bằng QR cũ vẫn được, có dải vàng
 * "Hướng dẫn này đã có bản mới" + nút sang bài mới.
 */
export async function datThayBangThuVien(id: number, maMoi: string | null, capNhatLucDaXem?: string): Promise<KetQua<{ thongBao: string }>> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).datThayBang) return { ok: false, loi: "Chỉ admin đánh dấu được." };
  let ma: string | null = null;
  if (maMoi !== null && String(maMoi).trim() !== "") {
    ma = String(maMoi).trim().toUpperCase();
    if (!laMaTV(ma)) return { ok: false, loi: "Mã bài mới gồm 9 ký tự." };
    if (ma === d.ma) return { ok: false, loi: "Không thể chọn chính bài này." };
    const moi = await prisma.taiLieuThuVien.findUnique({ where: { ma }, select: { thayBang: true, xoaLuc: true } });
    if (!moi || moi.xoaLuc) return { ok: false, loi: "Không tìm thấy bài mới có mã này." };
    if (moi.thayBang === d.ma) return { ok: false, loi: "Bài mới đang được đánh dấu là đã có bản mới chính là bài này – bỏ đánh dấu bên đó trước." };
  }
  const ok = await ghiNeuChuaDoi(d, { thayBang: ma, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return {
    ok: true,
    thongBao: ma
      ? "Đã đánh dấu. Khi bài mới đã đăng, bài này ẩn khỏi danh sách; mở bằng QR cũ sẽ thấy nút sang bài mới."
      : "Đã bỏ đánh dấu bản mới.",
  };
}

export async function xoaThuVien(id: number, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).xoa) return { ok: false, loi: "Bạn không có quyền xoá bài này (bài đã đăng chỉ admin xoá được)." };
  const ok = await ghiNeuChuaDoi(d, { xoaLuc: new Date(), nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function khoiPhucThuVien(id: number): Promise<KetQua> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || !d.xoaLuc) return { ok: false, loi: "Không tìm thấy bài đã xoá này (có thể đã quá 90 ngày)." };
  if (!quyenCua(s, d).khoiPhuc) return { ok: false, loi: "Chỉ admin khôi phục được." };
  const ok = await ghiNeuChuaDoi(d, { xoaLuc: null, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}
