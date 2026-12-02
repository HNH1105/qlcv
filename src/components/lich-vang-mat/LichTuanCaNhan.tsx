"use client";

// Bảng tuần của MỘT cán bộ: 7 cột ngày × 2 hàng buổi (Sáng / Chiều).
// - Vắng cả ngày → 1 thẻ phủ kín cả 2 buổi của ngày đó.
// - Vắng nửa ngày → thẻ nằm đúng nửa trên (sáng) hoặc nửa dưới (chiều).
// - Ô trống = có mặt. Nếu được phép nhập, ô trống hiện nút "+ Sáng" / "+ Chiều" để nhập nhanh.
// Bên dưới bảng là danh sách lịch trong tuần (dễ đọc trên điện thoại).

import {
  LOAI_VANG_MAT,
  THU,
  chuSoNgay,
  moTaKhoang,
  ngayThang,
  oNgay,
  slot,
  soNgayLamViec,
  thuHaiCuaTuan,
  thuTrongTuan,
  toN,
  toS,
  type BuoiKey,
  type LichVangMatRow,
  type TheLich,
} from "@/lib/lich-vang-mat/chung";

function The({ the, cao, onClick }: { the: TheLich; cao: boolean; onClick: () => void }) {
  const L = LOAI_VANG_MAT[the.row.loai];
  return (
    <button
      type="button"
      title={the.tip}
      onClick={onClick}
      className={`flex w-full flex-col justify-center rounded-lg border-l-4 px-2 py-1.5 text-left transition hover:brightness-95 ${L.the} ${
        cao ? "h-full" : "min-h-[52px]"
      }`}
    >
      <span className="text-xs font-semibold leading-tight">{the.l1}</span>
      <span className="mt-0.5 line-clamp-2 text-xs leading-tight opacity-90">{the.l2}</span>
    </button>
  );
}

function OTrong({ buoi, coTheNhap, onClick }: { buoi: BuoiKey; coTheNhap: boolean; onClick: () => void }) {
  if (!coTheNhap) return <div className="min-h-[52px]" />;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[52px] w-full items-center justify-center rounded-lg border border-dashed border-gray-300 text-xs text-gray-400 opacity-60 transition hover:border-brand-400 hover:text-brand-500 hover:opacity-100 dark:border-gray-700"
    >
      + {buoi === "SANG" ? "Sáng" : "Chiều"}
    </button>
  );
}

