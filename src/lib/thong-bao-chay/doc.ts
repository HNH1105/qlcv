// ==========================================================================================
// TÍNH NĂNG MỚI – Thông báo chạy chữ: đọc danh sách để hiện trên QLCV (chạy ở máy chủ).
// Lưu đệm 60 giây (unstable_cache, tag "thong-bao-chay"); admin lưu thì xoá đệm ngay (updateTag).
// Gửi xuống trình duyệt cả thông báo SẮP tới giờ (chưa hết hạn) kèm khung giờ → trình duyệt tự
// hiện / ẩn đúng giờ mà không phải tải lại trang.
// Lỗi (VD chưa chạy migration) → trả mảng rỗng, KHÔNG làm hỏng trang.
// ==========================================================================================
import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { TAG_THONG_BAO_CHAY, hienChoPhong, type ThongBaoChayHien } from "./chung";

type DongDem = ThongBaoChayHien & { hienQlcv: boolean; phongApDung: string[] };

const layDangBatQlcv = unstable_cache(
  async (): Promise<DongDem[]> => {
    const rows = await prisma.thongBaoChay.findMany({
      where: { dangBat: true, hienQlcv: true },
      orderBy: [{ thuTu: "asc" }, { id: "asc" }],
      select: { id: true, noiDung: true, muc: true, tocDo: true, lienKet: true, batDau: true, ketThuc: true, hienQlcv: true, phongApDung: true },
    });
    return rows.map((r) => ({
      ...r,
      batDau: r.batDau ? r.batDau.toISOString() : null,
      ketThuc: r.ketThuc ? r.ketThuc.toISOString() : null,
    }));
  },
  ["thong-bao-chay-qlcv"],
  { tags: [TAG_THONG_BAO_CHAY], revalidate: 60 }
);

/** Thông báo hiện (hoặc sắp hiện) cho người thuộc phòng maPhong */
export async function layThongBaoChayChoPhong(maPhong: string): Promise<ThongBaoChayHien[]> {
  try {
    const now = Date.now();
    const ds = await layDangBatQlcv();
    return ds
      .filter((r) => hienChoPhong(r, maPhong) && !(r.ketThuc && new Date(r.ketThuc).getTime() <= now))
      .map(({ id, noiDung, muc, tocDo, lienKet, batDau, ketThuc }) => ({ id, noiDung, muc, tocDo, lienKet, batDau, ketThuc }));
  } catch (e) {
    console.error("[thong-bao-chay] Không đọc được thông báo:", e instanceof Error ? e.message : e);
    return [];
  }
}
