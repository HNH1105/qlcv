"use client";

// Trang Tra cứu → Lịch công tác: ai vắng trong tuần.
// - Theo phòng: bảng cán bộ × 7 ngày, mỗi ô ngày chia đôi (nửa trên = sáng, nửa dưới = chiều);
//   vắng cả ngày thì thẻ phủ kín ô. Mặc định chỉ hiện người có lịch vắng trong tuần.
// - Theo cá nhân: bảng tuần Sáng/Chiều của 1 người (giống trang cá nhân, chỉ xem).
// Trang này CHỈ XEM — nhập/sửa/xoá ở Cá nhân → Lịch công tác.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ToastProvider, { useToast } from "@/components/ca-nhan/ToastProvider";
import { useAuth } from "@/context/AuthContext";
import {
  getDanhSachCanBo,
  getLichVangMatTuan,
  getTraCuuLichVangMatTheoPhong,
  type TraCuuTheoPhong,
} from "@/lib/actions/lich-vang-mat";
import {
  LOAI_VANG_MAT,
  LOAI_VANG_MAT_KEYS,
  THU,
  homNayVN,
  namTrongTuan,
  ngayThang,
  oNgay,
  thuHaiCuaTuan,
  thuTrongTuan,
  toN,
  tuanCuaNgay,
  type LichVangMatRow,
  type NhanVienGon,
  type TheLich,
} from "@/lib/lich-vang-mat/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import TuanNav from "./TuanNav";
import LichTuanCaNhan, { ChuThich } from "./LichTuanCaNhan";
import ChiTietLichModal from "./ChiTietLichModal";

type Tab = "phong" | "caNhan";

export default function TraCuuLichCongTacBoard() {
  return (
    <ToastProvider>
      <BoardContent />
    </ToastProvider>
  );
}

const SELECT =
  "h-[42px] rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200";