export default function LichTuanCaNhan({
  nam,
  tuan,
  homNay,
  rows,
  coTheNhap,
  onNhapNhanh,
  onXem,
}: {
  nam: number;
  tuan: number;
  homNay: string;
  rows: LichVangMatRow[];
  coTheNhap: boolean;
  onNhapNhanh: (ngay: string, buoi: BuoiKey) => void;
  onXem: (row: LichVangMatRow) => void;
}) {
  const n0 = thuHaiCuaTuan(nam, tuan);
  const nHomNay = toN(homNay);
  const ngays = [0, 1, 2, 3, 4, 5, 6].map((i) => n0 + i);

  // Số ngày làm việc vắng TRONG TUẦN này (cắt phần ngoài tuần)
  let soBuoiVang = 0;
  for (let s = n0 * 2; s <= n0 * 2 + 13; s++) {
    if (thuTrongTuan(Math.floor(s / 2)) >= 5) continue;
    if (rows.some((r) => slot(r.tuNgay, r.tuBuoi) <= s && s <= slot(r.denNgay, r.denBuoi))) soBuoiVang++;
  }
  const sapXep = [...rows].sort((a, b) => slot(a.tuNgay, a.tuBuoi) - slot(b.tuNgay, b.tuBuoi));

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto">
        <div className="grid min-w-[820px] grid-cols-[56px_repeat(7,minmax(108px,1fr))] gap-1.5">
          <div className="sticky left-0 z-10 bg-white dark:bg-gray-900" />
          {ngays.map((n, i) => {
            const laHomNay = n === nHomNay;
            const cuoiTuan = i >= 5;
            return (
              <div
                key={n}
                className={`rounded-lg px-2 py-2 text-center ${
                  laHomNay
                    ? "bg-brand-500 text-white"
                    : cuoiTuan
                      ? "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"
                      : "bg-gray-50 text-gray-700 dark:bg-white/[0.03] dark:text-gray-200"
                }`}
              >
                <div className="text-sm font-semibold">{THU[i]}</div>
                <div className="text-xs opacity-80">
                  {ngayThang(n)}
                  {laHomNay ? " · Hôm nay" : ""}
                </div>
              </div>
            );
          })}

          {(["SANG", "CHIEU"] as BuoiKey[]).map((buoi, hang) => (
            <div
              key={buoi}
              style={{ gridColumn: 1, gridRow: hang + 2 }}
              className="sticky left-0 z-10 flex items-center justify-center bg-white text-xs font-medium text-gray-500 dark:bg-gray-900 dark:text-gray-400"
            >
              {buoi === "SANG" ? "Sáng" : "Chiều"}
            </div>
          ))}

          {ngays.map((n, i) => {
            const o = oNgay(rows, n);
            const nen = n === nHomNay ? "rounded-lg bg-brand-50/60 dark:bg-brand-500/5" : "";
            const ngay = toS(n);
            if (o.kieu === "caNgay") {
              return (
                <div key={n} style={{ gridColumn: i + 2, gridRow: "2 / span 2" }} className={nen}>
                  <The the={o.the} cao onClick={() => onXem(o.the.row)} />
                </div>
              );
            }
            return [
              <div key={`${n}s`} style={{ gridColumn: i + 2, gridRow: 2 }} className={nen}>
                {o.sang ? (
                  <The the={o.sang} cao={false} onClick={() => onXem(o.sang!.row)} />
                ) : (
                  <OTrong buoi="SANG" coTheNhap={coTheNhap} onClick={() => onNhapNhanh(ngay, "SANG")} />
                )}
              </div>,
              <div key={`${n}c`} style={{ gridColumn: i + 2, gridRow: 3 }} className={nen}>
                {o.chieu ? (
                  <The the={o.chieu} cao={false} onClick={() => onXem(o.chieu!.row)} />
                ) : (
                  <OTrong buoi="CHIEU" coTheNhap={coTheNhap} onClick={() => onNhapNhanh(ngay, "CHIEU")} />
                )}
              </div>,
            ];
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Lịch trong tuần</h4>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {rows.length} lịch · vắng {chuSoNgay(soBuoiVang / 2)}
          </span>
        </div>
        {sapXep.length === 0 ? (
          <p className="rounded-lg border border-gray-100 px-4 py-6 text-center text-sm text-gray-400 dark:border-white/[0.05]">
            Không có lịch vắng – có mặt cả tuần.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-white/[0.05] dark:border-white/[0.05]">
            {sapXep.map((r) => {
              const L = LOAI_VANG_MAT[r.loai];
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onXem(r)}
                    className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left text-sm hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                  >
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${L.chip}`}>{L.ten}</span>
                    <span className="text-gray-800 dark:text-white/90">{moTaKhoang(r)}</span>
                    {L.coNoiDen && r.diaDiem && <span className="text-gray-500 dark:text-gray-400">· {r.diaDiem}</span>}
                    <span className="ml-auto text-xs text-gray-400">= {chuSoNgay(soNgayLamViec(r))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ChuThich />
    </div>
  );
}

export function ChuThich() {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
      <span>Chú thích:</span>
      {(Object.keys(LOAI_VANG_MAT) as (keyof typeof LOAI_VANG_MAT)[]).map((k) => (
        <span key={k} className={`rounded-full border px-2.5 py-0.5 font-medium ${LOAI_VANG_MAT[k].chip}`}>
          {LOAI_VANG_MAT[k].ten}
        </span>
      ))}
      <span>· ô trống = có mặt</span>
    </div>
  );
}
