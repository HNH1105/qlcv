"use client";
// ==========================================================================================
// TÍNH NĂNG MỚI – Trang cấu hình Thông báo chạy chữ (chỉ admin): danh sách, bật/tắt, sửa,
// đổi thứ tự, xoá, xem trước những gì đang hiện.
// ==========================================================================================
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ca-nhan/ConfirmDialog";
import { NUT_CHINH } from "@/components/tai-lieu/chung-ui";
import { batTatThongBaoChay, doiThuTuThongBaoChay, getThongBaoChayAdmin, xoaThongBaoChay } from "@/lib/actions/thong-bao-chay";
import { MUC_TB, TOC_DO_TB, moTaGioVN, tinhTrangTB, type ThongBaoChayRow, type TinhTrangTB } from "@/lib/thong-bao-chay/chung";
import DaiThongBaoChay from "./DaiThongBaoChay";
import NhapThongBaoChayModal from "./NhapThongBaoChayModal";

const NHAN_TT: Record<TinhTrangTB, { ten: string; lop: string }> = {
  "dang-hien": { ten: "Đang hiện", lop: "bg-success-50 text-success-700 ring-success-200 dark:bg-success-500/15 dark:text-success-400" },
  "chua-toi-gio": { ten: "Chưa tới giờ", lop: "bg-warning-50 text-warning-700 ring-warning-200 dark:bg-warning-500/15 dark:text-warning-400" },
  "het-han": { ten: "Hết hạn", lop: "bg-gray-100 text-gray-600 ring-gray-200 dark:bg-white/5 dark:text-gray-400" },
  "dang-tat": { ten: "Đang tắt", lop: "bg-gray-100 text-gray-600 ring-gray-200 dark:bg-white/5 dark:text-gray-400" },
};
const NUT_NHO = "inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset ring-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]";

type DuLieu = { rows: ThongBaoChayRow[]; phong: { maPhong: string; tenPhong: string }[]; goc: string | null };

