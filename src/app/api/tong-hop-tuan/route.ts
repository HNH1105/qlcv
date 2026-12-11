// ==========================================================================================
// ==========  [TÍNH NĂNG MỚI – 11/12/2026] API TỔNG HỢP TUẦN CHO BOT ZALO (chỉ đọc)  ==========
// ==========================================================================================
// File MỚI — không sửa / không import ngược vào bất kỳ chức năng cũ nào. Chỉ ĐỌC dữ liệu.
//
// GET /api/tong-hop-tuan?nam=2026&tuan=50
//   Header bắt buộc: X-API-Key: <giá trị biến môi trường TONG_HOP_API_KEY>
//   (khoá RIÊNG, khác VANG_MAT_API_KEY của mô hình 3D — lộ khoá bên này không ảnh hưởng bên kia)
//
//   nam, tuan  (tuỳ chọn) tuần BÁO CÁO — mặc định tuần hiện tại theo giờ Việt Nam.
//              Tuần KẾ HOẠCH luôn = tuần kế tiếp của tuần báo cáo (đúng luật QLCV:
//              Báo cáo sửa trong tuần hiện tại, Kế hoạch lập cho tuần kế tiếp — xem lib/week.ts).
//   giaoBanId  (tuỳ chọn) id cuộc giao ban cần thống kê. Mặc định: cuộc giao ban của đúng (nam, tuan);
//              tuần đó chưa tạo thì lấy cuộc gần nhất TRƯỚC đó (trả kèm "laTuanKhac": true).
//
// Trả về (chỉ SỐ LIỆU + tên cán bộ chưa nhập — KHÔNG BAO GIỜ trả nội dung / kết quả / ghi chú):
// {
//   updated, homNay,
//   tuanBaoCao:  { nam, tuan, tuNgay, denNgay },
//   tuanKeHoach: { nam, tuan, tuNgay, denNgay },
//   giaoBan: null | { id, nam, tuan, ngayHop, trangThai, laTuanKhac, ...ThongKeGiaoBan },
//   phong: [ { maPhong, tenPhong, thuTu, soNguoi,
//              giaoBan: ThongKeGiaoBan,
//              baoCao:  ThongKeNhap,
//              keHoach: ThongKeNhap } ],
//   tong: { soNguoi, baoCao: ThongKeNhap (không có chuaNhap), keHoach: ThongKeNhap (không có chuaNhap) }
// }
//
// Cách tính — GIỮ ĐÚNG như màn hình QLCV đang hiển thị:
//   Giao ban (giống GiaoBanChecklistBoard / ThongKeGiaoBanModal):
//     - Nội dung "Loại bỏ" (đã kết thúc, không hoàn thành, không chuyển tuần) KHÔNG tính vào tổng / tỷ lệ.
//     - Nội dung "Chuyển tuần sau" VẪN tính là chưa hoàn thành.
//     - quaHan = đang xử lý (chưa kết thúc) và hạn hoàn thành < hôm nay (giờ VN).
//   Kế hoạch / Báo cáo:
//     - soNguoi    = cán bộ đang hoạt động (nhan_vien.hoat_dong = true) của phòng.
//     - soNguoiNhap = số cán bộ đó có ≥ 1 dòng (cá nhân HOẶC nhập thẳng cho phòng) trong tuần, chưa xoá.
//     - soMuc      = số dòng của phòng trong tuần; soMucPhong = số dòng có đánh dấu "là của Phòng".
//
// Lỗi: 401 sai/thiếu khoá · 400 sai tham số · 404 không có giaoBanId đó · 503 chưa đặt khoá · 500 lỗi khác.
// Không cần đăng nhập QLCV (gọi máy-chủ-tới-máy-chủ từ Google Apps Script), chỉ cần đúng khoá.

import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getISOWeekStart, getISOWeekEnd, isoWeeksInYear } from "@/lib/week";
import { chuoiSangDate, dateSangChuoi, homNayVN, toN, tuanCuaNgay } from "@/lib/lich-vang-mat/chung";

export const dynamic = "force-dynamic";

type Tuan = { nam: number; tuan: number };

type ThongKeGiaoBan = {
  tong: number; // KHÔNG gồm nội dung đã loại bỏ
  daHoanThanh: number;
  chuaHoanThanh: number; // = tong - daHoanThanh (gồm cả đang xử lý và đã chuyển tuần)
  dangXuLy: number;
  quaHan: number; // trong số đang xử lý
  daChuyenTuan: number;
  daLoaiBo: number;
  tyLe: number; // % hoàn thành, làm tròn
};

type ThongKeNhap = {
  soNguoi: number;
  soNguoiNhap: number;
  soMuc: number;
  soMucPhong: number;
  soMucHoanThanh: number;
  chuaNhap?: { maNV: string; hoTen: string }[];
};

