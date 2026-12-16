"use server";
// ==========================================================================================
// TÍNH NĂNG MỚI – Thông báo chạy chữ: Server Actions cho trang cấu hình (CHỈ ADMIN).
// Lưu xong → xoá đệm (updateTag) + làm mới layout → dải chữ đổi ngay cho admin; người khác thấy
// khi tải trang tiếp theo (tối đa ~60 giây do đệm).
// Lỗi nghiệp vụ trả { ok: false, loi } giống các tính năng khác.
// ==========================================================================================
import { revalidatePath, updateTag } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { TAG_THONG_BAO_CHAY, kiemTraThongBao, type ThongBaoChayInput, type ThongBaoChayRow } from "@/lib/thong-bao-chay/chung";

type KetQua<T = undefined> = { ok: true; data?: T } | { ok: false; loi: string };

async function laAdmin() {
  const s = await requireSession();
  return s.isAdmin ? s : null;
}

function lamMoi() {
  try {
    updateTag(TAG_THONG_BAO_CHAY);
  } catch {
    // ngoài Server Action (VD chạy thử) thì bỏ qua
  }
  revalidatePath("/", "layout");
}

const CHON = {
  id: true,
  noiDung: true,
  muc: true,
  tocDo: true,
  lienKet: true,
  batDau: true,
  ketThuc: true,
  dangBat: true,
  hienQlcv: true,
  hienCongKhai: true,
  phongApDung: true,
  thuTu: true,
  nguoiTao: true,
  nguoiCapNhat: true,
  capNhatLuc: true,
} as const;

export async function getThongBaoChayAdmin(): Promise<
  KetQua<{ rows: ThongBaoChayRow[]; phong: { maPhong: string; tenPhong: string }[]; goc: string | null }>
> {
  const s = await laAdmin();
  if (!s) return { ok: false, loi: "Chỉ admin được cấu hình thông báo chạy chữ." };
  try {
    const [rows, phong] = await Promise.all([
      prisma.thongBaoChay.findMany({ orderBy: [{ thuTu: "asc" }, { id: "asc" }], select: CHON }),
      prisma.phong.findMany({ where: { hoatDong: true }, orderBy: { thuTu: "asc" }, select: { maPhong: true, tenPhong: true } }),
    ]);
    return {
      ok: true,
      data: {
        rows: rows.map((r) => ({
          ...r,
          batDau: r.batDau ? r.batDau.toISOString() : null,
          ketThuc: r.ketThuc ? r.ketThuc.toISOString() : null,
          capNhatLuc: r.capNhatLuc.toISOString(),
        })),
        phong,
        goc: (process.env.TAI_LIEU_URL ?? "").replace(/\/+$/, "") || null,
      },
    };
  } catch (e) {
    console.error("[thong-bao-chay] get:", e);
    return { ok: false, loi: "Không tải được danh sách. Kiểm tra đã chạy migration thong_bao_chay chưa." };
  }
}

/** id = null → tạo mới */
export async function luuThongBaoChay(id: number | null, input: ThongBaoChayInput): Promise<KetQua> {
  const s = await laAdmin();
  if (!s) return { ok: false, loi: "Chỉ admin được cấu hình thông báo chạy chữ." };
  const kt = kiemTraThongBao(input);
  if (!kt.ok) return kt;
  try {
    if (id === null) {
      const cuoi = await prisma.thongBaoChay.aggregate({ _max: { thuTu: true } });
      await prisma.thongBaoChay.create({ data: { ...kt.data, thuTu: (cuoi._max.thuTu ?? 0) + 1, nguoiTao: s.maNV, nguoiCapNhat: s.maNV } });
    } else {
      const n = await prisma.thongBaoChay.updateMany({ where: { id }, data: { ...kt.data, nguoiCapNhat: s.maNV, capNhatLuc: new Date() } });
      if (n.count === 0) return { ok: false, loi: "Thông báo không còn tồn tại." };
    }
  } catch (e) {
    console.error("[thong-bao-chay] luu:", e);
    return { ok: false, loi: "Không lưu được, thử lại sau." };
  }
  lamMoi();
  return { ok: true };
}

export async function batTatThongBaoChay(id: number, bat: boolean): Promise<KetQua> {
  const s = await laAdmin();
  if (!s) return { ok: false, loi: "Chỉ admin được cấu hình thông báo chạy chữ." };
  const n = await prisma.thongBaoChay.updateMany({ where: { id }, data: { dangBat: bat, nguoiCapNhat: s.maNV, capNhatLuc: new Date() } });
  if (n.count === 0) return { ok: false, loi: "Thông báo không còn tồn tại." };
  lamMoi();
  return { ok: true };
}

export async function xoaThongBaoChay(id: number): Promise<KetQua> {
  const s = await laAdmin();
  if (!s) return { ok: false, loi: "Chỉ admin được cấu hình thông báo chạy chữ." };
  await prisma.thongBaoChay.deleteMany({ where: { id } });
  lamMoi();
  return { ok: true };
}

/** Đổi chỗ với thông báo đứng trước (huong = -1) / sau (huong = 1) */
export async function doiThuTuThongBaoChay(id: number, huong: -1 | 1): Promise<KetQua> {
  const s = await laAdmin();
  if (!s) return { ok: false, loi: "Chỉ admin được cấu hình thông báo chạy chữ." };
  const ds = await prisma.thongBaoChay.findMany({ orderBy: [{ thuTu: "asc" }, { id: "asc" }], select: { id: true } });
  const i = ds.findIndex((r) => r.id === id);
  const j = i + huong;
  if (i < 0 || j < 0 || j >= ds.length) return { ok: true };
  [ds[i], ds[j]] = [ds[j], ds[i]];
  await prisma.$transaction(ds.map((r, k) => prisma.thongBaoChay.update({ where: { id: r.id }, data: { thuTu: k + 1 } })));
  lamMoi();
  return { ok: true };
}
