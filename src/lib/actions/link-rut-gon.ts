"use server";

// ==========================================================================================
// ====  MỚI (17/12/2026) – LINK RÚT GỌN sytvl.pages.dev/r/<mã> — SERVER ACTIONS  ===========
// ==========================================================================================
// Bảng link_rut_gon (cuối prisma/schema.prisma). File mới, không sửa tính năng cũ nào.
//   • Chỉ cán bộ đã đăng nhập QLCV mới tạo được. Chuyên viên: Lưu nháp / Gửi duyệt; admin: Chạy ngay.
//   • Admin duyệt xong link mới chạy. Mã: tự sinh 5 ký tự hoặc tự đặt (VD "hoi-nghi-2027");
//     ĐÃ CHẠY thì không đổi mã (có thể đã in QR / giấy mời).
//   • Link đang chạy: đổi tên gợi nhớ / hạn dùng / bật-tắt → áp dụng ngay; đổi ĐÍCH → chuyên viên
//     phải chờ admin duyệt (cột dich_cho_duyet), link vẫn trỏ đích cũ tới khi duyệt.
//   • Lượt mở do trang công khai ghi (hàm cong_khai.dem_link) – QLCV chỉ đọc.
//   • Trang công khai lưu đệm kết quả tối đa 5 phút → đổi đích / tắt link có hiệu lực sau ≤ 5 phút.

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSession, type SessionPayload } from "@/lib/auth/session";
import { SO_NGAY_GIU_BAN_XOA, homNayVN, laChuoiNgay, toN, type NguoiGon } from "@/lib/tai-lieu/chung";
import {
  GIOI_HAN_LINK,
  chuanHoaMa,
  dateSangNgayHetHan,
  kiemTraDich,
  laMaLink,
  ngayHetHanSangDate,
  quyenLink,
  sinhMaLink,
  type HanhDongLink,
  type LinkRow,
  type TabLink,
  type TrangThaiTaiLieuKey,
} from "@/lib/link-rut-gon/chung";

type KetQua<T = undefined> = ({ ok: true } & (T extends undefined ? unknown : T)) | { ok: false; loi: string };

const DUONG_DAN = "/link-rut-gon";
const LOI_DOI_NGAM = "Link vừa được người khác thay đổi. Đóng cửa sổ, tải lại danh sách rồi thử lại.";
const LOI_KHONG_THAY = "Không tìm thấy link (có thể đã bị xoá).";
const LOI_TRUNG_MA = "Mã này đã có người dùng (kể cả link đã xoá trong 90 ngày). Chọn mã khác.";

const SELECT = {
  id: true,
  ma: true,
  tieuDe: true,
  dich: true,
  dichChoDuyet: true,
  dangBat: true,
  hetHan: true,
  soLanMo: true,
  moLanCuoi: true,
  trangThai: true,
  nguoiTao: true,
  taoLuc: true,
  nguoiCapNhat: true,
  capNhatLuc: true,
  nguoiDuyet: true,
  duyetLuc: true,
  yKienDuyet: true,
  xoaLuc: true,
} satisfies Prisma.LinkRutGonSelect;

type DongDb = Prisma.LinkRutGonGetPayload<{ select: typeof SELECT }>;

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

