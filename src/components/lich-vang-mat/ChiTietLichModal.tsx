"use client";

// Xem chi tiết 1 lịch. Nút Sửa / Xoá chỉ hiện khi được phép (server vẫn kiểm tra lại).

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { formatDateTimeVN } from "@/lib/week";
import { xoaLichVangMat } from "@/lib/actions/lich-vang-mat";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import {
  LOAI_VANG_MAT,
  chuSoNgay,
  moTaKhoang,
  soNgayLamViec,
  type LichVangMatRow,
} from "@/lib/lich-vang-mat/chung";

function Dong({ nhan, children }: { nhan: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2 text-sm">
      <span className="text-gray-500 dark:text-gray-400">{nhan}</span>
      <span className="whitespace-pre-line break-words text-gray-800 dark:text-white/90">{children}</span>
    </div>
  );
}

export default function ChiTietLichModal({
  row,
  coTheSua,
  daKhoa,
  onClose,
  onSua,
  onDaXoa,
}: {
  row: LichVangMatRow;
  coTheSua: boolean; // có quyền sửa/xoá VÀ lịch chưa khoá (hoặc là Admin)
  daKhoa: boolean; // lịch đã qua — chỉ để hiện dòng giải thích khi người xem có quyền nhưng bị khoá
  onClose: () => void;
  onSua: () => void;
  onDaXoa: (thongBao: string) => void;
}) {
  const L = LOAI_VANG_MAT[row.loai];
  const [hoiXoa, setHoiXoa] = useState(false);
  const [dangXoa, setDangXoa] = useState(false);
  const [loi, setLoi] = useState("");

  async function xoa() {
    setDangXoa(true);
    setLoi("");
    try {
      const kq = await xoaLichVangMat(row.id);
      if (!kq.ok) {
        setLoi(kq.loi);
        setHoiXoa(false);
        return;
      }
      onDaXoa("Đã xoá lịch");
    } catch (e) {
      setLoi(loiThanThien(e, "Không xoá được lịch, vui lòng thử lại."));
    } finally {
      setDangXoa(false);
    }
  }

  return (
    <Modal isOpen onClose={dangXoa ? () => {} : onClose} className="m-4 max-w-[520px] p-5 sm:p-7">
      <div className="mb-4 pr-10">
        <span className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${L.chip}`}>{L.ten}</span>
        <h4 className="mt-3 text-lg font-semibold text-gray-800 dark:text-white/90">{row.hoTen}</h4>
        {row.chucVu && <p className="text-sm text-gray-500 dark:text-gray-400">{row.chucVu}</p>}
      </div>

      <div className="divide-y divide-gray-100 dark:divide-white/[0.05]">
        <Dong nhan="Thời gian">
          {moTaKhoang(row)}
          <span className="text-gray-500 dark:text-gray-400"> = {chuSoNgay(soNgayLamViec(row))}</span>
        </Dong>
        {L.coNoiDen && <Dong nhan={L.nhanNoiDen}>{row.diaDiem || "–"}</Dong>}
        <Dong nhan={row.loai === "NGHI_PHEP" ? "Ghi chú" : "Nội dung"}>{row.noiDung || "–"}</Dong>
        <Dong nhan="Người nhập">
          {row.nguoiTao.hoTen} · {formatDateTimeVN(row.taoLuc)}
        </Dong>
        {row.nguoiCapNhat && (
          <Dong nhan="Cập nhật">
            {row.nguoiCapNhat.hoTen} · {formatDateTimeVN(row.ngayCapNhat)}
          </Dong>
        )}
      </div>

      {daKhoa && !coTheSua && (
        <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">
          Lịch đã qua nên đã khoá, chỉ Admin sửa được.
        </p>
      )}
      {loi && (
        <p className="mt-3 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">⚠ {loi}</p>
      )}

      {hoiXoa ? (
        <div className="mt-6 rounded-lg border border-error-200 bg-error-50 p-4 dark:border-error-500/30 dark:bg-error-500/10">
          <p className="text-sm text-error-700 dark:text-error-400">Xoá lịch này? Người này sẽ được coi là có mặt trong khoảng thời gian trên.</p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              disabled={dangXoa}
              onClick={() => setHoiXoa(false)}
              className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700"
            >
              Không
            </button>
            <button
              type="button"
              disabled={dangXoa}
              onClick={xoa}
              className="flex items-center gap-2 rounded-lg bg-error-500 px-3 py-2 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-60"
            >
              {dangXoa && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />}
              Xoá lịch
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {coTheSua && (
            <>
              <button
                type="button"
                onClick={() => setHoiXoa(true)}
                className="mr-auto rounded-lg px-3 py-2 text-sm font-medium text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10"
              >
                Xoá
              </button>
              <button
                type="button"
                onClick={onSua}
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
              >
                Sửa
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
          >
            Đóng
          </button>
        </div>
      )}
    </Modal>
  );
}
