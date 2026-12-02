"use client";

// Thanh chọn tuần dùng chung cho trang Lịch công tác cá nhân và trang Tra cứu lịch công tác:
// ← Tuần trước | [Tuần N, năm ▾] | Tuần sau → | Tuần này | Đến ngày [date]
// Dùng lại đúng WeekSelect của phần Kế hoạch/Báo cáo để người dùng quen tay.

import WeekSelect from "@/components/ca-nhan/WeekSelect";
import {
  homNayVN,
  laChuoiNgay,
  ngayThang,
  ngayThangNam,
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
      <label className="flex h-[42px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">
        Đến ngày
        <input
          type="date"
          aria-label="Đến tuần có ngày"
          className="bg-transparent text-sm text-gray-700 outline-none dark:text-gray-200"
          onChange={(e) => {
            if (laChuoiNgay(e.target.value)) den(toN(e.target.value));
          }}
        />
      </label>
      <span className="text-xs text-gray-400">
        {ngayThang(n0)} – {ngayThangNam(n0 + 6)}
      </span>
    </div>
  );
}