function layGoc(): string | null {
  const goc = (process.env.TAI_LIEU_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+/.test(goc) ? goc : null;
}

async function sangRows(ds: DongDb[]): Promise<LinkRow[]> {
  const ma = [...new Set(ds.flatMap((d) => [d.nguoiTao, d.nguoiCapNhat, d.nguoiDuyet]).filter((x): x is string => !!x))];
  const nv = ma.length ? await prisma.nhanVien.findMany({ where: { maNV: { in: ma } }, select: { maNV: true, hoTen: true } }) : [];
  const ten = new Map(nv.map((x) => [x.maNV, x.hoTen]));
  const gon = (m: string | null): NguoiGon | null => (m ? { maNV: m, hoTen: ten.get(m) ?? m } : null);
  return ds.map((d) => ({
    id: d.id,
    ma: d.ma,
    tieuDe: d.tieuDe,
    dich: d.dich,
    dichChoDuyet: d.dichChoDuyet,
    dangBat: d.dangBat,
    hetHan: iso(d.hetHan),
    ngayHetHan: dateSangNgayHetHan(iso(d.hetHan)),
    soLanMo: d.soLanMo,
    moLanCuoi: iso(d.moLanCuoi),
    trangThai: d.trangThai as TrangThaiTaiLieuKey,
    nguoiTao: gon(d.nguoiTao)!,
    taoLuc: d.taoLuc.toISOString(),
    nguoiCapNhat: gon(d.nguoiCapNhat),
    capNhatLuc: d.capNhatLuc.toISOString(),
    nguoiDuyet: gon(d.nguoiDuyet),
    duyetLuc: iso(d.duyetLuc),
    yKienDuyet: d.yKienDuyet,
    xoaLuc: iso(d.xoaLuc),
  }));
}

async function layDong(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  return prisma.linkRutGon.findUnique({ where: { id }, select: SELECT });
}

function quyenCua(s: SessionPayload, d: DongDb) {
  return quyenLink(
    { maNV: s.maNV, isAdmin: !!s.isAdmin },
    { nguoiTao: d.nguoiTao, trangThai: d.trangThai as TrangThaiTaiLieuKey, xoaLuc: iso(d.xoaLuc), dichChoDuyet: d.dichChoDuyet }
  );
}

async function ghiNeuChuaDoi(d: DongDb, data: Prisma.LinkRutGonUpdateManyMutationInput): Promise<boolean> {
  const kq = await prisma.linkRutGon.updateMany({ where: { id: d.id, capNhatLuc: d.capNhatLuc }, data: { ...data, capNhatLuc: new Date() } });
  return kq.count === 1;
}

async function donBanXoaCu() {
  const moc = new Date(Date.now() - SO_NGAY_GIU_BAN_XOA * 86400000);
  await prisma.linkRutGon.deleteMany({ where: { xoaLuc: { lt: moc } } });
}

function lamMoi() {
  revalidatePath(DUONG_DAN);
}

function laTrungMa(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

// ==========================================================================================
// ĐỌC
// ==========================================================================================
export type DanhSachLink = {
  rows: LinkRow[];
  tab: TabLink;
  laAdmin: boolean;
  maNV: string;
  demChoDuyet: number;
  goc: string | null;
};

const DIEU_KIEN_CHO_DUYET: Prisma.LinkRutGonWhereInput = {
  xoaLuc: null,
  OR: [{ trangThai: "CHO_DUYET" }, { trangThai: "DA_DANG", dichChoDuyet: { not: null } }],
};

export async function getLinkDanhSach(input: { tab?: TabLink; tuKhoa?: string }): Promise<DanhSachLink> {
  const s = await requireSession();
  const laAdmin = !!s.isAdmin;
  const tabHopLe: TabLink[] = ["cua-toi", "cho-duyet", "tat-ca", "da-xoa"];
  let tab: TabLink = tabHopLe.includes(input.tab as TabLink) ? (input.tab as TabLink) : "cua-toi";
  if (!laAdmin) tab = "cua-toi";
  if (laAdmin) await donBanXoaCu();

  let where: Prisma.LinkRutGonWhereInput;
  if (tab === "cua-toi") where = { nguoiTao: s.maNV, xoaLuc: null };
  else if (tab === "cho-duyet") where = DIEU_KIEN_CHO_DUYET;
  else if (tab === "tat-ca") where = { xoaLuc: null };
  else where = { xoaLuc: { not: null } };

  const loc: Prisma.LinkRutGonWhereInput[] = [where];
  const tuKhoa = (input.tuKhoa ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  if (tuKhoa) {
    loc.push({
      OR: [
        { tieuDe: { contains: tuKhoa, mode: "insensitive" } },
        { ma: { contains: tuKhoa.toLowerCase() } },
        { dich: { contains: tuKhoa, mode: "insensitive" } },
      ],
    });
  }
  const ds = await prisma.linkRutGon.findMany({
    where: { AND: loc },
    orderBy: tab === "cho-duyet" ? [{ capNhatLuc: "asc" }] : [{ taoLuc: "desc" }, { id: "desc" }],
    take: 500,
    select: SELECT,
  });
  const demChoDuyet = laAdmin ? await prisma.linkRutGon.count({ where: DIEU_KIEN_CHO_DUYET }) : 0;
  return { rows: await sangRows(ds), tab, laAdmin, maNV: s.maNV, demChoDuyet, goc: layGoc() };
}

export async function getLink(id: number): Promise<KetQua<{ row: LinkRow }>> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d) return { ok: false, loi: LOI_KHONG_THAY };
  if (!quyenCua(s, d).xem) return { ok: false, loi: "Bạn không có quyền xem link này." };
  const [row] = await sangRows([d]);
  return { ok: true, row };
}

/** Kiểm tra nhanh mã tự đặt còn trống không (khi đang gõ trong form) */
export async function kiemTraMaLink(maVao: string): Promise<KetQua<{ ma: string; trong: boolean }>> {
  await requireSession();
  const ma = chuanHoaMa(String(maVao ?? ""));
  if (!laMaLink(ma)) return { ok: false, loi: `Mã gồm ${GIOI_HAN_LINK.maMin}–${GIOI_HAN_LINK.maMax} ký tự: chữ thường không dấu, số, dấu "-".` };
  const co = await prisma.linkRutGon.findUnique({ where: { ma }, select: { id: true } });
  return { ok: true, ma, trong: !co };
}

// ==========================================================================================
// TẠO / SỬA
// ==========================================================================================
export type LinkInput = {
  tieuDe: string;
  dich: string;
  ma?: string | null; // trống = tự sinh 5 ký tự (khi tạo) / giữ mã cũ (khi sửa)
  ngayHetHan?: string | null; // "YYYY-MM-DD" ngày cuối còn dùng; trống = không hạn
};

type DaKiemTra = { tieuDe: string; dich: string; canhBao: string | null; maTuDat: string | null; hetHan: Date | null };

function kiemTraVao(input: LinkInput, ngayCuCoTheGiu: string | null): { ok: true; data: DaKiemTra } | { ok: false; loi: string } {
  const tieuDe = typeof input?.tieuDe === "string" ? input.tieuDe.replace(/\s+/g, " ").trim() : "";
  if (!tieuDe) return { ok: false, loi: "Nhập tên gợi nhớ (VD: Giấy mời hội nghị tổng kết 2026)." };
  if (tieuDe.length > GIOI_HAN_LINK.tieuDe) return { ok: false, loi: `Tên gợi nhớ dài quá ${GIOI_HAN_LINK.tieuDe} ký tự.` };
  const kt = kiemTraDich(input?.dich, layGoc());
  if (!kt.ok) return kt;

  let maTuDat: string | null = null;
  if (typeof input?.ma === "string" && input.ma.trim()) {
    maTuDat = chuanHoaMa(input.ma);
    if (!laMaLink(maTuDat)) return { ok: false, loi: `Mã tự đặt gồm ${GIOI_HAN_LINK.maMin}–${GIOI_HAN_LINK.maMax} ký tự: chữ thường không dấu, số, dấu "-".` };
  }

  let hetHan: Date | null = null;
  const ngay = typeof input?.ngayHetHan === "string" ? input.ngayHetHan.trim() : "";
  if (ngay) {
    if (!laChuoiNgay(ngay)) return { ok: false, loi: "Ngày hết hạn không hợp lệ." };
    if (ngay !== ngayCuCoTheGiu) {
      const homNay = homNayVN();
      if (toN(ngay) < toN(homNay)) return { ok: false, loi: "Ngày hết hạn phải từ hôm nay trở đi." };
      if (toN(ngay) - toN(homNay) > GIOI_HAN_LINK.soNgayHanToiDa) return { ok: false, loi: "Hạn dùng tối đa 10 năm." };
    }
    hetHan = ngayHetHanSangDate(ngay);
  }
  return { ok: true, data: { tieuDe, dich: kt.url, canhBao: kt.canhBao, maTuDat, hetHan } };
}

export async function taoLink(
  input: LinkInput,
  hanhDong: HanhDongLink
): Promise<KetQua<{ id: number; ma: string; trangThai: TrangThaiTaiLieuKey; thongBao: string }>> {
  const s = await requireSession();
  const laAdmin = !!s.isAdmin;
  const kt = kiemTraVao(input, null);
  if (!kt.ok) return kt;
  const bayGio = new Date();
  const trangThai: TrangThaiTaiLieuKey = hanhDong === "nhap" ? "NHAP" : laAdmin ? "DA_DANG" : "CHO_DUYET";
  const data = {
    tieuDe: kt.data.tieuDe,
    dich: kt.data.dich,
    hetHan: kt.data.hetHan,
    trangThai,
    nguoiTao: s.maNV,
    nguoiCapNhat: s.maNV,
    ...(trangThai === "DA_DANG" ? { nguoiDuyet: s.maNV, duyetLuc: bayGio } : {}),
  };
  const thongBao =
    trangThai === "DA_DANG" ? "Link đã chạy. Có thể sao chép / tải mã QR ngay." : trangThai === "CHO_DUYET" ? "Đã gửi duyệt. Admin duyệt xong link mới chạy." : "Đã lưu nháp.";

  if (kt.data.maTuDat) {
    try {
      const r = await prisma.linkRutGon.create({ data: { ...data, ma: kt.data.maTuDat }, select: { id: true, ma: true } });
      lamMoi();
      return { ok: true, id: r.id, ma: r.ma, trangThai, thongBao };
    } catch (e) {
      if (laTrungMa(e)) return { ok: false, loi: LOI_TRUNG_MA };
      throw e;
    }
  }
  for (let lan = 0; lan < 8; lan++) {
    try {
      const r = await prisma.linkRutGon.create({ data: { ...data, ma: sinhMaLink() }, select: { id: true, ma: true } });
      lamMoi();
      return { ok: true, id: r.id, ma: r.ma, trangThai, thongBao };
    } catch (e) {
      if (laTrungMa(e)) continue;
      throw e;
    }
  }
  return { ok: false, loi: "Không tạo được mã, vui lòng thử lại." };
}

/**
 * Sửa link. Chưa chạy: sửa mọi thứ (kể cả mã), hanhDong quyết trạng thái mới.
 * Đang chạy: tên / hạn áp dụng ngay; đổi đích → admin: áp dụng ngay, chuyên viên: chờ duyệt.
 */
export async function suaLink(
  id: number,
  input: LinkInput,
  hanhDong: HanhDongLink,
  capNhatLucDaXem: string
): Promise<KetQua<{ trangThai: TrangThaiTaiLieuKey; thongBao: string }>> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || d.xoaLuc) return { ok: false, loi: LOI_KHONG_THAY };
  if (d.capNhatLuc.toISOString() !== capNhatLucDaXem) return { ok: false, loi: LOI_DOI_NGAM };
  const q = quyenCua(s, d);
  if (!q.sua) return { ok: false, loi: "Bạn không có quyền sửa link này." };
  const laAdmin = !!s.isAdmin;
  const kt = kiemTraVao(input, dateSangNgayHetHan(iso(d.hetHan)));
  if (!kt.ok) return kt;
  const v = kt.data;
  const bayGio = new Date();

  // ----- Đang chạy -----
  if (d.trangThai === "DA_DANG") {
    if (v.maTuDat && v.maTuDat !== d.ma) return { ok: false, loi: "Link đã chạy (có thể đã in QR) nên không đổi mã được. Tạo link mới nếu cần mã khác." };
    const doiDich = v.dich !== d.dich;
    let thongBao = "Đã lưu. Trang công khai áp dụng sau tối đa 5 phút.";
    const data: Prisma.LinkRutGonUpdateManyMutationInput = { tieuDe: v.tieuDe, hetHan: v.hetHan, nguoiCapNhat: s.maNV };
    if (laAdmin) {
      data.dich = v.dich;
      data.dichChoDuyet = null;
      if (doiDich) {
        data.nguoiDuyet = s.maNV;
        data.duyetLuc = bayGio;
        data.yKienDuyet = null;
        thongBao = "Đã đổi đích. Link trỏ sang đích mới sau tối đa 5 phút.";
      }
    } else if (doiDich) {
      data.dichChoDuyet = v.dich;
      data.yKienDuyet = null;
      thongBao = "Đã gửi đích mới chờ admin duyệt. Trong lúc chờ, link vẫn trỏ về đích cũ.";
    } else if (d.dichChoDuyet) {
      data.dichChoDuyet = null; // sửa lại đúng đích cũ → huỷ yêu cầu đổi
      thongBao = "Đã huỷ yêu cầu đổi đích.";
    }
    const ok = await ghiNeuChuaDoi(d, data);
    if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
    lamMoi();
    return { ok: true, trangThai: "DA_DANG", thongBao };
  }

  // ----- Chưa chạy -----
  const trangThai: TrangThaiTaiLieuKey = hanhDong === "nhap" ? "NHAP" : laAdmin ? "DA_DANG" : "CHO_DUYET";
  try {
    const ok = await ghiNeuChuaDoi(d, {
      ...(v.maTuDat ? { ma: v.maTuDat } : {}),
      tieuDe: v.tieuDe,
      dich: v.dich,
      hetHan: v.hetHan,
      trangThai,
      nguoiCapNhat: s.maNV,
      ...(trangThai === "CHO_DUYET" ? { yKienDuyet: null } : {}),
      ...(trangThai === "DA_DANG" ? { nguoiDuyet: s.maNV, duyetLuc: bayGio, yKienDuyet: null } : {}),
    });
    if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  } catch (e) {
    if (laTrungMa(e)) return { ok: false, loi: LOI_TRUNG_MA };
    throw e;
  }
  lamMoi();
  return {
    ok: true,
    trangThai,
    thongBao: trangThai === "DA_DANG" ? "Link đã chạy." : trangThai === "CHO_DUYET" ? "Đã gửi duyệt." : "Đã lưu nháp.",
  };
}

