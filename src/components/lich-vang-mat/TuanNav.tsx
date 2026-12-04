"use client";

// Thanh chọn tuần dùng chung cho trang Lịch công tác cá nhân và trang Tra cứu lịch công tác:
// ← Tuần trước | [Tuần N, năm ▾] | Tuần sau → | Tuần này | Xem ngày [dd/mm/yyyy]
// Dùng lại đúng WeekSelect của phần Kế hoạch/Báo cáo để người dùng quen tay.
// Chỉ dùng ở 2 trang Lịch công tác — phần Kế hoạch/Báo cáo không dùng thanh này (chỉ dùng WeekSelect).
//
// Điện thoại: hàng 1 = ← [Tuần ▾] →, hàng 2 = Tuần này + Xem ngày (giãn hết bề ngang).
// Mọi nút LUÔN có mặt — nút "Tuần này" chỉ mờ đi khi đang xem tuần này. Trước đây nút này lúc hiện
// lúc ẩn, nên chọn 1 ngày ở tuần sau/tương lai là nút bật ra, đẩy ô "Xem ngày" sang chỗ khác (giật).

import { useState } from "react";
import WeekSelect from "@/components/ca-nhan/WeekSelect";
import ChonNgay from "./ChonNgay";
import {
  homNayVN,
  laChuoiNgay,
  thuHaiCuaTuan,
  toN,
  tuanCuaNgay,
} from "@/lib/lich-vang-mat/chung";

const NUT =
  "h-[42px] rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:border-brand-300 hover:text-brand-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200";

export default function TuanNav({
  nam,
  tuan,
  onChange,
}: {
  nam: number;
  tuan: number;
  onChange: (nam: number, tuan: number) => void;
}) {
  const n0 = thuHaiCuaTuan(nam, tuan);
  const homNay = toN(homNayVN());
  const laTuanNay = homNay >= n0 && homNay <= n0 + 6;

  // Ngày vừa chọn ở ô "Xem ngày": hiện luôn trong ô (dd/mm/yyyy). Chuyển tuần bằng nút khác thì ô
  // trống lại, khỏi hiện 1 ngày không thuộc tuần đang xem (kiểm thêm theo tuần cho chắc).
  const [ngayXem, setNgayXem] = useState("");
  const nXem = ngayXem ? toN(ngayXem) : NaN;
  const ngayHienThi = nXem >= n0 && nXem <= n0 + 6 ? ngayXem : "";

  function den(n: number) {
    const t = tuanCuaNgay(n);
    onChange(t.nam, t.tuan);
  }

  // Đổi tuần bằng các nút / ô chọn tuần → bỏ ngày đang hiện ở ô "Xem ngày"
  function chuyen(n: number) {
    setNgayXem("");
    den(n);
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <div className="flex items-center gap-2">
        <button type="button" className={NUT} onClick={() => chuyen(n0 - 7)} title="Tuần trước">
          ← <span className="hidden sm:inline">Tuần trước</span>
        </button>
        <WeekSelect
          nam={nam}
          tuan={tuan}
          onChange={(n, t) => {
            setNgayXem("");
            onChange(n, t);
          }}
        />
        <button type="button" className={NUT} onClick={() => chuyen(n0 + 7)} title="Tuần sau">
          <span className="hidden sm:inline">Tuần sau</span> →
        </button>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <button
          type="button"
          className={`${NUT} shrink-0 disabled:cursor-default disabled:opacity-40 disabled:hover:border-gray-300 disabled:hover:text-gray-700 dark:disabled:hover:border-gray-700 dark:disabled:hover:text-gray-200`}
          disabled={laTuanNay}
          title={laTuanNay ? "Đang xem tuần này" : "Về tuần này"}
          onClick={() => chuyen(homNay)}
        >
          Tuần này
        </button>
        <label
          title="Chọn 1 ngày bất kỳ để chuyển tới tuần có ngày đó"
          className="flex h-[42px] min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white pl-3 text-sm text-gray-500 hover:border-brand-300 sm:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400"
        >
          <span className="shrink-0">Xem ngày</span>
          <ChonNgay
            value={ngayHienThi}
            hienSoTuan
            placeholder="Chọn ngày…"
            onChange={(v) => {
              if (!laChuoiNgay(v)) return;
              setNgayXem(v);
              den(toN(v));
            }}
            className="h-full min-w-0 flex-1 cursor-pointer bg-transparent pr-3 text-sm font-medium text-gray-700 outline-none placeholder:font-normal placeholder:text-gray-400 sm:w-[110px] sm:flex-none dark:text-gray-200"
          />
        </label>
      </div>
    </div>
  );
}
