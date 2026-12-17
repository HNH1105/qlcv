"use server";

// ==========================================================================================
// ====  MỚI (17/12/2026) – ĐẾM VIỆC CHỜ DUYỆT cho menu "Quản trị → Chờ duyệt" (chấm đỏ)  ====
// ==========================================================================================
// File mới, chỉ ĐỌC (đếm), không sửa dữ liệu. Điều kiện đếm giống hệt tab "Chờ duyệt" ở từng trang:
//   • Tài liệu họp (tai_lieu_su_kien)     : chưa xoá + (đang chờ duyệt HOẶC có bản sửa chờ duyệt)
//   • Hướng dẫn & phần mềm (thu viện)     : như trên
//   • Link rút gọn                         : chưa xoá + (chờ duyệt HOẶC đang chạy nhưng đổi đích chờ duyệt)
// Không phải admin / chưa đăng nhập → trả null (menu không hiện số). Một bảng lỗi → đếm 0, không làm hỏng menu.

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

export type DemChoDuyet = { taiLieu: number; thuVien: number; link: number };

async function demAnToan(f: () => Promise<number>): Promise<number> {
  try {
    return await f();
  } catch {
    return 0;
  }
}

export async function getDemChoDuyet(): Promise<DemChoDuyet | null> {
  const s = await getSession();
  if (!s?.isAdmin) return null;
  const [taiLieu, thuVien, link] = await Promise.all([
    demAnToan(() =>
      prisma.taiLieuSuKien.count({
        where: { xoaLuc: null, OR: [{ trangThai: "CHO_DUYET" }, { banSua: { path: ["trangThai"], equals: "CHO_DUYET" } }] },
      })
    ),
    demAnToan(() =>
      prisma.taiLieuThuVien.count({
        where: { xoaLuc: null, OR: [{ trangThai: "CHO_DUYET" }, { banSua: { path: ["trangThai"], equals: "CHO_DUYET" } }] },
      })
    ),
    demAnToan(() =>
      prisma.linkRutGon.count({
        where: { xoaLuc: null, OR: [{ trangThai: "CHO_DUYET" }, { trangThai: "DA_DANG", dichChoDuyet: { not: null } }] },
      })
    ),
  ]);
  return { taiLieu, thuVien, link };
}