// ==========================================================================================
// DUYỆT / BẬT-TẮT / XOÁ
// ==========================================================================================
async function batDau(id: number, capNhatLucDaXem: string | undefined) {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || d.xoaLuc) return { s, d: null as DongDb | null, loi: LOI_KHONG_THAY };
  if (capNhatLucDaXem && d.capNhatLuc.toISOString() !== capNhatLucDaXem) return { s, d: null, loi: LOI_DOI_NGAM };
  return { s, d, loi: "" };
}

/** Duyệt link mới (→ chạy) hoặc duyệt đích mới của link đang chạy */
export async function duyetLink(id: number, capNhatLucDaXem?: string): Promise<KetQua<{ thongBao: string }>> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).duyet) return { ok: false, loi: "Link không có gì chờ duyệt, hoặc bạn không có quyền." };
  const bayGio = new Date();
  if (d.trangThai === "DA_DANG") {
    const kt = kiemTraDich(d.dichChoDuyet, layGoc());
    if (!kt.ok) return { ok: false, loi: `Đích mới chưa hợp lệ: ${kt.loi}` };
    const ok = await ghiNeuChuaDoi(d, { dich: kt.url, dichChoDuyet: null, nguoiDuyet: s.maNV, duyetLuc: bayGio, yKienDuyet: null });
    if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
    lamMoi();
    return { ok: true, thongBao: "Đã duyệt đích mới. Link trỏ sang đích mới sau tối đa 5 phút." };
  }
  const kt = kiemTraDich(d.dich, layGoc());
  if (!kt.ok) return { ok: false, loi: `Chưa duyệt được: ${kt.loi}` };
  const ok = await ghiNeuChuaDoi(d, { trangThai: "DA_DANG", dich: kt.url, nguoiDuyet: s.maNV, duyetLuc: bayGio, yKienDuyet: null });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true, thongBao: "Đã duyệt. Link chạy ngay." };
}