function loi(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function dungKhoa(guiLen: string | null, khoa: string): boolean {
  if (!guiLen) return false;
  // So sánh băm SHA-256 với timingSafeEqual: không lộ độ dài/thời gian so sánh (giống /api/vang-mat)
  const a = createHash("sha256").update(guiLen).digest();
  const b = createHash("sha256").update(khoa).digest();
  return timingSafeEqual(a, b);
}

/** Thời điểm hiện tại dạng ISO giờ Việt Nam: 2026-12-12T10:00:00+07:00 */
function bayGioVN(): string {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  return d.toISOString().slice(0, 19) + "+07:00";
}

function tuanKeTiep(t: Tuan): Tuan {
  return t.tuan + 1 > isoWeeksInYear(t.nam) ? { nam: t.nam + 1, tuan: 1 } : { nam: t.nam, tuan: t.tuan + 1 };
}

function moTaTuan(t: Tuan) {
  return {
    nam: t.nam,
    tuan: t.tuan,
    tuNgay: dateSangChuoi(getISOWeekStart(t.nam, t.tuan)),
    denNgay: dateSangChuoi(getISOWeekEnd(t.nam, t.tuan)),
  };
}

function soNguyen(s: string | null): number | null {
  if (s === null || !/^\d{1,6}$/.test(s)) return null;
  return Number(s);
}

function giaoBanRong(): ThongKeGiaoBan {
  return { tong: 0, daHoanThanh: 0, chuaHoanThanh: 0, dangXuLy: 0, quaHan: 0, daChuyenTuan: 0, daLoaiBo: 0, tyLe: 0 };
}

function tyLe(a: number, b: number): number {
  return b === 0 ? 0 : Math.round((a / b) * 100);
}

export async function GET(req: NextRequest) {
  const khoa = process.env.TONG_HOP_API_KEY?.trim();
  if (!khoa) return loi(503, "API tổng hợp tuần chưa được bật (thiếu TONG_HOP_API_KEY trên máy chủ)");
  if (!dungKhoa(req.headers.get("x-api-key"), khoa)) return loi(401, "Sai hoặc thiếu X-API-Key");

  // ---------------- Tham số ----------------
  const sp = req.nextUrl.searchParams;
  const homNay = homNayVN();
  const tuanNay = tuanCuaNgay(toN(homNay));

  let tuanBC: Tuan = tuanNay;
  if (sp.has("nam") || sp.has("tuan")) {
    const nam = soNguyen(sp.get("nam"));
    const tuan = soNguyen(sp.get("tuan"));
    if (nam === null || tuan === null || nam < 2020 || nam > 2100) return loi(400, "nam/tuan không hợp lệ");
    if (tuan < 1 || tuan > isoWeeksInYear(nam)) return loi(400, `Năm ${nam} chỉ có ${isoWeeksInYear(nam)} tuần`);
    tuanBC = { nam, tuan };
  }
  const tuanKH = tuanKeTiep(tuanBC);

  let giaoBanId: number | null = null;
  if (sp.has("giaoBanId")) {
    giaoBanId = soNguyen(sp.get("giaoBanId"));
    if (giaoBanId === null || giaoBanId < 1) return loi(400, "giaoBanId không hợp lệ");
  }

  try {
    // ---------------- Đọc dữ liệu (chỉ các cột cần, không đọc nội dung) ----------------
    const [phongs, nhanViens, dongKHBC, cuocHop] = await Promise.all([
      prisma.phong.findMany({
        orderBy: { thuTu: "asc" },
        select: { maPhong: true, tenPhong: true, thuTu: true, hoatDong: true },
      }),
      prisma.nhanVien.findMany({
        where: { hoatDong: true },
        orderBy: [{ maPhong: "asc" }, { thuTu: "asc" }],
        select: { maNV: true, hoTen: true, maPhong: true },
      }),
      prisma.keHoachTuan.findMany({
        where: {
          isDeleted: false,
          OR: [
            { loai: "BAOCAO", nam: tuanBC.nam, tuan: tuanBC.tuan },
            { loai: "KEHOACH", nam: tuanKH.nam, tuan: tuanKH.tuan },
          ],
        },
        select: { loai: true, maPhong: true, maNV: true, laCuaPhong: true, daHoanThanh: true },
      }),
      giaoBanId !== null
        ? prisma.cuocHopGiaoBan.findUnique({ where: { id: giaoBanId } })
        : prisma.cuocHopGiaoBan
            .findFirst({ where: { nam: tuanBC.nam, tuan: tuanBC.tuan } })
            .then(
              (c) =>
                c ??
                // Tuần này chưa tạo cuộc giao ban → lấy cuộc gần nhất trước đó
                prisma.cuocHopGiaoBan.findFirst({
                  where: {
                    OR: [{ nam: { lt: tuanBC.nam } }, { nam: tuanBC.nam, tuan: { lt: tuanBC.tuan } }],
                  },
                  orderBy: [{ nam: "desc" }, { tuan: "desc" }],
                })
            ),
    ]);

    if (giaoBanId !== null && !cuocHop) return loi(404, `Không có cuộc giao ban id=${giaoBanId}`);

    const noiDungGB = cuocHop
      ? await prisma.noiDungGiaoBan.findMany({
          where: { cuocHopGiaoBanId: cuocHop.id, isDeleted: false },
          select: {
            phongXuLyId: true,
            daHoanThanh: true,
            daKetThuc: true,
            hanHoanThanh: true,
            duocChuyenThanh: { select: { id: true } },
          },
        })
      : [];

    // ---------------- Giao ban: đếm theo phòng ----------------
    const homNayDate = chuoiSangDate(homNay);
    const gbTheoPhong = new Map<string, ThongKeGiaoBan>();
    const gbTong = giaoBanRong();
    for (const r of noiDungGB) {
      const p = gbTheoPhong.get(r.phongXuLyId) ?? giaoBanRong();
      gbTheoPhong.set(r.phongXuLyId, p);
      const loaiBo = r.daKetThuc && !r.daHoanThanh && r.duocChuyenThanh == null;
      for (const t of [p, gbTong]) {
        if (loaiBo) {
          t.daLoaiBo++;
          continue;
        }
        t.tong++;
        if (r.daHoanThanh) t.daHoanThanh++;
        else t.chuaHoanThanh++;
        if (!r.daKetThuc) {
          t.dangXuLy++;
          if (r.hanHoanThanh < homNayDate) t.quaHan++;
        } else if (!r.daHoanThanh) {
          t.daChuyenTuan++;
        }
      }
    }
    for (const t of [gbTong, ...gbTheoPhong.values()]) t.tyLe = tyLe(t.daHoanThanh, t.tong);

    // ---------------- Kế hoạch / Báo cáo: đếm theo phòng ----------------
    const nguoiNhapBC = new Set<string>();
    const nguoiNhapKH = new Set<string>();
    for (const r of dongKHBC) (r.loai === "BAOCAO" ? nguoiNhapBC : nguoiNhapKH).add(r.maNV);

    const nvTheoPhong = new Map<string, { maNV: string; hoTen: string }[]>();
    for (const nv of nhanViens) {
      const ds = nvTheoPhong.get(nv.maPhong) ?? [];
      ds.push({ maNV: nv.maNV, hoTen: nv.hoTen });
      nvTheoPhong.set(nv.maPhong, ds);
    }

    function thongKeNhap(maPhong: string, loai: "BAOCAO" | "KEHOACH"): ThongKeNhap {
      const canBo = nvTheoPhong.get(maPhong) ?? [];
      const daNhap = loai === "BAOCAO" ? nguoiNhapBC : nguoiNhapKH;
      const dong = dongKHBC.filter((r) => r.loai === loai && r.maPhong === maPhong);
      const chuaNhap = canBo.filter((nv) => !daNhap.has(nv.maNV));
      return {
        soNguoi: canBo.length,
        soNguoiNhap: canBo.length - chuaNhap.length,
        soMuc: dong.length,
        soMucPhong: dong.filter((r) => r.laCuaPhong).length,
        soMucHoanThanh: dong.filter((r) => r.daHoanThanh).length,
        chuaNhap,
      };
    }

    // Phòng đang hoạt động + phòng đã ngừng nhưng vẫn còn nội dung giao ban trong cuộc họp này
    const dsPhong = phongs
      .filter((p) => p.hoatDong || gbTheoPhong.has(p.maPhong))
      .map((p) => ({
        maPhong: p.maPhong,
        tenPhong: p.tenPhong,
        thuTu: p.thuTu,
        soNguoi: (nvTheoPhong.get(p.maPhong) ?? []).length,
        giaoBan: gbTheoPhong.get(p.maPhong) ?? giaoBanRong(),
        baoCao: thongKeNhap(p.maPhong, "BAOCAO"),
        keHoach: thongKeNhap(p.maPhong, "KEHOACH"),
      }));

    function cong(loai: "baoCao" | "keHoach"): ThongKeNhap {
      return dsPhong.reduce<ThongKeNhap>(
        (s, p) => ({
          soNguoi: s.soNguoi + p[loai].soNguoi,
          soNguoiNhap: s.soNguoiNhap + p[loai].soNguoiNhap,
          soMuc: s.soMuc + p[loai].soMuc,
          soMucPhong: s.soMucPhong + p[loai].soMucPhong,
          soMucHoanThanh: s.soMucHoanThanh + p[loai].soMucHoanThanh,
        }),
        { soNguoi: 0, soNguoiNhap: 0, soMuc: 0, soMucPhong: 0, soMucHoanThanh: 0 }
      );
    }

    return NextResponse.json(
      {
        updated: bayGioVN(),
        homNay,
        tuanBaoCao: moTaTuan(tuanBC),
        tuanKeHoach: moTaTuan(tuanKH),
        giaoBan: cuocHop
          ? {
              id: cuocHop.id,
              nam: cuocHop.nam,
              tuan: cuocHop.tuan,
              ngayHop: dateSangChuoi(cuocHop.ngayHop),
              trangThai: cuocHop.trangThai,
              laTuanKhac: cuocHop.nam !== tuanBC.nam || cuocHop.tuan !== tuanBC.tuan,
              ...gbTong,
            }
          : null,
        phong: dsPhong,
        tong: {
          soNguoi: nhanViens.length,
          baoCao: cong("baoCao"),
          keHoach: cong("keHoach"),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    console.error("[api/tong-hop-tuan]", e);
    return loi(500, "Lỗi máy chủ khi tổng hợp tuần");
  }
}
