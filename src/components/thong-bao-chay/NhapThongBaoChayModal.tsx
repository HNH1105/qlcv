"use client";
// ==========================================================================================
// TÍNH NĂNG MỚI – Form thêm / sửa 1 thông báo chạy chữ (kèm xem trước trực tiếp).
// ==========================================================================================
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { INPUT, INPUT_GOC, NHAN, NUT_CHINH, NUT_PHU } from "@/components/tai-lieu/chung-ui";
import { luuThongBaoChay } from "@/lib/actions/thong-bao-chay";
import {
  GIOI_HAN_TB,
  MUC_TB,
  TOC_DO_TB,
  dateSangGioVN,
  kiemTraThongBao,
  type MucTB,
  type ThongBaoChayInput,
  type ThongBaoChayRow,
  type TocDoTB,
} from "@/lib/thong-bao-chay/chung";
import DaiThongBaoChay from "./DaiThongBaoChay";

const CHIP = "rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-inset transition";
const CHIP_CHON = "bg-brand-50 text-brand-700 ring-brand-300 dark:bg-brand-500/15 dark:text-brand-300";
const CHIP_THUONG = "text-gray-700 ring-gray-300 hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]";

function homNayVN(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export default function NhapThongBaoChayModal({
  row,
  phong,
  onClose,
  onDaLuu,
}: {
  row: ThongBaoChayRow | null;
  phong: { maPhong: string; tenPhong: string }[];
  onClose: () => void;
  onDaLuu: () => void;
}) {
  const [f, setF] = useState<ThongBaoChayInput>(() => ({
    noiDung: row?.noiDung ?? "",
    muc: row?.muc ?? "THUONG",
    tocDo: row?.tocDo ?? "VUA",
    lienKet: row?.lienKet ?? "",
    batDau: dateSangGioVN(row?.batDau ?? null),
    ketThuc: dateSangGioVN(row?.ketThuc ?? null),
    dangBat: row?.dangBat ?? true,
    hienQlcv: row?.hienQlcv ?? true,
    hienCongKhai: row?.hienCongKhai ?? false,
    phongApDung: row?.phongApDung ?? [],
  }));
  const [chonPhong, setChonPhong] = useState((row?.phongApDung.length ?? 0) > 0);
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState("");
  const dat = <K extends keyof ThongBaoChayInput>(k: K, v: ThongBaoChayInput[K]) => setF((x) => ({ ...x, [k]: v }));

  async function luu() {
    const input = { ...f, phongApDung: chonPhong ? f.phongApDung : [] };
    if (chonPhong && input.phongApDung.length === 0) {
      setLoi("Chọn ít nhất 1 phòng, hoặc chọn \"Tất cả phòng\".");
      return;
    }
    const kt = kiemTraThongBao(input);
    if (!kt.ok) {
      setLoi(kt.loi);
      return;
    }
    setDangLuu(true);
    setLoi("");
    const kq = await luuThongBaoChay(row?.id ?? null, input);
    setDangLuu(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    onDaLuu();
  }

  const xemTruoc = f.noiDung.trim()
    ? [{ id: 0, noiDung: f.noiDung.replace(/\s+/g, " ").trim(), muc: f.muc, tocDo: f.tocDo, lienKet: f.lienKet.trim() || null }]
    : [];
  const homNay = homNayVN();

  return (
    <Modal isOpen onClose={onClose} className="m-4 max-w-[760px] p-5 sm:p-7">
      <h4 className="mb-4 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{row ? "Sửa thông báo chạy chữ" : "Thêm thông báo chạy chữ"}</h4>

      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        {/* Xem trước */}
        <div>
          <span className={NHAN}>Xem trước</span>
          <div className="overflow-hidden rounded-lg ring-1 ring-gray-200 dark:ring-gray-800">
            {xemTruoc.length ? (
              <DaiThongBaoChay ds={xemTruoc} xemTruoc />
            ) : (
              <div className="px-3 py-2.5 text-sm text-gray-400">Gõ nội dung để xem trước…</div>
            )}
          </div>
        </div>

        <div>
          <label className={NHAN} htmlFor="tbc-noi-dung">
            Nội dung <span className="text-error-500">*</span>
          </label>
          <textarea
            id="tbc-noi-dung"
            rows={2}
            maxLength={GIOI_HAN_TB.noiDung}
            value={f.noiDung}
            onChange={(e) => dat("noiDung", e.target.value)}
            placeholder="VD: 14h00 hôm nay họp giao ban tại Phòng họp số 1. Đề nghị các phòng dự đầy đủ."
            className={`${INPUT_GOC} min-h-[72px] py-2.5`}
          />
          <div className="mt-1 text-right text-xs text-gray-400">
            {f.noiDung.length}/{GIOI_HAN_TB.noiDung}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className={NHAN}>Mức</span>
            <div className="flex gap-2">
              {(Object.keys(MUC_TB) as MucTB[]).map((k) => (
                <button key={k} type="button" onClick={() => dat("muc", k)} className={`${CHIP} ${f.muc === k ? CHIP_CHON : CHIP_THUONG}`} title={MUC_TB[k].moTa}>
                  {MUC_TB[k].ten}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={NHAN}>Tốc độ chạy</span>
            <div className="flex gap-2">
              {(Object.keys(TOC_DO_TB) as TocDoTB[]).map((k) => (
                <button key={k} type="button" onClick={() => dat("tocDo", k)} className={`${CHIP} ${f.tocDo === k ? CHIP_CHON : CHIP_THUONG}`}>
                  {TOC_DO_TB[k].ten}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className={NHAN} htmlFor="tbc-link">
            Link khi bấm vào <span className="font-normal text-gray-400">(không bắt buộc)</span>
          </label>
          <input id="tbc-link" type="url" value={f.lienKet} onChange={(e) => dat("lienKet", e.target.value)} placeholder="https://…" className={INPUT} />
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Thời gian hiển thị <span className="font-normal text-gray-400">(để trống = hiện ngay, không hạn)</span>
            </span>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                className="font-medium text-brand-600 hover:underline"
                onClick={() => setF((x) => ({ ...x, batDau: `${homNay}T00:00`, ketThuc: `${homNay}T23:59` }))}
              >
                Chỉ hôm nay
              </button>
              <button type="button" className="font-medium text-gray-500 hover:underline" onClick={() => setF((x) => ({ ...x, batDau: "", ketThuc: "" }))}>
                Bỏ hẹn giờ
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">Từ</span>
              <input type="datetime-local" value={f.batDau} onChange={(e) => dat("batDau", e.target.value)} className={INPUT} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">Đến</span>
              <input type="datetime-local" value={f.ketThuc} onChange={(e) => dat("ketThuc", e.target.value)} className={INPUT} />
            </label>
          </div>
        </div>

        <div>
          <span className={NHAN}>Hiện ở đâu</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-700 dark:text-gray-300">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={f.hienQlcv} onChange={(e) => dat("hienQlcv", e.target.checked)} className="h-4 w-4 accent-brand-500" />
              Trang QLCV (người đã đăng nhập)
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={f.hienCongKhai} onChange={(e) => dat("hienCongKhai", e.target.checked)} className="h-4 w-4 accent-brand-500" />
              Trang công khai tài liệu (sytvl.pages.dev)
            </label>
          </div>
        </div>

        {f.hienQlcv && (
          <div>
            <span className={NHAN}>Phòng ban được thấy trong QLCV</span>
            <div className="mb-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-700 dark:text-gray-300">
              <label className="inline-flex items-center gap-2">
                <input type="radio" name="tbc-phong" checked={!chonPhong} onChange={() => setChonPhong(false)} className="h-4 w-4 accent-brand-500" />
                Tất cả phòng
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="radio" name="tbc-phong" checked={chonPhong} onChange={() => setChonPhong(true)} className="h-4 w-4 accent-brand-500" />
                Chỉ các phòng được chọn
              </label>
            </div>
            {chonPhong && (
              <div className="grid max-h-48 gap-1.5 overflow-y-auto rounded-lg border border-gray-200 p-3 sm:grid-cols-2 dark:border-gray-800">
                {phong.map((p) => {
                  const co = f.phongApDung.includes(p.maPhong);
                  return (
                    <label key={p.maPhong} className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                      <input
                        type="checkbox"
                        checked={co}
                        onChange={() => dat("phongApDung", co ? f.phongApDung.filter((x) => x !== p.maPhong) : [...f.phongApDung, p.maPhong])}
                        className="h-4 w-4 accent-brand-500"
                      />
                      {p.tenPhong}
                    </label>
                  );
                })}
              </div>
            )}
            {f.hienCongKhai && <p className="mt-1 text-xs text-gray-400">Trang công khai không có đăng nhập nên luôn hiện cho mọi người xem.</p>}
          </div>
        )}

        <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={f.dangBat} onChange={(e) => dat("dangBat", e.target.checked)} className="h-4 w-4 accent-brand-500" />
          Bật thông báo
        </label>

        {loi && <p className="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">{loi}</p>}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={NUT_PHU} disabled={dangLuu}>
          Huỷ
        </button>
        <button type="button" onClick={luu} className={NUT_CHINH} disabled={dangLuu}>
          {dangLuu ? "Đang lưu…" : "Lưu"}
        </button>
      </div>
    </Modal>
  );
}