/** Trả lại link mới, hoặc trả lại yêu cầu đổi đích (link vẫn chạy đích cũ) */
export async function traLaiLink(id: number, yKien: string, capNhatLucDaXem?: string): Promise<KetQua<{ thongBao: string }>> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).traLai) return { ok: false, loi: "Link không có gì chờ duyệt, hoặc bạn không có quyền." };
  const yk = typeof yKien === "string" ? yKien.replace(/\s+/g, " ").trim() : "";
  if (!yk) return { ok: false, loi: "Nhập ý kiến (lý do trả lại)." };
  if (yk.length > GIOI_HAN_LINK.yKien) return { ok: false, loi: `Ý kiến dài quá ${GIOI_HAN_LINK.yKien} ký tự.` };
  const ok =
    d.trangThai === "DA_DANG"
      ? await ghiNeuChuaDoi(d, { dichChoDuyet: null, yKienDuyet: yk, nguoiDuyet: s.maNV, duyetLuc: new Date() })
      : await ghiNeuChuaDoi(d, { trangThai: "TRA_LAI", yKienDuyet: yk, nguoiDuyet: s.maNV, duyetLuc: new Date() });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true, thongBao: d.trangThai === "DA_DANG" ? "Đã trả lại yêu cầu đổi đích. Link vẫn trỏ đích cũ." : "Đã trả lại cho người tạo." };
}

