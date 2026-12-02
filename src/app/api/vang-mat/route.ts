// ==========================================================================================
// ====================   API LỊCH VẮNG MẶT CHO MÔ HÌNH 3D (chỉ đọc)   =======================
// ==========================================================================================
// GET /api/vang-mat?from=YYYY-MM-DD&to=YYYY-MM-DD
//   Header bắt buộc: X-API-Key: <giá trị biến môi trường VANG_MAT_API_KEY>
//   from/to tuỳ chọn — mặc định: hôm nay → +30 ngày (giờ Việt Nam). Tối đa 366 ngày.
//
// Trả về: { "updated": "2026-12-01T15:30:00+07:00", "items": [ { staffId, type, from, to, session, note? } ] }
//   - staffId = ma_nv của QLCV (VD: VP04, TC02).
//   - type    = cong-tac | nghi-phep | hoc-tap | khac
//   - session = ca-ngay | sang | chieu. 1 lịch có nửa ngày ở đầu/cuối được TÁCH thành nhiều mục để
//     mỗi mục có đúng 1 session (VD: chiều 03/12 → sáng 05/12 = [03/12 chieu] + [04/12 ca-ngay] + [05/12 sang]).
//     from/to của mỗi mục là ngày THẬT của lịch (không cắt theo khoảng truy vấn); chỉ bỏ những mục
//     nằm hẳn ngoài khoảng truy vấn.
//   - note    = CHỈ nơi đến của lịch Công tác / Học tập. TUYỆT ĐỐI không trả nội dung, ghi chú,
//     ý kiến duyệt hay bất kỳ thông tin riêng tư nào.
//   - Chỉ lấy lịch DA_DUYET, chưa xoá.
//
// Lỗi: 401 sai/thiếu khoá · 400 sai tham số · 503 máy chủ chưa đặt VANG_MAT_API_KEY · 500 lỗi khác.
// Không cần đăng nhập QLCV (gọi máy-chủ-tới-máy-chủ từ mô hình 3D), chỉ cần đúng khoá.

import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  chongNhau,
  chuoiSangDate,
  dateSangChuoi,
  homNayVN,
  laChuoiNgay,
  tachMucApi,
  toN,
  toS,
  type BuoiKey,
  type LoaiVangMatKey,
  type MucApiVangMat,
} from "@/lib/lich-vang-mat/chung";

export const dynamic = "force-dynamic";

const SO_NGAY_MAC_DINH = 30;
const SO_NGAY_TOI_DA = 366;

function loi(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function dungKhoa(guiLen: string | null, khoa: string): boolean {
  if (!guiLen) return false;
  // So sánh băm SHA-256 với timingSafeEqual: không lộ độ dài/thời gian so sánh
  const a = createHash("sha256").update(guiLen).digest();
  const b = createHash("sha256").update(khoa).digest();
  return timingSafeEqual(a, b);
}

/** Thời điểm hiện tại dạng ISO giờ Việt Nam: 2026-12-01T15:30:00+07:00 */
function bayGioVN(): string {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  return d.toISOString().slice(0, 19) + "+07:00";
}

export async function GET(req: NextRequest) {
  const khoa = process.env.VANG_MAT_API_KEY?.trim();
  if (!khoa) return loi(503, "API lịch vắng mặt chưa được bật (thiếu VANG_MAT_API_KEY trên máy chủ)");
  if (!dungKhoa(req.headers.get("x-api-key"), khoa)) return loi(401, "Sai hoặc thiếu X-API-Key");

  const sp = req.nextUrl.searchParams;
  const homNay = homNayVN();
  const tu = sp.get("from") || homNay;
  const den = sp.get("to") || toS(toN(tu) + SO_NGAY_MAC_DINH);
  if (!laChuoiNgay(tu) || !laChuoiNgay(den)) return loi(400, "from/to phải có dạng YYYY-MM-DD");
  if (toN(den) < toN(tu)) return loi(400, "to phải từ from trở về sau");
  if (toN(den) - toN(tu) > SO_NGAY_TOI_DA) return loi(400, `Khoảng from–to tối đa ${SO_NGAY_TOI_DA} ngày`);

  try {
    const ds = await prisma.lichVangMat.findMany({
      where: {
        isDeleted: false,
        trangThai: "DA_DUYET",
        tuNgay: { lte: chuoiSangDate(den) },
        denNgay: { gte: chuoiSangDate(tu) },
      },
      // Chỉ chọn đúng các cột cần — noiDung / yKienDuyet không bao giờ được đọc ra ở đây
      select: { maNV: true, loai: true, tuNgay: true, tuBuoi: true, denNgay: true, denBuoi: true, diaDiem: true },
      orderBy: [{ tuNgay: "asc" }, { maNV: "asc" }],
    });

    const t0 = toN(tu);
    const t1 = toN(den);
    const items: MucApiVangMat[] = ds
      .flatMap((r) =>
        tachMucApi({
          maNV: r.maNV,
          loai: r.loai as LoaiVangMatKey,
          tuNgay: dateSangChuoi(r.tuNgay),
          tuBuoi: r.tuBuoi as BuoiKey,
          denNgay: dateSangChuoi(r.denNgay),
          denBuoi: r.denBuoi as BuoiKey,
          diaDiem: r.diaDiem,
        })
      )
      .filter((m) => chongNhau(toN(m.from), toN(m.to), t0, t1))
      .sort((a, b) => a.from.localeCompare(b.from) || a.staffId.localeCompare(b.staffId));

    return NextResponse.json(
      { updated: bayGioVN(), items },
      { headers: { "Cache-Control": "private, max-age=60" } }
    );
  } catch (e) {
    console.error("[api/vang-mat]", e);
    return loi(500, "Lỗi máy chủ khi đọc lịch vắng mặt");
  }
}