function BoardContent() {
  const { show } = useToast();
  const [tab, setTab] = useState<Tab>("phong");
  const [{ nam, tuan }, setTuan] = useState(() => tuanCuaNgay(toN(homNayVN())));
  const [chiTiet, setChiTiet] = useState<LichVangMatRow | null>(null);

  // ---- Theo phòng ----
  // Mặc định mở đúng phòng của người đang đăng nhập và hiện đủ người trong phòng;
  // muốn xem cả đơn vị thì chọn "Tất cả các phòng" (nên tick "Chỉ hiện người có lịch vắng").
  const user = useAuth();
  const [maPhong, setMaPhong] = useState(user?.maPhong ?? "");
  const [chiNguoiVang, setChiNguoiVang] = useState(false);
  const [duLieu, setDuLieu] = useState<TraCuuTheoPhong | null>(null);
  const [dangTaiPhong, setDangTaiPhong] = useState(true);
  const lanTaiPhong = useRef(0);

  // ---- Theo cá nhân ----
  const [canBos, setCanBos] = useState<NhanVienGon[]>([]);
  const [maNV, setMaNV] = useState("");
  const [lichNguoi, setLichNguoi] = useState<{ homNay: string; rows: LichVangMatRow[] }>({ homNay: homNayVN(), rows: [] });
  const [dangTaiNguoi, setDangTaiNguoi] = useState(false);
  const lanTaiNguoi = useRef(0);

  const taiPhong = useCallback(() => {
    const lan = ++lanTaiPhong.current;
    setDangTaiPhong(true);
    getTraCuuLichVangMatTheoPhong(nam, tuan, maPhong || undefined)
      .then((kq) => {
        if (lan !== lanTaiPhong.current) return;
        // Phòng mặc định không còn trong danh mục (đã ngừng hoạt động) → về "Tất cả các phòng"
        if (maPhong && !kq.phongs.some((p) => p.maPhong === maPhong)) {
          setMaPhong("");
          return;
        }
        setDuLieu(kq);
      })
      .catch((e) => {
        if (lan === lanTaiPhong.current) show("error", "Không tải được lịch", loiThanThien(e));
      })
      .finally(() => {
        if (lan === lanTaiPhong.current) setDangTaiPhong(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nam, tuan, maPhong]);

  useEffect(() => {
    if (tab === "phong") taiPhong();
  }, [tab, taiPhong]);

  useEffect(() => {
    if (tab !== "caNhan" || canBos.length) return;
    getDanhSachCanBo()
      .then((ds) => {
        setCanBos(ds);
        // Mặc định xem lịch của chính mình
        if (!maNV && ds.length) setMaNV(ds.some((x) => x.maNV === user?.maNV) ? user!.maNV : ds[0].maNV);
      })
      .catch((e) => show("error", "Không tải được danh sách cán bộ", loiThanThien(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    if (tab !== "caNhan" || !maNV) return;
    const lan = ++lanTaiNguoi.current;
    setDangTaiNguoi(true);
    getLichVangMatTuan(nam, tuan, maNV)
      .then((kq) => {
        if (lan === lanTaiNguoi.current) setLichNguoi({ homNay: kq.homNay, rows: kq.rows });
      })
      .catch((e) => {
        if (lan === lanTaiNguoi.current) show("error", "Không tải được lịch", loiThanThien(e));
      })
      .finally(() => {
        if (lan === lanTaiNguoi.current) setDangTaiNguoi(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, nam, tuan, maNV]);

  const nhomPhong = useMemo(() => {
    const m = new Map<string, NhanVienGon[]>();
    for (const x of canBos) {
      if (!m.has(x.tenPhong)) m.set(x.tenPhong, []);
      m.get(x.tenPhong)!.push(x);
    }
    return [...m.entries()];
  }, [canBos]);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-4 py-4 sm:px-6 dark:border-white/[0.05]">
        <div className="flex rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
          {(
            [
              ["phong", "Theo phòng"],
              ["caNhan", "Theo cá nhân"],
            ] as [Tab, string][]
          ).map(([k, ten]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                tab === k
                  ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
              }`}
            >
              {ten}
            </button>
          ))}
        </div>
        <TuanNav nam={nam} tuan={tuan} onChange={(n, t) => setTuan({ nam: n, tuan: t })} />
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {tab === "phong" ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <select value={maPhong} onChange={(e) => setMaPhong(e.target.value)} className={SELECT}>
                <option value="">Tất cả các phòng</option>
                {duLieu?.phongs.map((p) => (
                  <option key={p.maPhong} value={p.maPhong}>
                    {p.tenPhong}
                  </option>
                ))}
              </select>
              <label className="flex h-[42px] cursor-pointer select-none items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={chiNguoiVang}
                  onChange={(e) => setChiNguoiVang(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-brand-500"
                />
                Chỉ hiện người có lịch vắng trong tuần
              </label>
              {dangTaiPhong && <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-brand-500" />}
            </div>

            {duLieu && <TomTatHomNay duLieu={duLieu} />}

            {duLieu && (
              <BangTheoPhong
                duLieu={duLieu}
                nam={nam}
                tuan={tuan}
                chiNguoiVang={chiNguoiVang}
                onXem={setChiTiet}
              />
            )}
            <ChuThich />
            <p className="text-xs text-gray-400">
              Mỗi ô ngày chia đôi: nửa trên = buổi sáng, nửa dưới = buổi chiều. Vắng cả ngày thì thẻ phủ kín ô. Đưa chuột lên
              thẻ để xem đủ, bấm thẻ để xem chi tiết.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                Cán bộ
                <select value={maNV} onChange={(e) => setMaNV(e.target.value)} className={`${SELECT} max-w-full`}>
                  {nhomPhong.map(([tenPhong, ds]) => (
                    <optgroup key={tenPhong} label={tenPhong}>
                      {ds.map((x) => (
                        <option key={x.maNV} value={x.maNV}>
                          {x.hoTen}
                          {x.chucVu ? ` – ${x.chucVu}` : ""}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {dangTaiNguoi && <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-brand-500" />}
            </div>
            <LichTuanCaNhan
              nam={nam}
              tuan={tuan}
              homNay={lichNguoi.homNay}
              rows={lichNguoi.rows}
              coTheNhap={false}
              onNhapNhanh={() => {}}
              onXem={setChiTiet}
            />
          </>
        )}
      </div>

      {chiTiet && (
        <ChiTietLichModal
          row={chiTiet}
          coTheSua={false}
          daKhoa={false}
          onClose={() => setChiTiet(null)}
          onSua={() => {}}
          onDaXoa={() => {}}
        />
      )}
    </div>
  );
}

function TomTatHomNay({ duLieu }: { duLieu: TraCuuTheoPhong }) {
  const n = toN(duLieu.homNay);
  const dem = Object.fromEntries(LOAI_VANG_MAT_KEYS.map((k) => [k, 0])) as Record<string, number>;
  for (const x of duLieu.vangHomNay) dem[x.loai]++;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
      <span className="font-medium text-gray-800 dark:text-white/90">
        Hôm nay ({THU[thuTrongTuan(n)]} {ngayThang(n)}) vắng {duLieu.vangHomNay.length} người
      </span>
      {LOAI_VANG_MAT_KEYS.filter((k) => dem[k] > 0).map((k) => (
        <span key={k} className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${LOAI_VANG_MAT[k].chip}`}>
          {LOAI_VANG_MAT[k].ngan} {dem[k]}
        </span>
      ))}
    </div>
  );
}

function TheNho({ the, onClick, caNgay }: { the: TheLich; onClick: () => void; caNgay: boolean }) {
  const L = LOAI_VANG_MAT[the.row.loai];
  return (
    <button
      type="button"
      title={the.tip}
      onClick={onClick}
      className={`flex w-full flex-col justify-center overflow-hidden rounded-md border-l-[3px] px-1.5 text-left hover:brightness-95 ${L.the} ${
        caNgay ? "h-[56px] py-1" : "h-[26px]"
      }`}
    >
      {caNgay ? (
        <>
          <span className="truncate text-[11px] font-semibold leading-tight">{the.l1}</span>
          <span className="truncate text-[11px] leading-tight opacity-90">{the.l2}</span>
        </>
      ) : (
        <span className="truncate text-[11px] leading-tight">{the.motDong}</span>
      )}
    </button>
  );
}

function BangTheoPhong({
  duLieu,
  nam,
  tuan,
  chiNguoiVang,
  onXem,
}: {
  duLieu: TraCuuTheoPhong;
  nam: number;
  tuan: number;
  chiNguoiVang: boolean;
  onXem: (r: LichVangMatRow) => void;
}) {
  const n0 = thuHaiCuaTuan(nam, tuan);
  const nHomNay = toN(duLieu.homNay);
  const ngays = [0, 1, 2, 3, 4, 5, 6].map((i) => n0 + i);

  // Khung bảng cao vừa đúng phần màn hình còn lại (tối thiểu 360px) → danh sách dài thì chỉ cuộn
  // bên trong khung, không phải cuộn cả trang. Tính lại sau mỗi lần vẽ và khi đổi cỡ cửa sổ.
  const khungRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function tinhChieuCao() {
      const el = khungRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.maxHeight = `${Math.max(360, Math.round(window.innerHeight - top - 24))}px`;
    }
    tinhChieuCao();
    window.addEventListener("resize", tinhChieuCao);
    return () => window.removeEventListener("resize", tinhChieuCao);
  });

  const theoNguoi = new Map<string, LichVangMatRow[]>();
  for (const r of duLieu.rows) {
    if (!namTrongTuan(r, n0)) continue;
    if (!theoNguoi.has(r.maNV)) theoNguoi.set(r.maNV, []);
    theoNguoi.get(r.maNV)!.push(r);
  }

  const nhom: { tenPhong: string; ds: NhanVienGon[] }[] = [];
  for (const x of duLieu.nhanViens) {
    if (chiNguoiVang && !theoNguoi.has(x.maNV)) continue;
    const cuoi = nhom[nhom.length - 1];
    if (cuoi && cuoi.tenPhong === x.tenPhong) cuoi.ds.push(x);
    else nhom.push({ tenPhong: x.tenPhong, ds: [x] });
  }

  if (nhom.length === 0) {
    return (
      <p className="rounded-lg border border-gray-100 px-4 py-10 text-center text-sm text-gray-400 dark:border-white/[0.05]">
        {chiNguoiVang ? "Tuần này không ai trong phạm vi đang xem có lịch vắng." : "Không có cán bộ nào."}
      </p>
    );
  }

  return (
    // Khung cuộn riêng: danh sách dài thì chỉ phần cán bộ cuộn, dòng ngày (thead) và cột tên luôn đứng yên;
    // dòng tên phòng dính ngay dưới dòng ngày để luôn biết đang xem phòng nào.
    <div
      ref={khungRef}
      className="max-h-[max(360px,calc(100dvh-280px))] overflow-auto rounded-lg border border-gray-200 dark:border-white/[0.05]"
    >
      <table className="w-full min-w-[960px] table-fixed border-separate border-spacing-0 text-sm">
        <colgroup>
          <col className="w-[150px] sm:w-[190px]" />
          {ngays.map((n) => (
            <col key={n} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-30 h-[50px] border-b border-gray-200 bg-gray-50 px-3 py-1.5 text-left text-xs font-medium text-gray-500 dark:border-white/[0.05] dark:bg-gray-900 dark:text-gray-400">
              Cán bộ
            </th>
            {ngays.map((n, i) => (
              <th
                key={n}
                className={`sticky top-0 z-20 h-[50px] border-b border-l border-gray-200 px-2 py-1.5 text-center dark:border-white/[0.05] ${
                  n === nHomNay
                    ? "bg-brand-500 text-white"
                    : i >= 5
                      ? "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                      : "bg-gray-50 text-gray-700 dark:bg-gray-900 dark:text-gray-200"
                }`}
              >
                {/* 2 dòng giống bảng trang Cá nhân: thứ (đậm) ở trên, ngày (nhỏ) ở dưới */}
                <div className="text-sm font-semibold leading-5">{THU[i]}</div>
                <div className="text-xs font-normal leading-4 opacity-80">
                  {ngayThang(n)}
                  {n === nHomNay ? " · Hôm nay" : ""}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {nhom.map((g, gi) => [
            <tr key={`g-${g.tenPhong}`}>
              <td
                colSpan={8}
                className="sticky top-[50px] z-[15] border-b border-gray-200 bg-gray-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:border-white/[0.05] dark:bg-gray-800 dark:text-gray-300"
              >
                <span className="sticky left-3">
                  {gi + 1}/ {g.tenPhong}
                </span>
              </td>
            </tr>,
            ...g.ds.map((x) => {
              const rowsNguoi = theoNguoi.get(x.maNV) ?? [];
              return (
                <tr key={x.maNV}>
                  <td className="sticky left-0 z-10 border-b border-gray-100 bg-white px-3 py-1.5 align-middle dark:border-white/[0.05] dark:bg-gray-900">
                    <div className="truncate font-medium text-gray-800 dark:text-white/90">{x.hoTen}</div>
                    {x.chucVu && <div className="truncate text-xs text-gray-500 dark:text-gray-400">{x.chucVu}</div>}
                  </td>
                  {ngays.map((n) => {
                    const o = oNgay(rowsNguoi, n);
                    return (
                      <td
                        key={n}
                        className={`h-[64px] border-b border-l border-gray-100 p-1 align-top dark:border-white/[0.05] ${
                          n === nHomNay ? "bg-brand-50/50 dark:bg-brand-500/5" : ""
                        }`}
                      >
                        {o.kieu === "caNgay" ? (
                          <TheNho the={o.the} caNgay onClick={() => onXem(o.the.row)} />
                        ) : (
                          <div className="flex flex-col gap-1">
                            {o.sang ? <TheNho the={o.sang} caNgay={false} onClick={() => onXem(o.sang!.row)} /> : <div className="h-[26px]" />}
                            {o.chieu ? <TheNho the={o.chieu} caNgay={false} onClick={() => onXem(o.chieu!.row)} /> : <div className="h-[26px]" />}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            }),
          ])}
        </tbody>
      </table>
    </div>
  );
}