export async function batTatLink(id: number, bat: boolean, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).batTat) return { ok: false, loi: "Bạn không có quyền bật / tắt link này." };
  const ok = await ghiNeuChuaDoi(d, { dangBat: !!bat, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function xoaLink(id: number, capNhatLucDaXem?: string): Promise<KetQua> {
  const { s, d, loi } = await batDau(id, capNhatLucDaXem);
  if (!d) return { ok: false, loi };
  if (!quyenCua(s, d).xoa) return { ok: false, loi: "Bạn không có quyền xoá link này (link đang chạy chỉ admin xoá; bạn có thể Tắt)." };
  const ok = await ghiNeuChuaDoi(d, { xoaLuc: new Date(), nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}

export async function khoiPhucLink(id: number): Promise<KetQua> {
  const s = await requireSession();
  const d = await layDong(id);
  if (!d || !d.xoaLuc) return { ok: false, loi: "Không tìm thấy link đã xoá này (có thể đã quá 90 ngày)." };
  if (!quyenCua(s, d).khoiPhuc) return { ok: false, loi: "Chỉ admin khôi phục được." };
  const ok = await ghiNeuChuaDoi(d, { xoaLuc: null, nguoiCapNhat: s.maNV });
  if (!ok) return { ok: false, loi: LOI_DOI_NGAM };
  lamMoi();
  return { ok: true };
}
