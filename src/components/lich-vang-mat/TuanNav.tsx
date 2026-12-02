"use client";

// Thanh chọn tuần dùng chung cho trang Lịch công tác cá nhân và trang Tra cứu lịch công tác:
// ← Tuần trước | [Tuần N, năm ▾] | Tuần sau → | Tuần này | Xem ngày [date]
// Dùng lại đúng WeekSelect của phần Kế hoạch/Báo cáo để người dùng quen tay.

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

  function den(n: number) {
    const t = tuanCuaNgay(n);
    onChange(t.nam, t.tuan);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={NUT} onClick={() => den(n0 - 7)} title="Tuần trước">
        ← <span className="hidden sm:inline">Tuần trước</span>
      </button>
      <WeekSelect nam={nam} tuan={tuan} onChange={onChange} />
      <button type="button" className={NUT} onClick={() => den(n0 + 7)} title="Tuần sau">
        <span className="hidden sm:inline">Tuần sau</span> →
      </button>
      {!laTuanNay && (
        <button type="button" className={NUT} onClick={() => den(homNay)}>
          Tuần này
        </button>
      )}
      <label
        title="Chọn 1 ngày bất kỳ để chuyển tới tuần có ngày đó"
        className="flex h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white pl-3 text-sm text-gray-500 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400"
      >
        Xem ngày
        <ChonNgay
          value=""
          hienSoTuan
          xoaSauKhiChon
          placeholder="Chọn ngày…"
          onChange={(v) => {
            if (laChuoiNgay(v)) den(toN(v));
          }}
          className="h-full w-[110px] cursor-pointer bg-transparent pr-3 text-sm text-gray-700 outline-none placeholder:text-gray-400 dark:text-gray-200"
        />
      </label>
    </div>
  );
}