export default function ThongBaoChayBoard() {
  const router = useRouter();
  const [dl, setDl] = useState<DuLieu | null>(null);
  const [loi, setLoi] = useState("");
  const [dangSua, setDangSua] = useState<ThongBaoChayRow | "moi" | null>(null);
  const [dangXoa, setDangXoa] = useState<ThongBaoChayRow | null>(null);
  const [ban, setBan] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const tai = useCallback(async () => {
    const kq = await getThongBaoChayAdmin();
    if (kq.ok && kq.data) {
      setDl(kq.data);
      setLoi("");
    } else if (!kq.ok) setLoi(kq.loi);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu lần đầu
    void tai();
  }, [tai]);

  async function chay(fn: () => Promise<{ ok: boolean; loi?: string }>) {
    setBan(true);
    const kq = await fn();
    setBan(false);
    if (!kq.ok) setLoi(kq.loi ?? "Có lỗi xảy ra.");
    await tai();
    router.refresh(); // dải chữ trên đầu trang đổi theo ngay
  }

  const tenPhong = (ma: string) => dl?.phong.find((p) => p.maPhong === ma)?.tenPhong ?? ma;
  const dangHienQlcv = (dl?.rows ?? []).filter((r) => r.hienQlcv && tinhTrangTB(r, now) === "dang-hien");
  const dangHienCongKhai = (dl?.rows ?? []).filter((r) => r.hienCongKhai && tinhTrangTB(r, now) === "dang-hien");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Thông báo chạy chữ</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Dải chữ đỏ chạy ngang dưới thanh đầu trang QLCV, và tuỳ chọn trên trang công khai tài liệu.</p>
        </div>
        <button type="button" onClick={() => setDangSua("moi")} className={NUT_CHINH}>
          + Thêm thông báo
        </button>
      </div>

      {loi && <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">{loi}</div>}

      {/* Đang hiện */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Đang hiện trên QLCV ({dangHienQlcv.length})</div>
          <div className="overflow-hidden rounded-lg ring-1 ring-gray-200 dark:ring-gray-800">
            {dangHienQlcv.length ? <DaiThongBaoChay ds={dangHienQlcv} xemTruoc /> : <div className="px-3 py-2.5 text-sm text-gray-400">Không có thông báo nào đang hiện.</div>}
          </div>
          <p className="mt-2 text-xs text-gray-400">Có giới hạn phòng thì chỉ người thuộc phòng đó thấy. Người đang mở QLCV thấy thông báo mới khi chuyển trang hoặc tải lại (chậm nhất khoảng 1 phút).</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
            Đang hiện trên trang công khai ({dangHienCongKhai.length})
            {dl?.goc && (
              <a href={`${dl.goc}/tai-lieu/`} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs font-medium text-brand-600 hover:underline">
                Mở trang ↗
              </a>
            )}
          </div>
          <div className="overflow-hidden rounded-lg ring-1 ring-gray-200 dark:ring-gray-800">
            {dangHienCongKhai.length ? <DaiThongBaoChay ds={dangHienCongKhai} xemTruoc /> : <div className="px-3 py-2.5 text-sm text-gray-400">Không có thông báo nào đang hiện.</div>}
          </div>
          <p className="mt-2 text-xs text-gray-400">Trang công khai cập nhật sau khoảng 1 phút (lưu đệm).</p>
        </div>
      </div>

      {/* Danh sách */}
      {!dl ? (
        <div className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />
      ) : dl.rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 px-4 py-10 text-center text-gray-500 dark:border-gray-700">
          Chưa có thông báo nào.{" "}
          <button type="button" onClick={() => setDangSua("moi")} className="font-medium text-brand-600 hover:underline">
            Thêm thông báo đầu tiên
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {dl.rows.map((r, i) => {
            const tt = tinhTrangTB(r, now);
            return (
              <li key={r.id} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${NHAN_TT[tt].lop}`}>{NHAN_TT[tt].ten}</span>
                      {r.muc === "KHAN" && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Khẩn</span>}
                      {r.hienQlcv && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">QLCV</span>}
                      {r.hienCongKhai && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">Trang công khai</span>}
                      <span className="text-xs text-gray-400">· Tốc độ {TOC_DO_TB[r.tocDo].ten.toLowerCase()}</span>
                    </div>
                    <p className={`break-words font-semibold ${r.muc === "KHAN" ? "text-red-700 dark:text-red-400" : "text-red-600 dark:text-red-400"}`}>{r.noiDung}</p>
                    <div className="mt-1 space-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                      <div>
                        Thời gian:{" "}
                        {r.batDau || r.ketThuc
                          ? `${r.batDau ? `từ ${moTaGioVN(r.batDau)}` : "ngay"} ${r.ketThuc ? `đến ${moTaGioVN(r.ketThuc)}` : "· không hạn"}`
                          : "hiện ngay, không hạn"}
                      </div>
                      {r.hienQlcv && <div>Phòng: {r.phongApDung.length ? r.phongApDung.map(tenPhong).join(", ") : "tất cả phòng"}</div>}
                      {r.lienKet && (
                        <div className="truncate">
                          Link:{" "}
                          <a href={r.lienKet} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">
                            {r.lienKet}
                          </a>
                        </div>
                      )}
                      <div>
                        Mức: {MUC_TB[r.muc].ten} · Cập nhật {moTaGioVN(r.capNhatLuc)} bởi {r.nguoiCapNhat ?? r.nguoiTao}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={ban}
                      onClick={() => chay(() => batTatThongBaoChay(r.id, !r.dangBat))}
                      className={`${NUT_NHO} ${r.dangBat ? "" : "bg-brand-50 text-brand-700 ring-brand-300"}`}
                    >
                      {r.dangBat ? "Tắt" : "Bật"}
                    </button>
                    <button type="button" disabled={ban} onClick={() => setDangSua(r)} className={NUT_NHO}>
                      Sửa
                    </button>
                    <button type="button" disabled={ban || i === 0} onClick={() => chay(() => doiThuTuThongBaoChay(r.id, -1))} className={NUT_NHO} aria-label="Lên trên">
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={ban || i === dl.rows.length - 1}
                      onClick={() => chay(() => doiThuTuThongBaoChay(r.id, 1))}
                      className={NUT_NHO}
                      aria-label="Xuống dưới"
                    >
                      ↓
                    </button>
                    <button type="button" disabled={ban} onClick={() => setDangXoa(r)} className={`${NUT_NHO} text-error-600 ring-error-200 hover:bg-error-50`}>
                      Xoá
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dangSua && dl && (
        <NhapThongBaoChayModal
          row={dangSua === "moi" ? null : dangSua}
          phong={dl.phong}
          onClose={() => setDangSua(null)}
          onDaLuu={async () => {
            setDangSua(null);
            await tai();
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        isOpen={!!dangXoa}
        title="Xoá thông báo?"
        description={dangXoa?.noiDung ?? ""}
        note="Xoá hẳn, không khôi phục được. Muốn tạm ẩn thì bấm Tắt."
        confirmText="Xoá"
        isLoading={ban}
        onConfirm={async () => {
          const r = dangXoa;
          setDangXoa(null);
          if (r) await chay(() => xoaThongBaoChay(r.id));
        }}
        onClose={() => setDangXoa(null)}
      />

      <p className="text-xs text-gray-400">
        Gợi ý: thông báo chỉ cho 1 ngày thì bấm &quot;Chỉ hôm nay&quot; khi nhập, hết giờ tự ẩn.
      </p>
    </div>
  );
}
